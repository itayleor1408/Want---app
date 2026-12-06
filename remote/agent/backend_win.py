"""Windows backend: screen capture (mss), mouse and keyboard (SendInput), windows, apps, power."""
import ctypes
import os
import subprocess
import threading
from ctypes import wintypes as W
from pathlib import Path

import mss
from PIL import Image

from backend_base import BaseBackend

try:  # physical pixels everywhere, so capture and mouse agree on scaled (125%, 150%) monitors
    ctypes.windll.shcore.SetProcessDpiAwareness(2)
except Exception:
    ctypes.windll.user32.SetProcessDPIAware()

u32 = ctypes.windll.user32
k32 = ctypes.windll.kernel32
ULONG_PTR = ctypes.c_size_t
NOWIN = 0x08000000  # CREATE_NO_WINDOW


class MOUSEINPUT(ctypes.Structure):
    _fields_ = [("dx", W.LONG), ("dy", W.LONG), ("mouseData", W.DWORD), ("dwFlags", W.DWORD),
                ("time", W.DWORD), ("dwExtraInfo", ULONG_PTR)]


class KEYBDINPUT(ctypes.Structure):
    _fields_ = [("wVk", W.WORD), ("wScan", W.WORD), ("dwFlags", W.DWORD), ("time", W.DWORD),
                ("dwExtraInfo", ULONG_PTR)]


class _U(ctypes.Union):
    _fields_ = [("mi", MOUSEINPUT), ("ki", KEYBDINPUT), ("pad", ctypes.c_byte * 32)]


class INPUT(ctypes.Structure):
    _fields_ = [("type", W.DWORD), ("u", _U)]


def _send(*inputs):
    arr = (INPUT * len(inputs))(*inputs)
    u32.SendInput(len(inputs), arr, ctypes.sizeof(INPUT))


def _mouse(flags, data=0):
    i = INPUT(type=0)
    i.u.mi = MOUSEINPUT(0, 0, data & 0xFFFFFFFF, flags, 0, 0)
    return i


def _kb(vk=0, scan=0, flags=0):
    i = INPUT(type=1)
    i.u.ki = KEYBDINPUT(vk, scan, flags, 0, 0)
    return i


VK = {"enter": 0x0D, "esc": 0x1B, "tab": 0x09, "backspace": 0x08, "delete": 0x2E, "space": 0x20,
      "left": 0x25, "up": 0x26, "right": 0x27, "down": 0x28, "home": 0x24, "end": 0x23,
      "pageup": 0x21, "pagedown": 0x22, "insert": 0x2D, "ctrl": 0x11, "alt": 0x12, "shift": 0x10,
      "win": 0x5B, "printscreen": 0x2C, "volup": 0xAF, "voldown": 0xAE, "mute": 0xAD,
      "next": 0xB0, "prev": 0xB1, "play": 0xB3, "capslock": 0x14, "menu": 0x5D}
VK.update({f"f{n}": 0x6F + n for n in range(1, 13)})
EXTENDED = {0x25, 0x26, 0x27, 0x28, 0x24, 0x23, 0x21, 0x22, 0x2D, 0x2E, 0x5B, 0x5D, 0xAF, 0xAE, 0xAD,
            0xB0, 0xB1, 0xB3, 0x2C}

BTN = {"left": (0x0002, 0x0004), "right": (0x0008, 0x0010), "middle": (0x0020, 0x0040)}


def _vk(name):
    if name in VK:
        return VK[name]
    if len(name) == 1:
        if name.isalnum() and name.isascii():
            return ord(name.upper())
        r = u32.VkKeyScanW(ord(name))
        if r != -1:
            return r & 0xFF
    raise ValueError(f"unknown key {name}")


def _ps(script, data=None):
    pre = "[Console]::InputEncoding=[Console]::OutputEncoding=[Text.Encoding]::UTF8;"
    r = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", pre + script],
                       input=(data or "").encode("utf-8"), capture_output=True, creationflags=NOWIN, timeout=10)
    return r.stdout.decode("utf-8", "replace")


class WinBackend(BaseBackend):
    def __init__(self):
        self.tl = threading.local()
        self.icons = {}

    # ----- screen -----
    def _monitors(self):
        with mss.mss() as s:
            mons = s.monitors[1:]
        prim = [m for m in mons if m["left"] == 0 and m["top"] == 0]
        return [{"x": m["left"], "y": m["top"], "w": m["width"], "h": m["height"],
                 "primary": bool(prim) and m is prim[0]} for m in mons]

    def _raw(self, left, top, w, h):
        if not hasattr(self.tl, "s"):
            self.tl.s = mss.mss()
        shot = self.tl.s.grab({"left": left, "top": top, "width": w, "height": h})
        return Image.frombytes("RGB", shot.size, shot.bgra, "raw", "BGRX")

    def _cursor(self):
        p = W.POINT()
        u32.GetCursorPos(ctypes.byref(p))
        return p.x, p.y

    def _set_cursor(self, x, y):
        u32.SetCursorPos(int(x), int(y))

    # ----- input -----
    def button(self, b, a):
        down, up = BTN.get(b, BTN["left"])
        if a == "down":
            _send(_mouse(down))
        elif a == "up":
            _send(_mouse(up))
        else:
            n = 2 if a == "dbl" else 1
            _send(*[_mouse(f) for _ in range(n) for f in (down, up)])

    def scroll(self, dx, dy):
        if dy:
            _send(_mouse(0x0800, int(-dy)))  # wheel: positive = away from user
        if dx:
            _send(_mouse(0x01000, int(dx)))

    def type_text(self, s):
        ins = []
        for ch in s.replace("\r\n", "\n"):
            if ch == "\n":
                ins += [_kb(0x0D), _kb(0x0D, flags=2)]
                continue
            for unit in ch.encode("utf-16-le").hex(" ", 2).split():  # surrogate pairs too
                code = int(unit[2:4] + unit[0:2], 16)
                ins += [_kb(0, code, 0x0004), _kb(0, code, 0x0004 | 0x0002)]
        for i in range(0, len(ins), 200):
            _send(*ins[i:i + 200])

    def key(self, k, mods):
        keys = [_vk(m) for m in mods] + [_vk(k)]
        ext = lambda v: 1 if v in EXTENDED else 0
        _send(*[_kb(v, flags=ext(v)) for v in keys], *[_kb(v, flags=ext(v) | 2) for v in reversed(keys)])

    # ----- apps -----
    def apps(self):
        roots = [Path(os.environ.get("ProgramData", r"C:\ProgramData")) / r"Microsoft\Windows\Start Menu\Programs",
                 Path(os.environ.get("APPDATA", "")) / r"Microsoft\Windows\Start Menu\Programs",
                 Path.home() / "Desktop", Path(os.environ.get("PUBLIC", r"C:\Users\Public")) / "Desktop"]
        seen, out = set(), [
            {"name": "File Explorer", "path": "explorer.exe"},
            {"name": "Settings", "path": "ms-settings:"},
            {"name": "Task Manager", "path": "taskmgr.exe"},
        ]
        for r in roots:
            if not r.exists():
                continue
            for p in r.rglob("*"):
                if p.suffix.lower() not in (".lnk", ".url", ".appref-ms"):
                    continue
                n = p.stem
                low = n.lower()
                if low in seen or any(w in low for w in ("uninstall", "readme", "help", "documentation", "website")):
                    continue
                seen.add(low)
                out.append({"name": n, "path": str(p)})
        out.sort(key=lambda a: a["name"].lower())
        return out

    def launch(self, path):
        if path.startswith(("http://", "https://", "ms-settings:")) or Path(path).exists():
            os.startfile(path)
        else:  # a typed command like "notepad" or "calc"
            subprocess.Popen(["cmd", "/c", "start", "", path], creationflags=NOWIN)

    def open_path(self, p):
        os.startfile(p)

    # ----- windows -----
    def windows(self):
        mons = self._monitors()
        out = []
        dwm = ctypes.windll.dwmapi

        @ctypes.WINFUNCTYPE(W.BOOL, W.HWND, W.LPARAM)
        def cb(h, _):
            if not u32.IsWindowVisible(h) or u32.GetWindow(h, 4):  # owned popups out
                return True
            if u32.GetWindowLongW(h, -20) & 0x80:  # tool windows out
                return True
            cloaked = W.DWORD()
            dwm.DwmGetWindowAttribute(h, 14, ctypes.byref(cloaked), 4)
            if cloaked.value:
                return True
            n = u32.GetWindowTextLengthW(h)
            if not n:
                return True
            buf = ctypes.create_unicode_buffer(n + 1)
            u32.GetWindowTextW(h, buf, n + 1)
            title = buf.value
            if title in ("Program Manager",):
                return True
            pid = W.DWORD()
            u32.GetWindowThreadProcessId(h, ctypes.byref(pid))
            exe, full = "", ""
            hp = k32.OpenProcess(0x1000, False, pid.value)
            if hp:
                sz = W.DWORD(520)
                pb = ctypes.create_unicode_buffer(520)
                if k32.QueryFullProcessImageNameW(hp, 0, pb, ctypes.byref(sz)):
                    full, exe = pb.value, Path(pb.value).stem
                k32.CloseHandle(hp)
            r = W.RECT()
            u32.GetWindowRect(h, ctypes.byref(r))
            cx, cy = (r.left + r.right) // 2, (r.top + r.bottom) // 2
            mon = next((i for i, m in enumerate(mons, 1)
                        if m["x"] <= cx < m["x"] + m["w"] and m["y"] <= cy < m["y"] + m["h"]), 1)
            out.append({"id": int(h), "title": title, "app": exe, "exe": full, "mon": mon,
                        "min": bool(u32.IsIconic(h)), "max": bool(u32.IsZoomed(h))})
            return True

        u32.EnumWindows(cb, 0)
        return out

    def _focus(self, h):
        if u32.IsIconic(h):
            u32.ShowWindow(h, 9)
        _send(_kb(0x12), _kb(0x12, flags=2))  # a key press unlocks SetForegroundWindow
        u32.SetForegroundWindow(h)

    def winop(self, h, op):
        if op == "focus":
            self._focus(h)
        elif op == "min":
            u32.ShowWindow(h, 6)
        elif op == "max":
            u32.ShowWindow(h, 9 if u32.IsZoomed(h) else 3)
        elif op == "close":
            u32.PostMessageW(h, 0x0010, 0, 0)
        elif op == "tomon":  # Windows' own "move to next monitor"
            self._focus(h)
            self.key("right", ["win", "shift"])

    # ----- icons -----
    def icon(self, path=None, hwnd=None):
        key = (path, hwnd)
        if key not in self.icons:
            import icons_win
            data = None
            try:
                if path and "ApplicationFrameHost" not in path:
                    data = icons_win.file_icon(path)
                if not data and hwnd:
                    data = icons_win.window_icon(hwnd)
            except Exception as e:
                print("icon failed:", path, hwnd, e)
            if len(self.icons) > 600:
                self.icons.clear()
            self.icons[key] = data
        return self.icons[key]

    # ----- clipboard -----
    def clip_get(self):
        return _ps("Get-Clipboard -Raw").rstrip("\r\n")

    def clip_set(self, s):
        _ps("[Console]::In.ReadToEnd() | Set-Clipboard", s)

    # ----- power -----
    def power(self, op):
        if op == "lock":
            u32.LockWorkStation()
        elif op == "sleep":
            ctypes.windll.powrprof.SetSuspendState(0, 1, 0)
        elif op == "screen_off":
            u32.PostMessageW(0xFFFF, 0x0112, 0xF170, 2)
        elif op == "restart":
            subprocess.Popen(["shutdown", "/r", "/t", "5"], creationflags=NOWIN)
        elif op == "shutdown":
            subprocess.Popen(["shutdown", "/s", "/t", "5"], creationflags=NOWIN)
        elif op == "cancel":
            subprocess.Popen(["shutdown", "/a"], creationflags=NOWIN)

    def set_awake(self, on):
        # ES_CONTINUOUS | ES_SYSTEM_REQUIRED: PC never sleeps, the screens still turn off
        k32.SetThreadExecutionState(0x80000000 | (0x00000001 if on else 0))
