/* Learn: Topic Library · Fact Cards · Warm-up Drills · Vocabulary Trainer */
let learnTab = "library";
const LEARN_TABS = [
  ["library", "Topic Library", '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14z"/>', "var(--g-indigo)"],
  ["facts", "Fact Cards", '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h6"/>', "var(--g-cyan)"],
  ["drills", "Warm-up Drills", '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>', "var(--g-rose)"],
  ["vocab", "Vocabulary", '<path d="m4 15 4-10 4 10M5.5 11h5"/><path d="m14 17 3 3 5-6"/>', "var(--g-violet)"],
];

function loadLearn(tab) {
  const m = location.hash.match(/^#learn\/(\w+)/);
  learnTab = tab || (m && LEARN_TABS.some((t) => t[0] === m[1]) ? m[1] : learnTab);
  history.replaceState(null, "", `#learn/${learnTab}`);
  stopDrill();
  $("#learn").innerHTML = `<h1>Learn</h1><p class="sub">Build your knowledge, warm up your voice and grow your vocabulary between lecturettes.</p>
    <div class="learn-tabs" role="tablist">${LEARN_TABS.map(([id, name, ic, g]) =>
      `<button role="tab" aria-selected="${id === learnTab}" class="ltab${id === learnTab ? " on" : ""}" style="--tg:${g}" onclick="loadLearn('${id}')"><span class="lti">${icon(ic, 16)}</span>${name}</button>`).join("")}</div>
    <div id="learnBody"></div>`;
  ({ library: renderLibrary, facts: renderFacts, drills: renderDrills, vocab: renderVocab })[learnTab]();
}

/* =========================================================== TOPIC LIBRARY */
const lib = { q: "", cat: "", filter: "all", limit: 48, cache: null };

async function renderLibrary() {
  const body = $("#learnBody");
  body.innerHTML = `<div class="empty"><span class="spinner" style="display:inline-block"></span> Loading topics…</div>`;
  let topics, data, facts;
  try { [topics, data, facts] = await Promise.all([api("/api/topics/all"), api("/api/progress"), api("/api/facts")]); }
  catch { body.innerHTML = `<div class="empty">Could not load topics. Is the coach running?</div>`; return; }
  const att = {};
  data.forEach((s) => { const k = s.topic.trim().toLowerCase(); (att[k] = att[k] || []).push(s); });
  const cards = new Set(facts.cards.map((c) => c.topic.trim().toLowerCase()));
  lib.cache = { topics, att, cards };
  const cats = [...new Set(topics.map((t) => t.category))];
  const done = topics.filter((t) => att[t.topic.toLowerCase()]).length;
  const freq = topics.filter((t) => t.frequent).length;
  const freqDone = topics.filter((t) => t.frequent && att[t.topic.toLowerCase()]).length;
  body.innerHTML = `
    <div class="tiles" style="grid-template-columns:repeat(4,1fr)">
      <div class="tile t-indigo"><div class="v">${topics.length}</div><div class="l">topics in the library</div><div class="ic">${icon(IC.vocabulary, 34, 2)}</div></div>
      <div class="tile t-emerald"><div class="v">${done}</div><div class="l">topics you have spoken on</div><div class="ic">${icon(IC.confidence, 34, 2)}</div></div>
      <div class="tile t-amber"><div class="v">${freqDone}<small style="font-size:15px;opacity:.85"> / ${freq}</small></div><div class="l">most-asked topics covered</div><div class="ic">${icon(IC.star, 34, 2)}</div></div>
      <div class="tile t-cyan"><div class="v">${cards.size}</div><div class="l">fact cards written</div><div class="ic">${icon(IC.facts, 34, 2)}</div></div>
    </div>
    <div class="filter-row">
      <label style="flex:1;min-width:220px">Search <input id="libQ" type="search" placeholder="Search 426 topics…" value="${esc(lib.q)}" style="flex:1"></label>
      <span class="seg" id="libF">${[["all", "All"], ["todo", "Not done"], ["done", "Done"], ["frequent", "★ Most asked"]].map(([v, l]) =>
        `<button class="${lib.filter === v ? "on" : ""}" data-f="${v}">${l}</button>`).join("")}</span>
      <span class="note" id="libCount"></span>
    </div>
    <div class="chips lib-chips" id="libCats">${[["", "All categories"], ...cats.map((c) => [c, c])].map(([v, l]) =>
      `<button class="chip${lib.cat === v ? " selected" : ""}" data-c="${esc(v)}" style="--c:${v ? catColor(v) : "#64748b"}"><span class="cdot"></span>${esc(l)}</button>`).join("")}</div>
    <div class="topic-grid" id="libList"></div>
    <div style="text-align:center;margin-top:16px"><button class="btn ghost hidden" id="libMore">Show more topics</button></div>`;
  $("#libQ").addEventListener("input", (e) => { lib.q = e.target.value; lib.limit = 48; drawLibList(); });
  $("#libF").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    lib.filter = b.dataset.f; lib.limit = 48;
    $("#libF").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    drawLibList();
  });
  $("#libCats").addEventListener("click", (e) => {
    const b = e.target.closest(".chip"); if (!b) return;
    lib.cat = b.dataset.c; lib.limit = 48;
    $("#libCats").querySelectorAll(".chip").forEach((x) => x.classList.toggle("selected", x === b));
    drawLibList();
  });
  $("#libMore").onclick = () => { lib.limit += 48; drawLibList(); };
  drawLibList();
}

function drawLibList() {
  const { topics, att, cards } = lib.cache;
  const q = lib.q.toLowerCase().trim();
  let list = topics.filter((t) => (!lib.cat || t.category === lib.cat) && (!q || t.topic.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)));
  if (lib.filter === "todo") list = list.filter((t) => !att[t.topic.toLowerCase()]);
  if (lib.filter === "done") list = list.filter((t) => att[t.topic.toLowerCase()]);
  if (lib.filter === "frequent") list = list.filter((t) => t.frequent).sort((a, b) => b.source_groups - a.source_groups);
  $("#libCount").textContent = `${list.length} topic${list.length === 1 ? "" : "s"}`;
  const shown = list.slice(0, lib.limit);
  $("#libList").innerHTML = shown.map((t, i) => {
    const a = att[t.topic.toLowerCase()];
    const best = a ? Math.max(...a.map((s) => s.overall)) : null;
    const hasCard = cards.has(t.topic.toLowerCase());
    return `<div class="tcard" style="--cc:${catColor(t.category)}">
      <div class="tc-top"><span class="cat-tag">${esc(t.category)}</span>${t.frequent ? `<span class="star-tag" title="Listed by ${t.source_groups} independent SSB sources">★ Most asked</span>` : ""}</div>
      <div class="tc-t">${esc(t.topic)}</div>
      <div class="tc-st">${a ? `<span class="score-chip" style="background:${scoreGrad(best)}">${Math.round(best)}</span> best · ${a.length} attempt${a.length > 1 ? "s" : ""}` : `<span class="note">Not attempted yet</span>`}</div>
      <div class="tc-act">
        <button class="btn small" data-i="${i}" data-act="go">${icon('<polygon points="6 4 20 12 6 20 6 4"/>', 13, 2.6)} Practise</button>
        <button class="btn small ghost" data-i="${i}" data-act="card">${hasCard ? "Fact card" : "Get fact card"}</button>
        ${a ? `<button class="btn small ghost" data-i="${i}" data-act="last" title="Open your latest report on this topic">Report</button>` : ""}
      </div></div>`;
  }).join("") || `<div class="card empty" style="grid-column:1/-1">No topics match. Try another search or category.</div>`;
  $("#libMore").classList.toggle("hidden", list.length <= lib.limit);
  $("#libList").onclick = (e) => {
    const b = e.target.closest("button[data-act]"); if (!b) return;
    const t = shown[+b.dataset.i];
    if (b.dataset.act === "go") practiseTopic(t.topic, t.category);
    if (b.dataset.act === "card") openFactCard(t.topic, t.category, { create: true });
    if (b.dataset.act === "last") { const a = att[t.topic.toLowerCase()]; openReport(a[a.length - 1].id); }
  };
}

/* =========================================================== FACT CARDS */
let factPoll = null, factsListPoll = null;

async function renderFacts() {
  const body = $("#learnBody");
  let facts, topics;
  try { [facts, topics] = await Promise.all([api("/api/facts"), api("/api/topics/all")]); }
  catch { body.innerHTML = `<div class="empty">Could not load fact cards.</div>`; return; }
  const have = new Set(facts.cards.map((c) => c.topic.trim().toLowerCase()));
  const suggest = topics.filter((t) => t.frequent && !have.has(t.topic.toLowerCase())).sort((a, b) => b.source_groups - a.source_groups).slice(0, 10);
  const catOf = Object.fromEntries(topics.map((t) => [t.topic.toLowerCase(), t.category]));
  body.innerHTML = `
    <div class="card accent" style="--accent-g:var(--g-cyan)">${cardHead("Write a fact card", IC.facts, "var(--g-cyan)", "the local AI writes it in about 2 minutes")}
      <div class="fc-new"><input id="fcTopic" list="fcTopics" placeholder="Type any topic, or pick one from the list…" autocomplete="off">
        <datalist id="fcTopics">${topics.map((t) => `<option value="${esc(t.topic)}">`).join("")}</datalist>
        <button class="btn" id="fcGo">${icon('<path d="M12 5v14M5 12h14"/>', 15, 2.6)} Write fact card</button></div>
      <p class="note" style="margin:10px 0 0">Each card has an overview, key points, facts and examples, both sides of the argument, power words, and an opening and closing line.
        Written by a small local AI: check names and numbers before using them in your test.</p>
      ${facts.pending.length ? `<div class="fc-pending">${facts.pending.map((p) => `<button class="chip" style="--c:${catColor(p.category)}" data-t="${esc(p.topic)}" data-c="${esc(p.category)}"><span class="spinner"></span>${esc(p.topic)}: being written</button>`).join("")}</div>` : ""}
    </div>
    ${suggest.length ? `<div class="section-h"><div class="chip-ic" style="background:var(--g-amber)">${icon(IC.star, 17)}</div><h2>Suggested: most asked topics</h2><span class="note">click to write a card</span></div>
      <div class="chips" id="fcSuggest">${suggest.map((t) => `<button class="chip" style="--c:${catColor(t.category)}" data-t="${esc(t.topic)}" data-c="${esc(t.category)}"><span class="cdot"></span>${esc(t.topic)}</button>`).join("")}</div>` : ""}
    <div class="section-h"><div class="chip-ic" style="background:var(--g-indigo)">${icon(PATH.note, 17)}</div><h2>Your fact cards</h2><span class="note">${facts.cards.length} saved</span></div>
    <div class="fc-grid" id="fcGrid">${facts.cards.map((c) => `<button class="fc-item" style="--cc:${catColor(c.category)}" data-t="${esc(c.topic)}" data-c="${esc(c.category)}">
        <span class="cat-tag">${esc(c.category || "Topic")}</span><span class="fc-t">${esc(c.topic)}</span><span class="note">Written ${fmtDate(c.created_at)}</span></button>`).join("")
      || `<div class="card empty" style="grid-column:1/-1">No fact cards yet. Write one above, or click “Get fact card” on any topic in the Topic Library.</div>`}</div>`;
  const go = () => {
    const t = $("#fcTopic").value.trim();
    if (!t) return $("#fcTopic").focus();
    openFactCard(t, catOf[t.toLowerCase()] || "", { create: true });
  };
  $("#fcGo").onclick = go;
  $("#fcTopic").addEventListener("keydown", (e) => e.key === "Enter" && go());
  body.querySelectorAll("[data-t]").forEach((b) => b.addEventListener("click", () => openFactCard(b.dataset.t, b.dataset.c, { create: true })));
  clearTimeout(factsListPoll);
  if (facts.pending.length) factsListPoll = setTimeout(() => currentView === "learn" && learnTab === "facts" && !$("#factDlg").open && renderFacts(), 4000);
}

async function openFactCard(topic, category, opts = {}) {
  const dlg = $("#factDlg");
  if (!dlg.open) dlg.showModal();
  clearTimeout(factPoll);
  const head = `<div class="fd-head" style="--cc:${catColor(category)}"><div style="min-width:0">${category ? `<span class="cat-tag">${esc(category)}</span>` : ""}<h2>${esc(topic)}</h2></div>
    <button class="fd-x" onclick="closeFactCard()" aria-label="Close">×</button></div>`;
  let r;
  try { r = await api(`/api/facts/card?topic=${enc(topic)}`); } catch { $("#factBody").innerHTML = head + `<div class="fd-body empty">Could not reach the coach.</div>`; return; }
  if (!dlg.open) return;
  if (r.card) {
    $("#factBody").innerHTML = head + factCardHTML(r.card.content) + `<div class="fd-foot">
      ${opts.readOnly ? `<button class="btn" onclick="closeFactCard()">Back to preparation</button>` : `
      <button class="btn" onclick="practiseTopic(${esc(JSON.stringify(topic))}, ${esc(JSON.stringify(category || ""))})">${icon('<polygon points="6 4 20 12 6 20 6 4"/>', 14, 2.6)} Practise this topic</button>
      <button class="btn ghost" onclick="regenFact(${esc(JSON.stringify(topic))}, ${esc(JSON.stringify(category || ""))})">Write a new version</button>
      <button class="btn danger" onclick="deleteFact(${esc(JSON.stringify(topic))})">Delete</button>`}
      <span class="note" style="margin-left:auto">Written ${fmtDateTime(r.card.created_at)} · check facts before using them</span></div>`;
    return;
  }
  if (r.running) {
    const p = r.progress;
    $("#factBody").innerHTML = head + `<div class="fd-body"><div class="proc"><div class="proc-top"><span><span class="spinner" style="display:inline-block;vertical-align:-2px"></span>
        <b> ${p ? "The AI is writing your fact card…" : r.ahead ? `Waiting: the AI is finishing ${r.ahead} other job${r.ahead > 1 ? "s" : ""} first` : "Starting…"}</b></span>
        ${p ? `<span class="eta">About ${fmtDur(p.eta)} left</span>` : ""}</div>
        <div class="pbar"><div style="width:${p ? Math.max(3, p.pct) : 2}%"></div></div></div>
        <p class="note" style="margin-top:12px">You can close this window. The card keeps being written and will be saved under Learn → Fact Cards.</p></div>`;
    factPoll = setTimeout(() => dlg.open && openFactCard(topic, category, opts), 1500);
    return;
  }
  if (opts.create && !r.error) {
    const fd = new FormData();
    fd.append("topic", topic); fd.append("category", category || "");
    await fetch("/api/facts", { method: "POST", body: fd });
    return openFactCard(topic, category, { ...opts, create: false });
  }
  $("#factBody").innerHTML = head + `<div class="fd-body">${r.error ? `<div class="proc err">${esc(r.error)}</div>` : `<div class="empty">No fact card for this topic yet.</div>`}</div>
    <div class="fd-foot">${opts.readOnly ? "" : `<button class="btn" onclick="regenFact(${esc(JSON.stringify(topic))}, ${esc(JSON.stringify(category || ""))})">Write fact card</button>`}
      <button class="btn ghost" onclick="closeFactCard()">Close</button></div>`;
}

function factCardHTML(c) {
  const li = (a) => (a || []).map((x) => `<li><span>${esc(x)}</span></li>`).join("");
  return `<div class="fd-body">
    <div class="fd-warn">${icon('<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>', 18)}
      <span><b>Verify before you use it.</b> This card was written by a small offline AI, which can mix up facts, dates and numbers.
      Use it for ideas and structure, and check facts in a newspaper or on an official website.</span></div>
    <p class="fd-over">${esc(c.overview)}</p>
    <div class="grid2" style="margin-bottom:14px">
      <div class="fd-box"><h4>${icon(IC.structure, 14)} Key points to make</h4><ol class="fixes" style="--fix-g:var(--g-indigo)">${li(c.key_points)}</ol></div>
      <div class="fd-box"><h4>${icon(IC.facts, 14)} Facts and examples (verify)</h4><ul class="clean">${li(c.facts)}</ul></div>
    </div>
    <div class="grid3" style="margin-bottom:14px">
      <div class="fd-box"><h4 class="up">▲ Positives</h4><ul class="clean">${li(c.positives)}</ul></div>
      <div class="fd-box"><h4 class="down">▼ Challenges</h4><ul class="clean">${li(c.challenges)}</ul></div>
      <div class="fd-box"><h4>${icon(IC.trend, 14)} Way forward</h4><ul class="clean">${li(c.way_forward)}</ul></div>
    </div>
    <h4 class="fd-h">Power words</h4><div class="wchips">${(c.power_words || []).map((w) => `<span class="wchip"><b>${esc(w)}</b></span>`).join("")}</div>
    <h4 class="fd-h">Opening line</h4><div class="quote" style="--q-g:var(--g-cyan)">${esc(c.opening_line)}</div>
    <h4 class="fd-h">Closing line</h4><div class="quote" style="--q-g:var(--g-rose)">${esc(c.closing_line)}</div></div>`;
}
function closeFactCard() { clearTimeout(factPoll); const d = $("#factDlg"); if (d.open) d.close(); if (currentView === "learn" && learnTab === "facts") renderFacts(); }
async function regenFact(topic, category) {
  const fd = new FormData(); fd.append("topic", topic); fd.append("category", category || "");
  await fetch("/api/facts", { method: "POST", body: fd });
  openFactCard(topic, category);
}
async function deleteFact(topic) {
  if (!confirm("Delete this fact card?")) return;
  await fetch(`/api/facts?topic=${enc(topic)}`, { method: "DELETE" });
  closeFactCard();
  if (currentView === "learn" && learnTab === "library") renderLibrary();
}
$("#factDlg").addEventListener("click", (e) => { if (e.target === $("#factDlg")) closeFactCard(); });
$("#factDlg").addEventListener("close", () => clearTimeout(factPoll));

/* =========================================================== WARM-UP DRILLS */
const DRILL_LIST = [
  { id: "filler", name: "Filler-free minute", g: "var(--g-rose)", ic: "mute", time: "1 min", desc: "Speak for 60 seconds on an easy topic without a single “um”, “uh” or “like”. The coach counts every filler." },
  { id: "pause", name: "Power of the pause", g: "var(--g-emerald)", ic: "pauses", time: "1 min", desc: "Read a passage aloud and pause for about one second at every ⏸ mark. Each pause is measured live." },
  { id: "pitch", name: "Voice modulation", g: "var(--g-violet)", ic: "modulation", time: "2 min", desc: "Say one line in different moods and watch your pitch rise and fall live. Beat the monotone." },
  { id: "project", name: "Voice projection", g: "var(--g-amber)", ic: "energy", time: "1 min", desc: "Keep your voice in the strong zone for 15 seconds, as if speaking to the back of a hall." },
  { id: "twister", name: "Tongue twisters", g: "var(--g-cyan)", ic: "fluency", time: "2 min", desc: "Loosen your lips and tongue before speaking. Record yourself and play it back." },
];
const EASY_TOPICS = ["My hometown", "The monsoon", "Mobile phones", "A teacher I admire", "Friendship", "Morning walks", "Indian Railways", "Cricket",
  "Discipline", "My favourite book", "Festivals of India", "Social media", "Traffic in cities", "Mountains", "The uniform", "Time management", "Tea", "Kites"];
const PASSAGES = [
  "Ladies and gentlemen, ⏸ discipline is the foundation of every great achievement. ⏸ It is not a punishment; ⏸ it is a choice we make every single day. ⏸ The soldier who wakes before dawn, ⏸ the student who studies while others sleep, ⏸ both understand one simple truth: ⏸ freedom comes from discipline.",
  "India is a land of remarkable diversity. ⏸ We speak hundreds of languages, ⏸ we celebrate countless festivals, ⏸ and yet we stand together as one nation. ⏸ This unity is not an accident. ⏸ It is built, ⏸ every day, ⏸ by citizens who choose respect over division.",
  "Technology is a powerful servant ⏸ but a dangerous master. ⏸ A smartphone can connect us to the world, ⏸ or cut us off from the people beside us. ⏸ The choice is ours. ⏸ Let us use technology wisely, ⏸ and let it lift us up.",
];
const MOOD_LINES = ["We will complete this mission on time.", "Every citizen has a duty towards the nation.", "Change begins with a single step.", "This is the moment to act."];
const MOODS = [["Confident", "steady, firm, end on a falling tone"], ["Excited", "lift your pitch and speed up a little"], ["Serious", "lower and slower, weight on each word"],
  ["As a question", "let your voice rise at the end"], ["Commanding", "strong and clipped, as if giving an order"]];
const PROJECT_TEXT = "Good morning, everyone. Today I will speak about leadership. A leader does not wait for the perfect moment. A leader creates it. Leadership means taking responsibility, standing firm in difficult times, and bringing the team together. Each one of us can be that leader.";
const TWISTERS = ["Red lorry, yellow lorry, red lorry, yellow lorry.", "She sells seashells by the seashore.", "Peter Piper picked a peck of pickled peppers.",
  "Unique New York, unique New York, you know you need unique New York.", "Six slippery snails slid slowly seaward.", "Fresh fried fish, fish fresh fried, fried fish fresh.",
  "Truly rural, truly rural, truly rural.", "Betty Botter bought some butter, but she said the butter's bitter."];

let drill = null;
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const rmsOf = (buf) => { let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i]; return Math.sqrt(s / buf.length); };

function stopDrill() {
  if (!drill) return;
  cancelAnimationFrame(drill.raf);
  clearInterval(drill.timer);
  if (drill.rec && drill.rec.state !== "inactive") { drill.rec.onstop = null; drill.rec.stop(); }
  try { drill.src && drill.src.disconnect(); } catch {}
  drill = null;
  if (!run) releaseMic();
}
async function drillMic() {
  await ensureMic();
  const an = audioCtx.createAnalyser();
  an.fftSize = 2048;
  const src = audioCtx.createMediaStreamSource(stream);
  src.connect(an);
  return { an, src, buf: new Float32Array(an.fftSize) };
}

function renderDrills() {
  const best = JSON.parse(localStorage.getItem("drillBest") || "{}");
  $("#learnBody").innerHTML = `<p class="note" style="margin:-6px 0 14px">Do one or two drills before a lecturette to warm up. Each takes 1–2 minutes and uses your microphone.</p>
    <div class="drill-grid">${DRILL_LIST.map((d) => `<button class="dcard" onclick="openDrill('${d.id}')">
      <span class="medal" style="background:${d.g}">${icon(IC[d.ic], 24)}</span>
      <span class="dn">${d.name}</span><span class="dd">${d.desc}</span>
      <span class="dt"><span class="pill-s">${d.time}</span>${best[d.id] ? `<span class="pill-s ok">Best: ${esc(best[d.id])}</span>` : ""}</span></button>`).join("")}</div>`;
}
function saveBest(id, text) { const b = JSON.parse(localStorage.getItem("drillBest") || "{}"); b[id] = text; localStorage.setItem("drillBest", JSON.stringify(b)); }

function drillShell(d, inner) {
  return `<div class="drill-head"><button class="btn ghost small" onclick="stopDrill();renderDrills()">← All drills</button>
      <span class="medal sm" style="background:${d.g}">${icon(IC[d.ic], 18)}</span><div><h2>${d.name}</h2><div class="note">${d.desc}</div></div></div>
    <div class="card drill-panel">${inner}</div>`;
}

function openDrill(id) {
  stopDrill();
  const d = DRILL_LIST.find((x) => x.id === id);
  ({ filler: drillFiller, pause: drillPause, pitch: drillPitch, project: drillProject, twister: drillTwister })[id](d);
}

/* small live level bars on a canvas */
function drawLevel(cv, level) {
  const cx = cv.getContext("2d"), W = cv.width, H = cv.height;
  cv._hist = cv._hist || new Array(60).fill(0);
  cv._hist.push(level); cv._hist.shift();
  cx.clearRect(0, 0, W, H);
  const g = cx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, "#22d3ee"); g.addColorStop(0.5, "#8b5cf6"); g.addColorStop(1, "#ec4899");
  cx.fillStyle = g;
  const bw = W / cv._hist.length;
  cv._hist.forEach((v, i) => { const h = Math.max(4, Math.min(1, v) * (H - 4)); cx.beginPath(); (cx.roundRect ? cx.roundRect(i * bw + bw * .2, (H - h) / 2, bw * .6, h, bw * .3) : cx.rect(i * bw, (H - h) / 2, bw * .6, h)); cx.fill(); });
}

/* ---- 1. filler-free minute ---- */
function drillFiller(d) {
  const topic = rnd(EASY_TOPICS);
  $("#learnBody").innerHTML = drillShell(d, `
    <div class="drill-top"><div><p class="eyebrow">Your topic</p><div class="drill-topic" id="dTopic">${esc(topic)}</div></div>
      <button class="btn ghost small" id="dNew">New topic</button></div>
    <div class="drill-live"><div class="big-timer" id="dTime">1:00</div><canvas id="dWave" width="600" height="90"></canvas></div>
    <div class="drill-go"><button class="btn big" id="dStart">${icon('<circle cx="12" cy="12" r="6" fill="currentColor"/>', 16)} Start the minute</button>
      <button class="btn speak hidden" id="dStop">Finish early</button></div>
    <div id="dResult"></div>`);
  $("#dNew").onclick = () => { $("#dTopic").textContent = rnd(EASY_TOPICS); };
  $("#dStart").onclick = async () => {
    try { drill = await drillMic(); } catch { return alert("Microphone access is needed for this drill."); }
    const chunks = [], rec = new MediaRecorder(stream);
    drill.rec = rec;
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => checkFiller(new Blob(chunks, { type: rec.mimeType || "audio/webm" }));
    rec.start(500);
    $("#dStart").classList.add("hidden"); $("#dStop").classList.remove("hidden"); $("#dNew").disabled = true; $("#dResult").innerHTML = "";
    const end = performance.now() + 60000;
    const loop = () => {
      if (!drill) return;
      drill.an.getFloatTimeDomainData(drill.buf);
      drawLevel($("#dWave"), rmsOf(drill.buf) * 9);
      const left = Math.max(0, (end - performance.now()) / 1000);
      $("#dTime").textContent = fmtTime(Math.ceil(left));
      if (left <= 0) { rec.stop(); return; }
      drill.raf = requestAnimationFrame(loop);
    };
    loop();
    $("#dStop").onclick = () => rec.state !== "inactive" && rec.stop();
  };
}
async function checkFiller(blob) {
  cancelAnimationFrame(drill && drill.raf);
  $("#dStop").classList.add("hidden");
  $("#dResult").innerHTML = `<div class="proc"><span class="spinner" style="display:inline-block;vertical-align:-2px"></span> <b>Checking your minute…</b> <span class="note">about 30 seconds</span></div>`;
  const fd = new FormData();
  fd.append("audio", blob, "drill.webm"); fd.append("target_sec", 60);
  let r;
  try { const res = await fetch("/api/drill", { method: "POST", body: fd }); if (!res.ok) throw new Error((await res.json()).detail || res.status); r = await res.json(); }
  catch (e) { $("#dResult").innerHTML = `<div class="proc err">Could not check the recording: ${esc(e.message)}</div>`; resetFiller(); return; }
  stopDrill();
  if (r.empty) { $("#dResult").innerHTML = `<div class="proc err">Almost no speech was heard. Check your microphone and try again.</div>`; resetFiller(); return; }
  const n = r.filler_count, verdict = n === 0 ? ["Filler-free! Outstanding.", "var(--g-emerald)"] : n <= 2 ? ["Nearly there. Pause instead of filling the gap.", "var(--g-cyan)"] : n <= 5 ? ["Getting better. Close your mouth when an “um” is coming.", "var(--g-amber)"] : ["Keep practising. Slow down and pause between ideas.", "var(--g-rose)"];
  const fset = new Set(); r.fillers.forEach((f) => { fset.add(f.i); if (f.span === 2) fset.add(f.i + 1); });
  const best = JSON.parse(localStorage.getItem("drillBest") || "{}").filler;
  const prevN = best ? parseInt(best) : Infinity;
  if (n < prevN) saveBest("filler", `${n} filler${n === 1 ? "" : "s"}`);
  if (n === 0) confetti();
  $("#dResult").innerHTML = `<div class="drill-result">
      <div class="dr-hero" style="background:${verdict[1]}"><div class="v">${n}</div><div class="l">filler word${n === 1 ? "" : "s"}</div></div>
      <div style="flex:1;min-width:0"><div class="dr-verdict">${verdict[0]}</div>
        <div class="minis" style="margin-top:8px"><div class="mini"><div class="v">${r.fillers_per_min}</div><div class="l">fillers / min</div></div>
          <div class="mini"><div class="v">${r.wpm}</div><div class="l">words / min</div></div><div class="mini"><div class="v">${r.word_count}</div><div class="l">words</div></div>
          ${n < prevN && prevN !== Infinity ? `<div class="mini con"><div class="v">New best</div><div class="l">was ${esc(best)}</div></div>` : ""}</div></div></div>
    <p class="eyebrow" style="margin-top:16px">What you said <span class="note">(fillers underlined)</span></p>
    <div class="transcript">${r.words.map((w, i) => `<span class="${fset.has(i) ? "f" : ""}">${esc(w)}</span>`).join(" ")}</div>`;
  resetFiller();
}
function resetFiller() { $("#dStart").classList.remove("hidden"); $("#dStart").innerHTML = "Try again"; $("#dStop").classList.add("hidden"); $("#dNew").disabled = false; $("#dTime").textContent = "1:00"; }

/* ---- 2. power of the pause ---- */
function drillPause(d) {
  const text = rnd(PASSAGES), marks = (text.match(/⏸/g) || []).length;
  $("#learnBody").innerHTML = drillShell(d, `
    <div class="passage">${esc(text).replace(/⏸/g, '<span class="pmark">⏸</span>')}</div>
    <div class="drill-live"><div class="pause-now" id="dNow">Press start, then read the passage aloud</div><canvas id="dWave" width="600" height="70"></canvas></div>
    <div class="drill-go"><button class="btn big" id="dStart">Start reading</button><button class="btn speak hidden" id="dStop">I've finished</button>
      <button class="btn ghost small" onclick="openDrill('pause')">Another passage</button></div>
    <div class="legend" style="margin:6px 0"><span><span class="sw" style="background:var(--warning)"></span>Too short (under 0.5 s)</span><span><span class="sw" style="background:var(--good)"></span>Good (0.5–1.6 s)</span><span><span class="sw" style="background:var(--critical)"></span>Too long (over 1.6 s)</span></div>
    <div class="pause-chips" id="dPauses"></div><div id="dResult"></div>`);
  $("#dStart").onclick = async () => {
    try { drill = await drillMic(); } catch { return alert("Microphone access is needed for this drill."); }
    $("#dStart").classList.add("hidden"); $("#dStop").classList.remove("hidden"); $("#dPauses").innerHTML = ""; $("#dResult").innerHTML = "";
    const pauses = [];
    let floor = 0.02, smooth = 0, spoke = false, silentSince = null, last = performance.now();
    const loop = (t) => {
      if (!drill) return;
      const now = t || performance.now(), dt = (now - last) / 1000; last = now;
      drill.an.getFloatTimeDomainData(drill.buf);
      const r = rmsOf(drill.buf);
      smooth += (r - smooth) * 0.35;
      floor = Math.min(floor * (1 + dt * 0.05), Math.max(0.002, smooth));
      const thr = Math.max(0.01, floor * 2.8);
      drawLevel($("#dWave"), smooth * 9);
      if (smooth > thr) {
        if (silentSince != null && spoke) {
          const dur = (now - silentSince) / 1000;
          if (dur >= 0.3) {
            pauses.push(dur);
            const cls = dur < 0.5 ? "short" : dur <= 1.6 ? "good" : "long";
            $("#dPauses").insertAdjacentHTML("beforeend", `<span class="pchip ${cls}">${dur.toFixed(1)} s</span>`);
          }
        }
        spoke = true; silentSince = null;
        $("#dNow").innerHTML = `<span class="dot" style="background:var(--good)"></span> Speaking`;
      } else if (spoke) {
        if (silentSince == null) silentSince = now;
        const s = (now - silentSince) / 1000;
        if (s > 0.25) $("#dNow").innerHTML = `⏸ Pausing <b>${s.toFixed(1)} s</b>${s > 1.6 ? " · carry on!" : ""}`;
      }
      drill.raf = requestAnimationFrame(loop);
    };
    loop();
    $("#dStop").onclick = () => {
      stopDrill();
      const good = pauses.filter((p) => p >= 0.5 && p <= 1.6).length, short = pauses.filter((p) => p < 0.5).length, long = pauses.filter((p) => p > 1.6).length;
      const score = Math.min(good, marks);
      if (score >= marks - 1) confetti();
      const best = JSON.parse(localStorage.getItem("drillBest") || "{}").pause;
      if (!best || score / marks > parseInt(best) / marks) saveBest("pause", `${score} of ${marks} pauses`);
      $("#dResult").innerHTML = `<div class="drill-result"><div class="dr-hero" style="background:${score >= marks - 1 ? "var(--g-emerald)" : score >= marks / 2 ? "var(--g-cyan)" : "var(--g-amber)"}">
        <div class="v">${score}<small>/${marks}</small></div><div class="l">good pauses</div></div>
        <div><div class="dr-verdict">${score >= marks - 1 ? "Excellent control. Your pauses give the words weight." : short > long ? "Your pauses are too quick. Hold each one for a full second." : long > 0 ? "Some pauses ran long. Breathe, then carry on." : "Pause at every ⏸ mark. Silence feels longer to you than to the audience."}</div>
        <div class="note" style="margin-top:6px">${good} good · ${short} too short · ${long} too long</div></div></div>`;
      $("#dStart").classList.remove("hidden"); $("#dStart").textContent = "Try again"; $("#dStop").classList.add("hidden");
      $("#dNow").textContent = "Done. Try again or pick another passage.";
    };
  };
}

/* ---- 3. voice modulation (live pitch) ---- */
function detectPitch(buf, sr) {
  const n = buf.length;
  if (rmsOf(buf) < 0.012) return null;
  const minLag = Math.floor(sr / 400), maxLag = Math.min(Math.floor(sr / 70), n - 1);
  let e0 = 0;
  for (let i = 0; i < n; i++) e0 += buf[i] * buf[i];
  let best = 0, lag = -1;
  for (let L = minLag; L <= maxLag; L += 1) {
    let s = 0;
    for (let i = 0; i < n - L; i += 2) s += buf[i] * buf[i + L];
    s = (2 * s) / (n - L);
    if (s > best) { best = s; lag = L; }
  }
  if (lag < 0 || best / (e0 / n) < 0.45) return null;
  return sr / lag;
}
function drillPitch(d) {
  let mi = 0;
  const line = rnd(MOOD_LINES);
  const attempts = [];
  const paint = () => `<div class="mood-row">${MOODS.map(([m], i) => `<span class="pill-s${i === mi ? " on" : ""}${attempts.some((a) => a.i === i) ? " ok" : ""}">${m}</span>`).join("")}</div>`;
  $("#learnBody").innerHTML = drillShell(d, `
    <div id="dMoods">${paint()}</div>
    <div class="mood-card"><div class="eyebrow" id="dMood">Say it: ${MOODS[0][0]} · <span style="text-transform:none;letter-spacing:0">${MOODS[0][1]}</span></div>
      <div class="drill-topic">“${esc(line)}”</div></div>
    <div class="drill-live"><canvas id="dPitch" width="900" height="200" aria-label="Live pitch trace"></canvas>
      <div class="pitch-read" id="dRange">Pitch range will appear here</div></div>
    <div class="drill-go"><button class="btn big" id="dStart">${icon('<circle cx="12" cy="12" r="6" fill="currentColor"/>', 16)} Record this mood</button>
      <button class="btn speak hidden" id="dStop">Done</button></div>
    <div class="legend"><span><span class="ln" style="background:var(--series-1)"></span>Your pitch</span><span>Range under 2 semitones sounds flat · 2–4 lively · over 4 very expressive</span></div>
    <table id="dTable" class="hidden" style="margin-top:12px"><tr><th>Mood</th><th class="num">Pitch range</th><th>Result</th></tr></table>`);
  const cv = $("#dPitch"), cx = cv.getContext("2d");
  const drawTrace = (pts) => {
    const W = cv.width, H = cv.height;
    cx.clearRect(0, 0, W, H);
    const css = getComputedStyle(document.documentElement);
    cx.strokeStyle = css.getPropertyValue("--grid"); cx.lineWidth = 1;
    for (let k = 1; k < 4; k++) { cx.beginPath(); cx.moveTo(0, (H * k) / 4); cx.lineTo(W, (H * k) / 4); cx.stroke(); }
    const voiced = pts.filter((p) => p);
    if (!voiced.length) return;
    const med = [...voiced].sort((a, b) => a - b)[Math.floor(voiced.length / 2)];
    const y = (f) => H / 2 - (12 * Math.log2(f / med)) * (H / 16);
    cx.strokeStyle = css.getPropertyValue("--series-1"); cx.lineWidth = 3; cx.lineJoin = "round"; cx.lineCap = "round";
    cx.beginPath();
    let pen = false;
    pts.forEach((f, i) => { const x = (i / 300) * W; if (!f) { pen = false; return; } const yy = Math.max(4, Math.min(H - 4, y(f))); pen ? cx.lineTo(x, yy) : cx.moveTo(x, yy); pen = true; });
    cx.stroke();
  };
  const rangeOf = (pts) => {
    const v = pts.filter((p) => p).sort((a, b) => a - b);
    if (v.length < 15) return null;
    return 12 * Math.log2(v[Math.floor(v.length * 0.9)] / v[Math.floor(v.length * 0.1)]);
  };
  $("#dStart").onclick = async () => {
    try { drill = await drillMic(); } catch { return alert("Microphone access is needed for this drill."); }
    $("#dStart").classList.add("hidden"); $("#dStop").classList.remove("hidden");
    const pts = [], sr = audioCtx.sampleRate;
    let frame = 0;
    const loop = () => {
      if (!drill) return;
      if (frame++ % 2 === 0) {
        drill.an.getFloatTimeDomainData(drill.buf);
        pts.push(detectPitch(drill.buf, sr));
        if (pts.length > 300) pts.shift();
        drawTrace(pts);
        const r = rangeOf(pts);
        if (r != null) $("#dRange").innerHTML = `Range <b>${r.toFixed(1)}</b> semitones`;
      }
      drill.raf = requestAnimationFrame(loop);
    };
    loop();
    $("#dStop").onclick = () => {
      stopDrill();
      const r = rangeOf(pts);
      const res = r == null ? ["Not enough voice heard", "flat"] : r < 2 ? ["Flat: exaggerate more", "down"] : r < 4 ? ["Lively", "up"] : ["Very expressive", "up"];
      attempts.push({ i: mi, r });
      $("#dTable").classList.remove("hidden");
      $("#dTable").insertAdjacentHTML("beforeend", `<tr><td>${MOODS[mi][0]}</td><td class="num">${r == null ? "–" : r.toFixed(1) + " st"}</td><td class="${res[1]}">${res[0]}</td></tr>`);
      const best = Math.max(...attempts.map((a) => a.r || 0));
      const prev = parseFloat(JSON.parse(localStorage.getItem("drillBest") || "{}").pitch || 0);
      if (best > prev) saveBest("pitch", `${best.toFixed(1)} semitones`);
      mi = (mi + 1) % MOODS.length;
      $("#dMoods").innerHTML = paint();
      $("#dMood").innerHTML = `Say it: ${MOODS[mi][0]} · <span style="text-transform:none;letter-spacing:0">${MOODS[mi][1]}</span>`;
      $("#dStart").classList.remove("hidden"); $("#dStart").innerHTML = `${icon('<circle cx="12" cy="12" r="6" fill="currentColor"/>', 16)} Record: ${MOODS[mi][0]}`;
      $("#dStop").classList.add("hidden");
    };
  };
}

/* ---- 4. voice projection ---- */
function drillProject(d) {
  $("#learnBody").innerHTML = drillShell(d, `
    <div class="passage" style="font-size:16px">${esc(PROJECT_TEXT)}</div>
    <div class="proj-step" id="dStep">Step 1: press start and read the first line at your <b>normal</b> volume for 3 seconds.</div>
    <div class="meter"><div class="zone" id="dZone"></div><div class="needle" id="dNeedle"></div></div>
    <div class="legend" style="margin:6px 0 10px"><span><span class="sw" style="background:var(--surface-3)"></span>Normal / quiet</span><span><span class="sw" style="background:var(--good)"></span>Strong zone</span><span><span class="sw" style="background:var(--critical)"></span>Shouting</span></div>
    <div class="drill-live"><div class="big-timer" id="dHeld">0.0 s</div><div class="note">time in the strong zone (goal 15 s)</div></div>
    <div class="drill-go"><button class="btn big" id="dStart">Start</button><button class="btn speak hidden" id="dStop">Stop</button></div><div id="dResult"></div>`);
  $("#dStart").onclick = async () => {
    try { drill = await drillMic(); } catch { return alert("Microphone access is needed for this drill."); }
    $("#dStart").classList.add("hidden"); $("#dStop").classList.remove("hidden"); $("#dResult").innerHTML = "";
    const t0 = performance.now(), cal = [];
    let base = null, held = 0, last = t0, smooth = 0;
    const lo = -60, hi = -5, pos = (db) => Math.max(0, Math.min(100, ((db - lo) / (hi - lo)) * 100));
    const finish = (won) => {
      stopDrill();
      if (won) { confetti(); saveBest("project", "15 s held"); }
      $("#dResult").innerHTML = `<div class="drill-result"><div class="dr-hero" style="background:${won ? "var(--g-emerald)" : "var(--g-amber)"}"><div class="v">${held.toFixed(0)}<small>s</small></div><div class="l">in the strong zone</div></div>
        <div class="dr-verdict">${won ? "Commanding voice! This is the volume the GTO wants to hear." : "Push from your stomach, not your throat. Aim for the back wall."}</div></div>`;
      $("#dStart").classList.remove("hidden"); $("#dStart").textContent = "Try again"; $("#dStop").classList.add("hidden");
    };
    const loop = (t) => {
      if (!drill) return;
      const now = t || performance.now(), dt = (now - last) / 1000; last = now;
      drill.an.getFloatTimeDomainData(drill.buf);
      smooth += (rmsOf(drill.buf) - smooth) * 0.25;
      const db = 20 * Math.log10(Math.max(smooth, 1e-5));
      $("#dNeedle").style.left = pos(db) + "%";
      if (base == null) {
        if (db > -50) cal.push(db);
        if (now - t0 > 3000 && cal.length > 30) {
          const s = [...cal].sort((a, b) => a - b);
          base = s[Math.floor(s.length * 0.7)];
          $("#dZone").style.left = pos(base + 5) + "%";
          $("#dZone").style.width = (pos(base + 16) - pos(base + 5)) + "%";
          $("#dStep").innerHTML = `Step 2: now <b>project</b>! Read on, louder and fuller, and keep the needle in the green zone.`;
        }
      } else {
        const inZone = db >= base + 5 && db <= base + 16;
        if (inZone) held += dt;
        $("#dHeld").textContent = held.toFixed(1) + " s";
        $("#dNeedle").classList.toggle("ok", inZone);
        if (held >= 15) return finish(true);
      }
      drill.raf = requestAnimationFrame(loop);
    };
    loop();
    $("#dStop").onclick = () => finish(held >= 15);
  };
}

/* ---- 5. tongue twisters ---- */
function drillTwister(d) {
  $("#learnBody").innerHTML = drillShell(d, `
    <p class="note" style="margin-top:0">Pick a twister. Say it three times: slowly, then medium, then fast. Record and listen back for blurred sounds.</p>
    <div class="twist-grid" id="dTw">${TWISTERS.map((t, i) => `<button class="twist${i === 0 ? " on" : ""}" data-i="${i}">${esc(t)}</button>`).join("")}</div>
    <div class="drill-live"><div class="big-timer" id="dTime">0:20</div><canvas id="dWave" width="600" height="70"></canvas></div>
    <div class="drill-go"><button class="btn big" id="dStart">${icon('<circle cx="12" cy="12" r="6" fill="currentColor"/>', 16)} Record (20 s)</button>
      <button class="btn speak hidden" id="dStop">Stop</button><audio id="dPlay" controls class="hidden"></audio></div>`);
  $("#dTw").onclick = (e) => { const b = e.target.closest(".twist"); if (!b) return; $("#dTw").querySelectorAll(".twist").forEach((x) => x.classList.toggle("on", x === b)); };
  $("#dStart").onclick = async () => {
    try { drill = await drillMic(); } catch { return alert("Microphone access is needed for this drill."); }
    const chunks = [], rec = new MediaRecorder(stream);
    drill.rec = rec;
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      const url = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType || "audio/webm" }));
      stopDrill();
      $("#dPlay").src = url; $("#dPlay").classList.remove("hidden"); $("#dPlay").play();
      $("#dStart").classList.remove("hidden"); $("#dStop").classList.add("hidden"); $("#dTime").textContent = "0:20";
      saveBest("twister", "done ✓");
    };
    rec.start(250);
    $("#dStart").classList.add("hidden"); $("#dStop").classList.remove("hidden"); $("#dPlay").classList.add("hidden");
    const end = performance.now() + 20000;
    const loop = () => {
      if (!drill) return;
      drill.an.getFloatTimeDomainData(drill.buf);
      drawLevel($("#dWave"), rmsOf(drill.buf) * 9);
      const left = Math.max(0, (end - performance.now()) / 1000);
      $("#dTime").textContent = fmtTime(Math.ceil(left));
      if (left <= 0) { rec.stop(); return; }
      drill.raf = requestAnimationFrame(loop);
    };
    loop();
    $("#dStop").onclick = () => rec.state !== "inactive" && rec.stop();
  };
}

/* =========================================================== VOCABULARY TRAINER */
const VOCAB = [
  ["very important", "vital", "Discipline is vital for every officer."],
  ["very big", "enormous", "The project had an enormous impact on rural India."],
  ["good", "commendable", "The relief work done by the armed forces was commendable."],
  ["bad for", "detrimental to", "Plastic waste is detrimental to marine life."],
  ["a lot of", "numerous", "Numerous startups have emerged in tier-2 cities."],
  ["help", "bolster", "These reforms will bolster our economy."],
  ["show", "demonstrate", "The mission demonstrates India's scientific strength."],
  ["problem", "challenge", "Unemployment remains a serious challenge."],
  ["start", "initiate", "We must initiate change at the grassroots level."],
  ["use", "harness", "India must harness its solar potential."],
  ["increase", "surge", "There has been a surge in digital payments."],
  ["reduce", "curb", "Strict laws can curb pollution."],
  ["main part", "cornerstone", "Education is the cornerstone of progress."],
  ["big change", "transformation", "Digital India brought a transformation in governance."],
  ["I think", "I firmly believe", "I firmly believe youth can lead this change."],
  ["clear", "evident", "The benefits of yoga are evident."],
  ["most important", "paramount", "The safety of citizens is paramount."],
  ["new", "innovative", "We need innovative solutions for water scarcity."],
  ["big role", "pivotal role", "Women play a pivotal role in nation building."],
  ["try", "strive", "We must strive for excellence."],
  ["need", "imperative", "It is imperative that we act now."],
  ["so many", "countless", "Countless soldiers have sacrificed their lives for us."],
  ["because of", "owing to", "Owing to climate change, glaciers are retreating."],
  ["also", "moreover", "Moreover, the scheme empowers women."],
  ["but", "however", "However, implementation remains a concern."],
  ["so", "therefore", "Therefore, awareness is the first step."],
  ["very fast", "rapid", "India has seen rapid urbanisation."],
  ["very strong", "robust", "We need a robust defence system."],
  ["hard work", "perseverance", "Success comes through perseverance."],
  ["brave", "valiant", "The valiant efforts of our soldiers inspire us."],
  ["make sure", "ensure", "We must ensure every child goes to school."],
  ["look into", "examine", "Let us examine both sides of this issue."],
  ["come up with", "devise", "The government devised a new policy."],
  ["deal with", "tackle", "We must tackle corruption at every level."],
  ["things", "aspects", "Let me discuss three key aspects of this topic."],
  ["nowadays", "in the present era", "In the present era, information is power."],
  ["in the end", "ultimately", "Ultimately, it is the citizen who drives change."],
  ["to sum up", "in conclusion", "In conclusion, unity is our greatest strength."],
  ["very bad", "dire", "The situation in flood-hit areas is dire."],
  ["full of energy", "dynamic", "India has a young and dynamic workforce."],
  ["growing", "flourishing", "Our space sector is flourishing."],
  ["everywhere", "ubiquitous", "Smartphones have become ubiquitous."],
];
const vocab = { mode: "cards", deck: null, idx: 0, flipped: false, quiz: null };
const vKnown = () => new Set(JSON.parse(localStorage.getItem("vocabKnown") || "[]"));
const vSaveKnown = (s) => localStorage.setItem("vocabKnown", JSON.stringify([...s]));

async function renderVocab() {
  let data = [];
  try { data = await api("/api/progress"); } catch {}
  const mine = {};
  data.forEach((s) => (s.better_words || []).forEach((b) => {
    const k = b.used.trim().toLowerCase();
    if (!mine[k]) mine[k] = { weak: b.used.trim(), strong: b.better.trim(), ex: `From your speech on “${s.topic}”`, mine: true, n: 0 };
    mine[k].n++;
  }));
  const starter = VOCAB.filter(([w]) => !mine[w]).map(([weak, strong, ex]) => ({ weak, strong, ex, mine: false }));
  vocab.all = [...Object.values(mine).sort((a, b) => b.n - a.n), ...starter];
  const known = vKnown();
  const qBest = localStorage.getItem("quizBest");
  $("#learnBody").innerHTML = `
    <div class="tiles" style="grid-template-columns:repeat(4,1fr)">
      <div class="tile t-violet"><div class="v">${vocab.all.length}</div><div class="l">words to master</div><div class="ic">${icon(IC.vocabulary, 34, 2)}</div></div>
      <div class="tile t-rose"><div class="v">${Object.keys(mine).length}</div><div class="l">from your own speeches</div><div class="ic">${icon(IC.modulation, 34, 2)}</div></div>
      <div class="tile t-emerald"><div class="v" id="vKnownN">${vocab.all.filter((w) => known.has(w.weak.toLowerCase())).length}</div><div class="l">marked as known</div><div class="ic">${icon(IC.confidence, 34, 2)}</div></div>
      <div class="tile t-amber"><div class="v">${qBest ? qBest + "<small style='font-size:15px;opacity:.85'>/10</small>" : "–"}</div><div class="l">best quiz score</div><div class="ic">${icon(IC.trophy, 34, 2)}</div></div>
    </div>
    <div class="filter-row"><span class="seg" id="vMode">${[["cards", "Flashcards"], ["quiz", "Quiz"], ["list", "Word list"]].map(([v, l]) =>
      `<button class="${vocab.mode === v ? "on" : ""}" data-m="${v}">${l}</button>`).join("")}</span>
      <span class="note">Words flagged in your speeches come first. Use them in your next lecturette.</span></div>
    <div id="vBody"></div>`;
  $("#vMode").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; vocab.mode = b.dataset.m; $("#vMode").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); drawVocab(); };
  vocab.deck = null;
  drawVocab();
}
function drawVocab() {
  ({ cards: vocabCards, quiz: vocabQuiz, list: vocabList })[vocab.mode]();
}
function vocabCards() {
  const known = vKnown();
  if (!vocab.deck) { vocab.deck = vocab.all.filter((w) => !known.has(w.weak.toLowerCase())); vocab.idx = 0; }
  const deck = vocab.deck;
  if (!deck.length || vocab.idx >= deck.length) {
    $("#vBody").innerHTML = `<div class="card empty">${deck.length ? "You went through the whole deck! " : "You know every word in the deck! "}
      <button class="btn small" onclick="vocab.deck=null;vocab.idx=0;${deck.length ? "" : "localStorage.removeItem('vocabKnown');"}vocabCards()">${deck.length ? "Go again" : "Start over"}</button></div>`;
    return;
  }
  const w = deck[vocab.idx];
  vocab.flipped = false;
  $("#vBody").innerHTML = `<div class="flash-wrap">
    <div class="note" style="text-align:center;margin-bottom:8px">Card ${vocab.idx + 1} of ${deck.length}${w.mine ? ' · <b class="grad-text">from your speech</b>' : ""}</div>
    <button class="flash" id="vCard" aria-label="Flip card"><div class="flash-in">
      <div class="face front"><div class="eyebrow">Instead of saying</div><div class="fw">“${esc(w.weak)}”</div><div class="note">Click to see the stronger word</div></div>
      <div class="face back"><div class="eyebrow">Say</div><div class="fw grad-text">${esc(w.strong)}</div><div class="fex">${esc(w.ex)}</div></div></div></button>
    <div class="drill-go" style="justify-content:center"><button class="btn ghost" id="vAgain">Still learning</button><button class="btn" id="vKnow">✓ I know it</button></div></div>`;
  $("#vCard").onclick = () => $("#vCard").classList.toggle("flipped");
  $("#vAgain").onclick = () => { vocab.idx++; vocabCards(); };
  $("#vKnow").onclick = () => { const k = vKnown(); k.add(w.weak.toLowerCase()); vSaveKnown(k); $("#vKnownN").textContent = vocab.all.filter((x) => k.has(x.weak.toLowerCase())).length; vocab.idx++; vocabCards(); };
}
function vocabQuiz() {
  if (!vocab.quiz || vocab.quiz.done) {
    const pool = [...vocab.all].sort(() => Math.random() - 0.5).slice(0, Math.min(10, vocab.all.length));
    vocab.quiz = { qs: pool, i: 0, score: 0, done: false };
  }
  const q = vocab.quiz;
  if (q.i >= q.qs.length) {
    q.done = true;
    const best = +(localStorage.getItem("quizBest") || 0);
    if (q.score > best) localStorage.setItem("quizBest", q.score);
    if (q.score >= q.qs.length - 1) confetti();
    $("#vBody").innerHTML = `<div class="card quiz-end"><div class="dr-hero" style="background:${q.score >= 8 ? "var(--g-emerald)" : q.score >= 5 ? "var(--g-cyan)" : "var(--g-amber)"}">
      <div class="v">${q.score}<small>/${q.qs.length}</small></div><div class="l">correct</div></div>
      <div><div class="dr-verdict">${q.score >= 8 ? "Superb vocabulary!" : q.score >= 5 ? "Good. Review the flashcards for the ones you missed." : "Keep at it. Practise the flashcards, then try again."}</div>
      ${q.score > best ? `<div class="up" style="margin-top:6px">New best score!</div>` : ""}
      <button class="btn" style="margin-top:12px" onclick="vocab.quiz=null;vocabQuiz()">New quiz</button></div></div>`;
    return;
  }
  const w = q.qs[q.i];
  const others = [...new Set(vocab.all.filter((x) => x.strong.toLowerCase() !== w.strong.toLowerCase()).map((x) => x.strong))].sort(() => Math.random() - 0.5).slice(0, 3);
  const opts = [w.strong, ...others].sort(() => Math.random() - 0.5);
  $("#vBody").innerHTML = `<div class="card quiz">
    <div class="quiz-top"><span class="note">Question ${q.i + 1} of ${q.qs.length}</span><span class="note">Score ${q.score}</span></div>
    <div class="pbar thin" style="margin:8px 0 18px"><div style="width:${(q.i / q.qs.length) * 100}%"></div></div>
    <div class="eyebrow">Which is the stronger way to say</div><div class="fw">“${esc(w.weak)}”?</div>
    <div class="quiz-opts">${opts.map((o) => `<button class="qopt" data-o="${esc(o)}">${esc(o)}</button>`).join("")}</div>
    <div id="qFeed" class="q-feed"></div></div>`;
  $("#vBody").querySelectorAll(".qopt").forEach((b) => b.addEventListener("click", () => {
    const ok = b.dataset.o === w.strong;
    if (ok) q.score++;
    $("#vBody").querySelectorAll(".qopt").forEach((x) => { x.disabled = true; if (x.dataset.o === w.strong) x.classList.add("right"); else if (x === b) x.classList.add("wrong"); });
    $("#qFeed").innerHTML = `<span class="${ok ? "up" : "down"}">${ok ? "✓ Correct" : "✗ Not quite"}</span> · ${esc(w.ex)}
      <button class="btn small" style="margin-left:10px" id="qNext">${q.i + 1 < q.qs.length ? "Next →" : "See result"}</button>`;
    $("#qNext").onclick = () => { q.i++; vocabQuiz(); };
  }));
}
function vocabList() {
  const known = vKnown();
  const row = (w) => `<label class="vrow${known.has(w.weak.toLowerCase()) ? " known" : ""}"><input type="checkbox" data-k="${esc(w.weak.toLowerCase())}" ${known.has(w.weak.toLowerCase()) ? "checked" : ""}>
    <span class="vw"><s>${esc(w.weak)}</s> → <b>${esc(w.strong)}</b></span><span class="note">${esc(w.ex)}</span></label>`;
  const mine = vocab.all.filter((w) => w.mine), starter = vocab.all.filter((w) => !w.mine);
  $("#vBody").innerHTML = `${mine.length ? `<div class="card accent" style="--accent-g:var(--g-rose)">${cardHead("From your speeches", IC.modulation, "var(--g-rose)", "tick the ones you now use naturally")}<div class="vlist">${mine.map(row).join("")}</div></div>` : ""}
    <div class="card accent" style="--accent-g:var(--g-violet)">${cardHead("Starter words for lecturettes", IC.vocabulary, "var(--g-violet)", `${starter.length} words`)}<div class="vlist">${starter.map(row).join("")}</div></div>`;
  $("#vBody").querySelectorAll("input[data-k]").forEach((c) => c.addEventListener("change", () => {
    const k = vKnown();
    c.checked ? k.add(c.dataset.k) : k.delete(c.dataset.k);
    vSaveKnown(k);
    c.closest(".vrow").classList.toggle("known", c.checked);
    $("#vKnownN").textContent = vocab.all.filter((x) => k.has(x.weak.toLowerCase())).length;
  }));
}
