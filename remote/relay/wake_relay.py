"""Reach wake relay: run this on any device at home that is always on (Raspberry Pi, NAS, old laptop,
Android phone with Termux). It sends the Wake-on-LAN "magic packet" that turns your PC on.

    python3 wake_relay.py --mac AA:BB:CC:DD:EE:FF --pc http://192.168.1.10:8765

Then on your phone open http://<this-device>:8766 , or put that address in Reach > More > Wake-on-LAN.
Only the Python standard library is needed.
"""
import argparse
import json
import re
import socket
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

PAGE = """<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Wake PC</title><style>body{margin:0;height:100vh;display:grid;place-items:center;background:#0c0c0e;color:#f2f2f5;
font:600 16px system-ui,sans-serif;text-align:center}button{width:180px;height:180px;border-radius:50%;border:0;background:#3ccf92;
color:#fff;font:800 22px system-ui;transition:transform .25s cubic-bezier(.3,1.6,.5,1)}button:active{transform:scale(.92)}
p{color:#9b9ba3;min-height:24px}a{color:#3ccf92}</style></head><body><div><button id="b">Wake PC</button><p id="s"></p></div>
<script>const PC=%PC%;const s=document.getElementById('s');
async function up(){if(!PC)return false;try{await fetch(PC+'/api/ping',{cache:'no-store'});return true}catch(e){return false}}
up().then(ok=>{if(ok)s.innerHTML='Your PC is on. <a href="'+PC+'">Open Reach</a>'});
document.getElementById('b').onclick=async()=>{s.textContent='Sending…';await fetch('wake');s.textContent='Waking… usually about 30 seconds';
for(let i=0;i<40;i++){await new Promise(r=>setTimeout(r,3000));if(await up()){location.href=PC;return}}s.textContent="No answer yet. Check the PC's Wake-on-LAN setting."}
</script></body></html>"""


def magic(mac, broadcast="255.255.255.255"):
    hexmac = re.sub(r"[^0-9a-fA-F]", "", mac)
    if len(hexmac) != 12:
        raise ValueError("MAC address must have 12 hex digits")
    pkt = bytes.fromhex("FF" * 6 + hexmac * 16)
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        s.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
        for port in (9, 7):
            s.sendto(pkt, (broadcast, port))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--mac", default="", help="the PC's MAC address (Reach shows it)")
    ap.add_argument("--pc", default="", help="the PC's Reach address, e.g. http://192.168.1.10:8765")
    ap.add_argument("--broadcast", default="255.255.255.255")
    ap.add_argument("--port", type=int, default=8766)
    a = ap.parse_args()

    class H(BaseHTTPRequestHandler):
        def do_GET(self):
            u = urlparse(self.path)
            if u.path == "/wake":
                mac = parse_qs(u.query).get("mac", [a.mac])[0] or a.mac
                try:
                    magic(mac, a.broadcast)
                    body, code = {"ok": True}, 200
                except Exception as e:
                    body, code = {"error": str(e)}, 400
                data = json.dumps(body).encode()
                ctype = "application/json"
            else:
                data, code, ctype = PAGE.replace("%PC%", json.dumps(a.pc.rstrip("/"))).encode(), 200, "text/html"
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(data)

        def log_message(self, *args):
            pass

    print(f"Wake relay on port {a.port}. Open http://<this-device>:{a.port} on your phone.")
    ThreadingHTTPServer(("0.0.0.0", a.port), H).serve_forever()


if __name__ == "__main__":
    main()
