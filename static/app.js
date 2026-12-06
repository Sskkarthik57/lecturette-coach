/* Lecturette Coach: core, theme, home and practice flow */
const $ = (s) => document.querySelector(s);
const esc = Charts.esc;
const enc = encodeURIComponent;
const api = (url, opt) => fetch(url, opt).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });

const DELIVERY = ["pace", "pauses", "fluency", "modulation", "energy", "time"];
const CONTENT = ["structure", "clarity", "conciseness", "grammar", "vocabulary", "facts", "influence", "confidence"];
const LITE = ["structure", "clarity", "confidence"];
const LABELS = {
  pace: "Pace", pauses: "Pauses", fluency: "Fluency (fillers)", modulation: "Voice modulation", energy: "Energy",
  time: "Time management", structure: "Structure", clarity: "Clarity of thought", conciseness: "Conciseness",
  grammar: "Grammar", vocabulary: "Vocabulary & wording", facts: "Facts & examples", influence: "Group influence",
  confidence: "Confidence",
};
const DRILLS = {
  pace: "Read an editorial aloud for 2 minutes, record it and aim for 130–160 words per minute.",
  pauses: "Pause for one full second after every key point. Mark pauses with “/” in your prep notes.",
  fluency: "Talk for 1 minute about any object. Whenever an “um” is coming, close your mouth and pause instead.",
  modulation: "Read a headline three ways: excited, serious, questioning. Stress one key word in every sentence.",
  energy: "Stand up, speak to the back wall, and deliver your last line louder than your first.",
  time: "Plan four blocks: opening 20 s, three points of 45 s each, conclusion 25 s.",
  structure: "Use the template: hook, three points, conclusion. Write the three headings during preparation.",
  clarity: "State each point in one sentence first, then support it with a reason and an example.",
  conciseness: "Retell a 3-minute speech in 1 minute without dropping any point.",
  grammar: "Take 3 sentences from your transcript, correct them and say the corrected versions aloud 3 times.",
  vocabulary: "Learn 5 strong words a day (vital, pivotal, robust, catalyst, unprecedented) and use 2 in your next speech.",
  facts: "Keep a notebook with 3 facts per category (schemes, numbers, events). Revise it weekly.",
  influence: "Use “we” to include the group, ask one rhetorical question, and end with a call to action.",
  confidence: "Replace “I think / maybe” with “I firmly believe / clearly”. Keep a steady pace and finish strongly.",
};
const fmtTime = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
const fmtDur = (sec) => (sec < 60 ? `${Math.max(1, Math.round(sec))} s` : `${Math.floor(sec / 60)} min ${String(Math.round(sec % 60)).padStart(2, "0")} s`);
const fmtDate = (iso) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const fmtDateTime = (iso) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const level = (v) => (v >= 8 ? "Strong" : v >= 6 ? "Good" : v >= 4 ? "Needs work" : "Weak");
const level100 = (v) => (v >= 80 ? "Excellent" : v >= 65 ? "Good" : v >= 50 ? "Average" : "Needs work");
function deltaHTML(d, unit = "", digits = 1, threshold = 0.05) {
  if (d == null || isNaN(d)) return "";
  if (Math.abs(d) < threshold) return `<span class="flat">• no change</span>`;
  return d > 0 ? `<span class="up">▲ +${d.toFixed(digits)}${unit}</span>` : `<span class="down">▼ ${d.toFixed(digits)}${unit}</span>`;
}
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const lvlClass = (v) => (v >= 8 ? "strong" : v >= 6 ? "good" : v >= 4 ? "work" : "weak");
const scoreGrad = (v100) => (v100 >= 80 ? "var(--g-emerald)" : v100 >= 65 ? "var(--g-cyan)" : v100 >= 50 ? "var(--g-amber)" : "var(--g-rose)");

/* ---------------- colours per topic category ---------------- */
const CAT_COLORS = {
  "Defence & Security": "#3b82f6", Defence: "#3b82f6", "National Affairs": "#f97316", National: "#f97316",
  "Social Issues": "#ec4899", Social: "#ec4899", "Science & Technology": "#06b6d4", "Sci-Tech": "#06b6d4",
  Economy: "#10b981", Environment: "#84cc16", International: "#8b5cf6", "International Affairs": "#8b5cf6",
  Sports: "#f59e0b", Abstract: "#6366f1", Education: "#f43f5e", __frequent__: "#f59e0b",
};
const CAT_FALLBACK = ["#3b82f6", "#f97316", "#ec4899", "#06b6d4", "#10b981", "#84cc16", "#8b5cf6", "#f59e0b", "#6366f1", "#f43f5e", "#14b8a6", "#d946ef"];
function catColor(name) {
  if (!name) return "#6366f1";
  if (CAT_COLORS[name]) return CAT_COLORS[name];
  const key = Object.keys(CAT_COLORS).find((k) => name.toLowerCase().startsWith(k.toLowerCase().split(" ")[0]));
  if (key) return CAT_COLORS[key];
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CAT_FALLBACK[h % CAT_FALLBACK.length];
}

/* ---------------- icons ---------------- */
const icon = (paths, size = 16, sw = 2.2) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const IC = {
  pace: '<path d="M12 14l4-4"/><path d="M3.3 19a10 10 0 1 1 17.4 0"/>',
  pauses: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
  fluency: '<path d="M2 12c2-4 4-4 6 0s4 4 6 0 4-4 6 0"/>',
  modulation: '<path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4"/>',
  energy: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  time: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
  structure: '<path d="m12 2 10 5-10 5L2 7l10-5z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
  clarity: '<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
  conciseness: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/>',
  grammar: '<path d="m4 15 4-10 4 10M5.5 11h5"/><path d="m14 17 3 3 5-6"/>',
  vocabulary: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14z"/><path d="M8 7h8M8 11h6"/>',
  facts: '<path d="M3 3v18h18"/><path d="M7 15v2M11 11v6M15 7v10M19 12v5"/>',
  influence: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3"/>',
  confidence: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  plane: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3.3.2 1.5 1.3 2.8 2.5 2.8z"/>',
  mute: '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m22 9-6 6M16 9l6 6"/>',
  trophy: '<path d="M6 9H4a2 2 0 0 1 0-4h2M18 9h2a2 2 0 0 0 0-4h-2"/><path d="M6 3h12v6a6 6 0 0 1-12 0V3z"/><path d="M9 21h6M12 15v6"/>',
  medal: '<circle cx="12" cy="15" r="6"/><path d="M8.2 10 5 2h4l3 6M15.8 10 19 2h-4l-3 6"/>',
  compass: '<circle cx="12" cy="12" r="10"/><path d="m16.2 7.8-2.1 6.3-6.3 2.1 2.1-6.3z"/>',
  trend: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
  star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
};

/* ---------------- ranks, XP and badges ---------------- */
const RANKS = [
  ["Cadet", 0], ["Flying Officer", 250], ["Flight Lieutenant", 700], ["Squadron Leader", 1400], ["Wing Commander", 2400],
  ["Group Captain", 3800], ["Air Commodore", 5600], ["Air Vice Marshal", 8000], ["Air Marshal", 11000], ["Air Chief Marshal", 15000],
];
const STRIPES = [["t"], ["n"], ["n", "n"], ["n", "t", "n"], ["n", "n", "n"], ["n", "n", "n", "n"], ["b"], ["b", "n"], ["b", "n", "n"], ["b", "n", "n", "n"]];
function xpOf(s) {
  let x = Math.round(s.overall || 0);
  if ((s.scores || {}).time >= 9) x += 20;
  if (s.fpm != null && s.fpm < 2) x += 15;
  return s.mode === "rapid" ? Math.round(x / 2) : x;
}
function rankInfo(xp) {
  let i = 0;
  while (i < RANKS.length - 1 && xp >= RANKS[i + 1][1]) i++;
  const next = RANKS[i + 1];
  const frac = next ? (xp - RANKS[i][1]) / (next[1] - RANKS[i][1]) : 1;
  return { i, name: RANKS[i][0], xp, next: next ? next[0] : null, toNext: next ? next[1] - xp : 0, frac };
}
/* A generic sleeve-stripe insignia (not an official emblem): wings above, stripes for the rank */
function insignia(i, size = 40) {
  const gold = i >= 6, h = { t: 1.4, n: 2.6, b: 5 }, gap = 1.8;
  const st = STRIPES[i];
  const total = st.reduce((a, s) => a + h[s], 0) + gap * (st.length - 1);
  let y = 17.5 - total / 2 + 2.5, bars = "";
  st.forEach((s) => { bars += `<rect x="5.5" y="${y.toFixed(2)}" width="13" height="${h[s]}" rx="${h[s] / 2}" fill="#fff"/>`; y += h[s] + gap; });
  const wing = "M12 8.2c-1.9-1.9-5-2.8-8.4-2.6 1.4.9 2.3 1.9 2.9 3-1.1-.1-2 .1-2.8.5 1.9.4 3.6 1.1 5 2.2 1.2-.3 2.4-1.3 3.3-3.1z";
  return `<span class="insignia" style="width:${size}px;height:${size}px;background:${gold ? "var(--g-amber)" : "var(--g-indigo)"}">
    <svg viewBox="0 0 24 24" width="${size * 0.78}" height="${size * 0.78}"><path d="${wing}" fill="#fff"/><path d="${wing}" fill="#fff" transform="translate(24 0) scale(-1 1)"/>
    <circle cx="12" cy="8" r="1.6" fill="#fff"/>${bars}</svg></span>`;
}
function maxStreak(list) {
  const days = [...new Set(list.map((s) => s.created_at.slice(0, 10)))].sort();
  let best = 0, cur = 0, prev = null;
  days.forEach((d) => {
    const t = Date.parse(d + "T00:00:00Z");
    cur = prev != null && t - prev === 864e5 ? cur + 1 : 1;
    best = Math.max(best, cur); prev = t;
  });
  return best;
}
const BADGES = [
  { id: "first", name: "First Sortie", desc: "Complete your first speech", ic: "plane", g: "var(--g-cyan)", test: (l) => l.length >= 1 },
  { id: "streak", name: "Hat-trick", desc: "Practise 3 days in a row", ic: "flame", g: "var(--g-amber)", test: (l) => maxStreak(l) >= 3 },
  { id: "filler", name: "Filler Slayer", desc: "Under 1 filler per minute", ic: "mute", g: "var(--g-rose)", test: (l) => l.some((s) => s.fpm != null && s.fpm < 1 && (s.word_count || 0) >= 80) },
  { id: "throttle", name: "Full Throttle", desc: "Time management 9+", ic: "time", g: "var(--g-emerald)", test: (l) => l.some((s) => s.scores.time >= 9) },
  { id: "voice", name: "Golden Voice", desc: "Voice modulation 9+", ic: "modulation", g: "var(--g-amber)", test: (l) => l.some((s) => s.scores.modulation >= 9) },
  { id: "tongue", name: "Silver Tongue", desc: "Vocabulary 8+", ic: "vocabulary", g: "var(--g-violet)", test: (l) => l.some((s) => s.scores.vocabulary >= 8) },
  { id: "mind", name: "Structured Mind", desc: "Structure 8+", ic: "structure", g: "var(--g-indigo)", test: (l) => l.some((s) => s.scores.structure >= 8) },
  { id: "comeback", name: "Comeback", desc: "Beat your last score by 10+", ic: "trend", g: "var(--g-emerald)", test: (l) => l.some((s, i) => i > 0 && s.overall - l[i - 1].overall >= 10) },
  { id: "rapid", name: "Rapid Ace", desc: "Score 70+ in a rapid round", ic: "energy", g: "var(--g-rose)", test: (l) => l.some((s) => s.mode === "rapid" && s.overall >= 70) },
  { id: "ace", name: "Ace", desc: "Overall score 85+", ic: "trophy", g: "var(--g-hero)", test: (l) => l.some((s) => s.overall >= 85) },
  { id: "marathon", name: "Marathon", desc: "Complete 10 speeches", ic: "medal", g: "var(--g-cyan)", test: (l) => l.length >= 10 },
  { id: "explorer", name: "Topic Explorer", desc: "Speak in 5 categories", ic: "compass", g: "var(--g-violet)", test: (l) => new Set(l.map((s) => s.category)).size >= 5 },
];
const earnedBadges = (list) => new Set(BADGES.filter((b) => b.test(list)).map((b) => b.id));
function badgeHTML(b, on, isNew) {
  return `<div class="badge${on ? "" : " locked"}${isNew ? " new" : ""}" title="${esc(b.desc)}">
    <div class="medal" style="background:${b.g}">${icon(IC[b.ic], 24)}</div><div class="bn">${esc(b.name)}</div><div class="bd">${esc(b.desc)}</div></div>`;
}
async function refreshRank(data) {
  if (!data) { try { data = await api("/api/progress"); } catch { return; } }
  const r = rankInfo(data.reduce((a, s) => a + xpOf(s), 0));
  $("#rankPill").innerHTML = `${insignia(r.i, 28)}<span>${esc(r.name)}<span class="note" style="margin-left:6px">${r.xp} XP</span></span>`;
  return r;
}

/* ---------------- confetti ---------------- */
function confetti(ms = 3200) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cv = $("#confetti"), cx = cv.getContext("2d"), dpr = devicePixelRatio || 1;
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; cx.scale(dpr, dpr);
  const cols = ["#6366f1", "#8b5cf6", "#ec4899", "#f59e0b", "#10b981", "#06b6d4", "#fde047"];
  const P = Array.from({ length: 170 }, (_, i) => ({
    x: innerWidth / 2 + (Math.random() - 0.5) * 200, y: innerHeight * 0.35,
    vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 15 - 4, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
    w: 6 + Math.random() * 6, h: 8 + Math.random() * 8, c: cols[i % cols.length],
  }));
  const t0 = performance.now();
  const frame = (t) => {
    cx.clearRect(0, 0, innerWidth, innerHeight);
    const k = (t - t0) / ms;
    P.forEach((p) => {
      p.vy += 0.38; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      cx.save(); cx.globalAlpha = Math.max(0, 1 - k * k); cx.translate(p.x, p.y); cx.rotate(p.r);
      cx.fillStyle = p.c; cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2))); cx.restore();
    });
    if (k < 1) requestAnimationFrame(frame); else cx.clearRect(0, 0, innerWidth, innerHeight);
  };
  requestAnimationFrame(frame);
}

let mode = "lecturette";
let category = "";
let run = null;
let stream = null, audioCtx = null, analyser = null, meterRAF = null;
let timerInt = null, recorder = null, chunks = [];
let pollT = null;
let currentView = "home";
const rerenderers = {}; // view -> function to redraw charts (theme change / resize)

/* ---------------- theme ---------------- */
const SUN = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`;
const MOON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>`;
function paintThemeBtn() { $("#themeBtn").innerHTML = document.documentElement.dataset.theme === "dark" ? SUN : MOON; }
$("#themeBtn").addEventListener("click", () => {
  const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = t;
  localStorage.setItem("theme", t);
  paintThemeBtn();
  rerenderers[currentView] && rerenderers[currentView]();
});
paintThemeBtn();
let resizeT;
window.addEventListener("resize", () => { clearTimeout(resizeT); resizeT = setTimeout(() => rerenderers[currentView] && rerenderers[currentView](), 150); });

/* ---------------- navigation ---------------- */
function go(view) {
  currentView = view;
  ["home", "practice", "rapid", "report", "learn", "achievements", "progress", "records"].forEach((v) => $("#" + v).classList.toggle("hidden", v !== view));
  if (view !== "learn" && window.stopDrill) stopDrill();
  document.querySelectorAll("header nav button").forEach((b) => b.classList.toggle("active", b.dataset.view === view || (["practice", "rapid", "report"].includes(view) && b.dataset.view === "home")));
  if (view !== "report" && view !== "rapid") clearTimeout(pollT);
  if (view !== "report" && view !== "learn") history.replaceState(null, "", view === "home" ? location.pathname : `#${view}`);
  if (view === "learn") loadLearn();
  if (view === "progress") loadProgress();
  if (view === "records") loadRecords();
  if (view === "achievements") loadAchievements();
  if (view === "home") loadHome();
  window.scrollTo(0, 0);
}
document.querySelectorAll("header nav button").forEach((b) =>
  b.addEventListener("click", () => {
    if (run && !run.cancelled) return alert("Finish or cancel the current speech first.");
    go(b.dataset.view);
  })
);

/* ---------------- health ---------------- */
async function health() {
  let ok = false;
  try {
    const h = await api("/api/health");
    const w = h.whisper === "ready" ? ["var(--good)", "Speech-to-text ready"]
      : h.whisper === "error" ? ["var(--critical)", "Speech-to-text error"]
      : ["var(--warning)", "Speech-to-text loading"];
    const o = !h.ollama.running ? ["var(--critical)", "AI coach: Ollama not running"]
      : !h.ollama.model_ready ? ["var(--warning)", `AI coach: model ${h.ollama_model} missing`]
      : ["var(--good)", "AI coach ready"];
    $("#health").innerHTML = [w, o].map(([c, t]) => `<span><span class="dot" style="background:${c}"></span>${esc(t)}</span>`).join("");
    ok = h.whisper === "ready" && h.ollama.model_ready;
  } catch {
    $("#health").innerHTML = `<span><span class="dot" style="background:var(--critical)"></span>Server not reachable</span>`;
  }
  setTimeout(health, ok ? 30000 : 4000);
}

/* ---------------- remembered settings (survive refresh / restart) ---------------- */
const SETTING_IDS = ["prep", "speak", "rounds", "rprep", "rspeak", "tts", "bells", "cues"];
function saveSettings() {
  const s = { mode, category };
  SETTING_IDS.forEach((id) => { const el = $("#" + id); s[id] = el.type === "checkbox" ? el.checked : el.value; });
  localStorage.setItem("settings", JSON.stringify(s));
}
function restoreSettings() {
  let s;
  try { s = JSON.parse(localStorage.getItem("settings") || "null"); } catch { s = null; }
  if (!s) return;
  SETTING_IDS.forEach((id) => {
    const el = $("#" + id);
    if (s[id] === undefined) return;
    if (el.type === "checkbox") el.checked = s[id];
    else if ([...el.options].some((o) => o.value === String(s[id]))) el.value = s[id];
  });
  if (s.mode) selectMode(s.mode, false);
  if (s.category !== undefined) category = s.category;
}
SETTING_IDS.forEach((id) => $("#" + id).addEventListener("change", saveSettings));

// Warn before a refresh/close would throw away a speech in progress
window.addEventListener("beforeunload", (e) => {
  if (run && !run.cancelled && (run.phase === "prep" || run.phase === "speak" || run.phase === "intro")) {
    e.preventDefault();
    e.returnValue = "";
  }
});

/* ---------------- home ---------------- */
function selectMode(m, save = true) {
  mode = m;
  document.querySelectorAll(".mtab").forEach((x) => { x.classList.toggle("selected", x.dataset.mode === m); x.setAttribute("aria-checked", x.dataset.mode === m); });
  $("#set-lecturette").classList.toggle("hidden", mode !== "lecturette");
  $("#set-rapid").classList.toggle("hidden", mode !== "rapid");
  $("#startBtn").innerHTML = icon('<polygon points="6 4 20 12 6 20 6 4"/>', 18, 2.5) + (mode === "rapid" ? " Start rapid fire" : " Get my topic");
  if (save) { saveSettings(); updateEstimate(); }
}
document.querySelectorAll(".mtab").forEach((b) => b.addEventListener("click", () => selectMode(b.dataset.mode)));
["#speak", "#rspeak", "#rounds"].forEach((s) => $(s).addEventListener("change", updateEstimate));

async function updateEstimate() {
  const target = mode === "rapid" ? +$("#rspeak").value : +$("#speak").value;
  try {
    const e = await api(`/api/estimate?target_sec=${target}&mode=${mode}`);
    const t = `~${Math.max(1, Math.round(e.seconds / 60))} min`;
    $("#estNote").textContent = mode === "rapid" ? `Report ${t} per round` : `Report ready ${t} after speaking`;
    $("#estNote").title = mode === "rapid"
      ? `Each round's report takes about ${fmtDur(e.seconds)}. Rounds are analysed one after another.`
      : `Your full report will be ready about ${fmtDur(e.seconds)} after you finish speaking.`;
  } catch { $("#estNote").textContent = ""; }
}

async function loadCategories() {
  const data = await api("/api/categories");
  const box = $("#cats");
  const opts = [["", "Random: any category"], ["__frequent__", `★ Most asked in SSB${data.frequent_count ? ` (${data.frequent_count} topics)` : ""}`], ...data.categories.map((c) => [c, c])];
  if (!opts.some(([v]) => v === category)) category = "";
  box.innerHTML = opts.map(([v, l]) => `<button class="chip${v === category ? " selected" : ""}" data-c="${esc(v)}" role="radio" aria-checked="${v === category}"
    style="--c:${v ? catColor(v) : "#64748b"}"><span class="cdot"${v ? "" : ' style="background:conic-gradient(#3b82f6,#ec4899,#f59e0b,#10b981,#3b82f6)"'}></span>${esc(l)}</button>`).join("");
  box.querySelectorAll(".chip").forEach((ch) =>
    ch.addEventListener("click", () => {
      category = ch.dataset.c;
      box.querySelectorAll(".chip").forEach((x) => { x.classList.toggle("selected", x === ch); x.setAttribute("aria-checked", x === ch); });
      saveSettings();
    })
  );
}

function streakDays(sessions) {
  const days = new Set(sessions.map((s) => s.created_at.slice(0, 10)));
  let n = 0;
  const d = new Date();
  if (!days.has(d.toISOString().slice(0, 10))) d.setDate(d.getDate() - 1); // streak alive if practised yesterday
  while (days.has(new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

async function loadHome() {
  updateEstimate();
  let data = [];
  try { data = await api("/api/progress"); } catch { return; }
  const last = data[data.length - 1];
  const streak = streakDays(data);
  const stat = (v, l) => `<div class="sb-stat"><div class="v">${v}</div><div class="l">${l}</div></div>`;
  $("#homeKpis").innerHTML = stat(`<span data-count="${streak}">0</span><small> ${streak === 1 ? "day" : "days"}</small>`, "streak") +
    stat(last ? `<span data-count="${Math.round(last.overall)}">0</span>` : "–", "last score");
  Charts.countUp($("#homeKpis"));
  const h = new Date().getHours();
  $("#greet").textContent = data.length ? (h < 12 ? "Good morning!" : h < 17 ? "Good afternoon!" : "Good evening!") : "Welcome!";
  $("#greetSub").textContent = data.length ? "Ready for today's lecturette?" : "Let's do your first lecturette.";

  // rank + XP
  const r = await refreshRank(data);
  $("#rankBlock").innerHTML = `${insignia(r.i, 42)}<div style="flex:1;min-width:0">
      <div class="sb-cap">${esc(r.name)}</div>
      <div class="xpbar"><div style="width:0" data-w="${(r.frac * 100).toFixed(1)}"></div></div>
      <div class="sb-small">${r.next ? `${r.toNext} XP to ${esc(r.next)}` : "Highest rank reached"}</div></div>`;
  requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll("#rankBlock .xpbar div").forEach((d) => (d.style.width = d.dataset.w + "%"))));

  // badges: the next ones to earn (all earned → show the latest)
  const got = earnedBadges(data);
  const todo = BADGES.filter((b) => !got.has(b.id));
  $("#badgeCount").textContent = `${got.size} of ${BADGES.length} badges earned`;
  $("#badges").innerHTML = (todo.length ? todo.slice(0, 4).map((b) => badgeHTML(b, true).replace('class="badge"', 'class="badge todo"'))
    : BADGES.slice(-4).map((b) => badgeHTML(b, true))).join("");

  homeData = data;
  renderGoal();
  renderCalendar();

  if (!data.length) return;
  const recent = data.slice(-5);
  const avgs = Object.keys(LABELS).map((k) => ({ k, v: mean(recent.map((s) => s.scores[k]).filter((v) => v != null)) }))
    .filter((r) => r.v != null).sort((a, b) => a.v - b.v).slice(0, 3);
  $("#focusList").innerHTML = avgs.map((r) => `<div class="focus-item"><div class="fscore" style="background:${scoreGrad(r.v * 10)}">${icon(IC[r.k], 15)}<b>${r.v.toFixed(1)}</b></div>
    <div><div class="t">${LABELS[r.k]}</div><div class="x">${esc(DRILLS[r.k])}</div></div></div>`).join("");
}

/* ---------------- daily goal (speaking minutes) + practice calendar ---------------- */
let homeData = [];
let calMonth = null; // Date set to the 1st of the month on show
const localDay = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const GOALS = [3, 6, 9, 15];
const getGoal = () => +(localStorage.getItem("goalMin") || 6);
function minutesByDay(data) {
  const m = {};
  data.forEach((s) => {
    const k = localDay(s.created_at);
    const d = (m[k] = m[k] || { min: 0, list: [] });
    d.min += (s.speech_end || s.target_sec || 0) / 60;
    d.list.push(s);
  });
  return m;
}
function renderGoal() {
  const goal = getGoal(), today = minutesByDay(homeData)[localDay(new Date())] || { min: 0, list: [] };
  const done = Math.round(today.min * 10) / 10, f = Math.min(1, done / goal), C = 2 * Math.PI * 24;
  $("#goalCard").innerHTML = `<svg viewBox="0 0 60 60" width="44" height="44" style="transform:rotate(-90deg);flex:none" aria-hidden="true">
      <circle cx="30" cy="30" r="24" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="8"/>
      <circle class="ring-arc" cx="30" cy="30" r="24" fill="none" stroke="${f >= 1 ? "#6ee7b7" : "#fde68a"}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}" data-off="${C * (1 - f)}"/></svg>
    <div style="min-width:0"><div class="sb-cap">${f >= 1 ? "Goal reached ✓" : `${done} / ${goal} min`}</div>
      <div class="sb-small">today's goal ·
        <select id="goalSel" title="Change daily goal" aria-label="Daily speaking goal">${GOALS.map((g) => `<option value="${g}"${g === goal ? " selected" : ""}>${g} min</option>`).join("")}</select></div></div>`;
  Charts.animateRings($("#goalCard"));
  $("#goalSel").onchange = (e) => { localStorage.setItem("goalMin", e.target.value); renderGoal(); renderCalendar(); };
}
function renderCalendar() {
  const byDay = minutesByDay(homeData), goal = getGoal();
  const now = new Date();
  if (!calMonth) calMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const y = calMonth.getFullYear(), mo = calMonth.getMonth();
  const first = new Date(y, mo, 1), days = new Date(y, mo + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // Monday first
  const monthDays = Object.entries(byDay).filter(([k]) => k.startsWith(`${y}-${String(mo + 1).padStart(2, "0")}`));
  const practised = monthDays.length, met = monthDays.filter(([, d]) => d.min >= goal).length;
  const totalMin = Math.round(monthDays.reduce((a, [, d]) => a + d.min, 0));
  let cells = "";
  for (let i = 0; i < lead; i++) cells += `<div class="cal-d empty"></div>`;
  for (let d = 1; d <= days; d++) {
    const key = `${y}-${String(mo + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`, info = byDay[key];
    const lvl = !info ? 0 : info.min >= goal ? 4 : info.min >= goal * 0.66 ? 3 : info.min >= goal * 0.33 ? 2 : 1;
    const isToday = key === localDay(now);
    cells += `<button class="cal-d l${lvl}${isToday ? " today" : ""}" data-k="${key}" ${info ? "" : "disabled"}
      title="${info ? `${info.list.length} speech${info.list.length > 1 ? "es" : ""} · ${Math.round(info.min)} min` : "No practice"}">
      <span class="dn">${d}</span>${info ? `<span class="dm">${info.min >= goal ? "★" : Math.round(info.min) + "m"}</span>` : ""}</button>`;
  }
  const label = first.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  $("#calCard").innerHTML = `<div class="card-head"><div class="card-title"><div class="chip-ic" style="background:var(--g-cyan)">${icon('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>', 17)}</div><h2>Practice calendar</h2></div>
      <div class="cal-nav"><button class="btn ghost small" id="calPrev" aria-label="Previous month">‹</button><b>${label}</b><button class="btn ghost small" id="calNext" aria-label="Next month">›</button></div></div>
    <div class="cal-wrap"><div>
      <div class="cal-grid cal-head">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => `<div>${d}</div>`).join("")}</div>
      <div class="cal-grid">${cells}</div>
      <div class="legend" style="margin-top:10px"><span>Less</span>${[1, 2, 3, 4].map((l) => `<span class="cal-sw l${l}"></span>`).join("")}<span>More</span><span style="margin-left:10px">★ daily goal reached</span></div></div>
      <div class="cal-side">
        <div class="cal-stat"><b>${practised}</b><span>days practised</span></div>
        <div class="cal-stat"><b>${met}</b><span>days goal reached</span></div>
        <div class="cal-stat"><b>${totalMin}</b><span>minutes spoken</span></div>
        <div id="calDay" class="cal-day note">Click a day to see its speeches.</div>
      </div></div>`;
  $("#calPrev").onclick = () => { calMonth = new Date(y, mo - 1, 1); renderCalendar(); };
  $("#calNext").onclick = () => { calMonth = new Date(y, mo + 1, 1); renderCalendar(); };
  $("#calNext").disabled = y === now.getFullYear() && mo === now.getMonth();
  document.querySelectorAll("#calCard .cal-d[data-k]").forEach((b) => b.addEventListener("click", () => {
    const info = byDay[b.dataset.k];
    if (!info) return;
    document.querySelectorAll("#calCard .cal-d.sel").forEach((x) => x.classList.remove("sel"));
    b.classList.add("sel");
    $("#calDay").innerHTML = `<b>${new Date(b.dataset.k + "T12:00").toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" })}</b>` +
      info.list.map((s) => `<a class="cal-item" onclick="openReport(${s.id})"><span class="score-chip" style="background:${scoreGrad(s.overall)}">${Math.round(s.overall)}</span><span>${esc(s.topic)}</span></a>`).join("");
  }));
}

/* ---------------- audio helpers ---------------- */
async function ensureMic() {
  if (stream && stream.active) return;
  stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: false, channelCount: 1 },
  });
  audioCtx = audioCtx || new AudioContext();
  if (audioCtx.state === "suspended") await audioCtx.resume();
  const src = audioCtx.createMediaStreamSource(stream);
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 1024;
  analyser.smoothingTimeConstant = 0.72;
  src.connect(analyser);
  const tbuf = new Float32Array(analyser.fftSize), fbuf = new Uint8Array(analyser.frequencyBinCount);
  const cv = $("#wave"), cx = cv.getContext("2d"), W = cv.width, H = cv.height, N = 56;
  const grad = cx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, "#22d3ee"); grad.addColorStop(0.5, "#8b5cf6"); grad.addColorStop(1, "#ec4899");
  const levels = new Float32Array(N);
  let lastT = performance.now();
  const loop = (t) => {
    const dt = Math.min(0.1, ((t || performance.now()) - lastT) / 1000);
    lastT = t || performance.now();
    analyser.getFloatTimeDomainData(tbuf);
    analyser.getByteFrequencyData(fbuf);
    let sum = 0;
    for (const v of tbuf) sum += v * v;
    const rms = Math.sqrt(sum / tbuf.length);
    voiceWatch(rms, dt);
    // mirrored frequency bars (speech band ~80 Hz – 5 kHz), centre = low frequencies
    cx.clearRect(0, 0, W, H);
    const speaking = run && run.phase === "speak";
    cx.globalAlpha = speaking ? 1 : 0.45;
    cx.fillStyle = grad;
    const half = N / 2, bw = W / N, maxBin = Math.floor(fbuf.length * 0.45);
    for (let i = 0; i < half; i++) {
      const bin = 2 + Math.floor(Math.pow(i / half, 1.6) * maxBin);
      const v = fbuf[bin] / 255;
      const k = half - 1 - i;
      levels[k] += (v - levels[k]) * 0.5;
      levels[N - 1 - k] = levels[k];
    }
    for (let i = 0; i < N; i++) {
      const h = Math.max(6, levels[i] * (H - 8));
      const x = i * bw + bw * 0.18, w = bw * 0.64;
      cx.beginPath();
      cx.roundRect ? cx.roundRect(x, (H - h) / 2, w, h, w / 2) : cx.rect(x, (H - h) / 2, w, h);
      cx.fill();
    }
    cx.globalAlpha = 1;
    meterRAF = requestAnimationFrame(loop);
  };
  cancelAnimationFrame(meterRAF);
  loop();
}

/* live coaching while speaking: "speak up" if quiet, "keep going" if a long silence */
const vw = { quiet: 0, silent: 0, shown: "", hideAt: 0 };
function voiceWatch(rms, dt) {
  const el = $("#nudge");
  if (!run || run.phase !== "speak") { if (vw.shown) { el.textContent = ""; vw.shown = ""; } vw.quiet = vw.silent = 0; return; }
  const elapsed = run.speakSec - (run.left ?? run.speakSec);
  if (rms < 0.006) { vw.silent += dt; }
  else { vw.silent = 0; vw.quiet = rms < 0.02 ? vw.quiet + dt : Math.max(0, vw.quiet - dt * 2); }
  const now = performance.now();
  let msg = "";
  if (elapsed > 5 && vw.silent > 4) msg = "Keep going: a pause longer than 4 seconds sounds like you have lost the thread.";
  else if (vw.quiet > 4) msg = "Speak up! Project your voice to the back of the room.";
  if (msg) { vw.hideAt = now + 2500; if (msg !== vw.shown) { el.textContent = msg; vw.shown = msg; } }
  else if (vw.shown && now > vw.hideAt) { el.textContent = ""; vw.shown = ""; }
}

/* structure guide: Opening → three points → Conclusion, timed to the speaking length */
function buildCues(total) {
  const segs = total >= 120
    ? [["Opening", 20], ["Point 1", (total - 45) / 3], ["Point 2", (total - 45) / 3], ["Point 3", (total - 45) / 3], ["Conclusion", 25]]
    : [["Opening", total * 0.2], ["Main point", total * 0.6], ["Close", total * 0.2]];
  let acc = 0;
  run.cues = segs.map(([n, d]) => { const c = { n, s: acc, e: acc + d }; acc += d; return c; });
  $("#cueBar").innerHTML = run.cues.map((c) => `<div class="cue-seg" style="--w:${(c.e - c.s).toFixed(1)}">${c.n}<span class="cue-t">${fmtTime(c.s)}</span></div>`).join("");
  $("#cueBar").classList.toggle("hidden", !$("#cues").checked);
}
function updateCues(elapsed) {
  if (!run || !run.cues) return;
  const segs = $("#cueBar").children;
  run.cues.forEach((c, i) => segs[i] && (segs[i].className = "cue-seg" + (elapsed >= c.e ? " done" : elapsed >= c.s ? " on" : "")));
}
function releaseMic() {
  cancelAnimationFrame(meterRAF);
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
}
function beep(times = 1, freq = 880) {
  if (!audioCtx) return;
  for (let i = 0; i < times; i++) {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain(), t0 = audioCtx.currentTime + i * 0.35;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.3, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
    o.connect(g).connect(audioCtx.destination);
    o.start(t0); o.stop(t0 + 0.3);
  }
}
function speakText(text) {
  return new Promise((resolve) => {
    if (!$("#tts").checked || !window.speechSynthesis) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    const voices = speechSynthesis.getVoices();
    u.voice = voices.find((v) => v.lang === "en-IN") || voices.find((v) => v.lang === "en-GB") || voices.find((v) => v.lang.startsWith("en")) || null;
    u.rate = 0.95;
    let done = false;
    const fin = () => { if (!done) { done = true; resolve(); } };
    u.onend = fin; u.onerror = fin;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
    setTimeout(fin, 4000 + text.length * 90);
  });
}
function countdown(sec, onTick, onDone) {
  clearInterval(timerInt);
  const end = performance.now() + sec * 1000;
  const tick = () => {
    const left = Math.max(0, (end - performance.now()) / 1000);
    onTick(left);
    if (left <= 0) { clearInterval(timerInt); onDone(); }
  };
  tick();
  timerInt = setInterval(tick, 200);
}

/* ---------------- practice flow ---------------- */
const RING_C = 2 * Math.PI * 54;
function setRing(frac, cls) {
  $("#ringFg").style.strokeDashoffset = RING_C * (1 - Math.max(0, Math.min(1, frac)));
  $("#ring").className = "ring-wrap " + (cls || "");
}
function setPhase(p) {
  $("#pillTopic").className = "pill" + (p === "topic" ? " on" : "");
  $("#pillPrep").className = "pill" + (p === "prep" ? " on" : "");
  $("#pillSpeak").className = "pill" + (p === "speak" ? " on speak" : "");
}

$("#startBtn").addEventListener("click", () => startRun());
$("#factBtn").addEventListener("click", () => run && run.topic && openFactCard(run.topic.topic, run.topic.category, { readOnly: true }));

/* practise one chosen topic (from the Topic Library, a fact card or "Re-attempt") */
function practiseTopic(topic, category) {
  if (run && !run.cancelled) return alert("Finish or cancel the current speech first.");
  const dlg = $("#factDlg");
  if (dlg.open) dlg.close();
  selectMode("lecturette", false);
  startRun({ topic, category: category || "" });
}
$("#skipPrep").addEventListener("click", () => run && run.phase === "prep" && startSpeaking());
$("#finishBtn").addEventListener("click", () => run && run.phase === "speak" && finishSpeech());
$("#cancelBtn").addEventListener("click", cancelRun);

async function startRun(fixed = null) {
  try { await ensureMic(); } catch (e) {
    alert("Microphone access is needed. Allow the microphone in your browser and try again.");
    return;
  }
  const rapid = !fixed && mode === "rapid";
  run = {
    mode, rapid, round: 0,
    rounds: rapid ? +$("#rounds").value : 1,
    prepSec: rapid ? +$("#rprep").value : +$("#prep").value,
    speakSec: rapid ? +$("#rspeak").value : +$("#speak").value,
    setId: rapid ? (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())) : "",
    used: [], uploads: [], cancelled: false, phase: "", fixed,
  };
  if (fixed) run.mode = "lecturette";
  go("practice");
  nextRound();
}

async function nextRound() {
  run.round++;
  run.phase = "intro";
  const t = run.fixed ? { ...run.fixed } : await api(`/api/topic?category=${enc(category)}&rapid=${run.rapid}&exclude=${enc(run.used.join("||"))}`);
  if (run.cancelled) return;
  // offer the saved fact card (if one exists) during preparation
  $("#factBtn").classList.add("hidden");
  api(`/api/facts/card?topic=${enc(t.topic)}`).then((f) => { if (f.card && run && run.topic === t && run.phase !== "speak") $("#factBtn").classList.remove("hidden"); }).catch(() => {});
  run.topic = t;
  run.used.push(t.topic);
  $("#roundLabel").textContent = run.rapid ? `Round ${run.round} of ${run.rounds}` : "";
  setPhase("topic");
  $("#topicText").textContent = t.topic;
  $("#topicCat").textContent = t.category + (t.frequent ? ` · ★ frequently asked (listed by ${t.source_groups} independent SSB sources)` : "");
  $("#timer").textContent = fmtTime(run.prepSec);
  $("#timerSub").textContent = "preparation";
  setRing(1, "");
  $("#notes").value = "";
  $("#notes").readOnly = false;
  $("#notes").classList.toggle("hidden", run.rapid && run.prepSec < 30);
  $("#cueBar").classList.add("hidden");
  $("#nudge").textContent = "";
  $("#topicCat").style.setProperty("--cc", catColor(t.category));
  $("#skipPrep").classList.remove("hidden");
  $("#finishBtn").classList.add("hidden");
  await speakText(`${run.rapid ? "" : "Your topic is: "}${t.topic}`);
  if (run.cancelled) return;
  startPrep();
}

function startPrep() {
  run.phase = "prep";
  setPhase("prep");
  $("#timerSub").textContent = "to prepare";
  countdown(run.prepSec, (left) => {
    $("#timer").textContent = fmtTime(Math.ceil(left));
    setRing(left / run.prepSec, left <= 10 ? "warn" : "");
  }, startSpeaking);
}

function startSpeaking() {
  if (!run || run.cancelled) return;
  clearInterval(timerInt);
  run.phase = "speak";
  beep(1, 660);
  setPhase("speak");
  $("#timerSub").textContent = "speaking time left";
  $("#skipPrep").classList.add("hidden");
  $("#factBtn").classList.add("hidden");
  if ($("#factDlg").open) $("#factDlg").close();
  $("#finishBtn").classList.remove("hidden");
  $("#notes").readOnly = true;
  chunks = [];
  const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "";
  recorder = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 64000 } : undefined);
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  recorder.start(1000);
  const warnAt = run.speakSec >= 120 ? 30 : 10;
  let warned = false;
  buildCues(run.speakSec);
  countdown(run.speakSec, (left) => {
    if (!run) return;
    run.left = left;
    $("#timer").textContent = fmtTime(Math.ceil(left));
    setRing(left / run.speakSec, left <= warnAt ? "speak warn" : "speak");
    updateCues(run.speakSec - left);
    if (!warned && left <= warnAt && $("#bells").checked) { warned = true; beep(1); }
  }, finishSpeech);
}

function stopRecorder() {
  return new Promise((resolve) => {
    if (!recorder || recorder.state === "inactive") return resolve(new Blob(chunks, { type: "audio/webm" }));
    recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || "audio/webm" }));
    recorder.stop();
  });
}

async function upload(blob, r, notes) {
  const fd = new FormData();
  fd.append("audio", blob, "speech.webm");
  fd.append("topic", r.topic.topic);
  fd.append("category", r.topic.category);
  fd.append("mode", r.mode);
  fd.append("target_sec", r.speakSec);
  fd.append("set_id", r.setId);
  fd.append("round_no", r.round);
  fd.append("prep_notes", notes);
  const res = await fetch("/api/sessions", { method: "POST", body: fd });
  if (!res.ok) throw new Error(await res.text());
  return (await res.json()).id;
}

async function finishSpeech() {
  if (!run || run.phase !== "speak") return;
  run.phase = "done";
  clearInterval(timerInt);
  beep(2);
  const blob = await stopRecorder();
  const r = run;
  const up = upload(blob, { ...r, topic: r.topic }, $("#notes").value).catch((e) => { alert("Upload failed: " + e.message); return null; });
  r.uploads.push(up);
  $("#cueBar").classList.add("hidden");
  if (r.rapid && r.round < r.rounds) {
    setPhase("");
    $("#timerSub").textContent = "next topic in";
    $("#finishBtn").classList.add("hidden");
    countdown(3, (left) => { $("#timer").textContent = fmtTime(Math.ceil(left)); setRing(left / 3, ""); }, () => !r.cancelled && nextRound());
    return;
  }
  releaseMic();
  run = null;
  if (r.rapid) {
    await Promise.all(r.uploads);
    openRapid(r.setId);
  } else {
    const id = await up;
    id ? openReport(id) : go("home");
  }
}

function cancelRun() {
  if (run) run.cancelled = true;
  clearInterval(timerInt);
  if (window.speechSynthesis) speechSynthesis.cancel();
  if (recorder && recorder.state !== "inactive") { recorder.onstop = null; recorder.stop(); }
  releaseMic();
  run = null;
  go("home");
}

/* ---------------- processing progress widget (shared) ---------------- */
const STEP_NAMES = { transcribe: "Transcribing speech", voice: "Analysing voice", coach: "AI coach review" };
function procHTML(s) {
  const p = s.progress;
  if (!p) {
    const msg = s.ahead ? `Waiting in queue: ${s.ahead} recording${s.ahead > 1 ? "s" : ""} ahead of yours` : "Starting…";
    return `<div class="proc" data-proc><div class="proc-top"><span class="spinner"></span><span style="flex:1">${msg}</span></div>
      <div class="pbar"><div style="width:2%"></div></div></div>`;
  }
  const steps = Object.keys(p.steps);
  const active = steps.indexOf(p.step);
  return `<div class="proc" data-proc>
    <div class="proc-top"><span><b>${STEP_NAMES[p.step] || "Working"}…</b> <span class="note">${p.pct}% done</span></span>
      <span class="eta">About ${fmtDur(p.eta)} left</span></div>
    <div class="pbar"><div style="width:${Math.max(2, p.pct)}%"></div></div>
    <div class="steps">${steps.map((st, i) => `<div class="step ${i < active ? "done" : i === active ? "active" : ""}">
      <div class="lbl">${i < active ? `<span class="up">✓</span>` : i === active ? `<span class="spinner"></span>` : `<span>○</span>`} ${STEP_NAMES[st]}</div>
      <div class="pbar thin"><div style="width:${p.steps[st]}%"></div></div></div>`).join("")}</div>
    ${p.step === "coach" ? `<div class="note" style="margin-top:10px">Your delivery scores are already below. Content scores appear when the AI finishes.</div>` : ""}
  </div>`;
}

/* ---------------- rapid summary ---------------- */
async function openRapid(setId) {
  go("rapid");
  clearTimeout(pollT);
  const load = async () => {
    const rows = await api(`/api/sets/${enc(setId)}`);
    const pending = rows.some((r) => r.status === "queued" || r.status === "processing");
    const done = rows.filter((r) => r.status === "done" && r.overall != null);
    const avg = done.length ? Math.round(done.reduce((a, r) => a + r.overall, 0) / done.length) : null;
    const inProg = rows.reduce((a, r) => a + (r.progress ? r.progress.pct / 100 : 0), 0);
    const pct = rows.length ? Math.round((100 * (done.length + inProg)) / rows.length) : 0;
    $("#rapidProg").innerHTML = pending ? `<div class="proc" style="margin:0 0 14px"><div class="proc-top"><b>Analysing rounds…</b><span class="note">${done.length} of ${rows.length} ready</span></div>
      <div class="pbar"><div style="width:${Math.max(3, Math.min(100, pct))}%"></div></div></div>` : "";
    const chip = (v) => `<span class="score-chip" style="background:${scoreGrad(v)}">${Math.round(v)}</span>`;
    $("#rapidTable").innerHTML = `<tr><th>Round</th><th>Topic</th><th>Status</th><th class="num">Score</th></tr>` +
      rows.map((r) => `<tr class="click" onclick="openReport(${r.id})"><td>${r.round_no}</td><td>${esc(r.topic)}</td>
        <td>${r.status === "done" ? "Ready" : r.status === "error" ? "Error" : r.progress ? `${STEP_NAMES[r.progress.step]} · ${r.progress.pct}%` : "Queued"}</td>
        <td class="num">${r.overall != null && r.status === "done" ? chip(r.overall) : "–"}</td></tr>`).join("") +
      (avg != null ? `<tr><td></td><td><b>Average</b></td><td></td><td class="num">${chip(avg)}</td></tr>` : "");
    if (pending) pollT = setTimeout(load, 2000);
  };
  load();
}

async function deleteSession(id, fromReport) {
  if (!confirm("Delete this session and its recording?")) return;
  await fetch(`/api/sessions/${id}`, { method: "DELETE" });
  fromReport ? go("progress") : loadProgress();
  refreshRank();
}

/* ---------------- achievements page: rank ladder + all badges ---------------- */
async function loadAchievements() {
  let data = [];
  try { data = await api("/api/progress"); } catch { return; }
  const r = rankInfo(data.reduce((a, s) => a + xpOf(s), 0));
  const got = earnedBadges(data);
  // date each badge was first earned
  const when = {};
  BADGES.forEach((b) => { for (let i = 1; i <= data.length; i++) if (b.test(data.slice(0, i))) { when[b.id] = data[i - 1].created_at; break; } });
  const best = data.length ? Math.max(...data.map(xpOf)) : 0;

  let h = `<h1>Achievements</h1><p class="sub">Every finished speech earns XP. Climb the ranks and collect all ${BADGES.length} badges.</p>
  <div class="hero-band rank-hero anim">
    <div class="rank-hero-main">${insignia(r.i, 92)}
      <div style="flex:1;min-width:0"><div class="rank-cap">Current rank</div><div class="rank-big">${esc(r.name)}</div>
        <div class="xpbar" style="height:12px"><div style="width:0" data-w="${(r.frac * 100).toFixed(1)}"></div></div>
        <div class="rank-cap"><b data-count="${r.xp}">0</b> XP${r.next ? ` · <b>${r.toNext}</b> XP to ${esc(r.next)} (about ${Math.max(1, Math.ceil(r.toNext / 80))} more speeches)` : " · highest rank reached"}</div></div></div>
    <div class="kpis" style="grid-template-columns:repeat(3,1fr);margin-top:0">
      <div class="kpi"><div class="v" data-count="${got.size}">0</div><div class="l">badges of ${BADGES.length}</div></div>
      <div class="kpi"><div class="v">${r.i + 1}<small> / ${RANKS.length}</small></div><div class="l">rank level</div></div>
      <div class="kpi"><div class="v" data-count="${best}">0</div><div class="l">best XP in one speech</div></div>
    </div>
  </div>

  <div class="card accent anim" style="--accent-g:var(--g-indigo);animation-delay:.05s">${cardHead("Rank ladder", IC.trend, "var(--g-indigo)", "Cadet to Air Chief Marshal")}
    <div class="ladder">${RANKS.map(([name, xp], i) => {
      const st = i < r.i ? "done" : i === r.i ? "here" : "locked";
      return `<div class="rung ${st}">${insignia(i, 46)}<div class="rn">${esc(name)}</div><div class="rx">${xp.toLocaleString()} XP</div>
        <div class="rs">${st === "done" ? "✓ Reached" : st === "here" ? "You are here" : `${(xp - r.xp).toLocaleString()} XP to go`}</div></div>`;
    }).join("")}</div></div>

  <div class="card accent anim" style="--accent-g:var(--g-amber);animation-delay:.1s">${cardHead("Badges", IC.star, "var(--g-amber)", `${got.size} of ${BADGES.length} earned`)}
    <div class="badges big">${[...BADGES].sort((a, b) => got.has(b.id) - got.has(a.id)).map((b) =>
      badgeHTML(b, got.has(b.id)).replace(/<\/div>$/, `<div class="bw">${got.has(b.id) ? `Earned ${fmtDate(when[b.id])}` : "Locked"}</div></div>`)).join("")}</div></div>

  <div class="card accent anim" style="--accent-g:var(--g-emerald);animation-delay:.15s">${cardHead("How to earn XP", IC.energy, "var(--g-emerald)")}
    <div class="xp-rules">
      <div><b>Your score</b><span>1 XP per point of your overall score (out of 100)</span></div>
      <div><b>+20 time bonus</b><span>Time management 9 or more: use the full time, finish strongly</span></div>
      <div><b>+15 fluency bonus</b><span>Fewer than 2 filler words per minute</span></div>
      <div><b>½ for rapid fire</b><span>Each rapid round earns half, because the rounds are short</span></div>
    </div></div>`;
  const el = $("#achievements");
  el.innerHTML = h;
  Charts.countUp(el);
  requestAnimationFrame(() => requestAnimationFrame(() => el.querySelectorAll(".xpbar div").forEach((d) => (d.style.width = d.dataset.w + "%"))));
}
rerenderers.achievements = () => loadAchievements();

refreshRank();
selectMode(mode, false);
