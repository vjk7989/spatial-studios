// The floating bar: tone from the section under it, progress, marker, narrowing, and the menu it grows into.
(() => {
  const bar = document.querySelector('.site');
  if (!bar) return;
  const $ = (q, r = bar) => r.querySelector(q), $$ = (q, r = bar) => [...r.querySelectorAll(q)];
  const links = $$('.site-links a'), big = $$('.site-panel nav a'), mark = $('.site-mark'), pill = $('.site-pill');
  const tones = $$('[data-tone]', document);
  let last = scrollY, on;

  const read = () => {
    // tone: the innermost marked section behind the middle of the pill
    const mid = 12 + $('.site-row').offsetHeight / 2, under = el => { const r = el.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; };
    // the footer can sit behind the page, so it only counts once the page has lifted past the bar
    const main = document.querySelector('main').getBoundingClientRect().bottom;
    bar.dataset.bar = tones.filter(el => under(el) && (el.closest('main') || main <= mid)).pop()?.dataset.tone || 'light';
    const room = document.documentElement.scrollHeight - innerHeight;
    bar.style.setProperty('--p', room > 0 ? Math.min(1, Math.max(0, scrollY / room)) : 0);
    // narrower going down, full going up
    if (Math.abs(scrollY - last) > 6 || scrollY < 120) { bar.classList.toggle('narrow', scrollY > last && scrollY >= 120); last = scrollY; }
    // the section under 40% of the screen
    const y = innerHeight * .4;
    on = big.map(a => a.hash).find(id => { const r = document.querySelector(id)?.getBoundingClientRect(); return r && r.top <= y && r.bottom > y; });
    [...links, ...big].forEach(a => a.hash === on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    const a = links.find(l => l.hash === on);
    mark.style.opacity = a ? 1 : 0;
    if (a) Object.assign(mark.style, { width: a.offsetWidth + 'px', transform: `translate(${a.offsetLeft}px, ${a.offsetTop}px)` });
  };
  let due = false;
  const soon = () => { if (!due) { due = true; requestAnimationFrame(() => { due = false; read(); }); } };
  addEventListener('scroll', soon, { passive: true }); addEventListener('resize', soon); addEventListener('load', soon);
  tones.forEach(t => new MutationObserver(soon).observe(t, { attributeFilter: ['data-tone'] })); // the hero's lights
  document.fonts?.ready.then(soon); read();

  // ---- menu ----
  const button = $('.site-menu'), pic = $('.site-pic');
  const show = a => { const src = 'media/' + a.dataset.pic; if (pic.getAttribute('src') !== src) pic.src = src; };
  const set = is => {
    if (bar.classList.contains('open') === is) return;
    bar.classList.toggle('open', is);
    button.setAttribute('aria-expanded', is); button.setAttribute('aria-label', is ? 'Close the menu' : 'Open the menu');
    if (!is) return button.focus({ preventScroll: true });
    read();
    const now = big.find(a => a.hash === on) || big[0];
    if (!pic.src) { show(now); if (matchMedia('(min-width: 961px)').matches) big.forEach(a => new Image().src = 'media/' + a.dataset.pic); }
    else show(now);
    now.focus({ preventScroll: true });
  };
  button.onclick = () => set(!bar.classList.contains('open'));
  big.forEach(a => { a.addEventListener('pointerenter', () => show(a)); a.addEventListener('focus', () => show(a)); });
  $('.site-glass').addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  $('.site-name').addEventListener('click', () => set(false));
  addEventListener('pointerdown', e => { if (!pill.contains(e.target)) set(false); });
  addEventListener('keydown', e => {
    if (!bar.classList.contains('open')) return;
    if (e.key === 'Escape') return set(false);
    if (e.key !== 'Tab') return;
    // Tab goes round inside the panel and the pill
    const f = $$('a, button').filter(x => x.checkVisibility({ visibilityProperty: true })), i = f.indexOf(document.activeElement);
    e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
  });
})();
