"""FastAPI server: serves the web UI and processes recordings in a background worker."""
import json
import queue
import threading
import time
import traceback
import uuid
from datetime import datetime

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from . import analysis, coach, config, db, topics

DELIVERY_KEYS = ["pace", "pauses", "fluency", "modulation", "energy", "time"]
STATS_PATH = config.DATA_DIR / "speed_stats.json"

app = FastAPI(title="Lecturette Coach")
jobs: "queue.Queue[tuple]" = queue.Queue()
state = {"whisper": "loading", "whisper_error": None, "current": None, "review_error": None}
PROG = {}  # live progress per job key: session id or "review"

# ---------------------------------------------------------------- speed stats (for time estimates)
DEFAULT_STATS = {"rtf": 0.7, "tps": 6.5, "prompt_sec": 12.0, "prompt_tps": 100.0,
                 "tokens_full": 1000, "tokens_lite": 380, "tokens_review": 650, "tokens_facts": 560}
FACT_REQ = {}     # job key -> (topic, category) for queued fact cards
FACT_ERR = {}     # job key -> last error message


def load_stats():
    try:
        return {**DEFAULT_STATS, **json.loads(STATS_PATH.read_text())}
    except Exception:
        return dict(DEFAULT_STATS)


def save_stats(**updates):
    s = load_stats()
    for k, v in updates.items():
        if v and v > 0:
            s[k] = round(0.6 * s[k] + 0.4 * v, 3)  # moving average
    STATS_PATH.write_text(json.dumps(s))


class Tracker:
    """Turns raw progress events into overall percent + time remaining."""

    def __init__(self, key, steps, est):
        self.key, self.steps, self.est = key, steps, est  # est: seconds per step
        self.t0 = time.time()
        self.done = {s: 0.0 for s in steps}
        self.step = steps[0]
        self.step_t0 = self.t0
        self.override = None  # (remaining seconds, timestamp)
        PROG[key] = self

    def start(self, step):
        for s in self.steps[: self.steps.index(step)]:
            self.done[s] = 1.0
        self.step, self.step_t0, self.override = step, time.time(), None

    def update(self, frac, remaining=None):
        self.done[self.step] = max(0.0, min(1.0, frac))
        self.override = (remaining, time.time()) if remaining is not None else None

    def snapshot(self):
        """Computed on every request, so the bar and countdown keep moving between events."""
        now = time.time()
        i = self.steps.index(self.step)
        f = self.done[self.step]
        el = now - self.step_t0
        if self.override:
            cur_left = max(self.override[0] - (now - self.override[1]), 1)
        elif f > 0.08:
            cur_left = el / f * (1 - f)
        else:
            cur_left = max(self.est[self.step] - el, 3)
        left = cur_left + sum(self.est[s] for s in self.steps[i + 1:])
        elapsed = now - self.t0
        steps = {s: round(self.done[s] * 100) for s in self.steps}
        if f == 0 and self.est[self.step] > 0:  # warming up (e.g. AI reading the transcript)
            steps[self.step] = round(min(12, 100 * el / self.est[self.step]))
        return {"step": self.step, "steps": steps,
                "pct": round(100 * elapsed / max(elapsed + left, 1)), "eta": round(left)}


def prog(key):
    t = PROG.get(key)
    return t.snapshot() if t else None


# ---------------------------------------------------------------- scoring
def combine(delivery, coach_data, metrics, lite):
    scores = dict(delivery)
    if coach_data:
        for k in (coach.LITE_KEYS if lite else coach.CONTENT_KEYS):
            scores[k] = float(coach_data[k]["score"])
        if "confidence" in scores and delivery:
            # Blend what was said (AI) with how it sounded (fillers, pauses, energy, hedging)
            sounded = (delivery["fluency"] + delivery["energy"] + delivery["pauses"]) / 3
            sounded -= min(2.0, 0.4 * metrics.get("hedge_count", 0))
            scores["confidence"] = round((scores["confidence"] + max(0.0, sounded)) / 2, 1)
    overall = round(sum(scores.values()) / len(scores) * 10, 1) if scores else None
    return scores, overall


# ---------------------------------------------------------------- jobs
def process(sid):
    s = db.get(sid)
    if not s:
        return
    lite = s["mode"] == "rapid"
    st = load_stats()
    exp_tokens = st["tokens_lite"] if lite else st["tokens_full"]
    est_coach = st["prompt_sec"] + exp_tokens / st["tps"]
    est_trans = s["target_sec"] * st["rtf"]
    tr = Tracker(sid, ["transcribe", "voice", "coach"], {"transcribe": est_trans, "voice": 2, "coach": est_coach})
    try:
        metrics = s.get("metrics")
        delivery = s.get("scores") or {}
        notes = s.get("notes_auto") or {}
        if not metrics:
            db.update(sid, status="processing", stage="Transcribing your speech", error=None)
            info = {}

            def cb(event, value):
                if event == "duration":
                    info["dur"], info["t"] = value, time.time()
                    tr.est["transcribe"] = value * st["rtf"]
                    tr.start("transcribe")
                elif event == "transcribe":
                    tr.update(value)
                elif event == "voice":
                    info["trans_sec"] = time.time() - info["t"]
                    db.update(sid, stage="Analysing your voice")
                    tr.start("voice")

            metrics, delivery, notes = analysis.analyze(config.ROOT / s["audio_path"], s["target_sec"], cb)
            if info.get("dur", 0) > 20 and info.get("trans_sec"):
                save_stats(rtf=info["trans_sec"] / info["dur"])
            if metrics.get("empty"):
                db.update(sid, status="done", stage="", metrics=metrics, scores={}, overall=0,
                          error="Almost no speech was detected. Check that your microphone is working.")
                return
            _, overall = combine(delivery, None, metrics, lite)
            db.update(sid, metrics=metrics, scores=delivery, notes_auto=notes, overall=overall)
        db.update(sid, status="processing", stage="AI coach is reviewing your content", error=None)
        tr.start("coach")
        coach_data = None
        first = {}

        def on_token(n):
            now = time.time()
            first.setdefault("t", now)
            expected = max(exp_tokens, n * 1.05)
            rate = n / max(now - first["t"], 0.5) if n > 5 else st["tps"]
            tr.update(n / expected, remaining=(expected - n) / max(rate, 0.5))

        try:
            coach_data, cstats = coach.review(s["topic"], s["category"], metrics, lite=lite, on_token=on_token)
            save_stats(tps=cstats["tps"], prompt_sec=cstats["prompt_sec"], prompt_tps=cstats["prompt_tps"],
                       **{("tokens_lite" if lite else "tokens_full"): cstats["tokens"]})
        except Exception as e:  # keep the delivery report even if the AI fails
            traceback.print_exc()
            db.update(sid, status="done", stage="",
                      error=f"AI coach unavailable ({type(e).__name__}). Is Ollama running? "
                            f"Delivery scores are shown; use 'Retry AI review'.")
            return
        scores, overall = combine({k: delivery[k] for k in DELIVERY_KEYS if k in delivery}, coach_data, metrics, lite)
        db.update(sid, status="done", stage="", coach=coach_data, scores=scores, overall=overall, error=None)
    except Exception as e:
        traceback.print_exc()
        db.update(sid, status="error", stage="", error=f"{type(e).__name__}: {e}")
    finally:
        PROG.pop(sid, None)


def backfill(m):
    """Older sessions were saved before filler_words existed."""
    if m and "filler_words" not in m and "fillers" in m:
        fw = {}
        for f in m["fillers"]:
            fw[f["word"]] = fw.get(f["word"], 0) + 1
        m["filler_words"] = fw
    return m


def compact(s):
    m = backfill(s.get("metrics") or {})
    c = s.get("coach") or {}
    return {
        "id": s["id"], "created_at": s["created_at"], "mode": s["mode"], "category": s["category"],
        "topic": s["topic"], "overall": s["overall"], "scores": s.get("scores") or {},
        "wpm": m.get("wpm"), "fpm": m.get("fillers_per_min"), "pitch": m.get("pitch_sd_st"),
        "loud": m.get("loudness_var_db"), "speech_end": m.get("speech_end"), "target_sec": s["target_sec"],
        "filler_words": m.get("filler_words") or {}, "hedges": m.get("hedges") or {},
        "good_pauses": m.get("good_pauses"), "bad_pauses": (m.get("awkward_pauses") or 0) + (m.get("hesitations") or 0),
        "long_pauses": m.get("long_pauses"), "word_count": m.get("word_count"),
        "summary": c.get("summary", ""), "fixes": c.get("top_improvements", []),
        "grammar_fixes": c.get("grammar_fixes", []), "better_words": c.get("better_words", []),
        "strengths": c.get("strengths", []), "better_opening": c.get("better_opening", ""),
        "better_closing": c.get("better_closing", ""), "facts": c.get("facts_to_use", []),
        "outline": c.get("ideal_outline", []), "round_no": s.get("round_no"),
    }


def run_review():
    hist = [compact(s) for s in db.finished_full()][-8:]
    if len(hist) < 2:
        state["review_error"] = "Finish at least 2 sessions first."
        return
    for h in hist:
        h["date"] = h["created_at"][:10]
    st = load_stats()
    exp = st["tokens_review"]
    prompt_tokens = 350 + 190 * len(hist)
    tr = Tracker("review", ["coach"], {"coach": 2 + prompt_tokens / st["prompt_tps"] + exp / st["tps"]})
    first = {}

    def on_token(n):
        now = time.time()
        first.setdefault("t", now)
        expected = max(exp, n * 1.05)
        rate = n / max(now - first["t"], 0.5) if n > 5 else st["tps"]
        tr.update(n / expected, remaining=(expected - n) / max(rate, 0.5))

    try:
        state["review_error"] = None
        data, cstats = coach.progress_review(hist, on_token)
        save_stats(tokens_review=cstats["tokens"], tps=cstats["tps"], prompt_tps=cstats["prompt_tps"])
        db.save_review(data, len(hist))
    except Exception as e:
        traceback.print_exc()
        state["review_error"] = f"AI review failed ({type(e).__name__}). Is Ollama running?"
    finally:
        PROG.pop("review", "review")


def run_facts(key):
    topic, category = FACT_REQ.get(key, (key[6:], ""))
    st = load_stats()
    exp = st["tokens_facts"]
    tr = Tracker(key, ["coach"], {"coach": st["prompt_sec"] * 0.6 + exp / st["tps"]})
    first = {}

    def on_token(n):
        now = time.time()
        first.setdefault("t", now)
        expected = max(exp, n * 1.05)
        rate = n / max(now - first["t"], 0.5) if n > 5 else st["tps"]
        tr.update(n / expected, remaining=(expected - n) / max(rate, 0.5))

    try:
        FACT_ERR.pop(key, None)
        data, cstats = coach.fact_card(topic, category, on_token)
        save_stats(tokens_facts=cstats["tokens"], tps=cstats["tps"])
        db.save_fact(topic, category, data)
    except Exception as e:
        traceback.print_exc()
        FACT_ERR[key] = f"Could not write the fact card ({type(e).__name__}). Is Ollama running?"
    finally:
        PROG.pop(key, None)
        FACT_REQ.pop(key, None)


def worker():
    while True:
        kind, key = jobs.get()
        state["current"] = (kind, key)
        try:
            if kind == "review":
                run_review()
            elif kind == "facts":
                run_facts(key)
            else:
                process(key)
        finally:
            state["current"] = None
            jobs.task_done()


def queued_ahead(key):
    items = list(jobs.queue)
    for i, (_, k) in enumerate(items):
        if k == key:
            return i + (1 if state["current"] else 0)
    return 0


def warm_whisper():
    try:
        analysis.get_model()
        state["whisper"] = "ready"
    except Exception as e:
        state["whisper"] = "error"
        state["whisper_error"] = str(e)


@app.on_event("startup")
def startup():
    db.init()
    threading.Thread(target=warm_whisper, daemon=True).start()
    threading.Thread(target=worker, daemon=True).start()
    for sid in db.unfinished():
        jobs.put(("session", sid))


# ---------------------------------------------------------------- API
@app.get("/api/health")
def health():
    return {"whisper": state["whisper"], "whisper_error": state["whisper_error"],
            "ollama": coach.check_ollama(), "ollama_model": config.OLLAMA_MODEL, "queue": jobs.qsize()}


@app.get("/api/categories")
def categories():
    return {"categories": topics.categories(), "frequent_count": len(topics.FREQUENT)}


@app.get("/api/topic")
def topic(category: str = "", rapid: bool = False, exclude: str = ""):
    ex = db.recent_topics() + [t for t in exclude.split("||") if t]
    return topics.random_topic(category or None, ex, rapid=rapid)


@app.get("/api/estimate")
def estimate(target_sec: int = 180, mode: str = "lecturette"):
    st = load_stats()
    tok = st["tokens_lite"] if mode == "rapid" else st["tokens_full"]
    return {"seconds": round(target_sec * st["rtf"] + 2 + st["prompt_sec"] + tok / st["tps"])}


@app.post("/api/sessions")
async def create_session(audio: UploadFile = File(...), topic: str = Form(...), category: str = Form(""),
                         mode: str = Form("lecturette"), target_sec: int = Form(180), set_id: str = Form(""),
                         round_no: int = Form(0), prep_notes: str = Form("")):
    data = await audio.read()
    if len(data) < 1000:
        raise HTTPException(400, "Recording is empty")
    path = config.RECORDINGS_DIR / f"{uuid.uuid4().hex}.webm"
    path.write_bytes(data)
    try:
        stored = str(path.relative_to(config.ROOT))
    except ValueError:  # data folder outside the app folder
        stored = str(path)
    sid = db.create(mode=mode, set_id=set_id or None, round_no=round_no, category=category, topic=topic,
                    target_sec=target_sec, prep_notes=prep_notes, audio_path=stored)
    jobs.put(("session", sid))
    return {"id": sid}


@app.get("/api/sessions")
def list_sessions():
    return db.list_all()


@app.get("/api/sets/{set_id}")
def get_set(set_id: str):
    rows = db.by_set(set_id)
    for r in rows:
        r["progress"] = prog(r["id"])
    return rows


@app.get("/api/sessions/{sid}")
def get_session(sid: int):
    s = db.get(sid)
    if not s:
        raise HTTPException(404)
    backfill(s.get("metrics"))
    if s["status"] in ("queued", "processing"):
        s["progress"] = prog(sid)
        s["ahead"] = queued_ahead(sid) if not PROG.get(sid) else 0
    # previous average per skill (for "vs your average" comparisons)
    prev = [p for p in db.finished_full() if p["id"] < sid and p.get("scores")]
    prev = prev[-10:]
    avg = {}
    for p in prev:
        for k, v in p["scores"].items():
            avg.setdefault(k, []).append(v)
    s["prev_avg"] = {k: round(sum(v) / len(v), 2) for k, v in avg.items()}
    s["prev_overall"] = round(sum(p["overall"] for p in prev) / len(prev), 1) if prev else None
    s["prev_count"] = len(prev)
    return s


@app.post("/api/sessions/{sid}/retry")
def retry(sid: int):
    s = db.get(sid)
    if not s:
        raise HTTPException(404)
    db.update(sid, status="queued", stage="Waiting in queue", error=None)
    jobs.put(("session", sid))
    return {"ok": True}


@app.get("/api/sessions/{sid}/audio")
def audio(sid: int):
    s = db.get(sid)
    if not s:
        raise HTTPException(404)
    return FileResponse(config.ROOT / s["audio_path"], media_type="audio/webm")


@app.delete("/api/sessions/{sid}")
def delete(sid: int):
    s = db.get(sid)
    if s:
        p = config.ROOT / s["audio_path"]
        if p.exists():
            p.unlink()
        db.delete(sid)
    return {"ok": True}


@app.get("/api/progress")
def progress():
    return [compact(s) for s in db.finished_full()]


@app.get("/api/review")
def get_review():
    running = state["current"] == ("review", "review") or any(k == "review" for _, k in list(jobs.queue))
    return {"review": db.latest_review(), "running": running, "progress": prog("review"),
            "error": state["review_error"]}


@app.post("/api/review")
def start_review():
    if not any(k == "review" for _, k in list(jobs.queue)) and state["current"] != ("review", "review"):
        state["review_error"] = None
        jobs.put(("review", "review"))
    return {"ok": True}


# ---------------------------------------------------------------- topic library, fact cards, drills
@app.get("/api/topics/all")
def all_topics():
    return topics.all_topics()


def _fact_job(topic):
    return "facts:" + topic.strip().lower()


def _fact_running(key):
    return state["current"] == ("facts", key) or any(k == key for _, k in list(jobs.queue))


@app.get("/api/facts")
def list_facts():
    pending = [{"topic": t, "category": c} for k, (t, c) in list(FACT_REQ.items())]
    return {"cards": db.list_facts(), "pending": pending}


@app.get("/api/facts/card")
def get_fact(topic: str):
    key = _fact_job(topic)
    running = _fact_running(key)
    return {"card": db.get_fact(topic), "running": running, "progress": prog(key),
            "ahead": queued_ahead(key) if running and not PROG.get(key) else 0, "error": FACT_ERR.get(key)}


@app.post("/api/facts")
def make_fact(topic: str = Form(...), category: str = Form("")):
    topic = topic.strip()[:200]
    if not topic:
        raise HTTPException(400, "Topic is empty")
    key = _fact_job(topic)
    if not _fact_running(key):
        FACT_REQ[key] = (topic, category)
        FACT_ERR.pop(key, None)
        jobs.put(("facts", key))
    return {"ok": True}


@app.delete("/api/facts")
def remove_fact(topic: str):
    db.delete_fact(topic)
    return {"ok": True}


@app.post("/api/drill")
def drill(audio: UploadFile = File(...), target_sec: int = Form(60)):
    """Quick transcription for warm-up drills: fillers, pace and pauses. No AI review."""
    if state["whisper"] != "ready":
        raise HTTPException(503, "Speech-to-text is still loading. Try again in a moment.")
    data = audio.file.read()
    if len(data) < 1000:
        raise HTTPException(400, "Recording is empty")
    tmp = config.RECORDINGS_DIR / f"drill_{uuid.uuid4().hex}.webm"
    tmp.write_bytes(data)
    try:
        wav = analysis.load_audio(tmp)
        text, words = analysis.transcribe(wav)
    finally:
        tmp.unlink(missing_ok=True)
    if len(words) < 3:
        return {"empty": True, "transcript": text}
    m = analysis._words_metrics(words, target_sec, len(wav) / analysis.SR)
    keep = ("word_count", "wpm", "filler_count", "fillers_per_min", "fillers", "pauses", "good_pauses",
            "awkward_pauses", "hesitations", "long_pauses", "hedges", "hedge_count", "speech_end", "stutters")
    out = {k: m[k] for k in keep}
    out["words"] = [w["w"] for w in words]
    out["transcript"] = text
    return out


app.mount("/", StaticFiles(directory=config.STATIC_DIR, html=True), name="static")
