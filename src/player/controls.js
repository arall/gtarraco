import { options, tools } from '../play/options.js';
import { peek } from '../ui/brief.js';
import { note, streetView } from '../ui/review.js';
import { PLACES } from './places.js';
import { setupTouch } from './touch.js';

const $ = (s) => document.querySelector(s);

/** Keys and mouse; fingers are in touch.js. */
export function setupControls(my) {
  const { renderer, finisher, debugging, me, keys, look, fly, down, go, change, callBike, rescue, takeOff, land } = my;

  const view = $('#view');
  addEventListener('keydown', (e) => {
    // A window that is open but has lost the focus: the keys are still its own, and Escape shuts it
    if (document.querySelector('dialog[open]')) { if (e.code === 'KeyM' && !e.repeat) $('#atlas').close(); return; }
    // Control goes down while flying, so what it does in the browser together with the keys that steer is held back
    if (fly.on && e.ctrlKey && !e.metaKey && !e.altKey && /^(Control|Arrow|Key[WASD]$)/.test(e.code)) { e.preventDefault(); keys.add(e.code); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'KeyM') { $('#map').click(); return; }
    keys.add(e.code);
    // Held back, for the browser would shut with the same Escape the window that it opens
    const page = { Escape: undefined, KeyI: 'bag', KeyJ: 'missions', KeyT: 'work' };
    if (e.code in page) { e.preventDefault(); my.play.menu(page[e.code]); return; }
    if (e.code === 'KeyZ') peek();
    if (e.code === 'KeyC') my.third = !my.third;
    if (e.code === 'KeyE' && !fly.on && my.intro >= 1 && !my.play.use()) { if (me.mode === 'bike') my.third = true; change(); }
    if (e.code === 'KeyQ' && !fly.on) my.play.serve();
    if (e.code === 'KeyB' && !fly.on) callBike();
    if (e.code === 'KeyR') rescue();
    if (e.code === 'KeyF' && fly.on) { land(); return; }
    if (!tools()) return;
    if (e.code === 'KeyP') debugging('toggle');
    if (e.code === 'KeyX') debugging('next');
    if (e.code === 'KeyF') takeOff();
    const seen = { x: me.x, z: me.z, yaw: me.yaw + look.yaw, pitch: look.pitch, ...(fly.on && { height: fly.y - me.y }) };
    if (e.code === 'KeyG') open(streetView(seen), 'streetview');
    if (e.code === 'KeyN' && (import.meta.env.DEV || import.meta.env.VITE_REPO)) {
      finisher.render();
      const picture = renderer.domElement.toDataURL('image/jpeg', 0.85), street = $('#street').textContent;
      keys.clear();
      note({ ...seen, street }, picture).then((line) => { if (line) { $('#note').textContent = line; setTimeout(() => { $('#note').textContent = ''; }, 2500); } });
    }
    const n = /^Digit(\d)$/.exec(e.code);
    if (n && PLACES[n[1] - 1]) { go(PLACES[n[1] - 1]); my.intro = 1; }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  // Ctrl+W closes the tab on Windows and Linux and cannot be held back: the browser asks first.
  addEventListener('beforeunload', (e) => { if (fly.on && down('ControlLeft', 'ControlRight')) e.preventDefault(); });
  addEventListener('contextmenu', (e) => { if (fly.on) e.preventDefault(); });   // Control and a click on a Mac
  addEventListener('blur', () => { keys.clear(); look.held = false; });
  my.turn = (x, y) => {
    const right = x * options.look, below = y * options.look * (options.invert ? -1 : 1);
    if (fly.on) {
      me.yaw -= right * 0.004;
      look.pitch = Math.max(-1.55, Math.min(1.2, look.pitch - below * 0.004));
      return;
    }
    look.yaw -= right * 0.004;
    if (me.mode !== 'foot') look.yaw = Math.max(-2.6, Math.min(2.6, look.yaw));
    look.pitch = Math.max(-0.9, Math.min(0.9, look.pitch - below * 0.003));
  };
  view.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') { view.setPointerCapture(e.pointerId); look.held = true; } });
  view.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch' && look.held) my.turn(e.movementX, e.movementY); });
  for (const n of ['pointerup', 'pointercancel']) view.addEventListener(n, (e) => { if (e.pointerType !== 'touch') look.held = false; });
  setupTouch(my);
}
