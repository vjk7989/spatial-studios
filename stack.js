// The product deck: covered panels shrink and dim, two panels slide in from the side. CSS does the stacking.
(() => {
  const deck = document.getElementById('products'); if (!deck) return;
  const panels = [...deck.querySelectorAll('.panel')], marks = [...deck.querySelectorAll('.mark')];
  const wide = matchMedia('(min-width: 961px) and (min-height: 620px) and (prefers-reduced-motion: no-preference)');
  const clamp = v => Math.min(1, Math.max(0, v));
  let queued = false, near = false;
  const draw = () => {
    queued = false;
    const H = innerHeight, on = wide.matches;
    // progress of each panel from the bottom of the screen (0) to its resting place (1)
    const q = on ? panels.map((p, i) => { const rest = parseFloat(getComputedStyle(p).top) || 0; return clamp((H - marks[i].getBoundingClientRect().top) / (H - rest)); }) : [];
    panels.forEach((p, i) => {
      const side = p.classList.contains('from-right') ? 1 : p.classList.contains('from-left') ? -1 : 0, c = q[i + 1] || 0;
      if (!on) { p.style.cssText = `--n:${i}`; return; }
      p.style.setProperty('--x', (side * 60 * (1 - q[i])).toFixed(2) + '%');
      p.style.setProperty('--s', (1 - .06 * c).toFixed(4));
      p.style.setProperty('--dim', (.38 * c).toFixed(3));
    });
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  new IntersectionObserver(([e]) => { if (e.isIntersecting === near) return; near = e.isIntersecting; (near ? addEventListener : removeEventListener)('scroll', ask, { passive: true }); ask(); }, { rootMargin: '100% 0px' }).observe(deck);
  addEventListener('resize', ask); wide.addEventListener('change', ask); ask();
  // the keyboard must never land in a panel that is covered or not there yet
  panels.forEach((p, i) => p.addEventListener('focusin', e => {
    if (!wide.matches || !e.target.matches(':focus-visible')) return;
    const off = marks[i].getBoundingClientRect().top - parseFloat(getComputedStyle(p).top);
    if (Math.abs(off) > 4) scrollBy({ top: off, behavior: 'instant' });
  }));
})();
