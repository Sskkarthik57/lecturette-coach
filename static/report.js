/* Report view */
let reportData = null;

async function openReport(id) {
  go("report");
  history.replaceState(null, "", `#report/${id}`);
  clearTimeout(pollT);
  let sig = "";
  const load = async () => {
    let s;
    try { s = await api(`/api/sessions/${id}`); } catch { $("#report").innerHTML = `<div class="empty">Session not found.</div>`; return; }
    const newSig = [s.status, !!s.metrics, !!s.coach, s.error].join("|");
    if (newSig !== sig) {
      sig = newSig;
      reportData = s;
      renderReport(s);
    } else {
      const box = document.querySelector("#report [data-proc]");
      if (box) box.outerHTML = procHTML(s);
    }
    if (s.status === "queued" || s.status === "processing") pollT = setTimeout(load, 1500);
  };
  load();
}
rerenderers.report = () => reportData && renderReport(reportData, true);

async function retry(id) {
  await fetch(`/api/sessions/${id}/retry`, { method: "POST" });
  openReport(id);
}

/* card heading with a coloured icon tile */
function cardHead(title, ic, grad, note = "") {
  return `<div class="card-head"><div class="card-title"><div class="chip-ic" style="background:${grad}">${icon(ic, 17)}</div><h2>${title}</h2></div>${note ? `<span class="note">${note}</span>` : ""}</div>`;
}
const PATH = {
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
  check: '<path d="M22 11.1V12a10 10 0 1 1-5.9-9.1"/><path d="m22 4-10 10-3-3"/>',
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  text: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
  quote: '<path d="M3 21c3 0 7-1 7-8V5H3v7h4c0 3-1 5-4 5zM14 21c3 0 7-1 7-8V5h-7v7h4c0 3-1 5-4 5z"/>',
  wave: '<path d="M2 10v4M6 6v12M10 3v18M14 8v8M18 5v14M22 10v4"/>',
  note: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h6"/>',
};

function skillCard(key, s, group) {
  const v = s.scores ? s.scores[key] : undefined;
  const avg = s.prev_avg ? s.prev_avg[key] : undefined;
  const grad = group === "del" ? "url(#gDel)" : "url(#gCon)", tile = group === "del" ? "var(--g-del)" : "var(--g-con)";
  let cmt = "";
  if (DELIVERY.includes(key)) cmt = (s.notes_auto || {})[key] || "";
  else if (s.coach && s.coach[key]) cmt = s.coach[key].comment;
  const name = `<div class="nm"><span class="si" style="background:${tile}">${icon(IC[key], 14)}</span>${LABELS[key]}</div>`;
  if (v == null) {
    return `<div class="skill-card pending"><div class="ring">${Charts.ring(0, 10, { grad })}<div class="val"><b>–</b><small>/ 10</small></div></div>
      <div>${name}<div class="cmt">Waiting for the AI coach…</div></div></div>`;
  }
  return `<div class="skill-card"><div class="ring">${Charts.ring(v, 10, { grad, avg, label: LABELS[key] })}
      <div class="val"><b data-count="${v}" data-dec="1">${v.toFixed(1)}</b><small>/ 10</small></div></div>
    <div style="min-width:0">${name}
      <div class="row2"><span class="lvl ${lvlClass(v)}">${level(v)}</span>${avg != null ? `<span class="delta">${deltaHTML(v - avg)} <span class="note">vs avg</span></span>` : ""}</div>
      <div class="cmt" title="Click to expand" onclick="this.classList.toggle('open')">${esc(cmt)}</div></div></div>`;
}

function groupAvg(scores, keys) {
  const v = keys.map((k) => scores[k]).filter((x) => x != null);
  return v.length ? mean(v) : null;
}

function renderReport(s, quiet = false) {
  const m = s.metrics || {}, c = s.coach || {}, sc = s.scores || {};
  const lite = s.mode === "rapid";
  const busy = s.status === "queued" || s.status === "processing";
  const contentKeys = lite ? LITE : CONTENT;
  const hasAvg = s.prev_count > 0;
  const dAvg = groupAvg(sc, DELIVERY), cAvg = groupAvg(sc, contentKeys);
  const pdAvg = hasAvg ? groupAvg(s.prev_avg, DELIVERY) : null, pcAvg = hasAvg ? groupAvg(s.prev_avg, contentKeys) : null;

  let h = `<div style="margin-bottom:14px;display:flex;gap:10px;flex-wrap:wrap">
    <button class="btn ghost small" onclick="go('home')">← New practice</button>
    ${s.set_id ? `<button class="btn ghost small" onclick="openRapid('${esc(s.set_id)}')">Rapid fire results</button>` : ""}
    <button class="btn ghost small" onclick="go('progress')">Progress</button>
    <button class="btn small" style="margin-left:auto" id="reBtn">${icon('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>', 15, 2.4)} Re-attempt this topic</button></div>`;

  // ---- hero: gauge · title & summary · XP
  const ov = s.overall != null ? Math.round(s.overall) : null;
  h += `<div class="card anim" style="--accent-g:var(--g-hero)"><div class="report-hero">
    <div class="gauge">${Charts.gauge(ov || 0)}
      <div class="center"><div class="num ${ov != null ? "grad-text" : ""}" ${ov != null ? `data-count="${ov}"` : ""}>${ov ?? "–"}</div>
        <div class="of">out of 100${busy && ov != null ? " · so far" : ""}</div>
        ${ov != null ? `<span class="level-chip" style="background:${scoreGrad(ov)}">${level100(ov)}</span>` : ""}
        ${ov != null && s.prev_overall != null && !busy ? `<div style="margin-top:6px;font-size:12.5px">${deltaHTML(ov - s.prev_overall, "", 0, 0.5)} <span class="note">vs avg ${Math.round(s.prev_overall)}</span></div>` : ""}
      </div></div>
    <div style="min-width:0">
      <div class="meta"><span class="cat-tag" style="--cc:${catColor(s.category)}">${esc(s.category)}</span> &nbsp;${lite ? `Rapid fire · round ${s.round_no}` : "Lecturette"} · ${fmtDateTime(s.created_at)}</div>
      <div class="report-title">${esc(s.topic)}<span id="pbFlag"></span></div>
      ${c.summary ? `<div style="font-size:14.5px">${esc(c.summary)}</div>` : ""}
      ${m.word_count ? `<div class="minis">
        <div class="mini del"><div class="v">${dAvg != null ? dAvg.toFixed(1) : "–"}</div><div class="l">Delivery avg ${pdAvg != null && dAvg != null ? deltaHTML(dAvg - pdAvg) : ""}</div></div>
        <div class="mini con"><div class="v">${cAvg != null ? cAvg.toFixed(1) : "–"}</div><div class="l">Content avg ${pcAvg != null && cAvg != null ? deltaHTML(cAvg - pcAvg) : ""}</div></div>
        <div class="mini"><div class="v">${fmtTime(m.speech_end)}</div><div class="l">of ${fmtTime(m.target_sec)} used</div></div>
        <div class="mini"><div class="v">${m.wpm}</div><div class="l">words / min</div></div>
        <div class="mini"><div class="v">${m.filler_count}</div><div class="l">filler words</div></div>
      </div>` : ""}
      ${busy ? procHTML(s) : ""}
      ${s.error ? `<div class="proc err">${esc(s.error)} ${s.metrics && !s.metrics.empty ? `<button class="btn small ghost" style="margin-left:8px" onclick="retry(${s.id})">Retry AI review</button>` : ""}</div>` : ""}
    </div>
    <div class="xp-card" id="xpCard"><div class="small">XP is added when the report is complete</div></div>
  </div></div><div id="cmpBox"></div>`;

  if (m.word_count) {
    // ---- skill rings
    const legend = `<div class="legend"><span><span class="sw" style="background:var(--g-del)"></span>Delivery</span><span><span class="sw" style="background:var(--g-con)"></span>Content</span>
      ${hasAvg ? `<span><span class="tick"></span>Your average (last ${s.prev_count})</span>` : `<span class="note">Your average appears after more sessions</span>`}</div>`;
    h += `<div class="section-h"><div class="chip-ic" style="background:var(--g-del)">${icon(PATH.wave, 17)}</div><h2>Delivery</h2><span class="note">measured from your voice</span><span style="margin-left:auto">${legend}</span></div>
      <div class="ring-grid">${DELIVERY.map((k) => skillCard(k, s, "del")).join("")}</div>
      <div class="section-h"><div class="chip-ic" style="background:var(--g-con)">${icon(IC.clarity, 17)}</div><h2>Content</h2><span class="note">judged by the AI coach</span></div>
      <div class="ring-grid" style="margin-bottom:18px">${contentKeys.map((k) => skillCard(k, s, "con")).join("")}</div>`;

    // ---- timeline
    h += `<div class="card accent" style="--accent-g:var(--g-cyan)">${cardHead("Your speech, second by second", IC.time, "var(--g-cyan)", "Hover to see what you said · click to play from there")}
      <div class="chart" id="tlChart"></div>
      <div class="legend" style="margin-top:8px">
        <span><span class="sw" style="background:var(--wash-1);border:1px solid var(--series-1)"></span>Target zone</span>
        <span><span class="dt" style="background:var(--series-2)"></span>Filler word</span>
        <span><span class="sw" style="background:var(--good)"></span>Good pause</span>
        <span><span class="sw" style="background:var(--serious)"></span>Hesitation</span>
        <span><span class="sw" style="background:var(--critical)"></span>Blank (3 s+)</span></div></div>`;

    // ---- three insight cards
    h += `<div class="grid3" style="margin-bottom:18px">
      <div class="card insight accent" style="--accent-g:var(--g-indigo)"><div class="chip-ic" style="background:var(--g-indigo)">${icon(IC.pace, 17)}</div>
        <p class="eyebrow">Pace</p><div class="big-stat">${m.wpm} <span class="note">words / min</span></div><div class="chart" id="paceGauge" style="margin-top:12px"></div>
        <div class="note">${m.wpm < 130 ? "Below the target zone. Speak with more urgency." : m.wpm > 160 ? "Above the target zone. Slow down on key points." : "Inside the target zone of 130–160."}</div></div>
      <div class="card insight accent" style="--accent-g:var(--g-emerald)"><div class="chip-ic" style="background:var(--g-emerald)">${icon(IC.pauses, 17)}</div>
        <p class="eyebrow">Pauses</p>${pauseMix(m)}</div>
      <div class="card insight accent" style="--accent-g:var(--g-rose)"><div class="chip-ic" style="background:var(--g-rose)">${icon(IC.mute, 17)}</div>
        <p class="eyebrow">Filler words</p><div class="big-stat">${m.filler_count} <span class="note">${m.fillers_per_min != null ? `· ${m.fillers_per_min} per min` : ""}</span></div>
        <div class="chart" id="fillerChart" style="margin-top:8px"></div>
        ${m.hedge_count ? `<div class="note" style="margin-top:8px">Hedging: ${Object.entries(m.hedges).map(([k, v]) => `“${esc(k)}” ×${v}`).join(", ")}</div>` : ""}</div>
    </div>`;
  }

  if (s.coach) {
    h += `<div class="grid2" style="margin-bottom:18px">
      <div class="card accent" style="--accent-g:var(--g-amber)">${cardHead("Fix these next time", PATH.wrench, "var(--g-amber)")}
        <ol class="fixes">${(c.top_improvements || []).map((x) => `<li><span>${esc(x)}</span></li>`).join("")}</ol></div>
      <div class="card accent" style="--accent-g:var(--g-emerald)">${cardHead("What you did well", PATH.check, "var(--g-emerald)")}
        <ul class="ticks">${(c.strengths || []).map((x) => `<li><span>${esc(x)}</span></li>`).join("")}</ul></div></div>`;
  }

  if (m.words && m.words.length) {
    h += `<div class="card accent" style="--accent-g:var(--g-violet)">${cardHead("Transcript", PATH.text, "var(--g-violet)", "Click any word to hear it")}
      <div class="legend" style="margin-bottom:8px"><span><span class="transcript"><span class="f">word</span></span>&nbsp; filler word</span>
      <span><span class="transcript"><span class="p good">pause</span></span> good pause</span>
      <span><span class="transcript"><span class="p hesitation">hesitation</span></span> mid-sentence pause</span>
      <span><span class="transcript"><span class="p long">blank</span></span> 3 s+ blank</span></div>
      <div class="transcript" id="transcript">${transcriptHTML(m)}</div>
      <div class="audio-bar"><audio id="player" controls preload="auto" src="/api/sessions/${s.id}/audio"></audio></div></div>`;
  } else if (!busy) {
    h += `<div class="card"><audio id="player" controls preload="none" src="/api/sessions/${s.id}/audio"></audio></div>`;
  }

  if (s.coach && !lite) {
    if ((c.grammar_fixes || []).length || (c.better_words || []).length) {
      h += `<div class="grid2" style="margin-bottom:18px">`;
      h += `<div class="card accent" style="--accent-g:var(--g-rose)">${cardHead("Grammar corrections", PATH.pen, "var(--g-rose)")}
        ${(c.grammar_fixes || []).length ? c.grammar_fixes.map((g) => `<div class="diff"><div class="was">${esc(g.original)}</div><div class="now">${esc(g.corrected)}</div></div>`).join("") : `<div class="empty">No grammar mistakes found. Well done!</div>`}</div>`;
      h += `<div class="card accent" style="--accent-g:var(--g-violet)">${cardHead("Stronger wording", IC.vocabulary, "var(--g-violet)")}
        ${(c.better_words || []).length ? `<div class="wchips">${c.better_words.map((g) => `<span class="wchip"><s>${esc(g.used)}</s> → <b>${esc(g.better)}</b></span>`).join("")}</div>` : `<div class="empty">Your wording was already strong.</div>`}</div>`;
      h += `</div>`;
    }
    h += `<div class="grid2" style="margin-bottom:18px">
      <div class="card accent" style="--accent-g:var(--g-cyan)">${cardHead("Facts you could use", IC.facts, "var(--g-cyan)")}
        <ul class="clean">${(c.facts_to_use || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
        <p class="note">Written by a small local AI model. Check names and numbers before using them in your test.</p></div>
      <div class="card accent" style="--accent-g:var(--g-indigo)">${cardHead("Ideal structure for this topic", IC.structure, "var(--g-indigo)")}
        <ol class="fixes" style="--fix-g:var(--g-indigo)">${(c.ideal_outline || []).map((x) => `<li><span>${esc(x)}</span></li>`).join("")}</ol></div></div>`;
    h += `<div class="card accent">${cardHead("Model lines to borrow", PATH.quote, "var(--g-hero)")}
      <p class="eyebrow">Strong opening</p><div class="quote" style="--q-g:var(--g-cyan)">${esc(c.better_opening)}</div>
      <p class="eyebrow">Strong closing</p><div class="quote" style="--q-g:var(--g-rose)">${esc(c.better_closing)}</div></div>`;
  } else if (s.coach && c.better_opening) {
    h += `<div class="card accent">${cardHead("Strong opening", PATH.quote, "var(--g-hero)")}<div class="quote">${esc(c.better_opening)}</div></div>`;
  }

  if (s.prep_notes) h += `<div class="card">${cardHead("Your prep notes", PATH.note, "var(--g-amber)")}<div style="white-space:pre-wrap">${esc(s.prep_notes)}</div></div>`;
  h += `<button class="btn danger small" onclick="deleteSession(${s.id}, true)">Delete this session</button>`;
  $("#report").innerHTML = h;
  const root = $("#report");
  Charts.animateRings(root);
  if (!quiet) Charts.countUp(root);
  if (m.word_count) drawReportCharts(s);
  $("#reBtn").onclick = () => practiseTopic(s.topic, s.category);
  fillXP(s);
  fillCompare(s);
}

/* pace is best near the middle of the 130–160 target zone, so "better" means closer to 145 */
function paceStat(a, b) {
  if (a == null || b == null) return "";
  const da = Math.abs(a - 145), db = Math.abs(b - 145);
  const [cls, txt] = db < da - 2 ? ["up", "closer to target"] : db > da + 2 ? ["down", "further from target"] : ["flat", "about the same"];
  return `<div class="cmp-stat"><div class="l">Pace</div><div class="v">${a} → <b>${b}</b> wpm</div><div class="${cls}">${txt}</div></div>`;
}

/* Re-attempt & compare: this speech vs your previous attempt on the same topic */
async function fillCompare(s) {
  if (s.status !== "done" || !(s.overall > 0)) return;
  let data;
  try { data = await api("/api/progress"); } catch { return; }
  const same = data.filter((x) => x.topic.trim().toLowerCase() === s.topic.trim().toLowerCase());
  const me = same.find((x) => x.id === s.id);
  const prev = same.filter((x) => x.id < s.id).pop();
  const box = $("#cmpBox");
  if (!box || !me) return;
  if (!prev) {
    const later = same.filter((x) => x.id > s.id);
    if (later.length) box.innerHTML = `<div class="card cmp-hint">You spoke on this topic again later.
      <button class="btn small ghost" onclick="openReport(${later[later.length - 1].id})">Open your latest attempt and compare →</button></div>`;
    return;
  }
  const rows = Object.keys(LABELS).filter((k) => me.scores[k] != null && prev.scores[k] != null)
    .map((k) => ({ label: LABELS[k], a: prev.scores[k], b: me.scores[k] }))
    .sort((p, q) => (q.b - q.a) - (p.b - p.a));
  const d = me.overall - prev.overall;
  const stat = (label, a, b, unit, better) => {
    if (a == null || b == null) return "";
    const diff = b - a, good = better === "up" ? diff > 0 : diff < 0;
    return `<div class="cmp-stat"><div class="l">${label}</div><div class="v">${a}${unit} → <b>${b}${unit}</b></div>
      <div class="${Math.abs(diff) < 0.05 ? "flat" : good ? "up" : "down"}">${Math.abs(diff) < 0.05 ? "no change" : (good ? "better" : "worse")}</div></div>`;
  };
  box.innerHTML = `<div class="card accent" style="--accent-g:var(--g-emerald)">
    ${cardHead("Compared with your previous attempt", IC.trend, "var(--g-emerald)", `${fmtDateTime(prev.created_at)} · <a href="#" onclick="openReport(${prev.id});return false">open that report</a>`)}
    <div class="cmp-top">
      <div class="cmp-score"><span class="score-chip" style="background:${scoreGrad(prev.overall)}">${Math.round(prev.overall)}</span>
        <span class="cmp-arrow">→</span><span class="score-chip big" style="background:${scoreGrad(me.overall)}">${Math.round(me.overall)}</span>
        <div>${deltaHTML(d, " points", 0, 0.5)}<div class="note">${same.length} attempts on this topic</div></div></div>
      <div class="cmp-stats">
        ${paceStat(prev.wpm, me.wpm)}
        ${stat("Fillers / min", prev.fpm, me.fpm, "", "down")}
        ${stat("Words", prev.word_count, me.word_count, "", "up")}
        ${stat("Good pauses", prev.good_pauses, me.good_pauses, "", "up")}
      </div>
    </div>
    <div class="legend" style="margin:14px 0 6px"><span><span class="dt" style="background:var(--deemph)"></span>Previous attempt</span><span><span class="dt" style="background:var(--series-1)"></span>This attempt</span></div>
    <div class="chart" id="cmpChart"></div></div>`;
  Charts.dumbbell($("#cmpChart"), rows, { aLabel: "Previous", bLabel: "This attempt" });
}

/* XP earned, rank progress, new badges, personal best (+ confetti once per session) */
async function fillXP(s) {
  const el = $("#xpCard");
  if (!el || s.status !== "done" || !(s.overall > 0)) return;
  let data;
  try { data = await api("/api/progress"); } catch { return; }
  const me = data.find((x) => x.id === s.id);
  if (!me || !$("#xpCard")) return;
  const before = data.filter((x) => x.id < s.id), upto = data.filter((x) => x.id <= s.id);
  const sum = (l) => l.reduce((a, x) => a + xpOf(x), 0);
  const rb = rankInfo(sum(before)), ra = rankInfo(sum(upto));
  const gained = xpOf(me), promoted = ra.i > rb.i;
  const had = earnedBadges(before), now = earnedBadges(upto);
  const fresh = BADGES.filter((b) => now.has(b.id) && !had.has(b.id));
  const sameMode = before.filter((x) => x.mode === me.mode);
  const pb = sameMode.length > 0 && me.overall > Math.max(...sameMode.map((x) => x.overall));
  const parts = [`score ${Math.round(me.overall)}`];
  if ((me.scores || {}).time >= 9) parts.push("time +20");
  if (me.fpm != null && me.fpm < 2) parts.push("fluency +15");
  el.innerHTML = `<div class="small">${promoted ? "PROMOTED!" : "XP earned"}</div>
    <div class="xp">+<span data-count="${gained}">0</span> XP</div>
    <div class="small">${parts.join(" · ")}${me.mode === "rapid" ? " · ½ for rapid" : ""}</div>
    <div style="display:flex;align-items:center;gap:10px;justify-content:center;margin-top:10px">${insignia(ra.i, 40)}<div class="rn" style="margin:0;text-align:left">${esc(ra.name)}<div class="small">${ra.xp} XP</div></div></div>
    <div class="xpbar"><div style="width:0" data-w="${(ra.frac * 100).toFixed(1)}"></div></div>
    <div class="small">${ra.next ? `${ra.toNext} XP to ${esc(ra.next)}` : "Highest rank reached"}</div>
    ${fresh.length ? `<div class="badges-new">${fresh.map((b) => `<span>${icon(IC[b.ic], 12)} ${esc(b.name)}</span>`).join("")}</div>` : ""}`;
  Charts.countUp(el);
  requestAnimationFrame(() => requestAnimationFrame(() => el.querySelectorAll(".xpbar div").forEach((d) => (d.style.width = d.dataset.w + "%"))));
  if (pb) $("#pbFlag").innerHTML = `<span class="pb-flag">${icon(IC.star, 13)} Personal best</span>`;
  const done = JSON.parse(localStorage.getItem("celebrated") || "[]");
  if ((pb || promoted || fresh.length) && !done.includes(s.id)) {
    done.push(s.id);
    localStorage.setItem("celebrated", JSON.stringify(done.slice(-200)));
    setTimeout(() => confetti(), 500);
  }
}

function pauseMix(m) {
  const parts = [
    ["Good", m.good_pauses, "var(--good)", "#0b0b0b"],
    ["Hesitation", m.awkward_pauses + m.hesitations, "var(--serious)", "#0b0b0b"],
    ["Blank", m.long_pauses, "var(--critical)", "#ffffff"],
  ];
  const total = parts.reduce((a, p) => a + p[1], 0);
  if (!total) return `<div class="empty">No pauses longer than 0.6 s. Add deliberate pauses after key points.</div>`;
  const share = Math.round((100 * m.good_pauses) / total);
  return `<div class="big-stat">${share}% <span class="note">of pauses well placed</span></div>
    <div class="segbar" role="img" aria-label="Pause mix">${parts.filter((p) => p[1]).map((p) =>
      `<div style="flex:${p[1]};background:${p[2]};color:${p[3]}" title="${p[0]}: ${p[1]}">${(100 * p[1]) / total >= 14 ? p[1] : ""}</div>`).join("")}</div>
    <div class="legend">${parts.map((p) => `<span><span class="sw" style="background:${p[2]}"></span>${p[0]} ${p[1]}</span>`).join("")}</div>
    <div class="note" style="margin-top:8px">${m.good_pauses_per_min} good pauses per minute (aim for 4 or more).</div>`;
}

function transcriptHTML(m) {
  const words = m.words || [];
  const f = new Set();
  (m.fillers || []).forEach((x) => { f.add(x.i); if (x.span === 2) f.add(x.i + 1); });
  const p = {};
  (m.pauses || []).forEach((x) => (p[x.after] = x));
  return words.map((w, i) => {
    let h = `<span class="w${f.has(i) ? " f" : ""}" data-i="${i}" data-t="${w.s}">${esc(w.w)}</span>`;
    if (p[i]) h += ` <span class="p ${p[i].kind}">${p[i].kind === "good" ? "pause" : p[i].kind === "long" ? "blank" : "hesitation"} ${p[i].dur}s</span>`;
    return h;
  }).join(" ");
}

function rollingPace(m) {
  const fillerIdx = new Set((m.fillers || []).flatMap((x) => (x.span === 2 ? [x.i, x.i + 1] : [x.i])));
  const ws = m.words.filter((_, i) => !fillerIdx.has(i));
  const end = m.speech_end, pts = [];
  for (let t = 0; t <= end; t += 5) {
    const a = Math.max(0, t - 10), b = Math.min(end, t + 10);
    if (b - a < 8) continue;
    const n = ws.filter((w) => w.s >= a && w.s < b).length;
    pts.push([t, Math.round((n * 60) / (b - a))]);
  }
  return pts;
}

function drawReportCharts(s) {
  const m = s.metrics;
  const dur = Math.max(m.speech_end + 2, 10);
  const pace = rollingPace(m);
  const pitch = (m.pitch_timeline || []).map(([t, v]) => [t + 2.5, v]);
  const en = m.energy_timeline || [];
  const med = en.length ? en.map((e) => e[1]).sort((a, b) => a - b)[Math.floor(en.length / 2)] : 0;
  const loud = en.map(([t, v]) => [t + 2.5, +(v - med).toFixed(1)]);
  const lmax = Math.max(6, ...loud.map((l) => Math.abs(l[1])));
  const lr = Math.ceil(lmax / 3) * 3;
  const fillerIdx = new Set((m.fillers || []).map((f) => f.i));
  const events = [
    ...(m.fillers || []).map((f) => ({ t: m.words[f.i].s, kind: "filler", color: "var(--series-2)" })),
    ...(m.pauses || []).map((p) => ({ t: m.words[p.after].e, dur: p.dur, kind: "pause", color: p.kind === "good" ? "var(--good)" : p.kind === "long" ? "var(--critical)" : "var(--serious)" })),
  ];
  const near = (arr, t) => arr.length ? arr.reduce((a, b) => (Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a)) : null;
  const tl = Charts.timeline($("#tlChart"), {
    duration: dur,
    panels: [
      { title: "Pace (words per minute)", note: "target 130–160", yMin: 0, yMax: Math.max(200, ...pace.map((p) => p[1])), ticks: [0, 100, 200], points: pace, bands: [{ y0: 130, y1: 160 }], height: 72 },
      { title: "Pitch variation (semitones)", note: "below 1.5 = monotone", yMin: 0, yMax: Math.max(6, ...pitch.map((p) => p[1])), ticks: [0, 3, 6], points: pitch, bands: [{ y0: 0, y1: 1.5, color: "var(--wash-gray)" }], height: 64 },
      { title: "Loudness (dB vs your typical level)", note: "dips = energy dropping", yMin: -lr, yMax: lr, ticks: [-lr, 0, lr], points: loud, height: 64 },
    ],
    events,
    tooltip: (t) => {
      const ws = m.words.filter((w) => w.s >= t - 2.5 && w.s <= t + 2.5);
      const p = near(pace, t), pi = near(pitch, t), lo = near(loud, t);
      const said = ws.map((w) => (fillerIdx.has(m.words.indexOf(w)) ? `<b>${esc(w.w)}</b>` : esc(w.w))).join(" ");
      return `<b>${fmtTime(t)}</b><br>${p ? `Pace ${p[1]} wpm` : ""}${pi ? ` · pitch var ${pi[1]} st` : ""}${lo ? ` · loudness ${lo[1] > 0 ? "+" : ""}${lo[1]} dB` : ""}
        ${said ? `<div class="q">“…${said}…”</div>` : `<div class="q">(silence)</div>`}`;
    },
    onClick: (t) => seekTo(t),
  });
  // pace gauge
  drawPaceGauge($("#paceGauge"), m.wpm);
  // filler words
  const fw = Object.entries(m.filler_words || {}).sort((a, b) => b[1] - a[1]);
  Charts.hbars($("#fillerChart"), fw.map(([w, n]) => ({ label: `“${w}”`, value: n, color: "url(#gPink)" })),
    { labelW: 90, axis: false, rowH: 26, empty: "No filler words detected. Excellent!", label: "Filler words used" });
  // audio sync
  const player = $("#player"), words = document.querySelectorAll("#transcript .w");
  document.querySelectorAll("#transcript .w").forEach((w) => w.addEventListener("click", () => seekTo(+w.dataset.t)));
  if (player) {
    let lastI = -1;
    player.addEventListener("timeupdate", () => {
      const t = player.currentTime;
      tl.setPlayhead(player.paused && t === 0 ? null : t);
      let i = -1;
      for (let k = 0; k < m.words.length; k++) { if (m.words[k].s <= t) i = k; else break; }
      if (i !== lastI) {
        if (lastI >= 0 && words[lastI]) words[lastI].classList.remove("now");
        if (i >= 0 && words[i]) words[i].classList.add("now");
        lastI = i;
      }
    });
  }
}

function seekTo(t) {
  const p = $("#player");
  if (!p) return;
  p.currentTime = Math.max(0, t - 0.3);
  p.play();
}

function drawPaceGauge(el, wpm) {
  const W = Math.max(240, el.clientWidth || 300), H = 50, L = 8, R = 8, lo = 60, hi = 220;
  const x = (v) => L + ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * (W - L - R);
  let g = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Pace ${wpm} words per minute; target 130 to 160">`;
  g += `<rect x="${L}" y="14" width="${W - L - R}" height="12" rx="6" fill="var(--surface-3)"/>`;
  g += `<rect x="${x(130)}" y="14" width="${x(160) - x(130)}" height="12" rx="6" fill="url(#gPri)"/>`;
  g += `<circle cx="${x(wpm)}" cy="20" r="9" fill="var(--text-primary)" stroke="var(--surface-solid)" stroke-width="3"/>`;
  [[lo, "slow"], [145, "target 130–160"], [hi, "fast"]].forEach(([v, l], i) => (g += `<text x="${x(v)}" y="44" text-anchor="${i === 0 ? "start" : i === 2 ? "end" : "middle"}">${l}</text>`));
  el.innerHTML = g + "</svg>";
}
