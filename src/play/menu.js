import { NAMES, choose as speak, language, onLanguage, t } from '../ui/i18n.js';
import { CHOICES, choose, options } from './options.js';
import { SLOTS } from './state.js';
import { sign } from '../ui/icons.js';
import { sheet } from '../ui/keys.js';

/** The menu and the counters of shops and banks: one window, before which the town stands still. */
const TABS = ['missions', 'work', 'bag', 'saves', 'options', 'controls'];

/** An element: h('button', { onclick }, 'text', other). */
export function h(tag, props = {}, ...inside) { const e = Object.assign(document.createElement(tag), props); e.append(...inside.filter((v) => v !== null && v !== undefined && v !== false)); return e; }

/** `game`: what the pages show and what their buttons do, from index.js. */
export function makeMenu(game) {
  const { state, items, say, euro } = game, title = h('h2'), tabs = h('nav'), page = h('section'), foot = h('footer'), box = h('dialog', { id: 'pause' }, h('header', {}, title, h('button', { className: 'close', textContent: '×', onclick: () => box.close() })), tabs, page, foot);
  let tab = 'missions', counter = null, alone = false, sure = null;
  document.body.append(box);

  const effects = (i) => Object.entries(items[i].effects ?? {}).filter(([bar]) => typeof state[bar] === 'number').map(([bar, v]) => `${t(bar)} ${v === 'full' ? '100 %' : `+${Math.round(v * 100)} %`}`).join(' · ');
  /** A button that asks once more before it does what cannot be undone. */
  const careful = (key, label, act) => h('button', { onclick: () => { if (sure === key) { sure = null; act(); } else { sure = key; draw(); } } }, sure === key ? t('sure') : label);

  const pages = {
    missions() {
      const all = game.missions(), done = all.filter((m) => m.done).length;
      page.append(h('p', {}, t('story', { done, all: all.length })), h('div', { className: 'gauge' }, h('i', { style: `width:${all.length ? done / all.length * 100 : 0}%` })));
      for (const m of all) {
        const where = m.locked ? t('locked', { names: m.locked }) : m.goal ? `${m.goal} (${m.step + 1}/${m.steps})` : t('missionDone');
        page.append(h('div', { className: `row${m.followed ? ' on' : ''}` }, h('div', {}, h('strong', {}, `${m.done ? '✓ ' : ''}${m.title}`), h('small', {}, where)),
          m.locked ? null : m.followed ? h('span', {}, t('followed')) : h('button', { onclick: () => { game.follow(m.id); draw(); } }, t(m.goal ? 'follow' : 'again'))));
      }
    },
    work() {
      page.append(h('p', {}, t('workHelp')));
      for (const w of game.work()) {
        const b = h('button', { onclick: () => { if (w.on) { game.stopWork(); draw(); } else { box.close(); game.startWork(w.kind); } } }, t(w.on ? 'stopWork' : 'startWork')); b.dataset.work = w.kind;
        page.append(h('div', { className: `row${w.on ? ' on' : ''}` }, h('div', {}, h('strong', {}, sign(w.kind), ` ${t(`work_${w.kind}`)}`), h('small', {}, `${t(`${w.kind}_help`)} · ${t('workDone', { n: w.done })}`)), b));
      }
    },
    bag() {
      page.append(h('p', {}, `${t('cash')}: ${euro(state.cash)} · ${t('bank')}: ${euro(state.bank)}`), h('p', {}, `${t('health')}: ${Math.round(state.health * 100)} % · ${t('stamina')}: ${Math.round(state.stamina * 100)} %`),
        ...Object.entries(state.skill).map(([k, v]) => h('div', { className: 'skill' }, h('span', {}, `${t(`skill_${k}`)} ${Math.round(v * 100)} %`), h('div', { className: 'gauge' }, h('i', { style: `width:${v * 100}%` })))));
      const bag = Object.entries(state.bag); if (!bag.length) page.append(h('p', {}, t('empty')));
      for (const [i, n] of bag) page.append(h('div', { className: 'row' }, h('div', {}, h('strong', {}, `${say(items[i].name)} × ${n}`), h('small', {}, [game.needed(i) && t('neededNow'), effects(i)].filter(Boolean).join(' · '))),
        items[i].effects && h('button', { onclick: () => { game.eat(i); draw(); } }, t('eat'))));
    },
    saves() {
      page.append(h('p', {}, t('autosave')));
      for (const n of SLOTS) {
        const s = state.slot(n), when = s && new Date(s.saved).toLocaleString({ ca: 'ca-ES', es: 'es-ES', en: 'en-GB' }[language()], { dateStyle: 'short', timeStyle: 'short' });
        const save = () => { game.keep(n); draw(); };
        page.append(h('div', { className: 'row' }, h('div', {}, h('strong', {}, `${t('slot')} ${n}`), h('small', {}, s ? `${when} · ${t('day')} ${s.day} · ${s.street || 'Tarragona'} · ${euro(s.cash + s.bank)}` : t('free'))),
          alone ? null : s ? careful(`save${n}`, t('save'), save) : h('button', { onclick: save }, t('save')), s && careful(`load${n}`, t('load'), () => { game.load(s); box.close(); })));
      }
      if (!alone) page.append(careful('new', t('newGame'), () => { game.load(null); box.close(); }));
    },
    options() {
      const line = (name, control) => page.append(h('label', { className: 'row' }, h('strong', {}, name), control));
      const slide = (value, [min, max, step], set) => { const e = h('input', { type: 'range', min, max, step }); e.value = value; e.oninput = () => set(Number(e.value)); return e; };
      const pick = (list, value, set) => { const e = h('select', {}, ...list.map(([v, name]) => h('option', { value: v }, name))); e.value = value; e.onchange = () => set(e.value); return e; };
      const tick = (key) => h('input', { type: 'checkbox', checked: options[key], onchange: (e) => choose(key, e.target.checked) });
      line(t('language'), pick(Object.entries(NAMES), language(), speak));
      if (game.volume) line(t('volume'), slide(game.volume(), [0, 100, 25], game.volume));
      line(t('picture'), pick(CHOICES.picture.map((v, i) => [v, t(['low', 'middle', 'best'][i])]), options.picture, (v) => choose('picture', Number(v))));
      line(t('fov'), slide(options.fov, CHOICES.fov, (v) => choose('fov', v)));
      line(t('lookSpeed'), slide(options.look, CHOICES.look, (v) => choose('look', v)));
      line(t('invert'), tick('invert')); line(t('subtitles'), tick('subtitles')); line(t('tools'), tick('tools'));
    },
    controls() { page.append(h('div', { className: 'keys' }, ...sheet())); },
    credits() { page.append(h('p', { className: 'sources' }, ...[...document.querySelector('#credit').childNodes].map((n) => n.cloneNode(true))), h('p', {}, 'Cinzel: Natanael Gama, ', h('a', { href: `${import.meta.env.BASE_URL}fonts/OFL.txt`, target: '_blank' }, 'SIL OFL 1.1'), ' · Barlow Condensed: Jeremy Tribby, ', h('a', { href: `${import.meta.env.BASE_URL}fonts/OFL-Barlow.txt`, target: '_blank' }, 'SIL OFL 1.1'))); },
  };

  function draw() {
    game.drawn();
    page.replaceChildren(); tabs.replaceChildren(); foot.replaceChildren(); tabs.hidden = !!counter || alone; box.classList.toggle('whole', !counter);
    if (counter) { title.textContent = counter.title; counter.draw(page, draw); foot.append(h('button', { onclick: () => box.close() }, t('leave'))); return; }
    if (alone) { title.textContent = t(`tab_${tab}`); pages[tab](); foot.append(h('button', { onclick: () => box.close() }, t('back'))); return; }
    title.textContent = t('menu');
    for (const name of TABS) { const b = h('button', { onclick: () => { tab = name; sure = null; draw(); } }, t(`tab_${name}`)); b.setAttribute('aria-pressed', name === tab); tabs.append(b); }
    pages[tab]();
    foot.append(h('button', { onclick: () => box.close() }, t('goOn')), h('button', { onclick: () => { box.close(); game.map(); } }, t('map')), h('button', { onclick: () => { box.close(); game.title(); } }, t('mainMenu')));
  }
  function show() { sure = null; draw(); if (!box.open) { box.showModal(); game.opened(); } }

  // Heard by the window: a button that was pressed is drawn anew, and the focus is then no longer in here.
  addEventListener('keydown', (e) => { if (!box.open) return; e.stopPropagation(); if (!counter && !alone && !e.repeat && ((e.code === 'KeyI' && tab === 'bag') || (e.code === 'KeyJ' && tab === 'missions') || (e.code === 'KeyT' && tab === 'work'))) box.close(); }, true);
  box.addEventListener('close', () => { counter = null; if (alone) { alone = false; tab = 'missions'; } if (!document.body.classList.contains('titled')) document.activeElement?.blur(); game.closed(); });
  onLanguage(() => { if (box.open) draw(); });
  return {
    get on() { return box.open; }, shut() { box.close(); },
    open(name = tab) { counter = null; tab = name; show(); },
    /** One page by itself, for the main menu. */
    page(name) { counter = null; alone = true; tab = name; show(); },
    /** Something to buy or to do at a counter: `draw(page, again)` fills the window. */
    counter(name, fill) { counter = { title: name, draw: fill }; show(); },
  };
}
