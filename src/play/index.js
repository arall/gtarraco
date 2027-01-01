import * as THREE from 'three';
import './play.css';
import { dress as equip, rack, initial } from './wardrobe.js';
import { language, onLanguage, t } from '../ui/i18n.js';
import { Living } from './cast.js';
import { CLERK, room } from './rooms.js';
import { makeCashier } from './cashier.js';
import { h, makeMenu } from './menu.js';
import { brief } from '../ui/brief.js';
import { sign, stamp } from '../ui/icons.js';
import { choose, onOption, options } from './options.js';
import { State } from './state.js';
import { Extras } from './extras.js';
import { Jobs, WORK } from './jobs.js';
import { Police } from './police.js';
import { Routines } from '../street/routines.js';
import { outings } from '../street/outings.js';
import { Riders } from '../street/riders.js';
import { Transit } from '../player/transit.js';
import { Calls } from './calls.js';
import { phone } from '../ui/phone.js';
import { distance } from '../street/calls.js';
import { BEGIN, END, RATE } from '../street/timetable.js';
import { Carjack } from './carjack.js';
import { Cries } from './cries.js';
import { Dispatch } from './dispatch.js';
import { Finisher } from '../engine/finish.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/**
 * Missions. What happens in them is data: public/missions/<name>/mission.json, with characters, items and places by name (docs/missions.md).
 * Here is what the steps and scenes can do. While `inside` is true the town stands still and `draw` shows a room instead of it.
 */
const base = import.meta.env.BASE_URL, get = async (path) => { const r = await fetch(base + path); if (!r.ok) throw new Error(path); return r.json(); };
const ENTER = 4.5, FADE = 0.45;
/** What can be shown or hidden on the map, with the kinds of places in it; the first ones are seen from further off. */
export const LAYERS = { missions: ['home'], garage: ['garage'], banks: ['bank', 'cash_machine'], care: ['hospital', 'pharmacy'], police: ['police'], shops: ['supermarket', 'corner_shop', 'bakery', 'arms'], food: ['food', 'bar'] };
const FAR_SEEN = ['bank', 'cash_machine', 'hospital', 'police', 'supermarket', 'garage', 'home'], BANKS = LAYERS.banks, SUMS = [10, 20, 50, 100], BILL = 60, FINE = 40, MORNING = 8 * 60, LATE = 23 * 60 + 30;
const DRIVE_IN = 14, ROOM = 3, MEND = 15, DENT = 1.2, PAINT = 45;   // metres from which a car is served; cars at home; prices, that of DENT for every m/s of its knocks
const PAINTS = { white: '#f3f3ef', grey: '#7d8185', black: '#16181b', blue: '#2a4a78', red: '#a81e1f', green: '#2d4637', beige: '#9b8b73', yellow: '#d9a514' };
const euro = (v) => new Intl.NumberFormat({ ca: 'ca-ES', es: 'es-ES', en: 'en-IE' }[language()], { style: 'currency', currency: 'EUR' }).format(v);
const el = (html) => { const d = document.createElement('div'); d.innerHTML = html; const e = d.firstElementChild; document.body.append(e); return e; };
const OFF = { heading: null, hunt: null, inside: false, paused: false, agents: [], siren: null, rotor: null, skill: { legs: 0, wheel: 0 }, use: () => false, serve() {}, wrong() {}, crash() {}, rammed() {}, before() {}, sprint: (want) => want, hurt() {}, menu() {}, shut() {}, redraw() {}, update() {}, draw() {}, paint() {}, pick: () => null, mark() {}, follow() {}, layers: [] };

export async function setupPlay(game) {
  try { return await begin(game); } catch (e) { console.error('no missions', e); return OFF; }
}

/** From main.js: `clock` { minute }, `settle(x, z, yaw)` puts the player there on foot, `arrived()` waits until what is round the player has come, `reach()` metres to what one could get on, `offer()` what that is and `change()` gets on it, `street()`; `zone` when only a part is built; `garage` { car, mend(), paint(colour), keep(x, z, yaw), out(kept, x, z) } is about the driven car. */
async function begin({ renderer, scene, city, ground, blocks, me, keys, clock, settle, arrived, reach, offer, change, street, zone, traffic, crowd, cars, garage, board, heard, walker }) {
  const [listed, own, items, names] = await Promise.all([get('city/places.json'), get('city/places_own.json'), get('items.json'), get('missions/index.json')]);
  const places = new Map([...listed, ...own].filter((p) => !p.gone).map((p) => [p.id, p])), missions = await Promise.all(names.map(async (id) => ({ id, ...await get(`missions/${id}/mission.json`) })));
  const cast = {}, state = new State(), say = (texts) => texts[language()] ?? texts.ca;
  const [side, tray, corner] = ['#side', '#tray', '#corner'].map((q) => document.querySelector(q)), wallet = el('<div id="wallet" class="brief"><time></time><b></b><span></span></div>'), vitals = el('<div id="vitals" class="brief"><div id="health"><span><i></i></span></div><div id="stamina"><span><i></i></span></div></div>'), stars = el('<div id="stars" role="img"></div>'), heat = el('<div id="heat"></div>');
  const task = el('<div id="job"></div>'), goal = el('<div id="goal" class="brief"></div>'), button = el('<button id="use"></button>'), told = el('<div id="told" role="status"></div>'), spoken = el('<div id="spoken"></div>');
  for (const [n, e] of [['heart', vitals.children[0]], ['bolt', vitals.children[1]]]) e.prepend(sign(n)); side.prepend(vitals, goal, task); tray.append(stars, heat, wallet, told); corner.prepend(spoken); corner.insertBefore(button, corner.querySelector('#speed'));
  const stage = el('<div id="stage"><div class="bar"></div><div class="bar low"></div><div id="words"></div><div id="shelf"></div><button id="skip"></button></div>'), curtain = el('<div id="curtain"></div>'), pain = el('<div id="pain"></div>'), [words, shelf, skip] = ['#words', '#shelf', '#skip'].map((s) => stage.querySelector(s));
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 40), from = new THREE.Vector3(), to = new THREE.Vector3();

  // ---------------------------------------------------------------- places
  /** Where one stands to go in: the door if it is known, else the wall that the nearest street sees. */
  function door(p) {
    if (p.door) return p.door;
    let best = null;
    for (const { p: line } of [...city.streets, ...city.roads]) for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]], dx = b[0] - a[0], dz = b[1] - a[1], k = Math.min(1, Math.max(0, ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (dx * dx + dz * dz || 1))), x = a[0] + dx * k, z = a[1] + dz * k, d = Math.hypot(x - p.x, z - p.z);
      if (!best || d < best.d) best = { x, z, d };
    }
    if (!best || best.d > 60) return (p.door = [p.x, p.z]);
    const f = Math.max(0, blocks.free(best.x, best.z, p.x, p.z, ground.at(best.x, best.z) + 1.2) - 0.8 / Math.max(best.d, 1));
    return (p.door = [best.x + (p.x - best.x) * f, best.z + (p.z - best.z) * f]);
  }
  const away = (p) => { const [x, z] = door(p); return Math.hypot(x - me.x, z - me.z); };

  // ---------------------------------------------------------------- missions
  const step = (m = mission()) => m?.steps[state.step[m.id] || 0], opened = (m) => (m.after ?? []).every((id) => state.done.includes(id));
  /** The one that is followed, else the first that is not done. */
  const mission = () => missions.find((m) => m.id === state.active && step(m)) ?? missions.find((m) => !state.done.includes(m.id) && opened(m));
  function follow(id) { state.active = id; if (state.done.includes(id) && !step(missions.find((m) => m.id === id))) state.step[id] = 0; state.save(); aim(); }
  const fits = (s, p) => s.at === p.id || (s.kinds?.includes(p.kind) && !s.empty?.includes(p.id));
  let target = null, aimed = null, play = null;
  function aim() {
    const s = step();
    if (s?.do === 'buy' && s.items.some((i) => state.bag[i])) { onward(); return; }
    if (s?.do === 'bring' && s.wrong?.back && ![s.item, ...s.wrong.items].some((i) => state.bag[i])) { onward(-s.wrong.back); return; }   // eaten on the way
    target = where(s);
    goal.replaceChildren(); if (s) goal.append(h('strong', {}, say(mission().title)), say(s.goal), h('small')); if (state.mark) goal.append(h('em', {}, sign('pin'), ` ${state.mark.name}`), h('small', { className: 'mark' }));
    const says = `${s ? mission().id + (state.step[mission().id] || 0) : ''}${state.mark?.name ?? ''}`; if (play?.began && says !== aimed) { aimed = says; brief(goal, 8); }
    const spot = jobs.goal ?? (target && { x: door(target)[0], z: door(target)[1] });   // work goes first
    if (spot) { beam.position.set(spot.x, ground.top(spot.x, spot.z), spot.z); beam.updateMatrixWorld(true); }
    beam.visible = !!spot;
  }
  /** The nearest place where a step can be done. */
  function where(s) {
    let best = null;
    if (s) for (const p of s.at ? [places.get(s.at)] : places.values()) if (p && fits(s, p)) { const d = Math.hypot(p.x - me.x, p.z - me.z); if (!best || d < best.d) best = { p, d }; }
    return best?.p ?? null;
  }
  function onward(by = 1) {
    const m = mission(), n = (state.step[m.id] || 0) + by; state.step[m.id] = n;
    if (n >= m.steps.length) { if (!state.done.includes(m.id)) state.done.push(m.id); state.active = null; tell(`${t('missionDone')}\n${say(m.title)}`, 6, 'good'); }
    state.save(); aim();
  }
  function give(g = {}) {
    if (g.cash) state.earn(g.cash);
    if (g.eat) state.feel(items[g.eat].effects);
    const lines = [g.cash && `+ ${euro(g.cash)}`, g.eat && `${say(items[g.eat].name)} · ${t('restored')}`].filter(Boolean); if (lines.length) tell(lines.join('\n'));
  }

  // ---------------------------------------------------------------- screen
  let telling = 0;
  /** `big`: 'good' or 'bad', right across the picture; else at the edge. */
  function tell(text, s = 4, big = '') { told.textContent = text; told.className = big && `big ${big}`; if (menu.on) menu.tell(text, s); clearTimeout(telling); telling = setTimeout(() => { told.textContent = ''; }, s * 1000); }
  let money = '', body = [1, 1];
  function purse() {
    const [time, cash, bank] = wallet.children, now = `${state.cash} ${state.bank}`;
    if (now !== money) { cash.replaceChildren(euro(state.cash), sign('wallet')); bank.replaceChildren(euro(state.bank), sign('card')); if (money) brief(wallet, 6); money = now; }
    time.textContent = hour();
    const has = [state.health, state.stamina]; has.forEach((v, i) => { const e = vitals.children[i]; e.querySelector('i').style.transform = `scaleX(${v})`; e.classList.toggle('short', v < 0.25); });
    if (police?.stars || has.some((v, i) => v < 0.25 || Math.abs(v - body[i]) > 0.004)) brief(vitals, 4); body = has;
    wanted();
  }
  let sky = '';
  /** Hollow while they only know of it, white while they see one, flashing once they do not, red where they still look about after giving up. Below, what they know, and who is telephoning. */
  function wanted() {
    const hot = !!police?.within, n = police?.stars || (hot ? police.hot.stars : 0), look = !n ? '' : hot ? 'hot' : !police.eyed ? 'told' : police.seen ? '' : 'lost', k = n ? police.heat : null, calls = !!police?.call;
    const now = [n, look, calls, k?.look, k?.person, k?.bike].join(); if (sky === now) return; if (calls && !n && !sky.split(',')[2]?.startsWith('t')) tell(t('calling'), 4); sky = now;
    stars.replaceChildren(...(n ? [1, 2, 3, 4, 5].map((i) => { const e = sign('star'); e.classList.toggle('lit', i <= n); return e; }) : [])); stars.className = look; stars.setAttribute('aria-label', n ? t('wanted') : '');
    const known = (name, on, text) => { const e = sign(name), box = h('span', { className: on === true ? '' : on === false ? 'off' : on, title: t(text) }, e); box.setAttribute('aria-label', t(text)); return box; };
    heat.replaceChildren(...[calls && known('phone', 'rings', 'calling'), k?.look != null && known(k.bike ? 'bike' : 'taxi', k.look, k.bike ? 'heat_bike' : 'heat_car'), k?.person && known('person', true, 'heat_person')].filter(Boolean));
  }
  /** The work that is being done: what to do, how far, how long, for how much. */
  function duty(far) {
    const j = jobs.now; task.replaceChildren(); if (!j) return;
    const s = Math.max(0, Math.ceil(j.left ?? j.limit));
    task.append(h('strong', {}, sign(j.kind), t(`work_${j.kind}`)), j.wrong ? t(WORK[j.kind].wheels ? 'needCar' : 'noCar') : t(`${j.kind}_${j.stage}`, { name: jobs.goal.name }), h('small', {}, `${far(jobs.goal.x, jobs.goal.z)} · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} · ${euro(jobs.pay)}`));
  }
  const far = (x, z) => { const d = Math.hypot(x - me.x, z - me.z); return d < 1000 ? `${Math.round(d / 5) * 5} m` : `${(d / 1000).toFixed(1)} km`; };
  function hour() { const m = Math.floor(clock.minute); return `${t('day')} ${state.day} · ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }
  /** How far it still is to the mission and to the place marked on the map. */
  function distances() {
    const [a, b] = [goal.querySelector('small:not(.mark)'), goal.querySelector('.mark')];
    if (a) a.textContent = target ? far(...door(target)) : ''; if (b && state.mark) b.textContent = far(state.mark.x, state.mark.z);
    duty(far);
    if (!calls?.taxi && state.mark && distance(me,state.mark)<12) { tell(`${t('arrived')}\n${state.mark.name}`); mark(null); }
  }
  function mark(to) { state.mark = to && { x: to.x, z: to.z, name: to.name }; state.save(); aim(); }
  const beam = new THREE.Group();
  for (const [r, h, o] of [[1.1, 1.3, 0.34], [0.35, 7, 0.16]]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 28, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { o: { value: o } }, vertexShader: 'varying float v; void main() { v = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float v; uniform float o; void main() { gl_FragColor = vec4(1., .74, .16, o * (1. - v)); }' }));
    m.position.y = h / 2; m.userData.o = o; beam.add(m);
  }
  scene.add(beam);

  // ---------------------------------------------------------------- insides
  let sheen = null, finish = null, sized = ''; let show = null, near = null, count = 0, busy = false;
  const wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), dim = (v, s = FADE) => { curtain.style.transition = `opacity ${s}s`; curtain.style.opacity = v; return wait(s); };
  const actor = async (who) => (cast[who] ??= await Living.make(who === 'clerk' ? CLERK : await get(`characters/${who}.json`)));
  async function enter(name, who, clerk=null) {
    busy = true; keys.clear(); me.v = 0; button.textContent = offered = '';
    try {
      const actors = await Promise.all(who.map(async (w) => [w, w==='clerk' && clerk ? clerk : await actor(w)])); await dim(1);
      const r = room(name); if (!sheen) { const p = new THREE.PMREMGenerator(renderer); sheen = p.fromScene(new RoomEnvironment(), 0.04).texture; p.dispose(); } r.scene.environment = sheen; r.scene.environmentIntensity = r.light ?? 0.25; finish ??= new Finisher(renderer, r.scene, camera); finish.scene = r.scene; for (const [k, o] of Object.entries(r.things)) o.visible = r.start[k];
      for (const o of [...r.scene.children]) if (o.userData.actor) o.removeFromParent();
      for (const [w, a] of actors) {
        const [x,z,yaw]=r.spots[w], spot=a.spot ?? a.group;
        spot.position.set(x,0,z); spot.rotation.y=yaw;
        a.group.userData.actor=true; r.scene.add(a.group);
      }
      show = { room: r, actors: Object.fromEntries(actors), shot: 'wide', time: 0, begun: 0, says: null }; play.inside = true; stage.classList.add('on'); document.body.classList.add('indoors');
    } catch (e) { await dim(0); throw e; } finally { busy = false; }
  }
  async function leave() { busy = true; await dim(1); shelf.replaceChildren(); words.textContent = ''; stage.classList.remove('on'); document.body.classList.remove('indoors'); show = null; play.inside = false; keys.clear(); busy = false; aim(); await dim(0); }

  /** A scene of a mission. Its clock is that of the voices; without them (no file, sound refused) lines last as long as they take to read. */
  async function cinema(m, name) {
    const s = m.scenes[name], sheet = await get(`missions/${m.id}/${name}.ai.json`).catch(() => null), timed = new Map(sheet?.lines.map((l) => [l.id, l])); let at = 0.4;
    const lines = s.lines.map((l) => { const q = timed.get(l.id), a = q?.at ?? at + (l.fade ? 1.6 : 0.45), e = q?.end ?? a + Math.max(1.6, l.text.ca.length * 0.075); at = e; return { ...l, at: a, end: e, mouth: q?.mouth }; });
    await enter(s.room, [...new Set(['player', ...s.lines.map((l) => l.who)])]);
    const voice = sheet && new Audio(`${base}missions/${m.id}/${sheet.file}`), heard = () => { try { return Number(localStorage.getItem('gtarraco.volume') ?? 100) / 100; } catch { return 1; } };
    skip.textContent = t(fingers() ? 'skipTouch' : 'skip');
    await new Promise((done) => {
      let clock = 0, silent = !voice, line = -1, stuck = 0; const go = (time) => { clock = time; if (!silent) voice.currentTime = time; };
      show.next = () => { const n = lines.find((l) => l.at > clock + 0.05); if (n) go(n.at - 0.05); else done(); }; show.end = done;
      show.tick = (dt) => {
        if (voice) voice.volume = Math.min(1, heard() * 1.6);
        // A voice that does not get on (slow line, sound refused) must not hold up the scene.
        if (!silent) { stuck = voice.currentTime === show.heard ? stuck + dt : 0; show.heard = voice.currentTime; if (stuck > 2.5) { silent = true; voice.pause(); } }
        clock = silent ? clock + dt : voice.currentTime;
        const i = lines.findLastIndex((l) => clock >= l.at - (l.fade ? 0.7 : 0.15)), l = lines[i], says = l && clock >= l.at && clock <= l.end;
        if (i !== line) { line = i; show.shot = l.shot; show.begun = show.time; for (let k = 0; k <= i; k++) { const o = show.room.things[lines[k].act]; if (o) o.visible = true; } if (show.room.things.serve?.visible) show.room.things.bread.visible = false; }
        const dark = lines.reduce((v, q) => (q.fade ? Math.max(v, 1 - Math.abs(clock - q.at + 0.8) / 0.55) : v), 0); curtain.style.transition = 'none'; curtain.style.opacity = Math.max(0, Math.min(1, dark * 1.8, 1), show.time < FADE ? 1 - show.time / FADE : 0);
        show.says = says ? l.who : null; show.letter = says && l.mouth ? l.mouth.findLast(([m]) => m <= clock + 0.04)?.[1] ?? '' : null; const text = l && clock <= l.end + 0.35 && (options.subtitles || silent) ? say(l.text) : '';
        const key = text && l.who + text; if (show.key !== key) { show.key = key; words.replaceChildren(); if (text) { const e = document.createElement('em'), n = cast[l.who].sheet.name; e.textContent = `${typeof n === 'string' ? n : say(n)}: `; words.append(e, text); } }
        if (clock > lines.at(-1).end + 0.6) done();
      };
      voice?.addEventListener('error', () => { silent = true; }); voice?.play().catch(() => { silent = true; });
    });
    voice?.pause(); if (show) show.tick = null;
    curtain.style.opacity = 0;
  }

  let cashier;
  async function shop(p, s) {
    const shift=crowd?.routines?.cashier(p);
    if (shift) cashier ??= makeCashier(shift.who.look);
    const clerk=shift && cashier?.start(shift.who);
    await enter('supermarket', ['clerk'],clerk);
    if (clerk && shift.actor) {
      shift.actor.walker.group.visible=false;
      crowd.leave(shift.actor);
    }
    dim(0); words.textContent = p.name; skip.textContent = t(fingers() ? 'leave' : 'leaveShop');
    cries?.counter('hi', p, shift?.who);
    const wanted = s?.do === 'buy' ? s.items : [], bought = await new Promise((done) => {
      show.end = () => done(null);
      for (const i of sold(p)) {
        const b = document.createElement('button'), small = document.createElement('small'); small.textContent = euro(items[i].price); b.append(say(items[i].name), small); b.dataset.item = i;
        b.onclick = () => { const how = state.pay(items[i].price); if (!how) { tell(t('noMoney')); cries?.counter('short', p, shift?.who); return; } state.take(i); clerk?.sale(); cries?.counter('thanks', p, shift?.who); tell(`${say(items[i].name)} · ${t(how === 'cash' ? 'paidCash' : 'paidCard')}`); state.save(); purse(); if (wanted.includes(i)) done(i); };
        shelf.append(b);
      }
      shelf.children[1].focus({ preventScroll: true });
    });
    state.save(); cries?.counter('bye', p, shift?.who); if (bought) await wait(0.5);
    await leave();
  }

  const sold = (p) => Object.keys(items).filter((i) => items[i].at?.includes(p.kind));
  const row = (name, more, ...buttons) => h('div', { className: 'row' }, h('div', {}, h('strong', {}, name), h('small', {}, more)), ...buttons);

  const dress = () => { state.wearing = { ...initial, ...state.wearing }; equip(walker, state.wearing); };
  dress();
  function wardrobe(page, again, shop) {
    if (me.mode !== 'foot') return;
    page.append(h('h3', {}, t('wardrobe')));
    for (const [slot, items] of Object.entries(rack)) {
      const owns = (name) => !items[name].price || state.outfits.includes(name);
      const select = h('select', { className: 'garment' }); select.dataset.slot = slot; select.setAttribute('aria-label', t(`slot_${slot}`));
      for (const [name, { price }] of Object.entries(items)) if (shop || owns(name)) select.add(new Option(t(`item_${name}`) + (owns(name) ? '' : ` · ${euro(price)}`), name));
      select.value = state.wearing[slot];
      const b = h('button', { onclick: () => {
        const name = select.value;
        if (!owns(name)) { if (!state.pay(items[name].price)) return; state.outfits.push(name); }
        state.wearing[slot] = name; dress(); if (slot !== 'shoes') police.changeClothes(); state.save(); purse(); again();
      } });
      select.onchange = () => {
        const name = select.value, wearing = state.wearing[slot] === name;
        b.dataset.outfit = name; b.textContent = t(wearing ? 'wearingOutfit' : owns(name) ? 'wearOutfit' : 'buyOutfit');
        b.disabled = wearing || (!owns(name) && Math.max(state.cash, state.bank) < items[name].price);
      };
      select.onchange(); page.append(row(t(`slot_${slot}`), '', select, b));
    }
  }
  /** A counter without a room of its own yet: a window with what is sold. */
  function sells(p) {
    cries?.counter('hi', p);
    menu.counter(p.name, (page, again) => {
      if (p.kind === 'corner_shop') wardrobe(page, again, true);
      for (const i of sold(p)) {
        const b = h('button', { onclick: () => { if (!state.pay(items[i].price)) return; if (items[i].here) state.feel(items[i].effects); else state.take(i); cries?.counter('thanks', p); again(); } }, t(items[i].here ? 'eat' : 'buy')); b.dataset.item = i;
        b.disabled = Math.max(state.cash, state.bank) < items[i].price; const e = row(say(items[i].name), [step()?.items?.includes(i) && t('neededNow'), menu.effects(i), state.bag[i] && `× ${state.bag[i]}`].filter(Boolean).join(' · '), h('span', { className: 'price' }, euro(items[i].price)), b); e.prepend(menu.icon(i)); page.append(e);
      }
    });
  }
  function machine(p) {
    menu.counter(p.name, (page, again) => {
      page.append(h('p', {}, t('balance', { bank: euro(state.bank), cash: euro(state.cash) })));
      for (const [name, way] of [['putIn', 1], ['takeOut', -1]]) {
        const has = way > 0 ? state.cash : state.bank, button = (label, sum) => { const b = h('button', { onclick: () => { state.deposit(way * sum); again(); } }, label); b.disabled = !sum || sum > has; b.dataset.sum = way * sum; return b; };
        page.append(row(t(name), '', ...SUMS.map((v) => button(`${v} €`, v)), button(t('everything'), has)));
      }
    });
  }
  function emergency(p) {
    menu.counter(p.name, (page, again) => {
      page.append(h('p', {}, `${t('health')}: ${Math.round(state.health * 100)} %`)); if (state.health >= 1) { page.append(h('p', {}, t('healthy'))); return; }
      const b = h('button', { onclick: () => { if (state.pay(BILL)) { state.health = 1; again(); } } }, t('treat')); b.disabled = Math.max(state.cash, state.bank) < BILL; page.append(row(t('treat'), euro(BILL), b));
    });
  }

  /** The car is mended or painted; who is not seen when it gets another colour is not known any more. */
  function workshop(p) {
    menu.counter(p.name, (page, again) => {
      const { car } = garage; if (!car) { page.append(h('p', {}, t('bringCar'))); return; }
      page.append(h('p', {}, `${car.kind.title} · ${t('balance', { bank: euro(state.bank), cash: euro(state.cash) })}`));
      const price = Math.round(MEND + (car.hurt ?? 0) * DENT), afford = Math.max(state.cash, state.bank);
      if (car.hurt) { const b = h('button', { onclick: () => { if (state.pay(price)) garage.mend(); again(); } }, t('mend')); b.dataset.do = 'mend'; b.disabled = afford < price; page.append(row(t('mend'), euro(price), b)); } else page.append(h('p', {}, t('sound_car')));
      page.append(row(t('paint'), euro(PAINT), ...Object.entries(PAINTS).map(([name, colour]) => {
        const b = h('button', { className: 'paint', title: t(`paint_${name}`), onclick: () => { if (!state.pay(PAINT)) return; garage.paint(colour); if (police.stars && !police.seen) { if (police.known?.person) tell(t('unknown_car')); else { police.clear(); radio.tell('clear'); tell(t('unknown')); } } again(); } }); b.style.background = colour; b.dataset.do = name; b.setAttribute('aria-label', b.title); b.disabled = afford < PAINT; return b;
      })));
    });
  }

  /** Home: a bed, and room for a few cars. */
  function home(p) {
    if (police.stars && me.mode !== 'foot') { tell(t('notNow')); return; }
    menu.counter(p.name, (page, again) => {
      wardrobe(page, again, false);
      if (police.stars) return;
      const bed = (label, act, key) => { const b = h('button', { onclick: () => { act(); menu.shut(); } }, t(label)); b.dataset.do = key; return b; };
      page.append(row(t('bed'), t('bedHelp'), bed('nap', () => sleep(4 * 60), 'nap'), bed('night', () => sleep(0), 'night')));
      if (garage.car) { const b = h('button', { onclick: () => { const [x, z] = door(p); state.garage.push(garage.keep(x, z, Math.atan2(p.x - x, p.z - z))); state.save(); again(); } }, t('keepCar')); b.dataset.do = 'keep'; b.disabled = state.garage.length >= ROOM; page.append(row(garage.car.kind.title, t('garageRoom', { n: state.garage.length, most: ROOM }), b)); }
      state.garage.forEach((c, i) => { const b = h('button', { onclick: () => { const [x, z] = door(p); if (!garage.out(c, x, z)) { tell(t('noRoom')); return; } state.garage.splice(i, 1); state.save(); menu.shut(); } }, t('takeCar')); b.dataset.do = `out${i}`; b.disabled = !!garage.car; page.append(row(cars.kinds[c.name]?.title ?? c.name, `${t('carState')}: ${Math.round(Math.max(0, 1 - (c.hurt ?? 0) / 120) * 100)} %`, b)); });
    });
  }
  /** `minutes` of rest, or until the next morning. */
  async function sleep(minutes) {
    busy = true; jobs.stop(); police.clear(); await dim(1, 0.8); const m = clock.minute + minutes, over = !minutes || m > LATE;
    if (over) state.day++; last = clock.minute = over ? MORNING : m; state.stamina = 1; state.health = Math.min(1, state.health + (over ? 1 : 0.5)); record(); purse(); await wait(0.5); busy = false; tell(t('saved_night')); await dim(0, 0.8);
  }

  /** They have one: a fine, and out of the police station the next morning. */
  async function arrest(n) {
    if (busy) return; busy = true; keys.clear(); me.v = 0; button.textContent = offered = ''; jobs.stop(); radio.tell('caught'); tell(t('caught'), 3, 'bad'); await dim(1, 1.2);
    const p = nearest('police'), paid = state.charge(FINE * n); police.clear(); state.day++; last = clock.minute = MORNING; if (p) { const [x, z] = door(p); settle(x, z, Math.atan2(p.x - x, p.z - z)); }
    keys.clear(); record(); aim(); purse(); await wait(0.6); tell(`${p?.name ?? ''}\n${t('fine', { sum: euro(paid) })}`, 6); busy = false; await dim(0, 1);
  }
  const nearest = (kind) => [...places.values()].filter((q) => q.kind === kind).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];

  /** No health left: one wakes up at the nearest hospital the next morning, with its bill. */
  async function faint() {
    busy = true; keys.clear(); button.textContent = offered = ''; jobs.stop(); tell(t('fainted'), 3, 'bad'); await dim(1, 1.2);
    const p = nearest('hospital'), bill = state.charge(BILL); police.clear(); state.health = state.stamina = 1; state.day++; last = clock.minute = MORNING;
    if (p) { const [x, z] = door(p); settle(x, z, Math.atan2(p.x - x, p.z - z)); }
    keys.clear(); record(); aim(); purse(); await wait(0.6); tell(`${p?.name ?? ''}\n${t('bill', { sum: euro(bill) })}`, 6); busy = false; await dim(0, 1);
  }

  /** The rest of a taxi ride, left out: the clock goes on by what it would have taken. It ends as any other (src/play/calls.js), which also takes the money. */
  async function skipRide() {
    const call = calls.riding; if (call.elapsed < 1) return;   // the same key has just been pressed to get in
    if (police.stars || police.hot) { tell(t('notNow')); return; }
    busy = call.skips = true; keys.clear(); mobile.close(); button.textContent = offered = '';
    try {
      await dim(1); const m = clock.minute + calls.rest * RATE / 60; let n = 0;
      while (calls.riding === call && !calls.skip() && n++ < 100) await wait(0.1);
      if (call.held) {
        clock.minute = m < END ? m : BEGIN + m - END;   // nothing runs at night, nor does the clock
        await arrived();
        for (const o of crowd?.all ?? []) if (o.walker.group.visible && distance(o, call.goal.exit) < 0.9) { crowd.leave(o); o.walker.group.visible = false; }
        call.held = false; for (n = 0; calls.riding === call && n < 30; n++) await wait(0.1);
      }
    } finally { busy = call.skips = call.held = false; await dim(0); }
  }

  // ---------------------------------------------------------------- police and work
  const extras = crowd && new Extras(crowd), police = new Police({ scene, me, ground, blocks, traffic, crowd, cars, extras, changed: () => wanted(), arrives: (force) => tell(t(`force_${force}`)), tells: (...q) => radio.tell(...q), car: () => garage.car, jots: () => radio.jot(), caught: (n) => arrest(n).catch((e) => { console.error('police', e); busy = false; curtain.style.opacity = 0; }) });
  /** The name of the paint that is most like that of a car. */
  const dyes = Object.entries({ ...cars?.paints, yellow: [PAINTS.yellow] }).flatMap(([name, list]) => list.map((v) => [name, new THREE.Color(v)])), dyed = ({ colour: c }) => dyes.map(([name, d]) => [(c.r - d.r) ** 2 + (c.g - d.g) ** 2 + (c.b - d.b) ** 2, name]).sort((a, b) => a[0] - b[0])[0][1];
  const radio = new Dispatch({ police, me, street, car: () => garage.car, shape: (c) => cars.kinds[c.name]?.shape, colour: dyed, speaker: () => play.speaker, drawn: (list) => { hears = list; subtitles(); } });
  const cries = crowd && new Cries({ crowd, knows: (card) => { const p = state.knows(card.id); return !!(p?.struck || p?.robbed); }, agents: () => police.agents, speaker: () => play.cry, drawn: (list) => { cried = list; subtitles(); } });
  const jack = crowd && traffic && new Carjack({ me, traffic, cars, crowd, extras, blocks, ground, cries, walker, heard, board: (c) => board(c, true), report: (o) => play.wrong('carjack', 1, o), robbed: (card) => state.remember(card.id, 'robbed'), fails: () => tell(t('jackAway')) });
  /** What the police say, and who of them; what is shouted in the street. */
  let hears = [], cried = []; const CORPS = { gut: 'Guàrdia Urbana', mossos: 'Mossos', arro: 'ARRO', gei: 'GEI' };
  function subtitles() { spoken.replaceChildren(...(options.subtitles ? [...hears, ...cried] : []).map((m) => h('div', {}, h('strong', {}, `${t(`says_${m.who}`, { n: m.n, corps: CORPS[m.force] ?? '' })}: `), say(m.texts)))); }
  onOption(subtitles); onLanguage(subtitles);
  const jobs = new Jobs({ me, city, ground, blocks, places, traffic, extras, zone, door,
    asks: (aboard) => { aim(); if (!aboard) return; tell(t('goTo', { name: jobs.goal.name })); }, ends: (why) => { aim(); tell(t(why), 5); },
    paid: (kind, sum) => { state.earn(sum); state.worked[kind] = (state.worked[kind] ?? 0) + 1; state.save(); purse(); tell(`+ ${euro(sum)}\n${t(`work_${kind}`)}`); } });
  if (crowd) crowd.hit = (o) => { if (o.card) state.remember(o.card.id, 'struck'); if (police.agents.includes(o)) police.wrong('police'); else police.wrong('person', 1, o); };
  let shaken = 0, offered = '', few = [], drawn = 0;

  // ---------------------------------------------------------------- the clock, what is kept, the menu
  let last = clock.minute, since = 0;
  if (state.minute !== null) last = clock.minute = state.minute;
  let transit, mobile;
  const calls = traffic && new Calls({ traffic, me, state, reflect: m => play.reflect?.(m),
    available: () => !busy && !play.flying && !play.inside && !transit?.trip && !jack?.on && !jobs.now && me.mode === 'foot' && !me.low,
    notify(kind,key,fare) {
      if (key === 'cabPaid') { if (state.mark && distance(state.mark,me)<12) mark(null); record(false); purse(); }
      mobile.notify(kind,key,fare);
    },
    doors({x,z}) { play.sound?.knock('open',.3,x,z); play.sound?.knock('shut',.45,x,z,.62); },
  });
  police.injury = at => calls?.request('ambulance',at,null,true);
  if (crowd && traffic) {
    crowd.routines=new Routines(crowd,clock);
    for (const p of places.values()) door(p);   // who works there goes to the same door as the player
    crowd.routines.shops(places.values());
    const buses=traffic.fleet();
    if (buses.length) {
      traffic.riders=new Riders(crowd,traffic,extras,buses);
      traffic.riders.shifts();
      traffic.riders.platforms(traffic.group);
      if (traffic.riders.valid.length>=2) transit=new Transit(traffic.riders,me,walker);
    }
    outings(crowd.routines,traffic.lanes);
  }
  /** Writes the game down. A place under the ground or in the air is not kept, nor one of a town built in part. */
  function record(flying) {
    state.minute = Math.round(clock.minute * 10) / 10;
    const p=calls?.riding?.origin ?? transit?.trip?.origin ?? me;
    if (!flying && !me.low && !zone) state.at = { x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10, yaw: Math.round(p.yaw * 100) / 100 };
    return state.save();
  }
  /** A kept game, or a new one. */
  function load(kept) { calls?.reset(); mobile?.reset(); jobs.stop(); police.clear(); state.set(kept); dress(); last = clock.minute = state.minute ?? MORNING; if (state.at) settle(state.at.x, state.at.z, state.at.yaw); else settle(); state.save(); play.loaded?.(); }
  const menu = makeMenu({
    state, items, say, euro, follow, now: hour, chart: (mode) => play?.chart?.(mode), get volume() { return play.volume; },
    missions: () => missions.map((m) => { const s = step(m), over = state.done.includes(m.id) && !s; return { id: m.id, title: say(m.title), done: state.done.includes(m.id), followed: mission() === m, far: s && opened(m) && where(s) ? far(...door(where(s))) : '', goal: over ? '' : say(s.goal), step: state.step[m.id] || 0, steps: m.steps.length, locked: opened(m) ? '' : m.after.filter((id) => !state.done.includes(id)).map((id) => say(missions.find((q) => q.id === id).title)).join(', ') }; }),
    work: () => Object.keys(WORK).filter((k) => jobs.can(k) && !calls?.riding).map((k) => ({ kind: k, done: state.worked[k] ?? 0, on: jobs.now?.kind === k })), startWork: (k) => jobs.start(k), stopWork: () => { jobs.stop(); aim(); },
    needed: (i) => { const s = step(); return s?.item === i; },
    eat(i) { if (!state.bag[i]) return; state.take(i, -1); state.feel(items[i].effects); },
    keep(n) { record(play.flying); tell(t(state.keep(n, street()) ? 'savedGame' : 'notSaved')); },
    load, title: () => play.toTitle?.(),
    drawn: () => purse(), opened() { keys.clear(); me.v = me.mode === 'foot' ? 0 : me.v; }, closed() { keys.clear(); if (play.began) record(play.flying); aim(); purse(); },
  });
  addEventListener('pagehide', () => { if (play.began) record(play.flying); });

  async function visit(p) {
    const m = mission(), s = step(m);
    if (s && s.at === p.id) {
      if (s.do === 'bring' && !state.bag[s.item]) {
        const other = s.wrong?.items.find((i) => state.bag[i]); if (!other) { onward(-s.wrong.back); return; }
        await cinema(m, s.wrong.scene); for (const i of s.wrong.items) if (state.bag[i]) delete state.bag[i]; give(s.wrong.give); onward(-s.wrong.back); await leave(); return;
      }
      if (s.scene) await cinema(m, s.scene);
      if (s.item) state.take(s.item, -1);
      give(s.give); onward(); await leave(); return;
    }
    if (s?.empty?.includes(p.id)) { tell(say(s.emptyNote), 5); return; }
    if (p.kind === 'supermarket') await shop(p, s); else if (BANKS.includes(p.kind)) machine(p); else if (p.kind === 'hospital') emergency(p); else if (p.kind === 'garage') workshop(p); else if (p.kind === 'home') home(p); else sells(p);
  }
  const drivesIn = (p) => p.kind === 'garage' || p.kind === 'home', serves = (p) => BANKS.includes(p.kind) || p.kind === 'hospital' || drivesIn(p) || sold(p).length > 0, open = (p) => step()?.at === p.id || serves(p);
  const boards = (o) => (!o ? '' : o.bike ? t('getOnBike') : o.jack ? t('jackCar', { name: cars.kinds[o.jack.name]?.title ?? o.jack.name }) : t('getInCar', { name: cars.kinds[o.car.name]?.title ?? o.car.name })), fingers = () => document.body.classList.contains('touch');
  const invites = (p) => t(step()?.at === p.id ? 'goIn' : BANKS.includes(p.kind) ? 'useBank' : p.kind === 'hospital' ? 'useHospital' : 'goIn', { name: p.name });

  // ---------------------------------------------------------------- the map
  /** What the map shows now: missions first, for they are picked first. */
  function shown(scale) {
    const list = [], shows = (l) => !options.hidden.includes(l), now = mission();
    if (jobs.goal) list.push({ ...jobs.goal, work: true, on: true });
    if (state.mark) list.push({ ...state.mark, marked: true });
    if (calls?.pickup) list.push({ ...calls.pickup, icon:'taxi', name:t('callTaxi') });
    if (shows('missions')) for (const m of missions) { const s = step(m), p = s && opened(m) && where(s); if (p) { const [x, z] = door(p); list.push({ x, z, name: `${say(m.title)} · ${p.name}`, mission: m.id, on: m === now }); } }
    for (const [l, kinds] of Object.entries(LAYERS)) if (shows(l)) for (const p of places.values()) if (kinds.includes(p.kind) && (scale > 1.6 || FAR_SEEN.includes(p.kind))) list.push({ x: p.x, z: p.z, name: p.name, icon: p.kind });
    return list;
  }

  play = {
    transit, jack, calls,
    get cashier() { return show?.actors.clerk?.card ?? null; },
    inside: false, flying: false, began: false, volume: null, speaker: null, cry: null, cries, state, places, mark, follow,
    get paused() { return menu.on; }, get agents() { return [...police.agents, ...(jack?.people ?? [])]; }, get siren() { return calls ? calls.siren(police.siren) : police.siren; }, get rotor() { return police.air.on ? police.air : null; }, get skill() { return state.skill; }, police, radio, jobs,
    /** For the map: where the line leads, { x, z, kind, name }: the taxi, what the player marked, work, the mission; where the police look for one. */
    get heading() {
      const to = (p, kind, name) => p && { x: p.x, z: p.z, kind, name }, own = to(calls?.pickup, 'mark', t('callTaxi')) ?? to(calls?.riding?.goal.exit, 'mark', calls?.riding?.fare.mark.name) ?? to(state.mark, 'mark', state.mark?.name) ?? to(jobs.goal, 'work', jobs.goal?.name); if (own) return own;
      return target && { x: door(target)[0], z: door(target)[1], kind: 'mission', name: target.name ?? say(mission().title) };
    },
    get hunt() { const { hot } = police; return hot ? { x: hot.x, z: hot.z, r: hot.r, seen: false } : police.stars && police.last ? { ...police.last, seen: police.seen, r: 75 } : null; },
    /** Something was done that is not allowed: src/play/police.js. */
    wrong(kind, much, victim) { if (!busy && !play.inside && !play.flying) police.wrong(kind, much, victim); },
    /** The driven car struck something with so many m/s. */
    crash(speed) { if (speed < 5 || shaken > 0) return; shaken = 0.7; play.wrong('crash', speed); jobs.knock(speed); },
    rammed(car) { police.rammed(car); },
    /** Before the crowd moves: those of it who have a part here. */
    before(dt, player, camera, flying) {
      shaken -= dt; jack?.update(dt, player, camera); if (busy) return; police.update(dt, player, camera, flying); cries?.update(dt, flying ? { ...player, away: true } : player); jobs.update(dt, camera, flying, !!transit?.trip);
      if (flying) return; const v = Math.abs(me.v); if (me.mode === 'bike') state.learn('legs', v * dt); else if (me.mode === 'car') state.learn('wheel', v * dt); else if (v > 3) state.learn('breath', dt);
    },
    /** From within a car: the workshop, the place at home. */
    serve() { if (!busy && near && me.mode === 'car' && drivesIn(near) && Math.abs(me.v) < 1) visit(near); },
    /** For the main menu (src/ui/title.js), which sets `toTitle` and `loaded`: a page by itself, a kept or a new game, the game that goes on in a line. */
    page: (name) => menu.page(name), load, toTitle: null, loaded: null,
    brief: () => `${hour()} · ${euro(state.cash + state.bank)}`,
    shut: () => menu.shut(), redraw: () => menu.redraw(),
    /** Set by src/ui/atlas.js: how the large map is seen behind the menu. */
    chart: null,
    /** Opens a page of the menu. */
    menu(tab) { mobile?.close(); if (!busy && !play.inside) menu.open(tab); },
    /** `harm`: share of one's health that a blow costs. */
    hurt(harm) {
      if (busy || play.inside || play.flying || harm <= 0) return; const cost = state.hurt(harm); if (cost < 0.01) return;
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) pain.animate([{ opacity: Math.min(0.8, 0.25 + cost) }, { opacity: 0 }], 600);
      if (state.health <= 0) faint().catch((e) => { console.error('hospital', e); busy = false; curtain.style.opacity = 0; });
    },
    /** The key to go in was pressed; true when it was for us. */
    use() {
      if (busy || play.paused || play.inside) return true;
      if (jack?.on) { jack.cancel(); return true; }
      if (calls?.riding) { skipRide().catch((e) => console.error('taxi', e)); return true; }
      if (calls?.use()) { mobile.close(); return true; }
      if (!play.flying && transit?.use()) return true;
      if (!near || me.mode !== 'foot') return false;
      visit(near).catch((e) => { console.error('mission', e); if (play.inside) leave(); }); return true;
    },
    sprint: (want, dt) => state.sprint(want, dt),
    update(dt, flying) {
      play.flying = flying; if (!play.began) { play.began = true; aim(); } state.heal(dt); since += dt; if (since > 10 && !busy) { since = 0; record(flying); }
      mobile?.tick(dt); police.draw(performance.now() / 1000); radio.update(dt, flying);
      if (beam.visible) { const d = Math.hypot(beam.position.x - me.x, beam.position.z - me.z); for (const m of beam.children) m.material.uniforms.o.value = m.userData.o * Math.min(1, Math.max(0, (d - 1.5) / 3)); }
      beam.scale.y = 1 + 0.06 * Math.sin(performance.now() / 400); beam.updateMatrixWorld(true);
      if (count++ % 12) return;
      if (count % 180 === 1) aim();
      if (clock.minute < last - 60) state.day++; last = clock.minute; distances();
      if (transit?.trip?.missed) {
        const r=transit.trip;
        tell(t('busMissed',{stop:r.missed.name,next:r.next.name}),5);
        r.missed=null;
      }
      near = null; let d = me.mode === 'foot' ? Math.min(ENTER, reach()) : ENTER;   // what one could get on goes first when it is nearer
      if (!flying && !busy && Math.abs(me.v) < 6) for (const p of places.values()) if (open(p) && Math.abs(p.x - me.x) < 40 && Math.abs(p.z - me.z) < 40) { const q = me.mode === 'car' && drivesIn(p) ? away(p) * ENTER / DRIVE_IN : away(p) * (step()?.at === p.id ? 0.6 : 1); if (q < d) { d = q; near = p; } }
      const cab = calls?.riding ? t('cabRide',{name:calls.riding.fare.mark.name}) : calls?.canBoard ? t('cabBoard') : '';
      const bus = !flying && !busy && (cab || transit?.label(t));
      const text = bus || (near ? (me.mode === 'foot' ? invites(near) : Math.abs(me.v) >= 1 ? '' : me.mode === 'car' && drivesIn(near) ? t('driveIn', { name: near.name }) : t('getOff', { name: near.name })) : flying || busy ? '' : boards(offer()) || (calls?.pickup ? t('cabPickup',{d:Math.round(distance(me,calls.pickup))}) : ''));
      const [, key, words] = /^(?:([EQ]) · )?(.*)$/.exec(text);
      if (offered !== text) { offered = text; button.replaceChildren(...(key && !fingers() ? [h('kbd', {}, key)] : []), ...(words ? [words] : [])); }
      purse();
    },
    /** Shows the room; the town waits. */
    draw(dt) {
      if (!show) return;
      show.time += dt; show.tick?.(dt); if (!show) return;
      const [p, q, fov] = show.room.shots[show.shot], k = Math.min(1, (show.time - show.begun) / 9);
      from.set(...p).lerp(to.set(...q), 0.09 * k); camera.position.copy(from); camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? Math.min(75, fov * 1.35) : fov; camera.updateProjectionMatrix(); camera.lookAt(to.set(...q));
      for (const [who, a] of Object.entries(show.actors)) a.update(dt, show.says === who, show.letter);
      if (count++ % 12 === 0) purse();
      const size = `${innerWidth},${innerHeight}`; if (size !== sized) { sized = size; finish.resize(innerWidth, innerHeight); }
      renderer.shadowMap.needsUpdate = true; finish.render();
    },
    /** On the map: shops when one looks closely, and where to go. `at(x, z)` gives the place on the sheet; its middle is 0, 0. */
    paint(c, at, full, scale, w, tall) {
      c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
      if (!full && !(drawn++ % 12)) few = shown(0).reverse();   // the small map is drawn every frame
      for (const p of full ? shown(scale).reverse() : few) {
        let [u, v] = at(p.x, p.z); const out = Math.max(Math.abs(u) / (w / 2 - 13), Math.abs(v) / (tall / 2 - 13));
        if (p.icon) { if (full ? Math.abs(u) < w / 2 && Math.abs(v) < tall / 2 : out < 1) stamp(c, p.icon, u, v, full ? 11 : 8); continue; }
        if (!full) { if (out > 1) { if (p.mission && !p.on) continue; u /= out; v /= out; } }
        c.beginPath(); c.arc(u, v, full ? 12 : 9, 0, 7); c.fillStyle = p.work ? '#4fc27a' : p.marked ? '#a03ad0' : p.on ? '#f2b51f' : '#fff'; c.strokeStyle = p.marked ? '#fff' : '#3a2a00'; c.lineWidth = 2; c.fill(); c.stroke();
        c.fillStyle = p.marked ? '#fff' : '#221800'; c.font = `800 ${full ? 17 : 13}px system-ui`; c.fillText(p.work ? '€' : p.marked ? '×' : '!', u, v + 1);
      }
      c.restore();
    },
    /** What lies on the map within a finger's width of x, z. */
    pick(x, z, scale) { let best = null, most = 15 / scale; for (const p of shown(scale)) { const d = Math.hypot(p.x - x, p.z - z); if (d < most) { most = d; best = p; } } return best; },
    layers: Object.keys(LAYERS),
    toggle(layer) { choose('hidden', options.hidden.includes(layer) ? options.hidden.filter((l) => l !== layer) : [...options.hidden, layer]); },
  };
  if (calls) mobile = phone({ calls, play, me, hour, euro, tell, keys });
  button.onclick = () => { if (me.mode === 'car') play.serve(); else if (!play.use()) change(); button.blur(); };
  skip.onclick = () => show?.end?.();
  stage.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) show?.next?.(); });
  // While inside, the keys of the town sleep; V (sound) goes on.
  addEventListener('keydown', (e) => {
    if (!play.inside && !busy) return;
    if (e.code === 'KeyV' || e.metaKey || e.ctrlKey || e.altKey || e.code === 'Tab') return;
    if (e.target.closest?.('#shelf') && ['Enter', 'Space'].includes(e.code)) { e.stopImmediatePropagation(); return; }
    e.stopImmediatePropagation(); e.preventDefault(); if (e.repeat || !show) return;
    if (e.code === 'Escape' || e.code === 'Enter') show.end?.(); else if (e.code === 'Space') show.next?.();
  }, true);
  const named = () => { const p = places.get('home'); if (p) p.name = t('home'); }; named();
  onLanguage(() => { named(); money = ''; offered = null; aim(); purse(); if (show) show.key = null; });
  aim(); purse();
  return play;
}
