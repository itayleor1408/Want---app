"""Turns screen captures into as few bytes as possible, so Reach stays smooth on weak Wi-Fi.

- Only the parts of the screen that changed are sent (strips of 32 rows, merged into rectangles).
- While things change, pictures are smaller and lighter; once the screen is still for a moment,
  one sharp full picture replaces them ("refine").
- In Auto, quality follows the speed actually measured from the phone's acknowledgements.
"""
import io
import time

from PIL import Image, ImageChops

MAX_PIXELS = 1600 * 1600
STRIP = 32
ALIGN = 16  # JPEG works in 8/16 px blocks: aligned patches look seamless

MODES = {  # motion quality, motion scale, still quality
    "sharp": (78, 1.0, 90),
    "fast": (38, 0.55, 72),
}


def _jpeg(img, q):
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=int(min(max(q, 20), 92)))
    return buf.getvalue()


class Encoder:
    def __init__(self):
        self.prev = None
        self.prev_view = None
        self.prev_cur = None
        self.last_change = 0.0
        self.refined = True
        self.sharp = False  # the phone's picture is full size and sharp, apart from self.dirty
        self.dirty = None  # [x0, y0, x1, y1] changed since the last sharp picture
        # auto mode state
        self.q, self.lo = 62, 1.0
        self.bw = None  # bytes per second
        self.rtt = None  # seconds

    # ----- network measurement (called when the phone acknowledges a frame) -----
    def measured(self, nbytes, secs, was_key):
        if nbytes < 6000:
            self.rtt = secs if self.rtt is None else self.rtt * 0.7 + secs * 0.3
            return
        rtt = self.rtt or 0.03
        bw = nbytes / max(secs - rtt * 0.8, 0.008)
        self.bw = bw if self.bw is None else self.bw * 0.6 + bw * 0.4
        if not was_key:
            return
        budget = self.bw * 0.15  # a big change should arrive in about 150 ms
        if nbytes > budget:
            if self.q > 42:
                self.q = max(42, self.q - 8)
            else:
                self.lo = max(0.4, round(self.lo - 0.1, 2))
                self.q = max(30, self.q - 4)
        elif nbytes < budget * 0.35:
            if self.lo < 1:
                self.lo = min(1.0, round(self.lo + 0.1, 2))
            else:
                self.q = min(70, self.q + 4)

    def stats(self):
        return {"kbps": round(self.bw * 8 / 1000) if self.bw else None,
                "rtt": round(self.rtt * 1000) if self.rtt else None, "q": self.q, "lo": self.lo}

    # ----- one step: returns (header, payload) or None when there is nothing new -----
    def step(self, raw, rect, cur, v):
        mode = v.get("qm", "auto")
        if mode in MODES:
            mq, mlo, sq = MODES[mode]
        else:
            mq, mlo, sq = self.q, self.lo, 86
        W, H = raw.size
        pw, ph = int(v.get("pw", 1280)), int(v.get("ph", 720))
        full = min(pw / W, ph / H, 1.0, (MAX_PIXELS / (W * H)) ** 0.5)
        view = (v.get("mon"), round(rect["x"], 4), round(rect["y"], 4), round(rect["w"], 4), round(rect["h"], 4), pw, ph)
        now = time.monotonic()

        def sized(s):
            size = (max(1, round(W * s)), max(1, round(H * s)))
            return raw if size == raw.size else raw.resize(size, Image.BILINEAR)

        def key(s, q):
            img = sized(s)
            data = _jpeg(img, q)
            self.prev, self.dirty = img, None
            self.sharp = s >= full and q >= sq
            return [[0, 0, img.width, img.height, len(data)]], [data], True

        patches, blobs, is_key = None, [], False
        if self.prev is None or view != self.prev_view:
            patches, blobs, is_key = key(full * mlo, mq)
            self.last_change, self.refined = now, mlo >= 1 and mq >= sq
        else:
            img = sized(self.prev.width / W)  # keep comparing at the size the phone already has
            d = ImageChops.difference(img, self.prev)
            if d.getbbox():
                rects = self._rects(d)
                area = sum((r[2] - r[0]) * (r[3] - r[1]) for r in rects)
                if area > 0.5 * img.width * img.height:
                    patches, blobs, is_key = key(full * mlo, mq)
                else:
                    patches = []
                    for x0, y0, x1, y1 in rects:
                        data = _jpeg(img.crop((x0, y0, x1, y1)), max(mq, 50))
                        patches.append([x0, y0, x1 - x0, y1 - y0, len(data)])
                        blobs.append(data)
                        d0 = self.dirty or [x0, y0, x1, y1]
                        self.dirty = [min(d0[0], x0), min(d0[1], y0), max(d0[2], x1), max(d0[3], y1)]
                    self.prev = img
                self.last_change, self.refined = now, False
            elif not self.refined and now - self.last_change > 0.6:
                self.refined = True  # screen is still: make it sharp
                dz = self.dirty
                if self.sharp and dz and (dz[2] - dz[0]) * (dz[3] - dz[1]) < 0.5 * img.width * img.height:
                    data = _jpeg(img.crop(dz), sq)  # only the part that changed since it was last sharp
                    patches, blobs, self.dirty = [[dz[0], dz[1], dz[2] - dz[0], dz[3] - dz[1], len(data)]], [data], None
                elif not self.sharp or dz:
                    patches, blobs, is_key = key(full, sq)
        self.prev_view = view
        if patches is None and cur == self.prev_cur:
            return None
        self.prev_cur = cur
        header = {"rect": rect, "cur": cur, "mon": int(v.get("mon", 1)), "key": is_key,
                  "size": [self.prev.width, self.prev.height], "patches": patches or []}
        return header, b"".join(blobs)

    @staticmethod
    def _rects(d):
        W, H = d.size
        out = []
        for y in range(0, H, STRIP):
            bb = d.crop((0, y, W, min(H, y + STRIP))).getbbox()
            if not bb:
                continue
            x0 = bb[0] // ALIGN * ALIGN
            x1 = min(W, -(-bb[2] // ALIGN) * ALIGN)
            r = [x0, y, x1, min(H, y + STRIP)]
            p = out[-1] if out else None
            if p and p[3] == r[1] and r[0] < p[2] + 64 and p[0] < r[2] + 64:
                p[0], p[2], p[3] = min(p[0], r[0]), max(p[2], r[2]), r[3]
            else:
                out.append(r)
        return out
