// Top bar: tone from the section under it, reading progress, a marker on the section being read, and the phone menu.
(() => {
  const bar = document.querySelector('.site'), sheet = document.querySelector('.site-sheet');
  if (!bar || !sheet) return;
  const $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const links = $$('.site-links a'), all = [...links, ...$$('nav a', sheet)], mark = bar.querySelector('.site-mark');
  const ids = links.map(a => a.hash), tones = $$('[data-tone]');

  const read = () => {
    // tone: the innermost marked section behind the middle of the bar
    const mid = bar.offsetHeight / 2, under = el => { const r = el.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; };
    bar.dataset.bar = tones.filter(under).pop()?.dataset.tone || 'light';
    const room = document.documentElement.scrollHeight - innerHeight;
    bar.style.setProperty('--p', room > 0 ? Math.min(1, Math.max(0, scrollY / room)) : 0);
    // the section under 40% of the screen
    const y = innerHeight * .4;
    const on = ids.find(id => { const r = document.querySelector(id)?.getBoundingClientRect(); return r && r.top <= y && r.bottom > y; });
    all.forEach(a => a.hash === on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    const a = links.find(l => l.hash === on);
    mark.style.opacity = a ? 1 : 0;
    if (a) Object.assign(mark.style, { width: a.offsetWidth + 'px', transform: `translate(${a.offsetLeft}px, ${a.offsetTop}px)` });
  };
  let due = false;
  const soon = () => { if (!due) { due = true; requestAnimationFrame(() => { due = false; read(); }); } };
  addEventListener('scroll', soon, { passive: true }); addEventListener('resize', soon); addEventListener('load', soon);
  document.fonts?.ready.then(soon); read();

  // ---- phone menu ----
  const open = bar.querySelector('.site-menu');
  const state = is => { open.setAttribute('aria-expanded', is); open.setAttribute('aria-label', is ? 'Close the menu' : 'Open the menu'); };
  open.onclick = () => { sheet.showModal(); state(true); };
  // a link, the close button, or the empty dark around them
  sheet.addEventListener('click', e => { if (e.target.closest('a, button') || e.target === sheet || e.target.tagName === 'NAV') sheet.close(); });
  sheet.addEventListener('close', () => { state(false); open.focus({ preventScroll: true }); });
  matchMedia('(min-width: 961px)').addEventListener('change', e => { if (e.matches) sheet.close(); });
})();
