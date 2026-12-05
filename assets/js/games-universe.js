/* ERLY Arcade (v55) — the hero's miniature universe.
   Seven objects, one for each kind of idea the arcade holds: a curve (Function Runner), a solid (Geometry Forge), a
   molecule (Molecule Builder), a ringed planet (Gravity Lab), an algorithm grid (Algorithm Quest), a tree (Ecosystem
   Builder) and a tower of discs (Tower Shift). Pointing at one lights it and names it; clicking opens that game.

   Cost discipline: three.js loads only after the page is idle and the hero is on screen; one requestAnimationFrame loop
   runs only while the hero is visible, the tab is visible and no game window is open; everything is disposed on
   pagehide. Without WebGL, with "Low-performance" graphics, or if three.js fails to load, the flat SVG version (same
   objects, same clicks) stays. With reduced motion the scene is still and redraws only when the pointer moves. The
   keyboard path is the list of named links under the scene — the canvas itself is decoration (aria-hidden). */
const fig = document.getElementById('axUni');
if (fig) init();

function init() {
  const X = window.GMAX || { UNI: [], FALLBACK: '' }, stage = fig.querySelector('.ax-uni__stage'), fb = fig.querySelector('.ax-uni__fb'), tip = fig.querySelector('.ax-uni__tip'), keys = fig.querySelector('.ax-uni__keys');
  const T = (en, ar) => (window.I18N ? I18N.t(en, ar) : en), L = p => T(p[0], p[1]);
  const titleOf = id => { const g = window.ERLY && ERLY.games && ERLY.games.list().find(x => x.id === id); return g ? L(g.title) : id; };
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const open = (id, src) => {
    if (window.ERLY && ERLY.games && ERLY.games.play) { ERLY.games.play(id, fig); return; }
    location.href = 'games.html?play=' + encodeURIComponent(id); // the games are not ready: a plain link still works
  };
  // the accessible layer: a named link for each object (works without JS too, via ?play=)
  const drawKeys = () => { keys.innerHTML = X.UNI.map(u => `<li><a href="games.html?play=${u.id}" data-uni-key="${u.id}"><i class="ax-dot ax-c-${u.key}" aria-hidden="true"></i><span class="ax-uni__kn">${L(u.name)}</span><span class="ax-uni__kg">${titleOf(u.id)}</span></a></li>`).join(''); };
  drawKeys(); if (window.I18N && I18N.onChange) I18N.onChange(drawKeys);
  keys.addEventListener('click', e => { const a = e.target.closest('[data-uni-key]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); open(a.dataset.uniKey); });
  const hoverKey = (id, on) => { const a = keys.querySelector(`[data-uni-key="${id}"]`); if (a) a.classList.toggle('is-hot', on); };

  // flat fallback (also the poster shown until WebGL is ready)
  fb.innerHTML = X.FALLBACK;
  fb.addEventListener('click', e => { const o = e.target.closest('[data-uni]'); if (o) open(o.dataset.uni); });
  fb.addEventListener('pointerover', e => { const o = e.target.closest('[data-uni]'); if (o) hoverKey(o.dataset.uni, true); });
  fb.addEventListener('pointerout', e => { const o = e.target.closest('[data-uni]'); if (o) hoverKey(o.dataset.uni, false); });
  fig.classList.add('is-ready');

  const settings = () => (window.ERLY && ERLY.games && ERLY.games.settings ? ERLY.games.settings() : {});
  const glOK = (() => { try { const c = document.createElement('canvas'); return !!(window.WebGL2RenderingContext && c.getContext('webgl2')) || !!c.getContext('webgl'); } catch (e) { return false; } })();
  if (!glOK || settings().quality === 'low' || /[?&]nogl\b/.test(location.search)) { fig.classList.add('is-flat'); return; }
  // start after first paint, when idle and the hero is (or comes) on screen
  const idle = window.requestIdleCallback || (f => setTimeout(f, 200));
  const io0 = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io0.disconnect(); idle(() => import('three').then(build).catch(() => fig.classList.add('is-flat')), { timeout: 1200 }); } });
  io0.observe(fig);

  function build(THREE) {
    const cv = document.createElement('canvas'); cv.className = 'ax-uni__gl';
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'low-power' }); } catch (e) { fig.classList.add('is-flat'); return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    stage.insertBefore(cv, tip);
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    cam.position.set(0, 2.2, 12.5); cam.lookAt(0, 0, 0);
    scene.add(new THREE.HemisphereLight(0xfff1e0, 0x1a1c2a, 1.15));
    const key = new THREE.DirectionalLight(0xffffff, 2.1); key.position.set(4, 6, 6); scene.add(key);
    const rim = new THREE.DirectionalLight(0xff8a6a, 1.4); rim.position.set(-6, 2, -4); scene.add(rim);

    const col = k => new THREE.Color((getComputedStyle(fig).getPropertyValue('--uni-' + k) || '#ff7a5c').trim());
    const disposables = [], tinted = [];
    const mat = (k, o) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color: col(k), roughness: 0.42, metalness: 0.08, emissive: col(k), emissiveIntensity: 0.06 }, o || {})); disposables.push(m); tinted.push([m, k]); return m; };
    // light/dark: the objects take the theme's tones
    const retint = () => { tinted.forEach(([m, k]) => { m.color.copy(col(k)); m.emissive.copy(col(k)); }); ringM.color.copy(col('line')); dirty = true; };
    const geo = g => (disposables.push(g), g);
    const world = new THREE.Group(); scene.add(world);
    // the orbit: two faint ellipses and a soft core
    const ringM = new THREE.LineBasicMaterial({ color: col('line'), transparent: true, opacity: 0.35 }); disposables.push(ringM);
    [[4.6, 2.6], [2.8, 1.6]].forEach(([a, b]) => { const pts = []; for (let i = 0; i <= 128; i++) { const t = i / 128 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(t) * a, 0, Math.sin(t) * b)); } world.add(new THREE.Line(geo(new THREE.BufferGeometry().setFromPoints(pts)), ringM)); });
    const core = new THREE.Mesh(geo(new THREE.IcosahedronGeometry(0.42, 3)), mat('core', { emissiveIntensity: 0.9, roughness: 0.2 })); world.add(core);

    const make = {
      curves() { const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40, x = (t - 0.5) * 2.2; pts.push(new THREE.Vector3(x, Math.sin(t * Math.PI * 1.5) * 0.55, Math.cos(t * Math.PI) * 0.25)); } return new THREE.Mesh(geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.11, 10)), mat('maths')); },
      geometry() { const g = new THREE.Group(), m = new THREE.Mesh(geo(new THREE.IcosahedronGeometry(0.72, 0)), mat('maths', { flatShading: true, roughness: 0.3 })); const e = new THREE.LineSegments(geo(new THREE.EdgesGeometry(m.geometry)), ringM); g.add(m, e); return g; },
      molecules() { const g = new THREE.Group(), O = new THREE.Mesh(geo(new THREE.SphereGeometry(0.42, 24, 16)), mat('chemistry')), hg = geo(new THREE.SphereGeometry(0.26, 20, 14)), hm = mat('ivory'); const bm = mat('ivory', { roughness: 0.6 }), bg = geo(new THREE.CylinderGeometry(0.06, 0.06, 0.62, 8));
        g.add(O); [[-1, -0.7], [1, -0.7]].forEach(([sx, sy]) => { const h = new THREE.Mesh(hg, hm); h.position.set(sx * 0.62, sy * 0.62, 0); g.add(h); const b = new THREE.Mesh(bg, bm); b.position.set(sx * 0.31, sy * 0.31, 0); b.rotation.z = Math.atan2(sy, sx) + Math.PI / 2; g.add(b); }); return g; },
      planets() { const g = new THREE.Group(), p = new THREE.Mesh(geo(new THREE.SphereGeometry(0.62, 32, 24)), mat('physics')), r = new THREE.Mesh(geo(new THREE.RingGeometry(0.85, 1.12, 48)), mat('ivory', { side: THREE.DoubleSide, transparent: true, opacity: 0.75 })); r.rotation.x = Math.PI / 2.3; g.add(p, r); return g; },
      algorithms() { const g = new THREE.Group(), bg = geo(new THREE.BoxGeometry(0.34, 0.34, 0.34)), on = mat('cs'), off = mat('slate', { roughness: 0.7 }), path = [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2]]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const lit = path.some(([a, b]) => a === i && b === j), c = new THREE.Mesh(bg, lit ? on : off); c.position.set((i - 1) * 0.42, (lit ? 0.12 : 0), (j - 1) * 0.42); g.add(c); } g.rotation.x = 0.5; return g; },
      ecosystems() { const g = new THREE.Group(), lm = mat('biology', { flatShading: true }), c1 = new THREE.Mesh(geo(new THREE.ConeGeometry(0.55, 0.8, 7)), lm), c2 = new THREE.Mesh(geo(new THREE.ConeGeometry(0.42, 0.66, 7)), lm), tr = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.09, 0.11, 0.4, 8)), mat('bark')); c1.position.y = 0.05; c2.position.y = 0.48; tr.position.y = -0.5; g.add(c1, c2, tr); return g; },
      puzzles() { const g = new THREE.Group(), m = mat('problem'); [0.62, 0.48, 0.34].forEach((r, i) => { const d = new THREE.Mesh(geo(new THREE.CylinderGeometry(r, r, 0.2, 32)), m); d.position.y = -0.3 + i * 0.24; g.add(d); }); const peg = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 8)), mat('ivory')); peg.position.y = 0; g.add(peg); return g; }
    };
    // each object sits on an orbit slot; the slots match the flat version's layout (left/right, near/far)
    const SLOT = { curves: [-3.9, 0.9, -0.6], geometry: [-1.2, 1.6, -2.4], molecules: [2.6, 1.2, -1.8], planets: [0.9, -0.2, 1.4], algorithms: [-3.3, -0.9, 1.2], ecosystems: [3.8, -0.6, 0.6], puzzles: [-0.6, -1.5, 2.8] };
    const objs = X.UNI.map((u, i) => { const o = make[u.key](); o.userData = { id: u.id, key: u.key, name: u.name, base: new THREE.Vector3(...SLOT[u.key]), phase: i * 0.9, s: 1 }; o.position.copy(o.userData.base); world.add(o); return o; });

    // pointer: depth parallax for the whole scene, hover picks an object
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(9, 9); let px = 0, py = 0, tx = 0, ty = 0, hot = null, dirty = true;
    const pick = () => { ray.setFromCamera(ndc, cam); const hit = ray.intersectObjects(objs, true)[0]; let o = hit && hit.object; while (o && !objs.includes(o)) o = o.parent; return o || null; };
    const setHot = o => {
      if (o === hot) return; if (hot) hoverKey(hot.userData.id, false); hot = o; cv.style.cursor = o ? 'pointer' : '';
      if (o) { hoverKey(o.userData.id, true); tip.innerHTML = `<b>${L(o.userData.name)}</b><span>${titleOf(o.userData.id)}</span>`; tip.hidden = false; } else tip.hidden = true;
      dirty = true;
    };
    cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); tx = ndc.x; ty = ndc.y; setHot(pick()); if (hot) { tip.style.left = (e.clientX - r.left) + 'px'; tip.style.top = (e.clientY - r.top) + 'px'; } dirty = true; wake(); });
    cv.addEventListener('pointerleave', () => { ndc.set(9, 9); tx = ty = 0; setHot(null); wake(); });
    cv.addEventListener('click', e => { const r = cv.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); const o = pick(); if (o) open(o.userData.id); });
    // a key link hovered or focused lights its object too
    const fromKey = e => { const a = e.target.closest('[data-uni-key]'); return a && objs.find(o => o.userData.id === a.dataset.uniKey); };
    keys.addEventListener('pointerover', e => { const o = fromKey(e); if (o) { o.userData.lit = true; dirty = true; wake(); } });
    keys.addEventListener('pointerout', e => { const o = fromKey(e); if (o) { o.userData.lit = false; dirty = true; wake(); } });
    keys.addEventListener('focusin', e => { const o = fromKey(e); if (o) { o.userData.lit = true; dirty = true; wake(); } });
    keys.addEventListener('focusout', e => { const o = fromKey(e); if (o) { o.userData.lit = false; dirty = true; wake(); } });

    let W = 0, H = 0;
    const size = () => { const r = stage.getBoundingClientRect(); if (r.width === W && r.height === H) return; W = r.width; H = r.height; renderer.setSize(W, H, false); cam.aspect = W / Math.max(1, H); cam.position.z = cam.aspect < 1 ? 15.5 : 12.5; cam.updateProjectionMatrix(); dirty = true; };
    const ro = new ResizeObserver(() => { size(); wake(); }); ro.observe(stage);

    // one loop, running only when it can be seen
    let raf = 0, visible = true, last = performance.now(), t = 0, frames = 0, ftot = 0;
    const canRun = () => visible && !document.hidden && !document.documentElement.classList.contains('gm-open');
    function frame(now) {
      raf = 0; if (!canRun()) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now; const still = reduced();
      if (!still) t += dt;
      px += (tx - px) * Math.min(1, dt * 4); py += (ty - py) * Math.min(1, dt * 4);
      world.rotation.y = (still ? 0 : Math.sin(t * 0.12) * 0.35) + px * 0.28; world.rotation.x = 0.12 - py * 0.12;
      let moving = !still || Math.abs(tx - px) > 1e-3 || Math.abs(ty - py) > 1e-3;
      objs.forEach(o => { const d = o.userData, on = o === hot || d.lit, target = on ? 1.22 : 1;
        d.s += (target - d.s) * Math.min(1, dt * 10); if (Math.abs(target - d.s) > 1e-3) moving = true; o.scale.setScalar(d.s);
        if (!still) { o.position.y = d.base.y + Math.sin(t * 0.9 + d.phase) * 0.12; o.rotation.y += dt * (on ? 1.4 : 0.35); }
        o.traverse(m => { if (m.material && m.material.emissiveIntensity != null && m.material !== core.material) m.material.emissiveIntensity = on ? 0.32 : 0.06; }); });
      core.rotation.y += still ? 0 : dt * 0.5;
      if (moving || dirty) { const t0 = performance.now(); renderer.render(scene, cam); ftot += performance.now() - t0; frames++; dirty = false; }
      if (moving) raf = requestAnimationFrame(frame);
    }
    function wake() { if (!raf && canRun()) { last = performance.now(); raf = requestAnimationFrame(frame); } }
    const io = new IntersectionObserver(es => { visible = es.some(e => e.isIntersecting); wake(); }); io.observe(fig);
    document.addEventListener('visibilitychange', wake);
    let theme = document.documentElement.dataset.theme;
    const mo = new MutationObserver(() => { if (document.documentElement.dataset.theme !== theme) { theme = document.documentElement.dataset.theme; retint(); } wake(); }); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    size(); renderer.render(scene, cam);
    fig.classList.add('is-gl'); wake();
    // measurement hook for the QA run: frames drawn and mean GPU-submit time per frame on the main thread
    fig._uniStats = () => ({ frames, msPerFrame: frames ? ftot / frames : 0, running: !!raf });
    // a page kept in the back/forward cache keeps its scene; only a real unload releases the GPU
    addEventListener('pagehide', e => { if (e.persisted) return; cancelAnimationFrame(raf); raf = 0; io.disconnect(); ro.disconnect(); mo.disconnect(); disposables.forEach(d => d.dispose && d.dispose()); renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss(); });
  }
}
