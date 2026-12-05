/* ERLY Arcade (v55) — artwork for the skill areas, the science subjects and the hero universe's no-WebGL fallback.
   Every motif draws what you actually do in that area's games (a passage with the evidence highlighted, word parts
   joining, pads lighting in order, a Tower Shift move…). Colours come from CSS: currentColor is the area tone,
   .m-s is a soft fill, .m-l a line, .m-h the highlight. Hand-drawn SVG: no images, no network, scales to any size. */
(function () {
  'use strict';
  const lines = (x, y0, n, gap, lens) => Array.from({ length: n }, (_, i) => `<path class="m-l m-thin" d="M${x} ${y0 + i * gap}h${lens[i % lens.length]}"/>`).join('');
  const AREA = {
    // Read & Reason / Sentence Flow: a passage, the sentence that answers the question highlighted, a lens reading it
    reading: `<svg viewBox="0 0 240 160"><rect class="m-s" x="44" y="16" width="118" height="130" rx="8"/><rect class="m-h m-pulse" x="54" y="66" width="86" height="11" rx="3"/>${lines(58, 34, 9, 12, [86, 72, 90, 64, 80, 88, 58, 76, 70])}<g class="m-drift"><circle class="m-l m-bold" cx="164" cy="86" r="24"/><path class="m-l m-bold" d="M181 103l22 22"/><path class="m-l" d="M152 78a14 14 0 0 1 14-6"/></g></svg>`,
    // Word Builder: morphemes snapping together into one word
    vocab: `<svg viewBox="0 0 240 160"><g class="m-snap"><rect class="m-s" x="22" y="58" width="58" height="42" rx="9"/><text x="51" y="85">trans</text></g><rect class="m-f" x="90" y="58" width="58" height="42" rx="9"/><text class="m-ink" x="119" y="85">port</text><g class="m-snap m-snap--r"><rect class="m-s" x="158" y="58" width="58" height="42" rx="9"/><text x="187" y="85">able</text></g><path class="m-l m-dash" d="M40 124h160"/><text class="m-cap" x="120" y="140">carry · across · able to be</text><path class="m-l m-thin" d="M51 46v-10h136v10"/></svg>`,
    // Glow Sequence / Chunk It: a grid of pads lighting in order, the order traced as a path
    memory: `<svg viewBox="0 0 240 160">${[0, 1, 2].map(r => [0, 1, 2].map(c => `<rect class="m-s${[[0, 0], [1, 1], [2, 0], [2, 2]].some(([a, b]) => a === r && b === c) ? ' m-lit' : ''}" style="--d:${[[0, 0], [1, 1], [2, 0], [2, 2]].findIndex(([a, b]) => a === r && b === c)}" x="${62 + c * 40}" y="${20 + r * 40}" width="32" height="32" rx="8"/>`).join('')).join('')}<path class="m-l m-trace" d="M78 36 118 76 78 116 158 116"/><text class="m-cap" x="120" y="152">472 · 819 · 35</text></svg>`,
    // Plan It: tasks on a timeline, each after what it needs
    planning: `<svg viewBox="0 0 240 160"><path class="m-l m-thin" d="M24 128h192"/>${[0, 1, 2, 3].map(i => `<g class="m-step" style="--d:${i}"><rect class="m-s${i === 3 ? ' m-f' : ''}" x="${26 + i * 48}" y="${92 - i * 22}" width="44" height="24" rx="6"/><path class="m-l m-thin" d="M${34 + i * 48} ${104 - i * 22}h${i === 3 ? 0 : 22}"/><circle class="m-dot" cx="${48 + i * 48}" cy="128" r="4"/></g>`).join('')}<path class="m-l m-arrow" d="M70 92c8-14 14-18 22-18M118 70c8-14 14-18 22-18M166 48c8-14 14-18 22-18"/><path class="m-l m-bold" d="M198 26l6 6 12-12"/></svg>`,
    // Switch!: the rule word flips between SHAPE and COLOUR; the same item is judged two ways
    attention: `<svg viewBox="0 0 240 160"><rect class="m-s" x="70" y="18" width="100" height="26" rx="13"/><g class="m-flip"><text x="120" y="36">SHAPE</text><text class="m-alt" x="120" y="36">COLOUR</text></g><circle class="m-f" cx="72" cy="96" r="26"/><rect class="m-s m-l" x="142" y="70" width="52" height="52" rx="6"/><path class="m-l m-thin" d="M106 96h28m-6-6 6 6-6 6"/><rect class="m-l m-thin" x="40" y="134" width="54" height="16" rx="8"/><rect class="m-l m-thin" x="146" y="134" width="54" height="16" rx="8"/><text class="m-cap" x="67" y="146">F</text><text class="m-cap" x="173" y="146">J</text></svg>`,
    // Listen & Tap: an instruction heard, then the shapes it names tapped in order
    listening: `<svg viewBox="0 0 240 160"><circle class="m-f" cx="40" cy="80" r="10"/>${[22, 36, 50].map((r, i) => `<path class="m-l m-wave" style="--d:${i}" d="M${40 + r * 0.7} ${80 - r * 0.7}a${r} ${r} 0 0 1 0 ${r * 1.4}"/>`).join('')}<circle class="m-s" cx="130" cy="48" r="18"/><rect class="m-s" x="168" y="30" width="36" height="36" rx="6"/><path class="m-s" d="M130 96l22 38h-44z"/><circle class="m-f m-tap" cx="186" cy="114" r="18"/><text class="m-cap m-ink" x="186" y="118">1</text><text class="m-cap" x="130" y="52">2</text></svg>`,
    // Story Spark: a line of writing that ends in a spark, the three spark words above it
    writing: `<svg viewBox="0 0 240 160"><rect class="m-s" x="20" y="18" width="58" height="22" rx="11"/><text class="m-cap" x="49" y="33">lantern</text><rect class="m-s" x="88" y="18" width="58" height="22" rx="11"/><text class="m-cap" x="117" y="33">storm</text><rect class="m-s" x="156" y="18" width="62" height="22" rx="11"/><text class="m-cap" x="187" y="33">promise</text><path class="m-l m-bold m-write" d="M26 112c14-26 26-26 30-6s10 24 22 0 20-28 30-4 16 22 30 0 18-24 28-6"/><path class="m-l m-thin" d="M26 132h170"/><g class="m-spark"><path class="m-f" d="M200 92l5 12 12 5-12 5-5 12-5-12-12-5 12-5z"/></g></svg>`,
    // Rotate 3D: one block shape and the same shape turned (or its mirror), the turn drawn between them
    spatial: `<svg viewBox="0 0 240 160">${['M34 100l26-15 26 15v30l-26 15-26-15z', 'M60 85l26-15 26 15-26 15z'].map(d => `<path class="m-s m-l" d="${d}"/>`).join('')}<path class="m-f" d="M34 100l26 15 26-15-26-15z"/><path class="m-l m-thin" d="M60 115v30"/><g class="m-turn"><path class="m-s m-l" d="M146 74l26-15 26 15v30l-26 15-26-15z"/><path class="m-s m-l" d="M172 119l26-15 26 15-26 15z"/><path class="m-f" d="M146 74l26 15 26-15-26-15z"/><path class="m-l m-thin" d="M172 89v30"/></g><path class="m-l m-arrow" d="M96 52c18-22 44-22 58-4"/><path class="m-l m-dash" d="M126 70v80"/></svg>`,
    // Pattern Seeker: a growing sequence — the next term is the question
    pattern: `<svg viewBox="0 0 240 160"><circle class="m-f" cx="30" cy="80" r="7"/>${[[62, 70], [62, 90]].map(([x, y]) => `<circle class="m-f" cx="${x}" cy="${y}" r="7"/>`).join('')}${[[96, 70], [114, 70], [96, 90], [114, 90]].map(([x, y]) => `<circle class="m-f" cx="${x}" cy="${y}" r="7"/>`).join('')}${[0, 1, 2, 3].map(r => [0, 1].map(c => `<circle class="m-f" cx="${148 + c * 18}" cy="${53 + r * 18}" r="7"/>`).join('')).join('')}<rect class="m-l m-dash m-ask" x="186" y="54" width="40" height="52" rx="8"/><text class="m-q" x="206" y="88">?</text><text class="m-cap" x="120" y="138">1 · 2 · 4 · 8 · …</text></svg>`,
    // Tower Shift: three pegs, the top disc lifting to its next peg
    problem: `<svg viewBox="0 0 240 160"><path class="m-l m-thin" d="M16 136h208"/>${[50, 120, 190].map(x => `<path class="m-l m-bold" d="M${x} 136V56"/>`).join('')}<rect class="m-s" x="18" y="118" width="64" height="16" rx="5"/><rect class="m-s" x="28" y="100" width="44" height="16" rx="5"/><rect class="m-s" x="164" y="118" width="52" height="16" rx="5"/><g class="m-lift"><rect class="m-f" x="104" y="118" width="32" height="16" rx="5"/></g><path class="m-l m-arrow m-dash" d="M120 108c0-42 70-42 70-12"/></svg>`
  };
  const SUBJ = {
    // the subject marks shown beside each science band
    maths: `<svg viewBox="0 0 64 64"><path class="m-l m-thin" d="M8 56h50M12 60V6"/><path class="m-l m-bold" d="M12 50c10-2 14-38 24-38s12 26 22 30"/></svg>`,
    physics: `<svg viewBox="0 0 64 64"><circle class="m-f" cx="32" cy="32" r="9"/><ellipse class="m-l" cx="32" cy="32" rx="26" ry="10" transform="rotate(-20 32 32)"/><circle class="m-f" cx="56" cy="24" r="3.5"/></svg>`,
    chemistry: `<svg viewBox="0 0 64 64"><path class="m-l m-bold" d="M20 40 32 22l14 16"/><circle class="m-f" cx="32" cy="22" r="8"/><circle class="m-s m-l" cx="18" cy="42" r="6"/><circle class="m-s m-l" cx="48" cy="40" r="6"/></svg>`,
    biology: `<svg viewBox="0 0 64 64"><path class="m-s m-l" d="M12 50C12 24 30 10 54 10c0 26-16 42-42 40z"/><path class="m-l m-thin" d="M12 50 40 22"/></svg>`,
    cs: `<svg viewBox="0 0 64 64"><rect class="m-s m-l" x="20" y="6" width="24" height="14" rx="4"/><path class="m-s m-l" d="M32 28l12 8-12 8-12-8z"/><rect class="m-s m-l" x="6" y="48" width="20" height="12" rx="3"/><rect class="m-f" x="38" y="48" width="20" height="12" rx="3"/><path class="m-l m-thin" d="M32 20v8M20 36H16v12M44 36h4v12"/></svg>`
  };
  /* The universe without WebGL (or with reduced graphics): the same seven objects, drawn flat, in the same places the
     3D scene puts them. Each object carries data-uni so a click opens its game. */
  const UNI = [
    { id: 'func', key: 'curves', name: ['Curves', 'المنحنيات'], x: 20, y: 30 },
    { id: 'geo', key: 'geometry', name: ['Geometry', 'الهندسة'], x: 47, y: 14 },
    { id: 'mol', key: 'molecules', name: ['Molecules', 'الجزيئات'], x: 80, y: 26 },
    { id: 'grav', key: 'planets', name: ['Planets', 'الكواكب'], x: 52, y: 52 },
    { id: 'algo', key: 'algorithms', name: ['Algorithms', 'الخوارزميات'], x: 18, y: 72 },
    { id: 'eco', key: 'ecosystems', name: ['Ecosystems', 'الأنظمة البيئية'], x: 84, y: 68 },
    { id: 'hanoi', key: 'puzzles', name: ['Puzzles', 'الألغاز'], x: 50, y: 86 }
  ];
  const at = (u, s) => `<g class="ax-fb__o" data-uni="${u.id}" transform="translate(${u.x * 4.8} ${u.y * 3.6})">${s}</g>`;
  const FALLBACK = `<svg class="ax-fb" viewBox="0 0 480 360" aria-hidden="true">
    <ellipse class="ax-fb__orbit" cx="240" cy="180" rx="200" ry="122"/><ellipse class="ax-fb__orbit" cx="240" cy="180" rx="130" ry="78"/>
    <circle class="ax-fb__core" cx="240" cy="180" r="10"/>
    ${at(UNI[0], '<path class="ax-c-maths" d="M-34 18c14-2 18-40 34-40s18 32 34 30" fill="none" stroke-width="7" stroke-linecap="round"/>')}
    ${at(UNI[1], '<path class="ax-c-maths ax-solid" d="M0-26 23-13v26L0 26-23 13v-26z"/><path d="M0-26V0l23 13M0 0l-23 13" class="ax-fb__edge"/>')}
    ${at(UNI[2], '<path d="M-18 12 0-10l20 12" class="ax-fb__bond"/><circle class="ax-c-chemistry ax-solid" cx="0" cy="-10" r="13"/><circle class="ax-fb__h" cx="-18" cy="12" r="8"/><circle class="ax-fb__h" cx="20" cy="2" r="8"/>')}
    ${at(UNI[3], '<circle class="ax-c-physics ax-solid" r="26"/><ellipse cx="0" cy="0" rx="44" ry="11" class="ax-fb__ring" transform="rotate(-16)"/>')}
    ${at(UNI[4], '<rect class="ax-c-cs ax-solid" x="-26" y="-26" width="52" height="52" rx="8"/><path d="M-14-14h14v14h14v14" class="ax-fb__edge" fill="none"/>')}
    ${at(UNI[5], '<path class="ax-c-biology ax-solid" d="M0-30 20 6H-20z"/><path class="ax-c-biology ax-solid" d="M0-14 24 20h-48z"/><rect x="-4" y="20" width="8" height="10" class="ax-fb__trunk"/>')}
    ${at(UNI[6], '<rect class="ax-c-problem ax-solid" x="-30" y="8" width="60" height="12" rx="4"/><rect class="ax-c-problem ax-solid" x="-21" y="-6" width="42" height="12" rx="4"/><rect class="ax-c-problem ax-solid" x="-12" y="-20" width="24" height="12" rx="4"/>')}
  </svg>`;
  window.GMAX = { AREA, SUBJ, UNI, FALLBACK };
})();
