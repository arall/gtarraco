/** The answer to a choice in the menus, a tick of 40 ms. What counts as one: buttons of a page or a counter, lists and ticks; not its tabs, what closes it, or sliders. */
const LOUD = 0.045, REST = 0.06;   // seconds between two
const CHOICE = '#pause .page, #shelf';

export function createClick(ctx, output) {
  let next = 0;
  return () => {
    const at = ctx.currentTime; if (at < next) return; next = at + REST;
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(1500, at); o.frequency.exponentialRampToValueAtTime(880, at + 0.03);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(LOUD, at + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.04); o.connect(g).connect(output); o.start(at); o.stop(at + 0.045); o.onended = () => g.disconnect();
  };
}

/** Calls `chosen` after each choice, by mouse, finger or key. The page may have been drawn anew by then: the way of the event still tells where it was. */
export function onChoice(chosen) {
  const within = (e, test) => { const way = e.composedPath().filter((o) => o instanceof Element); return way.some((o) => o.matches(CHOICE)) && way.some(test); };
  document.addEventListener('click', (e) => { if (within(e, (o) => o.matches('button') && !o.disabled)) chosen(); });
  document.addEventListener('change', (e) => { if (within(e, (o) => o.matches('select, input[type=checkbox]'))) chosen(); });
}
