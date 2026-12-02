"""Probing (PyAV) and preview proxies (ffmpeg). Originals are only ever read."""
import os, re, shutil, subprocess, sys, threading
from pathlib import Path
import av
from .log import log
from .paths import proxy_dir

VIDEO_EXT = {".mp4", ".mov", ".mkv", ".m4v", ".avi", ".webm", ".mts"}
AUDIO_EXT = {".wav", ".mp3", ".m4a", ".aac", ".flac", ".ogg", ".opus"}
MEDIA_EXT = VIDEO_EXT | AUDIO_EXT
# Codecs WebView2 (Chromium) plays without extensions.
PLAYABLE_V = {"h264", "vp8", "vp9", "av1"}
PLAYABLE_CONTAINER = {".mp4", ".mov", ".m4v", ".webm"}
NO_WINDOW = 0x08000000 if sys.platform == "win32" else 0
# Every child gets stdin=DEVNULL: the engine's own stdin is a pipe the shell holds open, and on Windows
# a child inheriting a pipe that another thread is reading freezes the whole engine.

def ffmpeg_bin():
    p = shutil.which("ffmpeg")
    if p: return p
    try:
        import imageio_ffmpeg; return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return None

def expand(paths):
    """Files and folders -> (media files, skipped files)."""
    media, skipped = [], []
    for p in paths:
        p = Path(p)
        if p.is_dir():
            for f in sorted(p.rglob("*")):
                if f.is_file() and not f.name.startswith("."):
                    (media if f.suffix.lower() in MEDIA_EXT else skipped).append(str(f))
        elif p.is_file():
            (media if p.suffix.lower() in MEDIA_EXT else skipped).append(str(p))
        else:
            skipped.append(str(p))
    return media, skipped

def _is_cover_art(s):
    try: return bool(s.disposition & av.stream.Disposition.attached_pic)
    except Exception: return False

def probe(path: str) -> dict:
    try:
        c = av.open(path)
    except av.error.InvalidDataError:
        raise ValueError("the file looks damaged, or is not really a video/audio file.")
    except PermissionError:
        raise ValueError("Windows would not let TakeReview read it (is it open in another app?).")
    except Exception as e:
        raise ValueError(f"could not be read ({type(e).__name__}).")
    with c:
        dur = (c.duration or 0) / 1_000_000
        vs = [s for s in c.streams.video if not _is_cover_art(s)]
        if not c.streams.audio:
            raise ValueError("This file has no audio track, so there is nothing to transcribe.")
        a = c.streams.audio[0]
        if not dur and a.duration and a.time_base: dur = float(a.duration * a.time_base)
        v = vs[0] if vs else None
        ext = Path(path).suffix.lower()
        info = dict(path=path, name=Path(path).name, size=os.path.getsize(path), ext=ext, duration=round(dur, 3),
                    has_video=bool(v), vcodec=v.codec_context.name if v else None,
                    width=v.codec_context.width if v else None, height=v.codec_context.height if v else None)
        if v:
            playable = info["vcodec"] in PLAYABLE_V and ext in PLAYABLE_CONTAINER
            info["proxy_status"] = "not_needed" if playable else "queued"
        else:
            info["proxy_status"] = "not_needed" if ext in {".wav", ".mp3", ".m4a", ".aac", ".ogg", ".opus", ".flac"} else "queued"
        return info

def decode_audio16k(path):
    """Mono 16 kHz float32 for the speech model, decoded by ffmpeg (handles every iPhone/camera format)."""
    import numpy as np
    ff = ffmpeg_bin()
    if not ff: raise RuntimeError("ffmpeg was not found. Run setup.bat again.")
    cmd = [ff, "-nostdin", "-hide_banner", "-loglevel", "error", "-i", path, "-map", "0:a:0", "-vn",
           "-ac", "1", "-ar", "16000", "-f", "f32le", "-"]
    p = subprocess.Popen(cmd, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE, creationflags=NO_WINDOW)
    _current.add(p)
    try:
        out, err = p.communicate()
    finally:
        _current.discard(p)
    if p.returncode != 0 or not out:
        msg = err.decode("utf-8", "replace").strip().splitlines()
        raise RuntimeError("Could not read the audio: " + (msg[-1] if msg else "unknown ffmpeg error"))
    return np.frombuffer(out, dtype=np.float32).copy()

_current = set()
def kill_children():
    """Called on exit so no ffmpeg keeps running after the window closes."""
    for p in list(_current):
        try: p.kill()
        except Exception: pass

_thumb_lock = threading.Lock()
def thumbnail(fid, src, duration):
    """Small JPEG frame for the file list and the player poster. Cached; None if it cannot be made."""
    out = proxy_dir() / f"thumb_{fid}.jpg"
    if out.exists(): return str(out)
    ff = ffmpeg_bin()
    if not ff: return None
    with _thumb_lock:
        if out.exists(): return str(out)
        at = f"{min(1.0, (duration or 0) / 3):.2f}"
        tmp = out.with_suffix(".part.jpg")
        r = subprocess.run(stdin=subprocess.DEVNULL, args=[ff, "-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-ss", at, "-i", src, "-frames:v", "1",
                            "-vf", "scale=480:-2", "-q:v", "4", str(tmp)], capture_output=True, creationflags=NO_WINDOW, timeout=30)
        if r.returncode == 0 and tmp.exists():
            os.replace(tmp, out); return str(out)
        return None

def make_proxy(fid, src, has_video, duration, on_progress):
    """Smooth-scrubbing preview: 720p H.264 (NVIDIA encoder if present), or AAC audio for odd audio files."""
    ff = ffmpeg_bin()
    if not ff: raise RuntimeError("ffmpeg was not found. Run setup.bat again.")
    out = proxy_dir() / f"{fid}.{'mp4' if has_video else 'm4a'}"
    tmp = out.with_suffix(".part" + out.suffix)
    encoders = (["h264_nvenc", "-preset", "p4", "-cq", "26"], ["libx264", "-preset", "veryfast", "-crf", "24"]) if has_video else ([],)
    last_err = ""
    for enc in encoders:
        cmd = [ff, "-y", "-hide_banner", "-nostdin", "-i", src]
        if has_video:
            cmd += ["-map", "0:v:0", "-map", "0:a:0", "-vf", "scale=-2:'min(720,ih)'", "-pix_fmt", "yuv420p", "-c:v", *enc]
        else:
            cmd += ["-map", "0:a:0", "-vn"]
        cmd += ["-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-progress", "pipe:1", "-nostats", str(tmp)]
        p = subprocess.Popen(cmd, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8",
                             errors="replace", creationflags=NO_WINDOW)
        _current.add(p)
        errbuf = []
        t = threading.Thread(target=lambda: errbuf.append(p.stderr.read()), daemon=True); t.start()  # avoid pipe deadlock
        for line in p.stdout:
            m = re.match(r"out_time_us=(\d+)", line)
            if m and duration: on_progress(min(0.99, int(m.group(1)) / 1e6 / duration))
        p.wait(); t.join(); _current.discard(p)
        err = errbuf[0] if errbuf else ""
        if p.returncode == 0:
            os.replace(tmp, out); return str(out)
        last_err = err[-600:]
        log.warning("proxy encoder %s failed for %s", enc[0] if enc else "audio", src)
    try: tmp.unlink()
    except OSError: pass
    lines = last_err.strip().splitlines()
    raise RuntimeError("Could not build a preview: " + (lines[-1] if lines else "unknown ffmpeg error"))
