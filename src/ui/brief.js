import './screen.css';

/** What is on the screen only when it is needed. `.brief` is hidden until it is told to show itself; the key Z shows all of it. */
const timers = new WeakMap();
export function brief(e, seconds = 5) { e.classList.add('on'); clearTimeout(timers.get(e)); timers.set(e, setTimeout(() => e.classList.remove('on'), seconds * 1000)); }

let peeking = 0;
export function peek() { document.body.classList.add('peek'); clearTimeout(peeking); peeking = setTimeout(() => document.body.classList.remove('peek'), 6000); }
