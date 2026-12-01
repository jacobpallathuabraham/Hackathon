// v49: Mathematics World — the immersive rebuild. Fourteen new experiences (algebra tiles, 3D cross-sections, 3D solids,
// 3D vectors, ratios, percentages, sequences, sound waves, position–velocity–acceleration, accumulation, correlation and
// regression, Pythagoras, graph transformations, grid transformations) and the upgrades (unit circle, projectile,
// taxi situations, Ferris wheel start + 3D, equation stories, statistics histogram). Numbers are checked against
// independent calculations; sliders, discovery steps, Reset, phone fit, chapter links and reduced motion are exercised.
//   python3 -m http.server 8765 &   then   NODE_PATH=$(npm root -g) node tests/e2e/math-v49.e2e.js
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const BASE = process.env.ERLY_BASE || 'http://localhost:8765/';

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = []; let pass = 0, fail = 0;
  const t = async (name, fn) => { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n     ' + String(e.message).split('\n').slice(0, 4).join('\n     ')); } };
  const mk = async (opts) => { const c = await browser.newContext(Object.assign({ viewport: { width: 1366, height: 1000 } }, opts || {}));
    await c.addInitScript(() => { sessionStorage.setItem('acubins-role', 'student'); sessionStorage.setItem('ls-entered', '1'); localStorage.setItem('erly-cosmos', 'flat'); localStorage.setItem('erly-learn-consent', 'session'); });
    const p = await c.newPage(); p.setDefaultTimeout(30000); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|GL Driver|GPU stall|WebGL/.test(m.text())) errors.push(m.text()); }); return p; };
  const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
  const p = await mk();
  const open = async id => { await p.goto(BASE + 'learn.html#/exp/' + id); await p.waitForFunction(() => LS.exp && LS.exp.live && LS.exp.live._state, null, { timeout: 30000 }); await p.click('#lsView .at-x__steps [data-step="explore"]', { timeout: 2000 }).catch(() => {}); await p.waitForTimeout(400); };
  const S = () => p.evaluate(() => JSON.parse(JSON.stringify(LS.exp.live._state(), (k, v) => (typeof v === 'function' ? undefined : v))));
  const set = async (k, v) => { await p.evaluate(([k, v]) => { const el = document.querySelector(`#lsView [data-k="${k}"]`); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }, [k, v]); await p.waitForTimeout(120); };
  const sliders = () => p.$$eval('#lsView .at-x__stage input[type="range"]', rs => rs.filter(r => r.offsetParent).map(r => ({ k: r.dataset.k, min: +r.min, max: +r.max, val: +r.value })));
  // every visible slider: moving it to its other end changes the model's state
  const slidersMatter = async () => { for (const r of await sliders()) { const a = JSON.stringify(await S()); await set(r.k, r.val === r.max ? r.min : r.max); const b = JSON.stringify(await S()); assert.notEqual(a, b, 'slider ' + r.k + ' changes the model'); await set(r.k, r.val); } };
  const guideWorks = async () => { const n = await p.$$eval('#lsView .mx-guide [data-mg]', b => b.length); assert.equal(n, 5, 'five discovery steps');
    for (let i = 0; i < n; i++) { await p.click(`#lsView .mx-guide [data-mg="${i}"]`); assert.ok((await p.innerText('#lsView .mx-guide__body')).length > 30, 'step ' + i + ' has text'); const act = await p.$('#lsView .mx-guide [data-mga]'); if (act) { await act.click(); await p.waitForTimeout(250); } }
    await p.focus('#lsView .mx-guide [data-mg="0"]'); await p.keyboard.press('ArrowRight'); assert.equal(await p.evaluate(() => document.activeElement.dataset.mg), '1', 'arrow keys move between steps'); };
  const resetWorks = async def => { await p.click('#lsView [data-x="reset"]'); await p.waitForTimeout(300); const s = await S(); for (const [k, v] of Object.entries(def)) assert.equal(s[k] != null ? s[k] : (s.st || {})[k], v, 'reset ' + k); };


  const chip = (id, v) => p.click(`#lsView [data-kc="${id}"][data-v="${v}"]`), btn = id => p.click(`#lsView [data-kb="${id}"]`), tog = id => p.click(`#lsView [data-kt="${id}"]`);
  const indep = P => { const n = P.length, mx = P.reduce((a, q) => a + q[0], 0) / n, my = P.reduce((a, q) => a + q[1], 0) / n; let sxy = 0, sxx = 0, syy = 0; for (const [x, y] of P) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; } return { b: sxy / sxx, a: my - sxy / sxx * mx, r: sxy / Math.sqrt(sxx * syy) }; };

  await t('Algebra Tiles Studio: tiles give the expression, zero pairs cancel, expand (px+q)(rx+s), factorise x² + 7x + 12 and 2x² + 5x + 3; steps, Reset', async () => {
    await open('algebra-tiles'); let s = await S(); assert.equal(s.expr, '2x² + 2x + 3'); const n0 = s.tiles; await p.evaluate(() => LS.exp.live._zero()); await p.waitForTimeout(900); s = await S(); assert.equal(s.expr, '2x² + 2x + 3', 'value unchanged by zero pairs'); assert.equal(n0 - s.tiles, 4);
    await p.evaluate(() => LS.exp.live._add('x', -1)); assert.equal((await S()).expr, '2x² + x + 3');
    await chip('mode', 'expand'); assert.equal((await S()).expand, 'x² + 5x + 6'); await set('p', 2); await set('q', 3); await set('r', 1); await set('s', -2); assert.equal((await S()).expand, '2x² − x − 6');
    await chip('mode', 'factor'); await set('fp', 3); await set('fq', 4); assert.equal((await S()).factorOk, true); await set('fq', 5); assert.equal((await S()).factorOk, false);
    for (let i = 0; i < 9; i++) await btn('next'); assert.deepEqual((await S()).target, [2, 5, 3], 'non-monic target'); await set('fa', 2); await set('fp', 3); await set('fb', 1); await set('fq', 1); assert.equal((await S()).factorOk, true, '2x² + 5x + 3 = (2x + 3)(x + 1)'); await set('fp', 1); await set('fq', 3); assert.equal((await S()).factorOk, false, '(2x + 1)(x + 3) is 2x² + 7x + 3');
    await guideWorks(); await p.click('#lsView [data-x="reset"]'); await p.waitForTimeout(400); assert.equal((await S()).mode, 'build');
  });
  await t('3D cross-sections: cube square/hexagon areas, sphere and cone level cuts match exact formulas (within 0.5 %)', async () => {
    await open('cross-section'); await p.waitForFunction(() => LS.exp.live._state().ready, null, { timeout: 60000 }); let s = await S(); assert.deepEqual([s.name, s.sides], ['square', 4]); near(s.area, 16, 1e-6, 'level cube cut');
    await btn('hex'); await p.waitForTimeout(500); s = await S(); assert.equal(s.sides, 6); near(s.area, 3 * Math.sqrt(3) * 4, 0.02, 'regular hexagon');
    await chip('k', 'sphere'); await set('tilt', 0); await set('y', 0.7); s = await S(); near(s.area / (Math.PI * 5.25), 1, 0.005, 'sphere');
    await chip('k', 'cone'); await set('y', 0.5); s = await S(); near(s.area / (Math.PI * 1.5625), 1, 0.005, 'cone halfway'); await guideWorks();
  });
  await t('3D solids: V and A for cuboid, cylinder, pyramid; faces add up to the surface area; unit cubes fill the volume', async () => {
    await open('solid-volume'); await p.waitForFunction(() => LS.exp.live._state().ready, null, { timeout: 60000 }); let s = await S(); near(s.V, 60, 1e-9, 'cuboid V'); near(s.A, 94, 1e-9, 'cuboid A'); near(s.faceSum, 94, 1e-6, 'faces');
    await p.evaluate(() => LS.exp.live._fillNow()); assert.equal((await S()).filled, 60);
    await chip('k', 'cylinder'); s = await S(); near(s.V, 16 * Math.PI, 1e-9, 'cylinder'); near(s.faceSum, s.A, 1e-6, 'cylinder faces');
    await chip('k', 'pyramid'); s = await S(); near(s.V, 64 / 3, 1e-9, 'pyramid'); near(s.A, 16 + 8 * Math.hypot(2, 4), 1e-9, 'pyramid A'); await guideWorks();
  });
  await t('3D vectors: magnitude, a + b, return home, boat crossing time and drift, aiming upstream', async () => {
    await open('vector-space'); await p.waitForFunction(() => LS.exp.live._state().ready, null, { timeout: 60000 }); near((await S()).magA, Math.sqrt(29), 1e-9, '|a|');
    await chip('mode', 'add'); assert.deepEqual((await S()).r, [2, 3, 7]); await chip('mode', 'nav'); await btn('home'); assert.deepEqual((await S()).r, [0, 0, 0]);
    const sum = (...v) => v[0].map((_, i) => v.reduce((t, w) => t + w[i], 0));
    await chip('mode', 'add'); await tog('three'); let f = await S(); assert.deepEqual(f.r, sum(f.a, f.b, f.c), 'a + b + c'); await tog('three'); f = await S(); assert.deepEqual(f.r, sum(f.a, f.b), 'back to a + b');
    await chip('mode', 'force'); f = await S(); assert.deepEqual(f.r, sum(f.a, f.b, f.c), 'resultant of three forces'); await btn('bal'); f = await S(); assert.deepEqual(f.r.map(Math.abs), [0, 0, 0], 'balanced forces'); assert.deepEqual(f.c, sum(f.a, f.b).map(v => -v || 0));
    await chip('mode', 'boat'); let s = await S(); near(s.crossT, 3, 1e-9, 'crossing'); near(s.drift, 9, 1e-9, 'drift'); await btn('aim'); s = await S(); near(Math.abs(s.drift), 0, 0.05, 'lands opposite'); await guideWorks();
  });
  await t('ratio lab: recipe scaling, map scale, k / k² / k³, direct and inverse proportion; sliders, steps, Reset', async () => {
    await open('ratio-lab'); await set('serv', 10); assert.deepEqual((await S()).amounts, [500, 750, 5, 75, 100]);
    await chip('tab', 'map'); await p.evaluate(() => LS.exp.live._setB(310, 300)); let s = await S(); near(s.realKm, 2, 1e-9, '4 cm at 1:50 000'); await chip('sc', 25000); near((await S()).realKm, 1, 1e-9, '1:25 000');
    await chip('tab', 'similar'); await set('k', 3); s = await S(); assert.deepEqual([s.area, s.vol], [9, 27]); await chip('tab', 'propor'); await set('w', 8); near((await S()).days, 3, 1e-9, 'inverse');
    await chip('tab', 'recipe'); await slidersMatter(); await guideWorks(); await resetWorks({ tab: 'recipe', serv: 4 });
  });
  await t('percentage lab: stacked discounts multiply, tax, reverse change, percentage points vs percent change, inflation', async () => {
    await open('percent-lab'); let s = await S(); near(s.final, 90.72, 1e-9, '120 → 90.72'); near(s.combined, 0.28, 1e-12, '28 % not 30 %');
    await chip('tab', 'change'); s = await S(); near(s.newV, 250, 1e-9, '+25 %'); near(s.back, -20, 1e-9, 'back −20 %'); near(s.points, 1, 1e-12, 'points'); near(s.rel, 50, 1e-9, 'percent change');
    await chip('tab', 'infl'); s = await S(); near(s.power, 100 / 1.04 ** 18, 1e-9, 'purchasing power'); await chip('tab', 'shop'); await slidersMatter(); await guideWorks(); await resetWorks({ tab: 'shop', P: 120 });
  });
  await t('sequence lab: pattern rules, arithmetic nth term and sum, geometric terms, Fibonacci', async () => {
    await open('sequence-lab'); assert.equal((await S()).pattern, 13); await chip('pat', 'sq'); await set('stage', 6); assert.equal((await S()).pattern, 36);
    await chip('tab', 'arith'); let s = await S(); assert.equal(s.arithN, 31); assert.equal(s.arithSum, 175); await chip('tab', 'geo'); assert.equal((await S()).geoN, 512);
    await chip('tab', 'fib'); assert.deepEqual((await S()).fib, [1, 1, 2, 3, 5, 8, 13, 21]); await guideWorks(); await p.click('#lsView [data-x="reset"]'); await p.waitForTimeout(300); assert.equal((await S()).tab, 'pattern');
  });
  await t('sound waves: period, wavelength, cancellation at 180°, reinforcement in phase, beats; sound is off by default', async () => {
    await open('sound-waves'); let s = await S(); near(s.period, 1000 / 220, 1e-9, 'T'); near(s.lambda, 343 / 220, 1e-9, 'λ'); assert.equal(s.sound, false);
    await tog('two'); near((await S()).peakSum, 0, 1e-9, 'cancel'); await set('ph2', 0); near((await S()).peakSum, 2, 0.01, 'reinforce'); await set('f', 440); await set('f2', 444); assert.equal((await S()).beats, 4); await guideWorks();
  });
  await t('position–velocity–acceleration: values, v = area-linked, turning point, play advances time', async () => {
    await open('pva-motion'); let s = await S(); assert.deepEqual([s.s, s.v, s.a], [24, 8, 0]); near(s.areaV, s.s - s.s0, 1e-6, 'area under v = Δs');
    await chip('m', 'ball'); await set('t', 1.5); s = await S(); near(s.v, 0.3, 1e-9, 'ball v'); near(s.areaA, s.v - s.v0, 1e-6, 'area under a = Δv');
    await chip('m', 'uniform'); await set('u', 6); await set('acc', -2); await set('t', 3); s = await S(); near(s.v, 0, 1e-9, 'turns round'); near(s.s, 9, 1e-9, 's');
    await btn('play'); await p.waitForTimeout(800); assert.ok((await S()).t > 3); await btn('play'); await guideWorks(); await p.click('#lsView [data-x="reset"]'); await p.waitForTimeout(300); assert.equal((await S()).m, 'trip');
  });
  await t('accumulation: volume = 5 + area under the rate graph; rectangles converge; net zero when filling then draining', async () => {
    await open('accumulation'); let s = await S(); near(s.gained, 10.8, 1e-9, '0.3t²'); near(s.riemann, 9, 1e-9, 'left sum'); await set('n', 60); s = await S(); assert.ok(Math.abs(s.riemann - s.gained) < 0.2);
    await chip('p', 'drain'); await set('t', 10); near((await S()).V, 5, 1e-9, 'back to 5 L'); await chip('p', 'open'); await slidersMatter(); await guideWorks(); await resetWorks({ p: 'open', t: 6, n: 6 });
  });
  await t('correlation and regression: r, slope and the mean point match independent least squares; outlier; add/remove', async () => {
    await open('data-lab'); let s = await S(); let I = indep(s.pts); near(s.fit.r, I.r, 1e-12, 'r'); near(s.fit.b, I.b, 1e-12, 'slope'); near(s.fit.a + s.fit.b * s.fit.mx, s.fit.my, 1e-9, 'through the mean');
    const r0 = s.fit.r; await btn('out'); s = await S(); assert.ok(s.fit.r < r0 - 0.2, 'outlier weakens r'); await btn('del'); near((await S()).fit.r, r0, 1e-12, 'removed');
    await p.evaluate(() => LS.exp.live._add([5, 5])); assert.equal((await S()).pts.length, 13); await p.evaluate(() => LS.exp.live._set([[1, 2], [2, 4], [3, 6]])); s = await S(); near(s.fit.r, 1, 1e-12, 'perfect'); near(s.fit.sse, 0, 1e-12, 'no residuals');
    await chip('ds', 'drinks'); assert.ok((await S()).fit.r < -0.9); await guideWorks();
  });
  await t('Pythagoras: c² = a² + b², cosine rule off 90°, ladder, 3D box diagonal; proof animation', async () => {
    await open('pythagoras'); near((await S()).c2, 25, 1e-9, '3-4-5'); await set('ang', 100); const s = await S(); assert.ok(s.c2 > s.sum); await set('ang', 90);
    await chip('tab', 'ladder'); near((await S()).ladderH, 4, 1e-9, 'ladder'); await chip('tab', 'box'); near((await S()).diag, 13, 1e-9, '3-4-12'); await chip('tab', 'proof'); await btn('swap'); await p.waitForTimeout(2500); assert.ok((await S()).pf > 0.9);
    await chip('tab', 'squares'); await slidersMatter(); await guideWorks(); await resetWorks({ tab: 'squares', a: 3, b: 4, ang: 90 });
  });
  await t('graph transformations: (x, y) → (h + x/b, a·y + k) and y-values of a·f(b(x−h)) + k; step-by-step animation', async () => {
    await open('fn-transform'); assert.deepEqual((await S()).key, [3, 2]); await set('a', -2); await set('h', 1); await set('k', 3); assert.deepEqual((await S()).key, [2, 1]);
    near(await p.evaluate(() => LS.exp.live._state().at(4)), -2 * 9 + 3, 1e-9, 'y(4)'); await btn('go'); await p.waitForTimeout(300); assert.equal((await S()).anim, true);
    await chip('f', 'sin'); await set('a', 1); await set('h', 0); await set('k', 0); await set('b', 2); near((await S()).key[0], Math.PI / 4, 1e-12, 'peak of sin 2x'); await guideWorks(); await resetWorks({ f: 'sq', a: 1, b: 1, h: 2, k: 1 });
  });
  await t('grid transformations: rotation about any centre, reflection in y = x, enlargement and area ×k², invariants; 3D transformations of a solid', async () => {
    await open('coord-transform'); let s = await S(); assert.deepEqual(s.I, [[-1, 1], [-4, 1], [-3, 3], [-2, 1]]); assert.equal(s.sameOrient, true);
    await set('cx', 2); await set('cy', 1); assert.deepEqual((await S()).I[0], [2, 0]); await chip('tr', 'ref'); s = await S(); assert.deepEqual(s.I, [[1, 1], [4, 1], [3, 3], [2, 1]]); assert.equal(s.sameOrient, false);
    await chip('tr', 'enl'); await set('cx', 0); await set('cy', 0); s = await S(); near(s.areaRatio, 4, 1e-9, 'area ×4'); await set('kf', -1); assert.deepEqual((await S()).I[1], [-1, -4]);
    await chip('tr', 'tran'); assert.deepEqual((await S()).I[0], [4, -1]);
    await tog('v3'); await p.waitForFunction(() => LS.exp.live._state().v3, null, { timeout: 60000 }); assert.deepEqual((await S()).key3, [-1, 3, 1], 'rotate 90° about z: (3,1,1) → (−1,3,1)');
    for (const [op, k] of [['ry', [1, 1, -3]], ['rx', [3, -1, 1]], ['mxy', [3, 1, -1]], ['myz', [-3, 1, 1]], ['e2', [6, 2, 2]], ['tr', [5, 2, -1]]]) { await chip('op', op); assert.deepEqual((await S()).key3, k, op); }
    await tog('v3'); assert.equal((await S()).v3, false); await guideWorks(); await p.click('#lsView [data-x="reset"]'); await p.waitForTimeout(300); assert.equal((await S()).tr, 'rot');
  });
  await t('upgrades: unit circle speed + reverse; projectile gravity, components and landing challenge; taxi situations; Ferris start + 3D', async () => {
    await open('unit-circle'); await set('sp', 90); await chip('dir', -1); await tog('spin'); await p.waitForTimeout(900); await tog('spin'); let s = await S(); const d = ((40 - s.th) % 360 + 360) % 360; assert.ok(d > 40 && d < 140, 'turned backwards ' + d);
    await open('projectile-arc'); await chip('g', 1.62); s = await S(); near(s.xr, 196 * Math.sin(100 * Math.PI / 180) / 1.62, 1e-9, 'Moon'); await chip('g', 9.81); await chip('inp', 'comp'); await set('vx', 9); await set('vy', 12); s = await S(); near(s.xr, 216 / 9.81, 1e-9, '2·vx·vy/g'); near(s.tf, 24 / 9.81, 1e-9, '2vy/g');
    await tog('chal'); await p.evaluate(() => { const s = LS.exp.live._state(); const el = document.querySelector('#lsView [data-k="vy"]'); el.step = 'any'; el.max = 60; el.value = s.tgt * 9.81 / 18; el.dispatchEvent(new Event('input', { bubbles: true })); LS.exp.live._land(); }); assert.equal((await S()).hit, true, 'aimed throw hits');
    await open('taxi-fares'); await chip('scn', 'phone'); s = await S(); assert.equal(s.fare, 26); await tog('cmp'); near((await S()).breakEven, 10, 1e-9, 'phone break-even'); await chip('scn', 'gym'); near((await S()).breakEven, 7.5, 1e-9, 'gym');
    await open('ferris-wheel'); await chip('p0', 180); near((await S()).h, 43, 1e-9, 'starts at the top'); await tog('v3'); await p.waitForFunction(() => LS.exp.live._state().v3, null, { timeout: 60000 }); await set('t', 20); s = await S(); near(s.cabin3[1], s.h, 1e-6, '3D cabin = model');
  });
  await t('equation balance from a real situation; statistics histogram, mode, variance', async () => {
    await p.goto(BASE + 'learn.html#/exp/equation-balance'); await p.waitForSelector('#lsView [data-story]'); await p.click('#lsView [data-story="0"]'); for (let i = 0; i < 4; i++) { const b = await p.$('#lsView .eb__ops [data-op]'); if (!b) break; await b.click(); await p.waitForTimeout(150); }
    assert.match(await p.textContent('#lsView .eb__hint'), /x = 10.*trip was 10 km/);
    await open('stats'); let s = await S(); assert.deepEqual(s.hist, [0, 0, 0, 0, 1, 2, 3, 2, 1, 0]); await p.evaluate(() => LS.exp.live._set([3, 5, 5, 7, 7, 9])); s = await S(); assert.equal(s.mode, '5, 7'); near(s.sd ** 2, 22 / 6, 1e-12, 'variance');
  });
  await t('function explorer key points; similarity perimeter; symmetry of shapes', async () => {
    await p.goto(BASE + 'learn.html#/exp/fn-play'); await p.waitForFunction(() => LS.exp && LS.exp.live && LS.exp.live._keys && LS.exp.live._keys().length, null, { timeout: 30000 }); await p.click('#lsView .at-x__steps [data-step="explore"]', { timeout: 2000 }).catch(() => {}); await p.waitForTimeout(500); const k = await p.evaluate(() => LS.exp.live._keys()); assert.equal(k[0].roots.length, 0, '(x−1)²+1 has no roots'); near(k[0].turns[0][0], 1, 1e-6, 'vertex x'); near(k[0].turns[0][1], 1, 1e-9, 'vertex y'); near(k[0].yint, 2, 1e-12, 'y-intercept');
    assert.ok(k[1].roots.some(x => Math.abs(x - Math.PI) < 1e-6), 'sin x has a root at π'); assert.ok(k[1].turns.some(([x, y]) => Math.abs(x - Math.PI / 2) < 1e-4 && Math.abs(y - 1) < 1e-8), 'sin x peaks at (π/2, 1)');
    await open('ratio-lab'); await chip('tab', 'similar'); await set('k', 2.5); near((await S()).perim, 10, 1e-12, 'perimeter ×k');
    await open('coord-transform'); assert.deepEqual((await S()).sym, { lines: 0, order: 1 }, 'flag'); await chip('shape', 'sq'); assert.deepEqual((await S()).sym, { lines: 4, order: 4 }, 'square'); await chip('shape', 'iso'); assert.deepEqual((await S()).sym, { lines: 1, order: 1 }, 'isosceles');
  });
  await t('phone 390 px: every new maths experience fits without sideways scrolling', async () => {
    const q = await mk({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    for (const id of ['algebra-tiles', 'ratio-lab', 'percent-lab', 'sequence-lab', 'sound-waves', 'pva-motion', 'accumulation', 'data-lab', 'pythagoras', 'fn-transform', 'coord-transform', 'cross-section', 'solid-volume', 'vector-space']) { await q.goto(BASE + 'learn.html#/exp/' + id); await q.waitForFunction(() => LS.exp && LS.exp.live && LS.exp.live._state, null, { timeout: 30000 }); await q.waitForTimeout(400); assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), id + ' fits'); }
    await q.context().close();
  });
  await t('chapters link the new experiences', async () => {
    const L = await p.evaluate(() => Object.fromEntries(['m-linear', 'm-transform', 'm-trig', 'm-diff', 'm-int', 'm-stats', 'm-geometry', 'm-vectors', 'm-ratio', 'm-seq'].map(id => [id, LS.curriculum.chapter(id).items])));
    const want = { 'm-linear': 'algebra-tiles', 'm-transform': 'fn-transform', 'm-trig': 'sound-waves', 'm-diff': 'pva-motion', 'm-int': 'accumulation', 'm-stats': 'data-lab', 'm-geometry': 'cross-section', 'm-vectors': 'vector-space', 'm-ratio': 'percent-lab', 'm-seq': 'sequence-lab' };
    for (const [ch, x] of Object.entries(want)) assert.ok(L[ch].includes('x:' + x), ch + ' → ' + x); assert.ok(L['m-geometry'].includes('x:pythagoras') && L['m-geometry'].includes('x:coord-transform') && L['m-ratio'].includes('x:ratio-lab'));
  });
  await t('reduced motion: experiences render their final state without animating', async () => {
    const q = await mk({ reducedMotion: 'reduce' }); await q.goto(BASE + 'learn.html#/exp/fn-transform'); await q.waitForFunction(() => LS.exp && LS.exp.live && LS.exp.live._state, null, { timeout: 30000 });
    await q.click('#lsView [data-kb="go"]'); await q.waitForTimeout(100); assert.equal(await q.evaluate(() => LS.exp.live._state().p), 1, 'morph jumps to the end');
    await q.goto(BASE + 'learn.html#/exp/pythagoras'); await q.waitForFunction(() => LS.exp && LS.exp.live && LS.exp.live._state, null, { timeout: 30000 }); await q.click('#lsView [data-kc="tab"][data-v="proof"]'); await q.click('#lsView [data-kb="swap"]'); await q.waitForTimeout(100); assert.equal(await q.evaluate(() => LS.exp.live._state().pf), 1);
    await q.context().close();
  });
  await t('no page errors', async () => { if (errors.length) console.log('     ' + errors.map(e => e.slice(0, 220)).join('\n     ')); assert.equal(errors.length, 0); });
  console.log(`\n${pass}/${pass + fail} passed`); await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
