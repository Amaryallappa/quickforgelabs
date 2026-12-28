"""AgriSpray cloud agent for the bot's Raspberry Pi.

Talks to the bot-api edge function. Standard library only, so it runs on a fresh Raspberry Pi OS.
Everything the bot must report (events, track, results) goes through a SQLite outbox first and is
sent in order when the link is up, so a job done with no 4G signal still reaches the farmer and the bill.

    agent = CloudAgent("https://<project>.supabase.co/functions/v1/bot-api", "AS-0001",
                       open("/etc/agrispray/device.key").read().strip(), "/var/lib/agrispray/outbox.db")
    reply = agent.heartbeat({"state": "docked", "battery_pct": 97, "tank_l": 14.0, "faults": []})
    for cmd in reply["commands"]: ...           # handle, then agent.ack(cmd["id"], "done")
    job = agent.next_job()                       # dict or None
    mid = agent.start_mission(job["job_id"])
    agent.event(mid, "lane_done", {"lane": 1}); agent.track(mid, {...}); agent.flush()
    agent.finish(mid, {...summary..., "video_segments": store.segments_for(mid)})
"""
from __future__ import annotations

import hashlib
import json
import os
import shutil
import sqlite3
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class AuthError(Exception):
    """The device key was refused (revoked or wrong). Stop calling and raise a local fault."""


class CloudAgent:
    def __init__(self, base_url: str, serial: str, device_key: str, outbox_path: str, timeout_s: float = 15.0):
        self.base, self.serial, self.key, self.timeout = base_url.rstrip("/"), serial, device_key, timeout_s
        Path(outbox_path).parent.mkdir(parents=True, exist_ok=True)
        self.db = sqlite3.connect(outbox_path, isolation_level=None)
        self.db.execute("pragma journal_mode=wal")
        self.db.execute("create table if not exists outbox (id integer primary key, mission_id text, kind text, body text)")
        # mission ids known locally before the cloud answered (offline start)
        self.db.execute("create table if not exists missions (local_id text primary key, job_id text, cloud_id text, started_at text)")

    # ---------- transport ----------
    def _call(self, method: str, path: str, body: dict | None = None):
        data = None if body is None else json.dumps(body).encode()
        req = urllib.request.Request(self.base + path, data=data, method=method, headers={
            "content-type": "application/json", "x-bot-serial": self.serial, "authorization": f"Bearer {self.key}"})
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as r:
                raw = r.read()
                return json.loads(raw) if raw else None
        except urllib.error.HTTPError as e:
            if e.code == 401:
                raise AuthError("device key refused") from e
            msg = e.read().decode(errors="replace")
            raise RuntimeError(f"{method} {path} -> {e.code}: {msg}") from e

    # ---------- live calls ----------
    def heartbeat(self, state: dict) -> dict:
        """state: state, battery_pct, tank_l, lat, lon, pi_temp_c, lane, lanes_total, faults[{code,message,blocking}],
        firmware_pi, firmware_mcu. Returns {commands, job_due, poll_s, server_time}."""
        reply = self._call("POST", "/v1/heartbeat", state)
        self.flush()  # link is up: send anything queued
        return reply

    def next_job(self) -> dict | None:
        return self._call("GET", "/v1/jobs/next")

    def ack(self, command_id: str, status: str = "done", detail: str = "") -> None:
        self._call("POST", f"/v1/commands/{command_id}/ack", {"status": status, "detail": detail})

    # ---------- mission reporting (offline safe) ----------
    def start_mission(self, job_id: str) -> str:
        """Returns a mission id. Works offline: a local id is used and swapped for the cloud id on flush."""
        started = now_iso()
        local = "local-" + hashlib.sha1(f"{job_id}{started}".encode()).hexdigest()[:12]
        self.db.execute("insert into missions values (?,?,?,?)", (local, job_id, None, started))
        try:
            self._resolve(local)
        except (urllib.error.URLError, TimeoutError, OSError):
            pass
        return local

    def event(self, mission: str, type_: str, data: dict | None = None) -> None:
        self._queue(mission, "events", {"at": now_iso(), "type": type_, "data": data or {}})

    def track(self, mission: str, point: dict) -> None:
        """point: lat, lon, x, y, heading, speed, nozzle_mask (bit per nozzle), flow_lpm."""
        self._queue(mission, "track", {"at": now_iso(), **point})

    def finish(self, mission: str, summary: dict) -> None:
        """summary: status (done|aborted), area_ha, litres_used, product_used, coverage_pct, crop_hit_pct, energy_wh,
        refills, charges, duration_s, abort_reason, video_segments[{segment_no, started_at, duration_s, bytes, sha256}]."""
        self._queue(mission, "finish", {"ended_at": now_iso(), **summary})
        self.flush()

    def _queue(self, mission: str, kind: str, body: dict) -> None:
        self.db.execute("insert into outbox (mission_id, kind, body) values (?,?,?)", (mission, kind, json.dumps(body)))

    def _resolve(self, local: str) -> str:
        row = self.db.execute("select job_id, cloud_id, started_at from missions where local_id=?", (local,)).fetchone()
        if row is None:
            return local  # already a cloud id
        job_id, cloud, started = row
        if cloud is None:
            cloud = self._call("POST", "/v1/missions", {"job_id": job_id, "started_at": started})["mission_id"]
            self.db.execute("update missions set cloud_id=? where local_id=?", (cloud, local))
        return cloud

    def flush(self, batch: int = 500) -> int:
        """Send queued items in order. Stops at the first network error and keeps the rest. Returns items sent."""
        sent = 0
        while True:
            rows = self.db.execute("select id, mission_id, kind, body from outbox order by id limit ?", (batch,)).fetchall()
            if not rows:
                return sent
            mission, kind = rows[0][1], rows[0][2]
            # keep order: only the leading run of one mission and one kind goes in a call
            run = []
            for r in rows:
                if r[1] != mission or r[2] != kind:
                    break
                run.append(r)
            try:
                mid = self._resolve(mission)
                if kind == "events":
                    self._call("POST", f"/v1/missions/{mid}/events", {"events": [json.loads(r[3]) for r in run]})
                elif kind == "track":
                    self._call("POST", f"/v1/missions/{mid}/track", {"points": [json.loads(r[3]) for r in run[:2000]]})
                    run = run[:2000]
                else:
                    run = run[:1]
                    self._call("POST", f"/v1/missions/{mid}/finish", json.loads(run[0][3]))
            except (urllib.error.URLError, TimeoutError, OSError):
                return sent
            self.db.execute(f"delete from outbox where id in ({','.join('?' * len(run))})", [r[0] for r in run])
            sent += len(run)

    # ---------- video ----------
    def upload_video(self, video_id: str, file_path: str) -> None:
        """Answer an upload_video command: get a signed address, PUT the file, confirm size and hash."""
        slot = self._call("POST", f"/v1/videos/{video_id}/upload-url", {})
        data = Path(file_path).read_bytes()
        req = urllib.request.Request(slot["signed_url"], data=data, method="PUT", headers={"content-type": "video/mp4"})
        with urllib.request.urlopen(req, timeout=600) as r:
            r.read()
        self._call("POST", f"/v1/videos/{video_id}/uploaded", {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()})


@dataclass
class Segment:
    mission: str
    segment_no: int
    path: Path
    started_at: str
    duration_s: int


class VideoStore:
    """Index of 5-minute mission recordings on the bot's SSD, with oldest-first clean-up.

    The recorder (camera code on the Pi) calls add() as each segment closes. Segments waiting to upload are never deleted.
    """

    def __init__(self, root: str, max_used_fraction: float = 0.85):
        self.root, self.max_used = Path(root), max_used_fraction
        self.root.mkdir(parents=True, exist_ok=True)
        self.db = sqlite3.connect(str(self.root / "index.db"), isolation_level=None)
        self.db.execute("create table if not exists seg (mission text, no int, path text, started_at text, duration_s int,"
                        " bytes int, sha256 text, pinned int default 0, primary key (mission, no))")

    def add(self, mission: str, no: int, path: str, started_at: str, duration_s: int) -> None:
        data = Path(path).read_bytes()
        self.db.execute("insert or replace into seg values (?,?,?,?,?,?,?,0)",
                        (mission, no, path, started_at, duration_s, len(data), hashlib.sha256(data).hexdigest()))
        self.cleanup()

    def segments_for(self, mission: str) -> list[dict]:
        rows = self.db.execute("select no, started_at, duration_s, bytes, sha256 from seg where mission=? order by no", (mission,))
        return [dict(segment_no=r[0], started_at=r[1], duration_s=r[2], bytes=r[3], sha256=r[4]) for r in rows]

    def path_for(self, mission: str, no: int) -> str | None:
        r = self.db.execute("select path from seg where mission=? and no=?", (mission, no)).fetchone()
        return r[0] if r else None

    def pin(self, mission: str, no: int, pinned: bool = True) -> None:
        self.db.execute("update seg set pinned=? where mission=? and no=?", (int(pinned), mission, no))

    def cleanup(self) -> int:
        removed = 0
        while True:
            du = shutil.disk_usage(self.root)
            if du.used / du.total <= self.max_used:
                return removed
            r = self.db.execute("select mission, no, path from seg where pinned=0 order by started_at limit 1").fetchone()
            if not r:
                return removed
            try:
                os.remove(r[2])
            except FileNotFoundError:
                pass
            self.db.execute("delete from seg where mission=? and no=?", (r[0], r[1]))
            removed += 1


def run_forever(agent: CloudAgent, robot, store: VideoStore) -> None:
    """Main loop. `robot` is the Pi autonomy stack: it must offer status(), run_job(job, agent, mission_id),
    pause(), resume(), return_to_dock(), reboot(), upload_logs() -> path, update_firmware(version)."""
    poll = 30
    while True:
        try:
            reply = agent.heartbeat(robot.status())
            poll = reply.get("poll_s", 30)
            for c in reply.get("commands", []):
                try:
                    p = c.get("payload", {})
                    if c["type"] == "upload_video":
                        path = store.path_for(p["mission_id"], p["segment_no"])
                        if not path:
                            agent.ack(c["id"], "failed", "segment no longer on the bot")
                            continue
                        store.pin(p["mission_id"], p["segment_no"])
                        agent.upload_video(p["video_id"], path)
                        store.pin(p["mission_id"], p["segment_no"], False)
                    elif c["type"] in ("pause", "resume", "return_to_dock", "reboot", "upload_logs"):
                        getattr(robot, c["type"])()
                    elif c["type"] == "update_firmware":
                        robot.update_firmware(p.get("version"))
                    agent.ack(c["id"], "done")
                except AuthError:
                    raise
                except Exception as e:  # noqa: BLE001 - report every command failure to the cloud
                    agent.ack(c["id"], "failed", str(e)[:400])
            if reply.get("job_due"):
                job = agent.next_job()
                if job:
                    mid = agent.start_mission(job["job_id"])
                    robot.run_job(job, agent, mid)   # robot calls agent.event/track/finish as it works
        except AuthError:
            robot.fault("CLOUD_AUTH", "Device key refused; contact the installation centre")
            time.sleep(600)
        except (urllib.error.URLError, TimeoutError, OSError):
            pass  # offline: keep working from the outbox
        time.sleep(poll)
