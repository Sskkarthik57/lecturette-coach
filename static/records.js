/* Records: a permanent log of every practice + a word bank of stronger wording */
let recData = [];
let recQuery = "";

async function loadRecords() {
  recData = await api("/api/progress");
  renderRecords();
}
rerenderers.records = () => renderRecords();

function wordBank(data) {
  const m = {};
  data.forEach((s) => (s.better_words || []).forEach((b) => {
    const k = b.used.toLowerCase().trim();
    m[k] = m[k] || { used: b.used, better: new Set(), n: 0, last: s.created_at };
    m[k].n++;
    m[k].better.add(b.better);
    m[k].last = s.created_at;
  }));
  return Object.values(m).sort((a, b) => b.n - a.n || b.last.localeCompare(a.last));
}

function renderRecords() {
  const el = $("#records");
  const bank = wordBank(recData);
  const topics = new Set(recData.map((s) => s.topic.toLowerCase()));
  const cats = new Set(recData.map((s) => s.category).filter(Boolean));
  const lines = recData.slice().reverse().filter((s) => s.better_opening || s.better_closing).slice(0, 6);
  let h = `<h1>Your records</h1>
    <p class="sub">Every practice is saved here permanently: the topic, your score, what to improve, and the stronger wording to use. Nothing is lost when you refresh or restart.</p>
    <div class="tiles" style="grid-template-columns:repeat(4,1fr)">
      <div class="tile t-indigo anim"><div class="v" data-count="${recData.length}">0</div><div class="l">practices recorded</div><div class="ic">${icon(IC.medal, 34, 2)}</div></div>
      <div class="tile t-cyan anim" style="animation-delay:.05s"><div class="v" data-count="${topics.size}">0</div><div class="l">topics covered</div><div class="ic">${icon(PATH.note, 34, 2)}</div></div>
      <div class="tile t-emerald anim" style="animation-delay:.1s"><div class="v"><span data-count="${cats.size}">0</span><small style="font-size:15px;opacity:.8"> / 10</small></div><div class="l">categories covered</div><div class="ic">${icon(IC.compass, 34, 2)}</div></div>
      <div class="tile t-violet anim" style="animation-delay:.15s"><div class="v" data-count="${bank.length}">0</div><div class="l">stronger wordings collected</div><div class="ic">${icon(IC.vocabulary, 34, 2)}</div></div>
    </div>`;
  if (!recData.length) {
    el.innerHTML = h + `<div class="card empty">No finished practices yet. Your first speech will appear here with its score and feedback.</div>`;
    Charts.countUp(el);
    return;
  }
  h += `<div class="grid2" style="margin-bottom:18px">
    <div class="card accent" style="--accent-g:var(--g-violet)">${cardHead("Word bank", IC.vocabulary, "var(--g-violet)", "weak word → stronger choice")}
      ${bank.length ? `<div class="wchips">${bank.map((w) => `<span class="wchip" title="Last flagged ${fmtDate(w.last)}"><s>${esc(w.used)}</s>${w.n > 1 ? ` <span class="note">×${w.n}</span>` : ""} → <b>${esc([...w.better].join(" / "))}</b></span>`).join("")}</div>`
        : `<div class="note">Stronger wording suggestions will collect here.</div>`}</div>
    <div class="card accent" style="--accent-g:var(--g-cyan)">${cardHead("Strong openings and closings", PATH.quote, "var(--g-cyan)", `latest ${lines.length}`)}
      ${lines.map((s) => `<div style="margin-bottom:12px"><div class="note" style="font-weight:600">${esc(s.topic)}</div>
        ${s.better_opening ? `<div class="quote" style="margin:4px 0;--q-g:var(--g-cyan)">${esc(s.better_opening)}</div>` : ""}
        ${s.better_closing ? `<div class="quote" style="margin:4px 0;--q-g:var(--g-rose)">${esc(s.better_closing)}</div>` : ""}</div>`).join("") || `<div class="note">None yet.</div>`}</div>
  </div>
  <div class="filter-row"><label style="flex:1">Search
    <input id="recSearch" type="search" placeholder="Topic or category…" value="${esc(recQuery)}"
      style="flex:1;max-width:420px;background:var(--surface-2);border:1px solid var(--border);border-radius:8px;padding:7px 10px"></label>
    <span class="note" id="recCount"></span></div>
  <div id="recList"></div>`;
  el.innerHTML = h;
  Charts.countUp(el);
  $("#recSearch").addEventListener("input", (e) => { recQuery = e.target.value; renderRecordList(); });
  renderRecordList();
}

function renderRecordList() {
  const q = recQuery.toLowerCase().trim();
  const all = recData.slice();
  const list = all.map((s, i) => ({ s, prev: i > 0 ? all[i - 1] : null })).reverse()
    .filter(({ s }) => !q || s.topic.toLowerCase().includes(q) || (s.category || "").toLowerCase().includes(q));
  $("#recCount").textContent = `${list.length} of ${recData.length} practices`;
  $("#recList").innerHTML = list.map(({ s, prev }) => {
    const ov = Math.round(s.overall);
    const d = prev ? s.overall - prev.overall : null;
    const words = s.better_words || [], gram = s.grammar_fixes || [];
    const cc = catColor(s.category);
    return `<div class="card rec-card" style="--cc:${cc}">
      <div style="display:flex;justify-content:space-between;gap:16px;align-items:flex-start;flex-wrap:wrap">
        <div style="flex:1;min-width:240px">
          <div class="meta"><span class="cat-tag">${esc(s.category)}</span> &nbsp;${fmtDateTime(s.created_at)} · ${s.mode === "rapid" ? `Rapid fire round ${s.round_no || ""}` : "Lecturette"}</div>
          <div class="report-title" style="font-size:20px">${esc(s.topic)}</div>
          ${s.summary ? `<div class="note" style="font-size:13.5px">${esc(s.summary)}</div>` : ""}
        </div>
        <div style="text-align:center;min-width:110px">
          <div class="score-chip" style="background:${scoreGrad(ov)};font-size:30px;padding:8px 16px;border-radius:16px;box-shadow:var(--shadow)">${ov}</div>
          <div class="note" style="margin-top:6px">${level100(ov)}${d != null ? ` · ${deltaHTML(d, "", 0, 0.5)}` : ""}</div>
        </div>
      </div>
      <div class="grid2" style="margin-top:14px">
        <div><p class="eyebrow">What to improve</p>${(s.fixes || []).length ? `<ol class="fixes">${s.fixes.map((x) => `<li><span>${esc(x)}</span></li>`).join("")}</ol>` : `<div class="note">–</div>`}</div>
        <div>
          <p class="eyebrow">Strong wording to use</p>${words.length ? `<div class="wchips">${words.map((w) => `<span class="wchip"><s>${esc(w.used)}</s> → <b>${esc(w.better)}</b></span>`).join("")}</div>` : `<div class="note">No weak words flagged.</div>`}
          ${gram.length ? `<p class="eyebrow" style="margin-top:14px">Grammar to fix</p>${gram.map((g) => `<div class="diff"><div class="was">${esc(g.original)}</div><div class="now">${esc(g.corrected)}</div></div>`).join("")}` : ""}
          ${(s.strengths || []).length ? `<p class="eyebrow" style="margin-top:14px">Did well</p><ul class="ticks">${s.strengths.map((x) => `<li><span>${esc(x)}</span></li>`).join("")}</ul>` : ""}
        </div>
      </div>
      <div style="display:flex;gap:16px;align-items:center;margin-top:12px;flex-wrap:wrap">
        <button class="btn small" onclick="openReport(${s.id})">Open full report</button>
        <span class="note">Pace ${s.wpm ?? "–"} wpm · fillers ${s.fpm ?? "–"}/min · ${s.speech_end ? fmtTime(s.speech_end) : "–"} spoken</span>
      </div>
    </div>`;
  }).join("") || `<div class="card empty">No practices match “${esc(recQuery)}”.</div>`;
}
