/* Algorithm Quest — program a robot. Blocks: Forward, Turn left, Turn right, Repeat n … End, and the conditional
   "If blocked: turn right, else forward". The program is parsed into a tree and executed one instruction at a time, with
   the running block highlighted; a crash stops on the exact block that caused it and the program stays editable, so
   every error is recoverable. Each maze is generated from a known solution (cells the solution visits are floor,
   everything else is wall), so every mission is guaranteed to be solvable within its block limit.
   A second mission type, "sort", teaches adjacent swaps (the step bubble sort repeats) against the minimum number of
   swaps — the number of inversions. */
(function () {
  'use strict';
  const { T, esc, colors, canvas, result, tween, still } = window.GSTUDIO.kit;
  const DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // right, down, left, up
  const NAME = { F: T('Forward', 'للأمام'), L: T('Turn left', 'انعطف يسارًا'), R: T('Turn right', 'انعطف يمينًا'), IF: T('If blocked: turn right, else forward', 'إن وُجد عائق: انعطف يمينًا، وإلا تقدّم'), REP: T('Repeat', 'كرّر'), END: T('End repeat', 'نهاية التكرار') };
  const tok = s => s.trim().split(/\s+/).reduce((a, w, i, arr) => { if (w === 'REP') a.push({ t: 'REP', n: +arr[i + 1] }); else if (!/^\d+$/.test(w)) a.push({ t: w }); return a; }, []);
  // parse tokens → tree; errors name the problem
  function parse(tokens) { let i = 0; const block = depth => { const out = []; while (i < tokens.length) { const k = tokens[i]; if (k.t === 'END') { if (!depth) throw new Error(T('“End repeat” without a matching “Repeat”.', '«نهاية التكرار» دون «كرّر».')); i++; return out; } i++; if (k.t === 'REP') { const at = i - 1; const body = block(depth + 1); out.push({ t: 'REP', n: k.n, body, at }); } else out.push({ t: k.t, at: i - 1 }); } if (depth) throw new Error(T('A “Repeat” is missing its “End repeat”.', '«كرّر» ينقصه «نهاية التكرار».')); return out; }; return block(0); }
  // the world from a solution: run it on an empty grid, mark visited cells as floor
  function build(M) { const prog = parse(tok(M.sol)); let [r, c, d] = M.start; const cells = [[r, c]]; const walk = list => list.forEach(n => { if (n.t === 'REP') for (let k = 0; k < n.n; k++) walk(n.body); else if (n.t === 'F') { r += DIR[d][0]; c += DIR[d][1]; cells.push([r, c]); } else if (n.t === 'L') d = (d + 3) % 4; else if (n.t === 'R') d = (d + 1) % 4; }); walk(prog);
    const minR = Math.min(...cells.map(x => x[0])) - 1, minC = Math.min(...cells.map(x => x[1])) - 1, maxR = Math.max(...cells.map(x => x[0])) + 1, maxC = Math.max(...cells.map(x => x[1])) + 1, H = maxR - minR + 1, W = maxC - minC + 1;
    const open = new Set(cells.map(([a, b]) => (a - minR) * 100 + (b - minC))), goal = cells[cells.length - 1], gems = (M.gems || []).map(i => cells[i]).map(([a, b]) => (a - minR) * 100 + (b - minC));
    return { W, H, open, start: [M.start[0] - minR, M.start[1] - minC, M.start[2]], goal: (goal[0] - minR) * 100 + (goal[1] - minC), gems }; }

  function play(stage, M, ctx) { return M.kind === 'sort' ? sortGame(stage, M, ctx) : gridGame(stage, M, ctx); }

  function gridGame(stage, M, ctx) {
    return new Promise(done => {
      const Wd = build(M); let prog = [], repN = 3, runs = 0, busy = false, finished = false, bot = null, hl = -1, crash = null, got = new Set(), trail = [];
      stage.innerHTML = `<div class="gp-q"><b>${esc(M.prompt)}</b><small>${T('Build a program from the blocks, then run it. Limit', 'ابنِ برنامجًا من الكتل ثم شغّله. الحد')}: <b>${M.limit}</b> ${T('blocks (End repeat is free)', 'كتل (نهاية التكرار مجانية)')}</small></div>
        <div class="gs-algo"><div class="gs-world"></div><div class="gs-prog"><div class="gs-palette" role="group" aria-label="${T('Blocks', 'الكتل')}">${(M.blocks || ['F', 'L', 'R']).map(b => b === 'REP' ? `<span class="gs-rep"><button type="button" class="gs-blk gs-blk--rep" data-add="REP">${NAME.REP} ×<b data-repn>${repN}</b></button><button type="button" class="gs-mini" data-repd="-1" aria-label="${T('fewer repeats', 'أقل')}">−</button><button type="button" class="gs-mini" data-repd="1" aria-label="${T('more repeats', 'أكثر')}">+</button></span><button type="button" class="gs-blk gs-blk--end" data-add="END">${NAME.END}</button>` : `<button type="button" class="gs-blk gs-blk--${b}" data-add="${b}">${NAME[b]}</button>`).join('')}</div>
          <ol class="gs-code" aria-label="${T('Your program — click a block to remove it', 'برنامجك — انقر كتلة لحذفها')}"></ol>
          <div class="gp-row"><button type="button" class="gp-btn" data-run>${T('Run', 'شغّل')} <span aria-hidden="true">▶</span></button><button type="button" class="gp-btn gp-btn--ghost" data-clear>${T('Clear', 'مسح')}</button><button type="button" class="gp-btn gp-btn--ghost" data-hint>${T('Hint', 'تلميح')}</button><button type="button" class="gp-btn gp-btn--ghost" data-give>${T('Show me', 'أرني')}</button></div></div></div>
        <p class="gp-explain gs-msg" hidden></p>`;
      const S = canvas(stage.querySelector('.gs-world'), 480, 360, T('The robot’s grid', 'شبكة الروبوت')), C = colors(stage), code = stage.querySelector('.gs-code'), msg = stage.querySelector('.gs-msg');
      const say = (h, c) => { msg.hidden = false; msg.innerHTML = h; msg.className = 'gp-explain gs-msg ' + (c || ''); };
      const cost = () => prog.filter(k => k.t !== 'END').length;
      function list() { let depth = 0; code.innerHTML = prog.map((k, i) => { if (k.t === 'END') depth = Math.max(0, depth - 1); const html = `<li style="--d:${depth}" class="${i === hl ? 'is-run' : ''}${crash && crash.at === i ? ' is-bad' : ''}"><button type="button" class="gs-blk gs-blk--${k.t === 'REP' ? 'rep' : k.t === 'END' ? 'end' : k.t}" data-del="${i}">${k.t === 'REP' ? `${NAME.REP} ×${k.n}` : NAME[k.t]}</button></li>`; if (k.t === 'REP') depth++; return html; }).join('') || `<li class="gs-empty">${T('Empty — add blocks from above.', 'فارغ — أضف كتلًا.')}</li>`;
        stage.querySelector('.gs-prog').dataset.cost = `${cost()} / ${M.limit}`; }
      function draw() {
        const g = S.g, cs = Math.min(440 / Wd.W, 320 / Wd.H), ox = (480 - cs * Wd.W) / 2, oy = (360 - cs * Wd.H) / 2;
        g.fillStyle = C.dark ? '#0b1224' : '#e9eff9'; g.fillRect(0, 0, 480, 360);
        for (let r = 0; r < Wd.H; r++) for (let c = 0; c < Wd.W; c++) { const k = r * 100 + c, x = ox + c * cs, y = oy + r * cs;
          if (Wd.open.has(k)) { g.fillStyle = C.dark ? ((r + c) % 2 ? '#1a2540' : '#1d2a48') : ((r + c) % 2 ? '#ffffff' : '#f5f8fd'); g.fillRect(x + 1, y + 1, cs - 2, cs - 2); }
          else { g.fillStyle = C.dark ? '#26304d' : '#c4d0e3'; g.fillRect(x + 1, y + 1, cs - 2, cs - 2); g.fillStyle = C.dark ? '#313d60' : '#d3ddeb'; g.fillRect(x + 1, y + 1, cs - 2, (cs - 2) * 0.3); } }
        trail.forEach(([r, c]) => { g.fillStyle = C.a1; g.globalAlpha = .18; g.fillRect(ox + c * cs + 4, oy + r * cs + 4, cs - 8, cs - 8); g.globalAlpha = 1; });
        const gr = Math.floor(Wd.goal / 100), gc = Wd.goal % 100; g.strokeStyle = C.ok; g.lineWidth = 3; g.beginPath(); g.arc(ox + gc * cs + cs / 2, oy + gr * cs + cs / 2, cs * .3, 0, 7); g.stroke(); g.beginPath(); g.arc(ox + gc * cs + cs / 2, oy + gr * cs + cs / 2, cs * .16, 0, 7); g.fillStyle = C.ok; g.fill();
        Wd.gems.forEach(k => { if (got.has(k)) return; const r = Math.floor(k / 100), c = k % 100, x = ox + c * cs + cs / 2, y = oy + r * cs + cs / 2, s = cs * .22; g.fillStyle = C.gold; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.closePath(); g.fill(); });
        const [br, bc, bd] = bot || Wd.start, x = ox + bc * cs + cs / 2, y = oy + br * cs + cs / 2; g.save(); g.translate(x, y); g.rotate(bd * Math.PI / 2);
        g.fillStyle = crash ? C.bad : C.a2; g.beginPath(); g.roundRect ? g.roundRect(-cs * .32, -cs * .3, cs * .64, cs * .6, cs * .14) : g.rect(-cs * .32, -cs * .3, cs * .64, cs * .6); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(cs * .14, -cs * .1, cs * .07, 0, 7); g.arc(cs * .14, cs * .1, cs * .07, 0, 7); g.fill(); g.fillStyle = C.a1; g.beginPath(); g.moveTo(cs * .36, 0); g.lineTo(cs * .26, -cs * .08); g.lineTo(cs * .26, cs * .08); g.fill(); g.restore();
      }
      S.redraw = draw; list(); draw();
      // the interpreter: returns the sequence of states (so the animation and the verdict use the same run)
      function exec() { const tree = parse(prog); let [r, c, d] = Wd.start; const steps = [], taken = new Set(); let n = 0, ended = false;
        const step = (node, f) => { if (ended) return; n++; if (n > 400) throw new Error(T('The program ran for more than 400 steps — is a Repeat count too large?', 'تجاوز البرنامج ٤٠٠ خطوة.'));
          if (f === 'F') { const nr = r + DIR[d][0], nc = c + DIR[d][1]; if (!Wd.open.has(nr * 100 + nc)) { steps.push({ r, c, d, at: node.at, bump: true }); ended = true; return; } r = nr; c = nc; if (Wd.gems.includes(r * 100 + c)) taken.add(r * 100 + c); }
          else if (f === 'L') d = (d + 3) % 4; else if (f === 'R') d = (d + 1) % 4;
          steps.push({ r, c, d, at: node.at }); if (r * 100 + c === Wd.goal && Wd.gems.every(k => taken.has(k))) ended = true; };
        const runList = list => { for (const node of list) { if (ended) return; if (node.t === 'REP') { for (let i = 0; i < node.n && !ended; i++) runList(node.body); } else if (node.t === 'IF') { const nr = r + DIR[d][0], nc = c + DIR[d][1]; step(node, Wd.open.has(nr * 100 + nc) ? 'F' : 'R'); } else step(node, node.t); } };
        runList(tree); return { steps, taken, at: [r, c], won: !steps.some(s => s.bump) && r * 100 + c === Wd.goal && Wd.gems.every(k => taken.has(k)) }; }
      async function run(show) {
        if (busy || (finished && !show)) return; msg.hidden = true; crash = null; let res; try { res = exec(); } catch (e) { say(esc(e.message), 'is-no'); return; }
        busy = true; runs++; got = new Set(); trail = [[Wd.start[0], Wd.start[1]]]; stage.querySelectorAll('.gs-prog button').forEach(b => { b.disabled = true; });
        const per = still() ? 0 : Math.max(90, Math.min(320, 2600 / Math.max(1, res.steps.length)));
        for (const s of res.steps) { hl = s.at; bot = [s.r, s.c, s.d]; if (!s.bump) trail.push([s.r, s.c]); if (Wd.gems.includes(s.r * 100 + s.c)) got.add(s.r * 100 + s.c); if (s.bump) crash = { at: s.at }; list(); draw(); if (per) await ctx.wait(per); if (ctx.gone()) return; }
        busy = false; hl = -1; stage.querySelectorAll('.gs-prog button').forEach(b => { b.disabled = finished; }); list(); draw();
        if (show) return;
        if (res.won && cost() <= M.limit) { finished = true; stage.querySelectorAll('.gs-prog button').forEach(b => { b.disabled = true; }); say(`<b>${T('Program complete!', 'اكتمل البرنامج!')}</b> ${M.why}`, 'is-ok'); return done(result(ctx, true, Math.max(0.5, 1 - 0.12 * (runs - 1)), M.concept, M.learned)); }
        if (res.won) return say(T(`It reaches the goal — but uses ${cost()} blocks; the limit is ${M.limit}. Can a Repeat replace the repeated part?`, 'يصل لكن يتجاوز الحد.'), 'is-no');
        const bump = res.steps.find(s => s.bump); say(bump ? T(`Crash at block ${bump.at + 1} (${NAME[prog[bump.at].t] || ''}): the robot walked into a wall. Edit that block and run again.`, 'اصطدام بجدار.') : !Wd.gems.every(k => res.taken.has(k)) && res.at[0] * 100 + res.at[1] === Wd.goal ? T('You reached the goal but missed a gem — collect every gem first.', 'فاتتك جوهرة.') : T('The program ended before the robot reached the goal.', 'انتهى البرنامج قبل الوصول.'), 'is-no');
      }
      stage.querySelector('.gs-prog').addEventListener('click', e => {
        if (busy || finished) return; const a = e.target.closest('[data-add]'), d = e.target.closest('[data-del]'), rd = e.target.closest('[data-repd]');
        if (rd) { repN = Math.max(2, Math.min(20, repN + +rd.dataset.repd)); stage.querySelector('[data-repn]').textContent = repN; return; }
        if (a) { prog.push(a.dataset.add === 'REP' ? { t: 'REP', n: repN } : { t: a.dataset.add }); crash = null; list(); return; }
        if (d) { prog.splice(+d.dataset.del, 1); crash = null; list(); setTimeout(() => { const n = code.querySelector(`[data-del="${Math.min(+d.dataset.del, prog.length - 1)}"]`); if (n) n.focus({ preventScroll: true }); }, 0); return; }
        if (e.target.closest('[data-run]')) return run(false);
        if (e.target.closest('[data-clear]')) { prog = []; crash = null; bot = null; trail = []; got = new Set(); list(); draw(); return; }
        if (e.target.closest('[data-hint]')) return say(M.hint);
        if (e.target.closest('[data-give]')) { finished = true; prog = tok(M.show || M.sol); list(); run(true).then(() => { say(`${T('One program that works', 'برنامج ينجح')}: <b>${esc(prog.map(k => k.t === 'REP' ? `${NAME.REP} ×${k.n}` : NAME[k.t]).join(' → '))}</b>. ${M.why}`); done(result(ctx, false, 0.2, M.concept, M.learned)); }); }
      });
      ctx.cleanup(() => S.destroy());
      stage.__gs = { load: s => { prog = tok(s); list(); }, exec: () => exec(), run };
    });
  }

  function sortGame(stage, M, ctx) {
    return new Promise(done => {
      const a = M.arr.slice(), inv = (() => { let n = 0; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i] > a[j]) n++; return n; })(); let swaps = 0, finished = false, flash = -1;
      stage.innerHTML = `<div class="gp-q"><b>${esc(M.prompt)}</b><small>${T('Click the gap between two neighbours to swap them. Smallest on the left.', 'انقر الفراغ بين متجاورين لتبديلهما.')}</small></div><div class="gs-sort" role="group" aria-label="${T('Bars to sort', 'أعمدة للترتيب')}"></div><div class="gs-eq" aria-live="polite"></div><p class="gp-explain gs-msg" hidden></p>`;
      const box = stage.querySelector('.gs-sort'), eqEl = stage.querySelector('.gs-eq'), msg = stage.querySelector('.gs-msg'), mx = Math.max(...a);
      const sorted = () => a.every((v, i) => !i || a[i - 1] <= v);
      function draw() { box.innerHTML = a.map((v, i) => `<div class="gs-bar${flash === i || flash === i - 1 ? ' is-swap' : ''}" style="--h:${(v / mx * 100).toFixed(1)}%"><b>${v}</b></div>${i < a.length - 1 ? `<button type="button" class="gs-gap${a[i] > a[i + 1] ? ' is-out' : ''}" data-sw="${i}" aria-label="${T('Swap', 'بدّل')} ${a[i]} ${T('and', 'و')} ${a[i + 1]}" ${finished ? 'disabled' : ''}>⇄</button>` : ''}`).join('');
        eqEl.innerHTML = `<b>${T('Swaps', 'التبديلات')}: ${swaps}</b><span>${T('Fewest possible', 'الأقل الممكن')}: ${inv} (${T('the number of out-of-order pairs', 'عدد الأزواج غير المرتبة')})</span>`; }
      draw();
      box.addEventListener('click', e => { const b = e.target.closest('[data-sw]'); if (!b || finished) return; const i = +b.dataset.sw; [a[i], a[i + 1]] = [a[i + 1], a[i]]; swaps++; flash = i + 1; draw(); const f = box.querySelector(`[data-sw="${i}"]`); if (f) f.focus({ preventScroll: true });
        if (sorted()) { finished = true; draw(); const best = swaps === inv; msg.hidden = false; msg.className = 'gp-explain gs-msg ' + (best ? 'is-ok' : ''); msg.innerHTML = `<b>${best ? T('Sorted with the fewest possible swaps!', 'رُتّبت بأقل عدد من التبديلات!') : T(`Sorted in ${swaps} swaps (the fewest possible is ${inv}).`, 'رُتّبت.')}</b> ${M.why}`; done(result(ctx, best, best ? 1 : Math.max(0.4, inv / swaps), M.concept, M.learned)); } });
      stage.__gs = { swap: i => box.querySelector(`[data-sw="${i}"]`).click(), state: () => ({ a: a.slice(), swaps, inv }) };
    });
  }
  window.GSTUDIO.register('algo', { play, build, parse, tok });
})();
