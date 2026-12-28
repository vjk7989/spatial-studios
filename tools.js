// The four tools: motion control, character swap, dubbing, embedded ads. Uses the drawing kit from figures.js.
(() => {
  const { View, spring, step, live, pointer, clamp, mix, grey, ball, onto, person, arcPts, still, INK, PAPER, ACCENT, EDGE } = window.kit, rad = d => d * Math.PI / 180, S = Math.sin;
  const go = ([x, z], d, l) => [x + Math.cos(rad(d)) * l, z + S(rad(d)) * l], thin = { w: .8 };

  // ---- one body, any look. Angles in degrees: 0 right, 90 up ----
  const MOVES = {
    wave: t => ({ x: 2 * S(t * 2), z: 0, la: 250, lf: 268, ra: 24, rf: 72 + 26 * S(t * 6), ll: 262, lk: 268, rl: 278, rk: 272 }),
    jump: t => { const q = S(t * 3.4), up = Math.max(0, q), low = Math.max(0, -q); return { x: 0, z: up * 30 - low * 9, la: mix(238, 128, up), lf: mix(262, 104, up), ra: mix(302, 52, up), rf: mix(278, 76, up), ll: 262 - up * 18 - low * 14, lk: 268 + low * 18 - up * 4, rl: 278 + up * 18 + low * 14, rk: 272 - low * 18 + up * 4 }; },
    dance: t => { const q = S(t * 3.2), c = Math.cos(t * 3.2); return { x: q * 9, z: Math.abs(c) * 5 - 3, la: 190 + q * 52, lf: 130 + q * 74, ra: -10 + q * 52, rf: 50 + q * 74, ll: 258 - q * 7, lk: 268 + q * 9, rl: 282 - q * 7, rk: 272 + q * 9 }; },
  };
  const body = m => {
    const o = ([a, b]) => [a + m.x, b + m.z], hip = o([0, 86]), neck = o([m.x * .3, 142]), sl = o([m.x * .3 - 18, 138]), sr = o([m.x * .3 + 18, 138]), hl = o([-10, 86]), hr = o([10, 86]);
    const el = go(sl, m.la, 30), hal = go(el, m.lf, 28), er = go(sr, m.ra, 30), har = go(er, m.rf, 28), kl = go(hl, m.ll, 43), fl = go(kl, m.lk, 42), kr = go(hr, m.rl, 43), fr = go(kr, m.rk, 42);
    return { hip, neck, head: [neck[0] + m.x * .2, neck[1] + 25], sl, sr, hl, hr, el, hal, er, har, kl, fl, kr, fr };
  };
  const LIMBS = [['hl', 'kl'], ['kl', 'fl'], ['hr', 'kr'], ['kr', 'fr'], ['sl', 'el'], ['el', 'hal'], ['sr', 'er'], ['er', 'har']], DOTS = [...new Set(LIMBS.flat())];
  const quad = (x, z, w, h) => [[x, z], [x + w, z], [x + w, z + h], [x, z + h]];
  const head = (V, M, [x, z], k, look) => {
    const P = ([u, v]) => M([x + (u - 50) * .8, z + (v - 57) * .72]), ov = (a, b, c, d, n = 26) => arcPts(a, b, c, d, 0, 2 * Math.PI, n).map(P);
    if (look === 'robot') { V.face(quad(x - 19, z - 15, 38, 34).map(M), PAPER); V.line([[x, z + 19], [x, z + 27]].map(M)); V.face(arcPts(x, z + 29, 3, 3, 0, 6.28, 12).map(M), ACCENT); for (const s of [-13, 4]) V.face(quad(x + s, z - 1, 9, 9).map(M), INK); V.line([[x - 8, z - 8], [x + 8, z - 8]].map(M), { w: 1.6 }); return; }
    V.face(ov(50, 57, 19, 24), PAPER);
    if (look === 'king') { V.face([...arcPts(50, 50, 19, 27, Math.PI, 2 * Math.PI), [64, 54], [50, 48], [36, 54]].map(P), grey(84)); V.face([[30, 72], [70, 72], [73, 94], [61, 83], [50, 98], [39, 83], [27, 94]].map(P), ACCENT); }
    else V.face([...arcPts(50, 62, 20.5, 22, 0, Math.PI), [33, 68], [52, 73], [67, 66]].map(P), grey(64));
    for (const s of [-7.5, 7.5]) V.face(ov(50 + s, 60, 2, 2.6, 10), INK); if (look !== 'king') V.line([[45, 44], [55, 44]].map(P), { w: 1.2 });
  };
  // M turns (x, z) of the body into a point in the world
  const figure = (V, M, J, look = 'person', face = look, k = 1) => {
    const w = { person: 9, robot: 15, king: 12 }[look] * k;
    if (look === 'king') V.face([[J.sl[0] - 2, J.sl[1] + 2], [J.sr[0] + 2, J.sr[1] + 2], [J.hr[0] + 24, J.hip[1] - 46], [J.hl[0] - 24, J.hip[1] - 46]].map(M), '#d94f00');
    for (const [a, b] of LIMBS) V.rod(M(J[a]), M(J[b]), w);
    const n = J.neck, h = J.hip;
    if (look === 'robot') { V.face([[h[0] - 22, h[1] - 4], [h[0] + 22, h[1] - 4], [n[0] + 25, n[1] + 2], [n[0] - 25, n[1] + 2]].map(M), PAPER); V.face(quad((n[0] + h[0]) / 2 - 12, h[1] + 28, 24, 16).map(M), grey(228), thin); }
    else { V.face([[h[0] - 13, h[1] - 5], [h[0] + 13, h[1] - 5], [h[0] + 16, h[1] + 18], [J.sr[0] + 4, n[1]], [J.sl[0] - 4, n[1]], [h[0] - 16, h[1] + 18]].map(M), look === 'king' ? grey(70) : PAPER); if (look === 'king') V.line([[h[0] - 15, h[1] + 10], [h[0] + 15, h[1] + 10]].map(M), { c: ACCENT, w: 2.4 }); }
    V.rod(M(n), M([J.head[0], J.head[1] - 12]), 8 * k); head(V, M, J.head, k, face);
  };
  const dots = (V, M, J, r = 3.4) => { for (const n of [...DOTS, 'head']) ball(V, M(J[n]), r, ACCENT, 0); };
  const bones = (V, M, J, o) => { for (const [a, b] of [...LIMBS, ['sl', 'sr'], ['hl', 'hr'], ['neck', 'hip'], ['neck', 'head']]) V.line([M(J[a]), M(J[b])], o); };
  // four corners around a box, like a camera marking what it follows
  const marks = (V, q, o = {}) => q.forEach((c, i) => { for (const n of [q[(i + 1) % 4], q[(i + 3) % 4]]) V.line([c, c.map((v, j) => mix(v, n[j], .24))], { c: ACCENT, w: 1.8, ...o }); });
  const text = (V, o, a, b, w, h, str, size, fill = PAPER) => onto(V, o, a, b, w, h, g => { g.fillStyle = fill; g.font = `600 ${size}px Archivo, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, w / 2, h / 2 + 1); });

  // ---- products for the table ----
  const ITEMS = {
    mug: (V, x, y, z, k) => { V.line(arcPts(x + 17, z + 19 * k, 11, 11 * k, -1.6, 1.6, 14).map(([a, c]) => [a, y, c]), { w: 6 }); V.line(arcPts(x + 17, z + 19 * k, 11, 11 * k, -1.6, 1.6, 14).map(([a, c]) => [a, y, c]), { w: 3.6, c: PAPER }); V.tube(2, [x, y], 18, z, z + 38 * k, { rings: [.84] }); },
    can: (V, x, y, z, k) => { V.tube(2, [x, y], 15, z, z + 4 * k); V.tube(2, [x, y], 17, z + 4 * k, z + 54 * k, { lit: true }); V.tube(2, [x, y], 14.5, z + 54 * k, z + 58 * k, { rings: [.8, .3] }); },
    bottle: (V, x, y, z, k) => { V.tube(2, [x, y], 15, z, z + 46 * k, { lit: true }); V.tube(2, [x, y], 11, z + 46 * k, z + 54 * k, { lit: true }); V.tube(2, [x, y], 6, z + 54 * k, z + 76 * k); V.tube(2, [x, y], 7.5, z + 76 * k, z + 82 * k, { dark: true }); },
  };
  const TALL = { mug: 38, can: 58, bottle: 82 };

  const lang = { en: ['Good morning', 0], es: ['Buenos días', 3.1], de: ['Guten Morgen', 6.4] };
  const loud = (l, u) => { const s = lang[l][1]; return clamp(Math.abs(S(u * 31 + s * 2) * Math.cos(u * 13 + s)) * 1.25 * (S(u * 7 + s) > -.72 ? 1 : .08), .05, 1); };

  // ---- the big diagram of each tool ----
  const FIGS = {
    motion: { w: 760, h: 560, start: { move: 'wave', look: 'robot' }, draw(V, s, t, px) {
      V.look(-22 + px * 10, 16); V.k = 1.62; V.ox = 372; V.oy = 436; V.start(); const J = body(MOVES[s.move](t)), P = ([x, z]) => [x - 112, 0, z + 2], C = ([x, z]) => [x * 1.08 + 112, 0, z * 1.08 + 2];
      V.box([-205, -50, -8], [410, 168, 8]); for (const o of [-112, 112]) V.face(V.ring(2, [o, 0], 40, 0), null, { w: .8, c: EDGE });
      figure(V, C, J, s.look); figure(V, P, J); dots(V, P, J);
      const eye = [0, 88, 78], box = [[-66, 0], [66, 0], [66, 204], [-66, 204]].map(P); for (const q of box) V.line([eye, q], { c: ACCENT, w: .9, a: .7 }); marks(V, box);
      for (const [a, b] of [[-17, 74], [19, 78], [2, 112]]) V.rod([0, 92, 50], [a, b, 0], 3); V.box([-15, 86, 50], [30, 5, 58], { dark: true }); V.face(quad(-12, 57, 24, 45).map(([x, z]) => [x, 91.5, z]), grey(242), thin);
      bones(V, ([x, z]) => [x * .2, 92, 60 + z * .2], J, { c: ACCENT, w: 1.2 });
    } },
    swap: { w: 760, h: 560, start: { look: 'king', part: 'all' }, draw(V, s, t, px, over) {
      V.look(-20 + px * 5, 14); V.k = 2; V.ox = 380; V.oy = 464; V.start(); const J = body(MOVES.dance(t * .8)), M = ([x, z]) => [x, 0, z + 2], cut = over ? 380 + px * 340 : V.p(M([J.hip[0], 90]))[0] - (still.matches ? 0 : S(t * .7) * 74), g = V.g;
      const scene = (look, face) => { V.box([-170, -70, -8], [340, 130, 8]); V.face(quad(-150, 0, 300, 206).map(([x, z]) => [x, -60, z]), look === face && look === 'person' ? grey(246) : grey(238)); for (const [x, w, h] of [[-138, 46, 96], [-84, 36, 128], [52, 40, 112], [98, 44, 78]]) V.face(quad(x, 0, w, h).map(([a, z]) => [a, -59, z]), PAPER, thin); V.face(V.ring(2, [J.hip[0], 0], 40, 0), 'rgba(26,22,19,.12)', { line: false }); figure(V, M, J, look, face); };
      const half = (x, w, f) => { g.save(); g.beginPath(); g.rect(x, 0, w, 560); g.clip(); f(); g.restore(); };
      half(0, cut, () => scene('person', 'person')); half(cut, 760 - cut, () => scene(s.part === 'all' ? s.look : 'person', s.look));
      g.save(); g.fillStyle = ACCENT; g.fillRect(cut - 1.5, 26, 3, 500); g.beginPath(); g.arc(cut, 508, 15, 0, 7); g.fill(); g.strokeStyle = PAPER; g.lineWidth = 2.4; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(cut + d * 4, 503); g.lineTo(cut + d * 9, 508); g.lineTo(cut + d * 4, 513); g.stroke(); } g.restore();
      const h = J.head; marks(V, (s.part === 'all' ? [[-80 + J.hip[0], 0], [80 + J.hip[0], 0], [80 + J.hip[0], 206], [-80 + J.hip[0], 206]] : quad(h[0] - 25, h[1] - 23, 50, 58)).map(M));
    } },
    dub: { w: 760, h: 560, start: { to: 'es' }, draw(V, s, t, px) {
      V.look(-24 + px * 8, 18); V.k = 1.62; V.ox = 372; V.oy = 404; V.start(); const u = still.matches ? .3 : (t * .16) % 1, say = loud(s.to, u);
      V.box([-190, -60, -8], [380, 190, 8]); V.box([-26, -40, 0], [52, 26, 6]); V.box([-6, -32, 6], [12, 8, 40]); V.box([-120, -34, 44], [240, 9, 168]);
      const P = ([a, b]) => [-112 + a * 2.24, -25, 52 + b * 1.52]; V.face(quad(0, 0, 100, 100).map(P), grey(241), thin); person(V, ([a, b]) => P([50 + (a - 50) * .7, b * .98 + 6]), { ex: px * 3, say, collar: true });
      V.face(quad(16, 4, 68, 13).map(P), INK, { line: false }); text(V, P([16, 17]), P([84, 17]), P([16, 4]), 152, 20, lang[s.to][0], 13); marks(V, quad(41, 42, 18, 14).map(P), { w: 1.6 });
      const row = (l, y, lit) => { for (let i = 0; i < 38; i++) { const q = (i + .5) / 38, h = 4 + loud(l, q) * 34; V.box([-171 + i * 9, y, 0], [5, 5, h], { lit: lit && q <= u, line: !(lit && q <= u) || true }); } }; row('en', 34, false); row(s.to, 86, true);
      V.line([[-171 + u * 342, 28, 0], [-171 + u * 342, 104, 0], [-171 + u * 342, 104, 48]], { c: ACCENT, w: 2 });
    } },
    ads: { w: 760, h: 560, start: { item: 'can', wall: 'banner' }, draw(V, s, t, px, over, k) {
      V.look(-22 + (over ? px * 16 : still.matches ? 0 : S(t * .55) * 12), 17); V.k = 1.55; V.ox = 372; V.oy = 434; V.start();
      V.box([-190, -100, -8], [380, 240, 8]); V.face(quad(-190, 0, 380, 220).map(([x, z]) => [x, -100, z]), grey(249)); const W = q => q.map(([x, z]) => [x, -99, z]);
      V.face(W(quad(-172, 92, 74, 100)), grey(236), thin); V.line(W([[-135, 92], [-135, 192]]), thin); V.line(W([[-172, 142], [-98, 142]]), thin);
      V.face(W(quad(36, 104, 132, 92)), INK, thin); const pic = quad(41, 109, 122, 82); if (s.wall === 'banner') { V.face(W(quad(41, 109, 122, 82 * k.wall)), ACCENT, { line: false }); if (k.wall > .9) { const [a] = W([[41, 191]]), [b] = W([[163, 191]]), [c] = W([[41, 109]]); text(V, a, b, c, 122, 82, 'Your ad', 25, INK); } } else { V.face(W(pic), PAPER, { line: false }); V.line(W([[46, 122], [78, 160], [98, 138], [126, 172], [158, 122]]), { w: 1 }); }
      person(V, ([a, b]) => [-104 + a * 1.36, -40, 56 + b * 1.42], { collar: true, ex: 3, ey: -1 });
      for (const [x, y] of [[-140, -14], [140, -14], [-140, 74], [140, 74]]) V.box([x - 5, y - 5, 0], [10, 10, 62]); V.box([-150, -24, 62], [300, 108, 9]);
      V.box([-110, 26, 71], [62, 40, 5]); V.box([-106, 28, 76], [58, 38, 4], { dark: true }); // two books
      const x = 66, y = 36, z = 71; V.face(V.ring(2, [x - 13, y + 7], 21, z + .3), 'rgba(26,22,19,.18)', { line: false }); ITEMS[s.item](V, x, y, z, Math.max(.04, k.item));
      const h = TALL[s.item] + 9, r = 31; marks(V, [[x - r, y, z - 3], [x + r, y, z - 3], [x + r, y, z + h], [x - r, y, z + h]]); marks(V, W(quad(28, 96, 148, 108)));
      for (const q of [[-150, 84, 71], [150, 84, 71], [-150, -24, 71], [150, -24, 71], [-172, -99, 192], [-98, -99, 92]]) ball(V, q, 2.6, ACCENT, 0);
    } },
  };

  // ---- the layers of each tool: the same small video frame, one step further on every sheet. M: 320 x 180 ----
  const JW = body(MOVES.wave(.35)), bodyOn = M => ([x, z]) => M([160 + x * .84, 7 + z * .84]);
  const hills = (V, M, o = {}) => { V.line([[0, 48], [58, 96], [92, 70], [142, 118], [196, 62], [246, 104], [320, 52]].map(M), { w: .9, c: EDGE, ...o }); V.line([[0, 22], [320, 22]].map(M), { w: .9, c: EDGE, ...o }); };
  const room = (V, M, thing, o = {}) => { V.face(quad(214, 92, 76, 58).map(M), o.wall || grey(244), thin); person(V, ([a, b]) => M([42 + a * 1.24, 28 + b * 1.4]), { collar: true }); V.face(quad(14, 34, 292, 12).map(M), PAPER); V.face(quad(30, 0, 8, 34).map(M), PAPER); V.face(quad(282, 0, 8, 34).map(M), PAPER); thing?.(); };
  const cup = (V, M, f = PAPER) => { V.face(quad(206, 46, 26, 34).map(M), f); V.line(arcPts(232, 63, 9, 10, -1.5, 1.5, 12).map(M), { w: 2, c: f === PAPER ? INK : f }); }, tin = (V, M, o = {}) => { V.face(quad(206, 46, 26, 54).map(M), o.fill === undefined ? ACCENT : o.fill, { c: o.c }); for (const z of [52, 94]) V.line([[206, z], [232, z]].map(M), { w: 1, c: o.c }); };
  const wave = (V, M, l, y, c, h = 26) => { for (let i = 0; i < 40; i++) { const a = 2 + loud(l, (i + .5) / 40) * h; V.line([[22 + i * 7.1, y - a], [22 + i * 7.1, y + a]].map(M), { w: 2.4, c }); } };
  const big = M => ([a, b]) => M([60 + a * 2, b * 1.72]);
  const LAYERS = {
    motion: [(V, M) => { hills(V, M); figure(V, bodyOn(M), JW, 'person', 'person', .84); }, (V, M) => { figure(V, bodyOn(M), JW, 'person', 'person', .84); dots(V, bodyOn(M), JW, 4); }, (V, M) => { bones(V, bodyOn(M), JW, { c: ACCENT, w: 2.6 }); dots(V, bodyOn(M), JW, 3.4); }, (V, M) => { figure(V, bodyOn(M), JW, 'robot', 'robot', .84); bones(V, bodyOn(M), JW, { c: ACCENT, w: 1.2 }); }, (V, M) => { V.face(quad(0, 0, 320, 180).map(M), grey(236)); hills(V, M, { c: INK }); V.face(arcPts(262, 140, 16, 16, 0, 6.28).map(M), ACCENT); figure(V, bodyOn(M), JW, 'robot', 'robot', .84); }],
    swap: [(V, M) => { hills(V, M); figure(V, bodyOn(M), JW, 'person', 'person', .84); }, (V, M) => { V.ghost = true; figure(V, bodyOn(M), JW, 'person', 'person', .84); V.ghost = false; marks(V, quad(96, 4, 128, 158).map(M)); }, (V, M) => { hills(V, M, { c: INK }); }, (V, M) => { figure(V, bodyOn(M), JW, 'king', 'king', .84); }, (V, M) => { hills(V, M, { c: INK }); V.face(arcPts(160, 8, 52, 7, 0, 6.28).map(M), 'rgba(26,22,19,.2)', { line: false }); figure(V, bodyOn(M), JW, 'king', 'king', .84); }],
    dub: [(V, M) => { person(V, big(M), { collar: true, say: .1 }); }, (V, M) => { wave(V, M, 'en', 90, INK, 46); }, (V, M) => { wave(V, M, 'es', 90, ACCENT, 46); }, (V, M) => { person(V, big(M), { say: .9 }); marks(V, quad(134, 56, 52, 36).map(M), { w: 2.4 }); }, (V, M) => { person(V, big(M), { collar: true, say: .8 }); V.face(quad(24, 8, 272, 26).map(M), PAPER, thin); for (let i = 0; i < 34; i++) { const a = 1 + loud('es', (i + .5) / 40) * 9; V.line([[36 + i * 7.5, 21 - a], [36 + i * 7.5, 21 + a]].map(M), { w: 2, c: ACCENT }); } }],
    ads: [(V, M) => room(V, M, () => cup(V, M)), (V, M) => { room(V, M, () => cup(V, M, ACCENT)); marks(V, quad(196, 38, 58, 52).map(M)); }, (V, M) => { for (let i = 0; i < 9; i++) V.line([[160 + (40 * i - 160) * .42, 46], [40 * i, 0]].map(M), { w: .8, c: EDGE }); for (const z of [46, 36, 22, 4]) V.line([[0, z], [320, z]].map(M), { w: .8, c: EDGE }); for (const q of [[30, 46], [96, 46], [206, 46], [282, 46], [214, 92], [290, 92], [214, 150], [290, 150], [104, 108]]) { ball(V, M(q), 3.4, ACCENT, 0); V.line([q, [q[0] + 16, q[1] + 5]].map(M), { c: ACCENT, w: 1.2 }); } }, (V, M) => { tin(V, M, { fill: null, c: ACCENT }); for (let i = 1; i < 4; i++) V.line([[206 + i * 6.5, 46], [206 + i * 6.5, 100]].map(M), { c: ACCENT, w: .8 }); for (let i = 1; i < 6; i++) V.line([[206, 46 + i * 9], [232, 46 + i * 9]].map(M), { c: ACCENT, w: .8 }); V.face([[206, 46], [232, 46], [196, 37], [168, 37]].map(M), 'rgba(26,22,19,.22)', { line: false }); }, (V, M) => { room(V, M, () => { V.face([[206, 46], [232, 46], [196, 37], [168, 37]].map(M), 'rgba(26,22,19,.22)', { line: false }); tin(V, M); }, { wall: ACCENT }); }],
  };

  document.querySelectorAll('[data-fig]').forEach(root => {
    const F = FIGS[root.dataset.fig], stage = root.querySelector('.stage'), V = new View(stage.querySelector('canvas'), F.w, F.h), s = { ...F.start }, k = { item: spring(1), wall: spring(1) }, px = spring(0); let t = .35, over = false;
    const wake = live(stage, dt => { t += still.matches ? 0 : dt; const a = [px, k.item, k.wall].map(q => step(q, dt)).some(Boolean); F.draw(V, s, t, px.x, over, { item: k.item.x, wall: k.wall.x }); return a || !still.matches; });
    pointer(stage, x => { over = true; px.t = x * 2 - 1; if (root.dataset.fig === 'swap') { px.x = px.t = (x * F.w - 380) / 340; } wake(); }, () => { over = false; px.t = 0; wake(); });
    const buttons = [...root.querySelectorAll('[data-k]')]; buttons.forEach(b => b.addEventListener('click', () => { const n = b.dataset.k; if (s[n] !== b.dataset.v) { s[n] = b.dataset.v; if (k[n] && !still.matches) { k[n].x = 0; k[n].v = 0; } } buttons.forEach(o => o.dataset.k === n && o.setAttribute('aria-pressed', o === b)); wake(); }));
    document.fonts?.ready.then(wake);
  });

  document.querySelectorAll('[data-layers]').forEach(root => {
    const L = LAYERS[root.dataset.layers], stage = root.querySelector('.stage'), V = new View(stage.querySelector('canvas'), 720, 470), items = [...root.querySelectorAll('.layers li')], lift = L.map((_, i) => spring(i ? 0 : 1)); let at = 0, t = 0, held = false;
    const pick = i => { at = i; items.forEach((e, j) => e.classList.toggle('now', j === i)); lift.forEach((q, j) => { q.t = +(j === i); }); };
    const draw = () => { V.look(-58, 17); V.k = 1.12; V.ox = 360; V.oy = 318; V.start(); const n = L.length, gap = 116; L.forEach((paint, i) => { const y = (i - (n - 1) / 2) * gap, up = lift[i].x * 46, M = ([u, v]) => [u - 160, y, v + up]; V.g.globalAlpha = 1; V.face(quad(0, 0, 320, 180).map(M), PAPER, { fa: .94 }); paint(V, M); V.face(quad(0, 0, 320, 180).map(M), null, { c: lift[i].x > .5 ? ACCENT : INK, w: 1 + lift[i].x * 1.4 }); }); for (const c of [[0, 0], [320, 0]]) V.line([[c[0] - 160, -(n - 1) / 2 * gap, 0], [c[0] - 160, (n - 1) / 2 * gap, 0]], { dash: [2, 5], c: EDGE, w: 1 }); };
    const wake = live(stage, dt => { t += dt; if (!held && !still.matches && t > 2.8) { t = 0; pick((at + 1) % L.length); } lift.forEach(q => step(q, dt)); draw(); return !still.matches; });
    items.forEach((e, i) => { const hold = () => { held = true; pick(i); wake(); }, free = () => { held = false; t = 0; }; e.addEventListener('pointerenter', hold); e.addEventListener('focus', hold); e.addEventListener('click', hold); e.addEventListener('pointerleave', free); e.addEventListener('blur', free); });
    pick(0);
  });
})();
