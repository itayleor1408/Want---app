"""What Spotify is playing, and pause / play / next / previous.

This uses Windows' own media controls (the same ones behind the keyboard's media keys and the
volume overlay), aimed at Spotify's session by name. No Spotify account, works on a free one,
and it keeps working when Spotify is minimised. If the WinRT package is missing we fall back to
sending the media keys, which still control Spotify but cannot read the track name.
"""
import asyncio
import ctypes
import threading
import time

_Mgr = None
for _mod in ("winsdk.windows.media.control", "winrt.windows.media.control"):
    try:
        _Mgr = __import__(_mod, fromlist=["x"]).GlobalSystemMediaTransportControlsSessionManager
        break
    except Exception:
        pass

_PLAYING = 4          # GlobalSystemMediaTransportControlsSessionPlaybackStatus.PLAYING
_KEYS = {"play_pause": 0xB3, "next": 0xB0, "prev": 0xB1}
_BLANK = {"found": False, "playing": False, "title": "", "artist": ""}


def _tap(name):
    """Press a media key. Whatever owns media playback answers it, which is Spotify while it plays."""
    vk = _KEYS[name]
    user32 = ctypes.windll.user32
    user32.keybd_event(vk, 0, 0, 0)
    user32.keybd_event(vk, 0, 2, 0)      # 2 = KEYEVENTF_KEYUP


class _Loop:
    """One asyncio loop on its own thread: WinRT calls are all awaitables."""

    def __init__(self):
        self.loop = asyncio.new_event_loop()
        threading.Thread(target=self._run, daemon=True).start()

    def _run(self):
        asyncio.set_event_loop(self.loop)
        self.loop.run_forever()

    def call(self, coro, timeout=1.5):
        return asyncio.run_coroutine_threadsafe(coro, self.loop).result(timeout)


class WindowsMedia:
    def __init__(self, poll_every=0.7):
        self.poll_every = poll_every
        self._loop = _Loop() if _Mgr else None
        self._cache = dict(_BLANK)
        self._next = 0.0

    # ---------- reading ----------
    def _spotify_session(self):
        mgr = self._loop.call(_Mgr.request_async())
        try:
            sessions = list(mgr.get_sessions())
        except Exception:
            sessions = []
        for s in sessions:
            try:
                if "spotify" in (s.source_app_user_model_id or "").lower():
                    return s
            except Exception:
                continue
        return None

    def _read(self):
        s = self._spotify_session()
        if s is None:
            return dict(_BLANK)
        out = {"found": True, "playing": False, "title": "", "artist": ""}
        try:
            status = s.get_playback_info().playback_status
            out["playing"] = int(getattr(status, "value", status)) == _PLAYING
        except Exception:
            pass
        try:
            props = self._loop.call(s.try_get_media_properties_async())
            out["title"] = (props.title or "").strip()
            out["artist"] = (props.artist or "").strip()
        except Exception:
            pass
        return out

    def now(self):
        """Cached: the panel asks often, Windows should not be asked 50 times a second."""
        if self._loop is None:
            # No WinRT: we cannot read the track, but Spotify can still be controlled.
            return {"found": True, "playing": True, "title": "", "artist": "", "blind": True}
        if time.monotonic() >= self._next:
            self._next = time.monotonic() + self.poll_every
            try:
                self._cache = self._read()
            except Exception:
                self._cache = dict(_BLANK)
        return dict(self._cache)

    def refresh(self):
        self._next = 0.0

    # ---------- controlling ----------
    def _do(self, winrt_name, key):
        if self._loop is not None:
            try:
                s = self._spotify_session()
                if s is not None:
                    self._loop.call(getattr(s, winrt_name)())
                    self.refresh()
                    return True
            except Exception:
                pass
        try:
            _tap(key)
            self.refresh()
            return True
        except Exception:
            return False

    def pause(self):
        return self._do("try_pause_async", "play_pause")

    def play(self):
        return self._do("try_play_async", "play_pause")

    def next(self):
        return self._do("try_skip_next_async", "next")

    def prev(self):
        return self._do("try_skip_previous_async", "prev")
