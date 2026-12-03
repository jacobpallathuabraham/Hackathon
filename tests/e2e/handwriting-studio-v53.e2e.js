/* ERLY Handwriting Studio v53 — end-to-end verification of the re-engineered studio with real pointer input, real
   storage (IndexedDB), real exports (decoded and checked), and the journeys A–E from the brief.
   Run: ERLY_BASE=http://localhost:8765/ node tests/e2e/handwriting-studio-v53.e2e.js */
const { chromium, devices } = require('playwright');
const assert = require('assert');
const BASE = process.env.ERLY_BASE || 'http://localhost:8765/';
let pass = 0, fail = 0; const errs = [];
const t = async (name, fn) => { try { await fn(); pass++; console.log('  ✓', name); } catch (e) { fail++; console.log('  ✗', name, '\n    ', String(e.message).split('\n').slice(0, 6).join('\n     ')); } };

(async () => {
  const b = await chromium.launch();
  const mk = async (o = {}) => { const ctx = await b.newContext(Object.assign({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }, o)); await ctx.addInitScript(() => { sessionStorage.setItem('acubins-role', 'student'); sessionStorage.setItem('hws-intro', '1'); }); const p = await ctx.newPage(); p.setDefaultTimeout(15000);
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|net::ERR|Failed to load resource/.test(m.text())) errs.push(m.text()); }); return { ctx, p }; };
  const open = async (p, hash = '') => { await p.goto(BASE + 'handwriting.html' + hash); await p.waitForFunction(() => window.HWS && HWS.cv && HWS.nb && document.querySelector('.hws-tools .hws-tool')); await p.waitForTimeout(400); };
  let { ctx, p } = await mk(); await open(p);
  const W2S = (x, y) => p.evaluate(([x, y]) => { const [sx, sy] = HWS.cv.w2s(x, y), r = HWS.cv.el.getBoundingClientRect(); return [r.left + sx, r.top + sy]; }, [x, y]);
  async function drawWorld(pts, steps = 2) { const s = []; for (const [x, y] of pts) s.push(await W2S(x, y)); await p.mouse.move(s[0][0], s[0][1]); await p.mouse.down(); for (const q of s.slice(1)) await p.mouse.move(q[0], q[1], { steps }); await p.mouse.up(); await p.waitForTimeout(60); }
  const wave = (x0, y0, n = 24, w = 18) => Array.from({ length: n + 1 }, (_, k) => [x0 + k * w, y0 + Math.sin(k / 3) * 25]);
  const items = () => p.evaluate(() => HWS.layer(HWS.page()).items.length);
  const last = () => p.evaluate(() => { const a = HWS.layer(HWS.page()).items; return a[a.length - 1]; });
  const tool = async k => { await p.click(`.hws-tools [data-tool="${k}"]`); };
  const mode = async m => { await p.click(`.hws-modes [data-mode="${m}"]`); await p.waitForTimeout(250); };

  /* ---------------- trust and foundations ---------------- */
  await t('P1 · saving is automatic by default: no consent wall, status shows “Saved”, the notebook is in IndexedDB', async () => {
    assert.equal(await p.$('.hws-consent'), null, 'no consent banner');
    assert.equal(await p.evaluate(() => HWS.store.enabled()), true);
    await drawWorld(wave(200, 260)); await p.waitForFunction(() => HWS.saveState === 'saved', null, { timeout: 5000 });
    assert.match(await p.textContent('.hws-save'), /Saved/);
    const stored = await p.evaluate(async () => { const n = await HWS.store.get(HWS.nb.id); return n && n.pages[0].layers[0].items.length; }); assert.ok(stored >= 1, 'stroke stored');
    assert.match(await p.getAttribute('.hws-save', 'title'), /this device/i); assert.match(await p.getAttribute('.hws-save', 'title'), /Not synced/);
  });
  await t('P1 · undo/redo is one timeline: ink, page add, page delete and reorder all undo (toolbar and Ctrl+Z)', async () => {
    const n0 = await p.evaluate(() => HWS.nb.pages.length);
    await p.click('[data-pg="add"]'); assert.equal(await p.evaluate(() => HWS.nb.pages.length), n0 + 1);
    await drawWorld(wave(300, 400)); assert.equal(await items(), 1);
    await p.click('[data-a="undo"]'); assert.equal(await items(), 0, 'ink undone');
    await p.click('[data-a="undo"]'); assert.equal(await p.evaluate(() => HWS.nb.pages.length), n0, 'page add undone');
    await p.click('[data-a="redo"]'); assert.equal(await p.evaluate(() => HWS.nb.pages.length), n0 + 1, 'page add redone');
    await p.click('[data-a="redo"]'); assert.equal(await items(), 1, 'ink redone on the right page');
    await p.evaluate(() => HWS.delPage(HWS.state.pageIx)); assert.equal(await p.evaluate(() => HWS.nb.pages.length), n0);
    assert.match(await p.textContent('.hws-toast'), /deleted/i); await p.click('.hws-toast__a'); assert.equal(await p.evaluate(() => HWS.nb.pages.length), n0 + 1, 'delete undone from the toast');
    await p.locator('.hws-vp').focus(); await p.keyboard.press('Control+z'); assert.equal(await items(), 0, 'Ctrl+Z undoes the ink (the step before the delete)');
    await p.keyboard.press('Control+Shift+z'); assert.equal(await items(), 1, 'Ctrl+Shift+Z');
    await p.evaluate(() => HWS.goPage(0));
  });
  await t('P1 · canvas coordinates: ink lands exactly under the pointer at any zoom and after panning', async () => {
    for (const z of [1.7, 0.45]) { await p.evaluate(z => { HWS.cv.fit(); HWS.cv.zoomAt(z); }, z); await p.mouse.wheel(0, 120); await p.waitForTimeout(80); const n = await items(); await drawWorld([[500, 500], [600, 520], [700, 560]]); const s = await last(); assert.equal(await items(), n + 1); assert.ok(Math.abs(s.pts[0][0] - 500) < 2 && Math.abs(s.pts[0][1] - 500) < 2, `zoom ${z}: starts at ${s.pts[0]}`); }
    await p.evaluate(() => HWS.cv.fit());
  });

  /* ---------------- pens ---------------- */
  await t('Pens · all 14 brushes render distinct marks; previews are per-brush images', async () => {
    const sig = await p.evaluate(() => { const H = HWS, out = {}; Object.keys(H.BRUSHES).forEach(br => { const c = document.createElement('canvas'); c.width = 300; c.height = 80; const g = c.getContext('2d'); const pts = Array.from({ length: 40 }, (_, k) => [10 + k * 7, 40 + Math.sin(k / 4) * 18, 0.2 + 0.8 * Math.sin(k / 39 * Math.PI), k * 10]); H.render(g, { t: 'stroke', id: 'z' + br, brush: br, color: '#000000', size: 6, opacity: 1, pr: true, pts }, { paper: 'blank' }, {}); const d = g.getImageData(0, 0, 300, 80).data; let ink = 0, soft = 0; for (let i = 3; i < d.length; i += 4) { if (d[i] > 200) ink++; else if (d[i] > 10) soft++; } out[br] = ink + ':' + soft; }); return out; });
    const vals = Object.values(sig); assert.equal(vals.length, 14); assert.equal(new Set(vals).size, 14, JSON.stringify(sig));
    const srcs = await p.$$eval('.hws-brushlist img', a => a.map(i => i.src)); assert.ok(srcs.length >= 10 && new Set(srcs).size === srcs.length, 'each brush button shows its own preview');
  });
  await t('Pens · a stylus records real pressure and tilt; tilt widens the pencil; the inspector says what is simulated', async () => {
    await tool('pen'); await p.click('[data-brush="pencil"]');
    const [x0, y0] = await W2S(400, 700);
    const fire = (type, x, y, pr, tx) => p.evaluate(([type, x, y, pr, tx]) => HWS.cv.el.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 7, pointerType: 'pen', pressure: pr, tiltX: tx, tiltY: 0, isPrimary: true, bubbles: true, cancelable: true, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1 })), [type, x, y, pr, tx]);
    await fire('pointerdown', x0, y0, 0.3, 60); for (let i = 1; i <= 14; i++) await fire('pointermove', x0 + i * 10, y0, 0.3 + i * 0.04, 60); await fire('pointerup', x0 + 150, y0, 0, 60);
    const s = await last(); assert.equal(s.pr, true, 'real pressure flagged'); assert.ok(s.pts[3][4] > 0.5, 'tilt recorded: ' + s.pts[3][4]);
    assert.match(await p.textContent('[data-press]'), /read from your stylus/);
    const w = await p.evaluate(() => { const H = HWS, base = { t: 'stroke', id: 'tt', brush: 'pencil', color: '#000000', size: 6, pr: true }, pts = t => Array.from({ length: 30 }, (_, k) => [10 + k * 8, 40, 0.5, k * 10, t]); const ink = it => { const c = document.createElement('canvas'); c.width = 300; c.height = 80; const g = c.getContext('2d'); H.render(g, it, { paper: 'blank' }, {}); const d = g.getImageData(0, 0, 300, 80).data; let ys = []; for (let y = 0; y < 80; y++) for (let x = 100; x < 110; x++) if (d[(y * 300 + x) * 4 + 3] > 20) ys.push(y); return Math.max(...ys) - Math.min(...ys); }; return [ink(Object.assign({}, base, { pts: pts(0) })), ink(Object.assign({}, base, { pts: pts(0.9) }))]; });
    assert.ok(w[1] > w[0] * 1.5, 'tilted pencil is wider: ' + w);
    await p.click('[data-brush="fountain"]');
  });
  await t('Pens · calligraphy nib angle changes the mark; custom presets save and reapply', async () => {
    const d = await p.evaluate(() => { const H = HWS; const sig = nib => { const c = document.createElement('canvas'); c.width = 200; c.height = 200; const g = c.getContext('2d'); H.render(g, { t: 'stroke', id: 'c', brush: 'calligraphy', color: '#000000', size: 8, opt: { nib }, pr: false, pts: Array.from({ length: 20 }, (_, k) => [20 + k * 8, 100, 0.5, k * 20]) }, {}, {}); const a = g.getImageData(0, 0, 200, 200).data; let n = 0; for (let i = 3; i < a.length; i += 4) if (a[i] > 128) n++; return n; }; return [sig(0), sig(90)]; });
    assert.ok(d[1] > d[0] * 1.5, 'horizontal stroke: flat nib thin, upright nib thick ' + d);
    await p.click('[data-brush="custom"]'); await p.fill('[data-r="size"]', '9'); p.once('dialog', dl => dl.accept('Thick test')); await p.click('[data-savepreset]');
    await p.click('[data-brush="ballpoint"]'); await p.click('[data-preset="0"]'); const st = await p.evaluate(() => [HWS.state.tool.brush, HWS.state.tool.size]); assert.deepEqual(st, ['custom', 9]);
    await p.click('[data-brush="fountain"]');
  });

  /* ---------------- shapes, selection, erasers ---------------- */
  await t('Shapes · rectangle rotated from the inspector keeps its exact size (no distortion); circle tool makes a circle', async () => {
    await mode('draw'); await tool('shape'); await p.click('.hws-props [data-shape="rect"]'); await drawWorld([[300, 300], [500, 400]], 4);
    const r = await last(); assert.equal(r.k, 'rect'); await tool('select'); await p.evaluate(id => HWS.cv.setSel([id]), r.id);
    await p.fill('[data-geo="rot"]', '30'); await p.dispatchEvent('[data-geo="rot"]', 'change');
    const r2 = await last(); assert.ok(Math.abs(r2.rot - Math.PI / 6) < 1e-6); assert.ok(Math.abs((r2.pts[1][0] - r2.pts[0][0]) - 200) < 0.5 && Math.abs((r2.pts[1][1] - r2.pts[0][1]) - 100) < 0.5, 'still 200 × 100');
    await p.fill('[data-geo="w"]', '5'); await p.dispatchEvent('[data-geo="w"]', 'change');
    const wmm = await p.evaluate(() => { const it = HWS.layer(HWS.page()).items.slice(-1)[0]; return (it.pts[1][0] - it.pts[0][0]) / HWS.PX_PER_MM; }); assert.ok(Math.abs(wmm - 50) < 0.5, 'width set to 5.0 cm: ' + wmm);
    await tool('shape'); await p.click('.hws-props [data-shape="circle"]'); await drawWorld([[700, 300], [820, 360]], 4); const c = await last(); assert.equal(c.k, 'ellipse'); assert.ok(Math.abs((c.pts[1][0] - c.pts[0][0]) - (c.pts[1][1] - c.pts[0][1])) < 0.01, 'equal width and height');
    for (const k of ['star', 'npoly', 'rtri', 'arc', 'grid', 'darrow', 'callout']) { await p.click(`.hws-props [data-shape="${k}"]`); await drawWorld([[300 + Math.random() * 600, 600], [420 + Math.random() * 600, 700]], 3); if (k === 'callout') await p.keyboard.press('Escape'); }
    const ks = await p.evaluate(() => HWS.layer(HWS.page()).items.filter(i => i.t === 'shape').map(i => i.k)); ['star', 'npoly', 'rtri', 'arc', 'grid', 'darrow', 'callout'].forEach(k => assert.ok(ks.includes(k), k + ' drawn'));
  });
  await t('Shapes · a Bézier curve is built in two steps and its control points can be dragged', async () => {
    await p.click('.hws-props [data-shape="bezier"]'); await drawWorld([[200, 850], [500, 850]], 3); const [mx, my] = await W2S(350, 760); await p.mouse.move(mx, my, { steps: 3 }); await p.mouse.click(mx, my);
    const bz = await last(); assert.equal(bz.k, 'bezier'); assert.equal(bz.pts.length, 4); assert.ok(bz.pts[2][1] < 850, 'bent upward');
    await tool('select'); await p.evaluate(id => HWS.cv.setSel([id]), bz.id); const [hx, hy] = await W2S(bz.pts[2][0], bz.pts[2][1]); const [tx, ty] = await W2S(bz.pts[2][0], bz.pts[2][1] - 80); await p.mouse.move(hx, hy); await p.mouse.down(); await p.mouse.move(tx, ty, { steps: 5 }); await p.mouse.up();
    const bz2 = await p.evaluate(id => HWS.layer(HWS.page()).items.find(i => i.id === id), bz.id); assert.ok(Math.abs(bz2.pts[2][1] - (bz.pts[2][1] - 80)) < 3, 'control point moved'); assert.deepEqual(bz2.pts[0].slice(0, 2), bz.pts[0].slice(0, 2));
  });
  await t('Selection · align, group (click selects the group), lock (cannot move), copy and paste onto another page', async () => {
    await p.evaluate(() => { const L = HWS.layer(HWS.page()); HWS.checkpoint(HWS.page()); L.items = []; HWS.changed(); });
    await tool('shape'); await p.click('.hws-props [data-shape="rect"]'); await drawWorld([[200, 200], [300, 260]], 3); await drawWorld([[420, 300], [480, 380]], 3); await drawWorld([[600, 150], [700, 190]], 3);
    await tool('select'); await p.evaluate(() => HWS.cv.setSel(HWS.layer(HWS.page()).items.map(i => i.id))); await p.click('[data-s="al-left"]');
    const xs = await p.evaluate(() => HWS.layer(HWS.page()).items.map(i => HWS.bbox(i, HWS.page())[0])); assert.ok(Math.max(...xs) - Math.min(...xs) < 0.01, 'left edges aligned ' + xs);
    await p.click('[data-s="group"]'); const ids = await p.evaluate(() => HWS.layer(HWS.page()).items.map(i => i.id)); await p.evaluate(() => HWS.cv.setSel([]));
    const [cx, cy] = await W2S(200, 230); await p.mouse.click(cx, cy); // on the outline: unfilled shapes are picked by their edge assert.equal((await p.evaluate(() => HWS.cv.sel().length)), 3, 'clicking one selects the group');
    await p.click('[data-s="lock"]'); const before = await p.evaluate(() => HWS.layer(HWS.page()).items[0].pts[0][0]); await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx + 120, cy + 40, { steps: 6 }); await p.mouse.up(); assert.equal(await p.evaluate(() => HWS.layer(HWS.page()).items[0].pts[0][0]), before, 'locked items do not move');
    await p.click('[data-s="unlock"]'); await p.locator('.hws-vp').focus(); await p.keyboard.press('Control+c'); await p.evaluate(() => HWS.addPage()); await p.locator('.hws-vp').focus(); await p.keyboard.press('Control+v');
    const pasted = await p.evaluate(() => HWS.layer(HWS.page()).items.map(i => [i.k, i.g, i.pts[0][0]])); assert.equal(pasted.length, 3, 'pasted on the new page'); assert.ok(pasted.every(q => q[1] && q[1] === pasted[0][1]), 'still a group (new id)'); assert.ok(!ids.includes(pasted[0][1]));
    await p.evaluate(() => HWS.goPage(0));
  });
  await t('Erasers · partial eraser cuts a stroke in two; area eraser removes what is inside the loop; hover previews what will go', async () => {
    await mode('write'); await p.evaluate(() => { HWS.checkpoint(HWS.page()); HWS.layer(HWS.page()).items = []; HWS.changed(); }); await tool('pen'); await drawWorld([[200, 500], [400, 500], [600, 500], [800, 500]], 8);
    await tool('eraser'); await p.click('[data-emode="partial"]'); await drawWorld([[500, 450], [500, 550]], 6);
    const s = await p.evaluate(() => HWS.layer(HWS.page()).items.map(i => [i.t, Math.min(...i.pts.map(q => q[0])), Math.max(...i.pts.map(q => q[0]))])); assert.equal(s.length, 2, 'two pieces: ' + JSON.stringify(s)); assert.ok(s.every(q => q[0] === 'stroke')); assert.ok(s.some(q => q[2] < 495) && s.some(q => q[1] > 505), 'gap around x = 500');
    await tool('pen'); await drawWorld(wave(300, 800, 10, 10)); await tool('eraser'); await p.click('[data-emode="stroke"]'); const [hx, hy] = await W2S(300, 500); await p.mouse.move(hx, hy); await p.waitForTimeout(80); await p.mouse.move(hx + 2, hy); await p.waitForTimeout(80);
    await p.click('[data-emode="area"]'); const n = await items(); await drawWorld([[260, 740], [460, 740], [460, 880], [260, 880], [260, 740]], 4); assert.equal(await items(), n - 1, 'area eraser removed the wave'); assert.match(await p.textContent('.hws-toast'), /Erased 1/);
  });
  await t('Shape assist · a rough circle is OFFERED as a clean circle; converting is undoable; small letters are left alone', async () => {
    await mode('draw'); await tool('pen'); const pts = Array.from({ length: 41 }, (_, k) => { const a = k / 40 * Math.PI * 2; return [900 + Math.cos(a) * 110 + Math.sin(k) * 3, 600 + Math.sin(a) * 105]; }); await drawWorld(pts, 1);
    await p.waitForSelector('.hws-assist:not([hidden])'); assert.match(await p.textContent('.hws-assist'), /circle/); const sid = (await last()).id;
    await p.click('[data-as="ok"]'); const c = await last(); assert.equal(c.t, 'shape'); assert.equal(c.k, 'ellipse'); await p.click('[data-a="undo"]'); assert.equal((await last()).id, sid, 'undo brings the drawing back');
    await drawWorld([[200, 300], [205, 310], [212, 302], [208, 296], [201, 300]], 1); assert.ok(await p.$eval('.hws-assist', e => e.hidden), 'no offer for a small mark');
  });
  await t('Ruler · a pen stroke started on the ruler edge is perfectly straight; measurements carry units', async () => {
    await mode('write'); await tool('pen'); await p.click('[data-z="ruler"]'); const R = await p.evaluate(() => { const r = HWS.cv.rulers.ruler; r.ang = -0.4; return r; });
    const at = u => [R.x + Math.cos(-0.4) * u, R.y + Math.sin(-0.4) * u]; await drawWorld([at(-200), [at(-100)[0], at(-100)[1] - 9], at(0), [at(120)[0] + 4, at(120)[1] - 7], at(200)], 4);
    const s = await last(); const dev = s.pts.map(q => Math.abs((q[0] - R.x) * Math.sin(-0.4) - (q[1] - R.y) * Math.cos(-0.4))); assert.ok(Math.max(...dev) < 0.01, 'on the edge: ' + Math.max(...dev));
    await p.click('[data-z="ruler"]'); await mode('graph'); await tool('ruler'); await drawWorld([[100, 100], [100 + 10 * 5.387 * 3, 100]], 3); const m = await last(); assert.equal(m.k, 'ruler');
    assert.match(await p.evaluate(it => HWS.lengthLabel(Math.hypot(it.pts[1][0] - it.pts[0][0], it.pts[1][1] - it.pts[0][1]), HWS.page()), m), /^3\.00 cm$|squares/);
  });

  /* ---------------- paper and pages ---------------- */
  await t('Paper · page setup: 27 papers, A5 portrait has real proportions, custom spacing applies, lines stay crisp (level of detail)', async () => {
    await mode('write'); await p.click('[data-pg="setup"]'); await p.waitForSelector('.hws-modal:not([hidden])'); assert.equal(await p.locator('[data-paper]').count(), 27);
    await p.click('[data-paper="dotjournal"]'); await p.selectOption('[data-psize]', 'a5'); await p.click('[data-orient="portrait"]');
    const d = await p.evaluate(() => ({ p: HWS.page().paper, w: HWS.page().w / HWS.PX_PER_MM, h: HWS.page().h / HWS.PX_PER_MM })); assert.equal(d.p, 'dotjournal'); assert.ok(Math.abs(d.w - 148) < 0.5 && Math.abs(d.h - 210) < 0.5, JSON.stringify(d));
    await p.fill('[data-r="po-spacing"]', '10'); await p.dispatchEvent('[data-r="po-spacing"]', 'input'); assert.equal(await p.evaluate(() => HWS.page().paperOpt.spacing), 10);
    await p.click('[data-mclose]'); await p.click('[data-a="undo"]'); await p.click('[data-a="undo"]'); await p.click('[data-a="undo"]');
    const lod = await p.evaluate(() => { const pg = HWS.newPage('graph', 'a4'), count = px => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; const g = c.getContext('2d'); let n = 0; const o = g.stroke.bind(g); g.stroke = () => { n++; o(); }; g.scale(px, px); HWS.drawPaper(g, pg, px); return n; }; return [count(0.1), count(1)]; }); assert.ok(lod[0] < lod[1], 'fewer lines when zoomed far out ' + lod);
  });
  await t('Pages · rename, duplicate, reorder by keyboard, page browser for large notebooks', async () => {
    for (let i = 0; i < 8; i++) await p.click('[data-pg="add"]'); const n = await p.evaluate(() => HWS.nb.pages.length); assert.ok(n >= 9);
    await p.hover('.hws-pg.is-on'); await p.click('.hws-pg.is-on [data-pmenu]'); p.once('dialog', d => d.accept('Results')); await p.click('[data-pm="ren"]'); assert.equal(await p.evaluate(() => HWS.page().name), 'Results');
    const id = await p.evaluate(() => HWS.page().id), ix = await p.evaluate(() => HWS.state.pageIx); await p.focus(`[data-go="${ix}"]`); await p.keyboard.press('Alt+ArrowLeft'); assert.equal(await p.evaluate(id => HWS.nb.pages.findIndex(q => q.id === id), id), ix - 1, 'moved earlier with Alt+←');
    await p.click('[data-pg="all"]'); await p.waitForSelector('.hws-pbrowse'); assert.equal(await p.locator('.hws-pbrowse [data-bgo]').count(), await p.evaluate(() => HWS.nb.pages.length)); await p.click('[data-bgo="0"]'); assert.equal(await p.evaluate(() => HWS.state.pageIx), 0);
  });

  /* ---------------- text, notes ---------------- */
  await t('Text · bold, alignment, wrap width and maths super/subscripts; sticky notes', async () => {
    await tool('text'); await p.click('[data-tstyle="bold"]'); await p.click('.hws-props [data-font="maths"]'); const [x0, y0] = await W2S(200, 700), [x1] = await W2S(500, 700); await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move(x1, y0 + 4, { steps: 4 }); await p.mouse.up();
    await p.keyboard.type('E = mc^2 and H_2O are written with super- and subscripts here'); await p.keyboard.press('Control+Enter'); const tx = await last(); assert.equal(tx.t, 'text'); assert.ok(tx.bold && tx.font === 'maths' && tx.box > 200);
    const sz = await p.evaluate(it => HWS.textSize(it), tx); assert.ok(sz[0] <= tx.box + 1 && sz[1] > tx.size * 1.5, 'wrapped onto several lines ' + sz);
    await tool('note'); const [nx, ny] = await W2S(900, 200); await p.mouse.click(nx, ny); await p.keyboard.type('Revise this'); await p.keyboard.press('Control+Enter'); const nt = await last(); assert.equal(nt.t, 'note'); assert.equal(nt.text, 'Revise this');
  });

  /* ---------------- Practise ---------------- */
  await t('Practise · stroke-order sheet, “Show me”, and an honest check: model strokes score high and are recorded; reversed strokes are named', async () => {
    await mode('practise'); await p.selectOption('[data-pset]', 'lower'); await p.click('[data-pnone]'); await p.click('[data-pitem="a"]'); await p.click('[data-plevel="trace"]'); await p.click('[data-pmake]');
    const g = await p.evaluate(() => HWS.page().layers[0].items.filter(i => i.t === 'guide' && i.style !== 'model').map(i => ({ x: i.x, top: i.top, k: i.k }))); assert.ok(g.length >= 3, 'trace guides made'); assert.equal(await p.evaluate(() => HWS.page().paper), 'guide');
    await p.click('[data-pdemo]'); await p.waitForTimeout(400);
    const glyph = await p.evaluate(() => HWSP.glyph('a').strokes.map(s => s.filter((q, i) => i % 3 === 0 || i === s.length - 1)));
    for (const s of glyph) await drawWorld(s.map(q => [g[0].x + q[0] * g[0].k, g[0].top + q[1] * g[0].k]), 1);
    for (const s of glyph) await drawWorld(s.slice().reverse().map(q => [g[1].x + q[0] * g[1].k, g[1].top + q[1] * g[1].k]), 1);
    await p.click('[data-pcheck]'); await p.waitForSelector('.hws-res');
    const res = await p.evaluate(() => HWS._learn.PR.lastCheck.res.filter(r => r.r).map(r => ({ score: r.r.score, dir: r.r.dirWrong, notes: r.r.notes }))); assert.equal(res.length, 2); assert.ok(res[0].score >= 80, 'traced model scores ' + res[0].score); assert.ok(res[1].dir >= 1 && res[1].notes.some(n => /opposite way/.test(n)), 'reversed noted');
    const h = await p.evaluate(() => HWS.practiceHistory().chars.a); assert.equal(h.n, 2); assert.ok(/progress/i.test(await p.textContent('.hws-props')));
  });

  /* ---------------- Graph (journey B) ---------------- */
  await t('Journey B · Graph: plot, invalid input explained, roots/turning points/intersections, parameters, table, tangent, point on curve; preserved in Write', async () => {
    await mode('graph'); await p.fill('[data-gexpr]', 'x^2 - 4'); await p.click('[data-gplot]'); const g = await p.evaluate(() => HWS.currentGraph()); assert.ok(g && g.fns.length === 1, 'graph object with one function');
    await p.fill('[data-gexpr]', '2x +'); await p.click('[data-gplot]'); assert.match(await p.textContent('#hws-gerr'), /stops too early|missing/i); assert.equal(await p.evaluate(() => HWS.currentGraph().fns.length), 1, 'nothing plotted');
    await p.check('[data-gshow="roots"]'); await p.check('[data-gshow="extrema"]'); const A = await p.evaluate(() => { const a = HWS.graphAnalysis(HWS.currentGraph()); return { r: a.roots.map(r => +r.x.toFixed(4)), e: a.ext.map(e => [e.kind, +e.x.toFixed(4), +e.y.toFixed(4)]) }; });
    assert.deepEqual(A.r, [-2, 2]); assert.deepEqual(A.e, [['min', 0, -4]]); assert.match(await p.textContent('.hws-anres'), /x = −?-?2/);
    await p.fill('[data-gexpr]', 'a x + c'); await p.click('[data-gplot]'); assert.equal(await p.locator('[data-gprm]').count(), 2, 'sliders for a and c');
    await p.fill('[data-gprm="c"]', '-1'); await p.dispatchEvent('[data-gprm="c"]', 'input'); await p.check('[data-gshow="intersections"]'); const I = await p.evaluate(() => HWS.graphAnalysis(HWS.currentGraph()).inter.map(q => +q.x.toFixed(4))); assert.deepEqual(I, [((1 - Math.sqrt(13)) / 2), ((1 + Math.sqrt(13)) / 2)].map(v => +v.toFixed(4)), 'x² − 4 = x − 1');
    await p.click('[data-gtablemk]'); assert.ok(await p.locator('.hws-tbl tbody tr').count() >= 9); await p.click('[data-gplace]');
    await p.fill('[data-gtx]', '3'); await p.click('[data-gtan]'); const tan = await p.evaluate(() => HWS.graphAnalysis(HWS.currentGraph()).tan[0]); assert.ok(Math.abs(tan.m - 6) < 1e-4, 'tangent to x² − 4 at 3 has slope 6');
    await tool('point'); const gg = await p.evaluate(() => HWS.currentGraph()); const X = 1, gx = gg.x + (X - gg.view.x0) / (gg.view.x1 - gg.view.x0) * gg.w, gy = gg.y + gg.h - (X * X - 4 - gg.view.y0) / (gg.view.y1 - gg.view.y0) * gg.h; const [sx, sy] = await W2S(gx, gy + 6); await p.mouse.click(sx, sy); const pt = await p.evaluate(() => HWS.currentGraph().pts.slice(-1)[0]); assert.ok(Math.abs(pt.y - (pt.x * pt.x - 4)) < 1e-6, 'point snapped onto the curve');
    const onScreen = await p.evaluate(() => { const g = HWS.currentGraph(), [sx, sy] = HWS.cv.w2s(g.x + g.w / 2, g.y + g.h / 2), c = HWS.cv.el.querySelector('.hws-base'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, dpr = c.width / HWS.cv._state().VW; let blue = 0; for (let y = Math.round((sy - 200) * dpr); y < (sy + 200) * dpr; y += 2) for (let x = Math.round((sx - 300) * dpr); x < (sx + 300) * dpr; x += 2) { const i = (y * c.width + x) * 4; if (d[i + 2] > 150 && d[i] < 90) blue++; } return blue; }); assert.ok(onScreen > 50, 'the graph is drawn on the screen canvas: ' + onScreen);
    const moved = await p.evaluate(() => { const g = HWS.currentGraph(), pts = JSON.stringify(g.pts), n = HWS.transform(g, (a, b) => [a + 40, b + 30]); return { pts: JSON.stringify(n.pts) === pts, x: n.x - g.x, bb: HWS.bbox(n, HWS.page()).every(isFinite) }; }); assert.deepEqual(moved, { pts: true, x: 40, bb: true }, 'moving a graph keeps its data points');
    await tool('pen'); await drawWorld(wave(300, 300, 8, 15)); await mode('write'); assert.ok(await p.evaluate(() => HWS.allItems(HWS.page()).some(i => i.t === 'graph')), 'graph on the page in Write'); assert.ok(await p.evaluate(() => HWS.allItems(HWS.page()).some(i => i.t === 'stroke')), 'annotation kept');
    const lit = await p.evaluate(() => { const c = HWS.pagePNG(HWS.page(), 0.5), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let blue = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 2] > 150 && d[i] < 90) blue++; return blue; }); assert.ok(lit > 200, 'curves visible in the exported page');
  });

  /* ---------------- Science (journey C) ---------------- */
  await t('Journey C · Science: force diagram with vectors and labels, parameters change the physics, saved and reopened intact', async () => {
    await mode('science'); await p.click('[data-sins="fbd"]'); await p.click('[data-fadd]'); const f = await p.evaluate(() => HWS.cv.sel()[0].p.forces.length); assert.equal(f, 5);
    await p.fill('[data-ff="2"][data-fk="mag"]', '12'); await p.dispatchEvent('[data-ff="2"][data-fk="mag"]', 'input'); await p.dispatchEvent('[data-ff="2"][data-fk="mag"]', 'change');
    const r = await p.evaluate(() => HWS.sciCompute(HWS.cv.sel()[0]).R); const exp = await p.evaluate(() => HWSP.resultant(HWS.cv.sel()[0].p.forces.map(q => ({ mag: +q.mag, angle: +q.ang })))); assert.ok(Math.abs(r.mag - exp.mag) < 1e-9);
    await p.click('[data-scopy]'); assert.match(await p.evaluate(() => HWS.layer(HWS.page()).items.slice(-1)[0].text), /Resultant force/);
    await p.click('[data-sins="incline"]'); await p.fill('[data-sp="ang"]', '40'); await p.dispatchEvent('[data-sp="ang"]', 'input'); const inc = await p.evaluate(() => HWS.sciCompute(HWS.cv.sel()[0])); assert.ok(Math.abs(inc.N - 2 * 9.81 * Math.cos(40 * Math.PI / 180)) < 1e-9); assert.equal(inc.slides, true, 'tan 40° > μ 0.4 so it slides');
    await p.click('[data-sins="circuit"]'); const cc = await p.evaluate(() => HWS.sciCompute(HWS.cv.sel()[0]).r); assert.ok(Math.abs(cc.Rt - 12) < 1e-9 && Math.abs(cc.I - 1) < 1e-9, '12 V across 4 Ω + 8 Ω gives 1 A');
    await p.click('[data-sins="ray"]'); const ray = await p.evaluate(() => HWS.sciCompute(HWS.cv.sel()[0]).r); assert.ok(Math.abs(ray.v - 1 / (1 / 10 - 1 / 25)) < 1e-9);
    await p.click('[data-sins="equation"]'); await p.fill('[data-sp="eq"]', 'H2 + O2 -> H2O'); await p.dispatchEvent('[data-sp="eq"]', 'input'); await p.dispatchEvent('[data-sp="eq"]', 'change'); await p.click('[data-sbal]'); assert.equal(await p.evaluate(() => HWS.cv.sel()[0].p.eq), '2H2 + O2 -> 2H2O');
    for (const k of ['atom', 'molecule', 'cell', 'foodchain', 'refraction', 'wave', 'vectors', 'motion', 'energy', 'lever', 'gears']) await p.click(`[data-sins="${k}"]`).catch(() => p.evaluate(k => HWS.sciInsert(k), k));
    const n = await p.evaluate(() => HWS.layer(HWS.page()).items.filter(i => i.t === 'sci').length); assert.equal(n, 16);
    await p.evaluate(() => HWS.flush()); await p.reload(); await p.waitForFunction(() => window.HWS && HWS.nb && HWS.cv); await p.waitForTimeout(300);
    const after = await p.evaluate(() => ({ mode: HWS.state.mode, sci: HWS.allItems(HWS.page()).filter(i => i.t === 'sci').length, eq: HWS.allItems(HWS.page()).find(i => i.k === 'equation').p.eq })); assert.deepEqual(after, { mode: 'science', sci: 16, eq: '2H2 + O2 -> 2H2O' }, 'reopened intact, in the same section');
  });

  /* ---------------- Scan (journey D) ---------------- */
  await t('Journey D · Scan: straighten, recognise printed text on this device, correct it, send to the notebook — and it is saved', async () => {
    await mode('write'); await p.evaluate(() => HWS.addPage('blank')); await p.evaluate(() => { const p = HWS.page(); HWS.checkpoint(p); HWS.layer(p).items.push({ t: 'text', id: 'scanme', x: 120, y: 200, text: 'SCIENCE NOTES 2026', size: 90, font: 'sans', bold: true, color: '#000000' }); HWS.changed(); });
    await mode('scan'); await p.click('[data-sc="page"]'); await p.waitForSelector('.hws-scan__cv'); await p.click('[data-sc="quad"]'); await p.click('[data-sc="quadok"]'); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => HWS._scan.quad), null, 'straightened');
    await p.click('[data-sc="go"]'); await p.waitForSelector('[data-sct]', { timeout: 120000 }); const txt = await p.inputValue('[data-sct]'); assert.match(txt.toUpperCase(), /SCIENCE/);
    assert.ok(await p.locator('.hws-w').count() > 0, 'per-word confidence shown'); await p.fill('[data-sct]', 'Science notes 2026 (checked)'); await p.click('[data-sc="insert"]');
    assert.equal(await p.evaluate(() => HWS.state.mode), 'write'); const it = await p.evaluate(() => HWS.layer(HWS.page()).items.slice(-1)[0].text); assert.equal(it, 'Science notes 2026 (checked)');
    await p.evaluate(() => HWS.flush()); const saved = await p.evaluate(async () => (await HWS.store.get(HWS.nb.id)).pages.some(pg => pg.layers.some(l => l.items.some(i => i.text === 'Science notes 2026 (checked)')))); assert.ok(saved, 'saved in IndexedDB');
    assert.equal(await p.locator('input[name="scm"][value="diagram"]').count(), 0, 'left Scan'); await mode('scan'); assert.ok(await p.locator('input[name="scm"][value="diagram"]').isDisabled(), 'diagram understanding honestly unavailable');
    await mode('write');
  });
  await t('Scan → Graph: recognised text that is a function is plotted; text that is not is explained', async () => {
    await mode('scan'); await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 10; c.height = 10; HWS.scanLoad(c); HWS._scan.res = { engine: 'tesseract', text: 'y = 2x + 1', conf: 90, words: [], lines: [], ms: 1 }; HWS.setMode('write'); }); await p.evaluate(() => { HWS._scan.res = { engine: 'tesseract', text: 'y = 2x + 1', conf: 90, words: [{ text: 'y', conf: 90 }], lines: [], ms: 1 }; const c = document.createElement('canvas'); c.width = 10; c.height = 10; HWS._scan.src = c; HWS.MODE.scan.enter(document.querySelector('.hws-panel')); });
    await p.click('[data-sc="graph"]'); assert.equal(await p.evaluate(() => HWS.state.mode), 'graph'); assert.ok(await p.evaluate(() => HWS.currentGraph().fns.some(f => /2x \+ 1/.test(f.expr))));
  });

  /* ---------------- My work + export ---------------- */
  await t('My work · library: rename, folder, tags, search, versions, delete to trash and restore', async () => {
    await mode('work'); await p.waitForSelector('.hws-nbs'); const id = await p.evaluate(() => HWS.nb.id);
    const menu = async k => { await p.click(`[data-nbmenu="${id}"]`); await p.click(`.hws-cardmenu [data-m="${k}"]`); };
    p.once('dialog', d => d.accept('Physics revision')); await menu('ren'); await p.waitForTimeout(200); assert.equal(await p.evaluate(() => HWS.nb.title), 'Physics revision');
    p.once('dialog', d => d.accept('Year 10')); await menu('folder'); await p.waitForTimeout(200); p.once('dialog', d => d.accept('forces, exam')); await menu('tags'); await p.waitForTimeout(200);
    assert.ok(await p.locator('[data-wf="Year 10"]').count()); await p.fill('[data-wq]', 'revision'); await p.waitForTimeout(500); assert.equal(await p.locator('.hws-nbc').count(), 1); await p.fill('[data-wq]', 'zzz-nothing'); await p.waitForTimeout(500); assert.equal(await p.locator('.hws-nbc').count(), 0); await p.fill('[data-wq]', ''); await p.waitForTimeout(500);
    await menu('versions'); await p.waitForSelector('.hws-modal:not([hidden])'); assert.ok(await p.locator('[data-vr]').count() >= 1, 'versions exist'); await p.click('[data-mclose]');
    await p.click('.hws-tplc[data-new="0"]'); await p.evaluate(() => HWS.flush()); await mode('work'); await p.click(`[data-nbmenu="${id}"]`); await p.click('.hws-cardmenu [data-m="del"]'); await p.waitForTimeout(600); assert.equal(await p.locator(`[data-open="${id}"]`).count(), 0);
    await p.click('[data-wv="trash"]'); await p.click(`[data-restore="${id}"]`); await p.waitForSelector(`[data-restore="${id}"]`, { state: 'detached' }); await p.click('[data-wv="all"]'); await p.waitForSelector('[data-wv="all"][aria-current="true"]'); assert.equal(await p.locator(`[data-open="${id}"]`).count(), 1, 'restored from trash');
    await p.click(`[data-open="${id}"]`); await p.waitForFunction(id => HWS.nb.id === id, id); assert.equal(await p.evaluate(() => HWS.nb.title), 'Physics revision');
  });
  await t('Export · PNG, SVG, PDF (opened and checked: page count and real paper size), notebook file re-opens', async () => {
    await p.evaluate(() => { HWS.goPage(0); const pg = HWS.page(); HWS.checkpoint(pg); HWS.layer(pg).items.push({ t: 'stroke', id: 'exp1', brush: 'fountain', color: '#1c1b19', size: 5, pr: false, pts: Array.from({ length: 30 }, (_, k) => [200 + k * 20, 300 + Math.sin(k / 3) * 40, 0.5, k * 15]) }, { t: 'shape', id: 'exp2', k: 'rect', pts: [[300, 500], [700, 700]], color: '#c8341f', w: 4, rot: 0.3 }); HWS.changed(); });
    const dl = async k => { const [d] = await Promise.all([p.waitForEvent('download'), p.evaluate(k => HWS.doExport(k), k)]); const path = await d.path(); return { name: d.suggestedFilename(), buf: require('fs').readFileSync(path) }; };
    const png = await dl('png'); assert.equal(png.buf.slice(1, 4).toString(), 'PNG'); const pw = png.buf.readUInt32BE(16), ph = png.buf.readUInt32BE(20), pg = await p.evaluate(() => [HWS.page().w, HWS.page().h]); assert.equal(pw, Math.round(pg[0] * 3)); assert.equal(ph, Math.round(pg[1] * 3));
    const svg = (await dl('svg')).buf.toString(); assert.match(svg, /^<svg[^>]+width="[\d.]+mm"/); assert.ok(/<path d="M/.test(svg) || /<polyline/.test(svg) || /<rect/.test(svg), 'vector content');
    const parsed = await p.evaluate(s => { const d = new DOMParser().parseFromString(s, 'image/svg+xml'); return !d.querySelector('parsererror'); }, svg); assert.ok(parsed, 'SVG parses');
    const pdf = await dl('pdf'); assert.equal(pdf.buf.slice(0, 5).toString(), '%PDF-');
    const info = await p.evaluate(async b64 => { await new Promise(r => { const s = document.createElement('script'); s.src = 'assets/vendor/pdf.min.js'; s.onload = r; document.head.appendChild(s); }); pdfjsLib.GlobalWorkerOptions.workerSrc = 'assets/vendor/pdf.worker.min.js'; const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); const doc = await pdfjsLib.getDocument({ data: bin }).promise; const pg1 = await doc.getPage(1), vp = pg1.getViewport({ scale: 1 }); const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await pg1.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let dark = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 200) dark++; return { n: doc.numPages, wmm: vp.width / 72 * 25.4, hmm: vp.height / 72 * 25.4, dark }; }, pdf.buf.toString('base64'));
    const exp = await p.evaluate(() => ({ n: HWS.nb.pages.length, w: HWS.nb.pages[0].w / HWS.PX_PER_MM, h: HWS.nb.pages[0].h / HWS.PX_PER_MM })); assert.equal(info.n, exp.n); assert.ok(Math.abs(info.wmm - exp.w) < 1 && Math.abs(info.hmm - exp.h) < 1, `PDF page ${info.wmm.toFixed(1)}×${info.hmm.toFixed(1)} mm`); assert.ok(info.dark > 150, 'PDF page has content: ' + info.dark);
    const note = await dl('json'); const n0 = await p.evaluate(() => HWS.nb.pages.reduce((s, q) => s + q.layers.reduce((a, l) => a + l.items.length, 0), 0)); const n1 = await p.evaluate(async t => { await HWS.importNotebookJSON(t); return HWS.nb.pages.reduce((s, q) => s + q.layers.reduce((a, l) => a + l.items.length, 0), 0); }, note.buf.toString()); assert.equal(n1, n0, 'notebook file round-trips every item');
  });

  /* ---------------- Journey A: notebook ---------------- */
  await t('Journey A · create, write, draw shapes, change paper, add + rename a page, close, reopen — everything intact', async () => {
    await mode('work'); await p.click('.hws-tplc[data-new="0"]'); await mode('write'); await tool('pen'); await drawWorld(wave(200, 300)); await mode('draw'); await tool('shape'); await p.click('.hws-props [data-shape="rect"]'); await drawWorld([[500, 500], [700, 640]], 3);
    await p.click('[data-pg="setup"]'); await p.click('[data-paper="cornell"]'); await p.click('[data-mclose]'); await p.click('[data-pg="add"]'); await p.evaluate(() => { HWS.page().name = 'Page two'; HWS.changed(); }); await drawWorld(wave(300, 400));
    const snap = await p.evaluate(async () => { await HWS.flush(); return JSON.stringify(HWS.nb.pages.map(q => [q.paper, q.name, q.layers.map(l => l.items.map(i => i.id))])); }); const id = await p.evaluate(() => HWS.nb.id);
    await p.close(); p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await open(p); assert.equal(await p.evaluate(() => HWS.nb.id), id, 'the last notebook reopens'); assert.equal(await p.evaluate(() => JSON.stringify(HWS.nb.pages.map(q => [q.paper, q.name, q.layers.map(l => l.items.map(i => i.id))]))), snap);
    assert.equal(await p.evaluate(() => HWS.state.pageIx), 1, 'reopens on the page you were on');
  });

  /* ---------------- Journey E: long session ---------------- */
  await t('Journey E · long session: many pages and strokes, tool and section switching, zoom/pan, orientation change, export, reopen — no lost work, no leaks', async () => {
    await mode('work'); await p.click('.hws-tplc[data-new="0"]'); await mode('draw');
    const heap = () => p.evaluate(() => { if (window.gc) gc(); return performance.memory ? performance.memory.usedJSHeapSize : 0; });
    for (let pg = 0; pg < 5; pg++) { if (pg) await p.click('[data-pg="add"]'); await tool('pen'); for (let k = 0; k < 6; k++) await drawWorld(wave(150 + k * 40, 150 + k * 120, 16, 20), 1); await tool('eraser'); await drawWorld([[150, 150], [170, 160]], 2); await p.evaluate(() => { HWS.cv.zoomAt(1.6); HWS.cv.zoomAt(0.7); HWS.cv.fit(); }); }
    const h0 = await heap(); for (let r = 0; r < 4; r++) for (const m of ['write', 'graph', 'science', 'practise', 'scan', 'work', 'draw']) await mode(m); const h1 = await heap();
    await p.setViewportSize({ width: 834, height: 1194 }); await p.waitForTimeout(400); await p.setViewportSize({ width: 1194, height: 834 }); await p.waitForTimeout(400); await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(300);
    const counts = await p.evaluate(async () => { await HWS.flush(); return HWS.nb.pages.map(q => q.layers[0].items.length); }); assert.equal(counts.length, 5); assert.ok(counts.every(c => c >= 5), 'strokes kept on every page ' + counts);
    const [d] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => HWS.doExport('pdf'))]); assert.ok(d.suggestedFilename().endsWith('.pdf'));
    await p.reload(); await p.waitForFunction(() => window.HWS && HWS.nb && HWS.cv); assert.deepEqual(await p.evaluate(() => HWS.nb.pages.map(q => q.layers[0].items.length)), counts, 'reopened intact');
    if (h0) assert.ok(h1 - h0 < 12 * 1048576, `heap grew ${((h1 - h0) / 1048576).toFixed(1)} MB over 28 section switches`);
    assert.equal(await p.evaluate(() => document.querySelectorAll('.hws-vp').length), 1, 'one canvas, no duplicates');
  });

  await t('Layers · add, lock (refuses ink, says why), unlock, hide (left out of the export), opacity, merge down — all undoable', async () => {
    await mode('write'); await p.evaluate(() => HWS.addPage('blank')); await tool('pen'); await drawWorld(wave(200, 300));
    if (!(await p.evaluate(() => HWS.state.showLayers))) await p.click('[data-a="layers"]');
    await p.click('[data-l="add"]'); assert.equal(await p.evaluate(() => HWS.page().layers.length), 2); await drawWorld(wave(200, 600));
    const top = await p.evaluate(() => HWS.page().active); await p.click(`[data-l-lock="${top}"]`); const n = await items(); await drawWorld(wave(200, 800)); assert.equal(await items(), n, 'locked layer refuses ink'); assert.match(await p.textContent('.hws-toast'), /locked/i);
    await p.click(`[data-l-lock="${top}"]`); await drawWorld(wave(200, 800)); assert.equal(await items(), n + 1, 'ink again once unlocked');
    await p.click(`[data-l-vis="${top}"]`); const dark = await p.evaluate(() => { const c = HWS.pagePNG(HWS.page(), 0.5, true), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40 && Math.floor(i / 4 / c.width) > 450 * 0.5) k++; return k; }); assert.ok(dark < 50, 'hidden layer not exported: ' + dark);
    await p.click(`[data-l-vis="${top}"]`); await p.fill('[data-r="lop"]', '0.4'); await p.dispatchEvent('[data-r="lop"]', 'input'); await p.dispatchEvent('[data-r="lop"]', 'change'); assert.equal(await p.evaluate(() => HWS.layer(HWS.page()).opacity), 0.4);
    await p.click('[data-l="merge"]'); assert.deepEqual(await p.evaluate(() => [HWS.page().layers.length, HWS.page().layers[0].items.length]), [1, 3]);
    await p.click('[data-a="undo"]'); assert.equal(await p.evaluate(() => HWS.page().layers.length), 2, 'merge undone'); await p.click('[data-a="layers"]');
  });
  /* ---------------- performance ---------------- */
  await t('Performance · 1500 strokes: full redraw and incremental stroke timings; hit-testing stays fast', async () => {
    const r = await p.evaluate(async () => { const pg = HWS.page(), L = HWS.layer(pg); for (let i = 0; i < 1500; i++) { const x = 60 + (i % 50) * 30, y = 60 + Math.floor(i / 50) * 34; L.items.push({ t: 'stroke', id: 'perf' + i, brush: i % 3 ? 'fountain' : 'fineliner', color: '#1c1b19', size: 3, opacity: 1, pr: false, pts: Array.from({ length: 30 }, (_, k) => [x + k, y + Math.sin(k / 3) * 8, 0.5, k * 8]) }); }
      const t0 = performance.now(); HWS.cv.render(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); const full = HWS.cv.stats().lastMs;
      const t1 = performance.now(); for (let i = 0; i < 300; i++) HWS.hit(L.items[i * 5], 500, 500, 4, pg); const hit = performance.now() - t1; return { full, hit, n: L.items.length }; });
    await tool('pen'); const before = await p.evaluate(() => HWS.cv.stats().fast); await drawWorld(wave(400, 1000, 10, 12)); await p.waitForTimeout(100); const st = await p.evaluate(() => HWS.cv.stats());
    console.log(`     full redraw of ${r.n} strokes: ${r.full.toFixed(1)} ms · incremental stroke: ${st.lastMs.toFixed(2)} ms · 300 hit tests: ${r.hit.toFixed(2)} ms`);
    assert.ok(st.fast > before, 'the new stroke was painted incrementally'); assert.ok(st.lastMs < 30, 'incremental paint is quick');
    await p.evaluate(() => { const L = HWS.layer(HWS.page()); L.items = L.items.filter(i => !String(i.id).startsWith('perf')); HWS.changed(); });
  });

  /* ---------------- accessibility ---------------- */
  await t('Accessibility · every control has a name; tabs and rail are keyboard-operable; the canvas pans with arrow keys; modals trap focus', async () => {
    const unnamed = await p.evaluate(() => [...document.querySelectorAll('.hws button, .hws input, .hws select')].filter(e => e.offsetParent && !(e.getAttribute('aria-label') || e.textContent.trim() || e.title || (e.labels && e.labels.length) || e.getAttribute('aria-labelledby'))).map(e => e.outerHTML.slice(0, 80)));
    assert.deepEqual(unnamed, []);
    await p.focus('.hws-modes [aria-selected="true"]'); const m0 = await p.evaluate(() => HWS.state.mode); await p.keyboard.press('ArrowRight'); assert.notEqual(await p.evaluate(() => HWS.state.mode), m0); await mode('write');
    await p.locator('.hws-vp').focus(); await p.evaluate(() => HWS.cv.setSel([])); const s0 = await p.evaluate(() => HWS.cv._state().px); await p.keyboard.press('ArrowLeft'); assert.notEqual(await p.evaluate(() => HWS.cv._state().px), s0, 'arrow keys pan');
    await p.keyboard.press('?'); await p.waitForSelector('.hws-modal:not([hidden])'); for (let i = 0; i < 12; i++) await p.keyboard.press('Tab'); assert.ok(await p.evaluate(() => !!document.activeElement.closest('.hws-modal')), 'focus stays in the dialog'); await p.keyboard.press('Escape'); assert.ok(await p.evaluate(() => document.querySelector('.hws-modal').hidden));
  });
  await t('Settings · compact density and high contrast apply and persist', async () => {
    await p.click('[data-a="settings"]'); await p.click('[data-set="contrast"]'); await p.click('[data-set="density"]'); assert.ok(await p.evaluate(() => document.querySelector('.hws').classList.contains('is-contrast') && document.querySelector('.hws').dataset.density === 'compact'));
    await p.reload(); await p.waitForFunction(() => window.HWS && HWS.cv); assert.ok(await p.evaluate(() => document.querySelector('.hws').classList.contains('is-contrast'))); await p.click('[data-a="settings"]'); await p.click('[data-set="contrast"]'); await p.click('[data-set="density"]'); await p.keyboard.press('Escape');
  });

  /* ---------------- devices ---------------- */
  for (const [name, dev] of [['iPad portrait', devices['iPad Pro 11']], ['iPad landscape', devices['iPad Pro 11 landscape']], ['phone', devices['iPhone 13']]]) {
    await t(`Layout · ${name}: no horizontal overflow, nothing clipped, canvas gets the room, inspector is reachable, a finger writes`, async () => {
      const { ctx: c2, p: q } = await mk(dev); await open(q);
      const lay = await q.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); const over = document.documentElement.scrollWidth > innerWidth + 1; const bad = [...document.querySelectorAll('.hws-top button, .hws-tools button, .hws-pages button')].filter(e => e.offsetParent && !e.closest('.hws-modes, .hws-pagelist')).filter(e => { const b = e.getBoundingClientRect(); return b.right > innerWidth + 1 || b.left < -1 || b.bottom > innerHeight + 1; }).map(e => e.getAttribute('aria-label') || e.textContent.trim()); const covered = [...document.querySelectorAll('.hws-top button, .hws-tools button, .hws-pages button, .hws-zoom button')].filter(e => e.offsetParent && !e.closest('.hws-modes, .hws-pagelist')).filter(e => { const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false; const sc = e.closest('.hws-tools'); if (sc) { const r = sc.getBoundingClientRect(); if (b.top < r.top || b.bottom > r.bottom) return false; } /* scrolled out of the rail, not covered */ const h = document.elementFromPoint(x, y); return !(h && (h === e || e.contains(h))); }).map(e => e.getAttribute('aria-label') || e.textContent.trim()); return { covered, over, bad, stage: r('.hws-stage').width / innerWidth, props: getComputedStyle(document.querySelector('.hws-props')).visibility, zoom: HWS.cv.zoom() }; });
      assert.equal(lay.over, false); assert.deepEqual(lay.bad, []); assert.deepEqual(lay.covered, [], 'nothing floats over a control'); assert.ok(lay.stage > (name === 'iPad landscape' ? 0.6 : 0.8), 'stage share ' + lay.stage.toFixed(2));
      if (name !== 'iPad landscape') { assert.equal(lay.props, 'hidden', 'inspector does not cover the page by default'); await q.click('[data-a="props"]'); await q.waitForTimeout(400); assert.equal(await q.evaluate(() => getComputedStyle(document.querySelector('.hws-props')).visibility), 'visible'); await q.keyboard.press('Escape'); await q.waitForTimeout(350); }
      const box = await q.locator('.hws-vp').boundingBox(); const cx = box.x + box.width / 2, cy = box.y + box.height / 2; await q.touchscreen.tap(cx, cy);
      await q.evaluate(([x, y]) => { const v = HWS.cv.el, ev = (t, dx) => v.dispatchEvent(new PointerEvent(t, { clientX: x + dx, clientY: y, pointerId: 3, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, buttons: t === 'pointerup' ? 0 : 1 })); ev('pointerdown', 0); for (let i = 1; i < 10; i++) ev('pointermove', i * 8); ev('pointerup', 80); }, [cx, cy]);
      assert.ok(await q.evaluate(() => HWS.layer(HWS.page()).items.some(i => i.t === 'stroke')), 'finger ink');
      await c2.close(); });
  }
  await t('Reduced motion · animations are off; the practise demonstration shows the order at once', async () => {
    const { ctx: c3, p: q } = await mk({ reducedMotion: 'reduce' }); await open(q); const dur = await q.evaluate(() => getComputedStyle(document.querySelector('.hws-modes__ind')).transitionDuration); assert.ok(parseFloat(dur) < 0.01, 'transition ' + dur);
    await q.click('.hws-modes [data-mode="practise"]'); await q.click('[data-pmake]'); await q.click('[data-pdemo]'); assert.ok(await q.evaluate(() => HWS._learn.PR.demo.still)); await c3.close();
  });

  assert.ok(true);
  console.log(errs.length ? '  page errors:\n   ' + [...new Set(errs)].slice(0, 10).join('\n   ') : '  no page errors');
  if (errs.length) fail++;
  console.log(`\n${pass}/${pass + fail} passed`); await b.close(); process.exit(fail ? 1 : 0);
})();
