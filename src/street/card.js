import { chance } from './cars.js';
import { someone } from './walker.js';

/**
 * Who somebody of the street is. All of it follows from the number, so nothing has to be kept: the same number is always the same person.
 * Every trait has dice of its own: a new one changes nobody. Looks decide nothing but looks: language, temper, money and group do not ask for the skin.
 * What the player did to him is not here but in the saved game: `State.recall(id)`.
 */
export const LIVE = 400;   // people of a quarter (guessed): so few that one meets the same faces again
const LOOK = 1, LANGUAGE = 2, VOICE = 3, TEMPER = 4, CASH = 5, ITEMS = 6;   // names of the dice: never change one, only add

const pick = (shares, v) => { const all = Object.entries(shares); let at = v * all.reduce((s, [, w]) => s + w, 0); for (const [name, w] of all) if ((at -= w) < 0) return name; return all.at(-1)[0]; };

/** The voice for him among those of his sex and language: one of the nearest age. Null when there is none. */
function voice(voices, sex, age, language, v) {
  const fit = Object.entries(voices).filter(([, o]) => o.sex === sex && o.language === language), off = ([, o]) => Math.abs(o.age - age), least = Math.min(...fit.map(off)), near = fit.filter((o) => off(o) < least + 8);
  return near.length ? near[Math.floor(v * near.length)][0] : null;
}

/** `W`: public/people/wardrobe.json, whose `card` holds the shares. */
export function card(W, id) {
  const C = W.card, dice = (...what) => chance(id, ...what); let i = 0;
  const look = someone(W, () => dice(LOOK, i++)), language = pick(C.language, dice(LANGUAGE));
  return { id, quarter: Math.floor(id / 1000), sex: look.sex, age: Math.floor(look.age), look, language, voice: voice(C.voices, look.sex, look.age, language, dice(VOICE)), temper: pick(C.temper, dice(TEMPER)), group: null,
    cash: Math.round(C.cash * -Math.log(1 - dice(CASH) * 0.98) * 20) / 20, items: Object.keys(C.items).filter((name, k) => dice(ITEMS, k) < C.items[name] && (name !== 'cigarettes' || look.age >= 18)) };
}

/** The number of a neighbour of a quarter who is not about yet; `v` from 0 to 1 says which. */
export function neighbour(quarter, v, about) {
  const n = Math.floor(v * LIVE); for (let k = 0; k < LIVE; k++) { const id = quarter * 1000 + (n + k) % LIVE; if (!about.has(id)) return id; }
  return quarter * 1000 + n;
}
