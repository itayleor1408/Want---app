"""Fake backends, so Hush runs and can be tested anywhere (no Windows, nothing is touched).

  python agent.py --demo

The panel behaves exactly as it does on a real PC; the "Premiere Pro" sound is faked on a
10 second cycle, and POST /demo {"playing": true|false} drives it by hand (used by the tests).
"""
import time

TRACKS = [
    ("Teardrop", "Massive Attack"),
    ("Everything In Its Right Place (Remastered Deluxe Edition Bonus Track)",
     "Radiohead with the London Contemporary Orchestra"),
    ("Nightcall", "Kavinsky"),
    ("Svefn-g-englar", "Sigur Rós"),
]


class DemoAudio:
    kind = "demo"
    smooth = True

    def __init__(self, cycle=True):
        self.music = ["spotify.exe"]
        self.error = ""
        self.level = 0.80       # what Spotify's mixer slider says
        self.cycle = cycle      # make sound by itself, so the demo is alive
        self.forced = None      # set by POST /demo
        self.t0 = time.monotonic()

    def playing(self):
        if self.forced is not None:
            return self.forced
        if not self.cycle:
            return False
        return (time.monotonic() - self.t0) % 10 < 4   # 4s of sound, 6s of quiet

    def peak(self, exes):
        if not exes or not self.playing():
            return 0.0, ""
        return 0.35, "adobe premiere pro.exe"

    def volume(self):
        return self.level

    def set_volume(self, v):
        self.level = max(0.0, min(1.0, v))

    def seen(self):
        return ["adobe premiere pro.exe", "chrome.exe", "spotify.exe"]

    def apps(self):
        return {"premiere": True, "afterfx": False, "audition": False}


class DemoMedia:
    def __init__(self):
        self.i = 0
        self.is_playing = True
        self.found = True        # set False by POST /demo to act as if Spotify were closed

    def now(self):
        if not self.found:
            return {"found": False, "playing": False, "title": "", "artist": ""}
        title, artist = TRACKS[self.i % len(TRACKS)]
        return {"found": True, "playing": self.is_playing, "title": title, "artist": artist}

    def pause(self):
        self.is_playing = False

    def play(self):
        self.is_playing = True

    def next(self):
        self.i += 1
        self.is_playing = True

    def prev(self):
        self.i -= 1
        self.is_playing = True
