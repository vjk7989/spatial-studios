// Moves the one edge light to the card under the pointer or in focus. Not on touch or with reduced motion.
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !matchMedia('(hover: hover)').matches) return;
  const CARDS = '.tile, .stack .panel, .passes', light = document.createElement('span');
  light.className = 'edge-light'; light.setAttribute('aria-hidden', 'true');
  let card = null, x = 0, y = 0, due = false;
  const paint = () => { due = false; if (!card) return; const r = card.getBoundingClientRect(); light.style.setProperty('--mx', x - r.left + 'px'); light.style.setProperty('--my', y - r.top + 'px'); };
  const go = to => {
    if (to === card) return;
    card = to; light.classList.remove('on');
    if (!card) return;
    if (getComputedStyle(card).position === 'static') card.style.position = 'relative';
    card.append(light); void light.offsetWidth; light.classList.add('on');
  };
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    x = e.clientX; y = e.clientY; go(e.target.closest?.(CARDS) || null);
    if (!due) { due = true; requestAnimationFrame(paint); }
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => go(null));
  // keyboard: light the top left of the focused card
  addEventListener('focusin', e => { if (!e.target.matches(':focus-visible')) return; go(e.target.closest(CARDS)); if (card) { const r = card.getBoundingClientRect(); x = r.left + 40; y = r.top; paint(); } });
  addEventListener('focusout', () => go(null));
})();
