// v48: Learning Studio Back navigation returns to the exact place the student left.
//   python3 -m http.server 8765 &   then   NODE_PATH=$(npm root -g) node tests/e2e/ls-back-v48.e2e.js
// Scenario C: subject / topic / list pages → scroll down → open a lesson, experience, lab model, reading or deck →
//             Back (the Studio's Back button and the browser's) → same page, same scroll position, same filter.
// Scenario D: several open/return cycles in one tab — the right position every time; history does not grow.
// Scenario E: refresh keeps the position; the same Studio address opened again from a full link (no hashchange) is still
//             restored on Back; a deep link's Back goes to the parent and never loops; returning from another page of the
//             site with the browser's Back restores the position.
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const BASE = process.env.ERLY_BASE || 'http://localhost:8765/';

(async () => {
  const browser = await chromium.launch();
  const errors = [], otherErrors = []; let pass = 0, fail = 0;
  const t = async (name, fn) => { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n     ' + String(e.message).split('\n').slice(0, 4).join('\n     ')); } };
  const mk = async () => {
    const c = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    await c.addInitScript(() => { sessionStorage.setItem('acubins-role', 'student'); sessionStorage.setItem('ls-entered', '1'); localStorage.setItem('erly-cosmos', 'flat'); localStorage.setItem('erly-learn-consent', 'session'); });
    const p = await c.newPage(); p.setDefaultTimeout(30000);
    // errors are attributed to the page they happened on: this suite tests the Studio, and one scenario briefly visits another
    // page of the site (handwriting.html), whose own errors are reported separately rather than counted as Studio failures
    const on = msg => { (/learn\.html/.test(p.url()) ? errors : otherErrors).push(msg + ' @' + p.url().split('/').pop()); };
    p.on('pageerror', e => on(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|GL Driver|GPU stall|WebGL/.test(m.text())) on(m.text()); });
    return p;
  };
  const Y = p => p.evaluate(() => Math.round(scrollY));
  const ready = p => p.waitForFunction(() => window.LS && document.querySelector('#lsView') && document.querySelector('#lsView').innerText.length > 100, null, { timeout: 60000 });
  const goto = async (p, route) => { await p.goto(BASE + 'learn.html#/' + route); await ready(p); await p.waitForTimeout(1500); };
  const down = async (p, frac) => { await p.evaluate(f => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, Math.round((document.documentElement.scrollHeight - innerHeight) * f)); }, frac); await p.waitForTimeout(500); return Y(p); };
  // a plain mouse click on a link that is on screen (no automatic scrolling), matching a pattern
  const clickLink = async (p, re, k) => { const pt = await p.evaluate(([src, k]) => { const re = new RegExp(src); const ls = [...document.querySelectorAll('#lsView a[href^="#/"]')].filter(a => re.test(a.getAttribute('href'))).filter(a => { const r = a.getBoundingClientRect(); return r.top > 90 && r.bottom < innerHeight - 40 && r.width > 16 && r.height > 8; }); const a = ls[Math.min(k || 0, ls.length - 1)]; if (!a) return null; const r = a.getBoundingClientRect(); return { h: a.getAttribute('href'), x: r.left + Math.min(r.width / 2, 30), y: r.top + r.height / 2 }; }, [re.source, k]); assert.ok(pt, 'a link matching ' + re + ' is on screen'); const y = await Y(p); await p.mouse.click(pt.x, pt.y); await p.waitForFunction(h => location.hash === h, pt.h); await p.waitForTimeout(1200); return { h: pt.h, y }; };
  const back = async (p, how) => { if (how === 'ui') await p.click('[data-ls-back]'); else await p.goBack(); await p.waitForTimeout(1800); };

  const cases = [
    ['subject/maths', /^#\/(exp|lesson|chapter|topic)\//, 0.55],
    ['world/physics', /^#\/(chapter|exp)\//, 0.5],
    ['explore/topics', /^#\/(learn|topic|lesson)\//, 0.6],
    ['discover', /^#\/exp\//, 0.45],
    ['lab', /^#\/lab\/./, 0.6],
    ['read', /^#\/read\/./, 0.5],
    ['cards', /^#\/cards\/./, 0.5],
    ['lessons', /^#\/lesson\//, 0.4],
    ['progress', /^#\/(lesson|learn)\//, 0.6]
  ];
  for (const [route, re, frac] of cases) for (const how of ['ui', 'browser']) {
    await t(`Scenario C: #/${route} → open → ${how === 'ui' ? 'the Studio’s Back' : 'the browser’s Back'} → same position`, async () => {
      const p = await mk(); await goto(p, route); await down(p, frac);
      const { y } = await clickLink(p, re, 1); await back(p, how);
      assert.equal(await p.evaluate(() => location.hash), '#/' + route); assert.equal(await Y(p), y);
      await p.context().close();
    });
  }

  // the page's own filter controls (a group of toggle buttons, tabs or radios) and its search box survive the round trip
  const pickFilter = (p, sel) => p.evaluate(sel => { const v = document.querySelector('#lsView'); const b = [...v.querySelectorAll(sel || '[role="group"] [aria-pressed="false"], [role="tablist"] [aria-selected="false"], [role="radiogroup"] [aria-checked="false"]')].find(x => x.offsetParent); if (!b) return null; b.setAttribute('data-t48', '1'); return (b.textContent || '').trim(); }, sel);
  const chosen = (p, t) => p.evaluate(t => [...document.querySelectorAll('#lsView [aria-pressed="true"], #lsView [aria-selected="true"], #lsView [aria-checked="true"]')].some(b => (b.textContent || '').trim() === t), t);
  await t('Scenario C: Reading — a chosen filter and a search term survive opening a reading and coming back (browser Back)', async () => {
    const p = await mk(); await goto(p, 'read'); const f = await pickFilter(p, '.at-kinds [data-kind="sheet"][aria-pressed="false"]'); assert.ok(f, 'Reading has a filter'); await p.click('[data-t48="1"]'); await p.waitForTimeout(500);
    const q = await p.$('#lsView input[type="search"]'); let term = '';
    if (q) { term = await p.evaluate(() => { const a = document.querySelector('#lsView a[href^="#/read/"]'); const li = a.closest('li') || a; const w = (li.innerText || '').split(/[^A-Za-z]+/).filter(x => x.length >= 6 && !/^(Open|Sheet|Lesson|Reading|minutes?)$/i.test(x)); return w[0] || ''; }); await p.fill('#atReadQ', term); await p.waitForTimeout(700); assert.ok(await p.evaluate(() => document.querySelectorAll('#lsView a[href^="#/read/"]').length) > 0, 'search "' + term + '" leaves readings to open'); }
    await p.evaluate(() => { const a = document.querySelector('#lsView a[href^="#/read/"]'); document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, scrollY + a.getBoundingClientRect().top - innerHeight * 0.45); }); await p.waitForTimeout(400);
    const { y } = await clickLink(p, /^#\/read\/./, 0); await back(p, 'browser');
    assert.equal(await Y(p), y, 'position'); assert.ok(await chosen(p, f), 'filter "' + f + '" still chosen');
    if (q) assert.equal(await p.inputValue('#atReadQ'), term, 'search term kept');
    await p.context().close();
  });
  await t('Scenario C: a subject page — the selected tab survives opening an item and coming back (Studio Back)', async () => {
    const p = await mk(); await goto(p, 'subject/maths'); const f = await pickFilter(p); assert.ok(f, 'the subject page has tabs'); await p.click('[data-t48="1"]'); await p.waitForTimeout(700);
    await down(p, 0.4); const { y } = await clickLink(p, /^#\/(exp|lesson|chapter|topic|lab|learn|cards)\//, 0); await back(p, 'ui');
    assert.ok(await chosen(p, f), 'tab "' + f + '" still selected'); assert.equal(await Y(p), y, 'position');
    await p.context().close();
  });

  await t('Scenario D: open → back, four times on one page (different items, different positions), both kinds of Back', async () => {
    const p = await mk(); await goto(p, 'lab'); const h0 = await p.evaluate(() => history.length);
    for (const [i, f] of [0.2, 0.7, 0.45, 0.9].entries()) { await down(p, f); const { y } = await clickLink(p, /^#\/lab\/./, i); await back(p, i % 2 ? 'ui' : 'browser'); assert.equal(await Y(p), y, 'cycle ' + (i + 1)); }
    assert.ok(await p.evaluate(() => history.length) <= h0 + 1, 'history does not grow');
    await p.context().close();
  });

  await t('Scenario E: refresh keeps the position, and Back after a refresh still restores', async () => {
    const p = await mk(); await goto(p, 'lab'); const y0 = await down(p, 0.6);
    await p.reload(); await ready(p); await p.waitForTimeout(1500); assert.ok(Math.abs(await Y(p) - y0) <= 2, 'after refresh ' + await Y(p) + ' vs ' + y0);
    await down(p, 0.35); const { y } = await clickLink(p, /^#\/lab\/./, 0); await back(p, 'browser'); assert.equal(await Y(p), y);
    await p.context().close();
  });

  await t('Scenario E: the same Studio address opened again from a full link (no hashchange) is still restored by Back', async () => {
    const p = await mk(); await goto(p, 'lab'); await down(p, 0.6); const { y: y1 } = await clickLink(p, /^#\/lab\/./, 0); await back(p, 'ui'); assert.equal(await Y(p), y1);
    await p.goto(BASE + 'learn.html#/lab'); await p.waitForTimeout(1500); // same URL: a new history entry with no Studio stamp
    await down(p, 0.3); const { y } = await clickLink(p, /^#\/lab\/./, 1); await back(p, 'browser');
    assert.equal(await Y(p), y);
    await p.context().close();
  });

  await t('Scenario E: a deep link’s Back goes to its parent page and does not loop', async () => {
    const p = await mk(); await goto(p, 'lab/quadratic'); const h0 = await p.evaluate(() => history.length);
    await p.click('[data-ls-back]'); await p.waitForTimeout(1500);
    assert.equal(await p.evaluate(() => location.hash), '#/lab'); assert.equal(await p.evaluate(() => history.length), h0, 'replaced, not added');
    await p.goForward(); await p.waitForTimeout(800); assert.equal(await p.evaluate(() => location.hash), '#/lab', 'no Forward entry back into the loop');
    await p.context().close();
  });

  await t('Scenario E: leaving the Studio for another page and coming back with the browser’s Back restores the position', async () => {
    const p = await mk(); await goto(p, 'lab'); const y0 = await down(p, 0.65); await p.waitForTimeout(400);
    await p.evaluate(() => { location.href = 'handwriting.html'; }); await p.waitForURL(/handwriting\.html/); await p.waitForTimeout(1000);
    await p.goBack(); await ready(p); await p.waitForTimeout(2000);
    assert.equal(await p.evaluate(() => location.hash), '#/lab'); assert.ok(Math.abs(await Y(p) - y0) <= 2, 'back at ' + await Y(p) + ' vs ' + y0);
    await p.context().close();
  });

  await t('a new page is opened at the top (an old position is never applied to a fresh visit)', async () => {
    const p = await mk(); await goto(p, 'lab'); await down(p, 0.7); await clickLink(p, /^#\/lab\/./, 0);
    assert.equal(await Y(p), 0, 'the opened model starts at the top');
    await p.context().close();
  });

  await t('no page errors in the Studio', async () => { if (otherErrors.length) console.log('     (outside the Studio, not counted: ' + otherErrors.map(e => e.slice(0, 160)).join(' | ') + ')'); if (errors.length) console.log('     ' + errors.map(e => e.slice(0, 220)).join('\n     ')); assert.equal(errors.length, 0); });
  console.log(`\n${pass}/${pass + fail} passed`); await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
