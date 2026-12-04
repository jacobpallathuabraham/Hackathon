/* ERLY Handwriting Studio — brush quality lab (development tool, not linked from the student interface).
   Every brush is drawn on the same 15 reference paths by the PRODUCTION renderer (HWS.render), at a chosen zoom and
   device pixel ratio, from simulated raw input: samples at a fixed input rate, positions quantised to the device-pixel
   grid and timestamps to 1 ms — the same imperfections real pointer input has. Nothing here is hand-drawn artwork.
   URL options: ?zoom=1&input=stylus|mouse&brushes=fountain,pencil&size=4&dpr=2 */
(function () {
  'use strict';
  const H = window.HWS, q = new URLSearchParams(location.search);
  const ZOOM = +(q.get('zoom') || 1), INPUT = q.get('input') || 'stylus', SIZE = +(q.get('size') || 4), DPR = +(q.get('dpr') || Math.min(2.5, devicePixelRatio || 1));
  const BR = (q.get('brushes') || Object.keys(H.BRUSHES).join(',')).split(',').filter(b => H.BRUSHES[b]);
  const CW = 230, CH = 150; // one cell, in page units
  // a raw-input simulator: walk a parametric path at a speed profile, emit samples every `hz`, quantise like hardware
  function sim(fn, o = {}) { const hz = o.hz || (INPUT === 'mouse' ? 125 : 240), dt = 1000 / hz, total = o.ms || 600, pts = []; let t = 0;
    for (let k = 0; t <= total; k++, t = k * dt) { const u = (o.ease || (x => x))(t / total), [x, y] = fn(u), pr = o.press ? o.press(u) : INPUT === 'mouse' ? 0.5 : 0.35 + 0.4 * Math.sin(Math.PI * u), q2 = 1 / (ZOOM * DPR);
      pts.push([Math.round(x / q2) * q2, Math.round(y / q2) * q2, INPUT === 'mouse' ? 0.5 : +pr.toFixed(3), Math.round(t), o.tilt != null ? o.tilt : 0]); }
    return pts; }
  const ease = u => u * u * (3 - 2 * u);
  const glyphPath = (txt, x0, y0, size, ms) => { const out = []; let cx = x0; for (const ch of txt) { const g = HWSP.glyph(ch); if (!g) { cx += size * 0.4; continue; } g.strokes.forEach(st => { const L = st.length; out.push(sim(u => { const i = Math.min(L - 1, u * (L - 1)), a = Math.floor(i), f = i - a, b = Math.min(L - 1, a + 1); return [cx + (st[a][0] + (st[b][0] - st[a][0]) * f - (st[a][1] - 100) * 0.12) * size / 100, y0 + (st[a][1] + (st[b][1] - st[a][1]) * f) * size / 100]; }, { ms: ms || 260, ease })); }); cx += (g.w + 10) * size / 100; } return out; };
  const PATHS = [
    ['Straight line', () => [sim(u => [20 + 190 * u, 75], { ease })]],
    ['Gentle curve', () => [sim(u => [20 + 190 * u, 105 - Math.sin(u * Math.PI) * 55], { ease })]],
    ['Tight curve', () => [sim(u => { const a = u * Math.PI * 1.9; return [60 + 120 * u - Math.sin(a) * 9, 75 - Math.cos(a) * 30 + 30]; }, { ease, ms: 500 })]],
    ['Spiral', () => [sim(u => { const a = u * Math.PI * 5, r = 6 + 52 * u; return [115 + Math.cos(a) * r, 75 + Math.sin(a) * r * 0.95]; }, { ms: 1100 })]],
    ['Circle', () => [sim(u => { const a = -Math.PI / 2 + u * Math.PI * 2.04; return [115 + Math.cos(a) * 55, 75 + Math.sin(a) * 55]; }, { ms: 700 })]],
    ['Sharp corner', () => [sim(u => (u < 0.5 ? [30 + 85 * u * 2, 125 - 100 * u * 2] : [115 + 85 * (u - 0.5) * 2, 25 + 100 * (u - 0.5) * 2]), { ms: 500 })]],
    ['Long stroke', () => [sim(u => [15 + 200 * u, 75 + Math.sin(u * Math.PI * 6) * 40 * Math.sin(u * Math.PI)], { ms: 1600 })]],
    ['Fast stroke', () => [sim(u => [20 + 190 * u, 110 - 70 * u + Math.sin(u * 6) * 8], { ms: 90, hz: 120 })]],
    ['Slow stroke', () => [sim(u => [20 + 190 * u, 40 + 70 * u + Math.sin(u * 6) * 8], { ms: 2400 })]],
    ['Pressure change', () => [sim(u => [20 + 190 * u, 75 + Math.sin(u * Math.PI * 2) * 22], { ms: 900, press: u => 0.05 + 0.95 * Math.sin(Math.PI * u) ** 2 })]],
    ['Taps', () => [[[60, 75, 0.5, 0]], [[115, 75, 0.8, 0], [115.4, 75.2, 0.8, 16]], [[170, 75, 0.3, 0]]]],
    ['Overlaps', () => [sim(u => [25 + 180 * u, 45 + 60 * u], { ms: 400 }), sim(u => [25 + 180 * u, 105 - 60 * u], { ms: 400 }), sim(u => [25 + 180 * u, 75], { ms: 400 }), sim(u => [25 + 180 * u, 78], { ms: 400 })]],
    ['Small letters', () => glyphPath('handwriting', 12, 48, 34, 180)],
    ['Large letters', () => glyphPath('Ag', 30, 12, 112, 420)],
    ['Shading', () => [sim(u => { const k = u * 22, i = Math.floor(k), f = k - i, x = 25 + u * 180; return [x, i % 2 ? 125 - 100 * f : 25 + 100 * f]; }, { ms: 2200, tilt: 0.75 })]]
  ];
  function draw() {
    const root = document.getElementById('lab'); root.innerHTML = '';
    const head = document.createElement('div'); head.className = 'lab-head'; head.innerHTML = `<h1>Brush quality lab</h1><p>Production renderer · zoom ${Math.round(ZOOM * 100)}% · device pixel ratio ${DPR} · ${INPUT === 'mouse' ? 'mouse input (no pressure, 125 Hz)' : 'stylus input (pressure, 240 Hz)'} · size ${SIZE}</p>
      <p class="lab-ctl">${[0.25, 0.5, 0.55, 0.75, 1, 1.5, 2, 4].map(z => `<a href="?${new URLSearchParams(Object.assign(Object.fromEntries(q), { zoom: z }))}" class="${z === ZOOM ? 'on' : ''}">${Math.round(z * 100)}%</a>`).join('')} · <a href="?${new URLSearchParams(Object.assign(Object.fromEntries(q), { input: INPUT === 'mouse' ? 'stylus' : 'mouse' }))}">switch to ${INPUT === 'mouse' ? 'stylus' : 'mouse'}</a></p>`; root.appendChild(head);
    const labels = document.createElement('div'); labels.className = 'lab-row lab-cols'; labels.innerHTML = '<span></span>' + PATHS.map(p => `<span style="width:${CW * ZOOM}px">${p[0]}</span>`).join(''); root.appendChild(labels);
    const page = { w: CW * PATHS.length, h: CH, paper: 'blank', paperOpt: {} };
    BR.forEach(br => { const row = document.createElement('div'); row.className = 'lab-row'; const name = document.createElement('span'); name.className = 'lab-name'; name.textContent = H.brushName(br); row.appendChild(name);
      const c = document.createElement('canvas'), W = CW * PATHS.length * ZOOM, Hh = CH * ZOOM; c.width = Math.round(W * DPR); c.height = Math.round(Hh * DPR); c.style.width = W + 'px'; c.style.height = Hh + 'px'; c.dataset.brush = br; row.appendChild(c); root.appendChild(row);
      const g = c.getContext('2d'); g.fillStyle = '#fffdf8'; g.fillRect(0, 0, c.width, c.height); g.setTransform(ZOOM * DPR, 0, 0, ZOOM * DPR, 0, 0);
      g.strokeStyle = 'rgba(70,120,200,.18)'; g.lineWidth = 1 / (ZOOM * DPR); for (let i = 1; i < PATHS.length; i++) { g.beginPath(); g.moveTo(i * CW, 0); g.lineTo(i * CW, CH); g.stroke(); }
      PATHS.forEach(([n, mk], i) => { // under the overlap and letter tests, some printed text to check readability through highlighter / marker
        if (n === 'Overlaps' || n === 'Small letters') { g.save(); g.fillStyle = '#1c1b19'; g.font = '600 15px Georgia, serif'; g.fillText('readable text underneath', i * CW + 22, 82); g.restore(); }
        mk().forEach((pts, k) => { const item = { t: 'stroke', id: `lab-${br}-${i}-${k}`, brush: br, color: br === 'highlighter' ? '#ffd400' : br === 'marker' ? '#1f4fd1' : br === 'watercolour' ? '#2f6db5' : '#1c1b19', size: br === 'highlighter' ? SIZE * 1.4 : SIZE, opacity: 1, opt: {}, pr: INPUT !== 'mouse', z: 1, pts: pts.map(p => [p[0] + i * CW, p[1], p[2], p[3], p[4] || 0]) }; H.render(g, item, page, {}); }); }); });
    document.body.dataset.ready = '1';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', draw); else draw();
  window.HWSLAB = { PATHS, sim, draw };
})();
