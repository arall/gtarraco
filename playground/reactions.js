import * as THREE from 'three';
import { Blocks } from '../src/engine/blocks.js';
import { tightReady } from '../src/engine/tighten.js';
import { Dispatch } from '../src/play/dispatch.js';
import { Extras } from '../src/play/extras.js';
import { agent } from '../src/play/forces.js';
import { dress, initial, makePlayer } from '../src/play/wardrobe.js';
import { card } from '../src/street/card.js';
import { Cars } from '../src/street/cars.js';
import { Crowd } from '../src/street/crowd.js';
import { loadFolk, throng } from '../src/street/folk.js';
import { Traffic } from '../src/street/traffic.js';
import { loadPeople } from '../src/street/walker.js';
import { hearing } from './voices.js';
import { $, Stage, cast, get } from './stage.js';

// reactions.html: what people do and say, one thing at a time, by the modules of the game (src/play/cries.js, dispatch.js). ?do=&mood= begins with one.
const TICK = 1 / 60, MOODS = { timid: 0.1, normal: 0.5, hot: 0.9 }, KERB = 3.2, ask = new URLSearchParams(location.search), high = (x) => (x > KERB || x < -KERB - 3.4 ? 0.12 : 0);
const ground = { at: high, top: high, inside: () => true }, blocks = new Blocks(), actors = new THREE.Group(), stage = new Stage(actors, [-3.6, 2.4, 6.2], [2.2, 1, 0]);
const [catalogue, fleet, colours, service, wardrobe] = await Promise.all([...['catalogue', 'fleet', 'colours', 'service'].map((n) => get(`cars/${n}.json`)), loadPeople(false), loadFolk(stage.renderer)]); await tightReady;
const cars = new Cars(ground, blocks, { catalogue, fleet, colours, service, parking: [] }), lane = (a, b, p) => ({ a, b, p, next: [], v: 30, k: 'residential', i: 0, n: 1 });
const traffic = new Traffic(ground, cars, { lanes: [lane(0, 1, [[0, 90], [0, -90]]), lane(1, 0, [[-3.4, -90], [-3.4, 90]])] });
const nodes = [[4.6, -80], [4.6, 0], [4.6, 80], [-8.2, -80], [-8.2, 0], [-8.2, 80]], crowd = new Crowd(ground, blocks, wardrobe, { nodes, edges: [[0, 1, 1, 1], [1, 2, 1, 1], [3, 4, 1, 1], [4, 5, 1, 1]] }); for (const e of crowd.edges) e.zones = []; crowd.traffic = traffic; crowd.come = () => false;
const police = { stars: 0, seen: false, eyed: false, agents: [], units: [], air: { on: false }, block: null }, extras = new Extras(crowd), walker = makePlayer(), me = { mode: 'foot', x: 0, y: 0, z: 0, yaw: 0, v: 0, low: false };
const { sound, cries, radio, listen } = hearing({ crowd, traffic, agents: () => police.agents }), patrol = new Dispatch({ police, me, street: () => '', car: () => null, shape: () => '', colour: () => '', speaker: () => sound.radio, drawn: radio }); dress(walker, initial); patrol.load(); cries.load();
actors.add(cars.group, cars.loose, traffic.group, crowd.group, walker.group, throng()); cast(actors);
const slab = (x, w, h, ink) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, 180).translate(x, h - 0.1, 0), new THREE.MeshStandardMaterial({ color: ink, roughness: 0.95 })); m.receiveShadow = true; stage.scene.add(m); };
slab(-1.7, 9.9, 0, 0x6d7074); slab(KERB + 3, 6, 0.12, 0xa8a49a); slab(-KERB - 6.4, 6, 0.12, 0xa8a49a);

let time = 0, plan = [], next = 1000, parked = null, known = false; const spare = []; const dice = traffic.dice;
cries.knows = () => known;
/** Later in this scene: after so many seconds. */
const at = (t, f) => plan.push({ t, f });
const somebody = (x, z, yaw = 0) => {
  let who = card(wardrobe, next++); while (who.temper !== $('#mood').value || who.age < 18) who = card(wardrobe, next++);
  const old = spare.pop(), o = crowd.body(old ?? null, who), e = crowd.edges[z < 0 ? 0 : 1]; if (old) crowd.all.push(o); return Object.assign(o, { e, from: e.b, to: e.a, side: 0, x, z, y: high(x), yaw, v: 0, rest: 99, stroll: 99, pace: 1.2 });
};
const driver = (z, v = 0) => { const c = Object.assign({ chase: null, rush: 0, fear: 0, from: null, gives: null, lane: traffic.lanes[0], turn: null, before: null, s: 90 - z, next: null, v, eager: 1, rolled: 0, steer: 0, stuck: 0, waits: 0, yields: new Set(), holds: new Set(), by: null, dare: 0, past: new Set(), more: [], way: 0, path: null, front: null, calm: 99, free: null, dodges: 0, warned: 0, flashes: 0, behind: 0, alarm: 0, noside: 0, presses: 0, irked: 0, considered: true }, cars.some(dice), { temper: MOODS[$('#mood').value] }); traffic.pose(c, 1); traffic.all.push(c); return c; };
const put = (x, z, yaw = 0) => Object.assign(me, { x, z, y: high(x), yaw, v: 0 });
/** The player walks against somebody: a push at so many m/s. */
const push = (o, v) => { const s = Math.sin(o.yaw), k = Math.cos(o.yaw); put(o.x + 0.45 * k, o.z - 0.45 * s, o.yaw + Math.PI / 2); me.v = v; at(time + 0.12, () => { me.v = 0; put(o.x + 1.5 * k, o.z - 1.5 * s, o.yaw + Math.PI / 2); }); };

const DO = {
  bump() { const o = somebody(4.4, 0.6); push(o, 1.5); }, bump_hard() { const o = somebody(4.4, 0.6); push(o, 3.6); },
  bump_again() { const o = somebody(4.4, 0.6); for (const t of [0, 3.2, 6.4]) at(t, () => push(o, 2)); },
  known() { known = true; put(4.4, -4, Math.PI); somebody(4.6, 3.5); },
  chat() { const o = somebody(4.2, 0), p = somebody(5.1, 0.2, Math.PI), d = crowd.dice; put(3.6, 2.6); at(0.4, () => { crowd.dice = () => 0.05; crowd.greet(o, p); crowd.dice = d; o.chat = p.chat = 24; }); },
  wait() { put(0, -3); driver(9, 6); }, wait_car() { put(4.4, -3, Math.PI / 2); parked = [{ x: 0, z: -4, yaw: 0 }, { x: -3.2, z: -4, yaw: 0 }]; driver(10, 6); },
  dented() { put(0, 8); cries.dented(driver(0), 3); }, dented_hard() { put(0, 8); cries.dented(driver(0), 9); },
  okay() { const o = somebody(4.6, 0), d = crowd.dice; for (const [x, z] of [[4.2, 6], [5.2, 8]]) somebody(x, z); put(3.6, 5); at(0.5, () => { crowd.dice = () => 0.3; crowd.struck(o, { x: o.x, z: o.z + 1, y: o.y, yaw: 0, v: 6, long: 2, wide: 0.9, strikes: true }); crowd.dice = d; o.fallen = 11; }); },
  police() { put(7.4, 3); Object.assign(police, { stars: 2, seen: true, eyed: true }); for (const [x, z] of [[3.9, -6], [5, -8], [-2, -5]]) { const a = extras.get(agent('mossos', () => 0.2)); if (a) police.agents.push(Object.assign(a, { force: 'mossos', x, z, y: high(x), yaw: 0, v: 0 })); } at(1, () => { police.seen = false; patrol.unseen = 2; }); at(34, () => { police.seen = true; }); },
  shop() { const p = { id: `botiga${next++}` }; ['hi', 'thanks', 'short', 'bye'].forEach((l, i) => at(0.2 + i * 3, () => cries.counter(l, p))); },
  taxi() { const say = (k, t) => at(t, () => cries.service('taxi', k)); sound.ring(true); ['sent', 'here', 'go', 'paid'].forEach((k, i) => say(k, 1.7 + i * 5)); },
  police_call() { sound.ring(true); at(1.7, () => cries.service('police', 'sent')); }, ambulance() { sound.ring(true); at(1.7, () => cries.service('ambulance', 'sent')); },
};
/** Where the camera stands and looks, for scenes that need more room: [eye, aim]. */
const VIEWS = { wait: [[-7, 3.2, 3], [-1, 0.8, 1]], wait_car: [[-9, 4.2, 6], [-1.5, 0.6, 1]], police: [[0, 3.4, 11], [3, 0.8, -2]], dented: [[-6, 2.6, 5], [-0.8, 0.8, 1]], dented_hard: [[-6, 2.6, 5], [-0.8, 0.8, 1]] }, VIEW = [[-1.4, 2.2, 6.2], [3.2, 0.9, 1]];
let now = 'bump';
function begin(what = now) {
  if (now !== what || !told) { const [eye, aim] = VIEWS[what] ?? VIEW; stage.camera.position.set(...eye); stage.orbit.target.set(...aim); stage.orbit.update(); }
  now = what; time = 0; plan = []; parked = null; known = false; $('#log').replaceChildren(); sound.ring(null);
  for (const o of crowd.all) { crowd.leave(o); o.walker.group.visible = false; spare.push(o); } crowd.all.length = 0;
  for (const a of police.agents) extras.free(a); Object.assign(police, { stars: 0, seen: false, eyed: false, agents: [] }); patrol.reset(); patrol.shout = 0; for (const c of traffic.all) if (c.lane) traffic.gone(c);
  Object.assign(cries, { pending: [], later: [], due: [], when: {}, quietUntil: 0, drivers: new WeakMap() }); put(3.9, 3); DO[what](); for (const b of document.querySelectorAll('[data-do]')) b.classList.toggle('on', b.dataset.do === what);
}
function step(dt) {
  if (!dt) return; time += dt; for (const p of plan.filter((q) => q.t <= time)) { plan.splice(plan.indexOf(p), 1); p.f(); }
  const player = { ...me, long: 0.25, wide: 0.3 }, still = (parked ?? []).map((p) => ({ ...p, v: 0, long: 2.1, wide: 0.9 }));
  walker.group.position.set(me.x, me.y, me.z); walker.group.rotation.set(0, me.yaw, 0, 'YXZ'); walker.level = 0; walker.move(me.v, dt);
  for (const a of police.agents) { const s = police.seen ? 0 : Math.sin(time * 0.7 + a.x); a.v = police.seen ? 0 : 1.3; a.yaw = s * 2.4; a.x -= Math.sin(a.yaw) * a.v * dt; a.z -= Math.cos(a.yaw) * a.v * dt; a.y = high(a.x); a.walker.group.position.set(a.x, a.y, a.z); a.walker.group.rotation.set(0, a.yaw, 0, 'YXZ'); a.walker.detail(false, true, 5); a.walker.move(a.v, dt); }
  cries.update(dt, player); patrol.time += dt; if (patrol.data) { patrol.captions(); if (police.stars) { patrol.unseen = police.seen ? 0 : patrol.unseen + dt; patrol.shouts(dt); } }
  crowd.at = { x: me.x, z: me.z }; crowd.want = crowd.all.length; crowd.update(dt, player, stage.camera);
  traffic.time += dt; for (const c of traffic.all) if (c.lane) traffic.drive(c, dt, [player, ...still], []); traffic.draw(); cars.update(0, 0);
}
/** A car of the player as a plain body: only where it stands matters here. */
const block = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.3, 4.2).translate(0, 0.7, 0), new THREE.MeshStandardMaterial({ color: 0x27466f, roughness: 0.4 })); block.castShadow = true; const stand = [block, block.clone()]; for (const b of stand) actors.add(cast(b));

const SAYS = { walker: 'Peatón', driver: 'Conductor', clerk: 'Dependiente', cabbie: 'Taxista', taxi_desk: 'Radio Taxi', police_desk: '092', ambulance_desk: '112', foot: 'Agente' }; let told = 0;
function log(who, text, heard) { const e = document.createElement('li'), t = document.createElement('b'); t.textContent = `${time.toFixed(1)} s `; e.append(t, `${SAYS[who] ?? who}: ${text}`); if (!heard) { const i = document.createElement('i'); i.textContent = ' (sin voz)'; e.append(i); } $('#log').prepend(e); told++; }
const cry = cries.cry; cries.cry = function (kind, line, who, ...rest) { const q = cry.call(this, kind, line, who, ...rest); if (q) log(who, q.es, !!q.file); return q; };
const speak = patrol.speak; patrol.speak = function (id, m) { const heard = speak.call(this, id, m); if (m) log(m.who, m.texts.es, !!m.parts); return heard; };

for (const b of document.querySelectorAll('[data-do]')) b.onclick = () => begin(b.dataset.do); $('#mood').onchange = () => begin(); if (ask.get('mood')) $('#mood').value = ask.get('mood');
addEventListener('keydown', (e) => { if (e.code === 'KeyL' && !e.repeat) $('#slow').checked = !$('#slow').checked; });
await Promise.all([cries.loading, patrol.loading]); $('#wait').remove(); begin(DO[ask.get('do')] ? ask.get('do') : 'bump');
stage.run((dt) => { stand.forEach((b, i) => { b.visible = !!parked; if (parked) b.position.set(parked[i].x, 0, parked[i].z); }); step(dt); listen(me, stage.camera); $('#note').textContent = `${time.toFixed(1)} s`; }, () => ($('#slow').checked ? 0.2 : 1));
window.playground = { begin, step, cries, patrol, police, crowd, traffic, me, DO, TICK, get told() { return told; } };
