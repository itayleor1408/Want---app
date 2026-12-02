"""End-to-end engine test with the fake speech model: real import, ffmpeg decode, previews, thumbnails,
transcript storage, error pop-ups and the HTTP API exactly as the window uses it.

    python tests/engine_test.py [path-to-engine-exe]     (no argument: runs engine/engine.py)
"""
import json, os, subprocess, sys, tempfile, time, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

def ffmpeg():
    import imageio_ffmpeg; return imageio_ffmpeg.get_ffmpeg_exe()

def make_media(d):
    ff = ffmpeg(); made = []
    def run(args, name):
        r = subprocess.run([ff, "-loglevel", "error", "-y", *args, os.path.join(d, name)], capture_output=True)
        if r.returncode == 0: made.append(name)
        else: print("  (skipped", name, r.stderr.decode()[-200:].strip(), ")")
    run(["-f", "lavfi", "-i", "testsrc2=size=640x360:rate=25", "-f", "lavfi", "-i", "sine=f=300", "-t", "12", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac"], "take_A.mp4")
    run(["-f", "lavfi", "-i", "smptebars=size=360x640:rate=30", "-f", "lavfi", "-i", "sine=f=500", "-t", "8", "-c:v", "libx265", "-tag:v", "hvc1", "-pix_fmt", "yuv420p", "-c:a", "aac"], "IMG_0001.MOV")
    run(["-f", "lavfi", "-i", "sine=f=200", "-t", "6"], "voice ×.wav")   # non-ASCII name on purpose
    open(os.path.join(d, "broken.mp4"), "wb").write(os.urandom(4000))
    open(os.path.join(d, "notes.txt"), "w").write("not media")
    return made

def main():
    if sys.argv[1:2] == ["--make-media"]:
        os.makedirs(sys.argv[2], exist_ok=True); print(make_media(sys.argv[2])); return
    exe = sys.argv[1] if len(sys.argv) > 1 else None
    home = tempfile.mkdtemp(prefix="tr-home-"); media = tempfile.mkdtemp(prefix="tr-media-")
    made = make_media(media)
    cmd = [exe] if exe else [sys.executable, os.path.join(ROOT, "engine", "engine.py")]
    env = {**os.environ, "TAKEREVIEW_FAKE": "1", "TAKEREVIEW_HOME": home, "PYTHONIOENCODING": "utf-8", "TAKEREVIEW_HANG_DUMP": "25"}
    errlog = open(os.path.join(home, "engine-stderr.txt"), "w+b")
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=errlog, env=env)
    ready = json.loads(p.stdout.readline())
    base = f"http://127.0.0.1:{ready['port']}"; tok = ready["token"]
    def api(name, *args):
        req = urllib.request.Request(f"{base}/api/{tok}/{name}", data=json.dumps(list(args)).encode(), method="POST")
        with urllib.request.urlopen(req, timeout=30) as r: return json.load(r)
    ok = False
    try:
        api("add_paths", [media])
        t0 = time.time(); alerts = []
        while time.time() - t0 < 180:
            st = api("state"); alerts += st["alerts"]
            fs = st["files"]
            if len(fs) == len(made) and all(f["status"] in ("done", "error") for f in fs) \
               and all(f["proxy_status"] in ("ready", "not_needed", "error") for f in fs):
                break
            time.sleep(0.5)
        else:
            raise SystemExit(f"timeout: {st}")
        for f in fs:
            assert f["status"] == "done", f
            assert f["proxy_status"] in ("ready", "not_needed"), f
            assert f["segments"] > 0, f
            tr = api("transcript", f["id"])
            assert tr and tr[0]["words"], tr[:1]
            # media and thumbnails are served with Range support
            req = urllib.request.Request(f"{st['media']}{f['id']}", headers={"Range": "bytes=0-99"})
            with urllib.request.urlopen(req) as r: assert r.status == 206 and len(r.read()) == 100
            if f["has_video"]:
                with urllib.request.urlopen(f"{st['thumbs']}{f['id']}") as r: assert r.read(3) == b"\xff\xd8\xff"
        hevc = [f for f in fs if f["vcodec"] == "hevc"]
        assert all(f["proxy_status"] == "ready" for f in hevc), hevc
        body = " ".join(a["body"] for a in alerts)
        assert "broken.mp4" in body and "notes.txt" in body, alerts
        # a bad token is refused
        try:
            urllib.request.urlopen(urllib.request.Request(f"{base}/api/wrong/state", data=b"[]", method="POST")); raise AssertionError("no auth")
        except urllib.error.HTTPError as e: assert e.code == 404
        assert api("retry_failed") is True
        ok = True
        print(f"ENGINE PASS: {len(fs)} files ({', '.join(made)}), previews for HEVC: {len(hevc)}, pop-ups: {len(alerts)}")
    finally:
        if not ok:
            errlog.seek(0); print("---- engine log ----\n" + errlog.read().decode("utf-8", "replace")[-12000:])
        p.stdin.close()
        try: p.wait(10)
        except subprocess.TimeoutExpired: p.kill(); raise SystemExit("engine did not exit when its stdin closed")

if __name__ == "__main__":
    main()
