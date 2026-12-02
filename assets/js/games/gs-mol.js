/* Molecule Builder — build a molecule atom by atom, bond by bond. Valence rules are real: H forms 1 bond, O 2, N 3, C 4,
   Cl 1. A structure is accepted only when its formula matches the target, every atom has exactly its valence and the
   molecule is in one piece — and every refusal names the problem ("C has 3 bonds but needs 4"). A correct build is then
   shown in 3D with its real shape (VSEPR geometry and bond angles), which the student can rotate. For the molecules in
   this game the valence rules allow exactly one structure, so a valid build is always the real molecule. */
(function () {
  'use strict';
  const { T, esc, colors, result, loadThree, hasGL, still } = window.GSTUDIO.kit;
  const VAL = { H: 1, C: 4, N: 3, O: 2, Cl: 1 }, CPK = { H: '#f2f4f8', C: '#4a5160', N: '#3b6fe0', O: '#e5484d', Cl: '#3fb468' }, RAD = { H: .26, C: .4, N: .4, O: .4, Cl: .5 };
  // target geometries (Å-scale coordinates) and bonds [i, j, order]
  const GEO = {
    H2: { a: [['H', -.37, 0, 0], ['H', .37, 0, 0]], b: [[0, 1, 1]], shape: T('linear', 'خطي') },
    HCl: { a: [['H', -.64, 0, 0], ['Cl', .64, 0, 0]], b: [[0, 1, 1]], shape: T('linear', 'خطي') },
    H2O: { a: [['O', 0, .12, 0], ['H', .757, -.47, 0], ['H', -.757, -.47, 0]], b: [[0, 1, 1], [0, 2, 1]], shape: T('bent, 104.5° — two lone pairs on O push the H atoms together', 'منحنٍ ١٠٤٫٥°') },
    NH3: { a: [['N', 0, .3, 0], ['H', .94, -.08, 0], ['H', -.47, -.08, .81], ['H', -.47, -.08, -.81]], b: [[0, 1, 1], [0, 2, 1], [0, 3, 1]], shape: T('trigonal pyramidal, 107° — one lone pair on N', 'هرمي ثلاثي ١٠٧°') },
    CH4: { a: [['C', 0, 0, 0], ['H', .63, .63, .63], ['H', -.63, -.63, .63], ['H', -.63, .63, -.63], ['H', .63, -.63, -.63]], b: [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1]], shape: T('tetrahedral, 109.5° — four bonds spread as far apart as possible', 'رباعي الأوجه ١٠٩٫٥°') },
    CO2: { a: [['C', 0, 0, 0], ['O', 1.16, 0, 0], ['O', -1.16, 0, 0]], b: [[0, 1, 2], [0, 2, 2]], shape: T('linear, 180° — two double bonds on opposite sides', 'خطي ١٨٠°') },
    O2: { a: [['O', -.6, 0, 0], ['O', .6, 0, 0]], b: [[0, 1, 2]], shape: T('linear, a double bond', 'خطي، رابطة ثنائية') },
    N2: { a: [['N', -.55, 0, 0], ['N', .55, 0, 0]], b: [[0, 1, 3]], shape: T('linear, a triple bond — one of the strongest bonds there is', 'خطي، رابطة ثلاثية') },
    C2H4: { a: [['C', -.67, 0, 0], ['C', .67, 0, 0], ['H', -1.23, .92, 0], ['H', -1.23, -.92, 0], ['H', 1.23, .92, 0], ['H', 1.23, -.92, 0]], b: [[0, 1, 2], [0, 2, 1], [0, 3, 1], [1, 4, 1], [1, 5, 1]], shape: T('flat (trigonal planar), about 120° at each C', 'مستوٍ، نحو ١٢٠°') },
    HCN: { a: [['C', 0, 0, 0], ['H', -1.07, 0, 0], ['N', 1.16, 0, 0]], b: [[0, 1, 1], [0, 2, 3]], shape: T('linear, 180°', 'خطي ١٨٠°') },
    CH2O: { a: [['C', 0, 0, 0], ['O', 1.2, 0, 0], ['H', -.6, .94, 0], ['H', -.6, -.94, 0]], b: [[0, 1, 2], [0, 2, 1], [0, 3, 1]], shape: T('flat (trigonal planar), about 120°', 'مستوٍ، نحو ١٢٠°') }
  };
  const formulaOf = atoms => { const n = {}; atoms.forEach(a => { n[a.el] = (n[a.el] || 0) + 1; }); return ['C', 'H', 'N', 'O', 'Cl'].filter(e => n[e]).map(e => e + (n[e] > 1 ? n[e] : '')).join(''); };
  const canon = f => { const m = {}; f.replace(/([A-Z][a-z]?)(\d*)/g, (_, e, k) => { if (e) m[e] = (m[e] || 0) + (+k || 1); return ''; }); return ['C', 'H', 'N', 'O', 'Cl'].filter(e => m[e]).map(e => e + (m[e] > 1 ? m[e] : '')).join(''); };

  function play(stage, M, ctx) {
    return new Promise(done => {
      const atoms = [], bonds = []; let sel = null, finished = false, tries = 0, uid = 0, drag = null, scene = null;
      const W = 760, H = 330;
      stage.innerHTML = `<div class="gp-q"><b>${esc(M.prompt)}</b><small>${T('Target formula', 'الصيغة المطلوبة')}: <b class="gs-formula">${esc(M.formula)}</b> · ${T('tap an atom, then another to bond them; tap a bond to make it double, triple, or remove it', 'اضغط ذرة ثم أخرى لربطهما؛ اضغط الرابطة لجعلها ثنائية أو ثلاثية أو لحذفها')}</small></div>
        <div class="gs-mol"><div class="gs-palette" role="group" aria-label="${T('Atoms', 'الذرات')}">${M.palette.map(e => `<button type="button" class="gs-atom-b" data-el="${e}" style="--ac:${CPK[e]}"><b>${e}</b><small>${T('bonds', 'روابط')}: ${VAL[e]}</small></button>`).join('')}<button type="button" class="gs-mini gs-mini--w" data-del>${T('Remove selected atom', 'احذف الذرة المحددة')}</button><button type="button" class="gs-mini gs-mini--w" data-clear>${T('Clear', 'مسح')}</button></div>
        <svg class="gs-molsvg" viewBox="0 0 ${W} ${H}" role="application" aria-label="${T('Construction area', 'منطقة البناء')}"></svg></div>
        <div class="gs-eq" aria-live="polite"></div>
        <div class="gp-row gp-row--c"><button type="button" class="gp-btn" data-check>${T('Check molecule', 'افحص الجزيء')}</button><button type="button" class="gp-btn gp-btn--ghost" data-hint>${T('Hint', 'تلميح')}</button><button type="button" class="gp-btn gp-btn--ghost" data-give>${T('Show me', 'أرني')}</button></div>
        <p class="gp-explain gs-msg" hidden></p><div class="gs-mol3d" hidden></div>`;
      const svg = stage.querySelector('.gs-molsvg'), eqEl = stage.querySelector('.gs-eq'), msg = stage.querySelector('.gs-msg');
      const say = (h, c) => { msg.hidden = false; msg.innerHTML = h; msg.className = 'gp-explain gs-msg ' + (c || ''); };
      const used = a => bonds.filter(b => b.a === a.id || b.b === a.id).reduce((s, b) => s + b.o, 0);
      const spot = () => { const n = atoms.length, r = n === 0 ? 0 : 95 + 25 * Math.floor((n - 1) / 6), th = (n - 1) * 1.05; return [W / 2 + r * Math.cos(th), H / 2 + r * Math.sin(th) * .8]; };
      function draw() {
        const C = colors(stage);
        svg.innerHTML = bonds.map(b => { const A = atoms.find(x => x.id === b.a), B = atoms.find(x => x.id === b.b), dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L * 6, ny = dx / L * 6, offs = b.o === 1 ? [0] : b.o === 2 ? [-.5, .5] : [-1, 0, 1];
          return `<g class="gs-bond" data-bond="${b.a}-${b.b}" tabindex="0" role="button" aria-label="${A.el}–${B.el} ${b.o === 1 ? T('single', 'أحادية') : b.o === 2 ? T('double', 'ثنائية') : T('triple', 'ثلاثية')}"><line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" class="gs-bond__hit"/>${offs.map(k => `<line x1="${A.x + nx * k}" y1="${A.y + ny * k}" x2="${B.x + nx * k}" y2="${B.y + ny * k}" class="gs-bond__l"/>`).join('')}</g>`; }).join('') +
          atoms.map(a => { const free = VAL[a.el] - used(a); return `<g class="gs-atom${sel === a.id ? ' is-sel' : ''}${free < 0 ? ' is-over' : ''}" data-atom="${a.id}" tabindex="0" role="button" aria-label="${a.el}, ${free >= 0 ? free + ' ' + T('bonds free', 'روابط متاحة') : T('too many bonds', 'روابط زائدة')}" transform="translate(${a.x} ${a.y})"><circle r="${a.el === 'H' ? 19 : 25}" fill="${CPK[a.el]}"/><text y="5" fill="${a.el === 'H' ? '#1b2340' : '#fff'}">${a.el}</text>${free !== 0 ? `<g class="gs-free" transform="translate(${a.el === 'H' ? 16 : 21} -${a.el === 'H' ? 16 : 21})"><circle r="10"/><text y="4">${free > 0 ? free : '!'}</text></g>` : ''}</g>`; }).join('') +
          (atoms.length ? '' : `<text x="${W / 2}" y="${H / 2}" class="gs-hintt" fill="${C.mut}">${T('Add atoms from the left', 'أضف ذرات من اليسار')}</text>`);
        const f = formulaOf(atoms); eqEl.innerHTML = `<b>${T('Your formula', 'صيغتك')}: ${f || '—'}</b><span>${T('target', 'المطلوب')} ${esc(M.formula)}</span>`;
      }
      draw();
      function bondCycle(a, b) { const k = bonds.findIndex(x => (x.a === a && x.b === b) || (x.a === b && x.b === a)); if (k < 0) bonds.push({ a, b, o: 1 }); else if (bonds[k].o < 3) bonds[k].o++; else bonds.splice(k, 1); }
      // pointer: tap to select / bond, drag to move
      svg.addEventListener('pointerdown', e => { if (finished) return; const g = e.target.closest('[data-atom]'); if (!g) return; const r = svg.getBoundingClientRect(), id = +g.dataset.atom, a = atoms.find(x => x.id === id); drag = { id, x0: e.clientX, y0: e.clientY, ax: a.x, ay: a.y, moved: false, k: W / r.width }; svg.setPointerCapture(e.pointerId); });
      svg.addEventListener('pointermove', e => { if (!drag) return; const dx = (e.clientX - drag.x0) * drag.k, dy = (e.clientY - drag.y0) * drag.k; if (Math.hypot(dx, dy) > 5) drag.moved = true; if (drag.moved) { const a = atoms.find(x => x.id === drag.id); a.x = Math.max(30, Math.min(W - 30, drag.ax + dx)); a.y = Math.max(30, Math.min(H - 30, drag.ay + dy)); draw(); } });
      svg.addEventListener('pointerup', () => { if (!drag) return; const d = drag; drag = null; if (!d.moved) tapAtom(d.id); });
      svg.addEventListener('click', e => { const b = e.target.closest('[data-bond]'); if (b && !finished) { const [x, y] = b.dataset.bond.split('-').map(Number); bondCycle(x, y); sel = null; draw(); } });
      svg.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; const g = e.target.closest('[data-atom]'), b = e.target.closest('[data-bond]'); if (finished) return; e.preventDefault(); if (g) tapAtom(+g.dataset.atom); else if (b) { const [x, y] = b.dataset.bond.split('-').map(Number); bondCycle(x, y); draw(); } const f = svg.querySelector(g ? `[data-atom="${g.dataset.atom}"]` : `[data-bond="${b.dataset.bond}"]`); if (f) f.focus({ preventScroll: true }); });
      function tapAtom(id) { if (sel == null) sel = id; else if (sel === id) sel = null; else { bondCycle(sel, id); sel = null; } draw(); }
      stage.querySelector('.gs-palette').addEventListener('click', e => { if (finished) return; const b = e.target.closest('[data-el]');
        if (b) { const [x, y] = spot(); atoms.push({ id: ++uid, el: b.dataset.el, x, y }); draw(); return; }
        if (e.target.closest('[data-del]') && sel != null) { for (let i = bonds.length - 1; i >= 0; i--) if (bonds[i].a === sel || bonds[i].b === sel) bonds.splice(i, 1); atoms.splice(atoms.findIndex(a => a.id === sel), 1); sel = null; draw(); return; }
        if (e.target.closest('[data-clear]')) { atoms.length = 0; bonds.length = 0; sel = null; draw(); } });
      // validation — returns the first problem in plain words, or null
      function check() {
        if (!atoms.length) return T('Add some atoms first.', 'أضف ذرات أولًا.');
        const f = formulaOf(atoms), want = canon(M.formula); if (f !== want) return T(`Your atoms make ${f}, but the target is ${M.formula}. Count each element.`, 'العناصر لا تطابق الصيغة.');
        for (const a of atoms) { const u = used(a); if (u !== VAL[a.el]) return T(`${a.el === 'H' ? 'A hydrogen' : a.el === 'C' ? 'A carbon' : a.el === 'N' ? 'A nitrogen' : a.el === 'O' ? 'An oxygen' : 'A chlorine'} atom has ${u} bond${u === 1 ? '' : 's'} but needs ${VAL[a.el]}${a.el === 'H' && u > 1 ? ' — hydrogen can only ever form one bond' : ''}.`, 'ذرة لا تحقق تكافؤها.'); }
        const seen = new Set([atoms[0].id]), q = [atoms[0].id]; while (q.length) { const x = q.pop(); bonds.forEach(b => { const y = b.a === x ? b.b : b.b === x ? b.a : null; if (y != null && !seen.has(y)) { seen.add(y); q.push(y); } }); } if (seen.size !== atoms.length) return T('The structure is in more than one piece — every atom must be connected.', 'البنية غير متصلة.');
        return null; }
      async function reveal() {
        const box = stage.querySelector('.gs-mol3d'), G = GEO[M.key]; box.hidden = false;
        box.innerHTML = `<div class="gs-mol3d__v"></div><p><b>${esc(M.name)}</b> (${esc(M.formula)}) — ${esc(G.shape)}. <small>${T('Drag to rotate.', 'اسحب للتدوير.')}</small></p>`;
        const host = box.querySelector('.gs-mol3d__v'); if (!hasGL()) { host.innerHTML = `<p class="gs-empty">${T('3D view is not available on this device.', 'العرض ثلاثي الأبعاد غير متاح.')}</p>`; return; }
        const L3 = await loadThree(); if (!L3 || finished === 'gone') return; const { THREE, OrbitControls } = L3;
        const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); host.appendChild(r.domElement); r.domElement.className = 'gs-cv'; r.domElement.tabIndex = 0; r.domElement.setAttribute('aria-label', `${M.name}: ${G.shape}`);
        const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .1, 100); cam.position.set(0, .4, 6); sc.add(new THREE.HemisphereLight(0xffffff, 0x445066, 1.6)); const dl = new THREE.DirectionalLight(0xffffff, 1.4); dl.position.set(3, 4, 5); sc.add(dl);
        const grp = new THREE.Group(); sc.add(grp); const geo = [];
        G.a.forEach(([e, x, y, z]) => { const g = new THREE.SphereGeometry(RAD[e], 40, 28); geo.push(g); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: CPK[e], roughness: .35, metalness: .05 })); m.position.set(x, y, z); grp.add(m); });
        G.b.forEach(([i, j, o]) => { const A = new THREE.Vector3(...G.a[i].slice(1)), B = new THREE.Vector3(...G.a[j].slice(1)), d = B.clone().sub(A), L = d.length(), mid = A.clone().add(B).multiplyScalar(.5), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); const side = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 0, 1)); if (side.length() < 1e-3) side.set(0, 1, 0); side.normalize().multiplyScalar(.11);
          const offs = o === 1 ? [0] : o === 2 ? [-.5, .5] : [-1, 0, 1]; offs.forEach(k => { const g = new THREE.CylinderGeometry(o === 1 ? .07 : .05, o === 1 ? .07 : .05, L, 16); geo.push(g); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xb9c2d6, roughness: .5 })); m.quaternion.copy(q); m.position.copy(mid).add(side.clone().multiplyScalar(k)); grp.add(m); }); });
        const oc = new OrbitControls(cam, r.domElement); oc.enableZoom = false; oc.enablePan = false; oc.autoRotate = !still(); oc.autoRotateSpeed = 2;
        let raf = 0, alive = true; const fit = () => { const w = host.clientWidth || 600, h = Math.round(w * .5); r.setSize(w, h, false); r.domElement.style.width = '100%'; r.domElement.style.height = h + 'px'; cam.aspect = w / h; cam.updateProjectionMatrix(); }; fit();
        const ro = new ResizeObserver(fit); ro.observe(host);
        const io = new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis && !raf) loop(); }); let vis = true; io.observe(host);
        const loop = () => { raf = 0; if (!alive) return; oc.update(); r.render(sc, cam); if (vis && !document.hidden) raf = requestAnimationFrame(loop); }; loop();
        scene = () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); oc.dispose(); geo.forEach(g => g.dispose()); grp.traverse(o => o.material && o.material.dispose()); r.dispose(); r.forceContextLoss && r.forceContextLoss(); };
      }
      ctx.cleanup(() => { finished = finished || 'gone'; if (scene) scene(); });
      const finish = (ok, part) => { finished = true; stage.querySelectorAll('.gs-palette button, [data-check], [data-hint], [data-give]').forEach(b => { b.disabled = true; }); reveal(); done(result(ctx, ok, part, M.concept, M.learned)); };
      stage.querySelector('[data-check]').onclick = () => { if (finished) return; tries++; const err = check(); if (err) return say(err, 'is-no'); say(`<b>${T('Valid structure!', 'بنية صحيحة!')}</b> ${M.why}`, 'is-ok'); finish(true, Math.max(0.5, 1 - 0.12 * (tries - 1))); };
      stage.querySelector('[data-hint]').onclick = () => say(M.hint);
      stage.querySelector('[data-give]').onclick = () => { if (finished) return; const G = GEO[M.key]; atoms.length = 0; bonds.length = 0; uid = 0; G.a.forEach(([e, x, y]) => atoms.push({ id: ++uid, el: e, x: W / 2 + x * 120, y: H / 2 - y * 120 })); G.b.forEach(([i, j, o]) => bonds.push({ a: i + 1, b: j + 1, o })); draw(); say(`${T('Here is the structure', 'هذه البنية')}. ${M.why}`); finish(false, 0.2); };
      stage.__gs = { add: el => stage.querySelector(`[data-el="${el}"]`).click(), atoms: () => atoms.map(a => a.id), tap: id => tapAtom(id), check, build: (list, bl) => { atoms.length = 0; bonds.length = 0; uid = 0; list.forEach(el => { const [x, y] = spot(); atoms.push({ id: ++uid, el, x, y }); }); bl.forEach(([a, b, o]) => bonds.push({ a, b, o })); draw(); } };
    });
  }
  window.GSTUDIO.register('mol', { play, GEO, canon });
})();
