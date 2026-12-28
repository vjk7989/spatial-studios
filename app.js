// Page behaviour: headings, tiles that preview, the player, and the 3D set. Everything reads and works without it.
const ver = new URL(document.currentScript.src).search;
(() => {
  const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, mouse = matchMedia('(hover: hover)').matches, light = navigator.connection?.saveData;
  const icon = (b, n) => $('use', b).setAttribute('href', '#i-' + n);
  document.documentElement.classList.add('js');

  // ---- headings come up word by word, tiles follow. Only things still below the screen ----
  if (!still && 'IntersectionObserver' in window) {
    const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    const below = el => el.getBoundingClientRect().top > innerHeight;
    $$('main h2').forEach(h => { if (!below(h)) return; const words = h.textContent.trim().split(/\s+/); h.textContent = ''; words.forEach((w, i) => { const o = document.createElement('span'), n = document.createElement('span'); o.className = 'w'; n.textContent = w; n.style.transitionDelay = i * 45 + 'ms'; o.append(n); h.append(o, i < words.length - 1 ? ' ' : ''); }); h.classList.add('rise'); seen.observe(h); });
    $$('.bento, .pass-names, .film-text, .retry, .asks > div, tbody, .head').forEach(b => [...b.children].forEach((t, i) => { if (t.tagName !== 'H2' && below(t)) { t.classList.add('wait'); t.style.setProperty('--d', (i % 3) * 60 + 'ms'); seen.observe(t); } })); $$('.passes, .screen').forEach(t => { if (below(t)) { t.classList.add('wait'); t.style.setProperty('--d', '0ms'); seen.observe(t); } });
    addEventListener('beforeprint', () => $$('.wait,.rise').forEach(e => e.classList.add('in')));
  }

  // ---- "We make ..." ----
  const word = $('#word'), WORDS = ['films', 'product ads', 'animated series', 'explainers', 'reels', 'B-roll', 'presenter videos', 'motion design']; let wi = 0, moving = !still, timer;
  const next = () => { wi = (wi + 1) % WORDS.length; const to = WORDS[wi]; let n = word.textContent.length; clearInterval(timer); timer = setInterval(() => { if (n > 0 && !to.startsWith(word.textContent)) { n--; word.textContent = word.textContent.slice(0, -1); } else if (word.textContent.length < to.length) word.textContent = to.slice(0, word.textContent.length + 1); else clearInterval(timer); }, 38); };
  setInterval(() => { if (moving && !document.hidden && scrollY < innerHeight) next(); }, 2900);

  // ---- the 3D set. The picture of it stays if WebGL is missing ----
  const set = $('#set'), clips = $$('.reels [data-clip]'), pause = $('#hero-pause'); let scene = null, clip = 'fight';
  const start = async () => {
    try {
      const t = document.createElement('canvas').getContext('webgl2'); if (!t) return; t.getExtension('WEBGL_lose_context')?.loseContext();
      const { mount } = await import('./lib/hero3d.js' + ver); scene = mount(set, { reduced: still || !!light, clip, onFail() { scene = null; set.classList.remove('on'); } });
      requestAnimationFrame(() => requestAnimationFrame(() => set.classList.add('on')));
    } catch (e) { console.warn('The 3D set could not start', e); }
  };
  if (document.readyState === 'complete') start(); else addEventListener('load', () => ('requestIdleCallback' in window ? requestIdleCallback(start, { timeout: 1200 }) : setTimeout(start, 200)));
  clips.forEach(b => b.onclick = () => { clip = b.dataset.clip; clips.forEach(o => o.setAttribute('aria-pressed', o === b)); scene?.show(clip); });
  pause.hidden = still; pause.onclick = () => { moving = !moving; scene?.pause(!moving); icon(pause, moving ? 'pause' : 'play'); pause.setAttribute('aria-label', moving ? 'Pause the moving parts' : 'Play the moving parts'); };

  // ---- lights off: the set goes dark and only the screen shines ----
  const hero = $('#top'), lights = $('#lights');
  lights.onclick = () => { const dark = lights.getAttribute('aria-pressed') !== 'true'; lights.setAttribute('aria-pressed', dark); $('span', lights).textContent = dark ? 'Lights on' : 'Lights off'; hero.dataset.tone = dark ? 'dark' : 'light'; scene?.night?.(dark); dispatchEvent(new Event('scroll')); };

  // ---- one shot, five layers: the slider gives the chosen layer the most room ----
  const passes = $('#passes'), slide = $('input', passes), tabs = $$('#pass-names button'), NAMES = tabs.map(b => $('b', b).textContent); let at = 2, run = 0;
  const share = v => { at = v; const w = NAMES.map((_, i) => .055 + Math.max(0, 1 - Math.abs(i - v)) * .725); let sum = 0; w.slice(0, 4).forEach((x, i) => passes.style.setProperty('--b' + (i + 1), ((sum += x) * 100).toFixed(2) + '%')); passes.style.setProperty('--b0', 0); $('.p0 p', passes).style.opacity = w[0] > .4 ? 1 : 0; $('.p1 pre', passes).style.opacity = w[1] > .4 ? 1 : 0; slide.value = v; const n = Math.round(v); slide.setAttribute('aria-valuetext', NAMES[n]); tabs.forEach((b, i) => i === n ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); };
  const glide = (to, ms) => { cancelAnimationFrame(run); if (still) return share(to); const from = at, t0 = performance.now(), go = now => { const q = Math.min(1, (now - t0) / ms), e = q * q * (3 - 2 * q); share(from + (to - from) * e); if (q < 1) run = requestAnimationFrame(go); }; run = requestAnimationFrame(go); };
  const drag = e => { cancelAnimationFrame(run); const r = passes.getBoundingClientRect(); share(Math.min(4, Math.max(0, ((e.clientX - r.left) / r.width - .06) / .88 * 4))); };
  slide.addEventListener('input', () => { cancelAnimationFrame(run); share(+slide.value); }); slide.addEventListener('keydown', e => { const k = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (k) { e.preventDefault(); glide(Math.min(4, Math.max(0, Math.round(at) + k)), 450); } });
  passes.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) drag(e); }); tabs.forEach((b, i) => b.onclick = () => glide(i, 700));
  share(still ? 4 : 0);
  if (!still && 'IntersectionObserver' in window) new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { o.disconnect(); glide(4, 4200); } }), { threshold: .6 }).observe(passes);

  // ---- one sound at a time ----
  const films = $$('.screen video'); films.forEach(v => v.addEventListener('play', () => films.forEach(o => o !== v && o.pause())));

  // ---- tiles: preview on hover or focus, on a phone when in the middle of the screen ----
  const tiles = $$('.clip');
  const play = t => { const v = $('video', t); if (still || light) return; if (!v.src) v.src = v.dataset.src; v.play().then(() => t.classList.add('on')).catch(() => {}); };
  const stop = t => { const v = $('video', t); t.classList.remove('on'); v.pause(); };
  tiles.forEach(t => { if (mouse) { t.onpointerenter = () => play(t); t.onpointerleave = () => stop(t); } t.addEventListener('focus', () => t.matches(':focus-visible') && play(t)); t.addEventListener('blur', () => stop(t)); });
  if (!mouse) { const mid = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? play(e.target) : stop(e.target)), { rootMargin: '-42% 0px -42% 0px' }); tiles.forEach(t => mid.observe(t)); }

  // ---- the player ----
  const box = $('#player'), film = $('video', box);
  const shut = () => { film.pause(); film.removeAttribute('src'); film.load(); };
  if (box.showModal) {
    tiles.forEach(t => t.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); stop(t); $('h3', box).textContent = t.dataset.title; $('p', box).textContent = t.dataset.note; film.poster = `media/${t.dataset.play}.jpg`; film.src = t.href; film.setAttribute('aria-label', t.dataset.title); box.showModal(); film.play().catch(() => {}); }));
    $('button', box).onclick = () => box.close(); box.addEventListener('close', shut); box.addEventListener('click', e => { if (e.target === box) box.close(); });
  }

  // ---- compare and editor ----
  const comp = $('#compare'); $('input', comp).addEventListener('input', e => comp.style.setProperty('--at', e.target.value + '%'));
  const ed = $('#editor'); $('input', ed).addEventListener('input', e => { ed.style.setProperty('--f', e.target.value); ed.style.setProperty('--at', e.target.value / 11 * 100 + '%'); });

  // ---- a link to a product makes that tile answer ----
  $$('.pill').forEach(a => { const t = $(a.hash); a.addEventListener('click', () => { t.classList.remove('ping'); void t.offsetWidth; t.classList.add('ping'); }); });

  // ---- the two biggest lines widen under the pointer, like a lens ----
  const lens = (box, spans, thin, wide, w0, w1) => { let q = false; box.addEventListener('pointermove', e => { if (q) return; q = true; requestAnimationFrame(() => { q = false; spans.forEach(s => { const r = s.getBoundingClientRect(), d = Math.exp(-(((r.left + r.width / 2 - e.clientX) / (r.height * .55)) ** 2 + ((r.top + r.height / 2 - e.clientY) / r.height) ** 2)); s.style.fontStretch = thin + (wide - thin) * d + '%'; s.style.fontWeight = w0 + (w1 - w0) * d; }); }); }); box.addEventListener('pointerleave', () => spans.forEach(s => s.style.fontStretch = s.style.fontWeight = '')); };
  const split = el => { const t = el.textContent; el.innerHTML = `<span class="sr">${t}</span>` + t.split(' ').map(w => `<span class="wd" aria-hidden="true">${[...w].map(c => `<span class="ch">${c}</span>`).join('')}</span>`).join(' '); return $$('.ch', el); };
  if (mouse && !still) { lens($('.hero h1'), $$('.hero .ln > span').flatMap(split), 100, 125, 500, 760); lens($('.giant'), split($('.giant')), 72, 125, 420, 750); }
})();
