/* Small SVG chart kit. All colours come from CSS variables so light/dark themes just work. */
const Charts = (() => {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const lin = (d0, d1, r0, r1) => (v) => (d1 === d0 ? (r0 + r1) / 2 : r0 + ((v - d0) / (d1 - d0)) * (r1 - r0));
  const width = (el) => Math.max(300, el.clientWidth || el.parentElement.clientWidth || 800);
  const cssVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

  function hex2rgb(h) {
    h = h.replace("#", "");
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16));
  }
  function seqColor(t) {
    const a = hex2rgb(cssVar("--seq-lo")), b = hex2rgb(cssVar("--seq-hi"));
    t = Math.max(0, Math.min(1, t));
    return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",")})`;
  }
  function inkFor(t) { // text inside a sequential cell
    const dark = document.documentElement.dataset.theme === "dark";
    return dark ? (t > 0.55 ? "#0b0b0b" : "#efefef") : (t > 0.5 ? "#ffffff" : "#191919");
  }

  function tooltip(el) {
    let t = el.querySelector(":scope > .tooltip");
    if (!t) { t = document.createElement("div"); t.className = "tooltip hidden"; el.appendChild(t); }
    return {
      show(html, x, y, below) {
        t.innerHTML = html;
        t.classList.remove("hidden");
        const w = t.offsetWidth, W = el.clientWidth;
        let left = x - w / 2;
        left = Math.max(0, Math.min(W - w, left));
        t.style.left = left + "px";
        t.style.top = (below ? y + 14 : y - t.offsetHeight - 12) + "px";
      },
      hide() { t.classList.add("hidden"); },
    };
  }

  function roundedBar(x, y, w, h, r = 4) { // square at baseline (left), rounded data-end (right)
    if (w <= 0) return "";
    r = Math.min(r, w, h / 2);
    return `M${x},${y} h${w - r} a${r},${r} 0 0 1 ${r},${r} v${h - 2 * r} a${r},${r} 0 0 1 -${r},${r} h-${w - r} z`;
  }

  /* ---------- line chart ---------- */
  function line(el, o) {
    const W = width(el), H = o.height || 220;
    const M = Object.assign({ l: 38, r: 18, t: 12, b: 26 }, o.margin || {});
    const pw = W - M.l - M.r, ph = H - M.t - M.b;
    const x = lin(o.xMin, o.xMax, M.l, M.l + pw), y = lin(o.yMin ?? 0, o.yMax, M.t + ph, M.t);
    let g = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || "chart")}">`;
    (o.bands || []).forEach((b) => {
      const y0 = y(Math.min(b.y1, o.yMax)), y1 = y(Math.max(b.y0, o.yMin ?? 0));
      g += `<rect x="${M.l}" y="${y0}" width="${pw}" height="${Math.max(0, y1 - y0)}" fill="${b.color || "var(--wash-1)"}"/>`;
      if (b.label) g += `<text x="${M.l + pw - 4}" y="${y0 + 12}" text-anchor="end">${esc(b.label)}</text>`;
    });
    (o.yTicks || []).forEach((v, i) => {
      g += `<line x1="${M.l}" x2="${M.l + pw}" y1="${y(v)}" y2="${y(v)}" stroke="${i === 0 ? "var(--axis)" : "var(--grid)"}" stroke-width="1"/>`;
      g += `<text x="${M.l - 7}" y="${y(v) + 4}" text-anchor="end">${o.yFmt ? o.yFmt(v) : v}</text>`;
    });
    (o.xTicks || []).forEach((tk) => (g += `<text x="${x(tk.x)}" y="${H - 7}" text-anchor="middle">${esc(tk.label)}</text>`));
    o.series.forEach((s) => {
      const pts = s.points.filter((p) => p.y != null);
      if (!pts.length) return;
      if (s.area && pts.length > 1) {
        g += `<path d="M${x(pts[0].x)},${y(o.yMin ?? 0)} ${pts.map((p) => `L${x(p.x)},${y(p.y)}`).join(" ")} L${x(pts[pts.length - 1].x)},${y(o.yMin ?? 0)} Z" fill="${s.area === true ? s.color : s.area}" opacity="${s.area === true ? 0.10 : 1}"/>`;
      }
      if (s.line !== false && pts.length > 1) {
        g += `<path d="${pts.map((p, i) => `${i ? "L" : "M"}${x(p.x)},${y(p.y)}`).join(" ")}" fill="none" stroke="${s.color}" stroke-width="${s.width || 2}" stroke-linejoin="round" stroke-linecap="round"/>`;
      }
      if (s.dots || pts.length === 1) pts.forEach((p) => (g += `<circle cx="${x(p.x)}" cy="${y(p.y)}" r="${s.r || 4}" fill="${s.color}" stroke="var(--surface-solid)" stroke-width="2"/>`));
      if (s.endLabel) {
        const p = pts[pts.length - 1];
        g += `<text x="${x(p.x) + 8}" y="${y(p.y) + 4}" class="ink">${esc(s.endLabel)}</text>`;
      }
    });
    g += `<line class="cx" y1="${M.t}" y2="${M.t + ph}" stroke="var(--axis)" stroke-width="1" visibility="hidden"/>`;
    g += `<circle class="cd" r="5" fill="var(--series-1)" stroke="var(--surface-solid)" stroke-width="2" visibility="hidden"/>`;
    g += `<rect class="hit" x="${M.l}" y="${M.t}" width="${pw}" height="${ph}" fill="transparent" style="cursor:${o.onClick ? "pointer" : "crosshair"}"/></svg>`;
    el.innerHTML = g;
    if (!o.tooltip) return;
    const svg = el.querySelector("svg"), tip = tooltip(el), cx = svg.querySelector(".cx"), cd = svg.querySelector(".cd"), hit = svg.querySelector(".hit");
    const hoverX = (ev) => {
      const r = svg.getBoundingClientRect();
      const xv = o.xMin + (((ev.clientX - r.left) / r.width) * W - M.l) / pw * (o.xMax - o.xMin);
      if (o.snap && o.snap.length) return o.snap.reduce((a, b) => (Math.abs(b - xv) < Math.abs(a - xv) ? b : a));
      return Math.max(o.xMin, Math.min(o.xMax, xv));
    };
    hit.addEventListener("mousemove", (ev) => {
      const xv = hoverX(ev), res = o.tooltip(xv);
      if (!res) return tip.hide();
      const k = svg.getBoundingClientRect().width / W;
      cx.setAttribute("x1", x(xv)); cx.setAttribute("x2", x(xv)); cx.setAttribute("visibility", "visible");
      if (res.y != null) { cd.setAttribute("cx", x(xv)); cd.setAttribute("cy", y(res.y)); cd.setAttribute("visibility", "visible"); } else cd.setAttribute("visibility", "hidden");
      tip.show(res.html, x(xv) * k, (res.y != null ? y(res.y) : M.t + 10) * k);
    });
    hit.addEventListener("mouseleave", () => { tip.hide(); cx.setAttribute("visibility", "hidden"); cd.setAttribute("visibility", "hidden"); });
    if (o.onClick) hit.addEventListener("click", (ev) => o.onClick(hoverX(ev)));
  }

  /* ---------- ranked horizontal bars ---------- */
  function hbars(el, rows, o = {}) {
    if (!rows.length) { el.innerHTML = `<div class="empty">${esc(o.empty || "No data yet.")}</div>`; return; }
    const W = width(el), rowH = o.rowH || 30, barH = Math.min(12, rowH - 12), L = o.labelW || 150, R = 44, T = 4;
    const H = T + rows.length * rowH + (o.axis === false ? 4 : 22), pw = W - L - R;
    const max = o.max || Math.max(...rows.map((r) => r.value), 1);
    const xs = (v) => (v / max) * pw;
    let g = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || "bar chart")}">`;
    if (o.axis !== false) {
      const ticks = o.ticks || [0, max / 2, max];
      ticks.forEach((v, i) => {
        g += `<line x1="${L + xs(v)}" x2="${L + xs(v)}" y1="${T}" y2="${H - 20}" stroke="${i === 0 ? "var(--axis)" : "var(--grid)"}" stroke-width="1"/>`;
        g += `<text x="${L + xs(v)}" y="${H - 6}" text-anchor="middle">${o.fmt ? o.fmt(v) : Math.round(v)}</text>`;
      });
    }
    rows.forEach((r, i) => {
      const y = T + i * rowH + (rowH - barH) / 2, w = Math.max(r.value > 0 ? 2 : 0, xs(r.value));
      g += `<text x="${L - 10}" y="${y + barH / 2 + 4}" text-anchor="end" class="ink" style="font-size:12px">${esc(r.label)}</text>`;
      g += `<rect x="${L}" y="${y}" width="${pw}" height="${barH}" rx="${barH / 2}" fill="var(--surface-3)"/>`;
      if (w > 0) g += `<rect class="grow" x="${L}" y="${y}" width="${Math.max(w, barH)}" height="${barH}" rx="${barH / 2}" fill="${r.color || "url(#gPri)"}" style="transform-origin:${L}px 0;animation:growx .9s cubic-bezier(.2,.8,.2,1) ${i * 0.05}s both"/>`;
      g += `<text x="${L + pw + 8}" y="${y + barH / 2 + 4}" class="ink" style="font-weight:700">${o.fmt ? o.fmt(r.value) : r.value}</text>`;
      g += `<rect x="0" y="${T + i * rowH}" width="${W}" height="${rowH}" fill="transparent" data-i="${i}" class="hb"/>`;
    });
    el.innerHTML = g + "</svg>";
    const svg = el.querySelector("svg"), tip = tooltip(el);
    el.querySelectorAll(".hb").forEach((rect) => {
      rect.addEventListener("mousemove", () => {
        const i = +rect.dataset.i, r = rows[i], k = svg.getBoundingClientRect().width / W;
        tip.show(r.tip || `<b>${esc(r.label)}</b>: ${o.fmt ? o.fmt(r.value) : r.value}`, (L + xs(r.value)) * k, (T + i * rowH + 4) * k);
      });
      rect.addEventListener("mouseleave", () => tip.hide());
    });
  }

  /* ---------- dumbbell: before -> after ---------- */
  function dumbbell(el, rows, o = {}) {
    if (!rows.length) { el.innerHTML = `<div class="empty">${esc(o.empty || "Not enough sessions yet.")}</div>`; return; }
    const W = width(el), rowH = 30, L = 160, R = 64, T = 4, max = o.max || 10;
    const H = T + rows.length * rowH + 22, pw = W - L - R, xs = (v) => L + (v / max) * pw;
    let g = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Before and after per skill">`;
    for (let v = 0; v <= max; v += max / 5) {
      g += `<line x1="${xs(v)}" x2="${xs(v)}" y1="${T}" y2="${H - 20}" stroke="${v === 0 ? "var(--axis)" : "var(--grid)"}" stroke-width="1"/>`;
      g += `<text x="${xs(v)}" y="${H - 6}" text-anchor="middle">${v}</text>`;
    }
    rows.forEach((r, i) => {
      const cy = T + i * rowH + rowH / 2, d = r.b - r.a;
      g += `<text x="${L - 10}" y="${cy + 4}" text-anchor="end" class="ink" style="font-size:12px">${esc(r.label)}</text>`;
      g += `<line x1="${xs(r.a)}" x2="${xs(r.b)}" y1="${cy}" y2="${cy}" stroke="var(--axis)" stroke-width="2"/>`;
      g += `<circle cx="${xs(r.a)}" cy="${cy}" r="5" fill="var(--deemph)" stroke="var(--surface-solid)" stroke-width="2"/>`;
      g += `<circle cx="${xs(r.b)}" cy="${cy}" r="7" fill="${r.color || "var(--series-1)"}" stroke="var(--surface-solid)" stroke-width="2"/>`;
      const cls = d > 0.25 ? "up" : d < -0.25 ? "down" : "flat";
      const sym = d > 0.25 ? "▲" : d < -0.25 ? "▼" : "•";
      g += `<text x="${W - 4}" y="${cy + 4}" text-anchor="end" style="font-size:12px;font-weight:600;fill:var(--${cls === "up" ? "up-text" : cls === "down" ? "down-text" : "text-secondary"})">${sym} ${d > 0 ? "+" : ""}${d.toFixed(1)}</text>`;
      g += `<rect x="0" y="${T + i * rowH}" width="${W}" height="${rowH}" fill="transparent" data-i="${i}" class="db"/>`;
    });
    el.innerHTML = g + "</svg>";
    const svg = el.querySelector("svg"), tip = tooltip(el);
    el.querySelectorAll(".db").forEach((rect) => {
      rect.addEventListener("mousemove", () => {
        const i = +rect.dataset.i, r = rows[i], k = svg.getBoundingClientRect().width / W;
        tip.show(`<b>${esc(r.label)}</b><br>${esc(o.aLabel || "Before")}: ${r.a.toFixed(1)} → ${esc(o.bLabel || "Now")}: <b>${r.b.toFixed(1)}</b>`, xs(Math.max(r.a, r.b)) * k, (T + i * rowH + 6) * k);
      });
      rect.addEventListener("mouseleave", () => tip.hide());
    });
  }

  /* ---------- heatmap ---------- */
  function heatmap(el, o) {
    const W = width(el), L = 150, T = 6, cellH = 24, B = 26;
    const nC = o.cols.length, cw = Math.max(14, (W - L - 4) / Math.max(nC, 1));
    const H = T + o.rows.length * cellH + B;
    let g = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || "heatmap")}">`;
    o.rows.forEach((r, ri) => {
      const y = T + ri * cellH;
      g += `<text x="${L - 10}" y="${y + cellH / 2 + 4}" text-anchor="end" class="ink" style="font-size:12px">${esc(r.label)}</text>`;
      o.cols.forEach((c, ci) => {
        const v = o.value(r, c), xx = L + ci * cw;
        if (v == null) {
          g += `<rect x="${xx + 1}" y="${y + 1}" width="${cw - 2}" height="${cellH - 2}" rx="3" fill="var(--wash-gray)"/>`;
        } else {
          const t = v / (o.max || 10);
          g += `<rect x="${xx + 1}" y="${y + 1}" width="${cw - 2}" height="${cellH - 2}" rx="3" fill="${seqColor(t)}" data-r="${ri}" data-c="${ci}" class="hm" style="cursor:pointer"/>`;
          if (cw >= 28) g += `<text x="${xx + cw / 2}" y="${y + cellH / 2 + 4}" text-anchor="middle" style="font-size:10.5px;fill:${inkFor(t)};pointer-events:none">${Math.round(v)}</text>`;
        }
      });
    });
    const step = Math.max(1, Math.ceil(nC / Math.floor((W - L) / 60)));
    o.cols.forEach((c, ci) => { if (ci % step === 0) g += `<text x="${L + ci * cw + cw / 2}" y="${H - 8}" text-anchor="middle">${esc(c.label)}</text>`; });
    el.innerHTML = g + "</svg>";
    const svg = el.querySelector("svg"), tip = tooltip(el);
    el.querySelectorAll(".hm").forEach((rect) => {
      const r = o.rows[+rect.dataset.r], c = o.cols[+rect.dataset.c];
      rect.addEventListener("mousemove", () => {
        const k = svg.getBoundingClientRect().width / W;
        tip.show(o.tip(r, c), (+rect.getAttribute("x") + cw / 2) * k, +rect.getAttribute("y") * k);
      });
      rect.addEventListener("mouseleave", () => tip.hide());
      if (o.onClick) rect.addEventListener("click", () => o.onClick(r, c));
    });
  }

  /* ---------- sparkline (string) ---------- */
  function spark(vals, max = 10, color = "var(--series-1)") {
    const W = 200, H = 38, n = vals.length;
    if (!n) return "";
    const x = (i) => (n === 1 ? W / 2 : 5 + (i * (W - 10)) / (n - 1)), y = (v) => H - 5 - (v / max) * (H - 10);
    let g = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">`;
    if (n > 1) g += `<path d="${vals.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join("")}" fill="none" stroke="var(--deemph)" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
    g += `<circle cx="${x(n - 1)}" cy="${y(vals[n - 1])}" r="4" fill="${color}"/>`;
    return g + "</svg>";
  }

  /* ---------- ring meter for one skill (string); animate via animateRings() ---------- */
  function ring(value, max, o = {}) {
    const r = 40, sw = 9, C = 2 * Math.PI * r, f = Math.max(0, Math.min(1, value / max));
    let g = `<svg viewBox="0 0 100 100" role="img" aria-label="${esc(o.label || "")} ${value} of ${max}">`;
    g += `<circle cx="50" cy="50" r="${r}" fill="none" stroke="var(--surface-3)" stroke-width="${sw}"/>`;
    g += `<circle class="ring-arc" cx="50" cy="50" r="${r}" fill="none" stroke="${o.grad || "url(#gPri)"}" stroke-width="${sw}" stroke-linecap="round"
      stroke-dasharray="${C}" stroke-dashoffset="${C}" data-off="${C * (1 - f)}"/>`;
    if (o.avg != null) {
      const a = (o.avg / max) * 2 * Math.PI;
      const x1 = 50 + (r - 8) * Math.cos(a), y1 = 50 + (r - 8) * Math.sin(a), x2 = 50 + (r + 8) * Math.cos(a), y2 = 50 + (r + 8) * Math.sin(a);
      g += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--text-primary)" stroke-width="2.5" stroke-linecap="round"><title>Your average ${o.avg.toFixed(1)}</title></line>`;
    }
    return g + "</svg>";
  }

  /* ---------- 270° hero gauge (string) ---------- */
  function gauge(score) {
    const r = 92, C = 2 * Math.PI * r, arc = 0.75 * C, f = Math.max(0, Math.min(1, (score || 0) / 100));
    let g = `<svg viewBox="0 0 230 210" role="img" aria-label="Overall ${score} of 100">`;
    g += `<g transform="rotate(135 115 115)">`;
    g += `<circle cx="115" cy="115" r="${r}" fill="none" stroke="var(--surface-3)" stroke-width="16" stroke-linecap="round" stroke-dasharray="${arc} ${C}"/>`;
    g += `<circle class="ring-arc" cx="115" cy="115" r="${r}" fill="none" stroke="url(#gHero)" stroke-width="16" stroke-linecap="round" filter="url(#glow)"
      stroke-dasharray="${arc} ${C}" stroke-dashoffset="${arc}" data-off="${arc * (1 - f)}"/>`;
    g += `</g>`;
    [0, 50, 100].forEach((v) => {
      const a = ((135 + 270 * (v / 100)) * Math.PI) / 180, rr = r + 20;
      g += `<text x="${115 + rr * Math.cos(a)}" y="${115 + rr * Math.sin(a) + 4}" text-anchor="middle" style="font-size:10.5px;fill:var(--text-secondary)">${v}</text>`;
    });
    return g + "</svg>";
  }

  function animateRings(root) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      root.querySelectorAll(".ring-arc[data-off]").forEach((c) => (c.style.strokeDashoffset = c.dataset.off));
    }));
  }

  function countUp(root) {
    root.querySelectorAll("[data-count]").forEach((el) => {
      const to = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0), t0 = performance.now(), dur = 1100;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = to.toFixed(dec); return; }
      const step = (t) => {
        const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        el.textContent = (to * e).toFixed(dec);
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  /* ---------- speech timeline: stacked panels sharing one time axis ---------- */
  function timeline(el, o) {
    const W = width(el), L = 46, R = 16, gap = 18, pw = W - L - R;
    const x = lin(0, o.duration, L, L + pw);
    let yCur = 6, g = "";
    const panels = o.panels.map((p) => {
      const top = yCur + 16, h = p.height || 70;
      yCur = top + h + gap;
      return { ...p, top, h, y: lin(p.yMin, p.yMax, top + h, top) };
    });
    const evTop = yCur + 14, evH = 30;
    const H = evTop + evH + 28;
    g += `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Speech timeline">`;
    panels.forEach((p) => {
      g += `<text x="${L}" y="${p.top - 5}" class="title">${esc(p.title)}</text>`;
      if (p.note) g += `<text x="${L + pw}" y="${p.top - 5}" text-anchor="end">${esc(p.note)}</text>`;
      (p.bands || []).forEach((b) => {
        const y0 = p.y(Math.min(b.y1, p.yMax)), y1 = p.y(Math.max(b.y0, p.yMin));
        g += `<rect x="${L}" y="${y0}" width="${pw}" height="${y1 - y0}" fill="${b.color || "var(--wash-1)"}"/>`;
      });
      p.ticks.forEach((v, i) => {
        g += `<line x1="${L}" x2="${L + pw}" y1="${p.y(v)}" y2="${p.y(v)}" stroke="${i === 0 ? "var(--axis)" : "var(--grid)"}" stroke-width="1"/>`;
        g += `<text x="${L - 7}" y="${p.y(v) + 4}" text-anchor="end">${v}</text>`;
      });
      const pts = p.points.filter((q) => q[1] != null);
      if (pts.length > 1) {
        g += `<path d="M${x(pts[0][0])},${p.y(p.yMin)} ${pts.map((q) => `L${x(q[0])},${p.y(Math.max(p.yMin, Math.min(p.yMax, q[1])))}`).join(" ")} L${x(pts[pts.length - 1][0])},${p.y(p.yMin)} Z" fill="url(#gAreaDel)"/>`;
        g += `<path d="${pts.map((q, i) => `${i ? "L" : "M"}${x(q[0])},${p.y(Math.max(p.yMin, Math.min(p.yMax, q[1])))}`).join("")}" fill="none" stroke="var(--del)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;
      }
    });
    // events strip
    g += `<text x="${L}" y="${evTop - 5}" class="title">Fillers and pauses</text>`;
    g += `<rect x="${L}" y="${evTop}" width="${pw}" height="${evH}" rx="6" fill="var(--wash-gray)"/>`;
    o.events.forEach((e) => {
      if (e.kind === "pause") {
        const x0 = x(e.t), x1 = Math.max(x0 + 3, x(e.t + e.dur));
        g += `<rect x="${x0}" y="${evTop + 4}" width="${x1 - x0}" height="${evH / 2 - 5}" rx="2" fill="${e.color}"/>`;
      } else {
        g += `<circle cx="${x(e.t)}" cy="${evTop + evH * 0.74}" r="4" fill="${e.color}" stroke="var(--surface-solid)" stroke-width="1.5"/>`;
      }
    });
    // time axis
    const stepT = o.duration > 150 ? 30 : o.duration > 60 ? 15 : 10;
    for (let t = 0; t <= o.duration + 0.1; t += stepT) {
      g += `<text x="${x(t)}" y="${H - 8}" text-anchor="middle">${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, "0")}</text>`;
    }
    g += `<line class="cx" y1="6" y2="${evTop + evH}" stroke="var(--text-secondary)" stroke-width="1" visibility="hidden"/>`;
    g += `<line class="play" y1="6" y2="${evTop + evH}" stroke="var(--critical)" stroke-width="1.5" visibility="hidden"/>`;
    g += `<rect class="hit" x="${L}" y="0" width="${pw}" height="${evTop + evH}" fill="transparent" style="cursor:pointer"/></svg>`;
    el.innerHTML = g;
    const svg = el.querySelector("svg"), tip = tooltip(el), cx = svg.querySelector(".cx"), hit = svg.querySelector(".hit"), play = svg.querySelector(".play");
    const tAt = (ev) => {
      const r = svg.getBoundingClientRect();
      return Math.max(0, Math.min(o.duration, (((ev.clientX - r.left) / r.width) * W - L) / pw * o.duration));
    };
    hit.addEventListener("mousemove", (ev) => {
      const t = tAt(ev), k = svg.getBoundingClientRect().width / W;
      cx.setAttribute("x1", x(t)); cx.setAttribute("x2", x(t)); cx.setAttribute("visibility", "visible");
      tip.show(o.tooltip(t), x(t) * k, (evTop + evH) * k, true);
    });
    hit.addEventListener("mouseleave", () => { tip.hide(); cx.setAttribute("visibility", "hidden"); });
    if (o.onClick) hit.addEventListener("click", (ev) => o.onClick(tAt(ev)));
    return {
      setPlayhead(t) {
        if (t == null) return play.setAttribute("visibility", "hidden");
        play.setAttribute("x1", x(t)); play.setAttribute("x2", x(t)); play.setAttribute("visibility", "visible");
      },
    };
  }

  return { line, hbars, dumbbell, heatmap, spark, ring, gauge, animateRings, countUp, timeline, tooltip, esc, seqColor };
})();
