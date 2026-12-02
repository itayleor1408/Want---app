"""Everything the UI can call. Same object is used by the desktop window and the dev browser bridge."""
import os, threading, time
from pathlib import Path
from .log import log, tail
from . import media, settings
from .paths import log_file, data_dir
from .transcriber import Workers, pick_model, MODELS

class Api:
    def __init__(self, db, port, token, version="dev"):
        self._version = version
        self._db = db; self._window = None
        self._alerts = []; self._said = set(); self._alock = threading.Lock(); self._importing = 0
        self._media = f"http://127.0.0.1:{port}/media/{token}/"
        self._workers = Workers(db, self._notify)

    def _notify(self, kind, title, body):
        """Pop-ups for the UI. Repeats of the same problem are merged into one window."""
        with self._alock:
            now = time.time()
            if title in self._said and kind == "info": return          # info pop-ups: once per session
            if kind == "info": self._said.add(title)
            for a in self._alerts:
                if a["title"] == title and now - a["t"] < 10:
                    if body not in a["body"]: a["body"] += "\n" + body
                    return
            self._alerts.append({"kind": kind, "title": title, "body": body, "t": now})

    # ---------- state ----------
    def state(self):
        files = self._db.q("SELECT id,name,path,ext,size,duration,has_video,vcodec,status,progress,error,language,"
                           "proxy_status,proxy_progress FROM files ORDER BY added_at, id")
        counts = {r["file_id"]: r["n"] for r in self._db.q("SELECT file_id, COUNT(*) n FROM segments GROUP BY file_id")}
        for f in files: f["segments"] = counts.get(f["id"], 0)
        with self._alock: alerts, self._alerts = self._alerts, []
        return {"files": files, "engine": self._workers.engine_status, "importing": self._importing,
                "alerts": alerts, "media": self._media, "thumbs": self._media.replace("/media/", "/thumb/"), "prep": self._workers.engine.prep, "version": self._version}

    def transcript(self, fid): return self._db.transcript(int(fid))

    # ---------- import ----------
    def add_paths(self, paths):
        paths = [p for p in (paths or []) if p]
        if not paths: return {"ok": True}
        self._importing += 1
        threading.Thread(target=self._import, args=(paths,), daemon=True).start()
        return {"ok": True}

    def _import(self, paths):
        try:
            found, skipped = media.expand(paths)
            found = list(dict.fromkeys(os.path.normpath(p) for p in found))
            known = {os.path.normcase(r["path"]) for r in self._db.q("SELECT path FROM files")}
            dup = [p for p in found if os.path.normcase(p) in known]
            bad = []
            for p in found:
                if os.path.normcase(p) in known: continue
                try:
                    self._db.add_file(media.probe(p)); self._workers.kick()
                except Exception as e:
                    log.error("cannot open %s: %s", p, e); bad.append(f"{Path(p).name}: {e}")
            lines = []
            if bad: lines.append("These files could not be opened:\n" + "\n".join("• " + b for b in bad[:12]))
            if skipped: lines.append(f"Skipped {len(skipped)} non-media file(s):\n" + "\n".join("• " + Path(s).name for s in skipped[:8]) + ("\n…" if len(skipped) > 8 else ""))
            if dup: lines.append(f"{len(dup)} file(s) were already in the list.")
            if not found and not bad: lines.insert(0, "No video or audio files were found there.")
            if lines:
                self._notify("error" if bad else "info", "Some files were not added" if (bad or skipped or not found) else "Already added", "\n\n".join(lines))
        finally:
            self._importing -= 1

    # ---------- per file ----------
    def retry(self, fid):
        self._db.update(int(fid), status="queued", progress=0, error=None); self._workers.kick(); return True

    def retry_preview(self, fid):
        self._db.update(int(fid), proxy_status="queued", proxy_progress=0); self._workers.kick(); return True

    def remove_file(self, fid):
        """Removes from the list only. The original file on disk is never touched."""
        fid = int(fid); f = self._db.file(fid)
        if f and f["status"] in ("loading", "transcribing"): self._workers.cancel_ids.add(fid)
        for p in (f and f.get("proxy_path"), media.proxy_dir() / f"thumb_{fid}.jpg"):
            try:
                if p: os.remove(p)
            except OSError: pass
        self._db.remove(fid); return True

    # ---------- settings & log ----------
    def get_settings(self):
        s = settings.load(); s["_resolved_model"] = MODELS[pick_model(s)]; s["_data_dir"] = str(data_dir())
        s["_log_dir"] = str(log_file().parent); return s

    def save_settings(self, changes):
        settings.save(changes or {}); self._workers.kick(); return self.get_settings()

    def log_text(self): return tail()


    def retry_failed(self):
        self._db.x("UPDATE files SET status='queued', progress=0, error=NULL WHERE status='error'")
        self._workers.kick(); return True

    def requeue_all(self):
        self._db.x("UPDATE files SET status='queued', progress=0, error=NULL WHERE status IN ('done','error')")
        self._workers.kick(); return True
