"""Hush's decision logic, driven by a fake clock: run with  python3 hush/tests/test_ducker.py"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "agent"))

import settings  # noqa: E402
from demo import DemoMedia  # noqa: E402
from ducker import Ducker  # noqa: E402

TICK = 0.02   # the real loop runs at 50 Hz


class Audio:
    """Fake mixer: sound is on or off because the test says so."""
    kind = "test"
    smooth = True

    def __init__(self):
        self.level = 0.8
        self.loud = False
        self.writes = 0

    def peak(self, exes):
        return (0.35, "adobe premiere pro.exe") if (self.loud and exes) else (0.0, "")

    def volume(self):
        return self.level

    def set_volume(self, v):
        self.level = v
        self.writes += 1


def run(d, audio, seconds, t0=0.0, loud=None):
    """Tick the ducker for a while and return the clock we got to."""
    t = t0
    if loud is not None:
        audio.loud = loud
    end = t0 + seconds
    while t < end:
        t += TICK
        d.tick(t)
    return t


def conf(**over):
    c = dict(settings.DEFAULTS)
    c.update(over)
    return c


fails = []


def check(name, got, want):
    ok = got == want if not isinstance(want, float) else abs(got - want) < 0.02
    print(("  ok   " if ok else "  FAIL ") + f"{name}: {got!r}" + ("" if ok else f" (want {want!r})"))
    if not ok:
        fails.append(name)


print("volume mode")
a, m = Audio(), DemoMedia()
d = Ducker(a, m, conf(duck_to=20, fade_down_ms=120, fade_up_ms=500, hold_ms=700))
t = run(d, a, 0.2, loud=False)
check("rests at the user's own level", a.level, 0.80)
t = run(d, a, 0.3, t, loud=True)
check("ducks to 20% of it", a.level, 0.16)
check("says which app did it", d.state()["trigger"], "Premiere Pro")
t = run(d, a, 0.3, t, loud=False)
check("still down during the hold", a.level, 0.16)
t = run(d, a, 1.4, t)
check("back up after hold + fade", a.level, 0.80)
check("not active any more", d.state()["active"], False)

print("\nthe fade is gradual, not a jump")
a, m = Audio(), DemoMedia()
d = Ducker(a, m, conf(duck_to=0, fade_down_ms=200))
run(d, a, 0.1, loud=True)
mid = a.level
check("half way down after 100ms of a 200ms fade", 0.25 < mid < 0.60, True)

print("\nthe user moving Spotify's own slider becomes the new normal")
a, m = Audio(), DemoMedia()
d = Ducker(a, m, conf(duck_to=50))
t = run(d, a, 0.2, loud=False)
a.level = 0.50                      # user drags Spotify down in the Windows mixer
t = run(d, a, 0.2, t)
t = run(d, a, 0.3, t, loud=True)
check("ducks relative to the new level", a.level, 0.25)
t = run(d, a, 2.0, t, loud=False)
check("returns to the new level, not the old one", a.level, 0.50)

print("\nshort blips are ignored in pause mode (attack)")
a, m = Audio(), DemoMedia()
d = Ducker(a, m, conf(mode="pause", attack_ms=250, hold_ms=1500))
t = run(d, a, 0.12, loud=True)      # a 120ms scrub
t = run(d, a, 0.3, t, loud=False)
check("music kept playing", m.is_playing, True)
t = run(d, a, 0.4, t, loud=True)    # a real play
check("paused once the sound lasted", m.is_playing, False)
check("and we know we are the one who paused it", d.state()["paused_by_us"], True)
t = run(d, a, 0.5, t, loud=False)
check("still paused inside the hold", m.is_playing, False)
t = run(d, a, 1.3, t)
check("resumed after the hold", m.is_playing, True)

print("\nwe never resume music the user paused themselves")
a, m = Audio(), DemoMedia()
d = Ducker(a, m, conf(mode="pause", attack_ms=0, hold_ms=100))
m.is_playing = False                # user paused Spotify
t = run(d, a, 0.3, loud=True)
t = run(d, a, 0.6, t, loud=False)
check("left paused", m.is_playing, False)
check("we did not claim it", d.state()["paused_by_us"], False)

print("\nswitching mode undoes what the other mode did")
a, m = Audio(), DemoMedia()
d = Ducker(a, m, conf(mode="volume", duck_to=10))
t = run(d, a, 0.4, loud=True)
check("ducked", a.level, 0.08)
d.conf = settings.apply_patch(dict(d.conf), {"mode": "pause"})
t = run(d, a, 0.4, t)
check("volume given back when we switch to pause", a.level, 0.80)
check("and now it pauses instead", m.is_playing, False)

print("\nturning Hush off gives everything back")
a, m = Audio(), DemoMedia()
d = Ducker(a, m, conf(mode="volume", duck_to=0))
t = run(d, a, 0.4, loud=True)
d.conf["enabled"] = False
t = run(d, a, 0.1, t)
check("volume restored", a.level, 0.80)
check("state says off", d.state()["enabled"], False)

print("\nSpotify closed is not an error")
a, m = Audio(), DemoMedia()
a.volume = lambda: None
d = Ducker(a, m, conf())
run(d, a, 0.3, loud=True)
check("level is unknown, nothing crashed", d.state()["level"], None)

print("\nwe do not rewrite the same volume every tick")
a, m = Audio(), DemoMedia()
d = Ducker(a, m, conf(duck_to=20, fade_down_ms=0, fade_up_ms=0))
run(d, a, 1.0, loud=True)
check("one write to go down, not 50", a.writes <= 3, True)

print("\nrelease() on shutdown")
a, m = Audio(), DemoMedia()
d = Ducker(a, m, conf(mode="pause", attack_ms=0))
run(d, a, 0.2, loud=True)
d.release()
check("music resumed", m.is_playing, True)

print("\nkilled while Spotify is turned down")
# The note lives next to the config, so keep this test out of the real one.
import json, tempfile  # noqa: E402
settings.CONF_DIR = Path(tempfile.mkdtemp())
settings.HELD = settings.CONF_DIR / "held.json"

a, m = Audio(), DemoMedia()
a.level = 0.80
d = Ducker(a, m, conf(duck_to=20, fade_down_ms=0, attack_ms=0))
run(d, a, 0.4, loud=True)
check("Spotify is down", round(a.level, 2), 0.16)
check("a note says what it was", settings.held(), 0.8)

# no release(): the process was killed. The level stays where we left it.
killed = a.level
a2, m2 = Audio(), DemoMedia()
a2.level = killed
d2 = Ducker(a2, m2, conf(duck_to=20, fade_down_ms=0, attack_ms=0))
run(d2, a2, 0.1, loud=False)
check("the next run gives it back", round(a2.level, 2), 0.80)
check("and the note is gone", settings.held(), None)
check("it does not fight the user afterwards", d2.base, 0.8)

print("\nended cleanly: nothing is left behind")
a3, m3 = Audio(), DemoMedia()
d3 = Ducker(a3, m3, conf(duck_to=20, fade_down_ms=0, fade_up_ms=0, attack_ms=0))
run(d3, a3, 0.4, loud=True)
check("the note is there while it is down", settings.held() is not None, True)
run(d3, a3, 2.0, loud=False)
check("and taken away once it is back up", settings.held(), None)
d3.release()
check("release leaves none either", settings.held(), None)

a4, m4 = Audio(), DemoMedia()
d4 = Ducker(a4, m4, conf(duck_to=20, fade_down_ms=0, attack_ms=0))
run(d4, a4, 0.3, loud=True)
d4.release()
check("a clean shutdown mid-duck restores and clears", (round(a4.level, 2), settings.held()), (0.8, None))

print("\n" + (f"{len(fails)} FAILED: {fails}" if fails else "all checks passed"))
sys.exit(1 if fails else 0)
