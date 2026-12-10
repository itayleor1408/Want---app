"""Hush settings: one JSON file, defaults in one place."""
import json
import os
from pathlib import Path

CONF_DIR = Path(os.environ.get("APPDATA") or Path.home() / ".config") / "Hush"
CONF = CONF_DIR / "config.json"
# Written while Spotify is turned down, deleted the moment it is given back. If it is still
# there at startup, the last run was killed mid-duck and Spotify is sitting at a level the
# user never chose - and never would have found, because the slider that moved is a per-app
# one buried in the Windows mixer.
HELD = CONF_DIR / "held.json"

# The apps Hush can listen to. Keys are what the panel sends; "exe" is matched case-insensitively.
APPS = {
    "premiere": {"name": "Premiere Pro", "exe": ["adobe premiere pro.exe", "premiere pro.exe"]},
    "afterfx": {"name": "After Effects", "exe": ["afterfx.exe", "adobe after effects.exe"]},
    "audition": {"name": "Audition", "exe": ["adobe audition.exe", "audition.exe"]},
}
SPOTIFY_EXE = ["spotify.exe"]

# sensitivity 1..3 -> the peak level that counts as "this app is making sound".
# 1 only catches obvious sound, 3 catches a whisper. Real silence reports exactly 0.0.
THRESHOLD = {1: 0.020, 2: 0.006, 3: 0.0015}

# Pause is a heavier action than a fade, so it waits a little longer before acting
# and holds longer afterwards: scrubbing a timeline must not stop and start the music.
MODE_TIMING = {
    "volume": {"attack_ms": 0, "hold_ms": 700},
    "pause": {"attack_ms": 250, "hold_ms": 1500},
}

DEFAULTS = {
    "enabled": True,
    "mode": "volume",         # volume = turn Spotify down | pause = pause Spotify
    "duck_to": 20,            # volume mode: Spotify drops to this % of your normal volume
    "sensitivity": 2,         # 1 loud only / 2 normal / 3 quiet sounds too
    "attack_ms": 0,           # wait this long before acting (ignores tiny blips)
    "hold_ms": 700,           # stay down/paused this long after the sound stops
    "fade_down_ms": 120,
    "fade_up_ms": 500,
    "listen": ["premiere", "afterfx"],
    "music": "",              # which app is the music. "" means find Spotify by itself.
    "engine": "auto",         # auto | mixer | connect (connect = Spotify on another device)
    "lang": "en",
    "theme": "auto",
    "client_id": "",          # your own Spotify app, only needed for the Connect engine
    "refresh_token": "",
    "port": 8777,
}

# Keys the panel may change, with how to clean each value.
_CLEAN = {
    "enabled": bool,
    "mode": lambda v: v if v in ("volume", "pause") else "volume",
    "duck_to": lambda v: max(0, min(100, int(v))),
    "sensitivity": lambda v: max(1, min(3, int(v))),
    "attack_ms": lambda v: max(0, min(2000, int(v))),
    "hold_ms": lambda v: max(0, min(8000, int(v))),
    "fade_down_ms": lambda v: max(0, min(3000, int(v))),
    "fade_up_ms": lambda v: max(0, min(5000, int(v))),
    "listen": lambda v: [k for k in v if k in APPS],
    "music": lambda v: str(v).strip().lower()[:60],
    "engine": lambda v: v if v in ("auto", "mixer", "connect") else "auto",
    "lang": lambda v: v if v in ("en", "he") else "en",
    "theme": lambda v: v if v in ("auto", "dark", "light") else "auto",
    "client_id": lambda v: str(v).strip()[:120],
}


def load():
    conf = dict(DEFAULTS)
    try:
        conf.update(json.loads(CONF.read_text("utf-8")))
    except Exception:
        pass
    return conf


def save(conf):
    CONF_DIR.mkdir(parents=True, exist_ok=True)
    tmp = CONF.with_suffix(".tmp")
    tmp.write_text(json.dumps(conf, indent=2), "utf-8")
    tmp.replace(CONF)


def hold(base):
    """Remember, on disk, the level Spotify was at before we turned it down."""
    try:
        CONF_DIR.mkdir(parents=True, exist_ok=True)
        tmp = HELD.with_suffix(".tmp")
        tmp.write_text(json.dumps({"base": round(float(base), 4)}), "utf-8")
        tmp.replace(HELD)
    except Exception:
        pass


def held():
    """The level a killed run left Spotify away from, or None if the last run ended cleanly."""
    try:
        v = float(json.loads(HELD.read_text("utf-8"))["base"])
        return v if 0.0 <= v <= 1.0 else None
    except Exception:
        return None


def unhold():
    try:
        HELD.unlink()
    except Exception:
        pass


def apply_patch(conf, patch):
    """Merge what the panel sent, ignoring anything we don't know.

    Switching mode also moves the timings to that mode's defaults, unless the same
    patch sets them by hand: pause and fade want very different attack and hold.
    """
    patch = dict(patch or {})
    if patch.get("mode") in MODE_TIMING and patch["mode"] != conf.get("mode"):
        for k, v in MODE_TIMING[patch["mode"]].items():
            patch.setdefault(k, v)
    for k, v in patch.items():
        if k in _CLEAN:
            try:
                conf[k] = _CLEAN[k](v)
            except Exception:
                pass
    return conf


def music_exes(conf):
    """The app whose volume Hush moves: the pinned one, or Spotify by default."""
    pinned = (conf.get("music") or "").strip().lower()
    return [pinned] if pinned else list(SPOTIFY_EXE)


def threshold(conf):
    return THRESHOLD.get(int(conf.get("sensitivity", 2)), THRESHOLD[2])


def exes(conf):
    """The executable names we listen to, from the chosen apps."""
    out = []
    for key in conf.get("listen", []):
        out += APPS.get(key, {}).get("exe", [])
    return out


def app_of(exe):
    """Which app an executable name belongs to, for the panel's label."""
    low = (exe or "").lower()
    for key, app in APPS.items():
        if low in app["exe"]:
            return app["name"]
    return exe or ""
