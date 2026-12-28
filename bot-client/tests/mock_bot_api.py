"""Stand-in for the bot-api edge function on a local Postgres, so the Pi client can be tested end to end.
Same routes and same SQL functions as supabase/functions/bot-api/index.ts; storage is a local folder."""
import json, re, subprocess, sys, hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PSQL = ["psql", "-h", "/tmp/pg", "-p", "54329", "-U", "postgres", "-At", "-v", "ON_ERROR_STOP=1"]
DB = sys.argv[1] if len(sys.argv) > 1 else "t3"
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8787
STORE = Path(sys.argv[3] if len(sys.argv) > 3 else "/tmp/agrispray-store")
UUID = r"([0-9a-f-]{36})"

def sql(q, **vars_):
    args = PSQL + ["-d", DB]
    for k, v in vars_.items():
        args += ["-v", f"{k}={v if isinstance(v, str) else json.dumps(v)}"]
    r = subprocess.run(args, input=q, capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(r.stderr.strip())
    return r.stdout.strip()

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def send(self, code, body=None):
        raw = b"" if body is None else json.dumps(body).encode()
        self.send_response(code); self.send_header("content-type", "application/json"); self.end_headers(); self.wfile.write(raw)

    def do_PUT(self):  # signed upload target
        m = re.match(r"^/upload/(.+)$", self.path)
        n = int(self.headers.get("content-length", 0)); data = self.rfile.read(n)
        p = STORE / m.group(1); p.parent.mkdir(parents=True, exist_ok=True); p.write_bytes(data)
        self.send(200, {"Key": m.group(1)})

    def do_GET(self): self.route("GET")
    def do_POST(self): self.route("POST")

    def route(self, method):
        n = int(self.headers.get("content-length", 0) or 0)
        body = json.loads(self.rfile.read(n) or b"{}") if n else {}
        s, k = self.headers.get("x-bot-serial", ""), self.headers.get("authorization", "").replace("Bearer ", "")
        who = dict(s=s, k=k)
        p = self.path
        try:
            if method == "POST" and p == "/v1/heartbeat":
                return self.send(200, json.loads(sql("select agrispray.bot_heartbeat(:'s', :'k', :'b'::jsonb)", **who, b=body)))
            if method == "GET" and p == "/v1/jobs/next":
                out = sql("select agrispray.bot_next_job(:'s', :'k')", **who)
                return self.send(200, json.loads(out)) if out else self.send(204)
            if method == "POST" and p == "/v1/missions":
                return self.send(201, {"mission_id": sql("select agrispray.bot_mission_start(:'s', :'k', :'b'::jsonb)", **who, b=body)})
            m = re.match(rf"^/v1/missions/{UUID}/(events|track|finish)$", p)
            if method == "POST" and m:
                mid, what = m.groups()
                if what == "events":
                    return self.send(200, {"stored": int(sql("select agrispray.bot_mission_events(:'s', :'k', :'m', :'b'::jsonb)", **who, m=mid, b=body["events"]))})
                if what == "track":
                    return self.send(200, {"stored": int(sql("select agrispray.bot_mission_track(:'s', :'k', :'m', :'b'::jsonb)", **who, m=mid, b=body["points"]))})
                return self.send(200, json.loads(sql("select agrispray.bot_mission_finish(:'s', :'k', :'m', :'b'::jsonb)", **who, m=mid, b=body)))
            m = re.match(rf"^/v1/commands/{UUID}/ack$", p)
            if method == "POST" and m:
                sql("select agrispray.bot_command_ack(:'s', :'k', :'c', :'st', :'d')", **who, c=m.group(1), st=body["status"], d=body.get("detail", ""))
                return self.send(200, {"ok": True})
            m = re.match(rf"^/v1/videos/{UUID}/upload-url$", p)
            if method == "POST" and m:
                path = sql("select agrispray.bot_video_upload_slot(:'s', :'k', :'v')", **who, v=m.group(1))
                return self.send(200, {"path": path, "signed_url": f"http://127.0.0.1:{PORT}/upload/{path}", "token": "local"})
            m = re.match(rf"^/v1/videos/{UUID}/uploaded$", p)
            if method == "POST" and m:
                sql("select agrispray.bot_video_uploaded(:'s', :'k', :'v', :'b'::bigint, :'h')", **who, v=m.group(1), b=str(body["bytes"]), h=body["sha256"])
                return self.send(200, {"ok": True})
            return self.send(404, {"error": "no such route"})
        except RuntimeError as e:
            return self.send(401 if "bot_auth_failed" in str(e) else 400, {"error": str(e)})

if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
