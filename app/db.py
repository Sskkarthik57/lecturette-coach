"""SQLite storage for practice sessions."""
import json
import sqlite3
from datetime import datetime

from . import config

JSON_FIELDS = ("metrics", "coach", "scores", "notes_auto")


def _conn():
    c = sqlite3.connect(config.DB_PATH, timeout=10)
    c.row_factory = sqlite3.Row
    return c


def init():
    with _conn() as c:
        c.execute("""CREATE TABLE IF NOT EXISTS sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            created_at TEXT, mode TEXT, set_id TEXT, round_no INTEGER,
            category TEXT, topic TEXT, target_sec INTEGER, prep_notes TEXT,
            audio_path TEXT, status TEXT, stage TEXT, error TEXT,
            metrics TEXT, coach TEXT, scores TEXT, notes_auto TEXT, overall REAL)""")
        c.execute("""CREATE TABLE IF NOT EXISTS reviews (
            id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT, session_count INTEGER, content TEXT)""")
        c.execute("""CREATE TABLE IF NOT EXISTS facts (
            key TEXT PRIMARY KEY, topic TEXT, category TEXT, created_at TEXT, content TEXT)""")


# ---- fact cards (one per topic, written by the AI on request) ----
def _fkey(topic):
    return topic.strip().lower()


def save_fact(topic, category, content):
    with _conn() as c:
        c.execute("INSERT OR REPLACE INTO facts (key, topic, category, created_at, content) VALUES (?,?,?,?,?)",
                  (_fkey(topic), topic, category, datetime.now().isoformat(timespec="seconds"), json.dumps(content)))


def get_fact(topic):
    with _conn() as c:
        r = c.execute("SELECT * FROM facts WHERE key=?", (_fkey(topic),)).fetchone()
    if not r:
        return None
    d = dict(r)
    d["content"] = json.loads(d["content"])
    return d


def list_facts():
    with _conn() as c:
        rows = c.execute("SELECT topic, category, created_at FROM facts ORDER BY created_at DESC").fetchall()
    return [dict(r) for r in rows]


def delete_fact(topic):
    with _conn() as c:
        c.execute("DELETE FROM facts WHERE key=?", (_fkey(topic),))


def finished_full():
    with _conn() as c:
        rows = c.execute("SELECT * FROM sessions WHERE status='done' AND overall > 0 ORDER BY id").fetchall()
    return [_row(r) for r in rows]


def save_review(content, session_count):
    with _conn() as c:
        c.execute("INSERT INTO reviews (created_at, session_count, content) VALUES (?,?,?)",
                  (datetime.now().isoformat(timespec="seconds"), session_count, json.dumps(content)))


def latest_review():
    with _conn() as c:
        r = c.execute("SELECT * FROM reviews ORDER BY id DESC LIMIT 1").fetchone()
    if not r:
        return None
    d = dict(r)
    d["content"] = json.loads(d["content"])
    return d


def create(**fields):
    fields.setdefault("created_at", datetime.now().isoformat(timespec="seconds"))
    fields.setdefault("status", "queued")
    fields.setdefault("stage", "Waiting in queue")
    cols = ",".join(fields)
    qs = ",".join("?" for _ in fields)
    with _conn() as c:
        cur = c.execute(f"INSERT INTO sessions ({cols}) VALUES ({qs})", list(fields.values()))
        return cur.lastrowid


def update(sid, **fields):
    vals = [json.dumps(v, default=float) if k in JSON_FIELDS and v is not None else v for k, v in fields.items()]
    vals = [float(v) if hasattr(v, "dtype") else v for v in vals]
    sets = ",".join(f"{k}=?" for k in fields)
    with _conn() as c:
        c.execute(f"UPDATE sessions SET {sets} WHERE id=?", vals + [sid])


def _row(r, full=True):
    d = dict(r)
    for k in JSON_FIELDS:
        if d.get(k):
            d[k] = json.loads(d[k])
    if not full and isinstance(d.get("metrics"), dict):
        d.pop("metrics")
        d.pop("coach", None)
    return d


def get(sid):
    with _conn() as c:
        r = c.execute("SELECT * FROM sessions WHERE id=?", (sid,)).fetchone()
    return _row(r) if r else None


def list_all():
    with _conn() as c:
        rows = c.execute("SELECT id, created_at, mode, set_id, round_no, category, topic, target_sec, status, stage, "
                         "scores, overall FROM sessions ORDER BY id DESC").fetchall()
    return [_row(r, full=False) for r in rows]


def by_set(set_id):
    with _conn() as c:
        rows = c.execute("SELECT id, created_at, mode, set_id, round_no, category, topic, target_sec, status, stage, "
                         "scores, overall FROM sessions WHERE set_id=? ORDER BY round_no", (set_id,)).fetchall()
    return [_row(r, full=False) for r in rows]


def recent_topics(n=60):
    with _conn() as c:
        rows = c.execute("SELECT topic FROM sessions ORDER BY id DESC LIMIT ?", (n,)).fetchall()
    return [r["topic"] for r in rows]


def unfinished():
    with _conn() as c:
        rows = c.execute("SELECT id FROM sessions WHERE status IN ('queued','processing') ORDER BY id").fetchall()
    return [r["id"] for r in rows]


def delete(sid):
    with _conn() as c:
        c.execute("DELETE FROM sessions WHERE id=?", (sid,))
