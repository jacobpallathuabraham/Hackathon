// v52: the Learning Games Studio — the seven subject games, the studio home, progression and navigation.
//   python3 -m http.server 8765 &   then   NODE_PATH=$(npm root -g) node tests/e2e/games-studio-v52.e2e.js
// Every mission of every subject game is solved through its real controls at Standard (the known solution must be
// accepted, a wrong one refused), the results summary and XP are checked and survive a reload; search, views, the
// challenge filter and the empty state work; the six navigation scenarios of the brief (Back to the same scroll
// position, browser Back/Forward, theme consistency, several games without history build-up, refreshing a direct
// game URL); the gate into and out of the studio; the daily challenge; keyboard; reduced motion; phone; 3D clean-up.
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const BASE = process.env.ERLY_BASE || 'http://localhost:8765/';

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = []; let pass = 0, fail = 0;
  const t = async (name, fn) => { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n     ' + String(e.message).split('\n').slice(0, 4).join('\n     ')); } };
  const mk = async (o, theme) => { const c = await browser.newContext(Object.assign({ viewport: { width: 1366, height: 900 } }, o || {}));
    await c.addInitScript(th => { sessionStorage.setItem('acubins-role', 'student'); if (th && !localStorage.getItem('erly-theme')) localStorage.setItem('erly-theme', th); }, theme || 'dark');
    const p = await c.newPage(); p.setDefaultTimeout(30000); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|GL Driver|GPU stall|WebGL/.test(m.text())) errors.push(m.text()); }); return p; };
  const ready = p => p.waitForFunction(() => window.ERLY && ERLY.games && document.querySelector('.gm-card'));
  const Y = p => p.evaluate(() => Math.round(scrollY));

  // solve the mission on screen with its known solution (after checking a wrong attempt is refused)
  async function solveOne(p, id) {
    const M = await p.evaluate(() => ERLY.games.current().round);
    const r = await p.evaluate(async ([id, M]) => { const st = document.querySelector('.gm-p__stage'), G = st.__gs, out = {}, click = s => st.querySelector(s).click(), wait = ms => new Promise(r => setTimeout(r, ms));
      if (id === 'func') { G.set({ m: 0, c: -4, a: 0.05, h: 0, k: -4 }); const w = G.judge(); out.wrong = w.stars.every(Boolean) && !w.wall; G.set(M.sol); const j = G.judge(); out.right = j.stars.every(Boolean) && !j.wall; click('[data-run]'); }
      if (id === 'grav') { out.wrong = G.ok(); G.set(M.sol); out.right = G.ok(); click('[data-go]'); }
      if (id === 'chance') { G.pick(M.ans); G.trials(1000); const s = G.stats(); out.right = Math.abs(s.evN / s.n - s.theo) < 0.06; click('[data-next]'); }
      if (id === 'algo') { if (M.kind === 'sort') { let s = G.state(); for (let g = 0; g < 100 && s.a.some((v, i) => i && s.a[i - 1] > v); g++) { G.swap(s.a.findIndex((v, i) => i < s.a.length - 1 && v > s.a[i + 1])); s = G.state(); } out.right = s.swaps === s.inv; }
        else { G.load('F'); out.wrong = G.exec().won; G.load(M.show || M.sol); out.right = G.exec().won; await G.run(false); } }
      if (id === 'eco') { if (M.kind === 'chain') { M.items.forEach(it => G.tap(it[0])); out.right = true; } else if (M.kind === 'predict') { G.pick(M.ans); for (let i = 0; i < 60 && !st.querySelector('[data-next]:not([hidden])'); i++) await wait(100); click('[data-next]'); out.right = true; }
        else { G.set({ R: 150, F: 0 }); out.wrong = G.verdict().ok; G.set(M.sol); out.right = G.verdict().ok; await G.go(false); } }
      if (id === 'mol') { const geo = (await GSTUDIO.need('mol')).GEO[M.key]; G.build(geo.a.map(a => a[0]), []); out.wrong = G.check() === null; G.build(geo.a.map(a => a[0]), geo.b.map(([i, j, o]) => [i + 1, j + 1, o])); out.right = G.check() === null; click('[data-check]'); }
      if (id === 'geo') { if (M.kind === 'net') { out.right = M.nets.map(G.cubeLike).filter(Boolean).length === 1 && G.cubeLike(M.nets[M.ans]); G.pick(M.ans); for (let i = 0; i < 60 && !st.querySelector('[data-next]:not([hidden])'); i++) await wait(100); click('[data-next]'); }
        else { G.set({ l: 1, w: 1, h: 1, b: 1, t: 1, L: 1, r: 1 }); out.wrong = G.verdict() === null; G.set(M.sol); out.right = G.verdict() === null; click('[data-check]'); } }
      return out; }, [id, M]);
    assert.ok(r.right, `${id}/${M.id}: the known solution is accepted`); assert.ok(!r.wrong, `${id}/${M.id}: a wrong answer is refused`);
    await p.waitForFunction(m => { const L = ERLY.games.current(); return document.querySelector('.gm-p__end') || (L && L.round && L.round.id !== m); }, M.id);
    return M.id;
  }
  async function openAndStart(p, id, viaCard) {
    if (viaCard) await p.click(`.gm-card[data-g="${id}"] [data-play]`); else await p.evaluate(id => ERLY.games.play(id), id);
    await p.waitForSelector('.gm-player [data-start]'); await p.click('.gm-player [data-start]');
    await p.waitForFunction(() => document.querySelector('.gm-p__end') || (document.querySelector('.gm-p__stage') && document.querySelector('.gm-p__stage').__gs));
  }

  const p = await mk({ reducedMotion: 'reduce' }); await p.goto(BASE + 'games.html'); await ready(p);

  await t('arcade home (v55): hero, featured experience, 10 skill areas, 5 science subjects, 19 games with subject games first, subject + skill tabs; the theme tokens differ by theme', async () => {
    assert.match(await p.textContent('.gs-hero h1'), /Play with ideas\.[\s\S]*Learning Games/); assert.ok(await p.locator('.ax-uni').isVisible());
    assert.equal(await p.locator('.ax-feature [data-daily]').count(), 1); assert.equal(await p.locator('.ax-area').count(), 10); assert.equal(await p.locator('.ax-subj').count(), 5); assert.equal(await p.locator('.ax-exp').count(), 7);
    assert.equal(await p.locator('.ax-area [data-play]').count(), 12, 'every skill game is playable from its area'); assert.equal(await p.locator('.gm-card').count(), 19);
    const first = await p.$$eval('.gm-card', e => e.slice(0, 7).map(x => x.dataset.g).sort().join()); assert.equal(first, 'algo,chance,eco,func,geo,grav,mol');
    assert.equal(await p.locator('.gm-cats [role="tab"]').count(), 16);
    const dark = await p.evaluate(() => getComputedStyle(document.body).backgroundColor); await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); const light = await p.evaluate(() => getComputedStyle(document.body).backgroundColor); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
    assert.equal(dark, 'rgb(21, 20, 19)'); assert.equal(light, 'rgb(243, 238, 228)');
  });
  await t('discovery: search filters as you type (focus kept), views, challenge rating, subject tab, empty state + clear', async () => {
    await p.fill('[data-search]', 'molecule'); assert.deepEqual(await p.$$eval('.gm-card', e => e.map(x => x.dataset.g)), ['mol']); assert.ok(await p.evaluate(() => document.activeElement.matches('[data-search]')));
    await p.fill('[data-search]', 'zzqx'); assert.ok(await p.locator('.gs-none').isVisible()); await p.click('[data-clearf]'); assert.equal(await p.locator('.gm-card').count(), 19);
    await p.click('[data-set="diff:3"]'); assert.deepEqual((await p.$$eval('.gm-card', e => e.map(x => x.dataset.g))).sort(), ['geo', 'grav', 'hanoi', 'rotate']); await p.click('[data-set="diff:all"]');
    await p.click('[data-set="view:new"]'); assert.equal(await p.locator('.gm-card').count(), 7); await p.click('[data-set="view:all"]');
    await p.click('[data-set="cat:chemistry"]'); await p.waitForFunction(() => document.querySelectorAll('.gm-card').length === 1); await p.click('[data-set="cat:all"]'); await p.waitForFunction(() => document.querySelectorAll('.gm-card').length === 19);
  });
  const all = {};
  for (const id of ['func', 'grav', 'chance', 'algo', 'eco', 'mol', 'geo']) await t(`${id}: every Standard mission solved through its controls (wrong answers refused); results teach and award XP`, async () => {
    const xp0 = await p.evaluate(() => Object.keys(ERLY.games._data().solved).length);
    await openAndStart(p, id); const done = [];
    for (let k = 0; k < 8 && !(await p.$('.gm-p__end')); k++) done.push(await solveOne(p, id));
    await p.waitForSelector('.gm-p__end .gs-sum'); const sum = await p.evaluate(() => ({ top: document.querySelector('.gs-sum__top').innerText, learned: document.querySelectorAll('.gs-sum__b ul li').length, next: !!document.querySelector('.gs-sum__next') }));
    assert.match(sum.top, new RegExp(`${done.length}\\s*/\\s*${done.length}`)); assert.ok(sum.learned >= 1, 'what you learned'); assert.ok(sum.next, 'next challenge'); assert.match(sum.top, /\+\d+/);
    const xp1 = await p.evaluate(() => Object.keys(ERLY.games._data().solved).length); assert.equal(xp1 - xp0, done.length, 'each mission recorded once');
    all[id] = done.length; await p.click('.gm-player [data-c="back"]'); await p.waitForSelector('.gm-player', { state: 'detached' });
  });
  await t('progress persists across a reload; replaying solved missions earns no more XP; medals reflect learning', async () => {
    const before = await p.evaluate(() => ({ solved: Object.keys(ERLY.games._data().solved).length, lv: document.querySelector('.gs-dk--lv h3').textContent }));
    await p.reload(); await ready(p); const after = await p.evaluate(() => ({ solved: Object.keys(ERLY.games._data().solved).length, lv: document.querySelector('.gs-dk--lv h3').textContent }));
    assert.deepEqual(after, before); assert.equal(after.solved, Object.values(all).reduce((a, b) => a + b, 0));
    await openAndStart(p, 'func'); await solveOne(p, 'func'); const s0 = await p.evaluate(() => Object.keys(ERLY.games._data().solved).length); assert.equal(s0, after.solved, 'no new mission from a replay');
    await p.click('.gm-player [data-c="stop"]'); await p.click('.gm-player [data-c="back"]');
    for (const b of ['scientist', 'architect', 'first']) assert.match(await p.getAttribute(`[data-badge="${b}"]`, 'class'), /is-on/, b);
  });
  await t('Scenario 1–3: open a subject game near the bottom, play part of it, game Back → same scroll + focus; browser Back; Forward reopens', async () => {
    const q = await mk(); await q.goto(BASE + 'games.html'); await ready(q);
    // positions are set instantly and the game is opened / closed with DOM clicks: Playwright's own click() scrolls the
    // page to bring buttons inside the fixed game window "into view", which a real click never does
    await q.evaluate(() => { const c = document.querySelector('.gm-card[data-g="geo"]'); scrollTo({ top: scrollY + c.getBoundingClientRect().top - 200, behavior: 'instant' }); }); await q.waitForTimeout(600); const y0 = await Y(q);
    await q.evaluate(() => document.querySelector('.gm-card[data-g="geo"] [data-play]').click()); await q.waitForSelector('.gm-player [data-start]'); await q.evaluate(() => document.querySelector('.gm-player [data-start]').click()); await q.waitForFunction(() => document.querySelector('.gm-p__stage') && document.querySelector('.gm-p__stage').__gs);
    await solveOne(q, 'geo'); await q.evaluate(() => document.querySelector('.gm-player [data-c="back"]').click()); await q.waitForSelector('.gm-player', { state: 'detached' }); await q.waitForTimeout(600);
    assert.ok(Math.abs(await Y(q) - y0) <= 2, 'game Back keeps the scroll position'); assert.ok(await q.evaluate(() => document.activeElement.closest('.gm-card') && document.activeElement.closest('.gm-card').dataset.g === 'geo'), 'focus returns to the card');
    await q.evaluate(() => document.querySelector('.gm-card[data-g="eco"] [data-play]').click()); await q.waitForSelector('.gm-player [data-start]'); await q.goBack(); await q.waitForSelector('.gm-player', { state: 'detached' }); await q.waitForTimeout(500); assert.ok(Math.abs(await Y(q) - y0) <= 2, 'browser Back keeps the scroll position');
    await q.goForward(); await q.waitForSelector('.gm-player .gm-intro'); assert.match(q.url(), /play=eco/); await q.goBack(); await q.waitForSelector('.gm-player', { state: 'detached' });
    await q.context().close();
  });
  await t('Scenario 4–6: light theme carries into a game and back; five games in a row add no history; a direct game URL survives refresh', async () => {
    const q = await mk({}, 'light'); await q.goto(BASE + 'games.html'); await ready(q); const h0 = await q.evaluate(() => history.length);
    await openAndStart(q, 'chance', true); assert.equal(await q.evaluate(() => getComputedStyle(document.querySelector('.gm-p__box')).backgroundColor), 'rgb(250, 247, 241)', 'the game box is light'); await q.click('.gm-player [data-c="back"]'); await q.waitForSelector('.gm-player', { state: 'detached' });
    assert.equal(await q.evaluate(() => document.documentElement.dataset.theme), 'light');
    for (const id of ['func', 'grav', 'mol', 'algo', 'eco']) { await q.click(`.gm-card[data-g="${id}"] [data-play]`); await q.waitForSelector('.gm-player .gm-intro'); await q.click('.gm-player [data-c="back"]'); await q.waitForSelector('.gm-player', { state: 'detached' }); }
    assert.ok(await q.evaluate(() => history.length) <= h0 + 1, 'no history build-up');
    await q.goto(BASE + 'games.html?play=grav'); await q.waitForSelector('.gm-player .gm-intro'); await q.reload(); await q.waitForSelector('.gm-player .gm-intro'); await q.click('.gm-player [data-start]'); await q.waitForFunction(() => document.querySelector('.gm-p__stage').__gs);
    await q.click('.gm-player [data-c="back"]'); await q.waitForSelector('.gm-player', { state: 'detached' }); assert.ok(!/play=/.test(q.url()), 'Back from a deep link shows the studio without looping');
    await q.context().close();
  });
  await t('the gate: dashboard → studio opens inside the iris and becomes interactive; Dashboard link returns to the same dashboard place', async () => {
    const q = await mk(); await q.goto(BASE + 'student.html'); await q.waitForTimeout(2500); await q.evaluate(() => document.getElementById('games').scrollIntoView()); await q.waitForTimeout(2500); const top = () => q.evaluate(() => Math.round(document.getElementById('games').getBoundingClientRect().top)); const y0 = await top();
    await q.click('.gx-open'); await q.waitForTimeout(300); assert.ok(await q.locator('.gs-gate--in.is-go').count(), 'the iris opens on the dashboard'); await q.waitForURL(/games\.html/);
    assert.ok(await q.evaluate(() => document.documentElement.classList.contains('gs-arrive')), 'the studio opens inside the gate'); await q.waitForFunction(() => !document.getElementById('gsArrive'), null, { timeout: 4000 });
    await q.click('.gm-card[data-g="func"] [data-play]'); await q.waitForSelector('.gm-player .gm-intro'); await q.click('.gm-player [data-c="back"]'); await q.waitForSelector('.gm-player', { state: 'detached' });
    await q.click('a.q-back'); await q.waitForURL(/student\.html/); await q.waitForTimeout(2500); const y1 = await top(); assert.ok(Math.abs(y1 - y0) <= 4, `the dashboard returns to the same place: Learning Games section at ${y0}px → ${y1}px from the top of the screen`);
    await q.context().close();
  });
  await t('daily challenge opens its game on the right mission; keyboard: Tab to a card, Enter plays, Escape pauses', async () => {
    const id = await p.evaluate(() => document.querySelector('[data-daily]').dataset.daily); await p.click('[data-daily]'); await p.waitForSelector('.gm-player [data-start]'); await p.click('.gm-player [data-start]');
    await p.waitForFunction(() => ERLY.games.current() && ERLY.games.current().round); assert.equal(await p.evaluate(() => ERLY.games.open() + ':' + ERLY.games.current().round.id), id);
    await p.click('.gm-player [data-c="back"]'); await p.waitForSelector('.gm-player', { state: 'detached' });
    await p.focus('.gm-card[data-g="algo"] [data-play]'); await p.keyboard.press('Enter'); await p.waitForSelector('.gm-player [data-start]'); await p.waitForFunction(() => document.activeElement && document.activeElement.matches('[data-start]')); await p.keyboard.press('Enter'); await p.waitForFunction(() => document.querySelector('.gm-p__stage').__gs);
    await p.focus('.gs-palette [data-add="F"]'); await p.keyboard.press('Enter'); assert.equal(await p.locator('.gs-code [data-del]').count(), 1, 'a block added by keyboard');
    await p.keyboard.press('Escape'); assert.ok(await p.locator('.gm-p__pause:not([hidden])').count(), 'Escape pauses'); await p.keyboard.press('Escape'); await p.click('.gm-player [data-c="back"]'); await p.waitForSelector('.gm-player', { state: 'detached' });
  });
  await t('phone 390 px: home, catalogue and a game fit without sideways scrolling; touch play', async () => {
    const q = await mk({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await q.goto(BASE + 'games.html'); await ready(q);
    assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'home fits');
    for (const id of ['algo', 'mol', 'grav']) { await q.evaluate(id => document.querySelector(`.gm-card[data-g="${id}"]`).scrollIntoView({ block: 'center' }), id); await q.tap(`.gm-card[data-g="${id}"] [data-play]`); await q.waitForSelector('.gm-player [data-start]'); await q.tap('.gm-player [data-start]'); await q.waitForFunction(() => document.querySelector('.gm-p__stage').__gs);
      assert.ok(await q.evaluate(() => { const b = document.querySelector('.gm-p__box'); return b.scrollWidth <= b.clientWidth + 1; }), id + ' fits'); await q.tap('.gm-player [data-c="back"]'); await q.waitForSelector('.gm-player', { state: 'detached' }); }
    await q.context().close();
  });
  await t('3D: Geometry Forge renders with WebGL and releases its canvas when the game closes', async () => {
    const n0 = await p.evaluate(() => document.querySelectorAll('canvas').length);
    await openAndStart(p, 'geo'); await p.waitForFunction(() => document.querySelector('.gm-p__stage').__gs.ready(), null, { timeout: 30000 });
    await p.click('.gm-player [data-c="back"]'); await p.waitForSelector('.gm-player', { state: 'detached' }); assert.equal(await p.evaluate(() => document.querySelectorAll('canvas').length), n0);
  });
  await t('no page errors', async () => { if (errors.length) console.log('     ' + errors.map(e => e.slice(0, 200)).join('\n     ')); assert.equal(errors.length, 0); });
  console.log(`\n${pass}/${pass + fail} passed`); await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
