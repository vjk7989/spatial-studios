// Tiles in #make and #voice answer the pointer, the keyboard and, on touch, the middle of the screen. Everything reads without it.
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const mouse = matchMedia('(hover: hover)').matches, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // ---- one loop for all tiles: a job stays while it returns true ----
  const jobs = new Set(); let last = 0;
  const frame = now => { const dt = clamp((now - last) / 1000, 0, .032); last = now; jobs.forEach(j => j(dt) || jobs.delete(j)); if (jobs.size) requestAnimationFrame(frame); };
  const run = j => { if (!jobs.size) { last = performance.now(); requestAnimationFrame(frame); } jobs.add(j); };
  // a few values on soft springs; draw() puts them on screen
  const springs = (start, draw) => {
    const s = start.map(x => ({ x, v: 0, t: x }));
    const job = dt => { let moving = false; for (const q of s) { q.v += ((q.t - q.x) * 170 - q.v * 20) * dt; q.x += q.v * dt; if (Math.abs(q.t - q.x) < .002 && Math.abs(q.v) < .02) { q.x = q.t; q.v = 0; } else moving = true; } draw(s.map(q => q.x), !moving); return moving; };
    return (...to) => { to.forEach((t, i) => s[i].t = t); run(job); };
  };
  // one slow pass from 0 to 1, for focus and touch
  const sweep = (tile, step, done, secs = 1.8) => { tile.stop?.(); let u = 0; const job = dt => { u = Math.min(1, u + dt / secs); if (u < 1) { step(u); return true; } done(); return false; }; tile.stop = () => jobs.delete(job); run(job); };

  const tiles = $$('#make .tile, #voice .tile'), passes = new Map();

  // ---- clips: Watch follows the pointer; the picture leans away, or the phone tilts towards it ----
  tiles.filter(t => t.matches('.clip')).forEach(t => {
    const go = $('.go', t), cap = $('.cap', t), small = $('small', t), phone = $('.phone', t), board = $('.board', t);
    new ResizeObserver(() => t.style.setProperty('--sh', small.offsetHeight + 4 + 'px')).observe(small);
    const button = springs([0, 0], ([x, y], rest) => go.style.transform = rest && !x && !y ? '' : `translate(${x}px, ${y}px)`);
    const lean = phone ? springs([0, 0], ([x, y]) => phone.style.transform = `rotateY(${x}deg) rotateX(${y}deg)`)
      : board ? null : springs([0, 0, 1], ([x, y, s], rest) => $$('img, video', t).forEach(p => p.style.transform = rest && s === 1 ? '' : `translate(${x}px, ${y}px) scale(${s})`));
    t.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const r = t.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, fx = x / r.width - .5, fy = y / r.height - .5;
      const homeX = go.offsetLeft + 22, homeY = go.offsetTop + 22, above = cap.offsetTop > 8; // never over the words
      const top = above ? 38 : cap.offsetHeight - 12, low = above ? cap.offsetTop + (phone || board ? -30 : 30) : r.height - 38;
      button(clamp(x + 26, 84, r.width - 38) - homeX, clamp(y, top, Math.max(top, low)) - homeY);
      if (phone) lean?.(fx * 18, -fy * 12); else lean?.(-fx * 16, -fy * 16, 1.08);
    });
    t.addEventListener('pointerleave', () => { button(0, 0); phone ? lean?.(0, 0) : lean?.(0, 0, 1); });
  });

  // ---- drawings: the whole card is the pointer pad of its figure ----
  tiles.forEach(t => {
    const stage = $(':scope > .stage', t); if (!stage) return;
    const send = (type, x, y) => stage.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerType: 'mouse' }));
    t.addEventListener('pointermove', e => { if (e.isTrusted && !stage.contains(e.target)) { t.stop?.(); send('pointermove', e.clientX, e.clientY); } });
    t.addEventListener('pointerleave', () => send('pointerleave'));
    passes.set(t, () => sweep(t, u => { const r = stage.getBoundingClientRect(); send('pointermove', r.left + r.width * (.05 + .9 * u), r.top + r.height * (.5 - .25 * Math.sin(u * 6.28))); }, () => send('pointerleave')));
  });

  // ---- the voice sample: bars rise where the pointer is ----
  const wave = $('#voice .wave');
  if (wave) {
    const t = wave.closest('.tile'), bars = $$('i', wave), h = bars.map(b => +b.style.getPropertyValue('--h'));
    const set = springs([.5, 0], ([at, lift]) => bars.forEach((b, i) => { const d = (i / (bars.length - 1) - at) / .12; b.style.transform = `scaleY(${h[i] * (.5 + .5 * lift * Math.exp(-d * d))})`; }));
    t.addEventListener('pointermove', e => { const r = wave.getBoundingClientRect(); set(clamp((e.clientX - r.left) / r.width, 0, 1), 1); });
    t.addEventListener('pointerleave', () => set(.5, 0));
    passes.set(t, () => sweep(t, u => set(u, 1), () => set(.5, 0)));
  }

  // ---- compare: the sharp picture sweeps across once. Touching the control ends it ----
  const comp = $('#compare');
  if (comp) {
    const t = comp.closest('.tile'), input = $('input', comp);
    const at = v => { input.value = v; comp.style.setProperty('--at', v + '%'); };
    const pass = () => { const from = +input.value, ease = q => q * q * (3 - 2 * q), legs = [[from, 100, 0, .25], [100, 0, .25, .75], [0, from, .75, 1]]; sweep(t, u => { const [a, b, s, e] = legs.find(l => u <= l[3]); at(a + (b - a) * ease((u - s) / (e - s))); }, () => at(from), 2.2); };
    ['pointerdown', 'keydown', 'input'].forEach(n => input.addEventListener(n, () => t.stop?.()));
    t.addEventListener('pointerenter', e => e.pointerType === 'mouse' && !e.buttons && pass());
    passes.set(t, pass);
  }

  // ---- keyboard, and touch ----
  passes.forEach((pass, t) => t.addEventListener('focusin', e => e.target.matches(':focus-visible') && pass()));
  if (!mouse) { const mid = new IntersectionObserver(es => es.forEach(e => { e.target.classList.toggle('mid', e.isIntersecting); if (e.isIntersecting) passes.get(e.target)?.(); else e.target.stop?.(); }), { rootMargin: '-42% 0px -42% 0px' }); tiles.forEach(t => mid.observe(t)); }
  const gone = new IntersectionObserver(es => es.forEach(e => e.isIntersecting || e.target.stop?.())); tiles.forEach(t => gone.observe(t));
})();
