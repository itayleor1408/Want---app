"""Everything the window can call (POST /api/<token>/<name> with a JSON list of arguments)."""
import json, os, threading, time
from pathlib import Path
from .log import log, tail
from . import media, settings, copy, premiere
from .paths import log_file, data_dir
from .transcriber import Workers, pick_model, MODELS


class Api:
    def __init__(self, db, port, token, version="dev"):
        self._version = version
        self._db = db
        self._alerts = []; self._said = set(); self._alock = threading.Lock(); self._importing = 0
        self._media = f"http://127.0.0.1:{port}/media/{token}/"
        self._workers = Workers(db, self._notify)
        self._premiere_seen = 0; self._pending = {}; self._focus = None; self._sent = []

    def _notify(self, kind, title, body):
        """Pop-ups for the window. Repeats of the same problem are merged into one."""
        with self._alock:
            now = time.time()
            if title in self._said and kind == "info": return          # info pop-ups: once per session
            if kind == "info": self._said.add(title)
            for a in self._alerts:
                if a["title"] == title and now - a["t"] < 10:
                    if body not in a["body"]: a["body"] += "\n" + body
                    return
            self._alerts.append({"kind": kind, "title": title, "body": body, "t": now})

    # ------------------------------------------------------------------ overview
    def state(self):
        """Polled by the window: sidebar, engine status, pop-ups, and a revision number for the open video."""
        db = self._db
        videos = db.q("""
          SELECT v.id, v.title, v.group_id, v.created_at, v.updated_at,
            (SELECT COUNT(*) FROM lines l WHERE l.video_id=v.id AND l.kind='line') lines,
            (SELECT COUNT(*) FROM lines l WHERE l.video_id=v.id AND l.kind='line' AND l.status!='open') decided,
            (SELECT COUNT(*) FROM lines l WHERE l.video_id=v.id AND l.kind='line' AND l.status='reshoot') reshoot,
            (SELECT COUNT(*) FROM takes t WHERE t.video_id=v.id AND t.ask=1) questions,
            (SELECT COUNT(*) FROM files f WHERE f.video_id=v.id) files,
            (SELECT COUNT(*) FROM files f WHERE f.video_id=v.id AND f.status IN ('queued','loading','transcribing')) working,
            (SELECT COUNT(*) FROM files f WHERE f.video_id=v.id AND f.status='error') failed,
            (SELECT SUM(CASE WHEN f.status IN ('done','error') THEN f.duration WHEN f.status='transcribing' THEN f.duration*f.progress ELSE 0 END)
               / MAX(SUM(f.duration), 0.001) FROM files f WHERE f.video_id=v.id) progress
          FROM videos v ORDER BY v.created_at DESC, v.id DESC""")
        groups = db.q("SELECT id, name, collapsed FROM groups ORDER BY created_at, id")
        # Time left per video: the work queue is shared, so a video waits for the recordings ahead of it.
        speed = self._workers.speed
        if speed is None:
            dev = self._workers.engine.prep.get("device")
            speed = 25.0 if dev == "cuda" else 2.0 if dev == "cpu" else None
        cum, finish = 0.0, {}
        for f in db.q("SELECT video_id, duration, status, progress FROM files WHERE status IN ('queued','loading','transcribing') ORDER BY added_at, id"):
            cum += (f["duration"] or 0) * (1 - (f["progress"] or 0)) + 1.5
            finish[f["video_id"]] = cum
        warm = self._workers.engine.prep.get("stage") != "ready"
        for v in videos:
            v["eta"] = None if (v["id"] not in finish or not speed or warm) else round(finish[v["id"]] / speed)
        with self._alock: alerts, self._alerts = self._alerts, []
        events, self._workers.events[:] = list(self._workers.events), []
        focus, self._focus = self._focus, None
        sent, self._sent = self._sent, []
        return {"videos": videos, "groups": groups, "rev": db.rev, "speed": self._workers.speed,
                "premiere": {"connected": time.time() - self._premiere_seen < 6, "pending": list(self._pending)},
                "focus": focus, "sent": sent, "engine": self._workers.engine_status,
                "importing": self._importing, "alerts": alerts, "events": events,
                "media": self._media, "thumbs": self._media.replace("/media/", "/thumb/"),
                "prep": self._workers.engine.prep, "version": self._version}

    def video(self, vid):
        """One video: its files and its copy (lines in order, each with its takes)."""
        db = self._db; vid = int(vid)
        v = db.q("SELECT * FROM videos WHERE id=?", (vid,))
        if not v: return None
        files = db.q("SELECT id,name,path,ext,size,duration,has_video,vcodec,status,progress,error,language,"
                     "proxy_status,proxy_progress,verdict,added_at FROM files WHERE video_id=? ORDER BY added_at, id", (vid,))
        seg = {r["file_id"]: r["n"] for r in db.q(
            "SELECT file_id, COUNT(*) n FROM segments WHERE file_id IN (SELECT id FROM files WHERE video_id=?) GROUP BY file_id", (vid,))}
        for f in files: f["segments"] = seg.get(f["id"], 0)
        lines = db.q("SELECT id, position, kind, text, status, keep_take_id, note, fresh FROM lines WHERE video_id=? ORDER BY position", (vid,))
        takes = db.q("SELECT id, line_id, file_id, start, end, text, sim, ask, hints, rejected, fixes FROM takes WHERE video_id=? "
                     "ORDER BY file_id, start", (vid,))
        by = {}
        for t in takes:
            t["hints"] = json.loads(t["hints"] or "{}"); t["fixes"] = json.loads(t["fixes"] or "[]")
            by.setdefault(t["line_id"], []).append(t)
        for l in lines:
            l["takes"] = by.get(l["id"], [])
            if l["takes"]: l["text"] = copy.display_text(l, l["takes"])
        return {"video": v[0], "files": files, "lines": lines, "rev": db.rev}

    def transcript(self, fid): return self._db.transcript(int(fid))

    # ------------------------------------------------------------------ videos & groups
    def create_video(self, title=None, group_id=None):
        now = time.time()
        return self._db.x("INSERT INTO videos(title, auto_title, group_id, created_at, updated_at) VALUES(?,?,?,?,?)",
                          (title or "New video", 0 if title else 1, group_id, now, now)).lastrowid

    def rename_video(self, vid, title):
        title = (title or "").strip()[:120]
        if title: self._db.x("UPDATE videos SET title=?, auto_title=0 WHERE id=?", (title, int(vid)))
        return True

    def move_video(self, vid, group_id):
        self._db.x("UPDATE videos SET group_id=? WHERE id=?", (int(group_id) if group_id else None, int(vid))); return True

    def delete_video(self, vid):
        """Removes the video from TakeReview. The recordings on disk are not touched."""
        vid = int(vid)
        for f in self._db.q("SELECT id FROM files WHERE video_id=?", (vid,)): self.remove_file(f["id"])
        self._db.x("DELETE FROM lines WHERE video_id=?", (vid,))
        self._db.x("DELETE FROM videos WHERE id=?", (vid,)); return True

    def create_group(self, name=None):
        return self._db.x("INSERT INTO groups(name, created_at) VALUES(?,?)", ((name or "New group")[:80], time.time())).lastrowid

    def rename_group(self, gid, name):
        name = (name or "").strip()[:80]
        if name: self._db.x("UPDATE groups SET name=? WHERE id=?", (name, int(gid)))
        return True

    def toggle_group(self, gid, collapsed):
        self._db.x("UPDATE groups SET collapsed=? WHERE id=?", (1 if collapsed else 0, int(gid))); return True

    def delete_group(self, gid):
        """The group goes; its videos stay and move to the top level."""
        self._db.x("UPDATE videos SET group_id=NULL WHERE group_id=?", (int(gid),))
        self._db.x("DELETE FROM groups WHERE id=?", (int(gid),)); return True

    # ------------------------------------------------------------------ import
    def add_paths(self, video_id, paths):
        paths = [p for p in (paths or []) if p]
        if not paths: return {"video_id": video_id}
        if not video_id: video_id = self.create_video()
        self._importing += 1
        threading.Thread(target=self._import, args=(int(video_id), paths), daemon=True).start()
        return {"video_id": int(video_id)}

    def _import(self, vid, paths):
        try:
            found, skipped = media.expand(paths)
            found = list(dict.fromkeys(os.path.normpath(p) for p in found))
            known = {os.path.normcase(r["path"]) for r in self._db.q("SELECT path FROM files WHERE video_id=?", (vid,))}
            dup = [p for p in found if os.path.normcase(p) in known]
            bad = []
            for p in found:
                if os.path.normcase(p) in known: continue
                try:
                    self._db.add_file({**media.probe(p), "video_id": vid}); self._workers.kick()
                except Exception as e:
                    log.error("cannot open %s: %s", p, e); bad.append(f"{Path(p).name}: {e}")
            msg = []
            if bad: msg.append("These files could not be opened:\n" + "\n".join("• " + b for b in bad[:12]))
            if skipped: msg.append(f"Skipped {len(skipped)} non-media file(s):\n" + "\n".join("• " + Path(s).name for s in skipped[:8]) + ("\n…" if len(skipped) > 8 else ""))
            if dup: msg.append(f"{len(dup)} file(s) were already in this video.")
            if not found and not bad: msg.insert(0, "No video or audio files were found there.")
            if msg:
                self._notify("error" if bad else "info", "Some files were not added" if (bad or skipped or not found) else "Already added", "\n\n".join(msg))
        finally:
            self._importing -= 1

    # ------------------------------------------------------------------ files
    def retry(self, fid):
        self._db.update(int(fid), status="queued", progress=0, error=None); self._workers.kick(); return True

    def retry_preview(self, fid):
        self._db.update(int(fid), proxy_status="queued", proxy_progress=0); self._workers.kick(); return True

    def remove_file(self, fid):
        """Removes a recording from its video. The file on disk is never touched."""
        fid = int(fid); f = self._db.file(fid)
        if not f: return True
        if f["status"] in ("loading", "transcribing"): self._workers.cancel_ids.add(fid)
        for p in (f.get("proxy_path"), media.proxy_dir() / f"thumb_{fid}.jpg"):
            try:
                if p: os.remove(p)
            except OSError: pass
        self._db.remove(fid)
        if f["video_id"]: copy.remove_file(self._db, f["video_id"], fid)
        return True

    def file_verdict(self, fid, verdict):
        """'bad' rejects every take from this file; None undoes it."""
        fid = int(fid)
        self._db.x("UPDATE files SET verdict=? WHERE id=?", (verdict, fid))
        self._db.x("UPDATE takes SET rejected=? WHERE file_id=?", (1 if verdict == "bad" else 0, fid))
        if verdict == "bad":
            self._db.x("UPDATE lines SET status='open', keep_take_id=NULL WHERE keep_take_id IN (SELECT id FROM takes WHERE file_id=?)", (fid,))
        return True

    def retry_failed(self):
        self._db.x("UPDATE files SET status='queued', progress=0, error=NULL WHERE status='error'")
        self._workers.kick(); return True

    def requeue_all(self):
        self._db.x("UPDATE files SET status='queued', progress=0, error=NULL WHERE status IN ('done','error')")
        self._workers.kick(); return True

    # ------------------------------------------------------------------ decisions
    def keep(self, line_id, take_id):
        self._db.x("UPDATE takes SET rejected=0, ask=0 WHERE id=?", (int(take_id),))
        self._db.x("UPDATE lines SET status='approved', keep_take_id=?, fresh=0 WHERE id=?", (int(take_id), int(line_id)))
        return True

    def reject(self, take_id, on=True):
        tid = int(take_id)
        self._db.x("UPDATE takes SET rejected=? WHERE id=?", (1 if on else 0, tid))
        if on: self._db.x("UPDATE lines SET status='open', keep_take_id=NULL WHERE keep_take_id=?", (tid,))
        return True

    def reshoot(self, line_id, on=True):
        self._db.x("UPDATE lines SET status=?, keep_take_id=NULL, fresh=0 WHERE id=?", ("reshoot" if on else "open", int(line_id)))
        return True

    def reopen(self, line_id):
        self._db.x("UPDATE lines SET status='open', keep_take_id=NULL, fresh=0 WHERE id=?", (int(line_id),)); return True

    def note(self, line_id, text):
        self._db.x("UPDATE lines SET note=? WHERE id=?", ((text or "").strip()[:500] or None, int(line_id))); return True

    def answer(self, take_id, same):
        return copy.answer_question(self._db, int(take_id), bool(same))

    def line_snapshot(self, line_id):
        """Everything a decision can change on one line, so the window can undo it."""
        l = self._db.q("SELECT id, status, keep_take_id, note FROM lines WHERE id=?", (int(line_id),))
        if not l: return None
        l = l[0]; l["rejected"] = [r["id"] for r in self._db.q("SELECT id FROM takes WHERE line_id=? AND rejected=1", (l["id"],))]
        return l

    def restore_line(self, snap):
        lid = int(snap["id"])
        self._db.x("UPDATE lines SET status=?, keep_take_id=?, note=? WHERE id=?", (snap["status"], snap["keep_take_id"], snap.get("note"), lid))
        self._db.x("UPDATE takes SET rejected=0 WHERE line_id=?", (lid,))
        for tid in snap.get("rejected", []): self._db.x("UPDATE takes SET rejected=1 WHERE id=?", (int(tid),))
        return True

    def keep_singles(self, video_id):
        """Keeps the only take of every open line that has exactly one usable take and no open question."""
        rows = self._db.q("""SELECT l.id, MIN(t.id) tid FROM lines l JOIN takes t ON t.line_id=l.id AND t.rejected=0
                             WHERE l.video_id=? AND l.kind='line' AND l.status='open'
                             GROUP BY l.id HAVING COUNT(t.id)=1 AND SUM(t.ask)=0""", (int(video_id),))
        for r in rows: self.keep(r["id"], r["tid"])
        return len(rows)

    # ------------------------------------------------------------------ Premiere Pro
    def send_to_premiere(self, vid):
        """Queues a video for the Premiere panel; it imports the sequence within a couple of seconds."""
        vid = int(vid)
        premiere.export_xml(self._db, vid)          # fails early (e.g. nothing kept) with a clear message
        self._pending[vid] = time.time()
        return {"connected": time.time() - self._premiere_seen < 6}

    def export_premiere(self, vid):
        """Without the panel: writes the sequence file for File > Import in Premiere."""
        return premiere.export_xml(self._db, int(vid))

    def premiere_plan(self, vid):
        p = premiere.build(self._db, int(vid))
        return {"kept": len(p["kept"]), "reshoot": len(p["reshoot"]), "open": len(p["open"]), "rejected": len(p["rejected"])}

    def _bridge_state(self):
        rows = self._db.q("""SELECT v.id, v.title,
            (SELECT COUNT(*) FROM lines l WHERE l.video_id=v.id AND l.kind='line') lines,
            (SELECT COUNT(*) FROM lines l WHERE l.video_id=v.id AND l.kind='line' AND l.status='approved') kept,
            (SELECT COUNT(*) FROM lines l WHERE l.video_id=v.id AND l.kind='line' AND l.status!='open') decided,
            (SELECT COUNT(*) FROM files f WHERE f.video_id=v.id AND f.status IN ('queued','loading','transcribing')) working
            FROM videos v ORDER BY v.updated_at DESC LIMIT 30""")
        return {"app": "TakeReview", "version": self._version, "videos": rows,
                "pending": [{"id": k, "title": next((r["title"] for r in rows if r["id"] == k), "")} for k in self._pending]}

    def _bridge_send(self, name, paths):
        vid = self.create_video((name or "").strip() or None)
        self.add_paths(vid, paths)
        self._focus = vid
        return {"video_id": vid}

    def _bridge_export(self, vid):
        return premiere.export_xml(self._db, vid)

    def _bridge_done(self, vid, ok, message):
        self._pending.pop(vid, None)
        v = self._db.q("SELECT title FROM videos WHERE id=?", (vid,))
        self._sent.append({"video_id": vid, "ok": ok, "message": message or "", "title": v[0]["title"] if v else ""})
        if not ok: self._notify("error", "Premiere could not import the sequence", message or "See the TakeReview panel in Premiere.")
        return {"ok": True}

    # ------------------------------------------------------------------ settings & log
    def get_settings(self):
        s = settings.load(); s["_resolved_model"] = MODELS[pick_model(s)]; s["_data_dir"] = str(data_dir())
        s["_log_dir"] = str(log_file().parent); return s

    def save_settings(self, changes):
        before = settings.load().get("fix_spelling", True)
        settings.save(changes or {}); self._workers.kick()
        if "fix_spelling" in (changes or {}) and bool(changes["fix_spelling"]) != before:
            with self._db.lock:
                copy.consensus_fix(self._db, [r["id"] for r in self._db.c.execute("SELECT id FROM lines")], bool(changes["fix_spelling"]))
                self._db.c.commit()
            self._db.bump()
        return self.get_settings()

    def log_text(self): return tail()
