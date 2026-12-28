// Page behaviour: menu, headings, tiles that preview, the player, and the 3D set. Everything reads and works without it.
(() => {
  const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, mouse = matchMedia('(hover: hover)').matches, light = navigator.connection?.saveData;
  const icon = (b, n) => $('use', b).setAttribute('href', '#i-' + n);
  document.documentElement.classList.add('js');

  // ---- menu: a marker slides to the part you are reading ----
  let was = -1; const nav = $('nav'), mark = $('.mark'), links = $$('nav a'), parts = links.map(a => $(a.hash));
  const spot = () => { const y = innerHeight * .4; let on = -1; parts.forEach((p, i) => { const r = p.getBoundingClientRect(); if (r.top < y && r.bottom > y) on = i; }); links.forEach((a, i) => i === on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); mark.style.opacity = on < 0 ? 0 : 1; if (on >= 0) mark.style.cssText = `opacity:1;width:${links[on].offsetWidth}px;transform:translateX(${links[on].offsetLeft}px)`; $('.top').classList.toggle('moved', scrollY > 12); if (on !== was && on >= 0 && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: links[on].offsetLeft - 60, behavior: still ? 'auto' : 'smooth' }); was = on; };
  let due = false; addEventListener('scroll', () => { if (!due) { due = true; requestAnimationFrame(() => { due = false; spot(); }); } }, { passive: true }); addEventListener('resize', spot); spot();

  // ---- headings come up word by word, tiles follow. Only things still below the screen ----
  if (!still && 'IntersectionObserver' in window) {
    const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    const below = el => el.getBoundingClientRect().top > innerHeight;
    $$('main h2').forEach(h => { if (!below(h)) return; const words = h.textContent.trim().split(/\s+/); h.textContent = ''; words.forEach((w, i) => { const o = document.createElement('span'), n = document.createElement('span'); o.className = 'w'; n.textContent = w; n.style.transitionDelay = i * 45 + 'ms'; o.append(n); h.append(o, i < words.length - 1 ? ' ' : ''); }); h.classList.add('rise'); seen.observe(h); });
    $$('.bento').forEach(b => [...b.children].forEach((t, i) => { if (below(t)) { t.classList.add('wait'); t.style.setProperty('--d', (i % 3) * 60 + 'ms'); seen.observe(t); } }));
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
      const { mount } = await import('./lib/hero3d.js'); scene = mount(set, { reduced: still || !!light, clip, onFail() { scene = null; set.classList.remove('on'); } });
      requestAnimationFrame(() => requestAnimationFrame(() => set.classList.add('on')));
    } catch (e) { console.warn('The 3D set could not start', e); }
  };
  if (document.readyState === 'complete') start(); else addEventListener('load', () => ('requestIdleCallback' in window ? requestIdleCallback(start, { timeout: 1200 }) : setTimeout(start, 200)));
  clips.forEach(b => b.onclick = () => { clip = b.dataset.clip; clips.forEach(o => o.setAttribute('aria-pressed', o === b)); scene?.show(clip); });
  pause.hidden = still; pause.onclick = () => { moving = !moving; scene?.pause(!moving); icon(pause, moving ? 'pause' : 'play'); pause.setAttribute('aria-label', moving ? 'Pause the moving parts' : 'Play the moving parts'); };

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

  // ---- the big name at the end widens under the pointer, like a lens ----
  const giant = $('.giant');
  if (mouse && !still) { giant.innerHTML = [...giant.textContent].map(c => c === ' ' ? ' ' : `<span>${c}</span>`).join(''); const L = $$('span', giant); let q = false; giant.addEventListener('pointermove', e => { if (q) return; q = true; requestAnimationFrame(() => { q = false; const f = (e.clientX - giant.getBoundingClientRect().left) / giant.clientWidth * L.length; L.forEach((s, i) => { const d = Math.exp(-(((i + .5 - f) / 2) ** 2)); s.style.fontStretch = 72 + 53 * d + '%'; s.style.fontWeight = 420 + 330 * d; }); }); }); giant.addEventListener('pointerleave', () => L.forEach(s => s.style.fontStretch = s.style.fontWeight = '')); }
})();
