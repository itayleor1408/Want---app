import json, threading
from .paths import settings_file

DEFAULTS = {
    "language": "he",          # he | en | auto
    "model": "auto",           # auto | ivrit-turbo | large-v3-turbo | large-v3 | small
    "device": "auto",          # auto | cuda | cpu
    "accent": "violet",        # violet | blue | green | amber | rose
    "text_size": "m",          # s | m | l
    "theme": "dark",           # dark | black
    "make_previews": True,
    "fix_spelling": True,      # takes of one line correct each other's mis-heard words     # build smooth H.264 previews for iPhone HEVC / MKV
}
_lock = threading.Lock()

def load() -> dict:
    try:
        with open(settings_file(), encoding="utf-8") as f:
            return {**DEFAULTS, **json.load(f)}
    except Exception:
        return dict(DEFAULTS)

def save(changes: dict) -> dict:
    with _lock:
        s = load()
        s.update({k: v for k, v in changes.items() if k in DEFAULTS})
        with open(settings_file(), "w", encoding="utf-8") as f:
            json.dump(s, f, indent=2)
        return s
