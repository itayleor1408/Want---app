"""Local bridge for the TakeReview panel inside Adobe Premiere Pro.

Listens on 127.0.0.1 only, on a fixed port (47821, or the next free one up to 47825) so the panel can find it
without configuration. Requests that come from a web page (they carry an http(s) Origin) are refused, so
websites open in a browser cannot talk to it.
"""
import json, threading, time
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from .log import log

PORTS = range(47821, 47826)


def start(api):
    class H(BaseHTTPRequestHandler):
        def log_message(self, *a): pass
        def _send(self, code, obj):
            body = json.dumps(obj).encode()
            self.send_response(code); self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)
        def _guard(self):
            o = (self.headers.get("Origin") or "").lower()
            if o.startswith("http://") or o.startswith("https://"):
                self._send(403, {"error": "not allowed"}); return False
            api._premiere_seen = time.time()
            return True
        def do_GET(self):
            if not self._guard(): return
            if self.path.split("?")[0] == "/bridge": return self._send(200, api._bridge_state())
            self._send(404, {"error": "not found"})
        def do_POST(self):
            if not self._guard(): return
            try:
                n = int(self.headers.get("Content-Length") or 0)
                body = json.loads(self.rfile.read(n) or b"{}") if n else {}
                route = self.path.split("?")[0]
                if route == "/bridge/send": return self._send(200, api._bridge_send(body.get("name"), body.get("paths") or []))
                if route == "/bridge/export": return self._send(200, api._bridge_export(int(body["video_id"])))
                if route == "/bridge/done": return self._send(200, api._bridge_done(int(body["video_id"]), bool(body.get("ok")), body.get("message")))
                self._send(404, {"error": "not found"})
            except Exception as e:
                log.error("bridge request failed: %s", e)
                self._send(400, {"error": str(e)})
    for port in PORTS:
        try:
            srv = ThreadingHTTPServer(("127.0.0.1", port), H)
        except OSError:
            continue
        srv.daemon_threads = True
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        log.info("Premiere bridge on 127.0.0.1:%d", port)
        return port
    log.warning("Premiere bridge: no free port in %s", list(PORTS))
    return None
