"""GPU acceleration setup.

The speech engine (CTranslate2) needs NVIDIA's cuBLAS and cuDNN libraries to run on the GPU.
They are too big to ship inside the installer (about 1.2 GB), so on first use they are fetched
once from NVIDIA's official Python packages on PyPI, checked against PyPI's SHA-256, and only
the DLLs are kept in %APPDATA%\\TakeReview\\gpu. Updates of the app never download them again.
"""
import glob, hashlib, json, os, sys, threading, time, urllib.request, zipfile
from .log import log
from .paths import data_dir

# Versions that match CTranslate2 4.x (CUDA 12, cuDNN 9). Pinned so every PC gets the same files.
PACKAGES = [("nvidia-cublas-cu12", "12.9.1.4"), ("nvidia-cudnn-cu12", "9.10.2.21")]
NEEDED = ["cublas64_12.dll", "cublasLt64_12.dll", "cudnn_ops64_9.dll", "cudnn_cnn64_9.dll"]
_lock = threading.Lock()
_dll_handles = []
progress = {"state": "unknown", "done_mb": 0, "total_mb": 0, "error": None}


def gpu_dir():
    d = data_dir() / "gpu"; d.mkdir(parents=True, exist_ok=True); return d


def add_dll_dirs():
    """Make the GPU DLLs findable, whether they came from our download or a developer's pip install."""
    if sys.platform != "win32" or _dll_handles: return
    dirs = [str(gpu_dir())]
    for sp in sys.path:
        dirs += glob.glob(os.path.join(sp, "nvidia", "*", "bin"))
    for d in dirs:
        if os.path.isdir(d):
            try:
                _dll_handles.append(os.add_dll_directory(d))
                os.environ["PATH"] = d + os.pathsep + os.environ.get("PATH", "")
            except OSError:
                pass


def cuda_devices():
    try:
        import ctranslate2
        return ctranslate2.get_cuda_device_count()
    except Exception:
        return 0


def libs_present():
    if sys.platform != "win32": return True   # Linux/macOS dev machines manage CUDA themselves
    add_dll_dirs()
    path = os.environ.get("PATH", "").split(os.pathsep)
    return all(any(os.path.isfile(os.path.join(d, n)) for d in path if d) for n in NEEDED)


def _wheel_url(pkg, ver):
    with urllib.request.urlopen(f"https://pypi.org/pypi/{pkg}/{ver}/json", timeout=30) as r:
        info = json.load(r)
    for f in info["urls"]:
        if f["filename"].endswith("win_amd64.whl"):
            return f["url"], f["size"], f["digests"]["sha256"]
    raise RuntimeError(f"No Windows package for {pkg} {ver}")


def ensure(on_status=lambda s: None):
    """Download the GPU libraries if they are missing. Returns None when ready, else a reason."""
    with _lock:
        if libs_present():
            progress.update(state="ready"); return None
        try:
            plan = [(p, v, *_wheel_url(p, v)) for p, v in PACKAGES]
            total = sum(p[3] for p in plan)
            progress.update(state="downloading", done_mb=0, total_mb=round(total / 1e6), error=None)
            done = 0
            for pkg, ver, url, size, sha in plan:
                tmp = gpu_dir() / f"{pkg}.download"
                h = hashlib.sha256()
                log.info("downloading %s %s (%d MB)", pkg, ver, size // 1_000_000)
                req = urllib.request.Request(url, headers={"User-Agent": "TakeReview"})
                with urllib.request.urlopen(req, timeout=60) as r, open(tmp, "wb") as out:
                    last = 0
                    while True:
                        chunk = r.read(1 << 20)
                        if not chunk: break
                        out.write(chunk); h.update(chunk); done += len(chunk)
                        progress["done_mb"] = round(done / 1e6)
                        if time.time() - last > 0.5:
                            last = time.time(); on_status(progress)
                if h.hexdigest() != sha:
                    tmp.unlink(missing_ok=True)
                    raise RuntimeError(f"{pkg} download was damaged (checksum mismatch). Try again.")
                with zipfile.ZipFile(tmp) as z:
                    for m in z.infolist():
                        name = os.path.basename(m.filename)
                        if name.lower().endswith(".dll") and "/bin/" in m.filename:
                            with z.open(m) as src, open(gpu_dir() / name, "wb") as dst:
                                while True:
                                    b = src.read(1 << 20)
                                    if not b: break
                                    dst.write(b)
                tmp.unlink(missing_ok=True)
            _dll_handles.clear()
            if not libs_present():
                raise RuntimeError("GPU libraries were downloaded but some files are still missing.")
            progress.update(state="ready"); on_status(progress)
            log.info("GPU libraries ready in %s", gpu_dir())
            return None
        except Exception as e:
            log.error("GPU library setup failed: %s", e)
            progress.update(state="error", error=str(e)); on_status(progress)
            return f"Could not download the GPU libraries ({e})."
