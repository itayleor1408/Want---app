"""TakeReview engine: the local process that transcribes and serves media to the desktop window.

Started by the Electron shell (main.js). Prints one JSON line {"ready": true, "port": ..., "token": ...}
on stdout when it is listening, and exits by itself when the shell goes away (stdin closes).

    python engine.py                 run the engine (what the desktop app does)
    python engine.py --browser       open the UI in a normal browser, for development
    python engine.py --selftest      check that every bundled part loads (used by the build)
"""
import os, sys, json, threading, atexit

HERE = os.path.dirname(os.path.abspath(sys.executable if getattr(sys, "frozen", False) else __file__))
sys.path.insert(0, HERE)
# Console-less starts (pythonw, packaged) have no stdout/stderr: printing would crash.
if sys.stdout is None: sys.stdout = open(os.devnull, "w", encoding="utf-8")
if sys.stderr is None: sys.stderr = open(os.devnull, "w", encoding="utf-8")
os.environ.setdefault("HF_HUB_DISABLE_PROGRESS_BARS", "1")
os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")   # plain HTTPS downloads: predictable progress, fewer moving parts

VERSION = "0.5.0"


def selftest():
    """Loads every heavy dependency the packaged engine needs and runs it on synthetic audio."""
    import numpy as np, wave, tempfile
    from core import media, gpu
    out = {"version": VERSION}
    import ctranslate2, av, faster_whisper
    out["ctranslate2"] = ctranslate2.__version__
    out["faster_whisper"] = faster_whisper.__version__
    out["av"] = av.__version__
    out["cuda_devices"] = gpu.cuda_devices()
    out["ffmpeg"] = bool(media.ffmpeg_bin())
    # 3 s of tone with a gap, through the real decode path (bundled ffmpeg) and the real VAD model.
    sr = 16000
    t = np.arange(sr * 3) / sr
    sig = (0.3 * np.sin(2 * np.pi * 220 * t) * (t % 1.5 < 1.0)).astype(np.float32)
    p = os.path.join(tempfile.mkdtemp(), "selftest.wav")
    with wave.open(p, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((sig * 32767).astype(np.int16).tobytes())
    audio = media.decode_audio16k(p)
    out["decoded_seconds"] = round(len(audio) / sr, 2)
    from faster_whisper.vad import get_speech_timestamps, VadOptions
    get_speech_timestamps(audio, VadOptions())
    out["vad"] = True
    assert abs(out["decoded_seconds"] - 3) < 0.1, out
    print(json.dumps({"selftest": "ok", **out}), flush=True)


def wait_for_exit(pid):
    """Block until process `pid` has ended."""
    if sys.platform == "win32":
        import ctypes
        k = ctypes.windll.kernel32
        h = k.OpenProcess(0x00100000, False, pid)        # SYNCHRONIZE
        if not h: return
        k.WaitForSingleObject(h, 0xFFFFFFFF)
        k.CloseHandle(h)
    else:
        import time
        while os.getppid() == pid:
            time.sleep(1)


def main():
    if "--selftest" in sys.argv:
        selftest(); return
    if os.environ.get("TAKEREVIEW_HANG_DUMP"):
        # Diagnostics: print every thread's stack if the process stops answering (works even with the GIL held).
        import faulthandler
        faulthandler.dump_traceback_later(int(os.environ["TAKEREVIEW_HANG_DUMP"]), repeat=True, file=sys.stderr)
    # Load every native library here, on the main thread, before any worker thread exists.
    # On Windows, loading a DLL (numpy/OpenBLAS, CTranslate2) from a worker thread while other
    # threads start deadlocks the whole process on the system loader lock.
    import numpy, av  # noqa: F401
    try:
        import ctranslate2, faster_whisper  # noqa: F401
    except Exception as e:  # the app still opens and reports the problem when transcribing
        print(f"speech engine import failed: {e}", file=sys.stderr)
    from core.log import setup, log
    from core.db import DB
    from core import server, media
    from core.api import Api
    setup()
    log.info("TakeReview engine %s starting (Python %s, %s)", VERSION, sys.version.split()[0], sys.platform)
    atexit.register(media.kill_children)

    def crash(t, v, tb):
        import traceback
        log.error("unexpected error\n%s", "".join(traceback.format_exception(t, v, tb)))
    sys.excepthook = crash
    threading.excepthook = lambda a: crash(a.exc_type, a.exc_value, a.exc_traceback)

    db = DB()
    holder = {}

    class Lazy:  # the server needs the api, the api needs the server's port
        def __getattr__(self, n): return getattr(holder["api"], n)
    port = server.start(db, api=Lazy(), port=int(os.environ.get("TAKEREVIEW_PORT", "0")))
    holder["api"] = Api(db, port, server.TOKEN, VERSION)
    from core import bridge
    bridge.start(holder["api"])

    if "--browser" in sys.argv:
        import webbrowser
        url = f"http://127.0.0.1:{port}/?engine=http://127.0.0.1:{port}&t={server.TOKEN}"
        print("Open:", url, flush=True)
        if "--no-open" not in sys.argv: webbrowser.open(url)
        threading.Event().wait()
        return

    print(json.dumps({"ready": True, "port": port, "token": server.TOKEN, "version": VERSION}), flush=True)
    parent = int(os.environ.get("TAKEREVIEW_PARENT_PID") or 0)
    if parent:
        wait_for_exit(parent)          # the desktop app: leave when it is gone (quit, crash, update)
    else:
        try:                           # tests and tools: leave when our stdin closes
            while sys.stdin.read(1024):
                pass
        except Exception:
            pass
    log.info("shell went away, engine exiting")
    media.kill_children()
    os._exit(0)


if __name__ == "__main__":
    main()
