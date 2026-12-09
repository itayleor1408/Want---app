"""Windows audio: per-app peak meters, and Spotify's own slider in the Volume Mixer.

Both come from WASAPI sessions, so turning Spotify down here is exactly the same thing as
dragging its slider in the Windows Volume Mixer: it needs no Spotify account and it is instant.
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
        self._next_scan = 0.0
        self._meters = []      # [(exe, IAudioMeterInformation)]
        self._spotify = []     # [ISimpleAudioVolume]

    def scan(self):
        """Re-read the mixer. Apps only get a session once they first make a sound."""
        self._meters, self._spotify = [], []
        try:
            sessions = AudioUtilities.GetAllSessions()
        except Exception:
            return
        for s in sessions:
            try:
                exe = (s.Process.name() if s.Process else "").lower()
            except Exception:
                continue
            if not exe:
                continue
            if exe in settings.SPOTIFY_EXE:
                try:
                    self._spotify.append(s.SimpleAudioVolume)
                except Exception:
                    pass
            else:
                try:
                    self._meters.append((exe, s._ctl.QueryInterface(IAudioMeterInformation)))
                except Exception:
                    pass

    def _fresh(self):
        now = time.monotonic()
        if now >= self._next_scan:
            self._next_scan = now + self.rescan_every
            self.scan()

    def _stale(self):
        self._next_scan = 0.0   # a session died: re-read on the next tick

    def peak(self, exes):
        """The loudest of the apps we listen to right now, and which one it was."""
        self._fresh()
        want = {e.lower() for e in exes}
        best, who = 0.0, ""
        for exe, meter in self._meters:
            if exe not in want:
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
        for v in self._spotify:
            try:
                return float(v.GetMasterVolume())
            except Exception:
                self._stale()
        return None

    def set_volume(self, level):
        level = max(0.0, min(1.0, float(level)))
        for v in list(self._spotify):
            try:
                v.SetMasterVolume(level, None)
            except Exception:
                self._stale()

    def apps(self):
        """Which of the apps Hush knows about are in the mixer, for the panel."""
        self._fresh()
        here = {exe for exe, _ in self._meters}
        return {k: any(e in here for e in a["exe"]) for k, a in settings.APPS.items()}
