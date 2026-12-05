// v55: ERLY Arcade — "Play with ideas." The redesigned games.html: the hero universe (WebGL and its flat fallback), the
// featured experience, the ten skill areas, the science subjects, the journey, discovery, and the navigation rules
// (Back / Forward, direct links, exact scroll and focus on return) for every new way of opening a game.
//   python3 -m http.server 8765 &   then   NODE_PATH=$(npm root -g) node tests/e2e/games-arcade-v55.e2e.js
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const BASE = process.env.ERLY_BASE || 'http://localhost:8765/';

const SEED = now => ({ settings: {}, sessions: [{ g: 'words', at: now - 864e5 * 2, n: 5, ok: 4, mins: 3, level: 'standard' }, { g: 'geo', at: now - 864e5, n: 3, ok: 2, mins: 6, level: 'standard' }, { g: 'sequence', at: now - 36e5, n: 5, ok: 5, mins: 3, level: 'standard' }, { g: 'func', at: now - 6e5, n: 4, ok: 3, mins: 7, level: 'standard' }], solved: { 'func:f1': 1, 'func:f2': 1, 'geo:a1': 1 }, best: { 'func|standard': { ok: 3, pb: 1 } }, daily: {} });

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = []; let pass = 0, fail = 0;
  const t = async (name, fn) => { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n     ' + String(e.message).split('\n').slice(0, 4).join('\n     ')); } };
  const mk = async (o, opt) => { opt = opt || {}; const c = await browser.newContext(Object.assign({ viewport: { width: 1366, height: 900 } }, o || {}));
    await c.addInitScript(([th, seed]) => { sessionStorage.setItem('acubins-role', 'student'); if (!localStorage.getItem('erly-theme')) localStorage.setItem('erly-theme', th); if (seed && !localStorage.getItem('erly-games-v1')) localStorage.setItem('erly-games-v1', JSON.stringify(seed)); }, [opt.theme || 'dark', opt.seed ? SEED(Date.now()) : null]);
    const p = await c.newPage(); p.setDefaultTimeout(30000); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|GL Driver|GPU stall|WebGL/.test(m.text())) errors.push(m.text()); }); return p; };
  const ready = p => p.waitForFunction(() => window.ERLY && ERLY.games && document.querySelector('.gm-card') && document.querySelector('.ax-uni__keys a'));
  const Y = p => p.evaluate(() => Math.round(scrollY));
  const closed = p => p.waitForSelector('.gm-player', { state: 'detached' });

  await t('a first visit: no "Continue playing" in the hero, honest zero counts, the journey says nothing has happened yet', async () => {
    const p = await mk(); await p.goto(BASE + 'games.html'); await ready(p);
    assert.equal(await p.locator('#axCont [data-play]').count(), 0, 'no continue button without a previous game');
    assert.match(await p.textContent('.ax-skills .ax-sh__s'), /10 areas · 12 games · 0 explored/);
    assert.match(await p.textContent('.ax-sci .ax-sh__s'), /5 subjects · 7 games/);
    const st = await p.$$eval('.ax-stat dd', d => d.map(x => x.textContent.replace(/\s+/g, '')));
    assert.deepEqual(st.slice(0, 3), ['0/19', '0/10', '0/5']); assert.match(st[3], /^0\/\d+$/); assert.equal(st[4], '0');
    assert.match(await p.textContent('#gxJourneyT'), /starts with any game/);
    assert.equal(await p.locator('.gm-recent li').count(), 0);
    // empty states say what to do
    await p.click('[data-set="view:continue"]'); assert.match(await p.textContent('.gs-none'), /not played anything yet/);
    await p.click('[data-clearf]'); assert.equal(await p.locator('.gm-card').count(), 19);
    await p.context().close();
  });

  await t('returning player: every number on the page is computed from the saved sessions (areas, games, subjects, missions, bests)', async () => {
    const p = await mk({}, { seed: true }); await p.goto(BASE + 'games.html'); await ready(p);
    const truth = await p.evaluate(() => { const d = ERLY.games._data(), L = ERLY.games.list(), P = new Set(d.sessions.map(x => x.g)), cat = id => L.find(g => g.id === id).cat, SUB = ['maths', 'physics', 'chemistry', 'biology', 'cs'];
      return { games: P.size, areas: new Set([...P].map(cat).filter(c => !SUB.includes(c))).size, subs: new Set([...P].map(cat).filter(c => SUB.includes(c))).size, solved: Object.keys(d.solved).length }; });
    const st = await p.$$eval('.ax-stat dd', d => d.map(x => x.textContent.replace(/\s+/g, '')));
    assert.equal(st[0], truth.games + '/19'); assert.equal(st[1], truth.areas + '/10'); assert.equal(st[2], truth.subs + '/5'); assert.ok(st[3].startsWith(truth.solved + '/')); assert.equal(st[4], '1');
    assert.match(await p.textContent('.ax-skills .ax-sh__s'), new RegExp(`${truth.areas} explored`));
    assert.match(await p.textContent('.ax-area--vocab .ax-area__n'), /1 \/ 1 played/); assert.match(await p.textContent('.ax-area--memory .ax-area__n'), /1 \/ 2 played/); assert.match(await p.textContent('.ax-area--reading .ax-area__n'), /New to you/);
    assert.match(await p.textContent('.ax-exp[data-launch="sci-func"] .ax-prog'), /2 \/ 12 missions/);
    assert.equal(await p.locator('.gm-recent li').count(), 4);
    // the hero offers the last game played
    assert.match(await p.textContent('#axCont'), /Continue playing\s*Function Runner/);
    await p.click('#axCont [data-play]'); await p.waitForSelector('.gm-player [data-start]'); assert.match(p.url(), /\?play=func$/);
    await p.click('.gm-player [data-c="back"]'); await closed(p); assert.doesNotMatch(p.url(), /\?play=/);
    assert.equal(await p.evaluate(() => document.activeElement && document.activeElement.closest('#axCont') !== null), true, 'focus returns to the hero button');
    await p.context().close();
  });

  await t('the universe (WebGL): it renders, a key link opens its game with a real history entry, Back returns focus to that link', async () => {
    const p = await mk(); await p.goto(BASE + 'games.html'); await ready(p);
    await p.waitForFunction(() => document.getElementById('axUni').classList.contains('is-gl'), null, { timeout: 20000 });
    assert.equal(await p.locator('.ax-uni__keys a').count(), 7);
    assert.deepEqual(await p.$$eval('.ax-uni__keys a', a => a.map(x => x.dataset.uniKey)), ['func', 'geo', 'mol', 'grav', 'algo', 'eco', 'hanoi']);
    const h0 = await p.evaluate(() => history.length);
    await p.click('[data-uni-key="mol"]'); await p.waitForSelector('.gm-player [data-start]'); assert.match(p.url(), /\?play=mol$/); assert.equal(await p.evaluate(() => history.length), h0 + 1);
    // the scene stops drawing while a game is open
    await p.waitForTimeout(400); assert.equal(await p.evaluate(() => document.getElementById('axUni')._uniStats().running), false, 'render loop paused under the game');
    await p.goBack(); await closed(p); assert.equal(await p.evaluate(() => document.activeElement && document.activeElement.dataset.uniKey), 'mol');
    await p.goForward(); await p.waitForSelector('.gm-player'); await p.click('.gm-player [data-c="back"]'); await closed(p);
    // clicking an object in the canvas opens its game: find the projected centre of the planet and click it
    const hit = await p.evaluate(() => { const r = document.querySelector('.ax-uni__gl').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    let opened = false;
    for (let gx = 0.1; gx < 0.95 && !opened; gx += 0.05) for (let gy = 0.1; gy < 0.95 && !opened; gy += 0.05) { await p.mouse.move(hit.x + hit.w * gx, hit.y + hit.h * gy); if (await p.evaluate(() => !document.querySelector('.ax-uni__tip').hidden && /Gravity Lab/.test(document.querySelector('.ax-uni__tip').textContent))) { await p.mouse.down(); await p.mouse.up(); opened = true; } }
    assert.ok(opened, 'the planet was found under the pointer and named'); await p.waitForSelector('.gm-player [data-start]'); assert.match(p.url(), /\?play=grav$/);
    await p.click('.gm-player [data-c="back"]'); await closed(p);
    // scrolled out of view, the loop stops
    await p.evaluate(() => scrollTo(0, 3000)); await p.waitForTimeout(500); assert.equal(await p.evaluate(() => document.getElementById('axUni')._uniStats().running), false, 'render loop stops off-screen');
    await p.context().close();
  });

  await t('the universe without WebGL (flat fallback): the same seven objects, a click opens the game, keys still work', async () => {
    const p = await mk(); await p.goto(BASE + 'games.html?nogl'); await ready(p);
    assert.ok(await p.evaluate(() => document.getElementById('axUni').classList.contains('is-flat'))); assert.equal(await p.locator('.ax-uni__gl').count(), 0);
    assert.equal(await p.locator('.ax-fb [data-uni]').count(), 7);
    await p.click('.ax-fb [data-uni="eco"]'); await p.waitForSelector('.gm-player [data-start]'); assert.match(p.url(), /\?play=eco/);
    await p.click('.gm-player [data-c="back"]'); await closed(p);
    await p.context().close();
    // the "Low-performance" graphics setting also keeps the flat universe
    const q = await mk(); await q.addInitScript(() => localStorage.setItem('erly-games-v1', JSON.stringify({ settings: { quality: 'low' }, sessions: [], solved: {}, best: {}, daily: {} }))); await q.goto(BASE + 'games.html'); await ready(q); await q.waitForTimeout(1500);
    assert.ok(await q.evaluate(() => document.getElementById('axUni').classList.contains('is-flat')), 'low-performance graphics → no WebGL');
    await q.context().close();
  });

  await t('skill area and science tile: play from deep in the page, Back returns to the exact scroll position with focus on that Play', async () => {
    const p = await mk(); await p.goto(BASE + 'games.html'); await ready(p);
    for (const [sel, id] of [['.ax-area--spatial [data-play="rotate"]', 'rotate'], ['.ax-exp[data-launch="sci-algo"] [data-play]', 'algo'], ['.ax-area--memory [data-play="chunk"]', 'chunk']]) {
      await p.locator(sel).scrollIntoViewIfNeeded(); await p.evaluate(() => scrollBy(0, -120)); await p.waitForTimeout(250); const y0 = await Y(p);
      await p.click(sel); await p.waitForSelector('.gm-player [data-start]'); assert.match(p.url(), new RegExp(`play=${id}`));
      await p.click('.gm-player [data-c="back"]'); await closed(p); await p.waitForTimeout(150);
      assert.ok(Math.abs(await Y(p) - y0) <= 2, `${id}: scroll ${y0} → ${await Y(p)}`);
      assert.equal(await p.evaluate(s => document.activeElement === document.querySelector(s), sel), true, `${id}: focus on the same Play button`);
    }
    await p.context().close();
  });

  await t('featured experience: today’s challenge game with real facts; Play now opens it on today’s mission; a direct link survives refresh', async () => {
    const p = await mk(); await p.goto(BASE + 'games.html'); await ready(p);
    const f = await p.evaluate(() => { const b = document.querySelector('.ax-feature [data-daily]'); return { daily: b.dataset.daily, title: document.getElementById('axFeatT').textContent, facts: document.querySelectorAll('.ax-facts > div').length }; });
    const [gid, mid] = f.daily.split(':'); assert.equal(f.title, await p.evaluate(id => { const g = ERLY.games.list().find(x => x.id === id); return g.title[0]; }, gid)); assert.ok(f.facts >= 4);
    await p.click('.ax-feature [data-daily]'); await p.waitForSelector('.gm-player [data-start]'); await p.click('.gm-player [data-start]');
    await p.waitForFunction(() => ERLY.games.current() && ERLY.games.current().round); assert.equal(await p.evaluate(() => ERLY.games.current().round.id), mid);
    await p.reload(); await p.waitForSelector('.gm-player'); assert.match(p.url(), new RegExp(`play=${gid}`));
    await p.click('.gm-player [data-c="back"]'); await closed(p);
    await p.context().close();
  });

  await t('discovery from one source: search finds subject and skill games, the subject tab and the section counts agree with the catalogue', async () => {
    const p = await mk(); await p.goto(BASE + 'games.html'); await ready(p);
    await p.fill('[data-search]', 'molecule'); await p.waitForTimeout(120); assert.deepEqual(await p.$$eval('.gm-card', c => c.map(x => x.dataset.g)), ['mol']);
    await p.fill('[data-search]', 'zzzz'); await p.waitForTimeout(120); assert.match(await p.textContent('.gs-none'), /Nothing matches/);
    await p.fill('[data-search]', ''); await p.waitForTimeout(120);
    const per = await p.evaluate(() => { const L = ERLY.games.list(); return ['maths', 'physics', 'chemistry', 'biology', 'cs'].map(s => [s, L.filter(g => g.cat === s).length, document.querySelectorAll(`.ax-subj--${s} .ax-exp`).length]); });
    per.forEach(([s, n, shown]) => assert.equal(shown, n, `${s}: ${shown} tiles for ${n} games`));
    await p.click('[data-set="cat:maths"]'); await p.waitForFunction(() => document.querySelectorAll('.gm-card').length === 3);
    await p.click('[data-set="cat:all"]'); await p.waitForFunction(() => document.querySelectorAll('.gm-card').length === 19);
    await p.context().close();
  });

  await t('reduced motion: every section is visible without scrolling animations, the universe draws a still frame and stops', async () => {
    const p = await mk({ reducedMotion: 'reduce' }); await p.goto(BASE + 'games.html'); await ready(p);
    assert.equal(await p.evaluate(() => [...document.querySelectorAll('.ax-reveal')].every(e => getComputedStyle(e).opacity === '1')), true);
    await p.waitForFunction(() => document.getElementById('axUni').classList.contains('is-gl'), null, { timeout: 20000 }); await p.waitForTimeout(800);
    assert.equal(await p.evaluate(() => document.getElementById('axUni')._uniStats().running), false, 'no loop without input');
    assert.equal(await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('.ax-hero, .ax-area')).length), 0);
    await p.context().close();
  });

  await t('light and dark: the arcade tokens change with the theme and the universe follows without errors', async () => {
    const p = await mk({}, { theme: 'light' }); await p.goto(BASE + 'games.html'); await ready(p);
    const light = await p.evaluate(() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.querySelector('.ax-title')).color]);
    await p.click('#themeToggle'); await p.waitForTimeout(1500);
    const dark = await p.evaluate(() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.querySelector('.ax-title')).color]);
    assert.deepEqual(light, ['rgb(243, 238, 228)', 'rgb(28, 26, 23)']); assert.deepEqual(dark, ['rgb(21, 20, 19)', 'rgb(239, 233, 221)']);
    await p.click('#langToggle'); await p.waitForTimeout(200); assert.equal(await p.getAttribute('html', 'dir'), 'rtl'); assert.match(await p.textContent('.ax-title'), /العب/);
    await p.click('#langToggle'); await p.context().close();
  });

  for (const [w, h, name] of [[390, 844, 'phone'], [820, 1180, 'tablet portrait'], [1180, 820, 'tablet landscape']]) {
    await t(`${name} ${w}×${h}: no sideways scrolling; areas, science and library laid out for the width; a game opens and closes`, async () => {
      const p = await mk({ viewport: { width: w, height: h }, hasTouch: w < 1000, isMobile: w < 500 }); await p.goto(BASE + 'games.html'); await ready(p);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no horizontal overflow');
      const cols = await p.evaluate(() => getComputedStyle(document.querySelector('.ax-areas')).gridTemplateColumns.split(' ').length);
      if (w < 700) assert.equal(cols, 1); else assert.equal(cols, 12);
      await p.locator('.ax-area--problem [data-play]').scrollIntoViewIfNeeded(); await p.locator('.ax-area--problem [data-play]').tap ? await p.locator('.ax-area--problem [data-play]').click() : null;
      await p.waitForSelector('.gm-player [data-start]'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await p.click('.gm-player [data-c="back"]'); await closed(p);
      await p.context().close();
    });
  }

  await t('keyboard: the section links, the universe keys and an area’s Play are reachable; Enter on a key opens its game', async () => {
    const p = await mk(); await p.goto(BASE + 'games.html'); await ready(p);
    await p.focus('[data-uni-key="func"]'); await p.keyboard.press('Enter'); await p.waitForSelector('.gm-player [data-start]');
    await p.click('.gm-player [data-c="back"]'); await closed(p);
    const names = await p.$$eval('.ax-jump a', a => a.map(x => x.getAttribute('href'))); assert.deepEqual(names, ['#axFeature', '#axSkills', '#axSci', '#gsCatalog', '#axJourney']);
    for (const h of names) assert.equal(await p.locator(h).count(), 1, h + ' exists');
    const labels = await p.$$eval('.ax-play', b => b.every(x => /^Play /.test(x.getAttribute('aria-label')))); assert.ok(labels, 'every Play button names its game');
    await p.context().close();
  });

  await t('no page errors', async () => { assert.deepEqual(errors, []); });
  await browser.close();
  console.log(`\n${pass}/${pass + fail} passed`); if (fail) process.exitCode = 1;
})();
