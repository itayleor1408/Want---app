"""Demo backend: a drawn two-monitor desktop that reacts to typing and window actions. Controls nothing real."""
import time

from PIL import Image, ImageDraw, ImageFont

from backend_base import BaseBackend


def _font(n):
    for f in ("DejaVuSans.ttf", "arial.ttf"):
        try:
            return ImageFont.truetype(f, n)
        except Exception:
            pass
    return ImageFont.load_default()


class DemoBackend(BaseBackend):
    demo = True

    def __init__(self):
        self.mons = [{"x": 0, "y": 0, "w": 2560, "h": 1440, "primary": True},
                     {"x": 2560, "y": 180, "w": 1920, "h": 1080, "primary": False}]
        self.cur = [900, 600]
        self.text = "Meeting notes\n- send the budget to Dana\n"
        self.clip = "Copied on the PC"
        self.awake = True
        self.wins = [
            {"id": 1, "title": "Notes.txt - Notepad", "app": "notepad", "mon": 1, "min": False, "max": False,
             "box": (220, 160, 1500, 980), "col": (255, 255, 255)},
            {"id": 2, "title": "Inbox - Mail", "app": "olk", "mon": 1, "min": False, "max": False,
             "box": (1300, 420, 2380, 1260), "col": (236, 242, 255)},
            {"id": 3, "title": "Spotify Premium", "app": "Spotify", "mon": 2, "min": False, "max": False,
             "box": (2700, 300, 4300, 1150), "col": (24, 24, 24)},
            {"id": 4, "title": "Project plan.xlsx - Excel", "app": "EXCEL", "mon": 2, "min": True, "max": False,
             "box": (2800, 400, 4200, 1100), "col": (240, 250, 244)},
        ]
        self.f1, self.f2, self.f3 = _font(34), _font(26), _font(22)
        self._img, self._key = None, None

    def _monitors(self):
        return self.mons

    def _draw(self):
        a = self.monitors()[0]
        im = Image.new("RGB", (a["w"], a["h"]), (8, 8, 10))
        d = ImageDraw.Draw(im)
        for m in self.mons:  # wallpapers
            x, y, w, h = m["x"], m["y"] - a["y"], m["w"], m["h"]
            for k in range(0, h, 8):
                c = int(40 + 50 * k / h)
                d.rectangle([x, y + k, x + w, y + k + 8], fill=(20, c, 70 + c // 2))
            d.rectangle([x, y + h - 64, x + w, y + h], fill=(32, 32, 38))  # taskbar
            for i in range(6):
                d.rounded_rectangle([x + w // 2 - 210 + i * 70, y + h - 54, x + w // 2 - 166 + i * 70, y + h - 10],
                                    10, fill=(70 + i * 20, 120, 200 - i * 20))
            d.text((x + w - 150, y + h - 46), time.strftime("%H:%M"), fill="white", font=self.f2)
        for wdw in sorted(self.wins, key=lambda w: w.get("z", 0)):
            if wdw["min"]:
                continue
            x0, y0, x1, y1 = wdw["box"]
            if wdw["max"]:
                m = self.mons[wdw["mon"] - 1]
                x0, y0, x1, y1 = m["x"], m["y"], m["x"] + m["w"], m["y"] + m["h"] - 64
            y0, y1 = y0 - a["y"], y1 - a["y"]
            d.rounded_rectangle([x0 + 8, y0 + 12, x1 + 8, y1 + 12], 14, fill=(0, 0, 0))
            d.rounded_rectangle([x0, y0, x1, y1], 14, fill=wdw["col"])
            dark = sum(wdw["col"]) < 200
            d.rectangle([x0, y0 + 56, x1, y0 + 57], fill=(60, 60, 60) if dark else (225, 225, 230))
            d.text((x0 + 24, y0 + 14), wdw["title"], fill="white" if dark else (30, 30, 30), font=self.f2)
            d.text((x1 - 140, y0 + 10), "–   ☐   ✕", fill="white" if dark else (60, 60, 60), font=self.f2)
            if wdw["id"] == 1:
                for i, line in enumerate((self.text + "|").split("\n")):
                    d.text((x0 + 30, y0 + 80 + i * 46), line, fill=(20, 20, 20), font=self.f1)
            elif wdw["id"] == 3:
                d.rounded_rectangle([x0 + 40, y0 + 90, x0 + 340, y0 + 390], 12, fill=(30, 215, 96))
                d.text((x0 + 380, y0 + 120), "Daily Mix 1", fill="white", font=self.f1)
            else:
                for i in range(10):
                    d.rounded_rectangle([x0 + 30, y0 + 80 + i * 60, x1 - 30 - (i % 3) * 120, y0 + 120 + i * 60],
                                        8, fill=(210, 218, 235) if wdw["id"] == 2 else (200, 230, 210))
        return im

    def _raw(self, left, top, w, h):
        key = (tuple(self.cur) if False else None, self.text, str(self.wins), time.strftime("%H:%M"))
        if key != self._key:
            self._img, self._key = self._draw(), key
        a = self.monitors()[0]
        return self._img.crop((left - a["x"], top - a["y"], left - a["x"] + w, top - a["y"] + h))

    def _cursor(self):
        return tuple(self.cur)

    def _set_cursor(self, x, y):
        self.cur = [int(x), int(y)]

    def button(self, b, a):
        if a in ("click", "dbl", "down") and b == "left":
            for w in sorted(self.wins, key=lambda w: -w.get("z", 0)):
                x0, y0, x1, y1 = w["box"]
                if not w["min"] and x0 <= self.cur[0] <= x1 and y0 <= self.cur[1] <= y1:
                    w["z"] = time.time()
                    break

    def scroll(self, dx, dy):
        pass

    def type_text(self, s):
        self.text += s

    def key(self, k, mods):
        if k == "backspace" and not mods:
            self.text = self.text[:-1]
        elif k == "enter" and not mods:
            self.text += "\n"

    def apps(self):
        names = ["Calculator", "Chrome", "Discord", "Excel", "File Explorer", "Notepad", "Outlook",
                 "Paint", "Photoshop", "Settings", "Spotify", "Steam", "Task Manager", "Terminal",
                 "VLC media player", "Visual Studio Code", "Word", "Zoom"]
        return [{"name": n, "path": n} for n in names]

    def launch(self, path):
        print("demo: launch", path)

    def open_path(self, p):
        print("demo: open", p)

    def windows(self):
        return [{**{k: w[k] for k in ("id", "title", "app", "mon", "min", "max")}, "exe": f"C:/Apps/{w['app']}.exe"} for w in self.wins]

    def winop(self, h, op):
        w = next((w for w in self.wins if w["id"] == h), None)
        if not w:
            return
        if op == "focus":
            w["min"], w["z"] = False, time.time()
        elif op == "min":
            w["min"] = True
        elif op == "max":
            w["max"] = not w["max"]
        elif op == "close":
            self.wins.remove(w)
        elif op == "tomon":
            dx = 2560 if w["mon"] == 1 else -2560
            x0, y0, x1, y1 = w["box"]
            w["box"], w["mon"] = (x0 + dx, y0, x1 + dx, y1), 3 - w["mon"]

    def icon(self, path=None, hwnd=None):
        """Drawn stand-ins for real icons; a few apps have none, to show the letter fallback."""
        import io
        name = path or next((w["app"] for w in self.wins if w["id"] == hwnd), "")
        name = name.split("/")[-1].replace(".exe", "")
        if not name or name in ("Steam", "Zoom", "olk"):
            return None
        h = sum(map(ord, name))
        cols = [(0, 120, 215), (234, 67, 53), (30, 215, 96), (88, 101, 242), (16, 124, 65), (255, 140, 0), (120, 80, 200)]
        im = Image.new("RGBA", (48, 48))
        d = ImageDraw.Draw(im)
        c = cols[h % len(cols)]
        if h % 3 == 0:
            d.ellipse([4, 4, 44, 44], fill=c)
            d.ellipse([16, 16, 32, 32], fill=(255, 255, 255))
        elif h % 3 == 1:
            d.rounded_rectangle([6, 4, 42, 44], 6, fill=c)
            d.rectangle([12, 12, 36, 16], fill=(255, 255, 255))
            d.rectangle([12, 22, 30, 26], fill=(255, 255, 255))
        else:
            d.polygon([(24, 3), (45, 40), (3, 40)], fill=c)
        buf = io.BytesIO()
        im.save(buf, "PNG")
        return buf.getvalue()

    def clip_get(self):
        return self.clip

    def clip_set(self, s):
        self.clip = s

    def power(self, op):
        print("demo: power", op)

    def set_awake(self, on):
        self.awake = on
