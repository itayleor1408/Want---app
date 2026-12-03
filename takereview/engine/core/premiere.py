"""Hand-off to Adobe Premiere Pro.

Builds a Final Cut Pro 7 XML (xmeml v4) sequence that Premiere imports natively: every kept take in copy
order, trimmed with a small handle, with a marker per line and markers for lines that need a re-shoot.
The TakeReview panel inside Premiere imports this file into a bin and tidies the rejected recordings.
"""
import os, re, subprocess, time
from collections import Counter
from fractions import Fraction
from urllib.parse import quote
from xml.sax.saxutils import escape
import av
from . import media
from .paths import data_dir

HANDLE_IN, HANDLE_OUT = 0.10, 0.20      # seconds of breathing room around each take


def exports_dir():
    d = data_dir() / "exports"; d.mkdir(parents=True, exist_ok=True); return d


def _rotation(path):
    """Phone videos are stored sideways with a 'rotate' flag; Premiere shows them upright."""
    ff = media.ffmpeg_bin()
    if not ff: return 0
    try:
        r = subprocess.run([ff, "-hide_banner", "-nostdin", "-i", path], stdin=subprocess.DEVNULL, capture_output=True,
                           text=True, encoding="utf-8", errors="replace", timeout=20, creationflags=media.NO_WINDOW)
        m = re.search(r"rotation of (-?[\d.]+) degrees", r.stderr) or re.search(r"rotate\s*:\s*(-?\d+)", r.stderr)
        return int(round(float(m.group(1)))) % 360 if m else 0
    except Exception:
        return 0


def editorial_info(path):
    """Frame rate, picture size (upright), audio channels and sample rate of one recording."""
    with av.open(path) as c:
        v = next((s for s in c.streams.video if not media._is_cover_art(s)), None)
        a = c.streams.audio[0] if c.streams.audio else None
        info = {"fps": None, "w": None, "h": None, "ch": 2, "sr": 48000}
        if v:
            rate = v.average_rate or v.guessed_rate or v.base_rate
            info["fps"] = float(rate) if rate else None
            info["w"], info["h"] = v.codec_context.width, v.codec_context.height
            if _rotation(path) in (90, 270): info["w"], info["h"] = info["h"], info["w"]
        if a:
            ch = getattr(a.codec_context, "channels", None) or getattr(getattr(a.codec_context, "layout", None), "nb_channels", None) or 2
            info["ch"] = max(1, min(2, ch))
            info["sr"] = a.codec_context.sample_rate or 48000
        return info


def _rate(fps):
    """xmeml timebase + NTSC flag for a frame rate (29.97 -> 30 NTSC, 25 -> 25)."""
    fps = fps or 30.0
    tb = int(round(fps))
    ntsc = abs(fps - tb * 1000 / 1001) < 0.02 and abs(fps - tb) > 0.005
    return tb, ntsc


def _rate_xml(tb, ntsc):
    return f"<rate><timebase>{tb}</timebase><ntsc>{'TRUE' if ntsc else 'FALSE'}</ntsc></rate>"


def _frames(seconds, tb, ntsc):
    fps = Fraction(tb * 1000, 1001) if ntsc else Fraction(tb)
    return int(round(Fraction(seconds).limit_denominator(100000) * fps))


def _pathurl(p):
    p = os.path.abspath(p).replace("\\", "/")
    if re.match(r"^[A-Za-z]:/", p): p = "/" + p           # file://localhost/C:/...
    return "file://localhost" + quote(p, safe="/:")


def build(db, video_id):
    """Returns the plan for one video: kept takes in order, re-shoot lines, and which recordings were rejected."""
    v = db.q("SELECT * FROM videos WHERE id=?", (video_id,))[0]
    files = {f["id"]: f for f in db.q("SELECT * FROM files WHERE video_id=?", (video_id,))}
    lines = db.q("SELECT * FROM lines WHERE video_id=? AND kind='line' ORDER BY position", (video_id,))
    takes = {t["id"]: t for t in db.q("SELECT * FROM takes WHERE video_id=?", (video_id,))}
    used = {}
    for t in takes.values(): used.setdefault(t["file_id"], []).append(t)
    kept, reshoot, open_ = [], [], []
    for n, l in enumerate(lines, 1):
        if l["status"] == "approved" and l["keep_take_id"] in takes:
            kept.append((n, l, takes[l["keep_take_id"]]))
        elif l["status"] == "reshoot":
            reshoot.append((n, l, len(kept)))
        else:
            open_.append(n)
    kept_files = {t["file_id"] for _, _, t in kept}
    # A recording is "rejected" when you marked it bad, or none of its takes was kept and every one was rejected.
    rejected = [f for fid, f in files.items() if fid not in kept_files and
                (f["verdict"] == "bad" or (used.get(fid) and all(t["rejected"] for t in used[fid])))]
    return {"video": v, "files": files, "lines": lines, "kept": kept, "reshoot": reshoot, "open": open_,
            "rejected": [f["path"] for f in rejected], "used": [files[i]["path"] for i in kept_files]}


def export_xml(db, video_id):
    """Writes the sequence file and returns where it is plus a summary for the window and the panel."""
    plan = build(db, video_id)
    v, files, kept = plan["video"], plan["files"], plan["kept"]
    title = f"TakeReview – {v['title']}"
    if not kept:
        raise ValueError("Nothing is kept yet. Keep at least one take, then send it to Premiere.")
    info = {}
    for _, _, t in kept:
        fid = t["file_id"]
        if fid not in info:
            try: info[fid] = editorial_info(files[fid]["path"])
            except Exception: info[fid] = {"fps": None, "w": None, "h": None, "ch": 2, "sr": 48000}
    vids = [i for i in info.values() if i["fps"]]
    seq_fps = Counter(round(i["fps"], 2) for i in vids).most_common(1)[0][0] if vids else 30.0
    tb, ntsc = _rate(seq_fps)
    ref = next((i for i in vids if round(i["fps"], 2) == seq_fps), None) or {"w": 1920, "h": 1080}
    W, H = ref["w"] or 1920, ref["h"] or 1080

    vclips, aclips = [], {1: [], 2: []}
    seq_markers = []
    declared = set()
    pos = 0
    reshoot_at = {}
    for n, l, k in plan["reshoot"]: reshoot_at.setdefault(k, []).append((n, l))
    uid = 0
    def file_xml(fid):
        f, i = files[fid], info[fid]
        if fid in declared: return f'<file id="file-{fid}"/>'
        declared.add(fid)
        ftb, fntsc = _rate(i["fps"] or seq_fps)
        dur = _frames(f["duration"] or 0, ftb, fntsc)
        vid = (f"<video><samplecharacteristics>{_rate_xml(ftb, fntsc)}<width>{i['w']}</width><height>{i['h']}</height>"
               f"<anamorphic>FALSE</anamorphic><pixelaspectratio>square</pixelaspectratio><fielddominance>none</fielddominance>"
               f"</samplecharacteristics></video>") if i["fps"] else ""
        aud = (f"<audio><samplecharacteristics><depth>16</depth><samplerate>{i['sr']}</samplerate></samplecharacteristics>"
               f"<channelcount>{i['ch']}</channelcount></audio>")
        return (f'<file id="file-{fid}"><name>{escape(f["name"])}</name><pathurl>{_pathurl(f["path"])}</pathurl>'
                f"{_rate_xml(ftb, fntsc)}<duration>{dur}</duration><media>{vid}{aud}</media></file>")

    for k, (n, l, t) in enumerate(kept):
        for rn, rl in reshoot_at.get(k, []):
            seq_markers.append((pos, f"RE-SHOOT · line {rn}", rl["text"] + (f" — {rl['note']}" if rl["note"] else ""), "red"))
        fid = t["file_id"]; i = info[fid]; f = files[fid]
        s0 = max(0.0, t["start"] - HANDLE_IN); s1 = min(f["duration"] or t["end"] + HANDLE_OUT, t["end"] + HANDLE_OUT)
        ftb, fntsc = _rate(i["fps"] or seq_fps)
        src_in, src_out = _frames(s0, ftb, fntsc), _frames(s1, ftb, fntsc)
        length = max(1, _frames(s1 - s0, tb, ntsc))
        start, end = pos, pos + length
        fdur = _frames(f["duration"] or s1, ftb, fntsc)
        name = escape(f"{n:02d} · {l['text']}"[:120])
        uid += 1
        vid_id, a_ids = f"clip-v{uid}", [f"clip-a{uid}-{c}" for c in range(1, i["ch"] + 1)]
        common = (f"<enabled>TRUE</enabled><duration>{fdur}</duration>{_rate_xml(ftb, fntsc)}"
                  f"<start>{start}</start><end>{end}</end><in>{src_in}</in><out>{src_out}</out>")
        links = ""
        if i["fps"]:
            links += f"<link><linkclipref>{vid_id}</linkclipref><mediatype>video</mediatype><trackindex>1</trackindex><clipindex>{len(vclips) + 1}</clipindex></link>"
        for c, aid in enumerate(a_ids, 1):
            links += (f"<link><linkclipref>{aid}</linkclipref><mediatype>audio</mediatype><trackindex>{c}</trackindex>"
                      f"<clipindex>{len(aclips[c]) + 1}</clipindex><groupindex>1</groupindex></link>")
        note = l["note"] or ""
        marker = (f"<marker><name>{escape(f'Line {n}')}</name><comment>{escape(l['text'] + (' — ' + note if note else ''))}</comment>"
                  f"<in>{src_in}</in><out>-1</out></marker>")
        first = True
        if i["fps"]:
            vclips.append(f'<clipitem id="{vid_id}"><name>{name}</name>{common}{file_xml(fid)}{marker}{links}</clipitem>')
            first = False
        for c, aid in enumerate(a_ids, 1):
            fx = file_xml(fid) if first else f'<file id="file-{fid}"/>'
            first = False
            aclips[c].append(f'<clipitem id="{aid}" premiereChannelType="mono"><name>{name}</name>{common}{fx}'
                             f"<sourcetrack><mediatype>audio</mediatype><trackindex>{c}</trackindex></sourcetrack>{links}</clipitem>")
        seq_markers.append((start, f"Line {n}", l["text"], None))
        pos = end
    for rn, rl in reshoot_at.get(len(kept), []):
        seq_markers.append((pos, f"RE-SHOOT · line {rn}", rl["text"] + (f" — {rl['note']}" if rl["note"] else ""), "red"))

    rate = _rate_xml(tb, ntsc)
    vfmt = (f"<format><samplecharacteristics>{rate}<width>{W}</width><height>{H}</height><anamorphic>FALSE</anamorphic>"
            f"<pixelaspectratio>square</pixelaspectratio><fielddominance>none</fielddominance></samplecharacteristics></format>")
    markers = "".join(f"<marker><name>{escape(nm)}</name><comment>{escape(cm)}</comment><in>{p}</in><out>-1</out>"
                      + (f"<color><alpha>0</alpha><red>255</red><green>40</green><blue>40</blue></color>" if col else "")
                      + "</marker>" for p, nm, cm, col in seq_markers)
    atracks = "".join(f"<track>{''.join(aclips[c])}<outputchannelindex>{c}</outputchannelindex></track>" for c in (1, 2) if aclips[c])
    xml = (f'<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="4"><sequence id="takereview-{video_id}">'
           f"<name>{escape(title)}</name><duration>{pos}</duration>{rate}"
           f"<timecode>{rate}<string>00:00:00:00</string><frame>0</frame><displayformat>{'DF' if ntsc and tb == 30 else 'NDF'}</displayformat></timecode>"
           f"<media><video>{vfmt}<track>{''.join(vclips)}</track></video>"
           f"<audio><numOutputChannels>2</numOutputChannels><format><samplecharacteristics><depth>16</depth><samplerate>48000</samplerate>"
           f"</samplecharacteristics></format>{atracks}</audio></media>{markers}</sequence></xmeml>\n")
    safe = re.sub(r'[\\/:*?"<>|]+', " ", title).strip()[:90] or "TakeReview"
    out = exports_dir() / f"{safe}.xml"
    out.write_text(xml, encoding="utf-8")
    db.x("UPDATE videos SET updated_at=? WHERE id=?", (time.time(), video_id))
    return {"path": str(out), "sequence": title, "bin": "TakeReview", "kept": len(kept), "reshoot": len(plan["reshoot"]),
            "open": len(plan["open"]), "rejected": plan["rejected"], "used": plan["used"],
            "fps": seq_fps, "size": [W, H], "duration": round(pos / (float(Fraction(tb * 1000, 1001)) if ntsc else tb), 2)}
