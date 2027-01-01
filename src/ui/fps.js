import './fps.css';
import { onOption, options } from '../play/options.js';

/** The frames a second, for who asks for them in the options: only the number, the mean of half a second. Call it once a frame with the time in ms. */
export function makeFps() {
  const box = document.createElement('div'); box.id = 'fps'; box.hidden = true; box.setAttribute('aria-hidden', 'true'); document.body.append(box);
  let since = 0, last = 0, frames = 0;
  onOption(() => { box.hidden = !options.fps; box.textContent = ''; since = 0; });
  return (now) => {
    if (box.hidden) return;
    if (!since || now - last > 1000) { since = last = now; frames = 0; return; }   // a pause is not a slow frame
    last = now; frames++;
    if (now - since >= 500) { box.textContent = Math.round(frames * 1000 / (now - since)); since = now; frames = 0; }
  };
}
