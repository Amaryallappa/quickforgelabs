"""End-to-end: Pi client -> bot API stand-in -> real migration on local Postgres.
Run from the repo root: python3 bot-client/tests/test_client.py"""
import json, os, subprocess, sys, tempfile, time, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "bot-client"))
from agrispray_cloud import CloudAgent, VideoStore  # noqa: E402

PSQL = ["psql", "-h", "/tmp/pg", "-p", "54329", "-U", "postgres", "-At", "-q", "-v", "ON_ERROR_STOP=1"]
DB, PORT, KEY = "t3", 8787, "dev-key-abc"

def sql(q, db=DB):
    r = subprocess.run(PSQL + ["-d", db], input=q, capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
    return r.stdout.strip()

def check(ok, what):
    assert ok, "FAIL: " + what
    print("ok ", what)

sql(f"drop database if exists {DB}; create database {DB};", db="postgres")
for f in ["supabase/tests/supabase_stub.sql", "supabase/migrations/20261228_agrispray.sql"]:
    sql((ROOT / f).read_text())
sql(f"""
insert into auth.users (id, phone) values ('00000000-0000-0000-0000-0000000000f1', '+919000000004');
insert into agrispray.profiles (id, phone) values ('00000000-0000-0000-0000-0000000000f1', '+919000000004');
insert into agrispray.centres (id, name, district, state) values ('00000000-0000-0000-0000-0000000000a1', 'Kolhapur', 'Kolhapur', 'Maharashtra');
insert into agrispray.farms (id, farmer_id, centre_id, name, boundary, area_acres, planted_on)
values ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000a1', 'Plot 3',
  '{{"type":"Polygon","coordinates":[[[74.24,16.70],[74.2406,16.70],[74.2406,16.7006],[74.24,16.70]]]}}', 1.0, current_date - 30);
insert into agrispray.bots (serial, device_key_hash, status, centre_id, farm_id)
values ('AS-0002', encode(sha256(convert_to('{KEY}', 'UTF8')), 'hex'), 'active', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1');
insert into agrispray.jobs (farm_id, chemical_id, created_by, scheduled_date, approved_at)
select '00000000-0000-0000-0000-0000000000b1', id, '00000000-0000-0000-0000-0000000000f1', current_date, now()
from agrispray.chemicals where name like 'Chlorantraniliprole%';
""")

store_dir = tempfile.mkdtemp()
srv = subprocess.Popen([sys.executable, str(ROOT / "bot-client/tests/mock_bot_api.py"), DB, str(PORT), store_dir + "/cloud"])
try:
    for _ in range(50):
        try:
            urllib.request.urlopen(f"http://127.0.0.1:{PORT}/v1/nothing"); break
        except Exception as e:  # noqa: BLE001
            if getattr(e, "code", None): break
            time.sleep(0.1)
    base = f"http://127.0.0.1:{PORT}"
    agent = CloudAgent(base, "AS-0002", KEY, store_dir + "/outbox.db")

    bad = CloudAgent(base, "AS-0002", "wrong", store_dir + "/bad.db")
    try:
        bad.heartbeat({}); check(False, "wrong key refused")
    except Exception as e:  # noqa: BLE001
        check(type(e).__name__ == "AuthError", "wrong key raises AuthError")

    hb = agent.heartbeat({"state": "docked", "battery_pct": 97, "tank_l": 14, "faults": []})
    check(hb["job_due"] is True and hb["poll_s"] == 30, "heartbeat: job due, poll every 30 s")
    job = agent.next_job()
    check(job and job["task"]["mode"] == "crop_band" and job["farm"]["row_spacing_m"] == 1.83, "job spec arrives with crop-band mode and 1.83 m rows")

    # start while the link is down: work goes into the outbox
    agent.base = "http://127.0.0.1:9"  # nothing listens here
    mid = agent.start_mission(job["job_id"])
    check(mid.startswith("local-"), "mission starts offline with a local id")
    for lane in range(1, 4):
        agent.event(mid, "lane_done", {"lane": lane})
        for i in range(5):
            agent.track(mid, {"x": lane * 1.83, "y": i * 10.0, "heading": 0, "speed": 0.99, "nozzle_mask": 6, "flow_lpm": 1.1})
    vs = VideoStore(store_dir + "/video")
    seg = Path(store_dir) / "seg001.mp4"; seg.write_bytes(os.urandom(200_000))
    vs.add(mid, 1, str(seg), "2026-12-28T03:00:00+00:00", 300)
    agent.finish(mid, {"status": "done", "area_ha": 0.39, "litres_used": 88.0, "coverage_pct": 98.7, "crop_hit_pct": 96.1,
                       "energy_wh": 205, "refills": 6, "duration_s": 3300, "video_segments": vs.segments_for(mid)})
    queued = agent.db.execute("select count(*) from outbox").fetchone()[0]
    check(queued == 3 + 15 + 1, f"offline: {queued} items held in the outbox")

    agent.base = base  # signal back
    sent = agent.flush()
    check(sent == 19 and agent.db.execute("select count(*) from outbox").fetchone()[0] == 0, "back online: outbox sent in order")
    row = json.loads(sql("select row_to_json(m) from agrispray.missions m"))
    check(row["status"] == "done" and float(row["litres_used"]) == 88.0, "mission stored as done with measured litres")
    check(sql("select count(*) from agrispray.mission_events") == "3" and sql("select count(*) from agrispray.mission_track") == "15", "events and track stored")
    check(sql("select status from agrispray.jobs") .splitlines()[0] == "done", "job done")
    check(sql("select count(*) from agrispray.usage_records") == "1", "usage billed once")

    # farmer asks for the video; the bot uploads it on its next heartbeat
    vid = sql("select id from agrispray.mission_videos")
    sql(f"select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false); select agrispray.request_mission_video('{vid}');")
    hb = agent.heartbeat({"state": "docked", "battery_pct": 80, "faults": []})
    cmd = hb["commands"][0]
    check(cmd["type"] == "upload_video", "upload_video command handed to the bot")
    agent.upload_video(cmd["payload"]["video_id"], vs.path_for(mid, 1))
    agent.ack(cmd["id"], "done")
    v = json.loads(sql("select row_to_json(v) from agrispray.mission_videos v"))
    stored = Path(store_dir) / "cloud" / v["storage_path"]
    check(v["status"] == "uploaded" and stored.read_bytes() == seg.read_bytes(), "video uploaded byte for byte, status uploaded")
    check(sql("select status from agrispray.bot_commands") == "done", "command acknowledged")
    print("ALL CLIENT CHECKS PASSED")
finally:
    srv.terminate()
