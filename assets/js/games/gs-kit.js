/* ERLY Learning Games Studio — the shared kit for the subject games (v52).
   The player in games.js runs every game as a series of missions: it shows the intro, the mission counter, pause / skip /
   stop, the results and the history entry. A subject game is a module in assets/js/games/gs-<id>.js, loaded only when it
   is opened, that registers   GSTUDIO.register(id, { play(stage, mission, ctx) → Promise<{ ok, part, concept, learned }> }).
   This file gives those modules the same building blocks so each game keeps its own look but behaves reliably:
   crisp canvases, labelled sliders, theme colours read from the studio tokens, number formatting and three.js loading. */
(function () {
  'use strict';
  const T = (en, ar) => (window.I18N ? I18N.t(en, ar) : en);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('a11y-still');
  const mods = {}, wait = {};
  const V = 52.2;
  // loads assets/js/games/gs-<id>.js once; resolves with the registered module
  function need(id) {
    if (mods[id]) return Promise.resolve(mods[id]);
    if (!wait[id]) wait[id] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = `assets/js/games/gs-${id}.js?v=${V}`; s.onload = () => (mods[id] ? res(mods[id]) : rej(new Error('module did not register: ' + id))); s.onerror = () => { delete wait[id]; rej(new Error('could not load ' + id)); }; document.head.appendChild(s); });
    return wait[id];
  }
  // studio colours, read from CSS custom properties so canvases follow the theme
  function colors(el) { const cs = getComputedStyle(el || document.documentElement), v = k => cs.getPropertyValue(k).trim();
    return { bg: v('--gs-bg') || '#080d1c', bg2: v('--gs-bg2') || '#10182a', surface: v('--gs-surface') || '#172238', ink: v('--gs-ink') || '#f3f5fc', mut: v('--gs-mut') || '#a7b2c8', line: v('--gs-line') || 'rgba(167,178,200,.2)',
      a1: v('--gs-a1') || '#49d9e8', a2: v('--gs-a2') || '#9875ff', gold: v('--gs-gold') || '#ffc857', ok: v('--gs-ok') || '#45c995', bad: v('--gs-bad') || '#ff7a7a', dark: document.documentElement.dataset.theme !== 'light' }; }
  // a canvas in logical units (W × H) that stays sharp at any size; redraw() is called on resize
  function canvas(host, W, H, label) {
    const cv = document.createElement('canvas'); cv.className = 'gs-cv'; cv.setAttribute('role', 'img'); if (label) cv.setAttribute('aria-label', label); host.appendChild(cv);
    const S = { cv, g: cv.getContext('2d'), W, H, k: 1, redraw: null };
    S.fit = () => { const w = cv.clientWidth || W, dpr = Math.min(2, devicePixelRatio || 1); S.k = w / W; cv.width = Math.round(w * dpr); cv.height = Math.round(w * H / W * dpr); cv.style.height = (w * H / W) + 'px'; S.g.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); if (S.redraw) S.redraw(); };
    S.pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
    const ro = new ResizeObserver(() => S.fit()); ro.observe(cv); S.fit();
    S.destroy = () => ro.disconnect();
    return S;
  }
  // a labelled range input; read with +el.value. o: { id, label, min, max, step, val, unit, dp }
  const slider = o => `<label class="gs-range"><span><b>${o.label}</b><output data-out="${o.id}">${fmt(o.val, o.dp)}${o.unit || ''}</output></span><input type="range" data-r="${o.id}" min="${o.min}" max="${o.max}" step="${o.step}" value="${o.val}" aria-label="${esc(String(o.label).replace(/<[^>]+>/g, ''))}"></label>`;
  // wires every slider in `root`: keeps its readout in sync and calls on(id, value)
  function bindSliders(root, specs, on) {
    root.querySelectorAll('[data-r]').forEach(r => r.addEventListener('input', () => { const s = specs.find(x => x.id === r.dataset.r) || {}; root.querySelector(`[data-out="${r.dataset.r}"]`).textContent = fmt(+r.value, s.dp) + (s.unit || ''); on(r.dataset.r, +r.value); }));
  }
  const fmt = (v, dp) => { if (!isFinite(v)) return '—'; const d = dp == null ? (Number.isInteger(v) ? 0 : 2) : dp; return (+v.toFixed(d)).toString().replace('-', '−'); };
  // the player's feedback line, a short sound and a result object in one call
  const result = (ctx, ok, part, concept, learned) => { ctx.feedback(ok); return { ok, part: Math.max(0, Math.min(1, part)), concept, learned }; };
  // easing + a promise-based tween that respects reduced motion and pause
  const ease = t => 1 - Math.pow(1 - t, 3);
  function tween(ms, step, ctx) { return new Promise(res => { if (still()) { step(1); return res(); } let t = 0, last = performance.now(); const f = now => { if (ctx && ctx.gone && ctx.gone()) return res(); const dt = now - last; last = now; if (!(ctx && ctx.paused && ctx.paused())) t += dt; const k = Math.min(1, t / ms); step(k); if (k < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); }); }
  const loadThree = () => Promise.all([import('three'), import('three/addons/controls/OrbitControls.js')]).then(([THREE, oc]) => ({ THREE, OrbitControls: oc.OrbitControls })).catch(() => null);
  const hasGL = () => { try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } };
  window.GSTUDIO = { register: (id, m) => { mods[id] = m; }, has: id => !!mods[id], need, kit: { T, esc, still, colors, canvas, slider, bindSliders, fmt, result, ease, tween, loadThree, hasGL } };
})();
