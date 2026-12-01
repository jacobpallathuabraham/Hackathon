/* ERLY Learning Studio v49 — Algebra you can hold.
     algebra-tiles   Algebra Tiles Studio: build expressions from x², x and unit tiles (positive and negative), make zero
                     pairs, group like terms; EXPAND brackets with an animated area model; FACTORISE by finding the
                     rectangle a quadratic's tiles can form. The expression is always computed from the tiles. */
(function () {
  'use strict';
  const LS = window.LS, T = LS.T, D = LS.exp.DEFS, K = LS.kit, MX = LS.MX, C = MX.C, IL = LS.inline;
  const q = (id, prompt, options, answer, explain) => ({ id, type: 'mcq', difficulty: 1, prompt, options, answer, explain });
  const KINDS = { x2: { w: 64, h: 64, lab: 'x²', col: '#60a5fa' }, x: { w: 64, h: 18, lab: 'x', col: '#34d399' }, u: { w: 18, h: 18, lab: '1', col: '#fbbf24' } };
  const NEG = '#f87171';
  // an expression a x² + b x + c written the way a teacher would (no "+ −", no "1x", zeros left out)
  const expr = (a, b, c) => { const t = []; const add = (k, s) => { if (!k) return; const sg = k < 0 ? '−' : '+', m = Math.abs(k); t.push([sg, (m === 1 && s ? '' : m) + s]); }; add(a, 'x²'); add(b, 'x'); add(c, ''); if (!t.length) return '0'; return t.map(([sg, v], i) => (i ? ` ${sg} ` : sg === '−' ? '−' : '') + v).join(''); };
  const lin = (p, q2) => (p === 1 ? 'x' : p + 'x') + (q2 ? (q2 > 0 ? ' + ' : ' − ') + Math.abs(q2) : '');
  const FACT = [[1, 5, 6], [1, 7, 12], [1, 1, -6], [1, -1, -12], [1, 3, -10], [1, -7, 10], [1, 6, 9], [1, 2, -8], [1, 0, -9], [1, -2, -15], [2, 5, 3], [2, 7, 6], [3, 5, -2], [2, -1, -6], [4, 4, -3], [6, 7, 2]]; // ax² + bx + c with integer factors (v49b: non-monic targets too)

  D['algebra-tiles'] = { wide: true,
    intro: 'Algebra tiles turn symbols into objects. A **big square** is x² (side x by x), a **long strip** is x (x by 1), a **small square** is 1. Red tiles are **negative**.\n\nBuild an expression, then watch what the algebra **does**: a positive and a negative tile of the same kind make a **zero pair**; like tiles **group** together; brackets **expand** into a rectangle of tiles — and **factorising** is finding that rectangle again.',
    predict: { q: 'On the workspace: 3 green x strips and 3 red x strips. Their total value is…', options: ['6x', '0', '3x', '−3x'] },
    explore: '- **Build**: add 2 x², 3x and 4 units, then add 2 red units. Press **Make zero pairs**: what disappears, and does the expression change?\n- **Expand**: set (x + 2)(x + 3). Count the tiles in the rectangle — then check the expression.\n- **Factorise**: find the two brackets whose rectangle is x² + 7x + 12.',
    explain: 'A tile and its opposite cancel: **x + (−x) = 0** — removing a zero pair never changes the value, which is why simplifying is allowed. Only **like** tiles combine (an x strip is not a unit square), so 2x + 3 cannot become 5x.\n\nMultiplying two brackets is finding the **area of a rectangle** whose sides are the brackets: (x + 2)(x + 3) has an x² corner, 3x and 2x strips and 2 × 3 = 6 units — **x² + 5x + 6**. Factorising runs it backwards: arrange the tiles of x² + bx + c into a rectangle; its sides are the factors, which needs two numbers that **multiply to c** and **add to b**.',
    apply: [q('x-ag1', 'Simplify 4x + 3 − 2x − 5.', ['2x − 2', '2x + 8', '6x − 2', '−2x − 2'], 0, '4x − 2x = 2x and 3 − 5 = −2.'),
      q('x-ag2', 'Expand (x + 4)(x − 1).', ['x² + 3x − 4', 'x² − 4', 'x² + 5x + 4', 'x² − 3x − 4'], 0, 'x² − x + 4x − 4 = x² + 3x − 4.'),
      q('x-ag3', 'Factorise x² + 7x + 10.', ['(x + 2)(x + 5)', '(x + 1)(x + 10)', '(x + 3)(x + 4)', '(x − 2)(x − 5)'], 0, '2 × 5 = 10 and 2 + 5 = 7.')],
    summary: ['A positive and a negative tile of the same kind form a zero pair: together they are 0.', 'Only like terms combine.', 'Expanding brackets = the area of a rectangle; factorising = finding the rectangle.'],
    connect: [{ label: 'Equation Balance Studio', href: '#/exp/equation-balance' }, { label: 'Quadratic functions chapter', href: '#/chapter/m-quadratics' }],
    simplified: 'Tiles model whole-number coefficients; x is drawn as a fixed length that is deliberately not a whole number of units.',
    build(host, c) {
      const st = { mode: 'build', p: 1, q: 2, r: 1, s: 3, tgt: 1, fp: 1, fq: 1, fa: 1, fb: 1 }; let tiles = [], uid = 0; const grow = K.spring(1, 5);
      const ctl = K.controls(host, [{ k: 'chips', id: 'mode', label: T('Studio', 'الاستوديو'), opts: [['build', T('Build & simplify', 'ابنِ وبسّط')], ['expand', T('Expand brackets', 'فك الأقواس')], ['factor', T('Factorise', 'حلّل')]], val: 'build' }], (id, v) => { st.mode = v; show(); c.onChange(); });
      // ---------- build & simplify: draggable tiles on a workspace ----------
      const wsWrap = document.createElement('div'); wsWrap.className = 'atl-ws'; host.appendChild(wsWrap);
      wsWrap.innerHTML = `<div class="atl-pal" role="group" aria-label="${T('Add a tile', 'أضف قطعة')}">${['x2', 'x', 'u'].map(k => ['+', '−'].map(sg => `<button type="button" class="atl-pal__b" data-add="${sg}${k}" aria-label="${T('Add', 'أضف')} ${sg === '+' ? '' : T('negative', 'سالب')} ${KINDS[k].lab}"><i class="atl-tile atl-tile--${k}${sg === '−' ? ' is-neg' : ''}"></i>${sg}${KINDS[k].lab}</button>`).join('')).join('')}
        <span class="atl-pal__sp"></span><button type="button" class="ls-btn ls-btn--sm" data-zp>${T('Make zero pairs', 'كوّن أزواجاً صفرية')}</button><button type="button" class="ls-btn ls-btn--sm" data-grp>${T('Group like terms', 'اجمع الحدود المتشابهة')}</button><button type="button" class="ls-btn ls-btn--sm ls-btn--quiet" data-clr>${T('Clear', 'امسح')}</button></div>
        <div class="atl-board" role="application" aria-label="${T('Tile workspace: drag tiles; Delete removes the focused tile', 'مساحة القطع')}"></div><p class="atl-expr" aria-live="polite"></p>`;
      const board = wsWrap.querySelector('.atl-board'), exEl = wsWrap.querySelector('.atl-expr');
      const tot = () => tiles.reduce((a, t) => { a[t.k] += t.s; return a; }, { x2: 0, x: 0, u: 0 });
      const cnt = () => tiles.reduce((a, t) => { a[(t.s > 0 ? '+' : '−') + t.k] = (a[(t.s > 0 ? '+' : '−') + t.k] || 0) + 1; return a; }, {});
      const place = t => { t.el.style.transform = `translate(${t.x}px, ${t.y}px)`; };
      const free = (k) => { const W = board.clientWidth || 600, H = board.clientHeight || 300, d = KINDS[k]; for (let n = 0; n < 400; n++) { const x = 12 + Math.random() * Math.max(10, W - d.w - 24), y = 12 + Math.random() * Math.max(10, H - d.h - 24); if (!tiles.some(o => x < o.x + KINDS[o.k].w + 6 && o.x < x + d.w + 6 && y < o.y + KINDS[o.k].h + 6 && o.y < y + d.h + 6)) return [x, y]; } return [12, 12]; };
      const add = (k, s, at) => { const el = document.createElement('div'); el.className = `atl-tile atl-tile--${k}${s < 0 ? ' is-neg' : ''} is-new`; el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', `${s < 0 ? T('negative', 'سالب') + ' ' : ''}${KINDS[k].lab}`); el.textContent = (s < 0 ? '−' : '') + KINDS[k].lab;
        const [x, y] = at || free(k), t = { id: ++uid, k, s, x, y, el }; tiles.push(t); board.appendChild(el); place(t); requestAnimationFrame(() => el.classList.remove('is-new')); upd(); return t; };
      const remove = t => { tiles = tiles.filter(o => o !== t); t.el.classList.add('is-gone'); setTimeout(() => t.el.remove(), K.reduced() ? 0 : 420); };
      const upd = () => { const a = tot(), n = cnt(); exEl.innerHTML = `${MX.eq([[expr(a.x2, a.x, a.u), 'model']])}<span class="mx-eq__k">${T('on the board', 'على اللوحة')}: ${Object.entries(n).map(([k, v]) => `${v} × ${k[0]}${KINDS[k.slice(1)].lab}`).join(' · ') || T('nothing yet', 'لا شيء')}</span>`; c.onChange && c.onChange(); };
      // dragging (pointer) and keyboard (arrows move, Delete removes)
      let drag = null;
      board.addEventListener('pointerdown', e => { const el = e.target.closest('.atl-tile'); if (!el) return; const t = tiles.find(o => o.el === el); if (!t) return; drag = { t, ox: e.clientX - t.x, oy: e.clientY - t.y }; el.setPointerCapture(e.pointerId); el.classList.add('is-drag'); e.preventDefault(); });
      board.addEventListener('pointermove', e => { if (!drag) return; const W = board.clientWidth, H = board.clientHeight, d = KINDS[drag.t.k]; drag.t.x = K.clamp(e.clientX - drag.ox, 0, W - d.w); drag.t.y = K.clamp(e.clientY - drag.oy, 0, H - d.h); place(drag.t); });
      const endDrag = () => { if (!drag) return; drag.t.el.classList.remove('is-drag'); const t = drag.t; drag = null; // dropped onto its opposite: a zero pair, removed together
        const o = tiles.find(u => u !== t && u.k === t.k && u.s === -t.s && Math.abs(u.x - t.x) < 26 && Math.abs(u.y - t.y) < 26); if (o) { LS.announce && LS.announce(T('Zero pair: they cancel.', 'زوج صفري')); remove(t); remove(o); upd(); } };
      board.addEventListener('pointerup', endDrag); board.addEventListener('pointercancel', endDrag);
      board.addEventListener('keydown', e => { const el = e.target.closest('.atl-tile'); if (!el) return; const t = tiles.find(o => o.el === el); if (!t) return; const m = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[e.key];
        if (m) { e.preventDefault(); t.x = K.clamp(t.x + m[0], 0, board.clientWidth - KINDS[t.k].w); t.y = K.clamp(t.y + m[1], 0, board.clientHeight - KINDS[t.k].h); place(t); } if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(t); upd(); } });
      const zeroPairs = () => { let n = 0; ['x2', 'x', 'u'].forEach(k => { const P = tiles.filter(t => t.k === k && t.s > 0), N = tiles.filter(t => t.k === k && t.s < 0); for (let i = 0; i < Math.min(P.length, N.length); i++) { const a = P[i], b = N[i]; b.x = a.x + 8; b.y = a.y + 8; place(b); a.el.classList.add('is-pair'); b.el.classList.add('is-pair'); n++; setTimeout(() => { remove(a); remove(b); upd(); }, K.reduced() ? 0 : 520); } }); return n; };
      const group = () => { let y = 12; ['x2', 'x', 'u'].forEach(k => [1, -1].forEach(s => { const g = tiles.filter(t => t.k === k && t.s === s); if (!g.length) return; let x = 12; const d = KINDS[k]; g.forEach(t => { if (x + d.w > board.clientWidth - 8) { x = 12; y += d.h + 8; } t.x = x; t.y = y; place(t); x += d.w + 8; }); y += d.h + 14; })); };
      wsWrap.addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (b) { const v = b.dataset.add; add(v.slice(1), v[0] === '+' ? 1 : -1); return; }
        if (e.target.closest('[data-zp]')) { const n = zeroPairs(); LS.announce && LS.announce(n ? T(`${n} zero pair(s) removed — the value did not change.`, 'أزيلت أزواج صفرية') : T('No zero pairs to remove.', 'لا أزواج صفرية')); }
        if (e.target.closest('[data-grp]')) group(); if (e.target.closest('[data-clr]')) { tiles.slice().forEach(remove); upd(); } });
      // ---------- expand / factorise: the area model on a canvas ----------
      const cvWrap = document.createElement('div'); host.appendChild(cvWrap); const S = K.stage(cvWrap, 800, 420, 'mx-stage');
      const eCtl = K.controls(cvWrap, [{ k: 'range', id: 'p', label: T('First bracket: x coefficient', 'القوس الأول: معامل x'), min: 1, max: 2, step: 1, val: 1 }, { k: 'range', id: 'q', label: T('First bracket: number', 'القوس الأول: العدد'), min: -5, max: 5, step: 1, val: 2 }, { k: 'range', id: 'r', label: T('Second bracket: x coefficient', 'القوس الثاني: معامل x'), min: 1, max: 2, step: 1, val: 1 }, { k: 'range', id: 's', label: T('Second bracket: number', 'القوس الثاني: العدد'), min: -5, max: 5, step: 1, val: 3 }], (id, v) => { st[id] = v; grow.v = 0; grow.t = 1; M.kick(); c.onChange(); });
      const fCtl = K.controls(cvWrap, [{ k: 'btn', id: 'next', label: T('New quadratic', 'معادلة جديدة'), accent: true }, { k: 'range', id: 'fa', label: T('First bracket: x-coefficient', 'القوس الأول: معامل x'), min: 1, max: 6, step: 1, val: 1 }, { k: 'range', id: 'fp', label: T('First bracket: number', 'القوس الأول: العدد'), min: -12, max: 12, step: 1, val: 1 }, { k: 'range', id: 'fb', label: T('Second bracket: x-coefficient', 'القوس الثاني: معامل x'), min: 1, max: 6, step: 1, val: 1 }, { k: 'range', id: 'fq', label: T('Second bracket: number', 'القوس الثاني: العدد'), min: -12, max: 12, step: 1, val: 1 }], (id, v) => { if (id === 'next') { st.tgt = (st.tgt + 1) % FACT.length; } else st[id] = v; grow.v = 0; grow.t = 1; M.kick(); c.onChange(); });
      const read = document.createElement('p'); read.className = 'kx-read'; read.setAttribute('aria-live', 'polite'); cvWrap.appendChild(read);
      const XL = 112, UL = 26; // the x length is deliberately not a whole number of units
      const fOk = () => { const [A2, b, cc] = FACT[st.tgt]; return st.fa * st.fb === A2 && st.fa * st.fq + st.fb * st.fp === b && st.fp * st.fq === cc; };
      const area = (G, x0, y0, A, Bv, frac) => { // A = [px, qx] rows, Bv = [rx, sx] columns: draw the rectangle cell by cell (frac 0..1 animates)
        const cols = [], rows = []; for (let i = 0; i < Bv[0]; i++) cols.push(['x', 1]); for (let i = 0; i < Math.abs(Bv[1]); i++) cols.push(['u', Math.sign(Bv[1])]); for (let i = 0; i < A[0]; i++) rows.push(['x', 1]); for (let i = 0; i < Math.abs(A[1]); i++) rows.push(['u', Math.sign(A[1])]);
        const len = k => (k === 'x' ? XL : UL); let yy = y0, k = 0; const total = rows.length * cols.length;
        // the bracket lengths along the edges
        let xx = x0; cols.forEach(([ck, cs]) => { G.fillStyle = cs < 0 ? NEG : (ck === 'x' ? C.ok : C.y); G.globalAlpha = 0.85; G.fillRect(xx, y0 - 22, len(ck) - 2, 14); xx += len(ck); }); G.globalAlpha = 1;
        rows.forEach(([rk, rs]) => { G.fillStyle = rs < 0 ? NEG : (rk === 'x' ? C.ok : C.y); G.globalAlpha = 0.85; G.fillRect(x0 - 22, yy, 14, len(rk) - 2); G.globalAlpha = 1; let xc = x0;
          cols.forEach(([ck, cs]) => { const kind = rk === 'x' && ck === 'x' ? 'x2' : rk === 'u' && ck === 'u' ? 'u' : 'x', sg = rs * cs, w = len(ck) - 2, h = len(rk) - 2, on = (k + 1) / total <= frac + 1e-9;
            if (on) { G.fillStyle = sg < 0 ? NEG : KINDS[kind].col; G.globalAlpha = 0.9; G.fillRect(xc, yy, w, h); G.globalAlpha = 1; if (w > 20 && h > 14) MX.text(G, (sg < 0 ? '−' : '') + KINDS[kind].lab, xc + w / 2, yy + h / 2 + 4, { a: 'center', s: 11, w: 700, c: '#0b1020' }); }
            else { G.strokeStyle = 'rgba(200,210,255,.25)'; G.strokeRect(xc + 0.5, yy + 0.5, w, h); } xc += len(ck); k++; }); yy += len(rk); });
        return { w: cols.reduce((a, [ck]) => a + len(ck), 0), h: rows.reduce((a, [rk]) => a + len(rk), 0) }; };
      const M = K.motor(c, cvWrap, () => { const G = S.g; MX.lab(G, 800, 420, 'rgba(52,211,153,.14)');
        if (st.mode === 'expand') { const a = st.p * st.r, b = st.p * st.s + st.q * st.r, cc = st.q * st.s;
          MX.text(G, `(${lin(st.p, st.q)})(${lin(st.r, st.s)})`, 60, 40, { s: 20, w: 700, c: C.ink });
          area(G, 90, 90, [st.p, st.q], [st.r, st.s], grow.v);
          const terms = [`${st.p * st.r === 1 ? '' : st.p * st.r}x²`, `${expr(0, st.p * st.s, 0)}`, `${expr(0, st.q * st.r, 0)}`, `${expr(0, 0, st.q * st.s)}`];
          MX.text(G, T('rectangle = ', 'المستطيل = ') + terms.join(' + ').replace(/\+ −/g, '− ').replace(/\+ 0/g, ''), 470, 120, { s: 14, c: C.muted });
          MX.text(G, '= ' + expr(a, b, cc), 470, 150, { s: 20, w: 700, c: C.model });
          read.innerHTML = IL(`(${lin(st.p, st.q)})(${lin(st.r, st.s)}): **${a}** x² tile${a > 1 ? 's' : ''}, x strips ${st.p * st.s} + ${st.q * st.r} = **${b}**, units ${st.q} × ${st.s} = **${cc}** → **${expr(a, b, cc)}**.`); }
        if (st.mode === 'factor') { const [A2, b, cc] = FACT[st.tgt], fa = st.fa, fb = st.fb, ok = fOk(), mine = expr(fa * fb, fa * st.fq + fb * st.fp, st.fp * st.fq), br = `(${lin(fa, st.fp)})(${lin(fb, st.fq)})`;
          MX.text(G, T('Factorise ', 'حلّل ') + expr(A2, b, cc), 60, 40, { s: 20, w: 700, c: C.ink }); MX.text(G, `${br} = ${mine}`, 60, 70, { s: 15, c: ok ? C.ok : C.muted, w: 650 });
          area(G, 90, 110, [fa, st.fp], [fb, st.fq], grow.v);
          MX.text(G, ok ? T('✓ The tiles form the rectangle: factorised!', '✓ تم التحليل!') : A2 === 1 ? `${T('need: multiply to', 'المطلوب: حاصل ضرب')} ${cc}, ${T('add to', 'مجموع')} ${b}` : `${T('need', 'المطلوب')}: ${T('x-coefficients multiply to', 'حاصل ضرب معاملات x')} ${A2}`, 470, 120, { s: 15, w: 700, c: ok ? C.ok : C.y });
          if (A2 !== 1 && !ok) MX.text(G, `${T('numbers multiply to', 'حاصل ضرب العددين')} ${cc}; ${T('the two x-terms add to', 'مجموع حدّي x')} ${b}x`, 470, 144, { s: 13, w: 650, c: C.y });
          MX.text(G, `${T('yours', 'لديك')}: x² ${T('tiles', 'بلاطات')} ${fa} × ${fb} = ${fa * fb} · ${T('units', 'الوحدات')} ${st.fp} × ${st.fq} = ${st.fp * st.fq}`, 470, 176, { s: 12.5, c: C.muted }); MX.text(G, `x ${T('tiles', 'بلاطات')}: ${fa} × ${st.fq} + ${fb} × ${st.fp} = ${fa * st.fq + fb * st.fp}`, 470, 196, { s: 12.5, c: C.muted });
          read.innerHTML = IL(ok ? `**${expr(A2, b, cc)} = ${br}** — ${A2 === 1 ? `two numbers that multiply to ${cc} and add to ${b}` : `the x² tiles make ${fa} × ${fb}, the units ${st.fp} × ${st.fq}, and the two strips of x tiles add to ${b}x`}.` : A2 === 1 ? `Look for two numbers that multiply to **${cc}** and add to **${b}**. Your rectangle gives ${mine}.` : `With ${A2}x² the brackets need x-coefficients that multiply to **${A2}**, numbers that multiply to **${cc}**, and the two cross-products (outer + inner) must add to **${b}**. Your rectangle gives ${mine}.`); }
      }).add(grow);
      const show = () => { wsWrap.hidden = st.mode !== 'build'; cvWrap.hidden = st.mode === 'build'; eCtl.box.hidden = st.mode !== 'expand'; fCtl.box.hidden = st.mode !== 'factor'; grow.v = 0; grow.t = 1; if (st.mode !== 'build') M.kick(); };
      // a first expression on the board
      const seed = () => { [['x2', 1], ['x2', 1], ['x', 1], ['x', 1], ['x', 1], ['x', -1], ['u', 1], ['u', 1], ['u', 1], ['u', 1], ['u', -1]].forEach(([k, s]) => add(k, s)); };
      requestAnimationFrame(() => { seed(); show(); });
      MX.guide(host, [{ k: 'discover', t: 'Every tile has a value: x², x or 1, and red means negative. What is the value of the board right now?' },
        { k: 'experiment', t: 'Drag a red unit onto a yellow unit — or press **Make zero pairs** — and watch the expression.', act: () => { const n = zeroPairs(); if (!n) LS.announce && LS.announce(T('No zero pairs on the board.', 'لا أزواج صفرية')); }, actLabel: T('Make zero pairs', 'كوّن أزواجاً') },
        { k: 'observe', t: 'Zero pairs vanish but the expression **does not change**: x + (−x) = 0. And x strips never merge with unit squares.' },
        { k: 'understand', t: 'Multiplying brackets builds a **rectangle**: its sides are the brackets and its tiles are the expanded terms.', act: () => { ctl.set('mode', 'expand'); st.mode = 'expand'; show(); }, actLabel: T('Show expanding', 'أرني الفك') },
        { k: 'apply', t: 'Factorise **x² + 7x + 12**: find the rectangle. Which two numbers multiply to 12 and add to 7?', act: () => { ctl.set('mode', 'factor'); st.mode = 'factor'; st.tgt = 1; show(); }, actLabel: T('Try it', 'جرّب') }]);
      return { destroy() { S.destroy(); }, reset() { tiles.slice().forEach(t => t.el.remove()); tiles = []; Object.assign(st, { mode: 'build', p: 1, q: 2, r: 1, s: 3, tgt: 1, fp: 1, fq: 1, fa: 1, fb: 1 }); ctl.reset(); eCtl.reset(); fCtl.reset(); seed(); show(); },
        observe() { const a = tot(); return { text: st.mode === 'build' ? `The board shows **${expr(a.x2, a.x, a.u)}** (${tiles.length} tiles).` : st.mode === 'expand' ? `(${lin(st.p, st.q)})(${lin(st.r, st.s)}) = **${expr(st.p * st.r, st.p * st.s + st.q * st.r, st.q * st.s)}**.` : `Factorising ${expr(...FACT[st.tgt])}.`, predOk: p => p === 1 }; },
        _state: () => { const a = tot(); return { mode: st.mode, tiles: tiles.length, value: a, expr: expr(a.x2, a.x, a.u), expand: expr(st.p * st.r, st.p * st.s + st.q * st.r, st.q * st.s), factorOk: fOk(), target: FACT[st.tgt], st: Object.assign({}, st) }; },
        _add: (k, s) => add(k, s), _zero: () => zeroPairs(), _group: () => group() };
    }
  };
})();
