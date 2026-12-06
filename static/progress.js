/* Progress dashboard (loaded last: also boots the app) */
window.addEventListener("DOMContentLoaded", () => {
  if (window.speechSynthesis) speechSynthesis.getVoices();
  restoreSettings();
  loadCategories();
  health();
  const m = location.hash.match(/^#report\/(\d+)/);
  if (m) openReport(+m[1]);
  else if (location.hash === "#progress") go("progress");
  else if (location.hash === "#records") go("records");
  else if (location.hash === "#achievements") go("achievements");
  else if (location.hash.startsWith("#learn")) go("learn");
  else loadHome();
});

let progressData = [];
let allSessions = [];
let reviewState = null;
const pf = { mode: "all", range: "all" };
let reviewPoll = null;

async function loadProgress() {
  [progressData, allSessions, reviewState] = await Promise.all([api("/api/progress"), api("/api/sessions"), api("/api/review")]);
  renderProgress();
  if (reviewState.running) pollReview();
}
rerenderers.progress = () => renderProgress();

function filtered() {
  let d = progressData.filter((s) => pf.mode === "all" || s.mode === pf.mode);
  if (pf.range !== "all") d = d.slice(-+pf.range);
  return d;
}

function segBtns(key, opts) {
  return `<span class="seg">${opts.map(([v, l]) => `<button class="${pf[key] === v ? "on" : ""}" onclick="pf.${key}='${v}';renderProgress()">${l}</button>`).join("")}</span>`;
}

function renderProgress() {
  const d = filtered();
  const el = $("#progress");
  let h = `<h1>Your progress</h1><p class="sub">Every finished session, tracked skill by skill: what improved, what keeps going wrong, and what to practise next.</p>
    <div class="filter-row"><label>Mode ${segBtns("mode", [["all", "All"], ["lecturette", "Lecturette"], ["rapid", "Rapid fire"]])}</label>
      <label>Range ${segBtns("range", [["10", "Last 10"], ["30", "Last 30"], ["all", "All time"]])}</label>
      <span class="note" style="margin-left:auto">${d.length} finished session${d.length === 1 ? "" : "s"} in view</span></div>`;

  // ---- KPI tiles
  const last5 = d.slice(-5), prev5 = d.slice(-10, -5);
  const a5 = mean(last5.map((s) => s.overall)), p5 = mean(prev5.map((s) => s.overall));
  const best = d.length ? d.reduce((a, b) => (b.overall > a.overall ? b : a)) : null;
  const talk = d.reduce((a, s) => a + (s.speech_end || 0), 0);
  const num = (v, suf = "") => (typeof v === "number" ? `<span data-count="${v}">0</span>${suf}` : v);
  const tiles = [
    [num(d.length), "sessions finished", "", "t-indigo", IC.medal],
    [a5 != null ? num(Math.round(a5)) : "–", "average of last 5", a5 != null && p5 != null ? deltaHTML(a5 - p5, "", 0, 0.5) + ` <span class="note">vs previous 5</span>` : "", "t-violet", IC.trend],
    [best ? num(Math.round(best.overall)) : "–", "best score", best ? `<span class="note">${esc(best.topic)}</span>` : "", "t-amber", IC.trophy],
    [num(streakDays(progressData)), "day practice streak", "", "t-rose", IC.flame],
    [num(Math.round(talk / 60), " min"), "total speaking time", "", "t-cyan", IC.time],
  ];
  h += `<div class="tiles">${tiles.map(([v, l, x, cls, ic], i) => `<div class="tile ${cls} anim" style="animation-delay:${i * 0.05}s"><div class="v">${v}</div><div class="l">${l}</div>${x ? `<div class="d">${x}</div>` : ""}<div class="ic">${icon(ic, 34, 2)}</div></div>`).join("")}</div>`;

  if (!d.length) {
    el.innerHTML = h + `<div class="card empty">No finished sessions yet. Complete a practice and your progress will appear here.</div>` + sessionsTable();
    Charts.countUp(el);
    return;
  }
  const sh = (title, ic, grad, note = "") => `<div class="section-h"><div class="chip-ic" style="background:${grad}">${icon(ic, 17)}</div><h2>${title}</h2>${note ? `<span class="note">${note}</span>` : ""}</div>`;
  const acc = (g) => `class="card accent" style="--accent-g:${g}"`;

  // ---- AI review
  h += `<div class="card accent" id="reviewCard">${reviewHTML()}</div>`;

  // ---- overall trend
  h += `<div ${acc("var(--g-indigo)")}>${cardHead("Overall score over time", IC.trend, "var(--g-indigo)")}
      <div class="legend" style="margin:-4px 0 8px"><span><span class="dt" style="background:var(--deemph)"></span>Each session</span><span><span class="ln" style="background:var(--series-1)"></span>Rolling average (3)</span></div>
      <div class="chart" id="trendChart"></div></div>`;

  // ---- what changed + focus
  h += `<div class="grid2" style="margin-bottom:18px">
    <div ${acc("var(--g-emerald)")}>${cardHead("What changed", IC.trend, "var(--g-emerald)", `<span id="dbNote"></span>`)}
      <div class="legend" style="margin-bottom:8px"><span><span class="dt" style="background:var(--deemph)"></span>Earlier</span><span><span class="dt" style="background:var(--series-1)"></span>Recent</span></div>
      <div class="chart" id="dbChart"></div></div>
    <div ${acc("var(--g-amber)")}>${cardHead("Focus for your next sessions", IC.clarity, "var(--g-amber)")}<div id="focusNext"></div></div></div>`;

  // ---- skill small multiples
  h += sh("Every skill at a glance", IC.modulation, "var(--g-hero)", "latest score · change vs your average · trend") +
    `<div class="legend" style="margin:-6px 0 12px"><span><span class="sw" style="background:var(--g-del)"></span>Delivery skill</span><span><span class="sw" style="background:var(--g-con)"></span>Content skill</span></div>
    <div class="spark-grid" id="sparks" style="margin-bottom:18px"></div>`;

  // ---- heatmap
  h += `<div ${acc("var(--g-violet)")}>${cardHead("Skill map", IC.structure, "var(--g-violet)", `<span class="scale">0 <span class="grad"></span> 10 <span style="margin-left:8px">click a cell to open that session</span></span>`)}
      <div class="chart" id="heat"></div></div>`;

  // ---- mistake tracker
  h += sh("Mistake tracker", IC.mute, "var(--g-rose)", "the habits to break") + `
    <div class="grid2" style="margin-bottom:18px">
      <div ${acc("var(--g-rose)")}><div class="card-head"><h2>Filler words per minute</h2><span class="note">lower is better · aim under 2</span></div><div class="chart" id="fpmChart"></div></div>
      <div ${acc("var(--g-rose)")}><div class="card-head"><h2>Your most used fillers</h2><span class="note">total across sessions</span></div><div class="chart" id="fwChart"></div></div></div>
    <div class="grid2" style="margin-bottom:18px">
      <div ${acc("var(--g-cyan)")}><div class="card-head"><h2>Pace (words per minute)</h2><span class="note">shaded: target 130–160</span></div><div class="chart" id="paceChart"></div></div>
      <div ${acc("var(--g-amber)")}><div class="card-head"><h2>Hedging phrases</h2><span class="note">these make you sound unsure</span></div><div class="chart" id="hedgeChart"></div></div></div>
    <div class="grid2" style="margin-bottom:18px">
      <div ${acc("var(--g-rose)")}>${cardHead("Recent grammar corrections", '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', "var(--g-rose)")}<div id="grammarList"></div></div>
      <div ${acc("var(--g-violet)")}>${cardHead("Words you lean on", IC.vocabulary, "var(--g-violet)", "and stronger choices")}<div id="wordList"></div>
        <p class="eyebrow" style="margin-top:18px">Advice that keeps coming back</p><div id="adviceList"></div></div></div>`;

  // ---- categories
  h += `<div ${acc("var(--g-cyan)")}>${cardHead("Average score by topic category", IC.compass, "var(--g-cyan)", "find the subjects you are weaker in")}<div class="chart" id="catChart"></div></div>`;
  h += sessionsTable();
  el.innerHTML = h;
  Charts.countUp(el);
  drawProgressCharts(d);
}

function reviewHTML() {
  const r = reviewState || {};
  const running = r.running;
  const rv = r.review;
  let h = `<div class="card-head"><div class="card-title"><div class="chip-ic" style="background:var(--g-hero)">${icon(IC.star, 17)}</div><h2>AI coach: progress review</h2></div>
    <button class="btn small" ${running || progressData.length < 2 ? "disabled" : ""} onclick="startReview()">${rv ? "Refresh review" : "Generate review"}</button></div>`;
  if (running) h += procHTML({ progress: r.progress });
  if (r.error) h += `<div class="proc err">${esc(r.error)}</div>`;
  if (!rv && !running) {
    h += `<div class="note">${progressData.length < 2 ? "Finish at least 2 sessions, then the AI coach can compare them." : "Ask the AI coach to read your recent sessions and tell you what improved, what keeps going wrong, and what to do next. Takes about 2–3 minutes."}</div>`;
    return h;
  }
  if (rv) {
    const c = rv.content;
    const list = (a) => `<ul class="clean">${(a || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
    h += `<div class="review-box"><div class="review-head">${esc(c.headline)}</div>
      <div class="note">Based on your last ${rv.session_count} sessions · ${fmtDateTime(rv.created_at)}${progressData.length > rv.session_count ? "" : ""}</div>
      <div class="grid2" style="margin-top:6px">
        <div><h4><span class="up">▲</span> Improved</h4><ul class="ticks">${(c.improved || []).map((x) => `<li><span>${esc(x)}</span></li>`).join("")}</ul></div>
        <div><h4><span class="down">▼</span> Still to fix</h4><ol class="fixes" style="--fix-g:var(--g-rose)">${(c.still_to_fix || []).map((x) => `<li><span>${esc(x)}</span></li>`).join("")}</ol></div>
        <div><h4>Recurring mistakes</h4>${list(c.recurring_mistakes)}</div>
        <div><h4>Plan for your next sessions</h4><ol class="fixes" style="--fix-g:var(--g-indigo)">${(c.next_session_plan || []).map((x) => `<li><span>${esc(x)}</span></li>`).join("")}</ol></div>
      </div>${c.encouragement ? `<div class="quote" style="margin-top:12px">${esc(c.encouragement)}</div>` : ""}</div>`;
  }
  return h;
}

async function startReview() {
  await fetch("/api/review", { method: "POST" });
  reviewState = await api("/api/review");
  $("#reviewCard").innerHTML = reviewHTML();
  pollReview();
}
function pollReview() {
  clearTimeout(reviewPoll);
  reviewPoll = setTimeout(async () => {
    if (currentView !== "progress") return;
    reviewState = await api("/api/review");
    const card = $("#reviewCard");
    if (card) card.innerHTML = reviewHTML();
    if (reviewState.running) pollReview();
  }, 1500);
}

function sessionsTable() {
  if (!allSessions.length) return "";
  return `<div class="card accent" style="--accent-g:var(--g-indigo)">${cardHead("All sessions", PATH.note, "var(--g-indigo)")}<table>
    <tr><th>Date</th><th>Mode</th><th>Topic</th><th>Status</th><th class="num">Score</th><th></th></tr>
    ${allSessions.map((s) => `<tr class="click" onclick="openReport(${s.id})">
      <td>${fmtDateTime(s.created_at)}</td><td>${s.mode === "rapid" ? `Rapid #${s.round_no}` : "Lecturette"}</td>
      <td>${esc(s.topic)}<div><span class="cat-tag" style="--cc:${catColor(s.category)}">${esc(s.category)}</span></div></td><td>${s.status === "done" ? "Ready" : s.status === "error" ? "Error" : esc(s.stage || s.status)}</td>
      <td class="num">${s.overall != null && s.overall > 0 ? `<span class="score-chip" style="background:${scoreGrad(s.overall)}">${Math.round(s.overall)}</span>` : "–"}</td>
      <td class="num"><button class="btn danger small" onclick="event.stopPropagation();deleteSession(${s.id})">Delete</button></td></tr>`).join("")}
  </table></div>`;
}

function xTicksFor(d) {
  const step = Math.max(1, Math.ceil(d.length / 7));
  return d.map((s, i) => ({ x: i, label: fmtDate(s.created_at) })).filter((_, i) => i % step === 0 || i === d.length - 1);
}

function sessionTip(s, extra) {
  return `${extra}<br>${esc(s.topic)}<br><span class="note">${fmtDateTime(s.created_at)} · ${s.mode === "rapid" ? "Rapid fire" : "Lecturette"}</span>`;
}

function drawProgressCharts(d) {
  const n = d.length, idx = d.map((_, i) => i);
  const xMax = Math.max(1, n - 1);

  // overall trend
  const roll = d.map((s, i) => ({ x: i, y: mean(d.slice(Math.max(0, i - 2), i + 1).map((q) => q.overall)) }));
  Charts.line($("#trendChart"), {
    height: 240, xMin: 0, xMax, yMin: 0, yMax: 100, yTicks: [0, 25, 50, 75, 100], xTicks: xTicksFor(d), snap: idx,
    series: [
      { color: "var(--deemph)", points: d.map((s, i) => ({ x: i, y: s.overall })), line: false, dots: true },
      { color: "var(--series-1)", points: roll, width: 2.5, area: "url(#gAreaPri)", endLabel: n > 1 ? Math.round(roll[n - 1].y) + "" : "" },
    ],
    label: "Overall score per session with rolling average",
    tooltip: (i) => ({ y: d[i].overall, html: sessionTip(d[i], `<b>${Math.round(d[i].overall)}</b> / 100 · rolling avg ${Math.round(roll[i].y)}`) }),
    onClick: (i) => openReport(d[i].id),
  });

  // dumbbell: earlier vs recent
  const k = Math.min(5, Math.floor(n / 2));
  if (k >= 1) {
    const early = d.slice(0, k), late = d.slice(-k);
    const rows = Object.keys(LABELS).map((key) => {
      const a = mean(early.map((s) => s.scores[key]).filter((v) => v != null)), b = mean(late.map((s) => s.scores[key]).filter((v) => v != null));
      return a != null && b != null ? { label: LABELS[key], a, b } : null;
    }).filter(Boolean).sort((p, q) => (q.b - q.a) - (p.b - p.a));
    $("#dbNote").textContent = `first ${k} vs latest ${k} session${k > 1 ? "s" : ""}`;
    Charts.dumbbell($("#dbChart"), rows, { aLabel: `First ${k}`, bLabel: `Latest ${k}` });
  } else {
    $("#dbChart").innerHTML = `<div class="empty">Finish 2 or more sessions to see what changed.</div>`;
  }

  // focus next
  const recent = d.slice(-5);
  const weak = Object.keys(LABELS).map((key) => ({ key, v: mean(recent.map((s) => s.scores[key]).filter((x) => x != null)) }))
    .filter((r) => r.v != null).sort((a, b) => a.v - b.v).slice(0, 4);
  $("#focusNext").innerHTML = weak.map((r) => `<div class="focus-item"><div class="fscore" style="background:${scoreGrad(r.v * 10)}">${icon(IC[r.key], 15)}<b>${r.v.toFixed(1)}</b></div>
    <div><div class="t">${LABELS[r.key]} <span class="note">· ${level(r.v)}</span></div><div class="x">${esc(DRILLS[r.key])}</div></div></div>`).join("");

  // small multiples
  $("#sparks").innerHTML = Object.keys(LABELS).map((key) => {
    const vals = d.map((s) => s.scores[key]).filter((v) => v != null);
    if (!vals.length) return "";
    const last = vals[vals.length - 1], avg = mean(vals.slice(0, -1));
    const del = DELIVERY.includes(key);
    return `<div class="spark" style="--sg:${del ? "var(--g-del)" : "var(--g-con)"}"><div class="n"><span class="si" style="background:${del ? "var(--g-del)" : "var(--g-con)"}">${icon(IC[key], 12)}</span>${LABELS[key]}</div>
      <div class="row"><span class="v">${last.toFixed(1)}</span><span class="lvl ${lvlClass(last)}">${level(last)}</span><span class="d">${avg != null ? deltaHTML(last - avg) : `<span class="note">first score</span>`}</span></div>
      ${Charts.spark(vals, 10, del ? "var(--del)" : "var(--con)")}</div>`;
  }).join("");

  // heatmap
  const cols = d.slice(-24).map((s) => ({ s, label: fmtDate(s.created_at) }));
  Charts.heatmap($("#heat"), {
    rows: Object.keys(LABELS).map((key) => ({ key, label: LABELS[key] })), cols, max: 10, label: "Skill scores per session",
    value: (r, c) => c.s.scores[r.key] ?? null,
    tip: (r, c) => sessionTip(c.s, `<b>${LABELS[r.key]}: ${c.s.scores[r.key].toFixed(1)}</b>`),
    onClick: (r, c) => openReport(c.s.id),
  });

  // fillers per minute
  const fpm = d.map((s, i) => ({ x: i, y: s.fpm }));
  const fmax = Math.max(4, ...d.map((s) => s.fpm || 0));
  Charts.line($("#fpmChart"), {
    height: 200, xMin: 0, xMax, yMin: 0, yMax: Math.ceil(fmax), yTicks: [0, Math.ceil(fmax / 2), Math.ceil(fmax)], xTicks: xTicksFor(d), snap: idx,
    bands: [{ y0: 0, y1: 2, color: "var(--wash-1)" }],
    series: [{ color: "var(--series-1)", points: fpm, dots: n <= 30 }],
    tooltip: (i) => ({ y: d[i].fpm, html: sessionTip(d[i], `<b>${d[i].fpm}</b> fillers / min`) }), onClick: (i) => openReport(d[i].id),
  });

  // filler words aggregate
  const agg = (field) => {
    const m = {};
    d.forEach((s) => Object.entries(s[field] || {}).forEach(([w, c]) => (m[w] = (m[w] || 0) + c)));
    return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 8);
  };
  Charts.hbars($("#fwChart"), agg("filler_words").map(([w, c]) => ({ label: `“${w}”`, value: c, color: "url(#gPink)" })), { labelW: 100, axis: false, empty: "No filler words recorded. Excellent!" });
  Charts.hbars($("#hedgeChart"), agg("hedges").map(([w, c]) => ({ label: `“${w}”`, value: c, color: "url(#gPri)" })), { labelW: 100, axis: false, empty: "No hedging phrases recorded." });

  // pace trend
  const pmax = Math.max(200, ...d.map((s) => s.wpm || 0));
  Charts.line($("#paceChart"), {
    height: 200, xMin: 0, xMax, yMin: 0, yMax: pmax, yTicks: [0, 100, 200], xTicks: xTicksFor(d), snap: idx,
    bands: [{ y0: 130, y1: 160 }],
    series: [{ color: "var(--series-1)", points: d.map((s, i) => ({ x: i, y: s.wpm })), dots: n <= 30 }],
    tooltip: (i) => ({ y: d[i].wpm, html: sessionTip(d[i], `<b>${d[i].wpm}</b> words / min`) }), onClick: (i) => openReport(d[i].id),
  });

  // grammar list
  const uniq = (arr, key) => { const seen = new Set(); return arr.filter((x) => { const k = key(x).toLowerCase().trim(); if (seen.has(k)) return false; seen.add(k); return true; }); };
  const gram = uniq(d.slice().reverse().flatMap((s) => (s.grammar_fixes || []).map((g) => ({ ...g, s }))), (g) => g.original).slice(0, 8);
  $("#grammarList").innerHTML = gram.length ? gram.map((g) => `<div class="diff"><div class="was">${esc(g.original)}</div><div class="now">${esc(g.corrected)}</div></div>`).join("")
    : `<div class="note">No grammar corrections yet.</div>`;

  // overused words
  const wm = {};
  d.forEach((s) => (s.better_words || []).forEach((b) => {
    const key = b.used.toLowerCase();
    wm[key] = wm[key] || { used: b.used, better: new Set(), n: 0 };
    wm[key].n++; wm[key].better.add(b.better);
  }));
  const words = Object.values(wm).sort((a, b) => b.n - a.n).slice(0, 10);
  $("#wordList").innerHTML = words.length ? `<div class="wchips">${words.map((w) => `<span class="wchip"><s>${esc(w.used)}</s>${w.n > 1 ? ` <span class="note">×${w.n}</span>` : ""} → <b>${esc([...w.better].slice(0, 2).join(" / "))}</b></span>`).join("")}</div>`
    : `<div class="note">Nothing flagged yet.</div>`;

  // recurring advice: last 3 sessions' top fixes
  const adv = uniq(d.slice(-3).reverse().flatMap((s) => (s.fixes || []).slice(0, 2).map((f) => ({ f, s }))), (a) => a.f);
  $("#adviceList").innerHTML = adv.length ? `<ul class="clean">${adv.map((a) => `<li>${esc(a.f)} <span class="note">(${fmtDate(a.s.created_at)})</span></li>`).join("")}</ul>` : `<div class="note">None yet.</div>`;

  // categories
  const cm = {};
  d.forEach((s) => { (cm[s.category] = cm[s.category] || []).push(s.overall); });
  const cats = Object.entries(cm).map(([c, v]) => ({ label: c || "Other", value: Math.round(mean(v)), color: catColor(c), tip: `<b>${esc(c)}</b><br>Average ${Math.round(mean(v))} / 100 over ${v.length} session${v.length > 1 ? "s" : ""}` }))
    .sort((a, b) => a.value - b.value);
  Charts.hbars($("#catChart"), cats, { max: 100, ticks: [0, 50, 100], labelW: 200, label: "Average score by category" });
}
