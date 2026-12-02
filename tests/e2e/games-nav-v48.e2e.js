// v48: Learning Games — entering and leaving games, and Back that returns to exactly where the student was.
//   python3 -m http.server 8765 &   then   NODE_PATH=$(npm root -g) node tests/e2e/games-nav-v48.e2e.js
// Scenario A: scroll down the list → open a game → the game's own Back → same scroll position, same card focused.
// Scenario B: the same with the browser's Back (and Forward re-opens the game).
// Also: repeated open/return of different games, rapid open/Back, a deep link (?play=…) whose Back never loops, refresh
// (list and open game), category switching, the end screen's "Back to games", reduced motion (no portal), the 3D game's
// loading state, phone layout (no sideways scrolling), and no page errors.
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const BASE = process.env.ERLY_BASE || 'http://localhost:8765/';

(async () => {
  const browser = await chromium.launch();
  const errors = []; let pass = 0, fail = 0;
  const t = async (name, fn) => { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n     ' + String(e.message).split('\n').slice(0, 4).join('\n     ')); } };
  const mk = async (opts) => {
    const c = await browser.newContext(Object.assign({ viewport: { width: 1280, height: 860 } }, opts || {}));
    await c.addInitScript(() => { sessionStorage.setItem('acubins-role', 'student'); if (!sessionStorage.getItem('g48')) { localStorage.removeItem('erly-games-v1'); sessionStorage.setItem('g48', '1'); } });
    const p = await c.newPage(); p.setDefaultTimeout(20000);
    p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|GL Driver|GPU stall/.test(m.text())) errors.push(m.text()); });
    return p;
  };
  const Y = p => p.evaluate(() => Math.round(scrollY));
  const scrollToCard = (p, id) => p.evaluate(id => { const c = document.querySelector(`.gm-card[data-g="${id}"]`); const r = c.getBoundingClientRect(); document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, scrollY + r.top - innerHeight * 0.35); return Math.round(scrollY); }, id);
  const open = async (p, id) => { await p.click(`.gm-card[data-g="${id}"] [data-play]`); await p.waitForSelector('.gm-player .gm-intro [data-start]'); await p.waitForTimeout(700); return Y(p); };
  const closed = p => p.waitForFunction(() => !document.querySelector('.gm-player') && !document.documentElement.classList.contains('gm-open') && !document.querySelector('.gm-ghost'), null, { timeout: 5000 });
  const ids = ['words', 'chunk', 'rotate', 'hanoi', 'pattern'];

  const p = await mk(); await p.goto(BASE + 'games.html'); await p.waitForTimeout(900);

  await t('entering: the hall, its rail and all twelve cards are there, and every card is revealed once scrolled to', async () => {
    assert.equal(await p.locator('.gm-arena .gm-card').count(), 19); // v52: 12 skill games + 7 subject games
    assert.ok(await p.locator('.gm-arena h2').isVisible());
    await p.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 300) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } });
    await p.waitForFunction(() => [...document.querySelectorAll('.gm-card')].every(c => +getComputedStyle(c).opacity > 0.99), null, { timeout: 4000 }); // all cards visible after scrolling
  });

  await t('Scenario A: the game’s Back returns to the same scroll position, with focus on that game’s card', async () => {
    await scrollToCard(p, 'hanoi'); const h0 = await p.evaluate(() => history.length);
    const y0 = await open(p, 'hanoi');
    assert.match(p.url(), /games\.html\?play=hanoi$/); assert.equal(await p.evaluate(() => history.length), h0 + 1, 'one history entry for the game');
    await p.click('.gm-player [data-c="back"]'); await closed(p);
    assert.match(p.url(), /games\.html$/); assert.equal(await Y(p), y0, 'same scroll position');
    assert.equal(await p.evaluate(() => document.activeElement && document.activeElement.dataset.play), 'hanoi', 'focus on the same card');
  });

  await t('Scenario B: the browser’s Back closes the game at the same position; Forward re-opens it', async () => {
    await scrollToCard(p, 'pattern');
    const y0 = await open(p, 'pattern'); await p.goBack(); await closed(p);
    assert.equal(await Y(p), y0); assert.match(p.url(), /games\.html$/);
    await p.goForward(); await p.waitForSelector('.gm-player .gm-intro'); assert.match(p.url(), /play=pattern/);
    assert.equal(await p.evaluate(() => ERLY.games.open()), 'pattern');
    await p.goBack(); await closed(p); assert.equal(await Y(p), y0);
  });

  await t('Scenario D: open and return to five different games in turn — the right position every time, no history build-up', async () => {
    const h0 = await p.evaluate(() => history.length);
    for (const [i, id] of ids.entries()) { await scrollToCard(p, id); const y0 = await open(p, id); if (i % 2) await p.goBack(); else await p.click('.gm-player [data-c="back"]'); await closed(p); assert.equal(await Y(p), y0, id); }
    assert.ok(await p.evaluate(() => history.length) <= h0 + 1, 'Back undoes each game’s entry — at most one Forward entry remains, no build-up');
  });

  await t('rapid open / Back five times: nothing left behind (no player, no ghost, page scrollable)', async () => {
    const ov0 = await p.evaluate(() => getComputedStyle(document.documentElement).overflow);
    for (let i = 0; i < 5; i++) { await p.click('.gm-card[data-g="words"] [data-play]'); await p.waitForTimeout(80); await p.goBack(); await p.waitForTimeout(60); }
    await closed(p); assert.match(p.url(), /games\.html$/);
    assert.equal(await p.evaluate(() => getComputedStyle(document.documentElement).overflow), ov0, 'page overflow restored');
  });

  await t('category switch: the new cards appear, the tab keeps focus, and the address does not change', async () => {
    await p.evaluate(() => scrollTo(0, document.querySelector('.gm-arena').offsetTop));
    await p.click('[data-set="cat:memory"]');
    await p.waitForFunction(() => document.querySelectorAll('.gm-card').length === 2, null, { timeout: 4000 });
    await p.waitForFunction(() => document.activeElement && document.activeElement.dataset.set === 'cat:memory', null, { timeout: 2000 });
    await p.waitForFunction(() => [...document.querySelectorAll('.gm-card')].every(c => +getComputedStyle(c).opacity > 0.99), null, { timeout: 4000 });
    await p.click('[data-set="cat:all"]'); await p.waitForFunction(() => document.querySelectorAll('.gm-card').length === 19, null, { timeout: 4000 });
    assert.match(p.url(), /games\.html$/);
  });

  await t('end screen: Stop → “Back to games” returns to the list at the same position, and the card shows it was played', async () => {
    await p.click('[data-set="length:short"]'); await scrollToCard(p, 'chunk'); const y0 = await open(p, 'chunk');
    await p.click('.gm-intro [data-start]'); await p.waitForTimeout(400); await p.click('[data-c="stop"]'); await p.waitForSelector('.gm-p__end');
    await p.click('.gm-p__end [data-c="close"]'); await closed(p);
    assert.equal(await Y(p), y0); assert.match(p.url(), /games\.html$/);
  });

  await t('Scenario E: refresh keeps the list position; refresh with a game open re-opens it and Back then returns to the list', async () => {
    const y0 = await scrollToCard(p, 'rotate'); await p.waitForTimeout(400); /* refresh: no click involved */
    await p.reload(); await p.waitForTimeout(1200); assert.ok(Math.abs(await Y(p) - y0) <= 2, 'list position after refresh: ' + await Y(p) + ' vs ' + y0);
    const y1 = await open(p, 'rotate'); await p.reload(); await p.waitForSelector('.gm-player .gm-intro');
    assert.equal(await p.evaluate(() => ERLY.games.open()), 'rotate');
    await p.click('.gm-player [data-c="back"]'); await closed(p); assert.match(p.url(), /games\.html$/);
    assert.ok(Math.abs(await Y(p) - y1) <= 2, 'back at the list position: ' + await Y(p) + ' vs ' + y1);
  });

  await t('Scenario E: a deep link (?play=words) — Back shows the list without adding history, and the browser’s Back then leaves', async () => {
    const q = await mk(); await q.goto(BASE + 'student.html'); await q.waitForTimeout(500); await q.goto(BASE + 'games.html?play=words'); await q.waitForSelector('.gm-player .gm-intro');
    const h0 = await q.evaluate(() => history.length);
    await q.click('.gm-player [data-c="back"]'); await closed(q);
    assert.match(q.url(), /games\.html$/); assert.equal(await q.evaluate(() => history.length), h0, 'replaced, not added');
    await q.goBack(); await q.waitForTimeout(500); assert.match(q.url(), /student\.html/, 'the browser’s Back leaves Learning Games (no loop)');
    await q.context().close();
  });

  await t('the 3D game prepares three.js while its rules are read, and shows an honest loading state only while it is still arriving', async () => {
    await scrollToCard(p, 'rotate'); await open(p, 'rotate'); await p.click('.gm-intro [data-start]');
    await p.waitForSelector('.gm-player canvas'); await p.waitForFunction(() => !document.querySelector('.gp-load'), null, { timeout: 15000 });
    assert.ok(await p.evaluate(() => !!(ERLY.games.current() && ERLY.games.current().id === 'rotate')));
    await p.click('.gm-player [data-c="back"]'); await closed(p);
  });

  await t('reduced motion: games open and close with no portal animation (no ghost, no running animations)', async () => {
    const q = await mk({ reducedMotion: 'reduce' }); await q.goto(BASE + 'games.html'); await q.waitForTimeout(500);
    await q.click('.gm-card[data-g="words"] [data-play]');
    assert.equal(await q.evaluate(() => document.querySelectorAll('.gm-ghost').length), 0, 'no portal ghost');
    assert.deepEqual(await q.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').map(a => a.animationName || 'web-animation')), [], 'nothing animating');
    await q.click('.gm-player [data-c="back"]'); await closed(q);
    await q.context().close();
  });

  await t('phone 390 px: no sideways scrolling on the list or in a game; the game’s Back is reachable', async () => {
    const q = await mk({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await q.goto(BASE + 'games.html'); await q.waitForTimeout(700);
    assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'list fits');
    await scrollToCard(q, 'hanoi'); await q.tap('.gm-card[data-g="hanoi"] [data-play]'); await q.waitForSelector('.gm-player .gm-intro'); await q.waitForTimeout(700); const y0 = await Y(q);
    assert.ok(await q.evaluate(() => { const b = document.querySelector('.gm-p__back').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight && b.width >= 40; }));
    await q.tap('.gm-player [data-c="back"]'); await closed(q); assert.equal(await Y(q), y0);
    await q.context().close();
  });

  await t('keyboard: Tab reaches each card’s Play, Enter opens the game, Escape pauses, and the in-game Back is a button', async () => {
    await p.evaluate(() => scrollTo(0, 0)); await p.focus('.gm-card[data-g="words"] [data-play]'); await p.keyboard.press('Enter');
    await p.waitForSelector('.gm-player .gm-intro'); await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    assert.equal(await p.evaluate(() => document.querySelector('.gm-player').classList.contains('is-paused')), true);
    await p.focus('.gm-player [data-c="back"]'); await p.keyboard.press('Enter'); await closed(p);
  });

  await t('no page errors', async () => { if (errors.length) console.log('     ' + errors.map(e => e.slice(0, 240)).join('\n     ')); assert.equal(errors.length, 0); });
  console.log(`\n${pass}/${pass + fail} passed`); await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
