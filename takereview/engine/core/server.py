"""Local-only HTTP server (127.0.0.1): the JSON API the window calls, and media with Range support.
Every API and media URL carries a random per-launch token, so other local programs cannot use it."""
import json, mimetypes, os, re, secrets, threading
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import unquote
from .log import log
from . import media

TOKEN = secrets.token_urlsafe(16)
# Development only (python engine.py --browser): serve the renderer folder next to the engine.
UI_DIR = os.environ.get("TAKEREVIEW_UI") or os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "renderer")
mimetypes.add_type("video/mp4", ".mov"); mimetypes.add_type("audio/mp4", ".m4a"); mimetypes.add_type("text/javascript", ".js"); mimetypes.add_type("font/woff2", ".woff2")

def start(db, api=None, port=0):
    class H(BaseHTTPRequestHandler):
        def log_message(self, *a): pass
        def end_headers(self):
            # The desktop window loads its page from disk and talks to us over localhost.
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, Range")
            super().end_headers()
        def do_OPTIONS(self):
            self.send_response(204); self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS"); self.end_headers()
        def _file(self, path):
            size = os.path.getsize(path); ctype = mimetypes.guess_type(path)[0] or "application/octet-stream"
            rng = self.headers.get("Range"); start, end = 0, size - 1
            m = re.match(r"bytes=(\d*)-(\d*)", rng or "")
            if m:
                if m.group(1): start = int(m.group(1))
                if m.group(2): end = min(int(m.group(2)), size - 1)
                elif not m.group(1): start = size - int(m.group(2) or 0)
                self.send_response(206); self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
            else:
                self.send_response(200)
            self.send_header("Content-Type", ctype); self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Length", str(end - start + 1)); self.send_header("Cache-Control", "no-store"); self.end_headers()
            with open(path, "rb") as f:
                f.seek(start); left = end - start + 1
                try:
                    while left > 0:
                        chunk = f.read(min(1 << 20, left))
                        if not chunk: break
                        self.wfile.write(chunk); left -= len(chunk)
                except (ConnectionResetError, BrokenPipeError, ConnectionAbortedError):
                    pass
        def do_GET(self):
            p = unquote(self.path.split("?")[0])
            m = re.match(rf"^/media/{TOKEN}/(\d+)$", p)
            if m:
                f = db.file(int(m.group(1)))
                if not f: return self.send_error(404)
                src = f["proxy_path"] if f["proxy_status"] == "ready" and f["proxy_path"] and os.path.exists(f["proxy_path"]) else f["path"]
                return self._file(src)
            m = re.match(rf"^/thumb/{TOKEN}/(\d+)$", p)
            if m:
                f = db.file(int(m.group(1)))
                t = f and f["has_video"] and media.thumbnail(f["id"], f["path"], f["duration"])
                return self._file(t) if t else self.send_error(404)
            rel = "index.html" if p in ("/", "") else p.lstrip("/")
            full = os.path.normpath(os.path.join(UI_DIR, rel))
            if full.startswith(UI_DIR) and os.path.isfile(full): return self._file(full)
            self.send_error(404)
        def do_POST(self):
            # Dev bridge (browser testing). Disabled unless an api object is passed.
            if not api or not self.path.startswith(f"/api/{TOKEN}/"): return self.send_error(404)
            name = self.path.rsplit("/", 1)[1]
            if name.startswith("_") or not callable(getattr(api, name, None)): return self.send_error(404)
            args = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"[]")
            try: res = getattr(api, name)(*args); code = 200
            except Exception as e: res = {"error": str(e)}; code = 500
            body = json.dumps(res).encode()
            self.send_response(code); self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)
    srv = ThreadingHTTPServer(("127.0.0.1", port), H); srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    log.info("local server on 127.0.0.1:%d", srv.server_port)
    return srv.server_port
