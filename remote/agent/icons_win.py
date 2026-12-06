"""Real Windows icons as PNG bytes: for a file or shortcut path, or for an open window."""
import ctypes
import io
from ctypes import wintypes as W

from PIL import Image

u32, g32, s32 = ctypes.windll.user32, ctypes.windll.gdi32, ctypes.windll.shell32
cc = ctypes.windll.comctl32
VP = ctypes.c_void_p
# 64-bit handles: declare return types or ctypes cuts them to 32 bits
for f in (g32.CreateCompatibleDC, g32.CreateDIBSection, g32.SelectObject, cc.ImageList_GetIcon):
    f.restype = VP
g32.CreateDIBSection.argtypes = [VP, VP, W.UINT, ctypes.POINTER(VP), VP, W.DWORD]
g32.SelectObject.argtypes = [VP, VP]
g32.DeleteObject.argtypes = [VP]
g32.DeleteDC.argtypes = [VP]
u32.DrawIconEx.argtypes = [VP, ctypes.c_int, ctypes.c_int, VP, ctypes.c_int, ctypes.c_int, W.UINT, VP, W.UINT]
u32.DestroyIcon.argtypes = [VP]
u32.SendMessageTimeoutW.argtypes = [W.HWND, W.UINT, W.WPARAM, W.LPARAM, W.UINT, W.UINT, ctypes.POINTER(ctypes.c_size_t)]
u32.GetClassLongPtrW.restype = ctypes.c_size_t
u32.GetClassLongPtrW.argtypes = [W.HWND, ctypes.c_int]
cc.ImageList_GetIcon.argtypes = [VP, ctypes.c_int, W.UINT]

SIZE = 48


class SHFILEINFOW(ctypes.Structure):
    _fields_ = [("hIcon", VP), ("iIcon", ctypes.c_int), ("dwAttributes", W.DWORD),
                ("szDisplayName", W.WCHAR * 260), ("szTypeName", W.WCHAR * 80)]


class GUID(ctypes.Structure):
    _fields_ = [("a", W.DWORD), ("b", W.WORD), ("c", W.WORD), ("d", ctypes.c_ubyte * 8)]


IID_IImageList = GUID(0x46EB5926, 0x582E, 0x4017, (ctypes.c_ubyte * 8)(0x9F, 0xDF, 0xE8, 0x99, 0x8D, 0xAA, 0x09, 0x50))
_list = None


def _imagelist():
    global _list
    if _list is None:
        ctypes.windll.ole32.CoInitialize(None)
        h = VP()
        s32.SHGetImageList(2, ctypes.byref(IID_IImageList), ctypes.byref(h))  # 2 = 48px icons
        _list = h.value
    return _list


class BMI(ctypes.Structure):
    _fields_ = [("biSize", W.DWORD), ("biWidth", W.LONG), ("biHeight", W.LONG), ("biPlanes", W.WORD),
                ("biBitCount", W.WORD), ("biCompression", W.DWORD), ("biSizeImage", W.DWORD),
                ("biXPelsPerMeter", W.LONG), ("biYPelsPerMeter", W.LONG), ("biClrUsed", W.DWORD),
                ("biClrImportant", W.DWORD), ("pad", W.DWORD * 4)]


def _draw(hicon, bg):
    dc = g32.CreateCompatibleDC(None)
    bmi = BMI(ctypes.sizeof(BMI) - 16, SIZE, -SIZE, 1, 32, 0)
    bits = VP()
    bmp = g32.CreateDIBSection(dc, ctypes.byref(bmi), 0, ctypes.byref(bits), None, 0)
    old = g32.SelectObject(dc, bmp)
    ctypes.memset(bits, bg, SIZE * SIZE * 4)
    u32.DrawIconEx(dc, 0, 0, hicon, SIZE, SIZE, 0, None, 3)
    raw = ctypes.string_at(bits, SIZE * SIZE * 4)
    g32.SelectObject(dc, old)
    g32.DeleteObject(bmp)
    g32.DeleteDC(dc)
    return Image.frombuffer("RGBA", (SIZE, SIZE), raw, "raw", "BGRA", 0, 1)


def _png(hicon):
    # draw on black and on white: works for icons with and without an alpha channel
    blk, wht = _draw(hicon, 0).convert("RGB"), _draw(hicon, 255).convert("RGB")
    out = Image.new("RGBA", (SIZE, SIZE))
    pb, pw, po = blk.load(), wht.load(), out.load()
    for y in range(SIZE):
        for x in range(SIZE):
            b, w = pb[x, y], pw[x, y]
            a = 255 - max(0, min(255, round(sum(w[i] - b[i] for i in range(3)) / 3)))
            po[x, y] = (0, 0, 0, 0) if a == 0 else (*[min(255, round(b[i] * 255 / a)) for i in range(3)], a)
    if not out.getbbox():
        return None
    buf = io.BytesIO()
    out.save(buf, "PNG")
    return buf.getvalue()


def file_icon(path):
    sfi = SHFILEINFOW()
    if not s32.SHGetFileInfoW(path, 0, ctypes.byref(sfi), ctypes.sizeof(sfi), 0x4000):  # SYSICONINDEX
        return None
    h = cc.ImageList_GetIcon(_imagelist(), sfi.iIcon, 1)
    if not h:
        return None
    try:
        return _png(h)
    finally:
        u32.DestroyIcon(h)


def window_icon(hwnd):
    r = ctypes.c_size_t()
    if u32.SendMessageTimeoutW(hwnd, 0x7F, 1, 0, 0x2, 150, ctypes.byref(r)) and r.value:  # WM_GETICON big
        h = r.value
    else:
        h = u32.GetClassLongPtrW(hwnd, -14)  # GCLP_HICON
    return _png(h) if h else None  # these icons belong to the window: never destroy them
