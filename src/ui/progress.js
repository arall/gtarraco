import { language, onLanguage, t as words } from './i18n.js';
import { JOKES } from './jokes.js';

const KEY = 'tarragona.loading', bar = document.querySelector('#bar i'), text = document.querySelector('#loading span');
// Seconds each stage takes, until this browser has measured its own.
const STAGES = { files: 1.5, ground: 1, trees: 1, houses: 2, fronts: 5, photos: 1.5, rest: 1.5 };
const names = Object.keys(STAGES), took = { ...STAGES };
try { Object.assign(took, JSON.parse(localStorage.getItem(KEY))); } catch { /* first visit */ }
const total = names.reduce((s, n) => s + took[n], 0), now = {};
const READ = 5500;   // milliseconds a joke stays at least, also when the next stage begins
let stage = null, began = 0, left = 0, joke = null, timer = 0, failure = '';

function say() {
  const now = performance.now();
  if (!joke || (now - joke.since > READ && left - (now - began) / 1000 > 3)) {   // none so late that it cannot be read
    // Chance is fine here: nothing of the city is built from it.
    const many = JOKES.ca[stage].length, turn = joke?.stage === stage ? joke.turn + 1 : Math.floor(Math.random() * many);
    joke = { stage, turn: turn % many, since: now };
  }
  text.textContent = `${JOKES[language()][joke.stage][joke.turn]}… · ${Math.max(1, Math.round(left - (performance.now() - began) / 1000))} s`;
}

/**
 * Begins a stage of the loading. The bar moves by a transition as long as the stage took last time, which the browser
 * draws on its own, so that it goes on while a stage keeps the page busy.
 */
export async function loading(name) {
  const t = performance.now();
  if (stage) now[stage] = (t - began) / 1000;
  const i = names.indexOf(name), before = names.slice(0, i).reduce((s, n) => s + took[n], 0);
  bar.style.transition = 'none';
  bar.style.transform = `scaleX(${before / total})`;
  bar.getBoundingClientRect();
  bar.style.transition = `transform ${took[name]}s linear`;
  bar.style.transform = `scaleX(${(before + took[name] * 0.97) / total})`;
  delete text.dataset.t;
  stage = name; began = t; left = total - before;
  clearInterval(timer);
  say();
  timer = setInterval(say, 500);
  // let the page draw this before the work begins; a tab in the background gets no frames
  await new Promise((done) => { requestAnimationFrame(() => setTimeout(done)); setTimeout(done, 120); });
}

/** `key`: which of the texts of i18n.js says what went wrong. */
export function failed(key) {
  clearInterval(timer);
  failure = key;
  text.textContent = words(key);
}

onLanguage(() => { if (failure) text.textContent = words(failure); else if (stage) say(); });

/** `whole`: the whole town, whose times are worth keeping for the next bar. */
export function loaded(whole = true) {
  clearInterval(timer);
  now[stage] = (performance.now() - began) / 1000;
  if (whole) try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* private window */ }
  bar.style.transition = 'transform .2s';
  bar.style.transform = 'scaleX(1)';
}
