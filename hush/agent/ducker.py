"""The decision: is an Adobe app making sound right now, and what should Spotify do about it.

Pure logic. It is handed an audio backend (peak meters + Spotify's mixer volume) and a media
backend (pause / play / next / previous / now playing), so it runs the same on Windows and
against the fake backends in demo.py, which is how the tests drive it.
"""
import settings


def approach(cur, target, dt, ms):
    """Move cur towards target, taking ms milliseconds for the whole trip."""
    if ms <= 0 or dt <= 0:
        return target if ms <= 0 else cur
    step = dt / (ms / 1000.0)
    if abs(target - cur) <= step:
        return target
    return cur + step * (1 if target > cur else -1)


class Ducker:
    def __init__(self, audio, media, conf):
        self.audio = audio
        self.media = media
        self.conf = conf
        self.gain = 1.0          # volume mode: what we multiply Spotify's own level by
        self.base = None         # Spotify's own level, the one the user set
        self.applied = None      # the level we last wrote, to notice the user moving the slider
        self.want = False        # should Spotify be out of the way right now
        self.loud_since = None
        self.last_loud = None
        self.paused_by_us = False
        self.acted_mode = None
        self.peak = 0.0
        self.trigger = ""
        self.last = None
        self.marked = False      # is there a note on disk saying we are holding Spotify down
        self.rescue = settings.held()   # a level the last run was killed before giving back

    # ---------- volume mode ----------
    def _volume(self, target):
        cur = self.audio.volume()
        if cur is None:                      # Spotify is not in the mixer (closed, or on a speaker)
            self.base = self.applied = None
            return
        if self.rescue is not None:
            # The last run was killed while Spotify was turned down, so the level we are
            # looking at is ours, not the user's. Give theirs back before anything else.
            self.base = self.rescue
            self.rescue = None
            settings.unhold()
            self.marked = False
            self.audio.set_volume(self.base)
            self.applied = self.base
            cur = self.base
        if self.base is None:
            self.base = cur
        # At rest, Spotify's level is the user's to set: if they moved it, that is the new normal.
        elif self.gain >= 0.999 and self.applied is not None and abs(cur - self.applied) > 0.02:
            self.base = cur
        want = max(0.0, min(1.0, round(self.base * target, 4)))
        down = target < 0.999
        if down and not self.marked:         # write the note before the first step down, not after
            settings.hold(self.base)
            self.marked = True
        if self.applied is None or abs(want - self.applied) > 0.004:
            self.audio.set_volume(want)
            self.applied = want
        if not down and self.marked:
            settings.unhold()
            self.marked = False

    def _restore_volume(self):
        self.gain = 1.0
        if self.base is not None:
            self.audio.set_volume(self.base)
            self.applied = self.base
        if self.marked:
            settings.unhold()
            self.marked = False

    # ---------- pause mode ----------
    def _pause(self, want):
        if want and not self.paused_by_us:
            if self.media.now().get("playing"):
                self.media.pause()
                self.paused_by_us = True
        elif not want and self.paused_by_us:
            self.media.play()
            self.paused_by_us = False

    def _resume(self):
        if self.paused_by_us:
            self.media.play()
            self.paused_by_us = False

    # ---------- the loop ----------
    def tick(self, now):
        dt = 0.0 if self.last is None else max(0.0, min(0.5, now - self.last))
        self.last = now
        conf = self.conf
        on = bool(conf.get("enabled", True))
        mode = conf.get("mode", "volume")

        self.peak, exe = self.audio.peak(settings.exes(conf))
        if getattr(self.media, "blind", False):
            # Nothing can read the media session here, so hand it what the mixer knows instead.
            mp, _ = self.audio.peak(settings.music_exes(conf))
            self.media.hint(self.audio.volume() is not None, mp)
        loud = on and self.peak >= settings.threshold(conf)
        if loud:
            self.loud_since = now if self.loud_since is None else self.loud_since
            self.last_loud = now
            self.trigger = settings.app_of(exe)
        else:
            self.loud_since = None

        # Enter once the sound has lasted through the attack; stay while the hold has not run out.
        entered = loud and (now - self.loud_since) * 1000 >= conf.get("attack_ms", 0)
        holding = self.last_loud is not None and (now - self.last_loud) * 1000 <= conf.get("hold_ms", 700)
        self.want = bool(on and (entered or (self.want and holding)))
        if not self.want:
            self.trigger = ""

        # Changing mode (or switching off) must undo what the other mode did.
        if self.acted_mode and (self.acted_mode != mode or not on):
            if self.acted_mode == "volume":
                self._restore_volume()
            else:
                self._resume()
        self.acted_mode = mode if on else None

        if not on:
            return self.state()
        if mode == "pause":
            self._pause(self.want)
        else:
            target = max(0.0, min(1.0, conf.get("duck_to", 20) / 100.0)) if self.want else 1.0
            ms = conf.get("fade_down_ms", 120) if target < self.gain else conf.get("fade_up_ms", 500)
            if not getattr(self.audio, "smooth", True):
                ms = 0                       # a remote device cannot be faded, so step straight there
            self.gain = approach(self.gain, target, dt, ms)
            self._volume(self.gain)
        return self.state()

    def retarget(self, audio, media):
        """Swap backends (the PC's mixer <-> a Spotify Connect device), giving the old one back."""
        self.release()
        self.audio, self.media = audio, media
        self.base = self.applied = None
        self.gain = 1.0

    def release(self):
        """Give Spotify back exactly as we found it. Runs on shutdown, always."""
        self._restore_volume()
        self._resume()
        self.want = False
        self.acted_mode = None

    def state(self):
        mode = self.conf.get("mode", "volume")
        now = self.media.now()
        if mode == "pause":
            level = None if not now.get("found") else (0 if self.paused_by_us else 100)
        elif self.base is None:
            level = None
        else:
            level = round(self.base * self.gain * 100)
        return {
            "enabled": bool(self.conf.get("enabled", True)),
            "mode": mode,
            "active": self.want,
            "trigger": self.trigger,
            "peak": round(self.peak, 4),
            "level": level,
            "paused_by_us": self.paused_by_us,
            "spotify": now,
            "engine": getattr(self.audio, "kind", "none"),
        }
