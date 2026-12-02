"""Background workers: one transcription queue (GPU, one file at a time) and one preview queue."""
import os, threading, time, traceback
from .log import log
from . import media, settings, gpu, copy
from .paths import models_dir

MODELS = {
    "ivrit-turbo": "ivrit-ai/whisper-large-v3-turbo-ct2",   # best for Hebrew
    "large-v3-turbo": "large-v3-turbo",                      # fast, all languages
    "large-v3": "large-v3",                                  # slowest, most accurate multilingual
    "small": "small",                                        # for weak machines / testing
}

def pick_model(s):
    if s["model"] != "auto": return s["model"]
    return "ivrit-turbo" if s["language"] == "he" else "large-v3-turbo"

MODEL_MB = {"ivrit-turbo": 1620, "large-v3-turbo": 1620, "large-v3": 3090, "small": 490}

def _is_gpu_error(e):
    t = str(e).lower()
    return any(k in t for k in ("cuda", "cublas", "cudnn", "out of memory", "gpu"))

def _dir_mb(path):
    total = 0
    for root, _, files in os.walk(path):
        for f in files:
            try: total += os.path.getsize(os.path.join(root, f))
            except OSError: pass
    return total / 1e6

def new_prep():
    return {"stage": "idle", "device": None, "model": None, "model_mb": 0, "model_total_mb": 0,
            "gpu_mb": 0, "gpu_total_mb": 0, "error": None}

class Engine:
    """Loads faster-whisper lazily and keeps the model in memory between files."""
    def __init__(self, status_cb, notify):
        self.model = None; self.key = None; self.status_cb = status_cb; self.notify = notify; self.device = None
        self.forced_cpu = False; self.lock = threading.Lock(); self.prep = new_prep()

    def _say(self):
        p = self.prep
        parts = []
        if p["stage"] == "downloading":
            if p["model_total_mb"] and p["model_mb"] < p["model_total_mb"]:
                parts.append(f"speech model {p['model_mb'] / 1000:.1f} of {p['model_total_mb'] / 1000:.1f} GB")
            if p["gpu_total_mb"] and p["gpu_mb"] < p["gpu_total_mb"]:
                parts.append(f"GPU boost {p['gpu_mb'] / 1000:.1f} of {p['gpu_total_mb'] / 1000:.1f} GB")
            self.status_cb("Getting ready, one time only: " + " · ".join(parts) if parts else "Getting ready…")

    def _fetch(self, name, total_mb):
        """Download once (with visible progress), afterwards load straight from disk."""
        from faster_whisper.utils import download_model
        cache = str(models_dir())
        try:
            return download_model(name, cache_dir=cache, local_files_only=True)
        except Exception:
            pass
        log.info("downloading model %s", name)
        self.prep.update(stage="downloading", model_total_mb=total_mb, model_mb=0)
        done = threading.Event(); before = _dir_mb(cache)
        def watch():
            while not done.wait(0.7):
                self.prep["model_mb"] = min(total_mb, round(_dir_mb(cache) - before)); self._say()
        threading.Thread(target=watch, daemon=True).start()
        try:
            return download_model(name, cache_dir=cache)
        except Exception as e:
            raise RuntimeError("Could not download the speech model. Check the internet connection and try again. "
                               f"({type(e).__name__}: {e})")
        finally:
            done.set(); self.prep["model_mb"] = total_mb

    def load(self, s):
        with self.lock:
            return self._load(s)

    def _load(self, s):
        alias = pick_model(s); name = MODELS[alias]
        want = "cpu" if self.forced_cpu and s["device"] == "auto" else s["device"]
        key = (name, want)
        if self.model and self.key == key: return
        from faster_whisper import WhisperModel
        import numpy as np
        self.model = None
        self.prep.update(stage="checking", model=alias, error=None)
        gpu.add_dll_dirs()
        has_gpu = want != "cpu" and gpu.cuda_devices() > 0
        if want == "cuda" and not has_gpu:
            raise RuntimeError("Could not load the speech model: no NVIDIA GPU was found. Update the NVIDIA driver, or set Run on → Auto.")
        # The model and the GPU libraries download side by side on the first run.
        gpu_err = [None]
        def get_gpu():
            if not gpu.libs_present():
                self.prep["stage"] = "downloading"
                def tick(p):
                    self.prep.update(gpu_mb=p["done_mb"], gpu_total_mb=p["total_mb"]); self._say()
                gpu_err[0] = gpu.ensure(tick)
        t = threading.Thread(target=get_gpu, daemon=True)
        if has_gpu: t.start()
        try:
            path = self._fetch(name, MODEL_MB.get(alias, 1600))
        finally:
            if has_gpu: t.join()
        tries = []
        if has_gpu and not gpu_err[0]:
            tries.append(("cuda", "float16"))
        elif has_gpu and gpu_err[0]:
            if want == "cuda": raise RuntimeError("Could not load the speech model: " + gpu_err[0])
            self.notify("info", "Using the processor for now", gpu_err[0] + "\n\nTranscription works, only slower. "
                        "TakeReview tries the GPU again next time it starts.")
        if want != "cuda": tries.append(("cpu", "int8"))
        err = None
        for dev, ct in tries:
            try:
                self.prep["stage"] = "loading"
                self.status_cb(f"Loading the speech model on the {'GPU' if dev == 'cuda' else 'processor'}…")
                log.info("loading model %s on %s/%s", name, dev, ct)
                m = WhisperModel(path, device=dev, compute_type=ct, cpu_threads=max(4, (os.cpu_count() or 8) - 2))
                # A one-second warm-up catches broken GPU setups here instead of halfway through a file.
                list(m.transcribe(np.zeros(16000, dtype=np.float32), language="he", vad_filter=False)[0])
                self.model, self.device, self.key = m, dev, key
                self.prep.update(stage="ready", device=dev)
                log.info("model ready on %s", dev)
                return
            except Exception as e:
                err = e; log.warning("model load failed on %s: %s", dev, e)
                if dev == "cuda" and want == "auto":
                    self.notify("info", "Using the processor for now",
                                f"The GPU could not run the model:\n{e}\n\nTranscription works, only slower. Details are in Settings → Log.")
        self.prep.update(stage="error", error=str(err))
        raise RuntimeError(f"Could not load the speech model: {err}")

    def run(self, path, language, on_segment, on_progress, duration, on_stage):
        lang = None if language == "auto" else language
        on_stage("Reading audio")
        audio = media.decode_audio16k(path)
        dur = len(audio) / 16000 or duration or 1
        on_stage("Transcribing")
        try:
            return self._run(audio, lang, on_segment, on_progress, dur)
        except InterruptedError:
            raise
        except Exception as e:
            if self.device != "cuda" or not _is_gpu_error(e): raise
            log.warning("GPU failed mid-file, retrying on CPU: %s", e)
            self.notify("info", "Switched to the processor", f"The GPU stopped with an error, so TakeReview continues on the processor.\n\n{e}")
            self.forced_cpu = True; self.model = None
            self.load(settings.load())
            on_segment(None, 0, 0, "", [])  # tells the caller to clear partial lines
            return self._run(audio, lang, on_segment, on_progress, dur)

    def _run(self, audio, lang, on_segment, on_progress, dur):
        segs, info = self.model.transcribe(audio, language=lang, word_timestamps=True, vad_filter=True,
                                           vad_parameters={"min_silence_duration_ms": 500},
                                           beam_size=5, condition_on_previous_text=False)
        for i, sg in enumerate(segs):
            words = [(round(w.start, 3), round(w.end, 3), w.word.strip(), w.probability) for w in (sg.words or []) if w.word.strip()]
            on_segment(i, round(sg.start, 3), round(sg.end, 3), sg.text.strip(), words)
            on_progress(min(0.99, sg.end / dur))
        return info.language

class FakeEngine:
    """TAKEREVIEW_FAKE=1: no model. Speaks scripted takes (repeats, false starts, asides) for testing."""
    device = "fake"
    L = ["שלום, אני מציג לכם את המוצר החדש שלנו.",
         "הוא עוזר לכם להתארגן בבוקר בתוך דקה.",
         "המוצר הזה ישנה לכם את הבוקר.",
         "נסו אותו היום, הקישור בביו."]
    PLANS = [
        [L[0], "שלום, אני מציג", L[0], "אז", L[1], "אממ, המוצר הזה ישנה לכם את הבוקר.", "עוד פעם.", L[2], L[3]],
        [L[1], "ועכשיו הוא מגיע גם בצבע שחור.", L[3], "נסו אותו היום. הקישור נמצא בביו."],
        ["שלום, אני רוצה להראות לכם משהו חדש שלנו.", "המוצר הזה ישנע לכם את הבוקר.", "Try it today, link in bio."],
    ]
    def __init__(self, cb, notify):
        self.cb = cb; self.prep = new_prep(); self.lock = threading.Lock()
    def load(self, s):
        with self.lock:
            if self.prep["stage"] == "ready": return
            # Simulates the first-run download so the setup screens can be tested.
            total = int(os.environ.get("TAKEREVIEW_FAKE_DOWNLOAD", "0"))
            if total:
                self.prep.update(stage="downloading", model_total_mb=1620, gpu_total_mb=1250)
                for i in range(total):
                    self.prep.update(model_mb=1620 * (i + 1) // total, gpu_mb=1250 * (i + 1) // total)
                    self.cb(f"Getting ready, one time only: speech model {self.prep['model_mb']/1000:.1f} of 1.6 GB"); time.sleep(0.5)
            self.prep["stage"] = "loading"; self.cb("Loading the speech model on the GPU…"); time.sleep(0.6)
            self.prep.update(stage="ready", device="cuda", model=pick_model(s))
    def run(self, path, language, on_segment, on_progress, duration, on_stage):
        import zlib
        on_stage("Reading audio"); audio = media.decode_audio16k(path); duration = len(audio) / 16000
        on_stage("Transcribing")
        plan = self.PLANS[zlib.crc32(os.path.basename(path).encode()) % len(self.PLANS)]
        t = 0.5
        for i, text in enumerate(plan):
            ws = text.split(); dur = 0.36 * len(ws)
            if t + dur > duration - 0.2: break
            words = [(round(t + k * 0.36, 2), round(t + k * 0.36 + 0.3, 2), w, 0.45 if "אממ" in w else 0.95) for k, w in enumerate(ws)]
            on_segment(i, round(t, 2), round(t + dur, 2), text, words)
            on_progress(min(0.99, (t + dur) / duration)); t += dur + 1.0; time.sleep(0.15)
        return "he"

class Workers:
    def __init__(self, db, notify):
        self.db, self.notify = db, notify
        self.engine_status = "Idle"
        cb = lambda m: setattr(self, "engine_status", m)
        self.engine = (FakeEngine if os.environ.get("TAKEREVIEW_FAKE") else Engine)(cb, notify)
        self.wake_t, self.wake_p = threading.Event(), threading.Event()
        self.cancel_ids = set()
        self.events = []
        self.speed = None     # seconds of audio transcribed per second, measured on this computer
        # Files transcribed before videos existed (or interrupted mid-merge) get merged now.
        for f in db.q("SELECT id FROM files WHERE status='done' AND video_id IS NOT NULL AND id NOT IN (SELECT DISTINCT file_id FROM takes) ORDER BY added_at, id"):
            self.build_copy(f["id"]); self.events.clear()
        threading.Thread(target=self._prepare, daemon=True).start()
        threading.Thread(target=self._loop_transcribe, daemon=True).start()
        threading.Thread(target=self._loop_proxy, daemon=True).start()

    def _prepare(self):
        """Start downloading/loading at launch, so the model is warm before the first file arrives."""
        try:
            self.engine.load(settings.load())
            if self.engine_status.startswith(("Loading", "Getting")): self.engine_status = "Idle"
        except Exception as e:
            log.error("startup preparation failed: %s", e)
            self.engine_status = "Idle"
            self.notify("error", "The speech model could not start", f"{e}\n\nTakeReview tries again when you add files.")

    def kick(self): self.wake_t.set(); self.wake_p.set()

    def _loop_transcribe(self):
        while True:
            row = self.db.q("SELECT * FROM files WHERE status='queued' ORDER BY added_at, id LIMIT 1")
            if not row:
                self.engine_status = "Idle"; self.wake_t.wait(); self.wake_t.clear(); continue
            f = row[0]; fid = f["id"]
            s = settings.load()
            try:
                self.db.update(fid, status="loading", progress=0, error=None)
                self.engine.load(s)
                self.db.clear_transcript(fid)
                self.db.update(fid, status="transcribing", model=pick_model(s))
                t0 = time.time()
                def on_seg(i, a, b, text, words):
                    if fid in self.cancel_ids: raise InterruptedError
                    if i is None: self.db.clear_transcript(fid); return
                    self.db.add_segment(fid, i, a, b, text, words)
                def on_stage(name):
                    self.engine_status = f"{name} · {f['name']}"
                t_run = [None]
                def on_progress(p):
                    self.db.update(fid, progress=p)
                    if t_run[0] is None: t_run[0] = time.time(); return
                    el = time.time() - t_run[0]
                    if el > 3 and p > 0.02:
                        sp = p * (f["duration"] or 0) / el
                        self.speed = sp if self.speed is None else 0.7 * self.speed + 0.3 * sp
                lang = self.engine.run(f["path"], s["language"], on_seg, on_progress, f["duration"], on_stage)
                self.db.update(fid, status="done", progress=1, language=lang, finished_at=time.time())
                self.build_copy(fid)
                log.info("transcribed %s in %.1fs (%s)", f["name"], time.time() - t0, self.engine.device)
            except InterruptedError:
                self.cancel_ids.discard(fid); log.info("cancelled %s", f["name"])
            except Exception as e:
                log.error("transcription failed for %s\n%s", f["path"], traceback.format_exc())
                self.engine_status = "Idle"
                if not self.db.file(fid): continue
                self.db.update(fid, status="error", error=str(e))
                if "speech model" in str(e):
                    # The model itself is broken: do not burn through the whole queue with the same error.
                    n = self.db.x("UPDATE files SET status='error', error=? WHERE status='queued'", (str(e),)).rowcount
                    self.notify("error", "The speech model could not start",
                                f"{e}\n\n{n + 1} file(s) are waiting. Fix the problem, then press “Retry failed”.")
                else:
                    self.notify("error", "Transcription failed", f"{f['name']}: {e}")

    def build_copy(self, fid):
        """Merge a finished file into its video's copy and tell the user what changed."""
        f = self.db.file(fid)
        if not f or not f["video_id"]: return
        try:
            st = copy.assign_file(self.db, f["video_id"], fid)
        except Exception:
            log.error("building the copy failed for %s\n%s", f["name"], traceback.format_exc())
            self.notify("error", "Could not sort the takes", f"{f['name']}: see Settings → Log."); return
        v = self.db.q("SELECT * FROM videos WHERE id=?", (f["video_id"],))
        if v and v[0]["auto_title"]:
            first = self.db.q("SELECT text FROM lines WHERE video_id=? AND kind='line' ORDER BY position LIMIT 1", (f["video_id"],))
            if first: self.db.x("UPDATE videos SET title=? WHERE id=?", (copy.title_from(first[0]["text"]), f["video_id"]))
        self.db.x("UPDATE videos SET updated_at=? WHERE id=?", (time.time(), f["video_id"]))
        self.events.append({"video_id": f["video_id"], "file": f["name"], **st})
        log.info("copy: %s -> %s", f["name"], st)

    def _loop_proxy(self):
        while True:
            if not settings.load()["make_previews"]:
                self.wake_p.wait(5); self.wake_p.clear(); continue
            row = self.db.q("SELECT * FROM files WHERE proxy_status='queued' ORDER BY added_at, id LIMIT 1")
            if not row: self.wake_p.wait(); self.wake_p.clear(); continue
            f = row[0]
            try:
                self.db.update(f["id"], proxy_status="making", proxy_progress=0)
                out = media.make_proxy(f["id"], f["path"], f["has_video"], f["duration"],
                                       lambda p: self.db.update(f["id"], proxy_progress=p))
                if self.db.file(f["id"]): self.db.update(f["id"], proxy_status="ready", proxy_path=out, proxy_progress=1)
            except Exception as e:
                log.error("preview failed for %s: %s", f["path"], e)
                if self.db.file(f["id"]): self.db.update(f["id"], proxy_status="error", error=None)
