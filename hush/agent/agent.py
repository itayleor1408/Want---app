"""Hush: keeps Spotify out of the way while you work in Premiere Pro and After Effects.

Run on the PC:   python agent.py
Try it anywhere: python agent.py --demo    (fake sound and a fake Spotify, nothing is touched)

It watches the Adobe app's own audio meter in the Windows mixer. The moment the app makes a
sound it turns Spotify down (or pauses it), and when the sound stops it puts it back exactly
as it was. The panel is served at http://127.0.0.1:8777 and is the same page the Premiere and
After Effects extension shows.
"""
import argparse
import atexit
import queue
import json
import sys
import threading
import time
import urllib.parse
import webbrowser
from pathlib import Path

from aiohttp import web

import settings
from ducker import Ducker

HERE = Path(__file__).resolve().parent
PANEL = HERE.parent / "panel"
LOCAL_ORIGINS = {"127.0.0.1", "localhost", "::1", "[::1]", None, ""}
# What the panel is allowed to see. The Spotify refresh token is deliberately not here.
PUBLIC_CONF = ("enabled", "mode", "duck_to", "sensitivity", "attack_ms", "hold_ms",
               "fade_down_ms", "fade_up_ms", "listen", "music", "engine", "lang", "theme", "client_id")


class NullAudio:
    """Used when the Windows audio layer will not load: honest emptiness, never fake data."""
    kind = "none"
    smooth = True
    error = "not available"

    def peak(self, exes):
        return 0.0, ""

    def volume(self):
        return None

    def set_volume(self, level):
        pass

    def seen(self):
        return []

    def apps(self):
        return {k: False for k in settings.APPS}


class NullMedia:
    def now(self):
        return {"found": False, "playing": False, "title": "", "artist": ""}

    def pause(self):
        pass

    def play(self):
        pass

    def next(self):
        pass

    def prev(self):
        pass


class ConnectAudio:
    """Listen on this PC, but turn the volume down on whatever device Spotify is using."""
    kind = "connect"
    smooth = False

    def __init__(self, local, sp):
        self.local, self.sp = local, sp

    def peak(self, exes):
        return self.local.peak(exes)

    def volume(self):
        return self.sp.volume()

    def set_volume(self, level):
        self.sp.set_volume(level)


class Hush:
    def __init__(self, demo=False, port=None):
        self.conf = settings.load()
        if port:
            self.conf["port"] = port
        self.demo = demo
        self.sp = None
        self.engine = ""
        self.fail = ""
        self.stop = False
        self.note = ""              # anything the panel should tell the user about

        if demo:
            from demo import DemoAudio, DemoMedia
            self.audio, self.media = DemoAudio(), DemoMedia()
        elif sys.platform == "win32":
            try:
                from audio_win import WindowsAudio
                from media_win import WindowsMedia
                self.audio, self.media = WindowsAudio(), WindowsMedia()
            except Exception as e:
                # Never fall back to the demo here: fake apps in the list look like it is working
                # and hide the real problem. Report nothing, and say exactly what failed.
                self.fail = f"{type(e).__name__}: {e}"
                self.note = ("Hush cannot read the Windows mixer, so it finds no apps. "
                             f"Install the packages and restart it. ({self.fail})")
                self.audio, self.media = NullAudio(), NullMedia()
        else:
            self.note = "Hush turns the volume down on Windows. This is the demo."
            from demo import DemoAudio, DemoMedia
            self.audio, self.media = DemoAudio(), DemoMedia()

        try:
            from spotify import Spotify
            self.sp = Spotify(self.conf, settings.save)
        except Exception:
            self.sp = None

        self.ducker = Ducker(self.audio, self.media, self.conf)
        self.engine = "mixer"
        # Every Windows audio call happens on the duck-loop thread, which is the one thread that
        # called CoInitialize. The web thread only reads this snapshot and queues commands below.
        self.snap = {}
        self.cmds = queue.Queue()
        self.dirty = True

    # ---------- which engine ----------
    def want_engine(self):
        choice = self.conf.get("engine", "auto")
        remote_ready = bool(self.sp and self.sp.connected() and self.conf.get("client_id"))
        if choice == "connect":
            return "connect" if remote_ready else "mixer"
        if choice == "mixer":
            return "mixer"
        # auto: the PC's mixer whenever Spotify is actually playing out of this PC
        if self.audio.volume() is None and remote_ready:
            return "connect"
        return "mixer"

    def do(self, name, timeout=1.5):
        """Ask the loop thread to run a media command, and wait for it."""
        done = threading.Event()
        self.cmds.put((name, done))
        done.wait(timeout)

    def _drain(self):
        while True:
            try:
                name, done = self.cmds.get_nowait()
            except queue.Empty:
                return
            try:
                m = self.ducker.media
                if name == "toggle":
                    name = "pause" if m.now().get("playing") else "play"
                if name in ("play", "pause", "next", "prev"):
                    getattr(m, name)()
                    self.ducker.paused_by_us = False   # the user took the music back
            except Exception as e:
                self.note = f"Spotify did not answer: {e}"[:120]
            finally:
                done.set()

    def retarget(self):
        want = self.want_engine()
        if want == self.engine:
            return
        self.engine = want
        if want == "connect":
            self.ducker.retarget(ConnectAudio(self.audio, self.sp), self.sp)
        else:
            self.ducker.retarget(self.audio, self.media)

    # ---------- the loop ----------
    def run_loop(self):
        if sys.platform == "win32" and not self.demo:
            try:
                import comtypes
                comtypes.CoInitialize()
            except Exception:
                pass
        next_check = 0.0
        try:
            while not self.stop:
                now = time.monotonic()
                self._drain()
                if now >= next_check or self.dirty:
                    next_check = now + 1.0
                    self.dirty = False
                    try:
                        if hasattr(self.audio, "music"):
                            self.audio.music = settings.music_exes(self.conf)
                        self.retarget()
                    except Exception:
                        pass
                try:
                    self.snap = self.build_state(self.ducker.tick(now))
                except Exception as e:
                    self.note = f"audio error: {e}"[:120]
                time.sleep(0.02)
        finally:
            self.release()

    def release(self):
        try:
            self.ducker.release()
        except Exception:
            pass

    # ---------- what the panel reads ----------
    def build_state(self, st):
        """Runs on the loop thread only: it reads the mixer."""
        st = dict(st)
        st["engine"] = self.engine
        st["demo"] = self.demo
        st["apps"] = self.audio.apps() if hasattr(self.audio, "apps") else {}
        st["seen"] = self.audio.seen() if hasattr(self.audio, "seen") else []
        st["listening"] = settings.exes(self.conf)
        err = getattr(self.audio, "error", "")
        if err and not self.note:
            st["note"] = f"Windows would not list the audio apps ({err})"
        else:
            st["note"] = self.note
        st["spotify_connect"] = {
            "possible": self.sp is not None,
            "connected": bool(self.sp and self.sp.connected()),
            "error": (self.sp.error if self.sp else ""),
        }
        return st

    def state(self):
        """Runs on the web thread: a snapshot only, never a Windows call."""
        st = dict(self.snap) if self.snap else {"starting": True, "spotify": {}, "apps": {}, "seen": []}
        return {"state": st, "conf": {k: self.conf[k] for k in PUBLIC_CONF if k in self.conf}}


def _packages():
    """Which of the pieces are actually installed, so a bad install says so itself."""
    out = {}
    for name in ("aiohttp", "pycaw", "comtypes", "psutil", "winsdk", "winrt"):
        try:
            __import__(name)
            out[name] = "ok"
        except Exception as e:
            out[name] = f"MISSING ({type(e).__name__})"
    return out


def make_app(hush):
    redirect = f"http://127.0.0.1:{hush.conf['port']}/callback"

    @web.middleware
    async def guard(req, handler):
        """Only this PC may talk to Hush, and only local pages may read its answers."""
        origin = req.headers.get("Origin")
        host = urllib.parse.urlparse(origin).hostname if origin and "://" in origin else origin
        allowed = host in LOCAL_ORIGINS or origin == "null"
        if not allowed:
            return web.json_response({"error": "not allowed from a web page"}, status=403)
        if req.method == "OPTIONS":
            resp = web.Response(status=204)
        else:
            resp = await handler(req)
        resp.headers["Access-Control-Allow-Origin"] = origin or "*"
        resp.headers["Access-Control-Allow-Headers"] = "Content-Type"
        resp.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
        return resp

    async def index(_):
        return web.FileResponse(PANEL / "index.html")

    async def state(_):
        return web.json_response(hush.state())

    async def put_settings(req):
        patch = await req.json()
        settings.apply_patch(hush.conf, patch)
        settings.save(hush.conf)
        hush.dirty = True        # the loop thread picks it up; COM stays on that thread
        return web.json_response(hush.state())

    async def media(req):
        what = req.match_info["what"]
        if what not in ("play", "pause", "toggle", "next", "prev"):
            return web.json_response({"error": "unknown"}, status=400)
        hush.do(what)            # handed to the loop thread, which owns the Windows calls
        return web.json_response(hush.state())

    async def login(_):
        if not hush.sp:
            return web.json_response({"error": "unavailable"}, status=400)
        if not hush.conf.get("client_id"):
            return web.json_response({"error": "client id first"}, status=400)
        return web.json_response({"url": hush.sp.login_url(redirect)})

    async def callback(req):
        code = req.query.get("code", "")
        try:
            if not code:
                raise RuntimeError(req.query.get("error", "no code"))
            hush.sp.exchange(code, redirect)
            msg, detail = "Spotify connected", "You can close this tab and go back to Premiere."
        except Exception as e:
            msg, detail = "That did not work", str(e)[:200]
        return web.Response(content_type="text/html", text=f"""<!doctype html>
<html><head><meta charset="utf-8"><title>Hush</title></head>
<body style="margin:0;height:100vh;display:grid;place-items:center;background:#121214;color:#f2f2f5;
font:600 16px/1.4 -apple-system,Inter,system-ui,sans-serif;text-align:center">
<div><div style="font-size:26px;font-weight:800;letter-spacing:-.02em">{msg}</div>
<div style="color:#9b9ba3;margin-top:8px;max-width:30em">{detail}</div></div></body></html>""")

    async def forget(_):
        if hush.sp:
            hush.sp.forget()
        hush.engine = ""
        hush.dirty = True
        return web.json_response(hush.state())

    async def demo_set(req):
        body = await req.json()
        if hasattr(hush.audio, "forced"):
            hush.audio.forced = body.get("playing")
            if body.get("cycle") is not None:
                hush.audio.cycle = bool(body["cycle"])
        if hasattr(hush.media, "found"):
            if body.get("spotify") is not None:
                hush.media.found = bool(body["spotify"])
            if body.get("track") is not None:
                hush.media.i = int(body["track"])
        return web.json_response(hush.state())

    async def debug(_):
        return web.json_response({
            "seen": hush.snap.get("seen", []),
            "music": settings.music_exes(hush.conf),
            "listening_for": settings.exes(hush.conf),
            "audio_error": getattr(hush.audio, "error", ""),
            "engine": hush.engine,
            "platform": sys.platform,
            "python": sys.version.split()[0],
            "backend": type(hush.audio).__name__,
            "load_error": hush.fail,
            "packages": _packages(),
            "note": hush.note,
        })
    async def preflight(_):
        return web.Response(status=204)

    app = web.Application(middlewares=[guard])
    app.router.add_get("/", index)
    app.router.add_get("/state", state)
    app.router.add_post("/settings", put_settings)
    app.router.add_post("/media/{what}", media)
    app.router.add_get("/spotify/login", login)
    app.router.add_get("/callback", callback)
    app.router.add_post("/spotify/forget", forget)
    app.router.add_post("/demo", demo_set)
    app.router.add_get("/debug", debug)
    app.router.add_route("OPTIONS", "/{tail:.*}", preflight)
    app.router.add_static("/", PANEL)
    return app


def main():
    ap = argparse.ArgumentParser(description="Hush: turn Spotify down while Premiere plays.")
    ap.add_argument("--demo", action="store_true", help="fake sound and a fake Spotify")
    ap.add_argument("--port", type=int, help="default 8777")
    ap.add_argument("--open", action="store_true", help="open the panel in a browser")
    args = ap.parse_args()

    hush = Hush(demo=args.demo, port=args.port)
    atexit.register(hush.release)
    threading.Thread(target=hush.run_loop, daemon=True).start()

    port = hush.conf["port"]
    print(f"Hush is listening. Panel: http://127.0.0.1:{port}")
    if hush.note:
        print("  " + hush.note)
    if args.open:
        webbrowser.open(f"http://127.0.0.1:{port}")
    try:
        web.run_app(make_app(hush), host="127.0.0.1", port=port, print=None)
    finally:
        hush.stop = True
        time.sleep(0.1)
        hush.release()


if __name__ == "__main__":
    main()
