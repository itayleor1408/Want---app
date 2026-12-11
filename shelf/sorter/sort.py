"""Shelf's sorter: look at the clips and say what is in them.

Runs on this machine and nowhere else. ffmpeg takes a few frames out of each clip, CLIP turns
each frame into 512 numbers, and those are compared against the category vectors baked into
cats.json. Nothing is uploaded, nothing is kept but the answers.

  python sort.py --setup                 fetch the model (about 90 MB), once
  python sort.py --job job.json          sort, printing one line of JSON per clip

The job: {"clips":[{"key":"..","path":".."}], "frames":3, "cats":["food",..]}
Out:     {"key":"..","tags":["food","render"],"top":"food","scores":{"food":0.71,..}}
"""
import argparse, json, os, subprocess, sys, urllib.request
from pathlib import Path

MODEL_URL = "https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/main/onnx/vision_model_quantized.onnx"
MODEL_SIZE = 89117001          # what we expect, so half a download is never used as a model
HERE = Path(__file__).resolve().parent
MEAN = (0.48145466, 0.4578275, 0.40821073)
STD = (0.26862954, 0.26130258, 0.27577711)
SIDE = 224


def home() -> Path:
    base = os.environ.get("APPDATA") or (Path.home() / ".config")
    d = Path(base) / "Shelf" / "model"
    d.mkdir(parents=True, exist_ok=True)
    return d


def model_path() -> Path:
    return home() / "clip-vision.onnx"


def say(**kw):
    sys.stdout.write(json.dumps(kw, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def fetch(force=False):
    p = model_path()
    if p.exists() and p.stat().st_size == MODEL_SIZE and not force:
        say(ok=True, step="model", have=True)
        return p
    tmp = p.with_suffix(".part")
    say(ok=True, step="model", getting=True, mb=round(MODEL_SIZE / 1e6))
    with urllib.request.urlopen(MODEL_URL, timeout=120) as r, open(tmp, "wb") as f:
        total = int(r.headers.get("Content-Length") or MODEL_SIZE)
        got = 0
        last = -1
        while True:
            chunk = r.read(1 << 18)
            if not chunk:
                break
            f.write(chunk)
            got += len(chunk)
            pct = int(got * 100 / total)
            if pct != last and pct % 2 == 0:
                last = pct
                say(ok=True, step="model", pct=pct)
    if tmp.stat().st_size != MODEL_SIZE:
        tmp.unlink(missing_ok=True)
        raise RuntimeError("the download came back the wrong size")
    tmp.replace(p)
    say(ok=True, step="model", have=True)
    return p


def ffmpeg() -> str:
    """The same ffmpeg the panel found, or whatever is on the PATH."""
    env = os.environ.get("SHELF_FFMPEG")
    if env and Path(env).exists():
        return env
    import shutil
    found = shutil.which("ffmpeg")
    if found:
        return found
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        raise RuntimeError("ffmpeg was not found")


def frames(ff, path, times):
    """Square 224px RGB frames, cropped the way CLIP was trained to see them."""
    out = []
    for t in times:
        a = [ff, "-nostdin", "-loglevel", "error", "-y"]
        if t > 0.05:
            a += ["-ss", f"{t:.2f}"]
        a += ["-i", path, "-frames:v", "1", "-vf",
              f"scale={SIDE}:{SIDE}:force_original_aspect_ratio=increase,"
              f"crop={SIDE}:{SIDE},format=rgb24",
              "-f", "rawvideo", "-"]
        try:
            r = subprocess.run(a, capture_output=True, timeout=60)
        except subprocess.TimeoutExpired:
            continue
        if len(r.stdout) == SIDE * SIDE * 3:
            out.append(r.stdout)
    return out


class Eye:
    def __init__(self):
        import numpy as np
        import onnxruntime as ort
        self.np = np
        self.sess = ort.InferenceSession(str(model_path()), providers=["CPUExecutionProvider"])
        self.mean = np.array(MEAN, dtype=np.float32)
        self.std = np.array(STD, dtype=np.float32)

    def look(self, bufs):
        np = self.np
        if not bufs:
            return None
        x = np.stack([np.frombuffer(b, dtype=np.uint8).reshape(SIDE, SIDE, 3) for b in bufs])
        x = x.astype(np.float32) / 255.0
        x = (x - self.mean) / self.std
        x = x.transpose(0, 3, 1, 2).copy()
        e = self.sess.run(None, {"pixel_values": x})[0]
        e = e / np.linalg.norm(e, axis=1, keepdims=True)
        v = e.mean(0)                       # one clip, one answer: the frames vote
        return v / np.linalg.norm(v)


def decide(np, v, cats, none_v, keep=0.14, floor=0.22):
    """CLIP's numbers only mean something next to each other, so compare, never threshold.

    The distractor sits in the same softmax: a clip that is only a wall or a blurry pan
    loses to it and comes back with no category at all, which is the honest answer.
    """
    M = np.stack([c["v"] for c in cats] + [none_v])
    logits = 100.0 * (M @ v)
    p = np.exp(logits - logits.max())
    p = p / p.sum()
    scores = {c["id"]: float(p[i]) for i, c in enumerate(cats)}
    order = sorted(scores, key=lambda k: -scores[k])
    top = order[0]
    if scores[top] < floor:
        return "", [], scores
    tags = [k for k in order if scores[k] >= keep]
    return top, tags, scores


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--setup", action="store_true")
    ap.add_argument("--job")
    ap.add_argument("--cats", default=str(HERE / "cats.json"))
    a = ap.parse_args()

    if a.setup:
        fetch()
        import numpy, onnxruntime                      # noqa: F401  - prove they are installed
        say(ok=True, step="ready")
        return

    job = json.load(open(a.job, encoding="utf-8"))
    cats_file = json.load(open(a.cats, encoding="utf-8"))
    want = set(job.get("cats") or [])
    cats = [c for c in cats_file["cats"] if not want or c["id"] in want]

    fetch()
    import numpy as np
    for c in cats:
        c["v"] = np.array(c["v"], dtype=np.float32)
    none_v = np.array(cats_file["none"], dtype=np.float32)

    ff = ffmpeg()
    eye = Eye()
    n = int(job.get("frames") or 3)
    clips = job["clips"]
    say(ok=True, step="start", total=len(clips))
    for i, c in enumerate(clips):
        try:
            dur = float(c.get("dur") or 0)
            times = [0.0] if n < 2 or dur <= 1 else [dur * k / (n + 1) for k in range(1, n + 1)]
            v = eye.look(frames(ff, c["path"], times))
            if v is None:
                say(ok=False, key=c["key"], why="no frame")
            else:
                top, tags, scores = decide(np, v, cats, none_v)
                say(ok=True, key=c["key"], top=top, tags=tags,
                    scores={k: round(x, 4) for k, x in scores.items() if x >= 0.05})
        except Exception as e:                           # one bad clip is one bad clip
            say(ok=False, key=c.get("key", ""), why=str(e)[:160])
    say(ok=True, step="done")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        say(ok=False, step="fatal", why=str(e)[:300])
        sys.exit(1)
