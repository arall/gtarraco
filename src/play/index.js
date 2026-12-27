import * as THREE from 'three';
import './play.css';
import { language, onLanguage, t } from '../i18n.js';
import { Living } from './cast.js';
import { CLERK, room } from './rooms.js';
import { h, makeMenu } from './menu.js';
import { choose, options } from './options.js';
import { State } from './state.js';
import { Finisher } from '../finish.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/**
 * Missions. What happens in them is data: public/missions/<name>/mission.json, with characters, items and places by name (docs/missions.md).
 * Here is what the steps and scenes can do. While `inside` is true the town stands still and `draw` shows a room instead of it.
 */
const base = import.meta.env.BASE_URL, get = async (path) => { const r = await fetch(base + path); if (!r.ok) throw new Error(path); return r.json(); };
const ENTER = 4.5, FADE = 0.45, ICONS = { supermarket: '🛒', corner_shop: '🏪', bakery: '🥖', arms: '🎯', pharmacy: '💊', hospital: '🏥', police: '👮', bank: '🏦', cash_machine: '🏧', food: '🍴', bar: '☕' };
/** What can be shown or hidden on the map, with the kinds of places in it; the first ones are seen from further off. */
export const LAYERS = { missions: [], banks: ['bank', 'cash_machine'], care: ['hospital', 'pharmacy'], police: ['police'], shops: ['supermarket', 'corner_shop', 'bakery', 'arms'], food: ['food', 'bar'] };
const FAR_SEEN = ['bank', 'cash_machine', 'hospital', 'police', 'supermarket'], BANKS = LAYERS.banks, SUMS = [10, 20, 50, 100], BILL = 60, MORNING = 8 * 60;
const euro = (v) => new Intl.NumberFormat({ ca: 'ca-ES', es: 'es-ES', en: 'en-IE' }[language()], { style: 'currency', currency: 'EUR' }).format(v);
const el = (html) => { const d = document.createElement('div'); d.innerHTML = html; const e = d.firstElementChild; document.body.append(e); return e; };
const OFF = { inside: false, paused: false, use: () => false, sprint: (want) => want, hurt() {}, menu() {}, update() {}, draw() {}, paint() {}, pick: () => null, mark() {}, follow() {}, layers: [] };

export async function setupPlay(game) {
  try { return await begin(game); } catch (e) { console.error('no missions', e); return OFF; }
}

/** From main.js: `clock` { minute }, `settle(x, z, yaw)` puts the player there on foot, `reach()` metres to what one could get on, `street()`, `map()`; `zone` when only a part is built. */
async function begin({ renderer, scene, city, ground, blocks, me, keys, clock, settle, reach, street, map, zone }) {
  const [listed, own, items, names] = await Promise.all([get('city/places.json'), get('city/places_own.json'), get('items.json'), get('missions/index.json')]);
  const places = new Map([...listed, ...own].filter((p) => !p.gone).map((p) => [p.id, p])), missions = await Promise.all(names.map(async (id) => ({ id, ...await get(`missions/${id}/mission.json`) })));
  const cast = {}, state = new State(), say = (texts) => texts[language()] ?? texts.ca;
  const wallet = el('<div id="wallet" class="pill"><time></time><b></b><span></span><div class="gauge" id="health"><i></i></div><div class="gauge" id="stamina"><i></i></div></div>'), goal = el('<div id="goal" class="pill"></div>'), button = el('<button id="use" class="pill"></button>'), told = el('<div id="told" class="pill"></div>');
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
  let target = null;
  function aim() {
    const s = step();
    if (s?.do === 'buy' && s.items.some((i) => state.bag[i])) { onward(); return; }
    if (s?.do === 'bring' && s.wrong?.back && ![s.item, ...s.wrong.items].some((i) => state.bag[i])) { onward(-s.wrong.back); return; }   // eaten on the way
    target = where(s);
    goal.replaceChildren(); if (s) goal.append(h('strong', {}, say(mission().title)), say(s.goal), h('small')); if (state.mark) goal.append(h('em', {}, `📍 ${state.mark.name}`), h('small', { className: 'mark' }));
    if (target) { const [x, z] = door(target); beam.position.set(x, ground.top(x, z), z); beam.updateMatrixWorld(true); }
    beam.visible = !!target;
  }
  /** The nearest place where a step can be done. */
  function where(s) {
    let best = null;
    if (s) for (const p of s.at ? [places.get(s.at)] : places.values()) if (p && fits(s, p)) { const d = Math.hypot(p.x - me.x, p.z - me.z); if (!best || d < best.d) best = { p, d }; }
    return best?.p ?? null;
  }
  function onward(by = 1) {
    const m = mission(), n = (state.step[m.id] || 0) + by; state.step[m.id] = n;
    if (n >= m.steps.length) { if (!state.done.includes(m.id)) state.done.push(m.id); state.active = null; tell(`${t('missionDone')}\n${say(m.title)}`, 6); }
    state.save(); aim();
  }
  function give(g = {}) {
    if (g.cash) state.cash = Math.round((state.cash + g.cash) * 100) / 100;
    if (g.eat) state.feel(items[g.eat].effects);
    const lines = [g.cash && `+ ${euro(g.cash)}`, g.eat && `${say(items[g.eat].name)} · ${t('restored')}`].filter(Boolean); if (lines.length) tell(lines.join('\n'));
  }

  // ---------------------------------------------------------------- screen
  let telling = 0;
  function tell(text, s = 4) { told.textContent = text; clearTimeout(telling); telling = setTimeout(() => { told.textContent = ''; }, s * 1000); }
  function purse() {
    const [time, cash, bank, health, stamina] = wallet.children, m = Math.floor(clock.minute); cash.textContent = euro(state.cash); bank.textContent = `${t('bank')} ${euro(state.bank)}`;
    time.textContent = `${t('day')} ${state.day} · ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    for (const [e, v] of [[health, state.health], [stamina, state.stamina]]) { e.firstChild.style.transform = `scaleX(${v})`; e.classList.toggle('short', v < 0.25); }
  }
  /** How far it still is to the mission and to the place marked on the map. */
  function distances() {
    const far = (x, z) => { const d = Math.hypot(x - me.x, z - me.z); return d < 1000 ? `${Math.round(d / 5) * 5} m` : `${(d / 1000).toFixed(1)} km`; }, [a, b] = [goal.querySelector('small:not(.mark)'), goal.querySelector('.mark')];
    if (a) a.textContent = target ? far(...door(target)) : ''; if (b && state.mark) b.textContent = far(state.mark.x, state.mark.z);
    if (state.mark && Math.hypot(state.mark.x - me.x, state.mark.z - me.z) < 12) { tell(`${t('arrived')}\n${state.mark.name}`); mark(null); }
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
  async function enter(name, who) {
    busy = true; keys.clear(); me.v = 0; button.textContent = '';
    try {
      const actors = await Promise.all(who.map(async (w) => [w, await actor(w)])); await dim(1);
      const r = room(name); if (!sheen) { const p = new THREE.PMREMGenerator(renderer); sheen = p.fromScene(new RoomEnvironment(), 0.04).texture; p.dispose(); } r.scene.environment = sheen; r.scene.environmentIntensity = r.light ?? 0.25; finish ??= new Finisher(renderer, r.scene, camera); finish.scene = r.scene; for (const [k, o] of Object.entries(r.things)) o.visible = r.start[k];
      for (const o of [...r.scene.children]) if (o.userData.actor) o.removeFromParent();
      for (const [w, a] of actors) { const [x, z, yaw] = r.spots[w]; a.group.position.set(x, 0, z); a.group.rotation.y = yaw; a.group.userData.actor = true; r.scene.add(a.group); }
      show = { room: r, actors: Object.fromEntries(actors), shot: 'wide', time: 0, begun: 0, says: null }; play.inside = true; stage.classList.add('on'); document.body.classList.add('indoors'); wallet.style.zIndex = 7;
    } catch (e) { await dim(0); throw e; } finally { busy = false; }
  }
  async function leave() { busy = true; await dim(1); shelf.replaceChildren(); words.textContent = ''; stage.classList.remove('on'); document.body.classList.remove('indoors'); wallet.style.zIndex = ''; show = null; play.inside = false; keys.clear(); busy = false; aim(); await dim(0); }

  /** A scene of a mission. Its clock is that of the voices; without them (no file, sound refused) lines last as long as they take to read. */
  async function cinema(m, name) {
    const s = m.scenes[name], sheet = await get(`missions/${m.id}/${name}.ai.json`).catch(() => null), timed = new Map(sheet?.lines.map((l) => [l.id, l])); let at = 0.4;
    const lines = s.lines.map((l) => { const q = timed.get(l.id), a = q?.at ?? at + (l.fade ? 1.6 : 0.45), e = q?.end ?? a + Math.max(1.6, l.text.ca.length * 0.075); at = e; return { ...l, at: a, end: e, mouth: q?.mouth }; });
    await enter(s.room, [...new Set(['player', ...s.lines.map((l) => l.who)])]);
    const voice = sheet && new Audio(`${base}missions/${m.id}/${sheet.file}`), heard = () => { try { return Number(localStorage.getItem('gtarraco.volume') ?? 50) / 100; } catch { return 0.5; } };
    skip.textContent = t('skip');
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
        show.says = says ? l.who : null; show.letter = says && l.mouth ? l.mouth.findLast(([m]) => m <= clock + 0.04)?.[1] ?? '' : null; const text = l && clock <= l.end + 0.35 ? say(l.text) : '';
        const key = text && l.who + text; if (show.key !== key) { show.key = key; words.replaceChildren(); if (text) { const e = document.createElement('em'), n = cast[l.who].sheet.name; e.textContent = `${typeof n === 'string' ? n : say(n)}: `; words.append(e, text); } }
        if (clock > lines.at(-1).end + 0.6) done();
      };
      voice?.addEventListener('error', () => { silent = true; }); voice?.play().catch(() => { silent = true; });
    });
    voice?.pause(); if (show) show.tick = null;
    curtain.style.opacity = 0;
  }

  async function shop(p, s) {
    await enter('supermarket', ['clerk']); dim(0); words.textContent = p.name; skip.textContent = t('leaveShop');
    const wanted = s?.do === 'buy' ? s.items : [], bought = await new Promise((done) => {
      show.end = () => done(null);
      for (const i of sold(p)) {
        const b = document.createElement('button'), small = document.createElement('small'); small.textContent = euro(items[i].price); b.append(say(items[i].name), small); b.dataset.item = i;
        b.onclick = () => { const how = state.pay(items[i].price); if (!how) { tell(t('noMoney')); return; } state.take(i); tell(`${say(items[i].name)} · ${t(how === 'cash' ? 'paidCash' : 'paidCard')}`); state.save(); purse(); if (wanted.includes(i)) done(i); };
        shelf.append(b);
      }
      shelf.children[1].focus({ preventScroll: true });
    });
    state.save(); if (bought) await wait(0.5);
    await leave();
  }

  const sold = (p) => Object.keys(items).filter((i) => items[i].at?.includes(p.kind));
  const row = (name, more, ...buttons) => h('div', { className: 'row' }, h('div', {}, h('strong', {}, name), h('small', {}, more)), ...buttons);

  /** A counter without a room of its own yet: a window with what is sold. */
  function sells(p) {
    menu.counter(p.name, (page, again) => {
      page.append(h('p', {}, t('balance', { bank: euro(state.bank), cash: euro(state.cash) })));
      for (const i of sold(p)) {
        const b = h('button', { onclick: () => { if (!state.pay(items[i].price)) return; if (items[i].here) state.feel(items[i].effects); else state.take(i); again(); } }, t(items[i].here ? 'eat' : 'buy')); b.dataset.item = i;
        b.disabled = Math.max(state.cash, state.bank) < items[i].price; page.append(row(say(items[i].name), `${euro(items[i].price)}${state.bag[i] ? ` · × ${state.bag[i]}` : ''}`, b));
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

  /** No health left: one wakes up at the nearest hospital the next morning, with its bill. */
  async function faint() {
    busy = true; keys.clear(); button.textContent = ''; tell(t('fainted'), 3); await dim(1, 1.2);
    const [p] = [...places.values()].filter((q) => q.kind === 'hospital').sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z)), bill = Math.min(BILL, state.bank + state.cash), card = Math.min(bill, state.bank);
    state.bank = Math.round((state.bank - card) * 100) / 100; state.cash = Math.round((state.cash - bill + card) * 100) / 100; state.health = state.stamina = 1; state.day++; last = clock.minute = MORNING;
    if (p) { const [x, z] = door(p); settle(x, z, Math.atan2(p.x - x, p.z - z)); }
    keys.clear(); record(); aim(); purse(); await wait(0.6); tell(`${p?.name ?? ''}\n${t('bill', { sum: euro(bill) })}`, 6); busy = false; await dim(0, 1);
  }

  // ---------------------------------------------------------------- the clock, what is kept, the menu
  let last = clock.minute, since = 0;
  if (state.minute !== null) last = clock.minute = state.minute;
  /** Writes the game down. A place under the ground or in the air is not kept, nor one of a town built in part. */
  function record(flying) { state.minute = Math.round(clock.minute * 10) / 10; if (!flying && !me.low && !zone) state.at = { x: Math.round(me.x * 10) / 10, z: Math.round(me.z * 10) / 10, yaw: Math.round(me.yaw * 100) / 100 }; return state.save(); }
  const menu = makeMenu({
    state, items, say, euro, follow, map, get volume() { return play.volume; },
    missions: () => missions.map((m) => { const s = step(m), over = state.done.includes(m.id) && !s; return { id: m.id, title: say(m.title), done: state.done.includes(m.id), followed: mission() === m, goal: over ? '' : say(s.goal), step: state.step[m.id] || 0, steps: m.steps.length, locked: opened(m) ? '' : m.after.filter((id) => !state.done.includes(id)).map((id) => say(missions.find((q) => q.id === id).title)).join(', ') }; }),
    needed: (i) => { const s = step(); return s?.item === i; },
    eat(i) { if (!state.bag[i]) return; state.take(i, -1); state.feel(items[i].effects); },
    keep(n) { record(play.flying); tell(t(state.keep(n, street()) ? 'savedGame' : 'notSaved')); },
    load(kept) { state.set(kept); last = clock.minute = state.minute ?? MORNING; if (state.at) settle(state.at.x, state.at.z, state.at.yaw); else settle(); state.save(); },
    drawn: () => purse(), opened() { keys.clear(); me.v = me.mode === 'foot' ? 0 : me.v; }, closed() { keys.clear(); record(play.flying); aim(); purse(); },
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
    if (p.kind === 'supermarket') await shop(p, s); else if (BANKS.includes(p.kind)) machine(p); else if (p.kind === 'hospital') emergency(p); else sells(p);
  }
  const serves = (p) => BANKS.includes(p.kind) || p.kind === 'hospital' || sold(p).length > 0, open = (p) => step()?.at === p.id || serves(p);
  const invites = (p) => t(step()?.at === p.id ? 'goIn' : BANKS.includes(p.kind) ? 'useBank' : p.kind === 'hospital' ? 'useHospital' : 'goIn', { name: p.name });

  // ---------------------------------------------------------------- the map
  /** What the map shows now: missions first, for they are picked first. */
  function shown(scale) {
    const list = [], shows = (l) => !options.hidden.includes(l), now = mission();
    if (state.mark) list.push({ ...state.mark, marked: true });
    if (shows('missions')) for (const m of missions) { const s = step(m), p = s && opened(m) && where(s); if (p) { const [x, z] = door(p); list.push({ x, z, name: `${say(m.title)} · ${p.name}`, mission: m.id, on: m === now }); } }
    for (const [l, kinds] of Object.entries(LAYERS)) if (shows(l)) for (const p of places.values()) if (kinds.includes(p.kind) && (scale > 1.6 || FAR_SEEN.includes(p.kind))) list.push({ x: p.x, z: p.z, name: p.name, icon: ICONS[p.kind] });
    return list;
  }

  const play = {
    inside: false, flying: false, began: false, volume: null, state, places, mark, follow,
    get paused() { return menu.on; },
    /** Opens a page of the menu. */
    menu(tab) { if (!busy && !play.inside) menu.open(tab); },
    /** `harm`: share of one's health that a blow costs. */
    hurt(harm) {
      if (busy || play.inside || play.flying || harm <= 0) return; const cost = state.hurt(harm); if (cost < 0.01) return;
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) pain.animate([{ opacity: Math.min(0.8, 0.25 + cost) }, { opacity: 0 }], 600);
      if (state.health <= 0) faint().catch((e) => { console.error('hospital', e); busy = false; curtain.style.opacity = 0; });
    },
    /** The key to go in was pressed; true when it was for us. */
    use() { if (busy) return true; if (!near || me.mode !== 'foot') return false; visit(near).catch((e) => { console.error('mission', e); if (play.inside) leave(); }); return true; },
    sprint: (want, dt) => state.sprint(want, dt),
    update(dt, flying) {
      play.flying = flying; play.began = true; state.heal(dt); since += dt; if (since > 10 && !busy) { since = 0; record(flying); }
      if (target) { const d = away(target); for (const m of beam.children) m.material.uniforms.o.value = m.userData.o * Math.min(1, Math.max(0, (d - 1.5) / 3)); }
      beam.scale.y = 1 + 0.06 * Math.sin(performance.now() / 400); beam.updateMatrixWorld(true);
      if (count++ % 12) return;
      if (count % 180 === 1) aim();
      if (clock.minute < last - 60) state.day++; last = clock.minute; distances();
      near = null; let d = me.mode === 'foot' ? Math.min(ENTER, reach()) : ENTER;   // what one could get on goes first when it is nearer
      if (!flying && !busy && Math.abs(me.v) < 6) for (const p of places.values()) if (open(p) && Math.abs(p.x - me.x) < 40 && Math.abs(p.z - me.z) < 40) { const q = away(p) * (step()?.at === p.id ? 0.6 : 1); if (q < d) { d = q; near = p; } }
      const text = near ? (me.mode === 'foot' ? invites(near) : Math.abs(me.v) < 1 ? t('getOff', { name: near.name }) : '') : ''; if (button.textContent !== text) button.textContent = text;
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
      for (const p of shown(full ? scale : 0).reverse()) {
        let [u, v] = at(p.x, p.z); const r = Math.hypot(u, v), most = w / 2 - 13;
        if (p.icon) { if (full ? Math.abs(u) < w / 2 && Math.abs(v) < tall / 2 : r < most) { c.font = `${full ? 16 : 12}px system-ui`; c.fillStyle = '#000'; c.fillText(p.icon, u, v); } continue; }
        if (!full) { if (r > most) { if (p.mission && !p.on) continue; u *= most / r; v *= most / r; } }
        c.beginPath(); c.arc(u, v, full ? 12 : 9, 0, 7); c.fillStyle = p.marked ? '#a03ad0' : p.on ? '#f2b51f' : '#fff'; c.strokeStyle = p.marked ? '#fff' : '#3a2a00'; c.lineWidth = 2; c.fill(); c.stroke();
        c.fillStyle = p.marked ? '#fff' : '#221800'; c.font = `800 ${full ? 17 : 13}px system-ui`; c.fillText(p.marked ? '×' : '!', u, v + 1);
      }
      c.restore();
    },
    /** What lies on the map within a finger's width of x, z. */
    pick(x, z, scale) { let best = null, most = 15 / scale; for (const p of shown(scale)) { const d = Math.hypot(p.x - x, p.z - z); if (d < most) { most = d; best = p; } } return best; },
    layers: Object.keys(LAYERS),
    toggle(layer) { choose('hidden', options.hidden.includes(layer) ? options.hidden.filter((l) => l !== layer) : [...options.hidden, layer]); },
  };
  button.onclick = () => { play.use(); button.blur(); };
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
  onLanguage(() => { aim(); purse(); if (show) show.key = null; });
  aim(); purse();
  return play;
}
