"""Shared screen-grab logic. A backend gives: monitor list, raw capture of a region, cursor position."""
import io

from PIL import Image

MAX_PIXELS = 1600 * 1600  # cap on what we send, keeps frames small on phone data


class BaseBackend:
    demo = False

    # subclasses implement
    def _monitors(self):  # [{x,y,w,h,primary}] in virtual-desktop pixels
        raise NotImplementedError

    def _raw(self, left, top, w, h):  # -> PIL.Image RGB
        raise NotImplementedError

    def _cursor(self):  # -> (x, y) virtual-desktop pixels
        raise NotImplementedError

    def monitors(self):
        mons = self._monitors()
        x0 = min(m["x"] for m in mons)
        y0 = min(m["y"] for m in mons)
        x1 = max(m["x"] + m["w"] for m in mons)
        y1 = max(m["y"] + m["h"] for m in mons)
        out = [{"i": 0, "x": x0, "y": y0, "w": x1 - x0, "h": y1 - y0, "primary": False}]
        for i, m in enumerate(mons, 1):
            out.append({"i": i, **m})
        return out

    def mon(self, i):
        ms = self.monitors()
        return ms[i] if 0 <= i < len(ms) else ms[1]

    def grab(self, v):
        m = self.mon(int(v.get("mon", 1)))
        x = min(max(float(v.get("x", 0)), 0), 1)
        y = min(max(float(v.get("y", 0)), 0), 1)
        w = min(max(float(v.get("w", 1)), 0.02), 1 - x)
        h = min(max(float(v.get("h", 1)), 0.02), 1 - y)
        L, T = m["x"] + round(x * m["w"]), m["y"] + round(y * m["h"])
        W, H = max(1, round(w * m["w"])), max(1, round(h * m["h"]))
        img = self._raw(L, T, W, H)
        pw, ph = int(v.get("pw", 1280)), int(v.get("ph", 720))
        s = min(pw / W, ph / H, 1.0, (MAX_PIXELS / (W * H)) ** 0.5)
        if s < 1:
            img = img.resize((max(1, round(W * s)), max(1, round(H * s))), Image.BILINEAR)
        buf = io.BytesIO()
        img.save(buf, "JPEG", quality=int(min(max(v.get("q", 70), 20), 92)), optimize=False)
        cx, cy = self._cursor()
        cur = {"ax": cx, "ay": cy}  # absolute, so the phone can follow the mouse to another monitor
        if m["x"] <= cx < m["x"] + m["w"] and m["y"] <= cy < m["y"] + m["h"]:
            cur.update(x=(cx - m["x"]) / m["w"], y=(cy - m["y"]) / m["h"])
        return buf.getvalue(), {"x": x, "y": y, "w": w, "h": h}, cur

    def move_to(self, mon, x, y):
        m = self.mon(mon)
        self._set_cursor(m["x"] + min(max(x, 0), 0.9999) * m["w"], m["y"] + min(max(y, 0), 0.9999) * m["h"])

    def move_rel(self, dx, dy):
        cx, cy = self._cursor()
        a = self.monitors()[0]
        nx = min(max(cx + dx, a["x"]), a["x"] + a["w"] - 1)
        ny = min(max(cy + dy, a["y"]), a["y"] + a["h"] - 1)
        # keep the cursor on a real monitor (the gaps between odd-sized monitors are dead space)
        for m in self._monitors():
            if m["x"] <= nx < m["x"] + m["w"] and m["y"] <= ny < m["y"] + m["h"]:
                break
        else:
            nx, ny = cx + dx, cy
            if not any(m["x"] <= nx < m["x"] + m["w"] and m["y"] <= ny < m["y"] + m["h"] for m in self._monitors()):
                nx, ny = cx, cy + dy
                if not any(m["x"] <= nx < m["x"] + m["w"] and m["y"] <= ny < m["y"] + m["h"] for m in self._monitors()):
                    return
        self._set_cursor(nx, ny)
