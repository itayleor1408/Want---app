"""Builds a video's "copy": the ordered list of lines (sentences), each with every take of it.

A file's transcript is cut into sentences. Each sentence is matched against the lines the video
already has: a close match becomes another take of that line, an unclear match becomes a take that
asks the user ("is this the same line?"), and anything new becomes a new line placed right after the
last line this file matched (or at the end). Short off-script speech ("again", "sorry") goes to asides.
"""
import json, re
from difflib import SequenceMatcher

SAME = 0.74          # at or above: same line
ASK = 0.52           # between ASK and SAME: ask the user
FILLERS = {"אממ", "אמ", "אה", "אהה", "אממם", "אהמ", "um", "uh", "uhm", "erm", "er", "hmm", "mm"}
ASIDES = {"עוד פעם", "שוב", "סליחה", "רגע", "אקשן", "קאט", "אוקיי", "אוקי", "טוב", "יאללה", "מההתחלה",
          "again", "sorry", "wait", "action", "cut", "okay", "ok", "one more", "from the top", "let me try again"}
_NIQQUD = re.compile(r"[֑-ׇ]")
_PUNCT = re.compile(r"[^\w\s]", re.UNICODE)
_END = re.compile(r"[.!?…]+[\"'”׳״)]*$")


def norm_tokens(text):
    t = _NIQQUD.sub("", text.lower())
    t = _PUNCT.sub(" ", t)
    return [w for w in t.split() if w]


def similarity(a, b):
    """0..1 how alike two token lists are (word order matters; tolerant to Hebrew prefixes)."""
    if not a or not b: return 0.0
    words = SequenceMatcher(None, a, b, autojunk=False).ratio()
    chars = SequenceMatcher(None, " ".join(a), " ".join(b), autojunk=False).ratio()
    return max(words, chars * 0.96)


def prefix_match(take, line):
    """A false start: the take is a clear beginning of the line and much shorter."""
    if len(take) < 2 or len(take) > 0.7 * len(line): return 0.0
    return similarity(take, line[:len(take)])


# ---------------------------------------------------------------- sentences
def sentences(segments):
    """Cut a transcript (segments with word timings) into sentence-sized takes."""
    words = [w for s in segments for w in s["words"]]
    if not words:
        return [{"start": s["start"], "end": s["end"], "words": [], "text": s["text"]} for s in segments if s["text"].strip()]
    out, cur = [], []
    def flush():
        if cur:
            out.append({"start": cur[0][0], "end": cur[-1][1], "words": list(cur), "text": " ".join(w[2] for w in cur)})
            cur.clear()
    for i, w in enumerate(words):
        if cur and w[0] - cur[-1][1] >= 1.3: flush()          # a long silence ends a sentence
        cur.append(w)
        if _END.search(w[2]): flush()
    flush()
    # One breath that holds the same line twice ("שלום אני... שלום אני מציג") is split at the restart.
    final = []
    for s in out:
        final.extend(_split_restarts(s))
    return final


def _split_restarts(s):
    toks = [norm_tokens(w[2]) for w in s["words"]]
    flat = [t[0] if t else "" for t in toks]
    if len(flat) < 6: return [s]
    head = flat[:3]
    for k in range(3, len(flat) - 2):
        if flat[k:k + 3] == head:
            a = {**s, "words": s["words"][:k]}; b = {**s, "words": s["words"][k:]}
            for x in (a, b):
                x["start"], x["end"] = x["words"][0][0], x["words"][-1][1]
                x["text"] = " ".join(w[2] for w in x["words"])
            return [a] + _split_restarts(b)
    return [s]


# ---------------------------------------------------------------- hints
def hints(s, next_start=None):
    """Quality hints for one take. Hints, not decisions."""
    w = s["words"]; h = {}
    toks = [norm_tokens(x[2]) for x in w]
    flat = [t[0] for t in toks if t]
    fill = sum(1 for t in flat if t in FILLERS)
    if fill: h["fillers"] = fill
    gaps = [w[i + 1][0] - w[i][1] for i in range(len(w) - 1)]
    if gaps and max(gaps) >= 0.7: h["pause"] = round(max(gaps), 1)
    unsure = sum(1 for x in w if (x[3] or 1) < 0.5)
    if unsure: h["unsure"] = unsure
    stutter = sum(1 for i in range(len(flat) - 1) if flat[i] == flat[i + 1] and flat[i] not in FILLERS)
    if stutter: h["stumble"] = stutter
    dur = max(0.01, s["end"] - s["start"])
    if len(flat) >= 4: h["pace"] = round(len(flat) / dur, 1)
    if next_start is not None and next_start - s["end"] < 0.12: h["clipped"] = 1
    return h


def is_aside(tokens):
    t = " ".join(tokens)
    return (len(tokens) <= 2 and t in ASIDES) or (len(tokens) <= 4 and t in ASIDES) or len(tokens) == 0


# ---------------------------------------------------------------- merge into a video
def assign_file(db, video_id, file_id):
    """Adds one transcribed file's takes to the video's copy. Returns counts for a short summary."""
    segs = db.transcript(file_id)
    sents = sentences(segs)
    with db.lock:
        db.c.execute("DELETE FROM takes WHERE file_id=?", (file_id,))
        lines = [dict(r) for r in db.c.execute("SELECT id, position, kind FROM lines WHERE video_id=? ORDER BY position", (video_id,))]
        known = {}   # line id -> list of token lists of its takes
        for r in db.c.execute("SELECT line_id, text FROM takes WHERE video_id=?", (video_id,)):
            known.setdefault(r["line_id"], []).append(norm_tokens(r["text"]))
        for l in lines:
            if l["id"] not in known:
                t = db.c.execute("SELECT text FROM lines WHERE id=?", (l["id"],)).fetchone()
                known[l["id"]] = [norm_tokens(t["text"])] if t else []
        stats = {"takes": 0, "new_lines": 0, "questions": 0}
        # Which existing line each sentence clearly is, used to place brand-new sentences in spoken order.
        pre = []
        for s0 in sents:
            t0 = norm_tokens(s0["text"]); hit = None; top = SAME
            for l in lines:
                if l["kind"] != "line": continue
                for kt in known.get(l["id"], []):
                    v = similarity(t0, kt) if kt else 0
                    if v >= top: top, hit = v, l["id"]
            pre.append(hit)
        anchor = None    # position of the last line this file matched, to place new lines in order
        for i, s in enumerate(sents):
            toks = norm_tokens(s["text"])
            if not toks: continue
            nxt = sents[i + 1]["start"] if i + 1 < len(sents) else None
            best, best_id, partial = 0.0, None, False
            for l in lines:
                if l["kind"] != "line": continue
                for kt in known.get(l["id"], []):
                    if not kt: continue
                    sim = similarity(toks, kt)
                    if sim > best: best, best_id, partial = sim, l["id"], False
                    pm = prefix_match(toks, kt)
                    if pm >= 0.85 and pm > best: best, best_id, partial = pm * 0.99, l["id"], True
            ask = 0
            if best >= SAME or (ASK <= best < SAME):
                line_id = best_id
                ask = 1 if best < SAME else 0
                anchor = next(l["position"] for l in lines if l["id"] == line_id)
            else:
                kind = "aside" if is_aside(toks) else "line"
                if kind != "line": pos = 1e9 + len(lines)
                elif anchor is not None: pos = _position_after(lines, anchor)
                else:
                    ahead = next((pre[j] for j in range(i + 1, len(sents)) if pre[j]), None)
                    pos = _position_before(lines, ahead) if ahead else _position_after(lines, None)
                cur = db.c.execute("INSERT INTO lines(video_id, position, kind, text, status) VALUES(?,?,?,?, 'open')",
                                   (video_id, pos, kind, s["text"]))
                line_id = cur.lastrowid
                lines.append({"id": line_id, "position": pos, "kind": kind}); lines.sort(key=lambda l: l["position"])
                known[line_id] = []
                if kind == "line": anchor = pos; stats["new_lines"] += 1
            h = hints(s, nxt)
            if partial: h["false_start"] = 1
            db.c.execute("INSERT INTO takes(video_id, line_id, file_id, start, end, text, words, sim, ask, hints) VALUES(?,?,?,?,?,?,?,?,?,?)",
                         (video_id, line_id, file_id, s["start"], s["end"], s["text"], json.dumps(s["words"]),
                          round(best, 3), ask, json.dumps(h)))
            known[line_id].append(toks)
            stats["takes"] += 1; stats["questions"] += ask
            # A line that had been approved now has a new take to look at.
            db.c.execute("UPDATE lines SET fresh=1 WHERE id=? AND status!='open'", (line_id,))
        _cleanup(db, video_id)
        reorder(db, video_id)
        db.c.commit()
    db.bump()
    return stats


def _position_after(lines, anchor):
    ordered = [l["position"] for l in lines if l["kind"] == "line"]
    if anchor is None:
        return (max(ordered) + 1.0) if ordered else 1.0
    after = [p for p in ordered if p > anchor]
    return (anchor + min(after)) / 2 if after else anchor + 1.0


def reorder(db, video_id):
    """Puts the lines in spoken order. The recording that covers the most lines (usually the full
    run-through) sets the backbone; lines only other recordings have slot in next to their neighbours."""
    rows = db.c.execute("SELECT t.file_id, t.line_id FROM takes t JOIN lines l ON l.id=t.line_id "
                        "WHERE t.video_id=? AND l.kind='line' AND t.ask=0 ORDER BY t.file_id, t.start", (video_id,)).fetchall()
    seqs = {}
    for r in rows:
        q = seqs.setdefault(r["file_id"], [])
        if r["line_id"] not in q: q.append(r["line_id"])
    files = sorted(seqs, key=lambda f: (-len(seqs[f]), f))
    order = []
    for f in files:
        q = seqs[f]
        for i, lid in enumerate(q):
            if lid in order: continue
            prev = next((q[j] for j in range(i - 1, -1, -1) if q[j] in order), None)
            nxt = next((q[j] for j in range(i + 1, len(q)) if q[j] in order), None)
            if prev is not None: order.insert(order.index(prev) + 1, lid)
            elif nxt is not None: order.insert(order.index(nxt), lid)
            else: order.append(lid)
    # lines that only have unconfirmed takes keep their place relative to the rest
    rest = [r["id"] for r in db.c.execute("SELECT id FROM lines WHERE video_id=? AND kind='line' ORDER BY position", (video_id,))
            if r["id"] not in order]
    for lid in rest:
        order.append(lid)
    for i, lid in enumerate(order):
        db.c.execute("UPDATE lines SET position=? WHERE id=?", (float(i + 1), lid))


def _position_before(lines, line_id):
    ordered = [l["position"] for l in lines if l["kind"] == "line"]
    target = next(l["position"] for l in lines if l["id"] == line_id)
    before = [p for p in ordered if p < target]
    return (max(before) + target) / 2 if before else target - 1.0


def display_text(line, takes):
    """The wording shown for a line: the kept take, else the take most like all the others."""
    keep = next((t for t in takes if t["id"] == line["keep_take_id"]), None)
    if keep: return keep["text"]
    pool = [t for t in takes if not t["rejected"] and not t["ask"]] or takes
    if len(pool) < 3: return line["text"] if any(t["text"] == line["text"] for t in pool) else pool[0]["text"]
    toks = [norm_tokens(t["text"]) for t in pool]
    best = max(range(len(pool)), key=lambda i: sum(similarity(toks[i], toks[j]) for j in range(len(pool)) if j != i))
    return pool[best]["text"]


def _cleanup(db, video_id):
    """Lines without takes (their file was removed or re-transcribed) disappear."""
    db.c.execute("DELETE FROM lines WHERE video_id=? AND id NOT IN (SELECT DISTINCT line_id FROM takes WHERE video_id=?)",
                 (video_id, video_id))
    # A kept take that no longer exists un-approves its line.
    db.c.execute("UPDATE lines SET status='open', keep_take_id=NULL WHERE video_id=? AND keep_take_id IS NOT NULL "
                 "AND keep_take_id NOT IN (SELECT id FROM takes)", (video_id,))


def remove_file(db, video_id, file_id):
    with db.lock:
        db.c.execute("DELETE FROM takes WHERE file_id=?", (file_id,))
        _cleanup(db, video_id); reorder(db, video_id); db.c.commit()
    db.bump()


def answer_question(db, take_id, same):
    """The user says whether an unclear take really is that line. 'No' makes it a line of its own."""
    with db.lock:
        t = db.c.execute("SELECT * FROM takes WHERE id=?", (take_id,)).fetchone()
        if not t: return False
        if same:
            db.c.execute("UPDATE takes SET ask=0 WHERE id=?", (take_id,))
        else:
            l = db.c.execute("SELECT position FROM lines WHERE id=?", (t["line_id"],)).fetchone()
            nxt = db.c.execute("SELECT MIN(position) p FROM lines WHERE video_id=? AND kind='line' AND position>?",
                               (t["video_id"], l["position"])).fetchone()["p"]
            pos = (l["position"] + nxt) / 2 if nxt is not None else l["position"] + 1
            cur = db.c.execute("INSERT INTO lines(video_id, position, kind, text, status) VALUES(?,?, 'line', ?, 'open')",
                               (t["video_id"], pos, t["text"]))
            db.c.execute("UPDATE takes SET ask=0, line_id=? WHERE id=?", (cur.lastrowid, take_id))
            if db.c.execute("SELECT keep_take_id FROM lines WHERE id=?", (t["line_id"],)).fetchone()["keep_take_id"] == take_id:
                db.c.execute("UPDATE lines SET status='open', keep_take_id=NULL WHERE id=?", (t["line_id"],))
            _cleanup(db, t["video_id"])
        reorder(db, t["video_id"])
        db.c.commit()
    db.bump()
    return True


def title_from(text):
    words = text.split()
    t = " ".join(words[:7])
    return (t[:60].rstrip(" ,.-") + ("…" if len(words) > 7 else "")) or "Untitled video"
