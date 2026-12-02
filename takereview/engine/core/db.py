"""SQLite workspace. Every write commits immediately, so closing the app never loses work."""
import sqlite3, threading, time
from .paths import db_file

FILES = """
CREATE TABLE IF NOT EXISTS files(
  id INTEGER PRIMARY KEY, video_id INTEGER, path TEXT, name TEXT, size INTEGER, ext TEXT,
  duration REAL, has_video INTEGER, vcodec TEXT, width INTEGER, height INTEGER,
  status TEXT DEFAULT 'queued',      -- queued | loading | transcribing | done | error
  progress REAL DEFAULT 0, error TEXT, language TEXT, model TEXT,
  proxy_status TEXT DEFAULT 'none',  -- none | queued | making | ready | error | not_needed
  proxy_progress REAL DEFAULT 0, proxy_path TEXT,
  added_at REAL, finished_at REAL, verdict TEXT,
  UNIQUE(video_id, path));
"""
SCHEMA = """
CREATE TABLE IF NOT EXISTS groups(id INTEGER PRIMARY KEY, name TEXT, collapsed INTEGER DEFAULT 0, created_at REAL);
CREATE TABLE IF NOT EXISTS videos(id INTEGER PRIMARY KEY, title TEXT, auto_title INTEGER DEFAULT 1, group_id INTEGER,
  created_at REAL, updated_at REAL);
CREATE TABLE IF NOT EXISTS lines(id INTEGER PRIMARY KEY, video_id INTEGER, position REAL, kind TEXT DEFAULT 'line',
  text TEXT, status TEXT DEFAULT 'open', keep_take_id INTEGER, note TEXT, fresh INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS takes(id INTEGER PRIMARY KEY, video_id INTEGER, line_id INTEGER, file_id INTEGER,
  start REAL, end REAL, text TEXT, words TEXT, sim REAL, ask INTEGER DEFAULT 0, hints TEXT, rejected INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS takes_line ON takes(line_id);
CREATE INDEX IF NOT EXISTS takes_video ON takes(video_id);
CREATE INDEX IF NOT EXISTS lines_video ON lines(video_id);
CREATE TABLE IF NOT EXISTS segments(
  file_id INTEGER, idx INTEGER, start REAL, end REAL, text TEXT, PRIMARY KEY(file_id, idx));
CREATE TABLE IF NOT EXISTS words(
  file_id INTEGER, seg_idx INTEGER, idx INTEGER, start REAL, end REAL, text TEXT, prob REAL,
  PRIMARY KEY(file_id, seg_idx, idx));
"""

class DB:
    def __init__(self, path=None):
        self.lock = threading.RLock()
        self.c = sqlite3.connect(str(path or db_file()), check_same_thread=False)
        self.c.row_factory = sqlite3.Row
        self.c.execute("PRAGMA journal_mode=WAL")
        self.rev = 1
        ver = self.c.execute("PRAGMA user_version").fetchone()[0]
        has_files = self.c.execute("SELECT name FROM sqlite_master WHERE name='files'").fetchone()
        if has_files and ver < 3:
            # 0.3.0: files belong to videos. Rebuild the table (old one had a global UNIQUE path).
            self.c.execute("ALTER TABLE files RENAME TO files_old")
        self.c.executescript(FILES + SCHEMA)
        self.migrated = False
        if has_files and ver < 3:
            cols = [r[1] for r in self.c.execute("PRAGMA table_info(files_old)")]
            keep = [c for c in cols if c != "video_id"]
            self.c.execute(f"INSERT INTO files({','.join(keep)}) SELECT {','.join(keep)} FROM files_old")
            self.c.execute("DROP TABLE files_old")
            if self.c.execute("SELECT COUNT(*) FROM files").fetchone()[0]:
                now = time.time()
                vid = self.c.execute("INSERT INTO videos(title, auto_title, created_at, updated_at) VALUES('My first video', 1, ?, ?)",
                                     (now, now)).lastrowid
                self.c.execute("UPDATE files SET video_id=?", (vid,))
                self.migrated = True
        # Columns added after 0.3.0
        have = {r[1] for r in self.c.execute("PRAGMA table_info(takes)")}
        if "fixes" not in have: self.c.execute("ALTER TABLE takes ADD COLUMN fixes TEXT")
        # Work that was interrupted by closing the app goes back in the queue.
        self.c.execute("UPDATE files SET status='queued', progress=0 WHERE status IN ('loading','transcribing')")
        self.c.execute("UPDATE files SET proxy_status='queued' WHERE proxy_status='making'")
        ver = self.c.execute("PRAGMA user_version").fetchone()[0]
        if ver < 2:
            # 0.1.0 failed every file on new PyAV versions; give those files another go.
            self.c.execute("UPDATE files SET status='queued', progress=0, error=NULL WHERE status='error'")
        self.c.execute("PRAGMA user_version=3")
        self.c.commit()

    def bump(self):
        self.rev += 1

    def q(self, sql, args=()):
        with self.lock:
            return [dict(r) for r in self.c.execute(sql, args).fetchall()]

    def x(self, sql, args=()):
        with self.lock:
            cur = self.c.execute(sql, args); self.c.commit(); self.rev += 1; return cur

    def add_file(self, info: dict):
        with self.lock:
            cur = self.c.execute(
                "INSERT OR IGNORE INTO files(video_id,path,name,size,ext,duration,has_video,vcodec,width,height,added_at,proxy_status)"
                " VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
                (info["video_id"], info["path"], info["name"], info["size"], info["ext"], info["duration"], int(info["has_video"]),
                 info.get("vcodec"), info.get("width"), info.get("height"), time.time(), info["proxy_status"]))
            self.c.commit(); self.rev += 1
            return cur.lastrowid if cur.rowcount else None

    def update(self, fid, **kw):
        cols = ",".join(f"{k}=?" for k in kw)
        self.x(f"UPDATE files SET {cols} WHERE id=?", (*kw.values(), fid))

    def file(self, fid):
        r = self.q("SELECT * FROM files WHERE id=?", (fid,)); return r[0] if r else None

    def clear_transcript(self, fid):
        with self.lock:
            self.c.execute("DELETE FROM segments WHERE file_id=?", (fid,))
            self.c.execute("DELETE FROM words WHERE file_id=?", (fid,))
            self.c.commit()

    def add_segment(self, fid, idx, start, end, text, words):
        with self.lock:
            self.c.execute("INSERT OR REPLACE INTO segments VALUES(?,?,?,?,?)", (fid, idx, start, end, text))
            self.c.executemany("INSERT OR REPLACE INTO words VALUES(?,?,?,?,?,?,?)",
                               [(fid, idx, i, w[0], w[1], w[2], w[3]) for i, w in enumerate(words)])
            self.c.commit(); self.rev += 1

    def transcript(self, fid):
        segs = self.q("SELECT idx,start,end,text FROM segments WHERE file_id=? ORDER BY idx", (fid,))
        words = self.q("SELECT seg_idx,start,end,text,prob FROM words WHERE file_id=? ORDER BY seg_idx,idx", (fid,))
        by = {}
        for w in words: by.setdefault(w["seg_idx"], []).append([w["start"], w["end"], w["text"], round(w["prob"] or 0, 2)])
        for s in segs: s["words"] = by.get(s["idx"], [])
        return segs

    def remove(self, fid):
        with self.lock:
            for t in ("words", "segments", "takes"): self.c.execute(f"DELETE FROM {t} WHERE file_id=?", (fid,))
            self.c.execute("DELETE FROM files WHERE id=?", (fid,)); self.c.commit(); self.rev += 1
