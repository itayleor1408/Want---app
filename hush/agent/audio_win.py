"""Windows audio: per-app peak meters, and the music app's own slider in the Volume Mixer.

Turning the music down here is exactly what dragging its slider in the Windows Volume Mixer
does: no Spotify account, instant, works on a free one.

Everything in this file touches COM, so it must only ever be used from the one thread that
called CoInitialize (the duck loop in agent.py). The web thread reads a snapshot instead.
"""
import time

from pycaw.pycaw import AudioUtilities

try:  # the meter interface moved between pycaw versions
    from pycaw.api.audiometerinformation import IAudioMeterInformation
except Exception:  # pragma: no cover - depends on the installed pycaw
    from pycaw.pycaw import IAudioMeterInformation

import settings


class WindowsAudio:
    kind = "mixer"
    smooth = True          # a local mixer can be faded smoothly

    def __init__(self, rescan_every=2.0):
        self.rescan_every = rescan_every
        self.music = list(settings.SPOTIFY_EXE)   # which app is "the music"; agent keeps this in step
        self.error = ""
        self._next_scan = 0.0
        self._sessions = []    # [(exe, meter, volume)] - everything in the mixer, matched later

    def scan(self):
        """Re-read the mixer. An app only appears once it has actually played something."""
        try:
            found = AudioUtilities.GetAllSessions()
        except Exception as e:
            # Keep the sessions we already have: a failed scan must not look like "nothing is open".
            self.error = f"{type(e).__name__}: {e}"[:120]
            return False
        fresh = []
        for s in found:
            try:
                exe = (s.Process.name() if s.Process else "").lower()
            except Exception:
                continue
            if not exe:
                continue
            meter = volume = None
            try:
                meter = s._ctl.QueryInterface(IAudioMeterInformation)
            except Exception:
                pass
            try:
                volume = s.SimpleAudioVolume
            except Exception:
                pass
            fresh.append((exe, meter, volume))
        self._sessions = fresh
        self.error = ""
        return True

    def _fresh(self):
        now = time.monotonic()
        if now >= self._next_scan:
            self._next_scan = now + self.rescan_every
            self.scan()

    def _stale(self):
        self._next_scan = 0.0   # something died: re-read on the next tick

    def _music(self):
        want = {e.lower() for e in (self.music or settings.SPOTIFY_EXE)}
        return [v for exe, _, v in self._sessions if exe in want and v is not None]

    def peak(self, exes):
        """The loudest of the apps we listen to right now, and which one it was."""
        self._fresh()
        want = {e.lower() for e in exes}
        best, who = 0.0, ""
        for exe, meter, _ in self._sessions:
            if exe not in want or meter is None:
                continue
            try:
                v = float(meter.GetPeakValue())
            except Exception:
                self._stale()
                continue
            if v > best:
                best, who = v, exe
        return best, who

    def volume(self):
        self._fresh()
        for v in self._music():
            try:
                return float(v.GetMasterVolume())
            except Exception:
                self._stale()
        return None

    def set_volume(self, level):
        level = max(0.0, min(1.0, float(level)))
        for v in self._music():
            try:
                v.SetMasterVolume(level, None)
            except Exception:
                self._stale()

    def seen(self):
        """Every app Windows is mixing right now, so the panel can show the real names."""
        self._fresh()
        return sorted({exe for exe, _, _ in self._sessions})

    def apps(self):
        """Which of the apps Hush knows about are in the mixer."""
        here = {exe for exe, _, _ in self._sessions}
        return {k: any(e in here for e in a["exe"]) for k, a in settings.APPS.items()}
