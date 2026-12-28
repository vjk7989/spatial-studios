// Line figures, drawn on canvas from real 3D parts. No library. The film set at the top is Three.js, in src/hero3d.js.
// World: x and y on the floor, z up. The view turns by `turn` (degrees) and looks down by `tilt`.
(() => {
  const css = getComputedStyle(document.documentElement);
  const tok = n => css.getPropertyValue(n).trim();
  const INK = tok('--ink'), PAPER = tok('--paper'), ACCENT = tok('--accent'), EDGE = tok('--edge');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const grey = v => `rgb(${v},${v - 1},${v - 3})`;

  // ---- drawing kit ----
  class View {
    constructor(canvas, w, h) { this.c = canvas; this.g = canvas.getContext('2d'); this.w = w; this.h = h; this.ox = w / 2; this.oy = h / 2; this.k = 1; this.look(-45, 26); }
    look(turn, tilt) { const a = turn * Math.PI / 180, e = tilt * Math.PI / 180; this.sa = Math.sin(a); this.ca = Math.cos(a); this.se = Math.sin(e); this.ce = Math.cos(e); this.v = [this.sa * this.ce, this.ca * this.ce, this.se]; }
    p([x, y, z]) { return [this.ox + (x * this.ca - y * this.sa) * this.k, this.oy + ((x * this.sa + y * this.ca) * this.se - z * this.ce) * this.k]; }
    near([x, y, z]) { return x * this.v[0] + y * this.v[1] + z * this.v[2]; }
    start() {
      const d = Math.min(devicePixelRatio || 1, 2), W = this.c.clientWidth, s = W / this.w;
      const pw = Math.round(W * d), ph = Math.round(this.h * s * d);
      if (this.c.width !== pw || this.c.height !== ph) { this.c.width = pw; this.c.height = ph; }
      this.s = s * d; this.g.setTransform(this.s, 0, 0, this.s, 0, 0);
      this.g.clearRect(0, 0, this.w, this.h); this.g.lineJoin = this.g.lineCap = 'round';
      this.lw = 1.1 / Math.max(s, .6);
    }
    path(pts, close = true) { const g = this.g; g.beginPath(); pts.forEach((q, i) => { const [x, y] = this.p(q); i ? g.lineTo(x, y) : g.moveTo(x, y); }); if (close) g.closePath(); }
    line(pts, o = {}) { const g = this.g; g.save(); this.path(pts, false); g.setLineDash(o.dash || []); g.strokeStyle = o.c || INK; g.lineWidth = (o.w || 1) * this.lw; g.globalAlpha = o.a ?? 1; g.stroke(); g.restore(); }
    face(pts, fill, o = {}) { if (this.ghost) { fill = null; o = { ...o, c: ACCENT }; } const g = this.g; this.path(pts); if (fill) { g.globalAlpha = o.fa ?? 1; g.fillStyle = fill; g.fill(); g.globalAlpha = 1; } if (o.line !== false) { g.strokeStyle = o.c || INK; g.lineWidth = (o.w || 1) * this.lw; g.stroke(); } }
    tone(n, t = {}) { if (t.lit) return n[2] ? '#ff8a44' : Math.abs(n[0]) ? '#d94f00' : ACCENT; const d = t.dark ? 46 : 0; return d ? grey(n[2] ? 74 : n[0] ? 44 : 58) : grey(n[2] ? 255 : n[0] ? 229 : 243); }
    // a box from its low corner and size
    box([x, y, z], [a, b, c], t = {}) {
      const X = x + a, Y = y + b, Z = z + c, v = this.v;
      const f = [
        [[0, 0, 1], [[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]]],
        [[0, 0, -1], [[x, y, z], [X, y, z], [X, Y, z], [x, Y, z]]],
        [[1, 0, 0], [[X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]]],
        [[-1, 0, 0], [[x, y, z], [x, Y, z], [x, Y, Z], [x, y, Z]]],
        [[0, 1, 0], [[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]]],
        [[0, -1, 0], [[x, y, z], [X, y, z], [X, y, Z], [x, y, Z]]]];
      for (const [n, q] of f) if (n[0] * v[0] + n[1] * v[1] + n[2] * v[2] > .001) this.face(q, this.tone(n, t), t.line === false ? { line: false } : {});
    }
    ring(axis, c, r, at, n = 40) { const out = []; for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, u = Math.cos(a) * r, w = Math.sin(a) * r; out.push(axis === 0 ? [at, c[0] + u, c[1] + w] : axis === 1 ? [c[0] + u, at, c[1] + w] : [c[0] + u, c[1] + w, at]); } return out; }
    // a cylinder along an axis: c is its centre on the other two axes
    tube(axis, c, r, from, to, t = {}) {
      const g = this.g, A = this.ring(axis, c, r, from), B = this.ring(axis, c, r, to), P = [...A, ...B].map(q => this.p(q)), H = hull(P);
      g.beginPath(); H.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath();
      const side = [0, 0, 0]; side[(axis + 1) % 3 === 2 ? axis === 1 ? 0 : 1 : (axis + 1) % 3] = 1;
      g.fillStyle = t.lit ? '#d94f00' : t.dark ? grey(50) : grey(234); if (!this.ghost) g.fill(); g.strokeStyle = this.ghost ? ACCENT : INK; g.lineWidth = this.lw; g.stroke();
      const front = this.v[axis] > 0 ? Math.max(from, to) : Math.min(from, to), n = [0, 0, 0]; n[axis] = 1;
      const cap = this.ring(axis, c, r, front); this.face(cap, t.lit ? ACCENT : t.dark ? grey(66) : grey(251));
      for (const q of t.rings || []) this.face(this.ring(axis, c, r * q, front), null, { w: .8 });
      return front;
    }
    rod(a, b, w) { const g = this.g, [x, y] = this.p(a), [X, Y] = this.p(b); g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.strokeStyle = INK; g.lineWidth = w * this.k + 2 * this.lw; g.stroke(); g.strokeStyle = grey(244); g.lineWidth = w * this.k; g.stroke(); }
  }
  function hull(P) {
    P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const x = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = Q => { const h = []; for (const q of Q) { while (h.length > 1 && x(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
    return [...half(P), ...half(P.reverse())];
  }

  // ---- motion: one loop per figure, asleep when settled or off screen ----
  const spring = x => ({ x, v: 0, t: x });
  const step = (s, dt) => { if (still.matches) { s.x = s.t; s.v = 0; return false; } for (let i = 0; i < 2; i++) { const h = dt / 2; s.v += ((s.t - s.x) * 100 - s.v * 18) * h; s.x += s.v * h; } if (Math.abs(s.t - s.x) < .0008 && Math.abs(s.v) < .004) { s.x = s.t; s.v = 0; return false; } return true; };
  function live(stage, tick) {
    let on = false, seen = false, last = 0;
    const run = now => { const dt = clamp((now - last) / 1000, 0, .04); last = now; if (tick(dt) && seen) requestAnimationFrame(run); else on = false; };
    const wake = () => { if (!on && seen) { on = true; last = performance.now(); requestAnimationFrame(run); } };
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; stage.dispatchEvent(new CustomEvent('seen', { detail: seen })); wake(); }, { rootMargin: '80px' }).observe(stage);
    new ResizeObserver(wake).observe(stage);
    return wake;
  }
  const pointer = (stage, move, leave) => {
    stage.addEventListener('pointermove', e => { const r = stage.getBoundingClientRect(); move(clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)); });
    stage.addEventListener('pointerleave', leave);
  };

  // ---- helpers shared by several figures ----
  const ball = (V, q, r, fill, w = 1) => { const g = V.g, [x, y] = V.p(q); g.beginPath(); g.arc(x, y, r * V.k, 0, 7); g.fillStyle = fill; g.fill(); if (w) { g.strokeStyle = INK; g.lineWidth = w * V.lw; g.stroke(); } };
  // text or a picture on any flat face: o is the origin, a the end of the width, b the end of the height
  const onto = (V, o, a, b, w, h, paint) => { const g = V.g, O = V.p(o), A = V.p(a), B = V.p(b); g.save(); g.transform((A[0] - O[0]) / w, (A[1] - O[1]) / w, (B[0] - O[0]) / h, (B[1] - O[1]) / h, O[0], O[1]); paint(g); g.restore(); };
  const picture = src => { const i = new Image(); i.src = src; return i; };
  const arcPts = (cx, cz, a, b, from, to, n = 24) => Array.from({ length: n + 1 }, (_, k) => { const t = mix(from, to, k / n); return [cx + Math.cos(t) * a, cz + Math.sin(t) * b]; });
  // a head and shoulders in a 100 x 100 frame. P turns (u, v) into a point in the world
  const person = (V, P, o = {}) => {
    const ov = (x, z, a, b, n = 28) => arcPts(x, z, a, b, 0, 2 * Math.PI, n).map(P), ex = o.ex || 0, ey = o.ey || 0;
    V.face([...arcPts(50, 0, 40, 30, 0, Math.PI), [10, 0]].map(P), o.top || PAPER);
    if (o.collar) V.line([[40, 29], [50, 14], [60, 29]].map(P), { w: .9 });
    V.face([[43, 22], [57, 22], [57, 40], [43, 40]].map(P), PAPER); V.face(ov(50, 57, 19, 24), PAPER);
    V.face([...arcPts(50, 62, 20.5, 22, 0, Math.PI), [33, 68], [52, 73], [67, 66]].map(P), grey(o.hair || 64));
    for (const s of [-7.5, 7.5]) V.face(ov(50 + s + ex, 58 + ey, 1.7, 2.3, 12), INK);
    V.line([[50 + ex * .5, 56], [52 + ex, 50], [49 + ex, 49.5]].map(P), { w: .9 });
    V.face(ov(50 + ex * .7, 43, 5.5, .8 + (o.say || 0) * 4.5, 20), o.say > .12 ? ACCENT : INK);
  };

  window.kit = { View, spring, step, live, pointer, clamp, mix, grey, ball, onto, person, arcPts, still, INK, PAPER, ACCENT, EDGE }; // for tools.js
  if (!document.getElementById('shot-stage')) return; // the tool pages only need the kit

  // ---- 2. the shot you can change ----
  {
    const stage = document.getElementById('shot-stage'), V = new View(stage.querySelector('canvas'), 680, 560), form = document.getElementById('shot');
    const ACCENT = INK, R = 15, TOP = 110, EDGE_X = 124, FLOOR_X = 235, G = 620;
    let path = [], hits = [], t = 0, take = 1;
    const val = n => +form.elements[n].value;

    // Fixed steps of 1/240 s: gravity, bounce, friction while rolling, one table edge and the floor.
    const simulate = () => {
      const e = val('bounce') / 100; let x = -92, z = TOP + R + val('height'), vx = val('push'), vz = 0; path = []; hits = [];
      for (let i = 0; i < 240 * 9; i++) {
        const dt = 1 / 240, ground = (x <= EDGE_X ? TOP : 0) + R;
        vz -= G * dt; x += vx * dt; z += vz * dt;
        if (z <= ground && z > ground - 14) {
          z = ground;
          if (vz < -24) { hits.push([x, z - R, path.length]); vz = -vz * e; vx *= .97; }
          else { vz = 0; vx *= Math.exp(-.35 * dt); }
        }
        if (x > FLOOR_X) { x = FLOOR_X; vx = 0; }
        path.push([x, z]);
        if (Math.abs(vx) < 2 && vz === 0) break;
      }
    };

    const draw = () => {
      V.look(val('turn'), 25); V.k = 1.12; V.ox = 318; V.oy = 372; V.start();
      const i = Math.min(Math.floor(t * 240), path.length - 1), [x, z] = path[i], g = V.g;
      V.box([-190, -120, -8], [450, 240, 8]);
      for (let k = -150; k < 260; k += 40) { V.line([[k, 120, 0], [k, 114, 0]], { w: .8 }); }
      const legs = [[-108, -58], [94, -58], [-108, 46], [94, 46]].sort((a, b) => V.near([...a, 0]) - V.near([...b, 0]));
      const onFloor = x > EDGE_X, shadow = () => { const h = z - R - (onFloor ? 0 : TOP), r = R * (1 + h / 260); V.face(V.ring(2, [x, 0], r, onFloor ? 0 : TOP), INK, { line: false, fa: clamp(.2 - h / 1400, .05, .2) }); };
      const cut = path.findIndex(q => q[0] > EDGE_X), end = cut < 0 ? path.length : cut;
      const trail = (from, to) => V.line(path.slice(from, to).filter((_, k) => k % 6 === 0).map(q => [q[0], 0, q[1]]), { c: ACCENT, w: 1.4, dash: [1, 6] });
      const marks = floor => { for (const [hx, hz, at] of hits.slice(0, 8)) if (at <= i && (hz < 1) === floor) V.face(V.ring(2, [hx, 0], 9, hz), null, { c: ACCENT }); };
      const ball = () => {
        const [bx, by] = V.p([x, 0, z]), r = R * V.k, spin = x / R;
        g.beginPath(); g.arc(bx, by, r, 0, 7); g.fillStyle = ACCENT; g.fill(); g.strokeStyle = INK; g.lineWidth = V.lw; g.stroke();
        g.save(); g.beginPath(); g.arc(bx, by, r, 0, 7); g.clip(); g.beginPath(); g.ellipse(bx, by, r * Math.abs(Math.cos(spin)), r, .35, 0, 7); g.stroke(); g.restore();
      };
      // past the edge everything is behind the table from every angle the slider allows
      if (cut >= 0) trail(cut, path.length);
      marks(true);
      if (onFloor) { shadow(); ball(); }
      for (const [a, b] of legs) V.box([a, b, 0], [14, 14, TOP - 10]);
      V.box([-118, -68, TOP - 10], [236, 136, 10]);
      V.face([[-110, -60, TOP], [110, -60, TOP], [110, 60, TOP], [-110, 60, TOP]], null, { w: .7, c: EDGE });
      if (!onFloor) shadow();
      marks(false); trail(0, end);
      if (!onFloor) ball();
    };

    const wake = live(stage, dt => { t += dt; if (still.matches) t = 99; draw(); return t * 240 < path.length; });
    const play = () => { t = 0; wake(); };
    const show = () => { for (const l of form.querySelectorAll('label')) { const i = l.querySelector('input'); l.querySelector('output').value = i.name === 'bounce' ? (i.value / 100).toFixed(2) : i.value; } };
    form.addEventListener('submit', e => e.preventDefault());
    form.addEventListener('input', e => { show(); if (e.target.name !== 'turn') { simulate(); t = 0; } wake(); });
    form.addEventListener('change', () => { document.getElementById('take').textContent = `Take ${++take}`; });
    document.getElementById('again').onclick = play;
    let first = true; stage.addEventListener('seen', e => { if (e.detail && first) { first = false; play(); } });
    show(); simulate();
  }

  // ---- 3. the Film Box, taken apart ----
  {
    const stage = document.getElementById('box-stage'), V = new View(stage.querySelector('canvas'), 680, 600), buttons = [...document.querySelectorAll('#parts button')];
    const gap = spring(.75); let pick = 1, hover = -1;
    const S = 105;
    const draw = () => {
      V.look(-45, 28); V.k = 1.28; V.ox = 340; V.oy = 468; V.start();
      const lit = hover < 0 ? pick : hover, u = gap.x, z1 = 92 + 24 * u, z2 = z1 + 26 + 58 * u, z3 = z2 + 14 + 66 * u;
      V.box([-S - 26, -S - 26, -8], [2 * S + 52, 2 * S + 52, 8]);
      // case, open at the top
      V.box([-S, -S, 0], [2 * S, 2 * S, 92], { lit: lit === 3 });
      V.face([[-S + 8, -S + 8, 92], [S - 8, -S + 8, 92], [S - 8, S - 8, 92], [-S + 8, S - 8, 92]], grey(238));
      // inside: two far walls and a ribbed floor, seen through the opening
      const g = V.g, I = S - 8, D = 58;
      g.save(); V.path([[-I, -I, 92], [I, -I, 92], [I, I, 92], [-I, I, 92]]); g.clip();
      V.face([[-I, -I, D], [I, -I, D], [I, I, D], [-I, I, D]], grey(214));
      for (let i = 0; i < 8; i++) V.line([[-I + 20 + i * 22, -I, D], [-I + 20 + i * 22, I, D]], { w: .8 });
      V.face([[-I, -I, D], [I, -I, D], [I, -I, 92], [-I, -I, 92]], grey(236)); V.face([[I, -I, D], [I, I, D], [I, I, 92], [I, -I, 92]], grey(226));
      g.restore();
      const L = lit === 3 ? PAPER : INK;
      for (let i = 0; i < 7; i++) V.line([[-10, S, 22 + i * 8], [80, S, 22 + i * 8]], { w: 1, c: L });
      for (const [a, b] of [[-S + 9, 9], [S - 9, 9], [-S + 9, 83], [S - 9, 83]]) V.face(V.ring(1, [a, b], 2.4, S, 14), null, { c: L });
      V.face(V.ring(1, [-62, 62], 11, S), lit === 3 ? INK : PAPER); V.face(V.ring(1, [-62, 62], 6, S), null, { c: L });
      V.face([[-S, -70, 30], [-S, 20, 30], [-S, 20, 62], [-S, -70, 62]], null, { c: L });
      for (let i = 0; i < 4; i++) V.face([[-S, 38 + i * 15, 36], [-S, 48 + i * 15, 36], [-S, 48 + i * 15, 44], [-S, 38 + i * 15, 44]], lit === 3 ? INK : grey(250), { c: L });
      const guide = (from, to) => { for (const [a, b] of [[-S, S], [S, S], [-S, -S]]) V.line([[a, b, from], [a, b, to]], { dash: [2, 5], c: EDGE }); };
      guide(92, z3);
      // graphics card
      V.box([-88, -52, z1], [176, 104, 22], { lit: lit === 2 });
      for (const x of [-46, 42]) { V.tube(2, [x, 0], 38, z1 + 22, z1 + 25); V.face(V.ring(2, [x, 0], 11, z1 + 25), grey(70)); for (let k = 0; k < 9; k++) { const a = k * .698 + u * 3; V.line([[x + Math.cos(a) * 11, Math.sin(a) * 11, z1 + 25], [x + Math.cos(a + .5) * 35, Math.sin(a + .5) * 35, z1 + 25]]); } }
      for (let i = 0; i < 14; i++) V.line([[-70 + i * 8, 52, z1 + 3], [-70 + i * 8, 52, z1 + 9]], { c: lit === 2 ? PAPER : INK });
      // the model: a plate of joined points
      V.box([-S, -S, z2], [2 * S, 2 * S, 10], { lit: lit === 1 });
      const N = [[-70, -50], [-60, 40], [-6, 0], [30, -66], [24, 62], [72, -10], [76, 54]], Z = z2 + 10, c1 = lit === 1 ? PAPER : INK;
      V.face([[-S + 10, -S + 10, Z], [S - 10, -S + 10, Z], [S - 10, S - 10, Z], [-S + 10, S - 10, Z]], null, { w: .8, c: c1 });
      for (const [a, b] of [[0, 1], [0, 2], [1, 2], [2, 3], [2, 4], [2, 5], [3, 5], [4, 6], [5, 6], [1, 4], [0, 3]]) V.line([[...N[a], Z], [...N[b], Z]], { c: c1, w: 1.2 });
      for (const q of N) V.face(V.ring(2, q, 7, Z, 24), PAPER);
      // lid with its lock
      V.box([-S, -S, z3], [2 * S, 2 * S, 12], { lit: lit === 0 });
      const T = z3 + 12, c0 = lit === 0 ? PAPER : INK;
      V.face([[-S + 10, -S + 10, T], [S - 10, -S + 10, T], [S - 10, S - 10, T], [-S + 10, S - 10, T]], null, { w: .8, c: c0 });
      const arc = r => Array.from({ length: 21 }, (_, i) => { const a = Math.PI + i / 20 * Math.PI; return [Math.cos(a) * r, -8 + Math.sin(a) * r * 1.25, T]; });
      V.face([...arc(26), ...arc(18).reverse()], PAPER);
      V.box([-36, -8, T], [72, 52, 9]); V.face(V.ring(2, [0, 14], 6, T + 9, 24), grey(60)); V.line([[0, 14, T + 9], [0, 30, T + 9]], { w: 3 });
      for (const [a, b] of [[-S + 18, -S + 18], [S - 18, -S + 18], [S - 18, S - 18], [-S + 18, S - 18]]) V.face(V.ring(2, [a, b], 3, T, 14), null, { c: c0 });
    };
    const wake = live(stage, dt => { const a = step(gap, dt); draw(); return a; });
    const mark = () => { buttons.forEach((b, i) => b.setAttribute('aria-pressed', i === pick)); wake(); };
    buttons.forEach((b, i) => { b.onclick = () => { pick = i; mark(); }; b.onpointerenter = () => { hover = i; wake(); }; b.onpointerleave = () => { hover = -1; wake(); }; });
    pointer(stage, (x, y) => { gap.t = clamp(1.05 - y, .05, 1); wake(); }, () => { gap.t = .75; wake(); });
    mark();
  }

  // ---- 4. a short sample in, a whole script out ----
  {
    const stage = document.getElementById('voice-stage'), V = new View(stage.querySelector('canvas'), 680, 400);
    const at = spring(150), lift = spring(0);
    // one bar per second: 8 for the sample, the rest for the new speech
    const bars = Array.from({ length: 30 }, (_, i) => [(i < 8 ? -78 : -58) + i * 13, 16 + 44 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * .61 + .4)) + 14 * Math.abs(Math.sin(i * 2.9))]);
    const draw = () => {
      V.look(-30, 24); V.k = 1.08; V.ox = 232; V.oy = 262; V.start();
      V.box([-92, -34, -10], [434, 68, 10]);
      for (let i = bars.length - 1; i >= 0; i--) { const [x, h] = bars[i], d = (x - at.x) / 46; V.box([x, -20, 0], [8, 40, h * (1 + .75 * lift.x * Math.exp(-d * d))], { lit: i < 8 }); }
      // studio microphone
      const m = -150, y = 0;
      V.tube(2, [m, y], 34, -10, -2, { rings: [.8] });
      V.rod([m, y, 0], [m, y, 66], 5);
      V.tube(2, [m, y], 9, 58, 66);
      V.tube(2, [m, y], 21, 66, 104);
      V.tube(2, [m, y], 21, 104, 158, { rings: [.72] });
      for (let z = 110; z < 156; z += 6) V.line(V.ring(2, [m, y], 21, z, 60).filter(q => (q[0] - m) * V.v[0] + (q[1] - y) * V.v[1] > -1).sort((a, b) => V.p(a)[0] - V.p(b)[0]), { w: .8 });
      V.tube(1, [m + 4, 84], 4, 17, 22, { lit: true });
      for (const z of [74, 94]) V.line([[m - 9, 19, z], [m + 9, 19, z]], { w: .8 });
    };
    const wake = live(stage, dt => { const a = step(at, dt), b = step(lift, dt); draw(); return a || b; });
    pointer(stage, x => { at.t = mix(-90, 330, x); lift.t = 1; wake(); }, () => { lift.t = 0; wake(); });
  }

  // ---- 5. the mouth follows the new track ----
  {
    const stage = document.getElementById('dub-stage'), V = new View(stage.querySelector('canvas'), 560, 400), head = spring(.42);
    const say = (i, s) => Math.abs(Math.sin(i * .9 * s + s) * Math.cos(i * .37 + s * 2)) * (i % 7 === 6 ? .15 : 1);
    const N = 26, X0 = -84, DX = 7.6;
    const word = (text, x, y, z, c) => { const g = V.g, o = V.p([x, y, z]), a = V.p([x + 1, y, z]), b = V.p([x, y, z - 1]); g.save(); g.transform(a[0] - o[0], a[1] - o[1], b[0] - o[0], b[1] - o[1], o[0], o[1]); g.font = `500 15px ${tok('--face')}`; g.textAlign = 'center'; g.fillStyle = c; g.fillText(text, 0, 5); g.restore(); };
    const draw = () => {
      V.look(-27, 22); V.k = 1.12; V.ox = 262; V.oy = 268; V.start();
      const f = head.x * (N - 1), i0 = Math.floor(f), amp = mix(say(i0, 1.3), say(Math.min(i0 + 1, N - 1), 1.3), f - i0);
      V.box([-190, -60, -8], [330, 190, 8]);
      // screen on its foot
      V.box([-60, -44, 0], [90, 36, 5]); V.box([-26, -32, 5], [22, 8, 26]);
      V.box([-120, -30, 30], [210, 8, 150]);
      const Y = -22, cx = -15, cz = 112, oval = (x, z, a, b, n = 40) => Array.from({ length: n }, (_, k) => { const t = k / n * 2 * Math.PI; return [x + Math.cos(t) * a, Y, z + Math.sin(t) * b]; });
      V.face([[-114, Y, 36], [84, Y, 36], [84, Y, 174], [-114, Y, 174]], grey(246), { w: .8 });
      const sh = Array.from({ length: 21 }, (_, k) => { const t = Math.PI * k / 20; return [cx + Math.cos(t) * 62, Y, 36 + Math.sin(t) * 34]; });
      V.face(sh, PAPER); V.face([[cx - 13, Y, 62], [cx + 13, Y, 62], [cx + 13, Y, 84], [cx - 13, Y, 84]], PAPER);
      V.face(oval(cx, cz, 36, 45), PAPER);
      V.face([...Array.from({ length: 19 }, (_, k) => { const t = Math.PI * k / 18; return [cx + Math.cos(t) * 38, Y, cz + 10 + Math.sin(t) * 41]; }), [cx - 30, Y, cz + 22], [cx + 8, Y, cz + 30], [cx + 31, Y, cz + 20]], grey(70));
      for (const s of [-14, 14]) { V.face(oval(cx + s, cz + 5, 3, 4, 16), INK); V.line([[cx + s - 6, Y, cz + 14], [cx + s + 6, Y, cz + 14.5]], { w: 1.2 }); }
      V.line([[cx, Y, cz + 3], [cx + 4, Y, cz - 7], [cx - 1, Y, cz - 8]]);
      V.face(oval(cx, cz - 22, mix(13, 9, amp), 1.5 + amp * 10), amp > .12 ? ACCENT : INK);
      // the two tracks: first language behind, new language in front
      [[16, .8, 'Hello', false], [84, 1.3, 'Hola', true]].forEach(([y, s, t, lit]) => {
        V.box([X0 - 6, y - 12, 0], [N * DX + 12, 24, 4]);
        for (let i = N - 1; i >= 0; i--) V.box([X0 + i * DX, y - 7, 4], [4, 14, 3 + say(i, s) * 24], { lit: lit && i <= f });
        V.box([X0 - 82, y - 4, 0], [66, 8, 30]); word(t, X0 - 49, y + 4, 15, INK);
      });
      const px = X0 + f * DX + 2; V.face([[px, 0, 4], [px, 100, 4], [px, 100, 42], [px, 0, 42]], null, { c: ACCENT, w: 1.4 });
    };
    const wake = live(stage, dt => { const a = step(head, dt); draw(); return a; });
    pointer(stage, x => { head.t = clamp((x - .2) / .6, 0, 1); wake(); }, () => { head.t = .42; wake(); });
  }

  // ---- 6. one person moves, the character moves the same way ----
  {
    const stage = document.getElementById('mocap-stage'), V = new View(stage.querySelector('canvas'), 560, 400), pose = spring(.72);
    const rad = d => d * Math.PI / 180, go = ([x, z], d, l) => [x + Math.cos(rad(d)) * l, z + Math.sin(rad(d)) * l];
    const joints = p => {
      const hip = [0, 86], neck = [mix(0, -5, p), 142], sl = [neck[0] - 19, 138], sr = [neck[0] + 19, 138], hl = [-10, 86], hr = [10, 86];
      const el = go(sl, mix(258, 168, p), 30), hal = go(el, mix(262, 105, p), 28), er = go(sr, mix(-78, 28, p), 30), har = go(er, mix(-60, 74, p), 28);
      const kl = go(hl, 262, 42), fl = go(kl, 268, 40), kr = go(hr, mix(-82, -18, p), 42), fr = go(kr, mix(-88, -52, p), 40);
      return { hip, neck, head: [neck[0] * 1.4, 166], sl, sr, hl, hr, el, hal, er, har, kl, fl, kr, fr };
    };
    const limbs = [['hl', 'kl'], ['kl', 'fl'], ['hr', 'kr'], ['kr', 'fr'], ['sl', 'el'], ['el', 'hal'], ['sr', 'er'], ['er', 'har']];
    const draw = () => {
      V.look(-24, 17); V.k = 1.24; V.ox = 268; V.oy = 316; V.start();
      const J = joints(pose.x), at = (o, k = 1) => ([x, z]) => [o + x * k, 0, z * k], P = at(-104), C = at(112, 1.06);
      V.box([-196, -46, -8], [396, 150, 8]);
      for (const o of [-104, 112]) V.face(V.ring(2, [o, 0], 34, 0), null, { w: .8, c: EDGE });
      // the character, built from blocks
      for (const [a, b] of limbs) V.rod(C(J[a]), C(J[b]), 15);
      const T = C([J.neck[0] / 2, 80]); V.box([T[0] - 23, -13, T[2]], [46, 26, 66]);
      V.face([[T[0] - 14, 13, T[2] + 34], [T[0] + 14, 13, T[2] + 34], [T[0] + 14, 13, T[2] + 54], [T[0] - 14, 13, T[2] + 54]], grey(232), { w: .8 });
      const H = C([J.head[0], 150]); V.box([H[0] - 20, -17, H[2]], [40, 34, 34], {});
      for (const s of [-9, 9]) V.face([[H[0] + s - 4, 17, H[2] + 14], [H[0] + s + 4, 17, H[2] + 14], [H[0] + s + 4, 17, H[2] + 23], [H[0] + s - 4, 17, H[2] + 23]], INK);
      // the person
      for (const [a, b] of limbs) V.rod(P(J[a]), P(J[b]), 9);
      V.face([[-12, 82], [12, 82], [16, 104], [J.sr[0] + 4, 142], [J.sl[0] - 4, 142], [-16, 104]].map(P), grey(248));
      V.rod(P(J.neck), P([J.head[0], 154]), 8);
      const g = V.g, h = V.p(P(J.head)); g.beginPath(); g.arc(h[0], h[1], 15 * V.k, 0, 7); g.fillStyle = PAPER; g.fill(); g.strokeStyle = INK; g.lineWidth = V.lw; g.stroke();
      // what the phone sees, and the points it follows
      const eye = [0, 74, 76], box = [[-60, 4], [60, 4], [60, 190], [-60, 190]].map(P);
      V.face(box, null, { c: ACCENT, w: 1.1 }); for (const q of box) V.line([eye, q], { c: ACCENT, w: 1.1 });
      for (const k of ['sl', 'sr', 'el', 'er', 'hal', 'har', 'hl', 'hr', 'kl', 'kr', 'fl', 'fr']) { const q = V.p(P(J[k])); g.beginPath(); g.arc(q[0], q[1], 3.6, 0, 7); g.fillStyle = ACCENT; g.fill(); }
      // phone on a small tripod
      for (const [a, b] of [[-16, 62], [18, 66], [2, 98]]) V.rod([0, 78, 48], [a, b, 0], 3);
      V.box([-14, 74, 48], [28, 5, 54], { dark: true }); V.box([-15, 72, 46], [30, 9, 6]);
      V.face([[-11, 79, 55], [11, 79, 55], [11, 79, 99], [-11, 79, 99]], grey(240), { w: .8 });
    };
    const wake = live(stage, dt => { const a = step(pose, dt); draw(); return a; });
    pointer(stage, x => { pose.t = x; wake(); }, () => { pose.t = .72; wake(); });
  }

  // ---- 7. the scroll story: one machine that opens and changes shape, stage by stage ----
  // x goes away from us, y to the right, z up. `s` runs from 0 (script) to 7 (finished film) and follows the scroll.
  if (document.getElementById('story')) {
    const root = document.getElementById('story'), stage = document.getElementById('machine'), V = new View(stage.querySelector('canvas'), 720, 640), steps = [...root.querySelectorAll('.step')], dots = [...root.querySelectorAll('.rail a')], notes = [...root.querySelectorAll('.slip')], pic = picture('media/t-fight.jpg');
    const ease = q => q * q * (3 - 2 * q), am = (s, a, b) => ease(clamp((s - a) / (b - a), 0, 1)), L = { w: .8 }, H = 64;
    let s = 0, goal = 0, t = 0, turn = 0, turnTo = 0, on = -1;
    const quadX = (x, y, z, b, c) => [[x, y, z], [x, y + b, z], [x, y + b, z + c], [x, y, z + c]], front = (x, y, z, b, c, f, o) => V.face(quadX(x, y, z, b, c), f, o);
    const strip = (pts, w, o) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]]; V.face([[a[0], a[1], a[2]], [b[0], b[1], b[2]], [b[0] + w, b[1], b[2]], [a[0] + w, a[1], a[2]]], ...o); } };
    // a small jointed person, facing us
    const actor = (x, y, z, k, o = {}) => {
      if (k < .03) return; const q = (a, b, c = 0) => [x + c * k, y + a * k, z + b * k], w = 5.4 * k, arm = o.arm || 0, st = o.step || 0;
      V.rod(q(4, 20), q(5 + st * 3, 0, -st * 4), w); V.rod(q(-4, 20), q(-5 - st * 3, 0, st * 4), w); V.rod(q(8, 36), q(14 + arm * 5, 26 + arm * 14), w * .8); V.rod(q(14 + arm * 5, 26 + arm * 14), q(13 + arm * 8, 16 + arm * 38), w * .8);
      V.tube(2, [x, y], 8.5 * k, z + 18 * k, z + 39 * k, { lit: o.lit }); V.rod(q(-8, 36), q(-13, 26, -3), w * .8); V.rod(q(-13, 26, -3), q(-10, 17, -8), w * .8); ball(V, q(0, 47), 7.6 * k, PAPER);
      if (o.hat) V.tube(2, [x, y], 8.5 * k, z + 51 * k, z + 54 * k, { dark: true });
    };
    const NODE = [[-28, -72, 26], [18, -58, 52], [-8, -26, 34], [30, -4, 66], [-26, 14, 28], [8, 40, 50], [26, 72, 60]], EDGE_ = [[0, 1], [0, 2], [1, 2], [1, 3], [2, 3], [2, 4], [3, 5], [4, 5], [3, 6], [5, 6]], WAY = [0, 2, 3, 6];

    const REST = [.12, 1.6, 2.62, 3.72, 4.5, 5.55, 6.25, 7]; // how far the machine has got when each step is in the middle
    const draw = () => {
      const pos = s, cw = stage.clientWidth || 1, tall = stage.clientHeight / cw; V.h = V.w * tall; const fit = Math.min(1.12, V.h / 600), at = (list) => { const i = Math.min(Math.floor(pos), 6), f = pos - i; return mix(list[i], list[i + 1], ease(f)); };
      V.look(-61 + turn * 9 + at([3, 0, -3, 2, 6, -2, -4, 0]), at([24, 27, 29, 25, 27, 23, 22, 20])); V.k = fit * at([1.5, 1.5, 1.5, 1.46, 1.42, 1.26, 1.26, 1.24]); V.ox = V.oy = 0; const c = V.p([-6, at([-38, -38, -38, -40, -38, 10, 4, 8]), at([66, 72, 70, 80, 74, 78, 78, 88])]); V.ox = V.w / 2 - c[0]; V.oy = V.h / 2 - c[1]; V.start(); play(at(REST), Math.round(pos));
    };
    const play = (s, stageNo) => {
      const g = V.g, open = am(s, .62, 1.25), rise = am(s, .85, 1.35), cast = am(s, 1.0, 1.55), alone = am(s, 1.75, 2.2), net = am(s, 1.85, 2.5) * (1 - am(s, 2.85, 3.3)), set = am(s, 2.95, 3.65) * (1 - am(s, 6.35, 6.85)), solid = am(s, 3.3, 3.7), crane = am(s, 2.8, 3.5) * (1 - am(s, 6.3, 6.9)), desk = am(s, 3.7, 4.2) * (1 - am(s, 4.8, 5.25)), film = am(s, 4.75, 5.5), voice = am(s, 5.7, 6.2), final = am(s, 6.45, 7);
      const beat = still.matches ? .6 : Math.abs(Math.sin(t * 6.3) * Math.cos(t * 2.1));

      // floor plate with eight lamps, one for each stage
      const E = mix(124, 226, am(s, 4.5, 5.1)), gap = (E + 198) / 8; V.box([-128, -214, -14], [250, E + 214, 14]); V.face([[-122, -208, 0], [116, -208, 0], [116, E - 6, 0], [-122, E - 6, 0]], null, { w: .6, c: EDGE });
      for (let i = 0; i < 8; i++) front(-128, -194 + i * gap, -10, gap * .66, 6, i <= stageNo ? ACCENT : PAPER, L);

      // lid: closed roof, then back wall, then the big screen
      { const a = open * Math.PI / 2, W = 98 * (1 + .26 * final), D = 110 * (1 + .26 * final), P = (u, v, n = 0) => [55 - v * Math.cos(a) + n * Math.sin(a), u, H + v * Math.sin(a) + n * Math.cos(a)];
        const roof = () => { V.face([P(-W, 0, 6), P(W, 0, 6), P(W, D, 6), P(-W, D, 6)], PAPER); V.face([P(-W + 7, 7, 6), P(W - 7, 7, 6), P(W - 7, D - 7, 6), P(-W + 7, D - 7, 6)], null, L); };
        const rim = () => { V.face([P(-W, D), P(W, D), P(W, D, 6), P(-W, D, 6)], open > .5 ? PAPER : grey(229)); V.face([P(W, 0), P(W, D), P(W, D, 6), P(W, 0, 6)], grey(243)); };
        const inside = () => { V.face([P(-W, 0), P(W, 0), P(W, D), P(-W, D)], grey(236)); const w = W - 6, d = D - 6, Q = (u, v) => P(-w + 2 * w * u, 6 + (d - 6) * v); V.face([Q(0, 0), Q(1, 0), Q(1, 1), Q(0, 1)], grey(250), L);
          const wipe = (k, fn) => { if (k <= .01) return; g.save(); V.path([Q(0, 0), Q(k, 0), Q(k, 1), Q(0, 1)]); g.clip(); fn(); g.restore(); if (k < .99) V.line([Q(k, 0), Q(k, 1)], { c: ACCENT, w: 2 }); };
          wipe(am(s, 1.7, 2.3), () => { for (let i = 1; i < 12; i++) V.line([Q(i / 12, 0), Q(i / 12, 1)], { w: .5, c: EDGE }); for (let i = 1; i < 7; i++) V.line([Q(0, i / 7), Q(1, i / 7)], { w: .5, c: EDGE }); });
          wipe(am(s, 3.0, 3.7), () => { V.face([Q(0, 0), Q(1, 0), Q(1, 1), Q(0, 1)], grey(248), L); const R = [[0, .3], [.14, .52], [.24, .4], [.4, .74], [.52, .5], [.66, .64], [.82, .36], [1, .5]]; V.face([Q(0, 0), ...R.map(q => Q(...q)), Q(1, 0)], grey(230)); V.face([Q(0, 0), Q(0, .2), Q(.3, .3), Q(.62, .18), Q(1, .3), Q(1, 0)], grey(214)); V.face(arcPts(.76, .78, .045, .085, 0, 6.283).map(q => Q(...q)), s > 3.6 && s < 4.6 ? ACCENT : PAPER); });
          wipe(am(s, 5.7, 6.2), () => { V.face([Q(0, 0), Q(1, 0), Q(1, 1), Q(0, 1)], grey(238), L); person(V, ([u, v]) => Q(.24 + u * .0052, v * .0098), { say: beat, hair: 60 }); });
          if (pic.naturalWidth) wipe(am(s, 6.4, 6.95), () => onto(V, Q(0, 1), Q(1, 1), Q(0, 0), 800, 450, c => c.drawImage(pic, 0, 0, 800, 450)));
          if (final > .5) V.face([Q(0, 0), Q(1, 0), Q(1, 1), Q(0, 1)], null, { c: ACCENT, w: 2.4 }); };
        if (open > .02) { if (Math.sin(a) * -V.v[0] < Math.cos(a) * V.v[2] - .02) roof(); else inside(); rim();
          for (const y of [-70, 70]) V.tube(1, [55, H + 1], 4, y - 9, y + 9); }
        // a lamp on a rail along the top edge
        if (set > .05) { const y = Math.sin(s > 3.6 && s < 4.7 ? t * .9 : .7) * 62, top = P(0, D)[2]; V.box([44, y - 9, top + 6], [16, 18, 10 * set], { lit: s > 3.6 && s < 4.6 }); if (s > 3.4 && s < 5) for (const d of [-14, 0, 14]) V.line([[50, y, top + 4], [-8, -20 + d, H + 40]], { c: ACCENT, w: 1, a: .7 * desk, dash: [2, 5] }); }
        V.lid = () => { if (open <= .02) { roof(); rim(); } };
      }

      // case
      V.box([-55, -98, 0], [110, 196, H]);
      if (open > .02) { const zp = mix(8, H + 3, rise), hole = [[-50, -93, H], [50, -93, H], [50, 93, H], [-50, 93, H]]; g.save(); V.path(hole); g.clip(); V.face(hole, grey(90)); V.face([[50, -93, H], [50, 93, H], [50, 93, 0], [50, -93, 0]], grey(200)); V.face([[-50, -93, zp], [50, -93, zp], [50, 93, zp], [-50, 93, zp]], PAPER); g.restore(); if (zp > H) V.box([-50, -93, H], [100, 186, zp - H]); V.face(hole.map(q => [q[0], q[1], Math.max(H, zp)]), null, L); }
      const Z = H + 3;

      // everything that stands on the stage, the furthest first
      if (rise > .5) {
        const things = [], add = (x, y, fn) => things.push([V.near([x, y, 0]), fn]);
        if (alone < 1) { add(60, 0, () => { V.face(V.ring(2, [0, 0], 46 * cast, Z), grey(244)); V.face(V.ring(2, [0, 0], 41 * cast, Z), null, L); }); }
        for (let i = 0; i < 6; i++) { const a = i * 1.0472 + .5 + (s - 1) * 1.6 + (still.matches ? 0 : t * .25) * (1 - alone), me = i === 3, x = Math.cos(a) * 34, y = Math.sin(a) * 34, X = me ? mix(x, -18, alone) : x, Y = me ? mix(y, -20, alone) : y, k = cast * (me ? 1 : 1 - alone) * (1 - am(s, 6.35, 6.8)); add(X, Y, () => actor(X, Y, Z, k * [.86, 1, .92, 1.04, .9, .98][i], { lit: me && s > 1.35, hat: i % 3 === 1, arm: me ? s > 3.6 && s < 4.7 ? .5 + .5 * Math.sin(t * 1.8) : am(s, 2.9, 3.4) * .8 : 0, step: me && s > 2.8 ? .6 : 0 })); }
        if (net > .01) NODE.forEach(([x, y, h], i) => add(x, y, () => { V.face(V.ring(2, [x, y], 5, Z, 16), PAPER, L); V.rod([x, y, Z], [x, y, Z + h * net], 1.8); }));
        if (set > .01) {
          V.ghost = false; const G = fn => () => { V.ghost = solid < .5; fn(); V.ghost = false; };
          const tree = (x, y, h, r) => add(x, y, G(() => { V.tube(2, [x, y], 3, Z, Z + h * .4 * set); V.tube(2, [x, y], r * set, Z + h * .38 * set, Z + h * .6 * set); V.tube(2, [x, y], r * .74 * set, Z + h * .6 * set, Z + h * .82 * set); V.tube(2, [x, y], r * .42 * set, Z + h * .82 * set, Z + h * set); }));
          tree(26, -72, 62, 15); tree(34, -44, 44, 11); tree(30, 74, 56, 14);
          for (const [i, y] of [[0, 72], [1, 52], [2, 32]]) add(-4, y, G(() => V.box([-16, y - 10, Z], [34, 20, (36 - i * 11) * set])));
          add(-34, -66, G(() => V.box([-42, -78, Z], [16, 24, 11 * set]))); add(22, 4, G(() => { V.box([18, -12, Z], [8, 7, 42 * set]); V.box([18, 12, Z], [8, 7, 42 * set]); V.box([16, -16, Z + 42 * set], [12, 39, 7 * set]); }));
          const hop = [[72, 36], [52, 25], [32, 14], [8, 0]], T = still.matches ? 1.4 : (t * 1.1) % 3.6, i = Math.min(2, Math.floor(T)), f = clamp(T - i, 0, 1), arc = u => { const q = u * 3, j = Math.min(2, Math.floor(q)), r = q - j; return [-6, mix(hop[j][0], hop[j + 1][0], r), Z + mix(hop[j][1], hop[j + 1][1], r) + 84 * r * (1 - r) + 6]; };
          if (solid > .5) add(-20, 60, () => { V.line(Array.from({ length: 46 }, (_, n) => arc(n / 45)), { c: ACCENT, w: 1.2, dash: [1, 4] }); ball(V, arc((i + f) / 3), 6, ACCENT); });
        }
        things.sort((a, b) => a[0] - b[0]).forEach(q => q[1]());
        if (net > .01) { const top = ([x, y, h]) => [x, y, Z + h * net], grow = still.matches ? 3 : Math.min(3, (t * .9) % 4.6); for (const [a, b] of EDGE_) V.line([top(NODE[a]), top(NODE[b])], { w: 1.1, a: net }); for (let i = 0; i < 3; i++) { const f = clamp(grow - i, 0, 1), a = top(NODE[WAY[i]]), b = top(NODE[WAY[i + 1]]); if (f > 0) V.line([a, a.map((v, k) => mix(v, b[k], f))], { c: ACCENT, w: 3, a: net }); } NODE.forEach((n, i) => ball(V, top(n), 6 * net, WAY.indexOf(i) >= 0 && WAY.indexOf(i) <= grow ? ACCENT : PAPER)); }
      }
      V.lid();
      // the script goes in through a slot
      { const p = am(s, .06, .66), h = 104 * (1 - p); V.face([[-6, -46, H + 6], [6, -46, H + 6], [6, 46, H + 6], [-6, 46, H + 6]].map(q => open > .02 ? [0, 0, -999] : q), grey(70)); if (h > 1 && open <= .02) { front(0, -40, H + 6, 80, h, PAPER); const n = still.matches ? 9 : Math.min(9, t * 6); for (let i = 0; i < n; i++) { const z = H + 6 + h - 14 - i * 10; if (z > H + 9) V.line([[0, -30, z], [0, -30 + [44, 58, 52, 24, 60, 48, 56, 34, 50][i], z]], { w: 1.5, c: i === 3 ? ACCENT : INK }); } } }

      // face of the case: a small display, vents, a dial, screws
      front(-55, -84, 30, 74, 26, grey(44)); for (let i = 0; i < 4; i++) { const w = [40, 56, 30, 48][(i + stageNo) % 4], k = still.matches ? 1 : clamp((t * 1.6 - i * .3) % 4, 0, 1); V.line([[-55, -78, 50 - i * 5.4], [-55, -78 + w * k, 50 - i * 5.4]], { c: i === stageNo % 4 ? ACCENT : grey(225), w: 1.5 }); }
      for (let i = 0; i < 6; i++) V.line([[-55, 42, 30 + i * 5], [-55, 86, 30 + i * 5]], L); for (const [y, r] of [[8, 11], [28, 5]]) { V.tube(0, [y, 43], r, -55, -60); } { const a = s * .8 + 2; V.line([[-60, 8, 43], [-60, 8 + Math.cos(a) * 8, 43 + Math.sin(a) * 8]], { w: 2, c: ACCENT }); }
      front(-55, -74, 6, 148, 20, desk > .05 ? grey(60) : PAPER, L); if (desk < .05) V.line([[-55, -12, 16], [-55, 12, 16]], { w: 2.4 }); for (const [y, z] of [[-94, 4], [94, 4], [-94, 60], [94, 60]]) V.face(V.ring(0, [y, z], 1.8, -55, 10), INK, { line: false });

      // camera on its crane, on the left
      { const z = 16 + 74 * crane + (s > 3.6 && s < 4.7 ? Math.sin(t * 1.1) * 12 * desk : 0), y = -166; if (crane > .3) { const lens = [0, y + 34, z + 13], q = [[-34, -36, Z + 2], [16, -36, Z + 2], [16, -36, Z + 62], [-34, -36, Z + 62]]; for (const e of q) V.line([lens, e], { c: ACCENT, w: 1.3, a: (crane - .3) / .7 }); V.face(q, null, { c: ACCENT, w: 1.8 }); }
        V.box([-26, y - 26, 0], [52, 52, 8]); V.tube(2, [0, y], 9, 8, Math.max(9, z * .6)); V.tube(2, [0, y], 5.5, Math.max(9, z * .6), z); V.tube(1, [0, z + 13], 9, y + 20, y + 32); V.tube(1, [0, z + 13], 12, y + 30, y + 38, { dark: true }); V.box([-13, y - 22, z], [26, 42, 26]); for (const d of [-13, 9]) { V.tube(0, [y + d, z + 38], 12, -7, 7, { rings: [.3] }); for (let i = 0; i < 3; i++) { const a = i * 2.094 + s * 4; V.line([[-7, y + d + Math.cos(a) * 4, z + 38 + Math.sin(a) * 4], [-7, y + d + Math.cos(a) * 9.5, z + 38 + Math.sin(a) * 9.5]]); } } front(-13, y - 17, z + 5, 20, 14, null, L); V.face(V.ring(0, [y + 11, z + 13], 4, -13, 18), ACCENT); }

      // two ways out on the right: the reel, or the video model behind it
      if (film > .01) { const alt = still.matches ? 0 : Math.floor(t / 2.4) % 2, busy = s > 4.6 && s < 5.6, y0 = 98, y1 = mix(98, 178, film), R = 36 * film, z1 = 52; V.face(quadX(30, 98, 14, 0, 0), null); V.box([26, 112, 0], [44, 64 * film, 8]); V.tube(1, [48, 36], 24 * film, 112, 112 + 66 * film, { lit: busy && alt === 1, rings: [.7, .35] }); for (const y of [126, 144, 160]) if (film > .8) V.line(V.ring(1, [48, 36], 24, y, 50).filter(q => (q[0] - 48) * V.v[0] + (q[2] - 36) * V.v[2] > -1).sort((a, b) => V.p(a)[1] - V.p(b)[1]), { w: .8, c: busy && alt ? PAPER : INK });
        V.box([-34, y1 - 24, 0], [30, 48 * film, 6]); V.box([-16, y1 - 4, 6], [6, 8, (z1 - 6) * film]); const zt = z1 + R - 2, path = [[-28, y0, 40], [-28, mix(y0, y1, .5), mix(40, zt, .62)], [-28, y1, zt]]; strip(path, 14, [grey(52)]); const run = still.matches ? 0 : (t * .5) % 1; for (let i = 0; i < 9; i++) { const u = (i + run) / 9, k = u < .5 ? 0 : 1, f = u * 2 - k, a = path[k], b = path[k + 1], m = a.map((v, n) => mix(v, b[n], f)); V.line([[m[0] + 2, m[1], m[2]], [m[0] + 12, m[1], m[2]]], { c: PAPER, w: 2 }); }
        V.tube(0, [y1, z1], R, -30, -14, { lit: busy && alt === 0, rings: [.94] }); if (R > 8) { for (let i = 0; i < 5; i++) { const a = i * 1.2566 + (still.matches ? 0 : t * 1.4); V.face(V.ring(0, [y1 + Math.cos(a) * R * .58, z1 + Math.sin(a) * R * .58], R * .2, -30, 22), PAPER, L); } V.face(V.ring(0, [y1, z1], R * .16, -30, 18), PAPER); } }

      // the desk slides out of the case
      if (desk > .02) { const X = -55 - 60 * desk; V.box([X, -74, 6], [60 * desk, 148, 18]); if (desk > .5) for (let i = 0; i < 6; i++) { const y = -58 + i * 23, k = .5 + .36 * Math.sin(t * 1.4 + i * 1.8), x = mix(X + 6, -61, k); V.line([[X + 7, y, 24], [-60, y, 24]], { w: 2 }); V.box([x - 4, y - 7, 24], [8, 14, 6], { lit: i % 2 === 0 }); } front(X, -20, 11, 40, 7, grey(248), L); }

      // sound bars along the front. At the end they even out and become frames, every second one new
      if (voice > .01) { V.tube(2, [-92, -150], 17 * voice, 0, 5, { rings: [.8] }); V.rod([-92, -150, 5], [-92, -150, 5 + 46 * voice], 4); V.tube(2, [-92, -150], 11 * voice, 5 + 46 * voice, 5 + 84 * voice, { lit: s > 5.6 && s < 6.5, rings: [.7] }); for (let q = 58; q < 86; q += 5) if (voice > .95) V.line(V.ring(2, [-92, -150], 11, q, 40).filter(e => (e[0] + 92) * V.v[0] + (e[1] + 150) * V.v[1] > 0).sort((a, b) => V.p(a)[0] - V.p(b)[0]), L);
        for (let i = 0; i < 25; i++) { const wave = 5 + 30 * Math.abs(Math.sin(i * 1.7 + (still.matches ? 0 : t * 4)) * Math.cos(i * .53)), made = i % 2, h = mix(wave, 27 * (made ? final : 1), final) * voice; if (h > .6) V.box([mix(-98, -106, final), -112 + i * 13, 0], [mix(8, 30, final), mix(7, 2.4, final), h], { lit: s < 6.5 ? i < 8 : !!made }); } }
    };

    // where the scroll is: each step has its own rest, the change happens between two steps
    const small = () => matchMedia('(max-width: 960px)').matches;
    const read = () => { const line = innerHeight * (small() ? .74 : .5), m = steps.map(e => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; }); let v = 0; if (line >= m[7]) v = 7; else if (line > m[0]) { const i = m.findIndex((q, k) => line >= q && line < m[k + 1]); v = i + clamp(((line - m[i]) / (m[i + 1] - m[i]) - .22) / .56, 0, 1); } goal = still.matches ? Math.round(v) : v; const n = Math.round(v); if (n !== on) { on = n; steps.forEach((e, i) => e.classList.toggle('now', i === n)); notes.forEach(e => { const d = e.dataset.s - n; e.classList.toggle('now', !d); e.classList.toggle('gone', d < 0); }); dots.forEach((e, i) => { e.classList.toggle('done', i <= n); i === n ? e.setAttribute('aria-current', 'step') : e.removeAttribute('aria-current'); }); } wake(); };
    let first = true;
    const wake = live(stage, dt => { t += dt; const d = goal - s; s = still.matches || first ? goal : s + d * Math.min(1, dt * 9); first = false; if (Math.abs(goal - s) < .001) s = goal; turn += (turnTo - turn) * Math.min(1, dt * 6); draw(); return !still.matches || s !== goal; });
    addEventListener('scroll', read, { passive: true }); addEventListener('resize', read); pic.onload = () => wake(); read();
    pointer(stage, x => { turnTo = still.matches ? 0 : (.5 - x) * 2; }, () => { turnTo = 0; });
    window.story = { get s() { return s; }, get goal() { return goal; } };
  }

  // ---- 8. phone, ring light and product, for UGC-style videos ----
  {
    const stage = document.getElementById('ugc-stage'), V = new View(stage.querySelector('canvas'), 460, 300), turn = spring(-34), glow = spring(0);
    const draw = () => {
      V.look(turn.x, 18); V.k = 1.26; V.ox = 226; V.oy = 232; V.start(); V.box([-150, -60, -8], [300, 130, 8]);
      const can = () => { V.tube(2, [84, 14], 22, 0, 4); V.tube(2, [84, 14], 24, 4, 74); V.tube(2, [84, 14], 21, 74, 79, { rings: [.8, .3] }); const band = (z, w) => V.line(V.ring(2, [84, 14], 24, z, 60).filter(q => (q[0] - 84) * V.v[0] + (q[1] - 14) * V.v[1] > 0).sort((a, b) => V.p(a)[0] - V.p(b)[0]), { w }); band(22, .8); band(56, .8); };
      can(); for (const [a, b] of [[-92, 24], [-24, 28], [-56, -46]]) V.rod([-56, -12, 34], [a, b, 0], 3); V.rod([-56, -12, 20], [-56, -12, 66], 5);
      const r = (R, y) => V.ring(1, [-56, 118], R, y, 60), g = V.g, sub = (o, i, fill) => { g.beginPath(); for (const q of [o, i.slice().reverse()]) { q.forEach((p, k) => { const [x, y] = V.p(p); k ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); } g.fillStyle = fill; g.fill('evenodd'); g.strokeStyle = INK; g.lineWidth = V.lw; g.stroke(); };
      sub(r(56, -18), r(42, -18), grey(226)); sub(r(56, -8), r(42, -8), `rgb(${mix(255, 255, glow.x)},${mix(254, 203, glow.x)},${mix(252, 166, glow.x)})`);
      V.box([-73, -12, 82], [34, 4, 70], { dark: true }); const P = ([u, v]) => [-71 + u * .3, -8, 86 + v * .62]; V.face([[0, 0], [100, 0], [100, 100], [0, 100]].map(P), grey(250), { w: .8 }); person(V, ([u, v]) => P([u, v * .62]), { say: glow.x * .7, hair: 90 });
      V.face(V.ring(1, [-56, 146.5], 1.6, -8, 12), ACCENT, { line: false });
    };
    const wake = live(stage, dt => { const a = step(turn, dt), b = step(glow, dt); draw(); return a || b; }); pointer(stage, x => { turn.t = mix(-50, -16, x); glow.t = 1; wake(); }, () => { turn.t = -34; glow.t = 0; wake(); });
  }

  // ---- 9. one face in three sets. The eyes follow the pointer ----
  {
    const stage = document.getElementById('face-stage'), V = new View(stage.querySelector('canvas'), 460, 300), ex = spring(0), ey = spring(0), lit = spring(1);
    const draw = () => {
      V.look(-30, 18); V.k = 1.18; V.ox = 240; V.oy = 238; V.start(); V.box([-196, -40, -8], [370, 80, 8]);
      [2, 1, 0].forEach(i => { const x = -186 + i * 120, on = Math.round(lit.x) === i; V.box([x + 30, -20, 0], [40, 30, 5]); V.box([x + 45, -8, 5], [10, 6, 22]); V.box([x, -6, 26], [106, 7, 122], { lit: on }); const P = ([u, v]) => [x + 5 + u * .96, 1, 31 + v * 1.12]; V.face([[0, 0], [100, 0], [100, 100], [0, 100]].map(P), grey([250, 244, 236][i]), { w: .8 });
        if (i === 0) for (let k = 0; k < 4; k++) V.line([[8, 70 + k * 7], [92, 70 + k * 7]].map(P), { w: .6, c: EDGE }); if (i === 1) V.face([[64, 58], [94, 58], [94, 92], [64, 92]].map(P), PAPER, { w: .7 }); if (i === 2) { V.line([[0, 44], [30, 66], [48, 50], [78, 78], [100, 56]].map(P), { w: .7 }); }
        person(V, P, { ex: ex.x, ey: ey.x, top: [PAPER, grey(96), grey(212)][i], collar: i !== 1, hair: 60, say: 0 }); });
    };
    const wake = live(stage, dt => { const r = [ex, ey, lit].map(q => step(q, dt)).some(Boolean); draw(); return r; }); pointer(stage, (x, y) => { ex.t = (x - .5) * 7; ey.t = (.45 - y) * 5; lit.t = Math.min(2, Math.floor(x * 3)); wake(); }, () => { ex.t = ey.t = 0; lit.t = 1; wake(); });
  }

  // ---- 9b. avatars: whoever performs, the face on the screen stays the same ----
  if (document.getElementById('avatar-stage')) {
    const stage = document.getElementById('avatar-stage'), V = new View(stage.querySelector('canvas'), 460, 330), lean = spring(0), lit = spring(1); let t = 0, over = false;
    const draw = () => {
      const on = Math.round(lit.x), say = still.matches ? .4 : Math.abs(Math.sin(t * 5) * Math.cos(t * 1.7)); V.look(-34, 20); V.k = 1.16; V.ox = 228; V.oy = 262; V.start(); V.box([-140, -120, -8], [270, 190, 8]); V.box([-20, 40, 0], [40, 20, 6]); V.box([-5, 46, 6], [10, 7, 62]); V.box([-92, 44, 68], [184, 8, 134]);
      const P = ([u, v]) => [-86 + u * 1.72, 44, 74 + v * 1.22]; V.face([[0, 0], [100, 0], [100, 100], [0, 100]].map(P), grey(240), { w: .8 }); person(V, P, { ex: lean.x * 3, ey: 0, say, hair: 60, collar: true });
      [2, 1, 0].forEach(i => { const x = -112 + i * 70, y = -74, k = i === on, h = [34, 44, 38][i], d = k ? lean.x * 8 : 0; V.face(V.ring(2, [x, y], 24, 0), k ? grey(250) : null, { w: .8, c: k ? ACCENT : EDGE }); V.tube(2, [x, y], [13, 11, 17][i], 0, h, { lit: k }); V.rod([x + 12, y, h - 8], [x + 24 + d, y - 6, h - 4 + (k ? say * 22 : -16)], 6); V.rod([x - 12, y, h - 8], [x - 22 + d, y - 6, h - 22], 6); ball(V, [x + d * .4, y, h + 12], 12, PAPER); if (i === 1) V.tube(2, [x + d * .4, y], 13, h + 20, h + 25, { dark: true }); if (i === 2) ball(V, [x + d * .4 + 3, y + 3, h + 26], 6, grey(70));
        if (k) V.line([[x + d * .4, y, h + 26], P([50, 58])], { c: ACCENT, w: 1.6, dash: [2, 4] }); });
    };
    const wake = live(stage, dt => { t += dt; if (!over && !still.matches) { lit.t = Math.floor(t / 2.6) % 3; lean.t = Math.sin(t * 1.6) * .7; } [lean, lit].forEach(q => step(q, dt)); draw(); return !still.matches; });
    pointer(stage, x => { over = true; lit.t = Math.min(2, Math.floor(x * 3)); lean.t = (x * 3 % 1 - .5) * 2; wake(); }, () => { over = false; });
  }

  // ---- 10. motion design: squares roll into circles, in time ----
  {
    const stage = document.getElementById('motion-stage'), V = new View(stage.querySelector('canvas'), 460, 300), N = 8, M = 5, cell = Array.from({ length: N * M }, () => spring(0)); let px = .3, py = .5, t = 0, over = false;
    const ease = q => q < .5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2;
    const draw = () => { V.start(); const g = V.g; g.lineWidth = V.lw * 1.1; cell.forEach((c, i) => { const a = i % N, b = Math.floor(i / N), q = c.x, S = 38; g.save(); g.translate(230 + (a - (N - 1) / 2) * 52, 150 + (b - (M - 1) / 2) * 52); g.rotate(q * Math.PI / 2); const s = S * (1 - .28 * Math.sin(Math.min(q, 1) * Math.PI)); g.beginPath(); g.roundRect(-s / 2, -s / 2, s, s, mix(2, s / 2, clamp(q, 0, 1))); const hot = Math.abs(a - Math.round(px * (N - 1))) + Math.abs(b - Math.round(py * (M - 1))) === 0; g.fillStyle = hot ? ACCENT : q > .5 ? grey(70) : PAPER; g.fill(); g.strokeStyle = INK; g.stroke(); g.restore(); }); };
    const wake = live(stage, dt => { if (still.matches) { cell.forEach((c, i) => c.x = (i % N) / (N - 1)); draw(); return false; } t += dt; if (!over) { px = .5 + .5 * Math.sin(t * .7); py = .5 + .5 * Math.sin(t * 1.1 + 1); } cell.forEach((c, i) => { const d = Math.hypot(i % N - px * (N - 1), Math.floor(i / N) - py * (M - 1)); c.t = ease(clamp(1.25 - d / 3.6, 0, 1)); c.x += (c.t - c.x) * Math.min(1, dt * 7); }); draw(); return true; });
    pointer(stage, (x, y) => { over = true; px = x; py = y; wake(); }, () => { over = false; });
  }

  // ---- 11. new frames between the real ones ----
  {
    const stage = document.getElementById('frames-stage'), V = new View(stage.querySelector('canvas'), 460, 260), box = document.getElementById('frames'); let t = 0, amount = spring(1);
    const at = u => [mix(-150, 150, u), 0, 20 + 110 * Math.abs(Math.cos(u * Math.PI * 1.5)) * (1 - u * .45)];
    const draw = () => {
      V.look(-22, 16); V.k = 1.16; V.ox = 230; V.oy = 188; V.start(); V.box([-178, -34, -8], [356, 78, 8]); const n = 28, real = 4, u = (t * .34) % 1, step1 = Math.floor(u * n), shown = box.checked ? step1 : step1 - step1 % real;
      for (let i = n; i >= 0; i--) { const q = at(i / n), r = i % real === 0; if (!r && amount.x < .02) continue; V.line([[q[0], 40, 0], [q[0], r ? 26 : 33, 0]], { w: 1, a: r ? 1 : amount.x, c: r ? INK : ACCENT }); const [x, y] = V.p(q), g = V.g; g.globalAlpha = r ? 1 : amount.x; g.beginPath(); g.arc(x, y, 14 * V.k, 0, 7); g.fillStyle = PAPER; g.fill(); g.strokeStyle = r ? INK : ACCENT; g.lineWidth = V.lw; g.stroke(); g.globalAlpha = 1; }
      ball(V, at(shown / n), 14, ACCENT);
    };
    const wake = live(stage, dt => { t += dt; step(amount, dt); if (still.matches) t = 1.2; draw(); return !still.matches; }); box.addEventListener('change', () => { amount.t = box.checked ? 1 : 0; wake(); });
  }

  // ---- 12. a small world you can walk in ----
  {
    const stage = document.getElementById('world-stage'), V = new View(stage.querySelector('canvas'), 560, 320), N = 11, S = 30, x = spring(4), y = spring(6), turn = spring(-45), H = (i, j) => 8 + 10 * Math.round(2.2 + 2 * Math.sin(i * .8 + .6) * Math.cos(j * .62) + (i > 7 && j < 4 ? 2.4 : 0)), HH = Array.from({ length: N * N }, (_, k) => Math.max(8, H(k % N, Math.floor(k / N))));
    const h = (i, j) => HH[clamp(Math.round(j), 0, N - 1) * N + clamp(Math.round(i), 0, N - 1)], z = spring(h(4, 6));
    const draw = () => { V.look(turn.x, 30); V.k = 1; V.ox = 280; V.oy = 196; V.start(); const mid = (N - 1) / 2, wi = Math.round(x.x), wj = Math.round(y.x), order = Array.from({ length: N * N }, (_, k) => [k % N, Math.floor(k / N)]).sort((a, b) => V.near([...a, 0]) - V.near([...b, 0]));
      for (const [i, j] of order) { const X = (i - mid) * S - S / 2, Y = (j - mid) * S - S / 2, on = i === wi && j === wj; V.box([X, Y, -6], [S, S, 6 + h(i, j)], {}); if (on) { V.face([[X + 4, Y + 4, h(i, j)], [X + S - 4, Y + 4, h(i, j)], [X + S - 4, Y + S - 4, h(i, j)], [X + 4, Y + S - 4, h(i, j)]], null, { c: ACCENT, w: 1.6 }); }
        if (!on && (i * 7 + j * 5) % 13 === 0) { const c = [X + S / 2, Y + S / 2]; V.tube(2, c, 2.4, h(i, j), h(i, j) + 10); V.tube(2, c, 9, h(i, j) + 10, h(i, j) + 14); V.tube(2, c, 6, h(i, j) + 14, h(i, j) + 22); }
        if (on) { const c = [(x.x - mid) * S, (y.x - mid) * S]; V.tube(2, c, 7, z.x, z.x + 22, { lit: true }); ball(V, [...c, z.x + 30], 7.5, PAPER); } } };
    const wake = live(stage, dt => { const r = [x, y, z, turn].map(q => step(q, dt)).some(Boolean); draw(); return r; });
    const to = (i, j) => { x.t = clamp(i, 0, N - 1); y.t = clamp(j, 0, N - 1); z.t = h(x.t, y.t); turn.t = -45 + (x.t - 5) * 1.6; wake(); };
    stage.addEventListener('pointermove', e => { const r = stage.getBoundingClientRect(), a = ((e.clientX - r.left) / r.width * 560 - V.ox) / S, b = ((e.clientY - r.top) / r.height * 320 - V.oy + 24) / S / V.se, c = V.ca, d = V.sa; to(Math.round(a * c + b * d + 5), Math.round(b * c - a * d + 5)); });
    stage.addEventListener('keydown', e => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (k) { e.preventDefault(); to(x.t + k[0], y.t + k[1]); } });
  }
})();
