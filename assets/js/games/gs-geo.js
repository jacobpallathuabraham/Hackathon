/* Geometry Forge — build solids to a brief, in 3D.
     cuboid    choose whole-number length, width and height; the solid is built from unit cubes you can count
               (target volume, target surface area, or the smallest surface area for a volume)
     prism     a triangular prism: V = ½ × base × height × length
     cylinder  V = πr²h, accepted within 2 % (π is irrational, so the target is rounded)
     net       pick the net that folds into a cube, then watch YOUR choice fold: faces turn about their real hinges
               (a tree of hinges, each fold a 90° rotation), so a net that does not work visibly overlaps
   Drag to rotate. Without WebGL the same missions use a drawn view and the numbers. */
(function () {
  'use strict';
  const { T, esc, colors, slider, bindSliders, fmt, result, tween, loadThree, hasGL, still } = window.GSTUDIO.kit;

  function play(stage, M, ctx) { return M.kind === 'net' ? netGame(stage, M, ctx) : buildGame(stage, M, ctx); }

  // ---------- a small three.js stage shared by the missions ----------
  async function scene3(host, C) {
    if (!hasGL()) return null; const L3 = await loadThree(); if (!L3) return null; const { THREE, OrbitControls } = L3;
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.domElement.className = 'gs-cv'; r.domElement.tabIndex = 0; host.appendChild(r.domElement);
    const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1.6, .1, 200); cam.position.set(9, 7, 11);
    sc.add(new THREE.HemisphereLight(0xffffff, C.dark ? 0x1a2240 : 0xb8c6dd, 1.5)); const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(6, 10, 7); sc.add(dl);
    const grid = new THREE.GridHelper(20, 20, C.dark ? 0x2b3a62 : 0xb9c6da, C.dark ? 0x1b2646 : 0xd8e0ec); sc.add(grid);
    const oc = new OrbitControls(cam, r.domElement); oc.enablePan = false; oc.minDistance = 5; oc.maxDistance = 40; oc.enableDamping = !still();
    let raf = 0, alive = true, vis = true, need = true, tick = null; const disp = [];
    const fit = () => { const w = host.clientWidth || 700, h = Math.round(Math.min(380, w * .55)); r.setSize(w, h, false); r.domElement.style.width = '100%'; r.domElement.style.height = h + 'px'; cam.aspect = w / h; cam.updateProjectionMatrix(); need = true; kick(); };
    const loop = () => { raf = 0; if (!alive) return; const moving = oc.update(); const t = tick && tick(); if (need || moving || t) { r.render(sc, cam); need = false; } if (vis && !document.hidden && (moving || t || oc.enableDamping)) raf = requestAnimationFrame(loop); };
    const kick = () => { need = true; if (!raf && alive) raf = requestAnimationFrame(loop); };
    oc.addEventListener('change', kick); oc.addEventListener('start', kick);
    const ro = new ResizeObserver(fit); ro.observe(host); const io = new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) kick(); }); io.observe(host); fit();
    return { THREE, sc, cam, oc, r, kick, track: o => { disp.push(o); return o; }, setTick: f => { tick = f; kick(); }, aim: (x, y, z, d) => { oc.target.set(x, y, z); cam.position.set(x + d * .75, y + d * .6, z + d * .9); oc.update(); kick(); },
      destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); oc.dispose(); disp.forEach(o => o.dispose && o.dispose()); sc.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); }); r.dispose(); r.forceContextLoss && r.forceContextLoss(); } };
  }

  // ---------- build missions ----------
  const VOL = { cuboid: p => p.l * p.w * p.h, prism: p => 0.5 * p.b * p.t * p.L, cylinder: p => Math.PI * p.r * p.r * p.h };
  const AREA = { cuboid: p => 2 * (p.l * p.w + p.l * p.h + p.w * p.h), prism: p => { const s = Math.hypot(p.b / 2, p.t); return p.b * p.t + p.L * (p.b + 2 * s); }, cylinder: p => 2 * Math.PI * p.r * (p.r + p.h) };
  const SPEC = { cuboid: [['l', T('length', 'الطول')], ['w', T('width', 'العرض')], ['h', T('height', 'الارتفاع')]], prism: [['b', T('triangle base', 'قاعدة المثلث')], ['t', T('triangle height', 'ارتفاع المثلث')], ['L', T('length', 'الطول')]], cylinder: [['r', T('radius r', 'نصف القطر')], ['h', T('height h', 'الارتفاع')]] };
  function minAreaFor(V) { let best = Infinity; for (let l = 1; l <= V; l++) for (let w = l; w <= V; w++) if (V % (l * w) === 0) { const h = V / (l * w); best = Math.min(best, 2 * (l * w + l * h + w * h)); } return best; }
  function buildGame(stage, M, ctx) {
    return new Promise(done => {
      const spec = SPEC[M.kind].map(([id, label]) => ({ id, label, min: 1, max: M.max || 8, step: 1, val: M.start ? M.start[id] : 2, unit: ' cm' })), p = {}; spec.forEach(s => { p[s.id] = s.val; });
      let tries = 0, finished = false, S3 = null, mesh = null;
      stage.innerHTML = `<div class="gp-q"><b>${esc(M.prompt)}</b><small>${esc(M.sub || '')} ${T('Drag the model to rotate it.', 'اسحب النموذج لتدويره.')}</small></div>
        <div class="gs-world gs-geo"><div class="gs-geo__v"><p class="gs-loading" role="status">${T('Building the 3D workshop…', 'نبني الورشة…')}</p></div></div>
        <div class="gs-eq" aria-live="polite"></div><div class="gs-ctl">${spec.map(slider).join('')}</div>
        <div class="gp-row gp-row--c"><button type="button" class="gp-btn" data-check>${T('Forge it', 'اصنعه')}</button><button type="button" class="gp-btn gp-btn--ghost" data-hint>${T('Hint', 'تلميح')}</button><button type="button" class="gp-btn gp-btn--ghost" data-give>${T('Show me', 'أرني')}</button></div><p class="gp-explain gs-msg" hidden></p>`;
      const host = stage.querySelector('.gs-geo__v'), eqEl = stage.querySelector('.gs-eq'), msg = stage.querySelector('.gs-msg'), C = colors(stage);
      const say = (h, c) => { msg.hidden = false; msg.innerHTML = h; msg.className = 'gp-explain gs-msg ' + (c || ''); };
      const V = () => VOL[M.kind](p), A = () => AREA[M.kind](p);
      function readout() { const v = V(), a = A();
        eqEl.innerHTML = M.kind === 'cuboid' ? `<b>V = ${p.l} × ${p.w} × ${p.h} = ${v} cm³</b><span>A = 2(${p.l}·${p.w} + ${p.l}·${p.h} + ${p.w}·${p.h}) = ${a} cm²</span>`
          : M.kind === 'prism' ? `<b>V = ½ × ${p.b} × ${p.t} × ${p.L} = ${fmt(v, 2)} cm³</b><span>${T('triangle area', 'مساحة المثلث')} ½ × ${p.b} × ${p.t} = ${fmt(p.b * p.t / 2, 2)} cm²</span>`
          : `<b>V = π × ${p.r}² × ${p.h} = ${fmt(v, 1)} cm³</b><span>A = 2πr(r + h) = ${fmt(a, 1)} cm²</span>`; }
      function rebuild() { readout(); if (!S3) return drawFlat(); const { THREE, sc } = S3; if (mesh) { sc.remove(mesh); mesh.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
        mesh = new THREE.Group(); const col = new THREE.Color(C.a2), edge = new THREE.Color(C.a1);
        if (M.kind === 'cuboid') { const n = p.l * p.w * p.h, g = new THREE.BoxGeometry(.94, .94, .94), m = new THREE.MeshStandardMaterial({ color: col, roughness: .45, transparent: true, opacity: .9 }), im = new THREE.InstancedMesh(g, m, n), o = new THREE.Object3D(); let k = 0;
          for (let x = 0; x < p.l; x++) for (let y = 0; y < p.h; y++) for (let z = 0; z < p.w; z++) { o.position.set(x - p.l / 2 + .5, y + .5, z - p.w / 2 + .5); o.updateMatrix(); im.setMatrixAt(k++, o.matrix); } mesh.add(im);
          const out = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(p.l, p.h, p.w)), new THREE.LineBasicMaterial({ color: edge })); out.position.y = p.h / 2; mesh.add(out); }
        else if (M.kind === 'prism') { const sh = new THREE.Shape(); sh.moveTo(-p.b / 2, 0); sh.lineTo(p.b / 2, 0); sh.lineTo(0, p.t); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth: p.L, bevelEnabled: false }); g.translate(0, 0, -p.L / 2); mesh.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: col, roughness: .4, transparent: true, opacity: .88 }))); mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: edge }))); }
        else { const g = new THREE.CylinderGeometry(p.r, p.r, p.h, 64); g.translate(0, p.h / 2, 0); mesh.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: col, roughness: .35, transparent: true, opacity: .88 }))); mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), new THREE.LineBasicMaterial({ color: edge }))); }
        S3.sc.add(mesh); const big = Math.max(...spec.map(s => p[s.id])); S3.aim(0, (M.kind === 'prism' ? p.t : p.h || 2) / 2, 0, Math.max(9, big * 2.4)); }
      // 2D fallback: an isometric drawing of the same solid
      function drawFlat() { let cv = host.querySelector('canvas'); if (!cv) { host.innerHTML = '<canvas class="gs-cv" width="700" height="360"></canvas>'; cv = host.querySelector('canvas'); } const g = cv.getContext('2d'); g.clearRect(0, 0, 700, 360); const k = 22, iso = (x, y, z) => [350 + (x - z) * k * .87, 300 - y * k - (x + z) * k * .5];
        g.strokeStyle = C.a1; g.fillStyle = C.a2; g.globalAlpha = .9; const l = p.l || p.b || p.r * 2, w = p.w || p.L || p.r * 2, h = p.h || p.t; const face = pts => { g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(...iso(...q)) : g.moveTo(...iso(...q)))); g.closePath(); g.fill(); g.stroke(); };
        face([[0, h, 0], [l, h, 0], [l, h, w], [0, h, w]]); face([[l, 0, 0], [l, h, 0], [l, h, w], [l, 0, w]]); face([[0, 0, w], [l, 0, w], [l, h, w], [0, h, w]]); g.globalAlpha = 1; }
      readout();
      scene3(host, C).then(s => { if (finished === 'gone') { if (s) s.destroy(); return; } const ld = host.querySelector('.gs-loading'); if (ld) ld.remove(); S3 = s; rebuild(); });
      bindSliders(stage, spec, (id, v) => { if (finished) return; p[id] = v; rebuild(); });
      function verdict() { const v = V(), a = A();
        if (M.kind === 'cylinder') return Math.abs(v - M.V) / M.V <= 0.02 ? null : T(`Volume ${fmt(v, 1)} cm³ — the target is about ${M.V} cm³ (within 2 %).`, 'الحجم لا يطابق.');
        if (Math.abs(v - M.V) > 1e-9) return T(`Volume ${fmt(v, 2)} cm³ — the target is ${M.V} cm³.${M.kind === 'cuboid' ? ` (${p.l} × ${p.w} × ${p.h} unit cubes.)` : ''}`, 'الحجم لا يطابق.');
        if (M.A && Math.abs(a - M.A) > 1e-9) return T(`Right volume! But the surface area is ${a} cm², not ${M.A} cm². Try a different shape with the same volume.`, 'الحجم صحيح لكن المساحة لا.');
        if (M.minA) { const best = minAreaFor(M.V); if (a > best) return T(`Right volume, surface area ${a} cm². A more compact shape uses less material — the smallest possible is ${best} cm².`, 'يمكن تقليل المساحة.'); }
        return null; }
      stage.querySelector('[data-check]').onclick = () => { if (finished) return; tries++; const e = verdict(); if (e) return say(e, 'is-no'); finished = true; stage.querySelectorAll('[data-check],[data-hint],[data-give],input').forEach(b => { b.disabled = true; }); say(`<b>${T('Forged!', 'صُنع!')}</b> ${M.why}`, 'is-ok'); if (S3 && !still()) S3.setTick(() => { mesh.rotation.y += .01; return true; }); done(result(ctx, true, Math.max(0.5, 1 - 0.12 * (tries - 1)), M.concept, M.learned)); };
      stage.querySelector('[data-hint]').onclick = () => say(M.hint);
      stage.querySelector('[data-give]').onclick = () => { if (finished) return; Object.assign(p, M.sol); spec.forEach(s => { stage.querySelector(`[data-r="${s.id}"]`).value = p[s.id]; stage.querySelector(`[data-out="${s.id}"]`).textContent = p[s.id] + ' cm'; }); rebuild(); finished = true; stage.querySelectorAll('[data-check],[data-hint],[data-give],input').forEach(b => { b.disabled = true; }); say(`${T('One solid that works', 'مجسم ينجح')}: ${spec.map(s => `${s.label} ${p[s.id]} cm`).join(', ')}. ${M.why}`); done(result(ctx, false, 0.2, M.concept, M.learned)); };
      ctx.cleanup(() => { finished = finished || 'gone'; if (S3) S3.destroy(); });
      stage.__gs = { set: q => { Object.assign(p, q); rebuild(); }, verdict, V, A, ready: () => !!S3 };
    });
  }

  // ---------- net missions: choose, then fold ----------
  const netSVG = cells => { const mr = Math.max(...cells.map(c => c[0])) + 1, mc = Math.max(...cells.map(c => c[1])) + 1, s = 22; return `<svg viewBox="-2 -2 ${mc * s + 4} ${mr * s + 4}" width="${mc * s + 4}" height="${mr * s + 4}" aria-hidden="true">${cells.map(([r, c]) => `<rect x="${c * s}" y="${r * s}" width="${s}" height="${s}" rx="2"/>`).join('')}</svg>`; };
  function netGame(stage, M, ctx) {
    return new Promise(done => {
      let picked = null, S3 = null, fold = 0, finished = false;
      stage.innerHTML = `<div class="gp-q"><b>${esc(M.prompt)}</b><small>${T('Choose one, then watch it fold. Drag to look around.', 'اختر ثم شاهد الطي.')}</small></div>
        <div class="gs-opts gs-opts--nets">${M.nets.map((n, i) => `<button type="button" class="gs-opt gs-net" data-o="${i}" aria-label="${T('Net', 'شبكة')} ${i + 1}">${netSVG(n)}<span>${T('Net', 'شبكة')} ${String.fromCharCode(65 + i)}</span></button>`).join('')}</div>
        <div class="gs-world gs-geo" hidden><div class="gs-geo__v"></div></div><div class="gs-eq" aria-live="polite"></div><p class="gp-explain gs-msg" hidden></p><div class="gp-row gp-row--c"><button type="button" class="gp-btn gp-btn--ghost" data-refold hidden>${T('Unfold and fold again', 'افرد واطوِ ثانية')}</button><button type="button" class="gp-btn" data-next hidden>${T('Continue', 'متابعة')} →</button></div>`;
      const host = stage.querySelector('.gs-geo__v'), msg = stage.querySelector('.gs-msg'), eqEl = stage.querySelector('.gs-eq'), C = colors(stage);
      let pivots = [];
      function buildNet(THREE, sc, cells) {
        const byKey = new Map(cells.map((c, i) => [c[0] * 10 + c[1], i])), root = new THREE.Group(), seen = new Set([0]), q = [[0, root]]; pivots = [];
        const faceMat = i => new THREE.MeshStandardMaterial({ color: new THREE.Color(C.a2).offsetHSL(i * 0.04, 0, i % 2 ? -0.05 : 0.03), roughness: .4, side: THREE.DoubleSide, transparent: true, opacity: .92 });
        const mk = (i, parent) => { const g = new THREE.PlaneGeometry(.98, .98); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, faceMat(i)); const e = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: C.a1 })); m.add(e); parent.add(m); return m; };
        const rootFace = mk(0, root); void rootFace;
        while (q.length) { const [i, node] = q.shift(), [r, c] = cells[i]; [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([dr, dc]) => { const j = byKey.get((r + dr) * 10 + c + dc); if (j == null || seen.has(j)) return; seen.add(j);
            const pv = new THREE.Group(); pv.position.set(dc * .5, 0, dr * .5); node.add(pv); const holder = new THREE.Group(); holder.position.set(dc * .5, 0, dr * .5); pv.add(holder); mk(j, holder);
            pivots.push({ pv, axis: dc ? 'z' : 'x', sign: dc ? (dc > 0 ? 1 : -1) : (dr > 0 ? -1 : 1) }); q.push([j, holder]); }); }
        const cr = cells[0]; root.position.set(0, .01, 0); void cr; sc.add(root); return root; }
      function setFold(k) { fold = k; pivots.forEach(p => { p.pv.rotation[p.axis] = p.sign * k * Math.PI / 2; }); if (S3) S3.kick(); }
      const cubeLike = cells => { // does the net fold to a closed cube? (simulate the fold on face normals)
        const byKey = new Map(cells.map((c, i) => [c[0] * 10 + c[1], i])), normals = new Set(); const seen = new Set([0]), q = [[0, [[1, 0, 0], [0, 1, 0], [0, 0, 1]]]];
        const mul = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])), Rz = s => [[0, -s, 0], [s, 0, 0], [0, 0, 1]], Rx = s => [[1, 0, 0], [0, 0, -s], [0, s, 0]];
        while (q.length) { const [i, R] = q.shift(); const nrm = [R[0][1], R[1][1], R[2][1]].map(v => Math.round(v)).join(','); normals.add(nrm); const [r, c] = cells[i];
          [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([dr, dc]) => { const j = byKey.get((r + dr) * 10 + c + dc); if (j == null || seen.has(j)) return; seen.add(j); const s = dc ? (dc > 0 ? 1 : -1) : (dr > 0 ? -1 : 1); q.push([j, mul(R, dc ? Rz(s) : Rx(s))]); }); }
        return normals.size === 6; };
      async function show(i) {
        const box = stage.querySelector('.gs-geo'); box.hidden = false;
        if (!S3) { S3 = await scene3(host, C); if (!S3) { host.innerHTML = `<p class="gs-empty">${T('3D is not available on this device — the answer and explanation are below.', 'العرض ثلاثي الأبعاد غير متاح.')}</p>`; return; } }
        S3.sc.children.filter(o => o.userData.net).forEach(o => { S3.sc.remove(o); o.traverse(x => { if (x.geometry) x.geometry.dispose(); if (x.material) x.material.dispose(); }); });
        const root = buildNet(S3.THREE, S3.sc, M.nets[i]); root.userData.net = true; S3.aim(.5, .5, .5, 6); setFold(0);
        await tween(1800, k => setFold(k * k * (3 - 2 * k)), ctx); setFold(1); }
      stage.querySelectorAll('[data-o]').forEach(b => b.onclick = async () => {
        if (picked != null) return; picked = +b.dataset.o; const right = picked === M.ans; stage.querySelectorAll('[data-o]').forEach((x, i) => { x.disabled = true; x.classList.toggle('is-ok', i === M.ans); x.classList.toggle('is-no', i === picked && !right); });
        ctx.feedback(right); await show(picked); const closes = cubeLike(M.nets[picked]);
        eqEl.innerHTML = `<b>${closes ? T('It closes into a cube.', 'ينطوي إلى مكعب.') : T('It does not close — two faces overlap and one side is left open.', 'لا ينغلق.')}</b><span>${T('surface area', 'المساحة السطحية')} = 6 × ${M.a}² = ${6 * M.a * M.a} cm²</span>`;
        msg.hidden = false; msg.className = 'gp-explain gs-msg ' + (right ? 'is-ok' : 'is-no'); msg.innerHTML = `<b>${right ? T('Correct.', 'صحيح.') : T('That one does not fold into a cube.', 'هذه لا تنطوي إلى مكعب.')}</b> ${M.why}`;
        const rf = stage.querySelector('[data-refold]'), nx = stage.querySelector('[data-next]'); rf.hidden = nx.hidden = false; nx.focus({ preventScroll: true }); });
      stage.querySelector('[data-refold]').onclick = async () => { if (!S3) return; await tween(800, k => setFold(1 - k), ctx); await tween(1600, k => setFold(k * k * (3 - 2 * k)), ctx); };
      stage.querySelector('[data-next]').onclick = () => { if (finished) return; finished = true; done({ ok: picked === M.ans, part: picked === M.ans ? 1 : 0.3, concept: M.concept, learned: M.learned }); };
      ctx.cleanup(() => { finished = true; if (S3) S3.destroy(); });
      stage.__gs = { pick: i => stage.querySelector(`[data-o="${i}"]`).click(), cubeLike, fold: () => fold };
    });
  }
  window.GSTUDIO.register('geo', { play, VOL, AREA, minAreaFor });
})();
