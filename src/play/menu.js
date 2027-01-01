import { NAMES, choose as speak, language, onLanguage, t } from '../ui/i18n.js';
import { CHOICES, choose, options } from './options.js';
import { SLOTS } from './state.js';
import { sign } from '../ui/icons.js';
import { sheet } from '../ui/keys.js';
import '../ui/menu.css';

/** The menu and the counters of shops and banks: one window over the map of the town (src/ui/atlas.js), before which the town stands still. */
const KEYS = { KeyM: 'map', KeyJ: 'missions', KeyT: 'work', KeyI: 'bag' };
const TABS = ['map', 'missions', 'work', 'bag', 'saves', 'options', 'controls'];

/** An element: h('button', { onclick }, 'text', other). */
export function h(tag, props = {}, ...inside) { const e = Object.assign(document.createElement(tag), props); e.append(...inside.filter((v) => v !== null && v !== undefined && v !== false)); return e; }

/** `game`: what the pages show and what their buttons do, from index.js. */
export function makeMenu(game) {
  const { state, items, say, euro } = game, time = h('time'), title = h('h2'), tabs = h('nav', { id: 'tabs' }), purse = h('div', { className: 'purse' }), page = h('section', { className: 'page' }), foot = h('footer'), news = h('p', { className: 'news' });
  const box = h('dialog', { id: 'pause', tabIndex: -1, autofocus: true }, document.querySelector('#atlas'), h('div', { className: 'veil' }), h('header', {}, time, title, tabs, purse), page, news, foot); news.setAttribute('role', 'status');
  let tab = 'missions', counter = null, alone = false, sure = null, telling = 0;
  document.body.append(box);

  const effects = (i) => Object.entries(items[i].effects ?? {}).filter(([bar]) => typeof state[bar] === 'number').map(([bar, v]) => `${t(bar)} ${v === 'full' ? '100 %' : `+${Math.round(v * 100)} %`}`).join(' · ');
  /** A button that asks once more before it does what cannot be undone. */
  const careful = (key, label, act) => h('button', { onclick: () => { if (sure === key) { sure = null; act(); } else { sure = key; draw(); } } }, sure === key ? t('sure') : label);

  const icon = (i) => sign(items[i].at?.includes('bakery') ? 'bakery' : items[i].at?.at(-1) ?? 'food'), bar = (name, v, tone = '#fff') => h('div', {}, `${name} ${Math.round(v * 100)} %`, h('div', { className: 'gauge' }, h('i', { style: `width:${v * 100}%;--tone:${tone}` })));

  const pages = {
    map() {},
    missions() {
      const all = game.missions(), done = all.filter((m) => m.done).length;
      page.append(h('div', {}, t('story', { done, all: all.length }), h('div', { className: 'gauge' }, h('i', { style: `width:${all.length ? done / all.length * 100 : 0}%;--tone:#ffd34d` }))));
      for (const m of all) {
        const where = m.locked ? t('locked', { names: m.locked }) : m.goal ? `${m.goal} (${m.step + 1}/${m.steps})` : t('missionDone');
        page.append(h('div', { className: `row${m.followed ? ' on' : ''}` }, sign('missions'), h('div', {}, h('strong', {}, `${m.done ? '✓ ' : ''}${m.title}`), h('small', {}, where)),
          m.locked ? null : m.followed ? h('span', {}, m.far || t('followed')) : h('button', { onclick: () => { game.follow(m.id); draw(); } }, t(m.goal ? 'follow' : 'again'))));
      }
    },
    work() {
      page.append(h('p', {}, t('workHelp')));
      for (const w of game.work()) {
        const b = h('button', { onclick: () => { if (w.on) { game.stopWork(); draw(); } else { box.close(); game.startWork(w.kind); } } }, t(w.on ? 'stopWork' : 'startWork')); b.dataset.work = w.kind;
        page.append(h('div', { className: `row${w.on ? ' on' : ''}` }, sign(w.kind), h('div', {}, h('strong', {}, t(`work_${w.kind}`)), h('small', {}, `${t(`${w.kind}_help`)} · ${t('workDone', { n: w.done })}`)), b));
      }
    },
    bag() {
      page.append(h('div', { className: 'bars' }, bar(t('health'), state.health, 'var(--pink)'), bar(t('stamina'), state.stamina, 'var(--teal)'), ...Object.entries(state.skill).map(([k, v]) => bar(t(`skill_${k}`), v))));
      const bag = Object.entries(state.bag); if (!bag.length) page.append(h('p', {}, t('empty')));
      for (const [i, n] of bag) page.append(h('div', { className: 'row' }, icon(i), h('div', {}, h('strong', {}, `${say(items[i].name)} × ${n}`), h('small', {}, [game.needed(i) && t('neededNow'), effects(i)].filter(Boolean).join(' · '))),
        items[i].effects && h('button', { onclick: () => { game.eat(i); draw(); } }, t('eat'))));
    },
    saves() {
      page.append(h('p', {}, t('autosave')));
      for (const n of SLOTS) {
        const s = state.slot(n), when = s && new Date(s.saved).toLocaleString({ ca: 'ca-ES', es: 'es-ES', en: 'en-GB' }[language()], { dateStyle: 'short', timeStyle: 'short' });
        const save = () => { game.keep(n); draw(); };
        page.append(h('div', { className: 'row' }, sign('saves'), h('div', {}, h('strong', {}, `${t('slot')} ${n}`), h('small', {}, s ? `${when} · ${t('day')} ${s.day} · ${s.street || 'Tarragona'} · ${euro(s.cash + s.bank)}` : t('free'))),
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
      line(t('invert'), tick('invert')); line(t('voices'), tick('voices')); line(t('subtitles'), tick('subtitles')); line(t('clicks'), tick('clicks')); line(t('showFps'), tick('fps')); line(t('tools'), tick('tools'));
    },
    controls() { page.append(h('div', { className: 'keys' }, ...sheet())); },
    credits() { page.append(h('p', { className: 'sources' }, ...[...document.querySelector('#credit').childNodes].map((n) => n.cloneNode(true))), h('p', {}, 'Barlow Condensed: Jeremy Tribby, ', h('a', { href: `${import.meta.env.BASE_URL}fonts/OFL-Barlow.txt`, target: '_blank' }, 'SIL OFL 1.1'))); },
  };

  function draw() {
    const all = () => [...box.querySelectorAll('#tabs button, .page :is(button, input, select), footer button')], had = all().indexOf(document.activeElement);
    game.drawn();
    for (const e of [page, tabs, foot, purse]) e.replaceChildren();
    time.textContent = alone ? '' : game.now(); title.textContent = counter?.title ?? (alone ? t(`tab_${tab}`) : ''); title.hidden = !title.textContent; tabs.hidden = !title.hidden;
    if (!alone) purse.append(h('span', {}, euro(state.cash), sign('wallet')), h('span', {}, euro(state.bank), sign('card')));
    purse.append(h('button', { className: 'close', textContent: '×', ariaLabel: t(counter ? 'leave' : alone ? 'back' : 'goOn'), onclick: () => box.close() }));
    const shut = (word) => h('button', { onclick: () => box.close() }, h('kbd', {}, 'Esc'), t(word));
    if (counter) { counter.draw(page, draw); foot.append(shut('leave')); } else {
      if (!alone) for (const name of TABS) { const b = h('button', { onclick: () => turn(name) }, t(name === 'map' ? 'map' : `tab_${name}`)); b.dataset.tab = name; b.setAttribute('aria-pressed', name === tab); tabs.append(b); }
      pages[tab](); foot.append(...(alone ? [shut('back')] : [h('button', { onclick: () => { box.close(); game.title(); } }, t('mainMenu')), shut('goOn')]));
    }
    // Options change the picture: there one sees the town itself
    const charted = !alone && (counter || tab !== 'options'); box.className = [charted && 'charted', counter ? 'counter' : tab].filter(Boolean).join(' ');
    if (!alone) game.chart(charted ? !counter && tab === 'map' ? 'map' : 'beside' : null);   // behind the main menu the map is there already
    if (had >= 0) all()[had]?.focus({ preventScroll: true });
    tabs.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function turn(name) { tab = name; sure = null; draw(); page.scrollTop = 0; }
  function show() { sure = null; news.textContent = ''; if (!box.open) { box.showModal(); box.focus({ preventScroll: true }); game.opened(); } draw(); page.scrollTop = 0; }

  // Heard by the window: the focus may have gone from here, and the keys of the town must sleep all the same.
  addEventListener('keydown', (e) => {
    if (!box.open) return; e.stopPropagation();
    const name = KEYS[e.code]; if (!name || counter || alone || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'SELECT') return;
    if (tab === name) box.close(); else turn(name);
  }, true);
  // The browser tells of it a little later: by then the window may be open again
  box.addEventListener('close', () => { if (box.open) return; counter = null; if (alone) { alone = false; tab = 'missions'; } if (!document.body.classList.contains('titled')) { game.chart(null); document.activeElement?.blur(); } game.closed(); });
  onLanguage(() => { if (box.open) draw(); });
  return {
    get on() { return box.open; }, shut() { box.close(); }, redraw() { if (box.open) draw(); }, effects, icon,
    /** What is told while the window is open and hides the edge of the picture. */
    tell(text, s) { news.textContent = text; clearTimeout(telling); telling = setTimeout(() => { news.textContent = ''; }, s * 1000); },
    open(name = tab) { counter = null; alone = false; tab = name; show(); },
    /** One page by itself, for the main menu. */
    page(name) { counter = null; alone = true; tab = name; show(); },
    /** Something to buy or to do at a counter: `draw(page, again)` fills the window. */
    counter(name, fill) { alone = false; counter = { title: name, draw: fill }; show(); },
  };
}
