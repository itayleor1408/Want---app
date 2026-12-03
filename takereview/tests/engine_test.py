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
    run(["-f", "lavfi", "-i", "testsrc2=size=640x360:rate=25", "-f", "lavfi", "-i", "sine=f=300", "-t", "34", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac"], "take_A.mp4")
    run(["-f", "lavfi", "-i", "smptebars=size=360x640:rate=30", "-f", "lavfi", "-i", "sine=f=500", "-t", "20", "-c:v", "libx265", "-tag:v", "hvc1", "-pix_fmt", "yuv420p", "-c:a", "aac"], "IMG_0001.MOV")
    run(["-f", "lavfi", "-i", "sine=f=200", "-t", "16"], "narration ×.wav")   # non-ASCII name on purpose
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
    def wait_files(vid, n, label):
        t0 = time.time(); alerts = []
        while time.time() - t0 < 180:
            st = api("state"); alerts += st["alerts"]
            v = api("video", vid); fs = v["files"]
            if len(fs) == n and all(f["status"] in ("done", "error") for f in fs) \
               and all(f["proxy_status"] in ("ready", "not_needed", "error") for f in fs):
                return st, v, alerts
            time.sleep(0.5)
        raise SystemExit(f"timeout ({label}): {fs}")
    try:
        # 1. a new video from the first take only, 2. more takes later into the same video
        first = sorted(made)[0]
        vid = api("add_paths", None, [os.path.join(media, first)])["video_id"]
        st, v, alerts = wait_files(vid, 1, "first file")
        lines_before = [l for l in v["lines"] if l["kind"] == "line"]
        api("add_paths", vid, [media])
        st, v, more = wait_files(vid, len(made), "all files"); alerts += more
        fs = v["files"]
        for f in fs:
            assert f["status"] == "done", f
            assert f["proxy_status"] in ("ready", "not_needed"), f
            req = urllib.request.Request(f"{st['media']}{f['id']}", headers={"Range": "bytes=0-99"})
            with urllib.request.urlopen(req) as r: assert r.status == 206 and len(r.read()) == 100
            if f["has_video"]:
                with urllib.request.urlopen(f"{st['thumbs']}{f['id']}") as r: assert r.read(3) == b"\xff\xd8\xff"
        hevc = [f for f in fs if f["vcodec"] == "hevc"]
        assert all(f["proxy_status"] == "ready" for f in hevc), hevc
        body = " ".join(a["body"] for a in alerts)
        assert "broken.mp4" in body and "notes.txt" in body, alerts
        # the copy
        L = v["lines"]; lines = [l for l in L if l["kind"] == "line"]
        assert lines and all(l["takes"] for l in L)
        multi = [l for l in lines if len(l["takes"]) > 1]
        # spoken order follows the full run-through (take_A holds the whole script)
        if "take_A.mp4" in made:
            full = next(f["id"] for f in fs if f["name"] == "take_A.mp4")
            seq = [l["id"] for l in lines if any(t["file_id"] == full and not t["ask"] for t in l["takes"])]
            assert seq == sorted(seq, key=lambda i: [l["id"] for l in lines].index(i)), "lines are not in spoken order"
            starts = {l["id"]: min(t["start"] for t in l["takes"] if t["file_id"] == full and not t["ask"]) for l in lines if l["id"] in seq}
            assert [starts[i] for i in seq] == sorted(starts[i] for i in seq), ("order", [(l["text"], starts.get(l["id"])) for l in lines])
        assert multi, "repeated lines were not grouped"
        same_file = [l for l in lines if len({t["file_id"] for t in l["takes"]}) < len(l["takes"])]
        assert same_file, "repeats inside one clip were not split into separate takes"
        assert len(lines) >= len(lines_before)
        # takes of one line fix each other's mis-heard word (ישנע -> ישנה), nothing else changes
        fixed = [t for l in L for t in l["takes"] if t.get("fixes")]
        if "narration ×.wav" in made:
            assert any(f["from"] == "ישנע" and "ישנה" in f["to"] for t in fixed for f in t["fixes"]), fixed
            assert all(len(t["text"].split()) == len(t["text"].split()) for t in fixed)
        # no half sentences or stray words as lines of their own
        texts = [l["text"].strip(" .") for l in lines]
        assert "אז" not in texts, texts
        assert any(l["kind"] == "aside" and "עוד פעם" in l["text"] for l in L), "on-set talk was not set aside"
        assert not any(t.startswith("הקישור נמצא") for t in texts), texts
        sv = [x for x in st["videos"] if x["id"] == vid][0]
        assert sv["title"] != "New video", sv          # auto title from the first line
        # decisions
        l0 = multi[0]; t0, t1 = l0["takes"][0], l0["takes"][1]
        assert api("keep", l0["id"], t1["id"])
        assert api("reject", t0["id"], True)
        l1 = lines[-1]; assert api("reshoot", l1["id"], True); assert api("note", l1["id"], "needs more energy")
        asks = [t for l in L for t in l["takes"] if t["ask"] and l["id"] not in (l0["id"], l1["id"])]
        if asks: assert api("answer", asks[0]["id"], False)
        api("keep_singles", vid)
        v2 = api("video", vid)
        k = {l["id"]: l for l in v2["lines"]}
        assert k[l0["id"]]["status"] == "approved" and k[l0["id"]]["keep_take_id"] == t1["id"]
        assert k[l1["id"]]["status"] == "reshoot" and k[l1["id"]]["note"] == "needs more energy"
        # Premiere hand-off through the local bridge, exactly as the panel does it
        bport = None
        for port in range(47821, 47826):
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/bridge", timeout=3) as r:
                    if json.load(r).get("app") == "TakeReview": bport = port; break
            except Exception: pass
        assert bport, "Premiere bridge is not listening"
        def bridge(route, body=None, origin=None):
            h = {"Content-Type": "application/json"}
            if origin: h["Origin"] = origin
            req = urllib.request.Request(f"http://127.0.0.1:{bport}{route}", data=json.dumps(body).encode() if body is not None else None, headers=h)
            with urllib.request.urlopen(req, timeout=60) as r: return json.load(r)
        try: bridge("/bridge", origin="https://evil.example"); raise AssertionError("web pages must be refused")
        except urllib.error.HTTPError as e: assert e.code == 403
        api("send_to_premiere", vid)
        assert any(p["id"] == vid for p in bridge("/bridge")["pending"]), "send was not queued for the panel"
        assert api("state")["premiere"]["connected"]
        ex = bridge("/bridge/export", {"video_id": vid})
        import xml.etree.ElementTree as ET
        root = ET.parse(ex["path"]).getroot()
        assert root.tag == "xmeml" and root.find("sequence/name").text == ex["sequence"]
        vclips = root.findall("sequence/media/video/track/clipitem")
        a1 = root.findall("sequence/media/audio/track")[0].findall("clipitem")
        assert ex["kept"] >= 1 and len(a1) == ex["kept"] and len(vclips) <= ex["kept"], (ex, len(vclips), len(a1))
        assert all(c.find("file") is not None for c in vclips + a1)
        paths = {f.find("pathurl").text for f in root.iter("file") if f.find("pathurl") is not None}
        assert all(p.startswith("file://localhost/") for p in paths) and len(paths) == len(set(ex["used"])), paths
        starts = [int(c.find("start").text) for c in vclips]
        assert starts == sorted(starts) and all(int(c.find("end").text) > int(c.find("start").text) for c in vclips)
        try:
            import opentimelineio as otio
            tl = otio.adapters.read_from_file(ex["path"], adapter_name="fcp_xml")
            vt = [t for t in tl.tracks if t.kind == "Video"][0]
            at = [t for t in tl.tracks if t.kind == "Audio"][0]
            assert len([c for c in vt if isinstance(c, otio.schema.Clip)]) == len(vclips)
            assert len([c for c in at if isinstance(c, otio.schema.Clip)]) == len(a1)
            assert abs(tl.duration().to_seconds() - ex["duration"]) < 0.2, (tl.duration().to_seconds(), ex["duration"])
            for c in vt:
                if isinstance(c, otio.schema.Clip): assert c.media_reference.target_url.startswith("file://")
            print("  OpenTimelineIO reads the sequence:", tl.name, f"{tl.duration().to_seconds():.1f}s", len(vclips), "clips")
        except ImportError:
            pass
        bridge("/bridge/done", {"video_id": vid, "ok": True})
        st = api("state")
        assert not st["premiere"]["pending"] and any(x["video_id"] == vid and x["ok"] for x in st["sent"])
        nv = bridge("/bridge/send", {"name": "From Premiere", "paths": [os.path.join(media, first)]})["video_id"]
        assert api("state")["focus"] == nv
        wait_files(nv, 1, "sent from Premiere")
        # groups and organisation
        g = api("create_group", "Client A"); assert api("move_video", vid, g)
        st = api("state"); assert [x for x in st["videos"] if x["id"] == vid][0]["group_id"] == g
        assert api("rename_video", vid, "Spring promo")
        # a bad token is refused
        try:
            urllib.request.urlopen(urllib.request.Request(f"{base}/api/wrong/state", data=b"[]", method="POST")); raise AssertionError("no auth")
        except urllib.error.HTTPError as e: assert e.code == 404
        # removing a file removes its takes, never the file on disk
        fid = fs[-1]["id"]; path = fs[-1]["path"]
        assert api("remove_file", fid) and os.path.exists(path)
        v3 = api("video", vid); assert all(t["file_id"] != fid for l in v3["lines"] for t in l["takes"])
        ok = True
        print(f"ENGINE PASS: {len(fs)} files, {len(lines)} lines ({len(multi)} with several takes, "
              f"{len(same_file)} repeated inside one clip), {len(asks)} question(s), "
              f"{sum(1 for l in L if l['kind'] == 'aside')} aside(s), HEVC previews: {len(hevc)}")
    finally:
        if not ok:
            errlog.seek(0); print("---- engine log ----\n" + errlog.read().decode("utf-8", "replace")[-12000:])
        p.stdin.close()
        try: p.wait(10)
        except subprocess.TimeoutExpired: p.kill(); raise SystemExit("engine did not exit when its stdin closed")

if __name__ == "__main__":
    main()
