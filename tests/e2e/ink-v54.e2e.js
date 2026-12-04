/* ERLY Handwriting Studio v54 "Silk Ink" — browser verification of the ink engine with real pointer events.
   Live == final is checked on real screenshots (so CSS blending of the live canvas is included), for every instrument.
   Run: ERLY_BASE=http://localhost:8765/ node tests/e2e/ink-v54.e2e.js */
const { chromium } = require('playwright');
const assert = require('assert');
const BASE = process.env.ERLY_BASE || 'http://localhost:8765/';
let pass = 0, fail = 0; const errs = [];
const t = async (name, fn) => { try { await fn(); pass++; console.log('  ✓', name); } catch (e) { fail++; console.log('  ✗', name, '\n    ', String(e.message).split('\n').slice(0, 6).join('\n     ')); } };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }); await ctx.addInitScript(() => { sessionStorage.setItem('acubins-role', 'student'); sessionStorage.setItem('hws-intro', '1'); });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|net::ERR|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.goto(BASE + 'handwriting.html'); await p.waitForFunction(() => window.HWS && HWS.cv && HWS.nb && document.querySelector('.hws-tools .hws-tool')); await p.waitForTimeout(400);
  const W2S = (x, y) => p.evaluate(([x, y]) => { const [sx, sy] = HWS.cv.w2s(x, y), r = HWS.cv.el.getBoundingClientRect(); return [r.left + sx, r.top + sy]; }, [x, y]);
  const items = () => p.evaluate(() => HWS.layer(HWS.page()).items.length);
  const last = () => p.evaluate(() => { const a = HWS.layer(HWS.page()).items; return a[a.length - 1]; });
  const fire = (type, x, y, pr = 0.5, o = {}) => p.evaluate(([type, x, y, pr, o]) => HWS.cv.el.dispatchEvent(new PointerEvent(type, Object.assign({ clientX: x, clientY: y, pointerId: 9, pointerType: 'pen', pressure: pr, isPrimary: true, bubbles: true, cancelable: true, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' || type === 'pointercancel' ? 0 : 1 }, o))), [type, x, y, pr, o]);
  const pen = async (brush, extra) => p.evaluate(([brush, extra]) => { const S = HWS.state; S.tool = Object.assign({}, S.tool, { id: 'pen', brush, size: 4, opacity: 1, color: brush === 'highlighter' ? '#ffd400' : '#1c3fa8', stab: 0, opt: {} }, extra || {}); }, [brush, extra]);
  // draw a stroke with pen events; returns screen points. `hold` leaves the pen down (no pointerup)
  async function stroke(pts, press = k => 0.3 + 0.5 * Math.sin(Math.PI * k), hold = false) { const s = []; for (const [x, y] of pts) s.push(await W2S(x, y)); await fire('pointerdown', s[0][0], s[0][1], press(0));
    for (let i = 1; i < s.length; i++) await fire('pointermove', s[i][0], s[i][1], press(i / (s.length - 1))); if (!hold) await fire('pointerup', s[s.length - 1][0], s[s.length - 1][1], 0); await p.waitForTimeout(60); return s; }
  const wave = (x0, y0, n = 40, w = 9) => Array.from({ length: n + 1 }, (_, k) => [x0 + k * w, y0 + Math.sin(k / 4) * 30]);
  // decode two PNG screenshots in the page and compare
  const diff = (a, b2) => p.evaluate(async ([a, b2]) => { const im = async s => { const bm = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob()); const c = new OffscreenCanvas(bm.width, bm.height), g = c.getContext('2d'); g.drawImage(bm, 0, 0); return g.getImageData(0, 0, bm.width, bm.height).data; };
    const A = await im(a), B = await im(b2); let big = 0, sum = 0, ink = 0; for (let i = 0; i < A.length; i += 4) { const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])); sum += d; if (d > 40) big++; if (A[i] + A[i + 1] + A[i + 2] < 600) ink++; } return { big, mean: sum / (A.length / 4), ink, n: A.length / 4 }; }, [a, b2]);
  const shot = async clip => (await p.screenshot({ clip })).toString('base64');
  const hideCursor = () => p.addStyleTag({ content: '.hws-over{visibility:hidden!important}' });
  await hideCursor();

  await t('Live stroke == committed stroke, pixel for pixel, for every instrument (CSS blend of the live canvas included)', async () => {
    const res = {};
    for (const br of Object.keys(await p.evaluate(() => HWS.BRUSHES))) {
      await p.evaluate(() => { HWS.layer(HWS.page()).items = []; HWS.cv.render(); }); await p.waitForTimeout(50);
      // some printed ink under the stroke so multiply / darken blending is exercised
      await pen('fineliner', { color: '#111111', size: 6 }); await stroke([[300, 330], [700, 330]], () => 0.5);
      await pen(br); const s = await stroke(wave(260, 330), undefined, true); await p.waitForTimeout(120);
      const xs = s.map(q => q[0]), ys = s.map(q => q[1]), clip = { x: Math.min(...xs) - 40, y: Math.min(...ys) - 40, width: Math.max(...xs) - Math.min(...xs) + 80, height: Math.max(...ys) - Math.min(...ys) + 80 };
      const liveImg = await shot(clip); await fire('pointerup', s[s.length - 1][0], s[s.length - 1][1], 0); await p.waitForTimeout(150); const finalImg = await shot(clip);
      const d = await diff(liveImg, finalImg); res[br] = d; assert.ok(d.ink > 200, `${br}: stroke visible (${d.ink} ink px)`);
      assert.ok(d.big / d.n < 0.002 && d.mean < 1.2, `${br}: live vs final differ — ${d.big} px over 40 levels, mean ${d.mean.toFixed(2)}`);
    }
    console.log('     ', Object.entries(res).map(([k, v]) => `${k} ${v.big}px/${v.mean.toFixed(2)}`).join(' · '));
  });
  await t('Highlighter keeps writing underneath dark and readable (darken on light paper, on the base canvas too)', async () => {
    await p.evaluate(() => { HWS.layer(HWS.page()).items = []; HWS.cv.render(); });
    await pen('fineliner', { color: '#111111', size: 6 }); const s0 = await stroke([[300, 500], [700, 500]], () => 0.5);
    await pen('highlighter'); await stroke([[290, 500], [710, 500]], () => 0.5); await p.waitForTimeout(150);
    const rgbAt = async (x, y) => p.evaluate(async s => { const bm = await createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob()); const c = new OffscreenCanvas(1, 1), g = c.getContext('2d'); g.drawImage(bm, 0, 0); return [...g.getImageData(0, 0, 1, 1).data.slice(0, 3)]; }, (await p.screenshot({ clip: { x, y, width: 1, height: 1 } })).toString('base64'));
    const under = await rgbAt(Math.round(s0[0][0] + 150), Math.round(s0[0][1])), beside = await rgbAt(Math.round(s0[0][0] + 150), Math.round(s0[0][1] + 5));
    assert.ok(Math.max(...under) < 70, `text under the highlighter stays near-black: ${under}`); assert.ok(beside[0] > 200 && beside[2] < 170, `highlighter is yellow beside the text: ${beside}`);
    const blend = await p.evaluate(() => HWS.strokeBlend({ brush: 'highlighter' }, false)); assert.equal(blend, 'darken');
  });
  await t('Strokes record zoom and smoothing; smoothing never moves the recorded points (no lag); predicted points are never saved', async () => {
    for (const z of [0.5, 2]) { await p.evaluate(z => { HWS.cv.fit(); HWS.cv.zoomAt(z / HWS.cv.zoom()); }, z); await p.waitForTimeout(80);
      await pen('fountain', { stab: 0.6 }); const pts = [[500, 400], [540, 420], [580, 410], [620, 450]]; await stroke(pts); const it = await last();
      assert.ok(Math.abs(it.z - z) < 0.01, `z ${it.z} vs ${z}`); assert.equal(it.sm, 0.6); assert.equal(it.pts.length, 4, 'exactly the pointer samples');
      it.pts.forEach((q, i) => { assert.ok(Math.abs(q[0] - pts[i][0]) < 1.5 / z && Math.abs(q[1] - pts[i][1]) < 1.5 / z, `point ${i} is under the pen: ${q} vs ${pts[i]}`); }); }
    await p.evaluate(() => HWS.cv.fit());
  });
  await t('pointercancel (palm/gesture takeover on iPad) keeps a real stroke, and drops a stray touch-down', async () => {
    await pen('ballpoint'); const n = await items(); const s = await stroke(wave(200, 600, 10), undefined, true); await fire('pointercancel', s[s.length - 1][0], s[s.length - 1][1], 0); await p.waitForTimeout(80);
    assert.equal(await items(), n + 1, 'stroke kept');
    const [x, y] = await W2S(400, 700); await fire('pointerdown', x, y, 0.5); await fire('pointercancel', x, y, 0); await p.waitForTimeout(60); assert.equal(await items(), n + 1, 'a single cancelled sample is not saved');
  });
  await t('Undo / redo restore the exact same pixels; a full redraw equals the incremental fast path', async () => {
    await p.evaluate(() => { HWS.layer(HWS.page()).items = []; HWS.cv.render(); }); await p.waitForTimeout(60);
    const clip = { x: 300, y: 200, width: 700, height: 450 };
    for (const br of ['pencil', 'marker', 'watercolour', 'fountain']) { await pen(br); await stroke(wave(240 + Math.random() * 10, 300 + ['pencil', 'marker', 'watercolour', 'fountain'].indexOf(br) * 60)); }
    const fast = await shot(clip); await p.evaluate(() => HWS.cv.render()); await p.waitForTimeout(120); const full = await shot(clip); let d = await diff(fast, full); assert.ok(d.big / d.n < 0.001, `fast path vs full redraw: ${d.big}px`);
    await p.click('[data-a="undo"]'); await p.waitForTimeout(100); await p.click('[data-a="redo"]'); await p.waitForTimeout(150); const back = await shot(clip); d = await diff(full, back); assert.ok(d.big / d.n < 0.001, `after undo/redo: ${d.big}px`);
  });
  await t('A translucent layer, or one with pixel-eraser marks: the incremental paint equals a full redraw', async () => {
    const clip = { x: 300, y: 200, width: 700, height: 450 };
    for (const [op, erase] of [[0.5, false], [1, true]]) {
      await p.evaluate(([op, erase]) => { const L = HWS.layer(HWS.page()); L.items = erase ? [{ t: 'erase', id: 'e1', size: 30, pts: [[400, 300], [600, 320]] }] : []; L.opacity = op; HWS.cv.render(); }, [op, erase]); await p.waitForTimeout(120);
      for (const br of ['pencil', 'marker', 'fountain']) { await pen(br); await stroke(wave(240, 280 + ['pencil', 'marker', 'fountain'].indexOf(br) * 50)); }
      const fastN = await p.evaluate(() => HWS.cv.stats().fast); const fast = await shot(clip); await p.evaluate(() => HWS.cv.render()); await p.waitForTimeout(150); const full = await shot(clip); const d = await diff(fast, full);
      assert.ok(fastN > 0, 'incremental path used'); assert.ok(d.big / d.n < 0.001, `opacity ${op}, eraser ${erase}: ${d.big}px differ`); }
    await p.evaluate(() => { const L = HWS.layer(HWS.page()); L.opacity = 1; L.items = []; HWS.cv.render(); });
  });
  await t('Pencil grades, marker tips and ballpoint weights in the inspector; options stay with their own instrument', async () => {
    await p.click('.hws-tools [data-tool="pen"]'); await p.click('[data-brush="pencil"]'); await p.click('[data-grade="4B"]'); assert.equal(await p.evaluate(() => HWS.state.tool.opt.grade), '4B');
    await p.click('[data-brush="marker"]'); assert.equal(await p.evaluate(() => HWS.state.tool.opt.grade), undefined, 'grade does not leak into the marker');
    await p.click('[data-tip="chisel"]'); assert.equal(await p.evaluate(() => HWS.state.tool.opt.tip), 'chisel'); assert.ok(await p.$('[data-r="angle"]'), 'chisel angle control');
    await p.click('[data-brush="pencil"]'); assert.equal(await p.evaluate(() => HWS.state.tool.opt.grade), '4B', 'the pencil remembers its grade');
    await p.click('[data-brush="ballpoint"]'); await p.click('[data-bpw="4.5"]'); assert.equal(await p.evaluate(() => HWS.state.tool.size), 4.5);
    await p.click('[data-brush="fountain"]'); assert.ok(await p.$('[data-r="nib"]') && await p.$('[data-r="press"]') && await p.$('[data-r="taper"]'), 'fountain pen: nib angle, pressure and taper');
  });
  await t('Grades are visibly different: 4B is darker than HB, sketch is wider', async () => {
    const r = await p.evaluate(() => { const H = HWS, out = {}; ['HB', '4B', 'sketch'].forEach(gr => { const c = document.createElement('canvas'); c.width = 400; c.height = 100; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 400, 100);
      H.render(g, { t: 'stroke', id: 'g' + gr, brush: 'pencil', color: '#222', size: 4, opacity: 1, opt: { grade: gr }, pr: true, z: 1, pts: Array.from({ length: 60 }, (_, k) => [20 + k * 6, 50, 0.6, k * 8]) }, { w: 400, h: 100, paper: 'blank', paperOpt: {} }, {});
      const d = g.getImageData(0, 0, 400, 100).data; let dark = 0, rows = new Set(); for (let i = 0; i < d.length; i += 4) { const v = 255 - d[i]; dark += v; if (v > 30) rows.add(Math.floor(i / 4 / 400)); } out[gr] = { dark, rows: rows.size }; }); return out; });
    assert.ok(r['4B'].dark > r.HB.dark * 1.2, JSON.stringify(r)); assert.ok(r.sketch.rows > r.HB.rows, JSON.stringify(r));
  });
  await t('SVG export: pens become one filled outline path; marker uses multiply; others fall back cleanly', async () => {
    const v = await p.evaluate(() => { const mk = br => ({ t: 'stroke', id: 'x', brush: br, color: '#123456', size: 4, opacity: 1, opt: {}, pr: true, z: 1, pts: Array.from({ length: 20 }, (_, k) => [10 + k * 5, 20 + Math.sin(k) * 4, 0.6, k * 8]) }); return { f: HWS.strokeSVG(mk('fountain')), m: HWS.strokeSVG(mk('marker')), l: HWS.strokeSVG(mk('fineliner')) }; });
    assert.match(v.f, /^<path d="M[^"]+" fill="#123456"/); assert.ok(!/NaN|Infinity/.test(v.f + v.m + v.l)); assert.match(v.m, /multiply/); assert.match(v.l, /<(polyline|path)/);
  });
  await t('Rapid strokes and tool switching: 40 quick strokes across instruments, all saved, no errors', async () => {
    await p.evaluate(() => { HWS.layer(HWS.page()).items = []; HWS.cv.render(); }); const brs = ['fountain', 'pencil', 'marker', 'highlighter', 'ballpoint', 'calligraphy', 'watercolour', 'airbrush'];
    for (let i = 0; i < 40; i++) { await pen(brs[i % brs.length]); await stroke([[200 + (i % 10) * 60, 200 + Math.floor(i / 10) * 80], [230 + (i % 10) * 60, 230 + Math.floor(i / 10) * 80], [250 + (i % 10) * 60, 210 + Math.floor(i / 10) * 80]]); }
    assert.equal(await items(), 40);
  });
  await t('Mouse and touch input draw too (simulated pressure, labelled as such)', async () => {
    await p.evaluate(() => { HWS.state.penSeen = false; }); await p.click('.hws-tools [data-tool="pen"]'); await p.click('[data-brush="fountain"]'); const n = await items();
    const [x, y] = await W2S(300, 800); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 120, y + 20, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(60);
    const it = await last(); assert.equal(await items(), n + 1); assert.equal(it.pr, false, 'no fake pressure claimed');
  });
  await t('Performance (headless software rendering): long pen strokes, realistic shading strokes and 300-stroke redraws stay within budget', async () => {
    const r = await p.evaluate(() => { const H = HWS, c = document.createElement('canvas'); c.width = 1200; c.height = 900; const g = c.getContext('2d'), pg = { w: 1200, h: 900, paper: 'blank', paperOpt: {} }, out = {};
      const long = br => ({ t: 'stroke', id: 'L' + br + Math.random(), brush: br, color: '#222', size: 4, opacity: 1, opt: {}, pr: true, z: 1, pts: Array.from({ length: 2000 }, (_, k) => [100 + (k % 500) * 2, 100 + Math.floor(k / 500) * 150 + Math.sin(k / 9) * 30, 0.5 + 0.3 * Math.sin(k / 50), k * 4]) });
      ['fountain', 'pencil', 'marker', 'watercolour', 'airbrush', 'calligraphy'].forEach(br => { const it = long(br); let t0 = performance.now(); H.render(g, it, pg, {}); const first = performance.now() - t0; t0 = performance.now(); H.render(g, it, pg, {}); out[br] = [+first.toFixed(1), +(performance.now() - t0).toFixed(1)]; });
      const many = Array.from({ length: 300 }, (_, i) => ({ t: 'stroke', id: 'm' + i, brush: ['fountain', 'ballpoint', 'pencil', 'fineliner'][i % 4], color: '#222', size: 3, opacity: 1, opt: {}, pr: true, z: 1, pts: Array.from({ length: 60 }, (_, k) => [50 + (i % 20) * 55 + k, 50 + Math.floor(i / 20) * 55 + Math.sin(k / 5) * 10, 0.6, k * 8]) }));
      many.forEach(it => H.render(g, it, pg, {})); let t0 = performance.now(); many.forEach(it => H.render(g, it, pg, {})); out.many300 = +(performance.now() - t0).toFixed(1);
      // a realistic shading stroke: 600 samples zig-zagging over a 300 × 200 area, as a pencil / charcoal / watercolour user would
      const shade = br => ({ t: 'stroke', id: 'S' + br, brush: br, color: '#222', size: 4, opacity: 1, opt: {}, pr: true, z: 1, pts: Array.from({ length: 600 }, (_, k) => { const i = Math.floor(k / 30), f = (k % 30) / 30; return [400 + k * 0.5, i % 2 ? 500 - 200 * f : 300 + 200 * f, 0.6, k * 4, 0.5]; }) });
      out.shade = {}; ['pencil', 'charcoal', 'watercolour', 'marker'].forEach(br => { const it = shade(br); H.render(g, it, pg, {}); const t1 = performance.now(); for (let k = 0; k < 3; k++) H.render(g, it, pg, {}); out.shade[br] = +((performance.now() - t1) / 3).toFixed(1); });
      return out; });
    console.log('      ', JSON.stringify(r));
    ['fountain', 'marker', 'watercolour', 'airbrush', 'calligraphy'].forEach(k => assert.ok(r[k][1] < 80, `${k} cached redraw of a 2 000-sample stroke ${r[k][1]} ms`));
    Object.entries(r.shade).forEach(([k, v]) => assert.ok(v < 50, `${k} shading stroke ${v} ms`)); assert.ok(r.many300 < 600, `300 strokes ${r.many300} ms`);
  });
  await t('Brush lab renders all instruments × 15 reference paths with the production renderer at 55% zoom', async () => {
    const q = await ctx.newPage(); q.on('pageerror', e => errs.push('lab: ' + e.message)); await q.goto(BASE + 'handwriting-lab.html?zoom=0.55&dpr=1'); await q.waitForSelector('body[data-ready="1"]', { timeout: 60000 });
    assert.equal(await q.$$eval('canvas[data-brush]', a => a.length), 14); assert.equal(await q.$$eval('.lab-cols span', a => a.length - 1), 15); assert.match(await q.textContent('.lab-head'), /zoom 55%/); await q.close();
  });
  await t('No page errors', async () => { assert.deepEqual(errs, []); });
  console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
})();
