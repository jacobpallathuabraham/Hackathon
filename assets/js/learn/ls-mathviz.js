/* ERLY Learning Studio — the Mathematics visualisation layer (v48), built on the experience kit (ls-kit.js).

   The kit already gives every experience a crisp canvas (K.stage), eased values (K.spring), one sleeping animation loop
   (K.motor) and keyboard-operable controls (K.controls). This layer adds what mathematics needs on top:
   • MX.C        one colour per KIND of quantity, the same in every maths experience: input (blue), output (amber),
                 rate/slope (pink), accumulated area (teal), the model/curve (violet), a real-world object (orange).
                 A colour therefore means the same thing everywhere — the equation chip, the graph and the scene agree.
   • MX.lab      the dark "laboratory" backdrop (both themes) on which everything is drawn.
   • MX.axes     a graph with tick labels, axis TITLES and UNITS ("distance (km)") and mapping functions.
   • MX.curve    a function drawn exactly (adaptive sampling, breaks at discontinuities), optionally only up to a
                 fraction — so a curve can draw itself, and up to an x — so it can be traced.
   • MX.point / MX.tag   a marked point and a readable label box (never tiny text on the curve).
   • MX.eq       an equation in HTML whose parts carry the colours of the quantities they stand for.
   • MX.guide    the guided discovery strip: Discover → Experiment → Observe → Understand → Apply. Each step has a
                 short text and an optional "try this" action that sets the model; the student can also just explore.
   All drawing reads the experience's single state object; nothing here keeps its own copy of the numbers. */
(function () {
  'use strict';
  const LS = window.LS, T = LS.T, esc = LS.esc;
  const MX = {};
  MX.C = { x: '#60a5fa', y: '#fbbf24', slope: '#f472b6', area: '#2dd4bf', model: '#a78bfa', real: '#fb923c', ok: '#34d399', ink: '#e8ecff', muted: '#a3acd6', grid: 'rgba(160,175,255,.12)', axis: 'rgba(200,210,255,.55)' };
  const fmt = (v, d = 2) => { if (!isFinite(v)) return '—'; const r = Math.abs(v) < 1e-12 ? 0 : v; const s = (+r.toFixed(d)).toString(); return s.replace('-', '−'); };
  MX.fmt = fmt;

  /* the laboratory backdrop: a deep gradient with a faint dot grid (both themes — it is the "screen" of the lab) */
  MX.lab = (G, W, H, tint) => { const g = G.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#111735'); g.addColorStop(1, '#090d20'); G.fillStyle = g; G.fillRect(0, 0, W, H);
    if (tint) { const r = G.createRadialGradient(W * 0.75, -H * 0.1, 10, W * 0.75, -H * 0.1, W * 0.9); r.addColorStop(0, tint); r.addColorStop(1, 'rgba(0,0,0,0)'); G.fillStyle = r; G.fillRect(0, 0, W, H); } };

  const text = (G, t, x, y, o = {}) => { G.font = `${o.w || 500} ${o.s || 13}px ui-sans-serif, system-ui, -apple-system, sans-serif`; G.fillStyle = o.c || MX.C.ink; G.textAlign = o.a || 'left'; G.textBaseline = o.b || 'alphabetic'; G.fillText(t, x, y); };
  MX.text = text;
  const nice = (span, n) => { const raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p; return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p; };

  /* box = [x, y, w, h] in stage units; xr / yr = [min, max]; o: { xl, yl (titles with units), xstep, ystep, xfmt, yfmt, grid } */
  MX.axes = (G, box, xr, yr, o = {}) => {
    const [bx, by, bw, bh] = box, X = x => bx + (x - xr[0]) / (xr[1] - xr[0]) * bw, Y = y => by + bh - (y - yr[0]) / (yr[1] - yr[0]) * bh;
    const xs = o.xstep || nice(xr[1] - xr[0], 6), ys = o.ystep || nice(yr[1] - yr[0], 5), xf = o.xfmt || (v => fmt(v, 2)), yf = o.yfmt || (v => fmt(v, 2));
    G.save(); G.lineWidth = 1; G.strokeStyle = MX.C.grid;
    for (let v = Math.ceil(xr[0] / xs) * xs; v <= xr[1] + 1e-9; v += xs) { G.beginPath(); G.moveTo(X(v), by); G.lineTo(X(v), by + bh); G.stroke(); }
    for (let v = Math.ceil(yr[0] / ys) * ys; v <= yr[1] + 1e-9; v += ys) { G.beginPath(); G.moveTo(bx, Y(v)); G.lineTo(bx + bw, Y(v)); G.stroke(); }
    const ax = Math.min(Math.max(0, xr[0]), xr[1]), ay = Math.min(Math.max(0, yr[0]), yr[1]);
    G.strokeStyle = MX.C.axis; G.lineWidth = 1.5; G.beginPath(); G.moveTo(bx, Y(ay)); G.lineTo(bx + bw, Y(ay)); G.moveTo(X(ax), by); G.lineTo(X(ax), by + bh); G.stroke();
    for (let v = Math.ceil(xr[0] / xs) * xs; v <= xr[1] + 1e-9; v += xs) if (Math.abs(v) > 1e-9 || ax !== 0) text(G, xf(v), X(v), Y(ay) + 15, { a: 'center', s: 11, c: MX.C.muted });
    for (let v = Math.ceil(yr[0] / ys) * ys; v <= yr[1] + 1e-9; v += ys) if (Math.abs(v) > 1e-9 || ay !== 0) text(G, yf(v), X(ax) - 6, Y(v) + 4, { a: 'right', s: 11, c: MX.C.muted });
    // the x title sits below the tick labels when the axis is the bottom edge (so it never collides with points on the curve)
    if (o.xl) { const bottom = Math.abs(Y(ay) - (by + bh)) < 1; text(G, o.xl, bx + bw, bottom ? Y(ay) + 31 : Y(ay) - 8, { a: 'right', s: 12, w: 650, c: o.xc || MX.C.x }); }
    if (o.yl) text(G, o.yl, X(ax) + 8, by + 12, { a: 'left', s: 12, w: 650, c: o.yc || MX.C.y });
    G.restore();
    return { X, Y, box, xr, yr, ix: px => xr[0] + (px - bx) / bw * (xr[1] - xr[0]), iy: py => yr[0] + (by + bh - py) / bh * (yr[1] - yr[0]), inside: (x, y) => x >= xr[0] && x <= xr[1] && y >= yr[0] && y <= yr[1] };
  };

  /* f drawn from x0 to x1 (up to `to`, or a fraction `frac` of the span), breaking where f is undefined or jumps */
  MX.curve = (G, A, f, x0, x1, col, w = 3, o = {}) => {
    const end = o.to != null ? Math.min(x1, o.to) : x0 + (x1 - x0) * (o.frac == null ? 1 : o.frac); if (end <= x0) return;
    const n = Math.max(60, Math.round((A.X(end) - A.X(x0)) / 1.5)), [by, bh] = [A.box[1], A.box[3]];
    G.save(); G.beginPath(); G.rect(A.box[0] - 2, by - 2, A.box[2] + 4, bh + 4); G.clip();
    G.strokeStyle = col; G.lineWidth = w; G.lineJoin = 'round'; G.lineCap = 'round'; if (o.dash) G.setLineDash(o.dash); if (o.alpha != null) G.globalAlpha = o.alpha;
    G.beginPath(); let pen = false, py = null;
    for (let i = 0; i <= n; i++) { const x = x0 + (end - x0) * i / n, y = f(x); if (!isFinite(y)) { pen = false; continue; } const sy = A.Y(y); if (pen && py != null && Math.abs(sy - py) > bh * 1.5) pen = false; if (pen) G.lineTo(A.X(x), sy); else G.moveTo(A.X(x), sy); pen = true; py = sy; }
    G.stroke(); G.restore();
  };
  MX.fill = (G, A, f, x0, x1, col, base = 0) => { if (x1 <= x0) return; const n = 120; G.save(); G.fillStyle = col; G.beginPath(); G.moveTo(A.X(x0), A.Y(base)); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; G.lineTo(A.X(x), A.Y(f(x))); } G.lineTo(A.X(x1), A.Y(base)); G.closePath(); G.fill(); G.restore(); };
  MX.point = (G, x, y, col, r = 6, ring) => { G.save(); if (ring) { G.fillStyle = col; G.globalAlpha = 0.22; G.beginPath(); G.arc(x, y, r * 2.2, 0, 7); G.fill(); G.globalAlpha = 1; } G.fillStyle = col; G.beginPath(); G.arc(x, y, r, 0, 7); G.fill(); G.lineWidth = 2; G.strokeStyle = '#0b1020'; G.stroke(); G.restore(); };
  /* a readable label box anchored at (x, y); it flips side to stay inside [0, W] */
  MX.tag = (G, t, x, y, col, W = 800, o = {}) => { G.save(); G.textAlign = 'left'; G.font = `600 ${o.s || 12.5}px ui-sans-serif, system-ui, sans-serif`; const w = G.measureText(t).width + 14, h = (o.s || 12.5) + 10; let tx = x + 10, ty = y - h - 8; if (tx + w > W - 4) tx = x - w - 10; if (ty < 4) ty = y + 10;
    G.fillStyle = 'rgba(9,13,32,.88)'; G.strokeStyle = col; G.lineWidth = 1.2; G.beginPath(); G.roundRect ? G.roundRect(tx, ty, w, h, 7) : G.rect(tx, ty, w, h); G.fill(); G.stroke(); G.fillStyle = col; G.textBaseline = 'middle'; G.fillText(t, tx + 7, ty + h / 2 + 0.5); G.restore(); };
  MX.arrow = (G, x0, y0, x1, y1, col, w = 2.5) => { const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0); if (L < 1) return; G.save(); G.strokeStyle = col; G.fillStyle = col; G.lineWidth = w; G.beginPath(); G.moveTo(x0, y0); G.lineTo(x1 - Math.cos(a) * 8, y1 - Math.sin(a) * 8); G.stroke(); G.beginPath(); G.moveTo(x1, y1); G.lineTo(x1 - Math.cos(a - 0.45) * 11, y1 - Math.sin(a - 0.45) * 11); G.lineTo(x1 - Math.cos(a + 0.45) * 11, y1 - Math.sin(a + 0.45) * 11); G.closePath(); G.fill(); G.restore(); };

  /* the equation chip: parts = ['F', ' = ', ['m', 'slope'], ' × ', ['d', 'x'], ' + ', ['c', 'y']] — a [text, kind] pair is coloured */
  MX.eq = parts => `<span class="mx-eq">${parts.map(p => Array.isArray(p) ? `<b style="color:${MX.C[p[1]] || p[1]}">${esc(String(p[0]))}</b>` : esc(p)).join('')}</span>`;

  /* the guided discovery strip. steps: [{ k: 'discover'|'experiment'|'observe'|'understand'|'apply', t: markdown, act?: () => void, actLabel }] */
  const NAMES = { discover: T('Discover', 'اكتشف'), experiment: T('Experiment', 'جرّب'), observe: T('Observe', 'لاحظ'), understand: T('Understand', 'افهم'), apply: T('Apply', 'طبّق') };
  MX.guide = (host, steps) => {
    const el = document.createElement('section'); el.className = 'mx-guide'; el.setAttribute('aria-label', T('Guided discovery', 'اكتشاف موجّه'));
    el.innerHTML = `<ol class="mx-guide__tabs" role="tablist">${steps.map((s, i) => `<li><button type="button" role="tab" data-mg="${i}" aria-selected="${i === 0}"><span>${i + 1}</span>${NAMES[s.k] || s.k}</button></li>`).join('')}</ol><div class="mx-guide__body" role="tabpanel" aria-live="polite"></div>`;
    host.appendChild(el); const body = el.querySelector('.mx-guide__body'); let cur = 0;
    const show = i => { cur = i; const s = steps[i]; el.querySelectorAll('[data-mg]').forEach(b => b.setAttribute('aria-selected', String(+b.dataset.mg === i)));
      body.innerHTML = `<p>${LS.inline ? LS.inline(s.t) : esc(s.t)}</p><div class="mx-guide__row">${s.act ? `<button type="button" class="ls-btn ls-btn--sm ls-btn--accent" data-mga>${esc(s.actLabel || T('Show me', 'أرني'))}</button>` : ''}${i < steps.length - 1 ? `<button type="button" class="ls-btn ls-btn--sm" data-mgn>${T('Next', 'التالي')}: ${NAMES[steps[i + 1].k] || ''} →</button>` : ''}</div>`; };
    el.addEventListener('click', e => { const t = e.target.closest('[data-mg]'); if (t) return show(+t.dataset.mg); if (e.target.closest('[data-mga]') && steps[cur].act) steps[cur].act(); if (e.target.closest('[data-mgn]')) { show(cur + 1); el.querySelector(`[data-mg="${cur}"]`).focus(); } });
    el.addEventListener('keydown', e => { const t = e.target.closest('[data-mg]'); if (!t) return; const n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!n) return; e.preventDefault(); const i = (+t.dataset.mg + n + steps.length) % steps.length; /* from the focused step */ show(i); el.querySelector(`[data-mg="${i}"]`).focus(); });
    show(0); return { el, show, current: () => cur };
  };

  /* a smooth 0→1 progress used to let curves draw themselves after a change (reduced motion: always 1) */
  MX.reveal = (K) => { const s = K.spring(1, 5); return { s, restart() { if (K.reduced()) return; s.v = 0; s.t = 1; } }; };
  LS.MX = MX;
})();
