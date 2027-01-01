import './touch.css';
import { peek } from '../ui/brief.js';
import { onLanguage, t } from '../ui/i18n.js';

const SVG = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICONS = {
  leap: '<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>', duck: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  up: '<path d="M5 15l7-7 7 7"/>', down: '<path d="M5 9l7 7 7-7"/>', run: '<path d="M4 6l6 6-6 6M12 6l6 6-6 6"/>', hand: '<circle cx="12" cy="12" r="8"/><path d="M12 8v5M12 16v.2"/>',
  bike: '<circle cx="6" cy="16" r="4"/><circle cx="18" cy="16" r="4"/><path d="M6 16l4-7h6l2 7M10 9l3 7h-7M9 6h3M16 9l-1-3h3"/>', off: '<path d="M10 4H5v16h5M10 12h10M16 8l4 4-4 4"/>',
  peek: '<path d="M1.500 12C5 6.500 8.500 5 12 5s7 1.500 10.500 7C19 17.500 15.500 19 12 19s-7-1.500-10.500-7Z"/><circle cx="12" cy="12" r="3"/>',
  camera: '<path d="M4 8h4l2-3h4l2 3h4v11H4z"/><circle cx="12" cy="13" r="3.4"/>', fly: '<path d="M3 13l18-9-6 17-3-7z"/>', land: '<path d="M12 3v13M6 11l6 6 6-6M4 21h16"/>',
};
const REACH = 52, DEAD = 0.16;

/** For fingers: a stick on the left half of the picture, looking round on the right half, and the buttons of what one is doing. They come with the first finger. */
export function setupTouch(my) {
  const { me, keys, look, touch, fly, swap, takeOff, land } = my, view = document.querySelector('#view');
  let stick = null, eye = null, made = false;
  const ring = document.createElement('div'); ring.id = 'stick'; ring.innerHTML = '<i></i>';
  const rest = () => { stick = null; Object.assign(touch, { on: false, x: 0, y: 0 }); ring.removeAttribute('style'); ring.firstChild.removeAttribute('style'); };

  function make() {
    if (made) return; made = true; document.body.classList.add('touch');
    const box = document.createElement('div'); box.id = 'touch'; box.append(ring); box.oncontextmenu = (e) => e.preventDefault();
    const button = (icon, word, modes, hold, act) => {
      const b = document.createElement('button'), label = () => b.setAttribute('aria-label', t(word)); b.innerHTML = SVG(ICONS[icon]); b.dataset.on = modes; b.dataset.do = icon; label(); onLanguage(label);
      if (hold) {
        b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); keys.add(hold); b.classList.add('held'); };
        b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { keys.delete(hold); b.classList.remove('held'); };
      } else b.onclick = () => { b.blur(); act(); };
      return b;
    };
    const right = document.createElement('div'), top = document.createElement('div'); right.className = 'pedals'; top.className = 'top';
    right.append(button('bike', 'callBike', 'foot', null, swap), button('run', 'run', 'foot', 'ShiftLeft'), button('leap', 'leap', 'foot', null, my.leap), button('duck', 'duck', 'foot', null, my.duck), button('off', 'getDown', 'bike car', null, swap), button('hand', 'handBrake', 'car', 'Space'), button('run', 'sprint', 'bike', 'ShiftLeft'),
      button('up', 'flyUp', 'fly', 'Space'), button('land', 'landHere', 'fly', null, land), button('down', 'flyDown', 'fly', 'ControlLeft'), button('up', 'gas', 'bike car', 'KeyW'), button('down', 'brake', 'bike car', 'KeyS'));
    top.append(button('peek', 'peek', 'foot bike car fly', null, peek), button('camera', 'camera', 'foot bike car', null, () => { my.third = !my.third; }), button('fly', 'flyLand', 'foot bike', null, takeOff));
    box.append(right, top); document.body.append(box);
  }

  view.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    make(); view.setPointerCapture(e.pointerId);
    if (e.clientX < innerWidth / 2 && !stick) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; Object.assign(ring.style, { left: `${e.clientX}px`, top: `${e.clientY}px`, bottom: 'auto', opacity: 1 }); } else if (!eye) { eye = { id: e.pointerId, x: e.clientX, y: e.clientY }; look.held = true; }
  });
  view.addEventListener('pointermove', (e) => {
    if (stick?.id === e.pointerId) {
      const dx = e.clientX - stick.x, dy = e.clientY - stick.y, far = Math.hypot(dx, dy), k = Math.min(1, far / REACH) / (far || 1), on = far * k > DEAD;
      Object.assign(touch, { on, x: on ? dx * k : 0, y: on ? -dy * k : 0 }); ring.firstChild.style.transform = `translate(${dx * k * REACH}px, ${dy * k * REACH}px)`;
    } else if (eye?.id === e.pointerId) { my.turn((e.clientX - eye.x) * 1.4, (e.clientY - eye.y) * 1.4); eye.x = e.clientX; eye.y = e.clientY; }
  });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(n, (e) => { if (stick?.id === e.pointerId) rest(); if (eye?.id === e.pointerId) { eye = null; look.held = false; } });
  addEventListener('blur', () => { rest(); eye = null; });
  if (matchMedia('(pointer: coarse)').matches) make();
}
