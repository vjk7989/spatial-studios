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
    face(pts, fill, o = {}) { const g = this.g; this.path(pts); if (fill) { g.globalAlpha = o.fa ?? 1; g.fillStyle = fill; g.fill(); g.globalAlpha = 1; } if (o.line !== false) { g.strokeStyle = o.c || INK; g.lineWidth = (o.w || 1) * this.lw; g.stroke(); } }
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
      g.fillStyle = t.lit ? '#d94f00' : t.dark ? grey(50) : grey(234); g.fill(); g.strokeStyle = INK; g.lineWidth = this.lw; g.stroke();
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

  // ---- 2. the shot you can change ----
  {
    const stage = document.getElementById('shot-stage'), V = new View(stage.querySelector('canvas'), 680, 560), form = document.getElementById('shot');
    const R = 15, TOP = 110, EDGE_X = 124, FLOOR_X = 235, G = 620;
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

  // ---- helpers shared by the newer figures ----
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

  // ---- 7. the whole pipeline as one machine ----
  {
    const stage = document.getElementById('machine'), V = new View(stage.querySelector('canvas'), 1240, 560), list = [...document.querySelectorAll('#stages button')], toggle = document.getElementById('tour');
    const W = [135, 145, 145, 245, 140, 150, 125, 160], C = []; let edge = -622; for (const w of W) { C.push(edge + w / 2); edge += w; }
    const END = edge, run = spring(C[0]), cam = spring(C[0]), heat = W.map((_, i) => spring(i ? 0 : 1)), pics = [picture('media/t-rabbit.jpg')];
    let now = 0, hover = -1, touring = !still.matches, inView = false, clock = 0, turn = 0, held = 0, X = 0;
    const s = q => [q[0] + X, q[1], q[2]];
    const box = (x, y, z, a, b, c, t) => V.box([X + x, y, z], [a, b, c], t), face = (q, f, o) => V.face(q.map(s), f, o), line = (q, o) => V.line(q.map(s), o), rod = (a, b, w) => V.rod(s(a), s(b), w);
    const tube = (ax, c, r, a, b, t) => ax === 0 ? V.tube(0, c, r, X + a, X + b, t) : V.tube(ax, [X + c[0], c[1]], r, a, b, t);
    const ring = (ax, c, r, at, n) => ax === 0 ? V.ring(0, c, r, X + at, n) : V.ring(ax, [X + c[0], c[1]], r, at, n);
    const L = { w: .8 }, front = (x, z, a, c, y, f, o) => face([[x, y, z], [x + a, y, z], [x + a, y, z + c], [x, y, z + c]], f, o);
    const screws = (x, z, a, c, y) => { for (const [i, j] of [[3, 3], [a - 3, 3], [3, c - 3], [a - 3, c - 3]]) V.face(ring(1, [x + i, z + j], 1.2, y, 8), INK, { line: false }); };
    const vents = (x, z, n, a, y, d = 4) => { for (let i = 0; i < n; i++) line([[x, y, z + i * d], [x + a, y, z + i * d]], L); };
    const wire = (P, size, a, o = {}) => { const q = []; for (const z of [-1, 1]) for (let k = 0; k < 4; k++) { const t = a + k * Math.PI / 2; q.push(P(Math.cos(t) * size, z * size * .72 + Math.sin(t) * size * .34)); } for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; V.line([q[k], q[n]], o); V.line([q[k + 4], q[n + 4]], o); V.line([q[k], q[k + 4]], o); } };

    const parts = [
      (on, t) => { // script reader
        box(-48, -64, 0, 96, 82, 44); vents(-38, 10, 5, 34, 18); screws(-48, 0, 96, 44, 18); front(6, 12, 32, 20, 18, grey(250), L); vents(11, 17, 3, 22, 18, 5);
        const up = 78, S = (u, v) => [-32 + 64 * u, -36 - 14 * v, 48 + up * v];
        box(-40, -58, 44, 80, 12, 9); face([S(0, 0), S(1, 0), S(1, 1), S(0, 1)], PAPER);
        const n = on ? (t * 5) % 13 : 9; for (let i = 0; i < Math.min(n, 9); i++) line([S(.14, .92 - i * .095), S(i % 4 === 3 ? .5 : i % 3 ? .86 : .74, .92 - i * .095)], { w: 1.1 });
        box(40, -40, 44, 7, 28, 22); tube(0, [-26, 55], 7, -40, 40, { lit: on, rings: [.5] }); tube(0, [-14, 51], 4, -40, 40);
        box(-47, -40, 44, 7, 28, 22); V.face(ring(0, [-26, 55], 5, -47, 16), PAPER); box(-30, -6, 44, 60, 22, 3); for (let i = 0; i < 3; i++) box(-26, -4, 47 + i * 2, 52, 18, 2);
      },
      (on, t) => { // characters on a turntable, one lens above
        box(-9, -82, 0, 18, 12, 128); for (let z = 14; z < 120; z += 12) line([[-9, -70, z], [9, -70, z]], L);
        tube(2, [0, -24], 45, 0, 7); tube(2, [0, -24], 34, 7, 20); tube(2, [0, -24], 55, 20, 27, { rings: [.92, .3] });
        const a0 = on ? t * .55 : .4, cards = Array.from({ length: 6 }, (_, k) => a0 + k * Math.PI / 3).map((a, k) => ({ a, k, d: V.near([Math.cos(a) * 38, Math.sin(a) * 38, 0]) })).sort((p, q) => p.d - q.d);
        cards.forEach(({ a, k }, i) => {
          const c = [Math.cos(a) * 38, -24 + Math.sin(a) * 38], T = [-Math.sin(a), Math.cos(a)], facing = Math.cos(a) * V.v[0] + Math.sin(a) * V.v[1], w = 15, H = 50;
          const P = ([u, v]) => { const m = (u / 50 - 1) * w * (V.ca * T[0] - V.sa * T[1] < 0 ? -1 : 1); return s([c[0] + T[0] * m, c[1] + T[1] * m, 27 + v / 100 * H]); };
          V.face([[0, 0], [100, 0], [100, 100], [0, 100]].map(P), on && i === 5 ? ACCENT : facing > 0 ? PAPER : grey(232)); if (facing > .12) person(V, P, { hair: [64, 170, 96, 210, 40, 130][k], collar: k % 2, top: grey([255, 214, 240, 90, 226, 200][k]) });
        });
        box(-7, -70, 116, 14, 56, 10); tube(2, [0, -24], 15, 98, 116, { rings: [.7] }); tube(2, [0, -24], 10, 91, 98, { dark: true }); tube(2, [0, -24], 7, 126, 131); 
      },
      (on, t) => { // intent map over drawers of past projects
        box(-54, -68, 0, 108, 86, 42); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { front(-50 + i * 34, 4 + j * 19, 31, 16, 18, grey(j ? 252 : 247), L); line([[-41 + i * 34, 18, 13 + j * 19], [-28 + i * 34, 18, 13 + j * 19]], { w: 1.8 }); }
        box(-59, -72, 42, 118, 94, 5); for (let i = 1; i < 8; i++) { line([[-59 + i * 14.7, -72, 47], [-59 + i * 14.7, 22, 47]], { w: .5, c: EDGE }); if (i < 6) line([[-59, -72 + i * 15.6, 47], [59, -72 + i * 15.6, 47]], { w: .5, c: EDGE }); }
        const N = [[-46, 8, 22], [-34, -44, 52], [-12, -10, 34], [2, -56, 66], [16, 6, 26], [24, -30, 58], [44, -52, 40], [46, -6, 74]], E = [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [2, 5], [3, 5], [4, 5], [5, 6], [5, 7], [4, 7], [3, 6]], way = [0, 2, 5, 7], up = q => [q[0], q[1], 47 + q[2]];
        const g = on ? Math.min((t * .9) % 4.4, 3) : 0;
        for (const q of N.slice().sort((a, b) => V.near(a) - V.near(b))) { rod([q[0], q[1], 47], up(q), 1.6); V.face(ring(2, q, 4, 47, 14), PAPER, L); }
        for (const [a, b] of E) line([up(N[a]), up(N[b])], { w: 1, c: on ? EDGE : INK });
        for (let i = 0; i < 3; i++) { const f = clamp(g - i, 0, 1); if (f > 0) { const a = up(N[way[i]]), b = up(N[way[i + 1]]); line([a, a.map((v, k) => mix(v, b[k], f))], { c: ACCENT, w: 2.6 }); } }
        N.forEach((q, i) => ball(V, s(up(q)), 4.6, on && way.indexOf(i) >= 0 && way.indexOf(i) <= g ? ACCENT : PAPER));
      },
      (on, t) => { // physics rig, then the render engine
        box(28, -68, 0, 88, 84, 136); const spin = on ? t * 5 : .3;
        for (const z of [35, 91]) { V.face(ring(1, [72, z], 27, 16), grey(236)); V.face(ring(1, [72, z], 23, 16), on ? ACCENT : grey(250), L); for (let k = 0; k < 7; k++) { const a = spin * (z > 50 ? 1 : -1) + k * .898; line([[72 + Math.cos(a) * 6, 16, z + Math.sin(a) * 6], [72 + Math.cos(a + .35) * 15, 16, z + Math.sin(a + .35) * 15], [72 + Math.cos(a + .5) * 22, 16, z + Math.sin(a + .5) * 22]], { w: 1.1 }); } V.face(ring(1, [72, z], 6, 16, 20), PAPER); }
        screws(28, 0, 88, 136, 16); vents(36, 122, 3, 40, 16, 4); for (let i = 0; i < 9; i++) face([[28, -60, 14 + i * 12], [28, 4, 14 + i * 12], [28, 4, 20 + i * 12], [28, -60, 20 + i * 12]], grey(on && (i + Math.floor(t * 6)) % 4 === 0 ? 120 : 246), L);
        box(60, -46, 136, 44, 30, 26); tube(0, [-31, 149], 9, 60, 46, { rings: [.7] }); tube(0, [-31, 149], 12, 46, 38, { dark: true, rings: [.6] }); for (const x of [72, 92]) tube(1, [x, 172], 9, -38, -24, { rings: [.3] });
        // rig
        const x0 = -116, x1 = 14, y0 = -66, y1 = 16, H = 122, bar = (a, b) => rod(a, b, 4); box(x0 - 4, y0 - 4, 0, x1 - x0 + 8, y1 - y0 + 8, 9);
        bar([x1, y0, 9], [x1, y0, H]); bar([x0, y0, 9], [x0, y0, H]); bar([x0, y0, H], [x1, y0, H]); bar([x1, y0, H], [x1, y1, H]);
        const steps = [[-18, 16], [-50, 32], [-82, 48]]; // seen from the left: far step first
        for (const [x, h] of steps) { box(x, -50, 9, 28, 44, h); line([[x + 4, -50, 9 + h], [x + 4, -6, 9 + h]], L); } box(-108, -50, 9, 22, 44, 64);
        // the ball: a real bounce from step to step
        const hop = [[-97, 73], [-68, 57], [-36, 41], [-4, 25]], T = on ? (t * 1.15) % 4 : 1.42, k = Math.min(Math.floor(T), 2), f = clamp(T - k, 0, 1), A = hop[k], B = hop[k + 1], at = u => { const q = u * (hop.length - 1), i = Math.min(Math.floor(q), 2), r = q - i; return [mix(hop[i][0], hop[i + 1][0], r), -28, mix(hop[i][1], hop[i + 1][1], r) + 118 * r * (1 - r) + 7]; };
        line(Array.from({ length: 55 }, (_, i) => at(i / 54)), { c: on ? ACCENT : EDGE, w: 1.2, dash: [1, 4] });
        ball(V, s([mix(A[0], B[0], f), -28, mix(A[1], B[1], f) + 118 * f * (1 - f) + 7]), 7, on ? ACCENT : PAPER);
        const sw = Math.sin(on ? t * 2.6 : .9) * .5, px = -20 + Math.sin(sw) * 46, pz = H - Math.cos(sw) * 46; rod([-20, -4, H], [px, -4, pz], 1.4); ball(V, s([px, -4, pz]), 6, grey(80));
        bar([x0, y0, H], [x0, y1, H]); bar([x1, y1, 9], [x1, y1, H]); bar([x0, y1, H], [x1, y1, H]); bar([x0, y1, 9], [x0, y1, H]); for (const q of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) ball(V, s([...q, H]), 4, PAPER);
        for (let i = 0; i < 9; i++) line([[x0 + 2, y1, 18 + i * 11], [x0 + (i % 4 ? 6 : 10), y1, 18 + i * 11]], L);
      },
      (on, t) => { // the desk where you change the code
        rod([0, -52, 40], [0, -52, 82], 7); box(-46, -60, 80, 92, 8, 62); front(-42, 84, 84, 54, -52, grey(on ? 38 : 247), L);
        wire((u, v) => s([12 + u, -52, 111 + v]), 17, on ? t * .8 : .5, { c: on ? ACCENT : INK, w: 1.3 }); for (let i = 0; i < 7; i++) line([[-36, -52, 131 - i * 6.6], [-36 + [16, 22, 12, 20, 9, 18, 14][i], -52, 131 - i * 6.6]], { c: on ? grey(on && i === Math.floor(t * 2) % 7 ? 255 : 150) : INK, w: 1.2 });
        box(-54, -62, 0, 108, 78, 38); face([[-54, 16, 38], [-54, -40, 64], [-54, -40, 38]], grey(229)); const S = (u, v) => [-54 + 108 * u, 16 - 56 * v, 38 + 26 * v];
        face([S(0, 0), S(1, 0), S(1, 1), S(0, 1)], PAPER); face([S(.03, .06), S(.97, .06), S(.97, .94), S(.03, .94)], null, L);
        for (let i = 0; i < 5; i++) { const u = .12 + i * .1, k = .5 + .34 * Math.sin((on ? t * 1.3 : .8) + i * 1.9); line([S(u, .15), S(u, .85)], { w: 1.6 }); face([S(u - .035, k - .07), S(u + .035, k - .07), S(u + .035, k + .07), S(u - .035, k + .07)], on ? ACCENT : grey(226)); }
        const D = (r, a) => S(.76 + Math.cos(a) * r * .5, .5 + Math.sin(a) * r), dial = on ? Math.sin(t * .9) * 1.2 : .6; for (let i = 0; i < 16; i++) line([D(.32, i * .3927), D(.37, i * .3927)], L); face(Array.from({ length: 30 }, (_, i) => D(.27, i * .2094)), grey(240)); line([D(.05, dial), D(.25, dial)], { w: 2 });
        front(-46, 8, 42, 22, 16, grey(250), L); vents(-41, 13, 3, 30, 16, 5); front(4, 8, 42, 22, 16, grey(250), L); for (let i = 0; i < 4; i++) V.face(ring(1, [12 + i * 9, 19], 3, 16, 12), PAPER, L); screws(-54, 0, 108, 38, 16);
      },
      (on, t) => { // two ways out: your final film, or the video model
        const film = !on || (t % 5) < 2.5, y = -38, z = 56; for (const x of [34, -44]) { box(x, y - 26, 0, 14, 52, 30); }
        tube(0, [y, z], 27, 62, 50); tube(0, [y, z], 33, 50, -46, { lit: on && !film }); for (const x of [34, 14, -6, -26]) line(V.ring(0, [y, z], 33, x, 60).filter(q => (q[1] - y) * V.v[1] + (q[2] - z) * V.v[2] > -.5).sort((a, b) => V.p(a)[1] - V.p(b)[1]), { w: .9, c: on && !film ? PAPER : INK });
        tube(0, [y, z], 27, -46, -56, { rings: [.8] }); tube(0, [y, z], 14, -56, -64, { dark: true, rings: [.6] }); tube(2, [4, y], 9, 88, 104, { rings: [.6] }); tube(2, [-22, y], 5, 88, 97);
        // reel on its stand
        box(0, 2, 0, 56, 20, 7); box(24, 6, 7, 8, 6, 34); const a = on && film ? t * 1.8 : .5; tube(1, [28, 46], 26, 8, 17, { lit: on && film }); V.face(ring(1, [28, 46], 5, 17, 18), PAPER); for (let k = 0; k < 5; k++) { const q = a + k * 1.2566; V.face(ring(1, [28 + Math.cos(q) * 15, 46 + Math.sin(q) * 15], 6, 17, 18), PAPER, L); }
        rod([-34, 10, 0], [-34 + (film ? 9 : -9), 10, 34], 3); ball(V, s([-34 + (film ? 9 : -9), 10, 36]), 4.5, on ? ACCENT : PAPER); box(-44, 4, 0, 20, 14, 6);
      },
      (on, t) => { // voice and lip sync
        const beat = on ? Math.abs(Math.sin(t * 5) * Math.cos(t * 1.7)) : .3; box(-4, -66, 0, 54, 46, 112); front(0, 4, 46, 104, -20, grey(250), L); screws(-4, 0, 54, 112, -20);
        for (const [z, r] of [[88, 12], [40, 20]]) { V.face(ring(1, [23, z], r, -20), grey(238)); V.face(ring(1, [23, z], r * (.72 + beat * .16), -20), PAPER); V.face(ring(1, [23, z], r * .3, -20, 18), on ? ACCENT : grey(90)); }
        const P = ([u, v]) => s([-54 + u * .44, -30, 66 + v * .46]); rod([-32, -30, 0], [-32, -30, 66], 4); box(-56, -36, 62, 48, 6, 54); person(V, P, { say: beat, hair: 70 });
        tube(2, [-30, 4], 15, 0, 5, { rings: [.8] }); rod([-30, 4, 5], [-30, 4, 34], 3); tube(2, [-30, 4], 8.5, 34, 62, { lit: on, rings: [.7] }); for (let q = 44; q < 62; q += 4) line(V.ring(2, [-30, 4], 8.5, q, 40).filter(e => (e[0] + 30) * V.v[0] + (e[1] - 4) * V.v[1] > 0).sort((a, b) => V.p(a)[0] - V.p(b)[0]), L);
        for (let i = 6; i >= 0; i--) box(-8 + i * 8, 0, 0, 5, 12, 5 + 24 * Math.abs(Math.sin(i * 1.9 + (on ? t * 4 : 1)) * Math.cos(i * .7)), { lit: on });
      },
      (on, t) => { // sharper and smoother
        const img = pics[0]; box(40, -60, 0, 26, 66, 6); for (const y of [-52, -8]) box(46, y, 6, 6, 8, 18); box(44, -76, 22, 7, 96, 66);
        if (img.naturalWidth) onto(V, s([44, -72, 84]), s([44, 16, 84]), s([44, -72, 26]), 800, 450, g => g.drawImage(img, 0, 0, 800, 450)); face([[44, -72, 26], [44, 16, 26], [44, 16, 84], [44, -72, 84]], null, on ? { c: ACCENT, w: 2.2 } : L);
        box(12, -44, 0, 12, 34, 5); box(15, -31, 5, 6, 8, 20); tube(0, [-27, 48], 25, 21, 13, { rings: [.86] }); V.face(ring(0, [-27, 48], 19, 13), grey(248)); line([[13, -40, 44], [13, -30, 58]], L);
        // frames: the real ones, and the new ones between them
        box(-70, -54, 0, 68, 54, 5); for (let i = 8; i >= 0; i--) { const x = -68 + i * 7.6, made = i % 2, k = made ? on ? clamp(Math.sin(t * 1.4 - i * .35) * 1.6 + .7, 0, 1) : .0 : 1; if (k > .03) box(x, -50, 5, 1.8, 46, 40 * k, { lit: on && made }); }
        face([[-68, -46, 10], [-68, -8, 10], [-68, -8, 41], [-68, -46, 41]], null, L); V.face(ring(0, [-27, 24], 7, -68, 20), grey(210), L);
      },
    ];
    // what the work looks like at every station: text, face, map, wire, shaded, film, film with voice, finished film
    const plate = (i, on) => {
      const w = 25, P = (u, v) => s([(u / 50 - 1) * w, 78 - v * .2, 24 + v * .29]), Q = ([u, v]) => P(u, v), img = pics[0];
      box(-w - 3, 54, 18, 2 * w + 6, 30, 6); V.face([P(0, 0), P(100, 0), P(100, 100), P(0, 100)], PAPER);
      if (i === 0) for (let k = 0; k < 5; k++) V.line([P(12, 84 - k * 17), P([84, 70, 88, 56, 76][k], 84 - k * 17)], { w: 1.1 });
      if (i === 1) person(V, ([u, v]) => P(18 + u * .64, v * 1.0), { hair: 60 });
      if (i === 2) { const N = [[14, 24], [34, 72], [52, 38], [70, 78], [88, 30]]; for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 4], [2, 4], [0, 2]]) V.line([Q(N[a]), Q(N[b])], L); for (const q of N) ball(V, Q(q), 2.4, INK, 0); }
      if (i === 3 || i === 4) { const hill = [[0, 34], [16, 48], [34, 40], [52, 26], [74, 44], [100, 30]]; V.face([[0, 0], ...hill, [100, 30], [100, 0]].map(Q), i === 4 ? grey(214) : null, L); if (i === 3) for (let k = 1; k < 8; k++) V.line([P(k * 12.5, 0), P(k * 12.5, 30)], { w: .6, c: EDGE }); const e = arcPts(56, 40, 9, 17, 0, 2 * Math.PI).map(Q); V.face(e, i === 4 ? grey(180) : PAPER, L); for (const u of [52, 60]) V.face(arcPts(u, 66, 2.6, 17, 0, 2 * Math.PI, 16).map(Q), i === 4 ? grey(180) : PAPER, L); }
      if (i > 4 && img.naturalWidth) onto(V, P(0, 100), P(100, 100), P(0, 0), 800, 450, g => g.drawImage(img, 0, 0, 800, 450));
      if (i === 6) for (let k = 0; k < 14; k++) { const h = 4 + 16 * Math.abs(Math.sin(k * 1.7)); V.line([P(10 + k * 6, 16 - h / 2), P(10 + k * 6, 16 + h / 2)], { c: PAPER, w: 1.8 }); }
      V.face([P(0, 0), P(100, 0), P(100, 100), P(0, 100)], null, on ? { c: ACCENT, w: 2.2 } : {});
    };
    const narrow = () => stage.clientWidth < 700;
    const draw = () => {
      const small = narrow(); V.w = small ? 420 : 1240; V.h = small ? 400 : 560; V.look(-22 + turn * 7, 24); V.k = small ? 1.16 : .975;
      V.ox = 0; V.oy = 0; const m = V.p([small ? cam.x : (END - 622) / 2, 0, small ? 60 : 52]); V.ox = V.w / 2 - m[0]; V.oy = V.h / 2 - m[1] + (small ? 12 : 10); V.start();
      const lit = hover < 0 ? now : hover, A = -640, Z = END + 18;
      V.box([A, -96, -16], [Z - A, 200, 16]); V.face([[A + 6, -90, 0], [Z - 6, -90, 0], [Z - 6, 98, 0], [A + 6, 98, 0]], null, { w: .6, c: EDGE });
      for (const z of [12, 26]) V.tube(0, [-84, z], 4.5, A + 14, Z - 14);
      for (let i = 7; i >= 0; i--) {
        X = C[i]; const w = W[i], on = i === lit; if (small && Math.abs(X - cam.x) > 330) continue;
        box(-w / 2 + 4, -76, .1, w - 8, 98, 1.4); parts[i](on, clock);
        // belt, its rollers and the moving slats
        box(-w / 2, 50, 5, w, 40, 12); for (let x = Math.ceil((X - w / 2) / 14) * 14 - ((clock * 16) % 14); x < X + w / 2; x += 14) if (x > X - w / 2) V.line([[x, 50, 17], [x, 90, 17]], { w: .6, c: EDGE });
        for (let x = -w / 2 + 12; x < w / 2 - 4; x += 22) V.face(ring(1, [x, 11], 3.6, 90, 14), PAPER, L); line([[-w / 2, 90, 17], [w / 2, 90, 17]]);
        plate(i, on);
        onto(V, s([-10, 104, -2]), s([10, 104, -2]), s([-10, 104, -14]), 20, 12, g => { g.font = `600 11px ${tok('--face')}`; g.textAlign = 'center'; g.fillStyle = on ? '#b84300' : INK; g.fillText(i + 1, 10, 9.6); });
      }
      X = 0; V.box([A, 94, 0], [Z - A, 4, 3]); V.box([run.x - 26, 92, 3], [52, 9, 5], { lit: true });
    };
    const wake = live(stage, dt => { const a = step(run, dt), b = step(cam, dt); if (!still.matches && (touring || held > 0)) { clock += dt; held -= dt; } else if (still.matches) clock = 1.9; if (touring) { left -= dt; if (left < 0) go((now + 1) % 8); } draw(); return a || b || (!still.matches && (touring || held > 0)); });
    let left = 5.5;
    const go = i => { now = i; left = 5.5; held = 5.5; run.t = cam.t = C[i]; if (!narrow()) { run.k = 1; } list.forEach((b, k) => { b.setAttribute('aria-pressed', k === i); }); if (narrow()) { const b = list[i], r = b.parentElement.parentElement; r.scrollTo({ left: b.parentElement.offsetLeft - r.offsetLeft - 20, behavior: still.matches ? 'auto' : 'smooth' }); } wake(); };
    const setTour = on => { touring = on; toggle.setAttribute('aria-pressed', on); toggle.querySelector('span').textContent = on ? 'Pause the tour' : 'Play the tour'; toggle.querySelector('use').setAttribute('href', on ? '#i-pause' : '#i-play'); left = 5.5; wake(); };
    list.forEach((b, i) => { b.onclick = () => { setTour(false); go(i); }; b.onpointerenter = e => { if (e.pointerType === 'mouse') { hover = i; held = 60; wake(); } }; b.onpointerleave = () => { hover = -1; held = 3; wake(); }; });
    toggle.onclick = () => { setTour(!touring); if (touring) go((now + 1) % 8); };
    const pick = e => { const r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * V.w, y = (e.clientY - r.top) / r.height * V.h; let best = 0, d = 1e9; C.forEach((c, i) => { const q = V.p([c, 0, 50]), k = Math.max(0, Math.abs(q[0] - x) - W[i] * .4) + Math.abs(q[1] - y) * .1; if (k < d) { d = k; best = i; } }); return best; };
    stage.addEventListener('click', e => { setTour(false); go(pick(e)); });
    stage.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = stage.getBoundingClientRect(); turn = still.matches ? 0 : ((e.clientX - r.left) / r.width - .5) * -1; hover = pick(e); held = 60; wake(); });
    stage.addEventListener('pointerleave', () => { hover = -1; held = 2; wake(); });
    pics[0].onload = wake; document.fonts?.ready.then(wake); go(0); setTour(touring);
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
