import './title.css';
import { h } from '../play/menu.js';
import { onLanguage, t } from './i18n.js';

/**
 * The main menu. Behind it lies the map of the town (atlas.js). The first time the town lives on under it; when one comes back to it from the game, the town stands still.
 * `begin(flight)` hands the town over to the player, with the flight down to the street or without.
 */
export function makeTitle(play, begin) {
  const box = h('main', { id: 'title', className: 'title', hidden: true });
  let first = true, sure = false;
  document.querySelector('#loading').after(box);

  function start(flight) { box.hidden = true; document.body.classList.remove('titled'); play.chart?.(null); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) document.querySelector('#view').animate([{ opacity: 0 }, { opacity: 1 }], 700); begin(flight || first); first = false; }
  function draw() {
    const line = (key, act, more) => box.append(h('button', { onclick: act }, t(key), more && h('small', {}, more))), kept = !first || play.state?.begun;
    box.replaceChildren(h('h1', {}, 'GTArraco'));
    line(kept ? 'goOn' : 'startGame', () => start(false), kept && play.state && play.brief());
    if (!play.state) return;
    if (kept) line(sure ? 'sure' : 'newGame', () => { if (sure) play.load(null); else { sure = true; draw(); box.children[2].focus(); } }, sure && t('newGameHelp'));
    if (play.state.slots) line('tab_saves', () => play.page('saves'));
    for (const name of ['options', 'controls', 'credits']) line(`tab_${name}`, () => play.page(name));
  }
  function open() { sure = false; draw(); box.hidden = false; document.body.classList.add('titled'); play.chart?.('title'); box.querySelector('button').focus(); }

  play.toTitle = open;
  play.loaded = () => { if (!box.hidden) start(true); };
  onLanguage(() => { if (!box.hidden) draw(); });
  // The keys of the town sleep; V (sound) goes on, and the pages of the menu hear their own.
  addEventListener('keydown', (e) => {
    if (box.hidden || play.paused || e.code === 'KeyV') return;
    e.stopImmediatePropagation();
    const by = { ArrowDown: 1, ArrowUp: -1 }[e.code]; if (!by) return;
    e.preventDefault();
    const all = [...box.querySelectorAll('button')], i = all.indexOf(document.activeElement);
    all[i < 0 ? 0 : (i + by + all.length) % all.length].focus();
  }, true);
  return { open, get still() { return !box.hidden && !first; } };
}
