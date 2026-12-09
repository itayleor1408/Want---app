"""Optional: reach Spotify when it is NOT playing out of this PC.

Everything Hush does by default happens on this PC through the Windows mixer and media keys,
and needs no account at all. This file is only for the Connect engine: if your music comes out
of a phone, speaker or TV, the PC's mixer cannot reach it, so Hush asks Spotify's Web API.

Two things to know, both Spotify's rules, not ours:
  * playback control (volume, pause, skip) needs Spotify Premium,
  * it needs a client ID from your own free app at developer.spotify.com.
Login is Authorization Code with PKCE, so there is no secret to keep.
"""
import base64
import hashlib
import json
import secrets
import time
import urllib.error
import urllib.parse
import urllib.request

AUTH = "https://accounts.spotify.com/authorize"
TOKEN = "https://accounts.spotify.com/api/token"
API = "https://api.spotify.com/v1"
SCOPES = "user-read-playback-state user-modify-playback-state user-read-currently-playing"


def _post_form(url, data):
    body = urllib.parse.urlencode(data).encode()
    req = urllib.request.Request(url, data=body, method="POST")
    req.add_header("Content-Type", "application/x-www-form-urlencoded")
    with urllib.request.urlopen(req, timeout=10) as r:
        return json.loads(r.read().decode())


class Spotify:
    kind = "connect"
    smooth = False          # a rate-limited web call cannot be faded, so Hush steps instead

    def __init__(self, conf, save):
        self.conf = conf
        self.save = save
        self._verifier = None
        self._access = ""
        self._expires = 0.0
        self._now = {"found": False, "playing": False, "title": "", "artist": ""}
        self._next_poll = 0.0
        self._vol = None            # last volume we read, 0..1
        self._sent = None           # last volume we sent, to avoid repeating it
        self._sent_at = 0.0
        self.error = ""

    # ---------- login ----------
    def connected(self):
        return bool(self.conf.get("refresh_token"))

    def login_url(self, redirect):
        self._verifier = secrets.token_urlsafe(64)[:96]
        challenge = base64.urlsafe_b64encode(
            hashlib.sha256(self._verifier.encode()).digest()
        ).decode().rstrip("=")
        q = urllib.parse.urlencode({
            "client_id": self.conf.get("client_id", ""),
            "response_type": "code",
            "redirect_uri": redirect,
            "code_challenge_method": "S256",
            "code_challenge": challenge,
            "scope": SCOPES,
            "state": secrets.token_urlsafe(12),
        })
        return f"{AUTH}?{q}"

    def exchange(self, code, redirect):
        if not self._verifier:
            raise RuntimeError("start the login from the panel first")
        tok = _post_form(TOKEN, {
            "grant_type": "authorization_code",
            "code": code,
            "redirect_uri": redirect,
            "client_id": self.conf.get("client_id", ""),
            "code_verifier": self._verifier,
        })
        self._verifier = None
        self._keep(tok)
        self.conf["refresh_token"] = tok.get("refresh_token", "")
        self.save(self.conf)

    def forget(self):
        self.conf["refresh_token"] = ""
        self.save(self.conf)
        self._access, self._expires, self.error = "", 0.0, ""
        self._now = {"found": False, "playing": False, "title": "", "artist": ""}

    def _keep(self, tok):
        self._access = tok.get("access_token", "")
        self._expires = time.monotonic() + max(30, int(tok.get("expires_in", 3600)) - 60)

    def _token(self):
        if self._access and time.monotonic() < self._expires:
            return self._access
        rt = self.conf.get("refresh_token")
        if not rt:
            return ""
        tok = _post_form(TOKEN, {
            "grant_type": "refresh_token",
            "refresh_token": rt,
            "client_id": self.conf.get("client_id", ""),
        })
        self._keep(tok)
        if tok.get("refresh_token"):          # Spotify may hand back a new one
            self.conf["refresh_token"] = tok["refresh_token"]
            self.save(self.conf)
        return self._access

    # ---------- calls ----------
    def _call(self, method, path, params=None, timeout=8):
        try:
            token = self._token()
        except Exception as e:
            self.error = f"login expired ({e})"
            return None
        if not token:
            return None
        url = f"{API}{path}"
        if params:
            url += "?" + urllib.parse.urlencode(params)
        req = urllib.request.Request(url, method=method)
        req.add_header("Authorization", f"Bearer {token}")
        if method in ("PUT", "POST"):
            req.add_header("Content-Length", "0")
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                raw = r.read().decode() or "{}"
            self.error = ""
            return json.loads(raw) if raw.strip().startswith(("{", "[")) else {}
        except urllib.error.HTTPError as e:
            if e.code == 403:
                self.error = "Spotify refused: playback control needs Premium"
            elif e.code == 404:
                self.error = "no active Spotify device"
            elif e.code == 429:
                self.error = "Spotify asked us to slow down"
            else:
                self.error = f"Spotify said {e.code}"
            return None
        except Exception as e:
            self.error = str(e)[:80]
            return None

    # ---------- what the ducker needs ----------
    def poll(self):
        """Read the active device every couple of seconds; Spotify rate-limits hard."""
        if not self.connected() or time.monotonic() < self._next_poll:
            return
        self._next_poll = time.monotonic() + 2.0
        data = self._call("GET", "/me/player")
        if not data:
            self._now = {"found": False, "playing": False, "title": "", "artist": ""}
            self._vol = None
            return
        item = data.get("item") or {}
        device = data.get("device") or {}
        pct = device.get("volume_percent")
        self._vol = None if pct is None else pct / 100.0
        self._now = {
            "found": True,
            "playing": bool(data.get("is_playing")),
            "title": item.get("name", ""),
            "artist": ", ".join(a["name"] for a in item.get("artists", []) if a.get("name")),
            "device": device.get("name", ""),
        }

    def volume(self):
        self.poll()
        return self._vol

    def set_volume(self, level):
        pct = max(0, min(100, int(round(level * 100 / 5.0) * 5)))   # 5% steps: fewer calls
        now = time.monotonic()
        if pct == self._sent and now - self._sent_at < 5:
            return
        if now - self._sent_at < 0.35:
            return
        self._sent, self._sent_at = pct, now
        self._call("PUT", "/me/player/volume", {"volume_percent": pct})
        self._vol = pct / 100.0

    def now(self):
        self.poll()
        return dict(self._now)

    def pause(self):
        self._call("PUT", "/me/player/pause")
        self._next_poll = 0.0

    def play(self):
        self._call("PUT", "/me/player/play")
        self._next_poll = 0.0

    def next(self):
        self._call("POST", "/me/player/next")
        self._next_poll = 0.0

    def prev(self):
        self._call("POST", "/me/player/previous")
        self._next_poll = 0.0
