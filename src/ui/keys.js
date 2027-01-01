import { tools } from '../play/options.js';
import { t } from './i18n.js';

/** What the keys do, by what one is doing, for the page of controls; `fly` and `tools` only for who has the tools on (src/play/options.js). [key, word of i18n.js]; a key that begins with a dot has a name of its own in each language. */
const KEYS = {
  foot: [['W A S D', 'walk'], ['.shift', 'run'], ['.space', 'leap'], ['Q', 'duck'], ['.drag', 'lookRound'], ['E', 'enterThing'], ['E', 'busHelp'], ['E', 'cabHelp'], ['B', 'callBike']],
  bike: [['W', 'pedal'], ['S', 'brake'], ['A D', 'steer'], ['.shift', 'sprint'], ['E', 'getDown']],
  car: [['W', 'gas'], ['S', 'brakeBack'], ['A D', 'steer'], ['.space', 'handBrake'], ['Q', 'serveCar'], ['E', 'getDown']],
  fly: [['W A S D', 'flyOn'], ['.space', 'flyUp'], ['Ctrl', 'flyDown'], ['F', 'landHere']],
  always: [['C', 'camera'], ['M', 'map'], ['H', 'mobile'], ['Z', 'peek'], ['R', 'toStreet'], ['V', 'soundOnOff'], ['Esc', 'menu'], ['I', 'tab_bag'], ['J', 'tab_missions'], ['T', 'tab_work']],
  tools: [['F', 'flyLand'], ['1 – 8', 'jump'], ['G', 'openStreetView'], ['N', 'reportFault'], ['P', 'performance'], ['X', 'meshView']],
};
const FINGERS = { foot: ['touchStick', 'touchLook', 'touchRun', 'touchLeap', 'touchBike', 'busHelp', 'cabHelp', 'touchPeek'], bike: ['touchSteer', 'touchPedals', 'touchOff'], car: ['touchSteer', 'touchPedals', 'touchHand', 'touchOff'], fly: ['touchStick', 'touchHeight', 'touchLand'] };

const keycap = (k) => { const e = document.createElement('kbd'); e.textContent = k[0] === '.' ? t(`key_${k.slice(1)}`) : k; return e; };
const line = (parts) => { const e = document.createElement('div'); e.append(...parts); return e; };
const lines = (mode) => KEYS[mode].map(([k, word]) => line([keycap(k), t(word)]));

/** The page of controls: one card for each thing one can be doing. */
export function sheet() {
  const fingers = document.body.classList.contains('touch');
  return Object.keys(fingers ? FINGERS : KEYS).filter((mode) => tools() || !['fly', 'tools'].includes(mode)).map((mode) => {
    const card = document.createElement('section'), title = document.createElement('h3'); title.textContent = t(`on_${mode}`);
    card.append(title, ...(fingers ? FINGERS[mode].map((word) => line([t(word)])) : lines(mode))); return card;
  });
}
