// Six line figures, drawn on canvas from real 3D parts. No library.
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

  // ---- 1. the camera on its track, and the picture it sees ----
  {
    const stage = document.getElementById('hero-stage'), V = new View(stage.querySelector('canvas'), 720, 600);
    const pic = new Image(), film = document.createElement('video'), button = document.getElementById('hero-pause');
    let ready = false, paused = still.matches, inView = false;
    pic.src = 'media/loop.jpg';
    Object.assign(film, { muted: true, loop: true, playsInline: true, preload: 'auto' });
    const dolly = spring(.3), turn = spring(0);
    const W = 448, H = 252, SX = 330, LZ = 176, SZ = 196;          // screen size, its place, lens height, screen centre

    const draw = () => {
      V.look(-52 + turn.x * 9, 24); V.k = .94; V.ox = 268; V.oy = 456; V.start();
      const cx = mix(-190, -40, dolly.x), g = V.g;
      const at = (x, y, z) => [cx + x, y, z];

      // the screen, standing on two feet behind everything
      for (const y of [-W / 2 + 40, W / 2 - 52]) { V.box([SX + 4, y, 0], [8, 12, SZ - H / 2]); V.box([SX - 26, y - 2, 0], [68, 16, 5]); }
      V.box([SX, -W / 2 - 8, SZ - H / 2 - 8], [12, W + 16, H + 16]);
      const tl = V.p([SX, -W / 2, SZ + H / 2]), tr = V.p([SX, W / 2, SZ + H / 2]), bl = V.p([SX, -W / 2, SZ - H / 2]);
      const src = ready ? film : pic, sw = ready ? film.videoWidth : pic.naturalWidth, sh = ready ? film.videoHeight : pic.naturalHeight;
      if (sw) {
        const z = 1 + dolly.x * .3, cw = sw / z, ch = sh / z;       // moving in really does make the picture tighter
        g.save(); g.transform((tr[0] - tl[0]) / W, (tr[1] - tl[1]) / W, (bl[0] - tl[0]) / H, (bl[1] - tl[1]) / H, tl[0], tl[1]);
        g.drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, W, H); g.restore();
      }

      // track: two rails on sleepers
      for (let x = -290; x <= 150; x += 40) V.box([x, -50, 0], [12, 100, 4]);
      for (const y of [-36, 30]) V.box([-300, y, 4], [470, 6, 6]);

      // dolly
      for (const x of [-52, 40]) V.tube(1, [cx + x, 18], 9, 24, 40, { rings: [.3] });
      V.box(at(-70, -44, 20), [140, 88, 9]);
      for (const [x, y] of [[-60, 34], [58, 34]]) V.tube(2, [cx + x, y], 2.4, 29, 31);

      // tripod
      const hub = at(0, 0, 118);
      V.rod(hub, at(52, -34, 30), 6); V.rod(hub, at(-54, -18, 30), 6);
      V.rod(at(-27, -9, 74), at(6, 19, 74), 2.5); V.rod(at(26, -17, 74), at(6, 19, 74), 2.5);
      V.rod(hub, at(12, 38, 30), 6);
      V.tube(2, [cx, 0], 15, 112, 124); V.tube(2, [cx, 0], 21, 124, 131);
      V.rod(at(-14, 14, 132), at(-92, 40, 112), 4);                 // pan handle

      // the field of view, from the lens to the corners of the screen
      const eye = at(74, 0, LZ), corner = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => [SX, a * W / 2, SZ + b * H / 2]);
      const lens = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => at(84, a * 22, LZ + b * 14));
      for (const i of [0, 3, 1, 2]) V.line([lens[i], corner[i]], { c: ACCENT, w: 1.3 });
      V.face(corner, null, { c: ACCENT, w: 1.8 });

      // camera: the parts further from us first
      V.box(at(70, -28, LZ - 19), [16, 56, 38], { dark: true });    // matte box
      V.box(at(68, -32, LZ + 19), [22, 64, 3]);
      V.tube(0, [0, LZ], 13, cx + 54, cx + 70);
      V.tube(0, [0, LZ], 17, cx + 44, cx + 56);
      V.tube(0, [0, LZ], 14, cx + 30, cx + 45);
      V.box(at(-46, -18, 131), [84, 36, 6]);                        // plate
      V.box(at(-44, -17, 137), [78, 34, 66]);                       // body
      // film magazine: two reels in one housing
      V.tube(1, [cx + 13, 229], 27, -11, 11, { rings: [.86, .28] });
      V.tube(1, [cx - 31, 229], 27, -11, 11, { rings: [.86, .28] });
      for (const x of [13, -31]) for (let k = 0; k < 3; k++) { const a = k * 2.094 + dolly.x * 7; V.line([[cx + x + Math.cos(a) * 9, 11, 229 + Math.sin(a) * 9], [cx + x + Math.cos(a) * 21, 11, 229 + Math.sin(a) * 21]]); }
      // details on the side we can see
      V.face([at(-36, 17, 146), at(4, 17, 146), at(4, 17, 192), at(-36, 17, 192)], null, { w: .8 });
      for (let i = 0; i < 5; i++) V.line([at(-30, 17, 154 + i * 5), at(-10, 17, 154 + i * 5)], { w: .8 });
      V.tube(1, [cx - 4, 180], 4, 17, 20);
      V.tube(1, [cx + 20, 158], 10, 17, 24, { lit: true, rings: [.4] });
      V.tube(0, [28, 188], 7, cx + 6, cx - 42); V.tube(0, [28, 188], 10, cx - 42, cx - 58, { dark: true, rings: [.6] });
      V.box(at(-14, 17, 184), [8, 6, 8]);
    };

    const wake = live(stage, dt => {
      const a = step(dolly, dt), b = step(turn, dt); draw();
      return a || b || (ready && !film.paused);
    });
    const sync = () => { if (paused || !inView) film.pause(); else { if (!film.src) film.src = 'media/loop.mp4'; film.play().catch(() => {}); } button.textContent = paused ? 'Play the clips' : 'Pause the clips'; wake(); };
    film.addEventListener('loadeddata', () => { ready = true; wake(); });
    film.addEventListener('playing', wake);
    pic.onload = wake;
    button.hidden = false;
    button.onclick = () => { paused = !paused; sync(); };
    stage.addEventListener('seen', e => { inView = e.detail; sync(); });
    pointer(stage, (x, y) => { dolly.t = x; turn.t = (y - .5) * 2; wake(); }, () => { dolly.t = .3; turn.t = 0; wake(); });
  }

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

  // only one film plays at a time
  const films = [...document.querySelectorAll('.screen video')];
  films.forEach(v => v.addEventListener('play', () => films.forEach(o => o !== v && o.pause())));
})();
