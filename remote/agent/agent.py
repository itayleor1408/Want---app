"""Reach PC agent: lets the Reach phone web app see and control this PC.

Run on the PC:   python agent.py            (real Windows PC)
Try it anywhere: python agent.py --demo     (fake two-monitor desktop, nothing is controlled)

It serves the phone app at http://<this-pc>:8765 and streams the screen over a WebSocket.
The first time, it prints a 6-digit pairing code; the phone asks for it once.
"""
import argparse
import asyncio
import io
import json
import os
import secrets
import socket
import sys
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from aiohttp import web, WSMsgType

from encoder import Encoder

HERE = Path(__file__).resolve().parent
WEB = HERE.parent / "web"
CONF_DIR = Path(os.environ.get("APPDATA") or Path.home() / ".config") / "ReachPC"
CONF = CONF_DIR / "config.json"


def load_conf():
    try:
        return json.loads(CONF.read_text("utf-8"))
    except Exception:
        return {}


def save_conf(c):
    CONF_DIR.mkdir(parents=True, exist_ok=True)
    CONF.write_text(json.dumps(c, indent=2), "utf-8")


def lan_ips():
    ips = set()
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        ips.add(s.getsockname()[0])
        s.close()
    except Exception:
        pass
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ips.add(info[4][0])
    except Exception:
        pass
    return sorted(i for i in ips if not i.startswith("127."))


def mac_address():
    n = uuid.getnode()
    return ":".join(f"{(n >> s) & 0xff:02X}" for s in range(40, -1, -8))


class Agent:
    def __init__(self, backend, conf):
        self.b = backend
        self.conf = conf
        self.cap = ThreadPoolExecutor(max_workers=1)  # screen capture lives on one thread
        self.fails = []
        if not conf.get("pin"):
            conf["pin"] = f"{secrets.randbelow(10**6):06d}"
        conf.setdefault("tokens", [])
        conf.setdefault("awake", True)
        save_conf(conf)
        self.b.set_awake(conf["awake"])

    # ---------- auth ----------
    def authed(self, req):
        tok = req.query.get("token") or req.headers.get("X-Token", "")
        return tok and any(secrets.compare_digest(tok, t) for t in self.conf["tokens"])

    async def pair(self, req):
        now = time.time()
        self.fails = [t for t in self.fails if now - t < 300]
        if len(self.fails) >= 8:
            return web.json_response({"error": "wait"}, status=429)
        body = await req.json()
        if not secrets.compare_digest(str(body.get("pin", "")), self.conf["pin"]):
            self.fails.append(now)
            return web.json_response({"error": "pin"}, status=403)
        tok = secrets.token_urlsafe(24)
        self.conf["tokens"] = (self.conf["tokens"] + [tok])[-10:]
        save_conf(self.conf)
        return web.json_response({"token": tok})

    async def ping(self, req):
        return web.json_response({"name": socket.gethostname(), "ok": True, "paired": bool(self.authed(req))})

    async def icon(self, req):
        if not self.authed(req):
            return web.Response(status=401)
        p, h = req.query.get("p") or None, req.query.get("w")
        loop = asyncio.get_running_loop()  # icons are drawn on the capture thread (COM + GDI stay on one thread)
        data = await loop.run_in_executor(self.cap, self.b.icon, p, int(h) if h and h.isdigit() else None)
        if not data:
            return web.Response(status=404, headers={"Cache-Control": "private, max-age=3600"})
        return web.Response(body=data, content_type="image/png", headers={"Cache-Control": "private, max-age=604800"})

    async def upload(self, req):
        if not self.authed(req):
            return web.Response(status=401)
        dest = Path.home() / "Downloads" / "From phone"
        dest.mkdir(parents=True, exist_ok=True)
        reader = await req.multipart()
        saved = []
        async for part in reader:
            if not part.filename:
                continue
            name = Path(part.filename).name or "file"
            p = dest / name
            stem, ext, k = p.stem, p.suffix, 1
            while p.exists():
                p = dest / f"{stem} ({k}){ext}"
                k += 1
            with open(p, "wb") as f:
                while chunk := await part.read_chunk(1 << 16):
                    f.write(chunk)
            saved.append(p.name)
        if saved:
            self.b.open_path(str(dest))
        return web.json_response({"saved": saved, "folder": str(dest)})

    # ---------- live session ----------
    async def ws(self, req):
        if not self.authed(req):
            return web.Response(status=401)
        ws = web.WebSocketResponse(heartbeat=20, max_msg_size=8 << 20)
        await ws.prepare(req)
        print(f"  Phone connected ({req.remote})", flush=True)
        st = {"view": None, "ack": asyncio.Event(), "dirty": asyncio.Event(), "last": None}
        st["ack"].set()
        sender = asyncio.create_task(self.stream(ws, st))
        await self.send_info(ws)
        try:
            async for msg in ws:
                if msg.type != WSMsgType.TEXT:
                    continue
                try:
                    await self.handle(ws, st, json.loads(msg.data))
                except Exception as e:  # one bad command must not drop the session
                    print("command failed:", e, file=sys.stderr)
        finally:
            sender.cancel()
            print("  Phone disconnected", flush=True)
        return ws

    async def send_info(self, ws):
        await ws.send_json({"t": "info", "name": socket.gethostname(), "monitors": self.b.monitors(),
                            "awake": self.conf["awake"], "mac": mac_address(), "ips": lan_ips(),
                            "demo": self.b.demo})

    def _frame(self, enc, v):
        raw, rect, cur = self.b.capture(v)
        return enc.step(raw, rect, cur, v)

    async def stream(self, ws, st):
        """Send a frame whenever the phone has drawn the previous one (natural flow control)."""
        enc = st["enc"] = Encoder()
        last_stats = 0.0
        while not ws.closed:
            try:
                await asyncio.wait_for(st["ack"].wait(), 5)
            except asyncio.TimeoutError:
                st["inflight"] = None  # phone missed an ack, carry on
            v = st["view"]
            if not v:
                await asyncio.sleep(0.05)
                continue
            t0 = time.perf_counter()
            loop = asyncio.get_running_loop()
            try:
                out = await loop.run_in_executor(self.cap, self._frame, enc, v)
            except Exception as e:  # show it, on the PC and on the phone, instead of spinning forever
                print("screen capture failed:", repr(e), file=sys.stderr, flush=True)
                if not ws.closed:
                    await ws.send_json({"t": "error", "s": f"Screen capture failed: {e!r}"})
                await asyncio.sleep(2)
                continue
            if out:
                header, payload = out
                st["ack"].clear()
                st["inflight"] = (time.perf_counter(), len(payload), header["key"])
                await ws.send_json({"t": "frame", **header})
                await ws.send_bytes(payload)
            if time.perf_counter() - last_stats > 2:
                last_stats = time.perf_counter()
                await ws.send_json({"t": "net", **enc.stats()})
            fps = max(2, min(30, int(v.get("fps", 15))))
            wait = 1 / fps - (time.perf_counter() - t0)
            if wait > 0:
                st["dirty"].clear()
                try:  # input wakes the loop early so the screen feels instant
                    await asyncio.wait_for(st["dirty"].wait(), wait)
                    await asyncio.sleep(0.03)
                except asyncio.TimeoutError:
                    pass

    async def handle(self, ws, st, m):
        b, t = self.b, m.get("t")
        if t not in ("view", "ack", "hello"):
            st["dirty"].set()
        if t == "hello":
            await self.send_info(ws)
        elif t == "view":
            st["view"] = m
            st["ack"].set()
        elif t == "ack":
            inf = st.pop("inflight", None)
            if inf and st.get("enc"):
                st["enc"].measured(inf[1], time.perf_counter() - inf[0], inf[2])
            st["ack"].set()
        elif t == "move":
            b.move_rel(float(m["dx"]), float(m["dy"]))
        elif t == "moveto":
            b.move_to(int(m["mon"]), float(m["x"]), float(m["y"]))
        elif t == "btn":
            b.button(m.get("b", "left"), m.get("a", "click"))
        elif t == "scroll":
            b.scroll(float(m.get("dx", 0)), float(m.get("dy", 0)))
        elif t == "text":
            b.type_text(str(m["s"])[:5000])
        elif t == "key":
            b.key(str(m["k"]), [str(x) for x in m.get("mods", [])])
        elif t == "apps":
            await ws.send_json({"t": "apps", "list": await asyncio.to_thread(b.apps)})
        elif t == "launch":
            b.launch(str(m["path"]))
        elif t == "windows":
            await ws.send_json({"t": "windows", "list": await asyncio.to_thread(b.windows)})
        elif t == "winop":
            b.winop(int(m["id"]), str(m["op"]))
            await asyncio.sleep(0.25)
            await ws.send_json({"t": "windows", "list": await asyncio.to_thread(b.windows)})
        elif t == "clip_get":
            await ws.send_json({"t": "clip", "s": await asyncio.to_thread(b.clip_get)})
        elif t == "clip_set":
            await asyncio.to_thread(b.clip_set, str(m["s"]))
            await ws.send_json({"t": "toast", "k": "clip_sent"})
        elif t == "power":
            b.power(str(m["op"]))
        elif t == "awake":
            self.conf["awake"] = bool(m["on"])
            save_conf(self.conf)
            b.set_awake(self.conf["awake"])
            await self.send_info(ws)
        elif t == "monitors":
            await self.send_info(ws)

    def app(self):
        a = web.Application(client_max_size=2 << 30)
        a.router.add_post("/api/pair", self.pair)
        a.router.add_get("/api/ping", self.ping)
        a.router.add_get("/api/icon", self.icon)
        a.router.add_post("/api/upload", self.upload)
        a.router.add_get("/ws", self.ws)

        async def index(_):
            return web.FileResponse(WEB / "index.html", headers={"Cache-Control": "no-cache"})

        @web.middleware
        async def cors(req, handler):  # the wake relay page may ping us from another origin
            resp = await handler(req)
            if req.path == "/api/ping":
                resp.headers["Access-Control-Allow-Origin"] = "*"
            return resp

        a.middlewares.append(cors)
        a.router.add_get("/", index)
        a.router.add_static("/", WEB, show_index=False)
        return a


def main():
    ap = argparse.ArgumentParser(description="Reach PC agent")
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--demo", action="store_true", help="fake desktop for testing, controls nothing")
    ap.add_argument("--new-pin", action="store_true", help="make a new pairing code and forget paired phones")
    a = ap.parse_args()

    if a.demo:
        from backend_demo import DemoBackend as B
    elif sys.platform == "win32":
        from backend_win import WinBackend as B
    else:
        sys.exit("Reach controls Windows PCs. Use --demo to try it on this computer.")

    conf = load_conf()
    if a.new_pin:
        conf["pin"], conf["tokens"] = "", []
    print("  Starting Reach...", flush=True)
    agent = Agent(B(), conf)
    print("\n  Reach is running. On your phone (same Wi-Fi), open:")
    for ip in lan_ips() or ["<this-pc-ip>"]:
        print(f"     http://{ip}:{a.port}")
    print(f"\n  Pairing code: {conf['pin']}")
    print(f"  This PC's address for Wake-on-LAN: {mac_address()}\n")
    web.run_app(agent.app(), host="0.0.0.0", port=a.port, print=None)


if __name__ == "__main__":
    main()
