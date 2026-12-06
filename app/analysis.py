"""Speech-to-text and voice analysis: pace, pauses, fillers, pitch modulation, energy."""
import os
import re
import threading

import numpy as np
import parselmouth
from faster_whisper import WhisperModel, decode_audio

from . import config

SR = 16000
_model = None
_model_lock = threading.Lock()

# Priming Whisper with disfluent text makes it keep "um"/"uh" instead of silently dropping them.
FILLER_PROMPT = "Um, well, uh, I think that, like, you know... Hmm. So, basically, the point is, er, very important."

HARD_FILLERS = {"um", "umm", "ummm", "uh", "uhh", "uhm", "er", "erm", "ah", "ahh", "hmm", "hm", "mm", "mmm", "eh"}
SOFT_FILLERS = {"basically", "actually", "literally", "obviously", "totally", "okay", "ok"}
FILLER_PHRASES = [("you", "know"), ("i", "mean")]  # "kind of"/"sort of" are counted as hedges instead
HEDGES = ["i think", "i feel", "maybe", "perhaps", "i guess", "probably", "i believe", "kind of", "sort of",
          "might be", "not sure"]
STOPWORDS = set("""a an the and or but if so of to in on at by for with from as is are was were be been being am
it its this that these those i we you he she they them our your his her their my me us not no do does did have has
had will would can could should may might must there here which who whom what when where why how also very just
than then too into about over under up down out more most such only own same all any both each few other some""".split())


def get_model():
    global _model
    with _model_lock:
        if _model is None:
            threads = min(8, os.cpu_count() or 4)
            _model = WhisperModel(config.WHISPER_MODEL, device="cpu", compute_type="int8", cpu_threads=threads)
    return _model


def _norm(w):
    return re.sub(r"[^a-z']", "", w.lower())


def _clamp(x, lo=0.0, hi=10.0):
    return float(max(lo, min(hi, x)))


def transcribe(audio, on_progress=None):
    model = get_model()
    dur = max(1.0, len(audio) / SR)
    segments, _info = model.transcribe(
        audio,
        language="en",
        beam_size=1,
        word_timestamps=True,
        initial_prompt=FILLER_PROMPT,
        condition_on_previous_text=False,
        vad_filter=True,
        vad_parameters={"min_silence_duration_ms": 1200, "speech_pad_ms": 300},
    )
    words, texts = [], []
    for seg in segments:
        if on_progress:
            on_progress(min(1.0, seg.end / dur))
        texts.append(seg.text.strip())
        for w in seg.words or []:
            token = w.word.strip()
            if token:
                words.append({"w": token, "s": round(w.start, 2), "e": round(w.end, 2)})
    return " ".join(texts).strip(), words


def _voice(audio):
    """Pitch (semitone variation) and loudness dynamics using Praat."""
    snd = parselmouth.Sound(audio.astype(np.float64), sampling_frequency=SR)
    pitch = snd.to_pitch(time_step=0.01, pitch_floor=70, pitch_ceiling=450)
    f0 = pitch.selected_array["frequency"]
    ptimes = pitch.xs()
    voiced = f0 > 0
    out = {"pitch_sd_st": None, "pitch_range_st": None, "median_pitch_hz": None,
           "loudness_var_db": None, "energy_drop_db": None, "monotone_windows": 0, "windows": 0,
           "pitch_timeline": [], "energy_timeline": []}
    if voiced.sum() < 50:
        return out
    med = float(np.median(f0[voiced]))
    semis = np.clip(12 * np.log2(f0[voiced] / med), -12, 12)
    out["median_pitch_hz"] = round(med, 1)
    out["pitch_sd_st"] = round(float(np.std(semis)), 2)
    out["pitch_range_st"] = round(float(np.percentile(semis, 90) - np.percentile(semis, 10)), 2)

    inten = snd.to_intensity(minimum_pitch=70, time_step=0.01)
    ivals = inten.values[0]
    itimes = inten.xs()
    idx = np.clip(np.searchsorted(ptimes, itimes), 0, len(ptimes) - 1)
    ivoiced = voiced[idx]

    # Per-5s windows: loudness and pitch variation through the speech
    dur = len(audio) / SR
    win = 5.0
    w_loud, w_pitch_sd = [], []
    vt = ptimes[voiced]
    for start in np.arange(0, dur, win):
        m = ivoiced & (itimes >= start) & (itimes < start + win)
        pm = (vt >= start) & (vt < start + win)
        if m.sum() > 40 and pm.sum() > 40:
            loud = float(np.mean(ivals[m]))
            psd = float(np.std(semis[pm]))
            w_loud.append(loud)
            w_pitch_sd.append(psd)
            out["energy_timeline"].append([round(float(start), 1), round(loud, 1)])
            out["pitch_timeline"].append([round(float(start), 1), round(psd, 2)])
    out["windows"] = len(w_loud)
    out["monotone_windows"] = int(sum(1 for p in w_pitch_sd if p < 1.5))
    if len(w_loud) >= 3:
        # Phrase-level loudness variation: 2s windows
        loud2 = []
        for start in np.arange(0, dur, 2.0):
            m = ivoiced & (itimes >= start) & (itimes < start + 2.0)
            if m.sum() > 20:
                loud2.append(float(np.mean(ivals[m])))
        out["loudness_var_db"] = round(float(np.std(loud2)), 2) if len(loud2) > 2 else None
        third = max(1, len(w_loud) // 3)
        out["energy_drop_db"] = round(float(np.mean(w_loud[:third]) - np.mean(w_loud[-third:])), 2)
    return out


def _words_metrics(words, target_sec, total_sec):
    n = len(words)
    start, end = words[0]["s"], words[-1]["e"]
    speaking = max(1.0, end - start)
    clean = [_norm(w["w"]) for w in words]

    # Fillers
    fillers = []
    for i, c in enumerate(clean):
        raw = words[i]["w"]
        if c in HARD_FILLERS:
            fillers.append({"i": i, "word": c, "kind": "hard"})
        elif c in SOFT_FILLERS:
            fillers.append({"i": i, "word": c, "kind": "soft"})
        elif c == "like":
            prev_comma = i > 0 and words[i - 1]["w"].endswith(",")
            if prev_comma and raw.endswith(","):
                fillers.append({"i": i, "word": "like", "kind": "soft"})
    for i in range(n - 1):
        for a, b in FILLER_PHRASES:
            if clean[i] == a and clean[i + 1] == b:
                fillers.append({"i": i, "word": f"{a} {b}", "kind": "soft", "span": 2})

    stutters = sum(1 for i in range(n - 1) if clean[i] and clean[i] == clean[i + 1] and clean[i] not in HARD_FILLERS)

    # Pauses
    pauses = []
    for i in range(n - 1):
        gap = words[i + 1]["s"] - words[i]["e"]
        if gap >= 0.6:
            prev = words[i]["w"]
            if prev[-1:] in ".?!":
                where = "sentence"
            elif prev[-1:] in ",;:":
                where = "clause"
            else:
                where = "mid"
            if gap >= 3.0:
                kind = "long"
            elif where == "mid" and gap >= 1.0:
                kind = "awkward"
            elif where == "mid":
                kind = "hesitation"
            else:
                kind = "good"
            pauses.append({"after": i, "dur": round(gap, 2), "where": where, "kind": kind})

    filler_idx = {f["i"] for f in fillers} | {f["i"] + 1 for f in fillers if f.get("span") == 2}
    content_words = [w for i, w in enumerate(clean) if w and i not in filler_idx]
    lexical = [w for w in content_words if w not in STOPWORDS and len(w) > 2]
    diversity = len(set(lexical)) / len(lexical) if lexical else 0
    word_count = len(content_words)
    wpm = word_count / (speaking / 60)

    # pace through the speech, per 30 s
    pace_tl = []
    for s in np.arange(0, end, 30):
        cnt = sum(1 for i, w in enumerate(words) if s <= w["s"] < s + 30 and i not in filler_idx)
        span = min(30.0, end - s)
        if span >= 10:
            pace_tl.append([int(s), round(cnt / (span / 60))])

    text_lower = " " + " ".join(clean) + " "
    hedges = {h: text_lower.count(" " + h + " ") for h in HEDGES}
    hedges = {k: v for k, v in hedges.items() if v}

    full_text = " ".join(w["w"] for w in words)
    sentences = [s for s in re.split(r"(?<=[.?!])\s+", full_text) if len(s.split()) >= 2]
    sent_lens = [len(s.split()) for s in sentences]

    mins = speaking / 60
    return {
        "word_count": word_count,
        "speech_start": round(start, 1),
        "speech_end": round(end, 1),
        "speaking_sec": round(speaking, 1),
        "total_sec": round(total_sec, 1),
        "target_sec": target_sec,
        "wpm": round(wpm),
        "pace_timeline": pace_tl,
        "fillers": fillers,
        "filler_count": len(fillers),
        "hard_filler_count": sum(1 for f in fillers if f["kind"] == "hard"),
        "fillers_per_min": round(len(fillers) / mins, 2),
        "stutters": stutters,
        "pauses": pauses,
        "good_pauses": sum(1 for p in pauses if p["kind"] == "good"),
        "awkward_pauses": sum(1 for p in pauses if p["kind"] == "awkward"),
        "hesitations": sum(1 for p in pauses if p["kind"] == "hesitation"),
        "long_pauses": sum(1 for p in pauses if p["kind"] == "long"),
        "good_pauses_per_min": round(sum(1 for p in pauses if p["kind"] == "good") / mins, 2),
        "lexical_diversity": round(diversity, 2),
        "hedges": hedges,
        "hedge_count": sum(hedges.values()),
        "sentence_count": len(sentences),
        "avg_sentence_words": round(float(np.mean(sent_lens)), 1) if sent_lens else 0,
        "long_sentences": sum(1 for l in sent_lens if l > 30),
    }


def delivery_scores(m):
    """Heuristic 0-10 scores for the measurable parts of delivery."""
    s = {}
    notes = {}
    # Pace: 130-160 wpm is ideal for a lecturette
    wpm = m["wpm"]
    dist = 0 if 130 <= wpm <= 160 else (130 - wpm if wpm < 130 else wpm - 160)
    s["pace"] = _clamp(10 - dist * 0.15)
    if wpm < 115:
        notes["pace"] = f"{wpm} words/min is slow. Aim for 130-160 so you cover more points with energy."
    elif wpm > 170:
        notes["pace"] = f"{wpm} words/min is fast. Slow down and let key points land."
    else:
        notes["pace"] = f"{wpm} words/min is a comfortable, clear pace."

    # Fluency: fillers and stutters
    fpm = m["fillers_per_min"]
    s["fluency"] = _clamp(10 - 0.8 * fpm - 0.3 * m["stutters"])
    notes["fluency"] = (f"{m['filler_count']} filler words ({fpm}/min) and {m['stutters']} repeated words. "
                        + ("Excellent control." if fpm < 1.5 else "Replace fillers with a silent pause."))

    # Pauses
    mins = max(m["speaking_sec"] / 60, 0.5)
    awk_pm = (m["awkward_pauses"] + 0.5 * m["hesitations"]) / mins
    sc = 10 - 1.5 * awk_pm - 1.2 * m["long_pauses"]
    if m["good_pauses_per_min"] < 3:
        sc -= (3 - m["good_pauses_per_min"]) * 0.8
    s["pauses"] = _clamp(sc)
    notes["pauses"] = (f"{m['good_pauses']} well-placed pauses, {m['awkward_pauses']} mid-sentence pauses, "
                       f"{m['hesitations']} short hesitations, {m['long_pauses']} long blanks (3s+).")
    if m["good_pauses_per_min"] < 3:
        notes["pauses"] += " Use more deliberate pauses after key points."

    # Voice modulation (pitch variation in semitones)
    psd = m.get("pitch_sd_st")
    if psd is None:
        s["modulation"] = 5.0
        notes["modulation"] = "Not enough voiced audio to measure pitch."
    else:
        s["modulation"] = _clamp(float(np.interp(psd, [0, 1, 2, 3, 4, 6, 9], [1, 2.5, 5.5, 8.5, 10, 10, 7])))
        if psd < 2.2:
            notes["modulation"] = f"Pitch variation {psd} semitones: quite flat. Raise and lower your tone to stress key words."
        elif psd > 7:
            notes["modulation"] = f"Pitch variation {psd} semitones: very wide, may sound erratic."
        else:
            notes["modulation"] = f"Pitch variation {psd} semitones: good, expressive modulation."
        mw, w = m.get("monotone_windows", 0), m.get("windows", 0)
        if w and mw / w > 0.25:
            notes["modulation"] += f" {mw} of {w} five-second stretches were monotone."

    # Energy (loudness dynamics + sustaining energy to the end)
    lv = m.get("loudness_var_db")
    drop = m.get("energy_drop_db") or 0
    if lv is None:
        s["energy"] = 5.0
        notes["energy"] = "Not enough audio to measure energy."
    else:
        base = float(np.interp(lv, [0, 1, 2, 3, 5, 8, 12], [2, 4, 6.5, 9, 10, 9, 7]))
        if drop > 2:
            base -= (drop - 2) * 1.0
        s["energy"] = _clamp(base)
        notes["energy"] = f"Loudness variation {lv} dB."
        if drop > 2:
            notes["energy"] += f" Your voice got {drop} dB softer toward the end: finish as strongly as you start."
        elif drop < -2:
            notes["energy"] += " Energy built up through the speech. Good."
        else:
            notes["energy"] += " Energy was sustained to the end."

    # Time management
    tgt = m["target_sec"]
    used = m["speech_end"]
    ratio = used / tgt if tgt else 1
    sc = 10 if ratio >= 0.88 else 10 * (ratio / 0.88) ** 1.5
    if m["speech_start"] > 5:
        sc -= 1
    s["time"] = _clamp(sc)
    notes["time"] = f"Spoke for {int(used // 60)}:{int(used % 60):02d} of {int(tgt // 60)}:{int(tgt % 60):02d}."
    if ratio < 0.88:
        notes["time"] += " Prepare 3-4 points so you can fill the full time."
    if m["speech_start"] > 5:
        notes["time"] += f" You took {m['speech_start']}s to begin: start immediately with a strong opening line."

    return {k: round(v, 1) for k, v in s.items()}, notes


def load_audio(path):
    """Decode any audio file (webm/ogg/wav) to 16 kHz mono float32 using PyAV."""
    import av
    chunks = []
    with av.open(str(path), mode="r") as container:
        stream = container.streams.audio[0]
        resampler = av.AudioResampler(format="s16", layout="mono", rate=SR)
        for frame in container.decode(stream):
            frame.pts = None
            for out in resampler.resample(frame):
                chunks.append(out.to_ndarray().reshape(-1))
        for out in resampler.resample(None):
            chunks.append(out.to_ndarray().reshape(-1))
    if not chunks:
        return np.zeros(0, dtype=np.float32)
    return np.concatenate(chunks).astype(np.float32) / 32768.0


def analyze(audio_path, target_sec, cb=None):
    """cb(event, value): ("duration", sec), ("transcribe", fraction), ("voice", None)."""
    cb = cb or (lambda *_: None)
    try:
        audio = load_audio(audio_path)
    except Exception:
        audio = decode_audio(str(audio_path), sampling_rate=SR)
    total_sec = len(audio) / SR
    cb("duration", total_sec)
    text, words = transcribe(audio, on_progress=lambda f: cb("transcribe", f))
    cb("voice", None)
    if len(words) < 5:
        return {"transcript": text, "words": words, "empty": True, "total_sec": round(total_sec, 1),
                "target_sec": target_sec}, {}, {}
    m = _words_metrics(words, target_sec, total_sec)
    m.update(_voice(audio))
    fw = {}
    for f in m["fillers"]:
        fw[f["word"]] = fw.get(f["word"], 0) + 1
    m["filler_words"] = fw
    m["transcript"] = text
    m["words"] = words
    scores, notes = delivery_scores(m)
    return m, scores, notes
