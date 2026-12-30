import { degrees } from './review.js';
import { onLanguage, t } from './i18n.js';
import './map_links.css';

// Both plans are north-up. Use CSS pixels for pointer events, including on HiDPI screens.
export function mapLinks(canvas, world, centre) {
  const bar = document.createElement('div'), pin = document.createElement('div');
  bar.className = 'map-links'; pin.className = 'map-pin'; pin.hidden = true;
  bar.innerHTML = '<button aria-keyshortcuts="g"><kbd>G</kbd> Street View ↗</button><button aria-keyshortcuts="Shift+g"><kbd>⇧G</kbd> Google Maps ↗</button>';
  canvas.after(pin,bar);
  let cursor, selected, down;
  function translate() {
    for (const button of bar.children) button.title = t('mapCompare');
  }
  translate(); onLanguage(translate);

  function select(point) {
    selected = point;
    draw();
  }
  function draw() {
    pin.hidden = !selected || bar.hidden;
    if (pin.hidden) return;
    const [x,z] = world(0,0), w = canvas.clientWidth, h = canvas.clientHeight;
    const [right,bottom] = world(w,h);
    const u = (selected[0]-x)*w/(right-x), v = (selected[1]-z)*h/(bottom-z);
    if (u<0 || u>w || v<0 || v>h) { select(null); return; }
    pin.style.left = `${u}px`; pin.style.top = `${v}px`;
  }
  function openPoint(maps, point) {
    const pair = degrees(...point).map(n=>n.toFixed(6)).join('%2C');
    const path = maps ? `search/?api=1&query=${pair}` : `@?api=1&map_action=pano&viewpoint=${pair}`;
    window.open(`https://www.google.com/maps/${path}`, '_blank', 'noopener,noreferrer');
  }
  bar.onclick = e => {
    const button = e.target.closest('button');
    if (button) openPoint(button===bar.lastElementChild, selected || centre());
  };
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType==='mouse') cursor = [e.offsetX,e.offsetY];
    if (down && Math.hypot(e.offsetX-down[0],e.offsetY-down[1])>5) down = null;
  });
  canvas.addEventListener('pointerleave', () => { cursor = null; });
  canvas.addEventListener('pointerdown', e => { down = [e.offsetX,e.offsetY]; });
  canvas.addEventListener('pointercancel', () => { down = null; });
  canvas.addEventListener('click', e => {
    if (bar.hidden) return;
    if (down) select(world(e.offsetX,e.offsetY));
    else e.stopImmediatePropagation(); // panning must not pick a portal on release
    down = null;
  },true);
  window.addEventListener('keydown', e => {
    if (bar.hidden || e.defaultPrevented || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey ||
        e.key.toLowerCase()!=='g' || e.target.isContentEditable || e.target.closest('input:not([type=checkbox]),textarea,select')) return;
    e.preventDefault();
    openPoint(e.shiftKey, cursor ? world(...cursor) : selected || centre());
  });
  return {draw, select, show(value) { bar.hidden = !value; select(null); }};
}
