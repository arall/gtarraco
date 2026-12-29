import { t } from './i18n.js';

/** What the keys do, by what one is doing: for the hints of the street and for the page of controls. [key, word of i18n.js]; a key that begins with a dot has a name of its own in each language. */
export const KEYS = {
  foot: [['W A S D', 'walk'], ['.shift', 'run'], ['.drag', 'lookRound'], ['E', 'enterThing'], ['B', 'callBike']],
  bike: [['W', 'pedal'], ['S', 'brake'], ['A D', 'steer'], ['.shift', 'sprint'], ['E', 'getDown']],
  car: [['W', 'gas'], ['S', 'brakeBack'], ['A D', 'steer'], ['.space', 'handBrake'], ['Q', 'serveCar'], ['E', 'getDown']],
  fly: [['W A S D', 'flyOn'], ['.space', 'flyUp'], ['Ctrl', 'flyDown'], ['F', 'landHere']],
  always: [['C', 'camera'], ['M', 'map'], ['F', 'flyLand'], ['R', 'toStreet'], ['1 – 8', 'jump'], ['V', 'soundOnOff'], ['Esc', 'menu'], ['I', 'tab_bag'], ['J', 'tab_missions'], ['T', 'tab_work']],
  tools: [['G', 'openStreetView'], ['N', 'reportFault'], ['P', 'performance'], ['X', 'meshView']],
};
const FINGERS = { foot: ['touchStick', 'touchLook', 'touchRun', 'touchBike'], bike: ['touchSteer', 'touchPedals', 'touchOff'], car: ['touchSteer', 'touchPedals', 'touchHand', 'touchOff'], fly: ['touchStick', 'touchHeight', 'touchLand'] };

const keycap = (k) => { const e = document.createElement('kbd'); e.textContent = k[0] === '.' ? t(`key_${k.slice(1)}`) : k; return e; };
const line = (parts) => { const e = document.createElement('div'); e.append(...parts); return e; };
export const lines = (mode) => KEYS[mode].map(([k, word]) => line([keycap(k), t(word)]));

/** The page of controls: one card for each thing one can be doing. */
export function sheet() {
  const fingers = document.body.classList.contains('touch');
  return Object.keys(fingers ? FINGERS : KEYS).map((mode) => {
    const card = document.createElement('section'), title = document.createElement('h3'); title.textContent = t(`on_${mode}`);
    card.append(title, ...(fingers ? FINGERS[mode].map((word) => line([t(word)])) : lines(mode))); return card;
  });
}

const LASTS = 12000, TIMES = 2;
/** A few keys at the edge of the picture when one begins to walk, ride, drive or fly; the first times only. */
export function makeHints() {
  const box = document.createElement('div'), seen = {}; box.id = 'hints'; box.className = 'pill'; document.body.append(box);
  let now = null, timer = 0;
  return (mode) => {
    if (mode === now) return;
    now = mode; clearTimeout(timer); box.classList.remove('on');
    seen[mode] = (seen[mode] ?? 0) + 1; if (seen[mode] > TIMES) return;
    box.replaceChildren(...lines(mode), ...(mode === 'foot' ? [line([keycap('Esc'), t('menu')])] : [])); box.classList.add('on');
    timer = setTimeout(() => box.classList.remove('on'), LASTS);
  };
}
