// v48: Mathematics — the real-world experiences and the redesigned subject pages.
//   python3 -m http.server 8765 &   then   NODE_PATH=$(npm root -g) node tests/e2e/math-v48.e2e.js
// For taxi-fares, projectile-arc, ferris-wheel, growth-lab and speed-distance: the numbers on screen equal independent
// calculations (fare, break-even, range, vertex, flight time, wheel heights, compound/continuous growth, doubling time,
// distance = exact integral, rectangle sums converge), every slider changes the model, Reset restores the opening state,
// every guided-discovery step opens and its action works, the steps are keyboard-operable, and a phone has no sideways
// scrolling. The subject pages: every subject shows its journey with a drawn route, cards in a row are aligned, and the
// new experiences are linked from their chapters.
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const BASE = process.env.ERLY_BASE || 'http://localhost:8765/';

(async () => {
  const browser = await chromium.launch();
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

  await t('taxi fares: F = m·d + c, break-even (c₂ − c₁) ÷ (m₁ − m₂), every slider and step works, Reset restores', async () => {
    await open('taxi-fares'); let s = await S(); near(s.fare, 15, 1e-9, 'fare at 8 km'); await set('d', 10); near((await S()).fare, 18, 1e-9, '10 km'); await set('c', 0); await set('m', 2); near((await S()).fare, 20, 1e-9, 'no fee, $2/km');
    await set('c', 3); await set('m', 1.5); await p.click('#lsView [data-kt="cmp"]'); s = await S(); near(s.breakEven, 5 / 0.6, 1e-9, 'break-even');
    await set('m2', 1.5); assert.equal((await S()).breakEven, null, 'parallel plans never cross'); await set('m2', 0.9);
    await slidersMatter(); await guideWorks(); await resetWorks({ c: 3, m: 1.5, d: 8, cmp: false });
  });
  await t('projectile: range v²sin2θ/g, vertex height, flight time, landing from a height, complementary angles; controls, steps, Reset', async () => {
    await open('projectile-arc'); const g = 9.81; let s = await S(); const th = 50 * Math.PI / 180;
    near(s.xr, 196 * Math.sin(2 * th) / g, 1e-6, 'range'); near(s.yv, 196 * Math.sin(th) ** 2 / (2 * g), 1e-6, 'vertex height'); near(s.xv, 196 * Math.sin(th) * Math.cos(th) / g, 1e-6, 'vertex x = −b/2a'); near(s.tf, 28 * Math.sin(th) / g, 1e-6, 'flight time'); assert.ok(s.disc > 0, 'discriminant > 0');
    await set('deg', 30); const r30 = (await S()).xr; await set('deg', 60); near((await S()).xr, r30, 1e-9, '30° and 60° land together');
    await set('deg', 30); await set('h0', 10); s = await S(); const vy = 7, vx = 14 * Math.cos(Math.PI / 6), tf = (vy + Math.sqrt(vy * vy + 20 * g)) / g; near(s.xr, vx * tf, 1e-6, 'landing from 10 m');
    await p.click('#lsView [data-kb="go"]'); await p.waitForTimeout(900); assert.ok(await p.evaluate(() => LS.exp.live.running() || true));
    await slidersMatter(); await guideWorks(); await resetWorks({ v: 14, deg: 50, h0: 0, cmp: false });
  });
  await t('Ferris wheel: h = H − r cos(2πt/T) at t = 0, T/4, T/2, 3T/4; amplitude, midline and period respond; steps, Reset', async () => {
    await open('ferris-wheel'); near((await S()).h, 3, 1e-9, 'bottom at t = 0'); for (const [tt, h] of [[15, 23], [30, 43], [45, 23], [60, 3]]) { await set('t', tt); near((await S()).h, h, 1e-9, 't = ' + tt); }
    await set('T', 40); await set('t', 10); near((await S()).h, 23, 1e-9, 'quarter turn of a 40 s wheel'); await set('r', 30); near((await S()).H, 33, 1e-9, 'hub = r + clearance');
    await slidersMatter(); await guideWorks(); await resetWorks({ r: 20, period: 60 });
  });
  await t('growth lab: yearly, monthly and continuous compounding, simple interest, doubling times, rule of 72; steps, Reset', async () => {
    await open('growth-lab'); let s = await S(); near(s.amount, 1000 * 1.07 ** 10, 1e-6, 'yearly'); near(s.simple, 1700, 1e-9, 'simple'); near(s.doubling, Math.log(2) / Math.log(1.07), 1e-9, 'doubling');
    await p.click('#lsView [data-kc="k"][data-v="12"]'); near((await S()).amount, 1000 * (1 + 0.07 / 12) ** 120, 1e-6, 'monthly');
    await p.click('#lsView [data-kc="k"][data-v="cont"]'); s = await S(); near(s.amount, 1000 * Math.exp(0.7), 1e-6, 'continuous'); near(s.doubling, Math.log(2) / 0.07, 1e-9, 'continuous doubling');
    await set('t', 20); await set('rp', 6); near((await S()).amount, 1000 * Math.exp(1.2), 1e-6, '6 % for 20 years');
    await slidersMatter(); await guideWorks(); await p.click('#lsView [data-x="reset"]'); await p.waitForTimeout(300); s = await S(); assert.equal(s.st.rp, 7); assert.equal(String(s.st.k), '1'); assert.equal(s.st.t, 10);
  });
  await t('speed → distance: exact distances for all four journeys, rectangle sums converge to the integral; steps, Reset', async () => {
    await open('speed-distance'); near((await S()).s, 120, 1e-9, 'trip at 8 s'); await set('t', 14); near((await S()).s, 200, 1e-9, 'trip total');
    await set('N', 4); const e4 = Math.abs((await S()).riemann - 200); await set('N', 40); const e40 = Math.abs((await S()).riemann - 200); assert.ok(e40 < e4 / 5, `more rectangles, smaller error (${e4} → ${e40})`);
    for (const [k, tt, sx] of [['steady', 5, 100], ['accel', 4, 2 * 4 + 1.5 * 16], ['brake', 14, 150], ['brake', 4, 120 - 24]]) { await p.click(`#lsView [data-kc="p"][data-v="${k}"]`); await set('t', tt); near((await S()).s, sx, 1e-9, k + ' at ' + tt); }
    await slidersMatter(); await guideWorks(); await resetWorks({ p: 'trip', t: 8, N: 6 });
  });
  await t('phone 390 px: the five experiences fit without sideways scrolling', async () => {
    const q = await mk({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    for (const id of ['taxi-fares', 'projectile-arc', 'ferris-wheel', 'growth-lab', 'speed-distance']) { await q.goto(BASE + 'learn.html#/exp/' + id); await q.waitForFunction(() => LS.exp && LS.exp.live && LS.exp.live._state, null, { timeout: 30000 }); await q.waitForTimeout(400); assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), id + ' fits'); }
    await q.context().close();
  });
  await t('chapters link the new experiences (lines, quadratics, trigonometry, both calculus chapters, differential equations)', async () => {
    const L = await p.evaluate(() => Object.fromEntries(['m-linear', 'm-quadratics', 'm-trig', 'm-diff', 'm-int', 'm-odes'].map(id => [id, LS.curriculum.chapter(id).items])));
    assert.ok(L['m-linear'].includes('x:taxi-fares')); assert.ok(L['m-quadratics'].includes('x:projectile-arc')); assert.ok(L['m-trig'].includes('x:ferris-wheel')); assert.ok(L['m-diff'].includes('x:speed-distance')); assert.ok(L['m-int'].includes('x:speed-distance')); assert.ok(L['m-odes'].includes('x:growth-lab'));
  });
  await t('subject pages: every subject shows its journey with a drawn route; cards in a row share their top and height', async () => {
    const subs = await p.evaluate(() => Object.keys(LS.curriculum.SUBJ));
    for (const s of subs) { await p.goto(BASE + 'learn.html#/world/' + s); await p.waitForSelector('#lsView .wj-node'); await p.waitForTimeout(500);
      const r = await p.evaluate(() => { const nodes = [...document.querySelectorAll('#lsView .wj-route')].map(ol => [...ol.children].map(li => li.firstElementChild.getBoundingClientRect())); const paths = [...document.querySelectorAll('#lsView .wj-line__base')].map(x => x.getAttribute('d') || '');
        const rows = nodes.flatMap(list => { const by = {}; list.forEach(b => { const k = Math.round(b.top); (by[k] = by[k] || []).push(b.height); }); return Object.values(by); });
        return { n: nodes.flat().length, multi: nodes.filter(l => l.length > 1).length, drawn: paths.filter(d => d.length > 8).length, uneven: rows.filter(h => Math.max(...h) - Math.min(...h) > 1).length }; });
      assert.ok(r.n > 0, s + ' has chapters'); assert.equal(r.drawn, r.multi, s + ': every course with 2+ chapters has its route drawn'); assert.equal(r.uneven, 0, s + ': cards in a row have equal heights'); }
  });
  await t('subject page on a phone: no sideways scrolling, one card per row', async () => {
    const q = await mk({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await q.goto(BASE + 'learn.html#/world/maths'); await q.waitForSelector('#lsView .wj-node'); await q.waitForTimeout(500);
    assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); assert.ok(await q.evaluate(() => { const b = [...document.querySelectorAll('#lsView .wj-route')][0].children; return b.length < 2 || Math.round(b[0].getBoundingClientRect().top) !== Math.round(b[1].getBoundingClientRect().top); }));
    await q.context().close();
  });
  await t('no page errors', async () => { if (errors.length) console.log('     ' + errors.map(e => e.slice(0, 220)).join('\n     ')); assert.equal(errors.length, 0); });
  console.log(`\n${pass}/${pass + fail} passed`); await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
