"""Shared screen-grab logic. A backend gives: monitor list, raw capture of a region, cursor position."""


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

    def capture(self, v):
        """The visible part of a monitor at full resolution, its rectangle, and the pointer."""
        m = self.mon(int(v.get("mon", 1)))
        x = min(max(float(v.get("x", 0)), 0), 1)
        y = min(max(float(v.get("y", 0)), 0), 1)
        w = min(max(float(v.get("w", 1)), 0.02), 1 - x)
        h = min(max(float(v.get("h", 1)), 0.02), 1 - y)
        L, T = m["x"] + round(x * m["w"]), m["y"] + round(y * m["h"])
        W, H = max(1, round(w * m["w"])), max(1, round(h * m["h"]))
        img = self._raw(L, T, W, H)
        cx, cy = self._cursor()
        cur = {"ax": cx, "ay": cy}  # absolute, so the phone can follow the mouse to another monitor
        if m["x"] <= cx < m["x"] + m["w"] and m["y"] <= cy < m["y"] + m["h"]:
            cur.update(x=(cx - m["x"]) / m["w"], y=(cy - m["y"]) / m["h"])
        return img, {"x": x, "y": y, "w": w, "h": h}, cur

    def move_to(self, mon, x, y):
        self._rem = (0.0, 0.0)
        m = self.mon(mon)
        self._set_cursor(m["x"] + min(max(x, 0), 0.9999) * m["w"], m["y"] + min(max(y, 0), 0.9999) * m["h"])

    def move_rel(self, dx, dy):
        # The mouse only takes whole pixels. Keep the leftover fractions and add them to the next move,
        # otherwise slow, careful moves (0.4 px at a time) are cut to 0 and the pointer never moves.
        rx, ry = getattr(self, "_rem", (0.0, 0.0))
        dx, dy = dx + rx, dy + ry
        ix, iy = int(round(dx)), int(round(dy))
        self._rem = (dx - ix, dy - iy)
        if not ix and not iy:
            return
        dx, dy = ix, iy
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
