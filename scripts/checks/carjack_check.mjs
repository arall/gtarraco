// Taking a car from its driver, without a browser: phases, breaking off, the lane, who is told, voices. node scripts/checks/carjack_check.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { Blocks } from '../../src/engine/blocks.js';
import { Carjack, mood } from '../../src/play/carjack.js';
import { Cries } from '../../src/play/cries.js';
import { Human } from '../../src/street/human.js';
import { scene } from '../../playground/passing.js';

const read = (n) => JSON.parse(readFileSync(`public/${n}.json`)); globalThis.fetch = async (path) => ({ json: () => JSON.parse(readFileSync(`public${path}`)) });
const { skeletons } = (() => { const b = readFileSync('public/people/folk/pieces.bin'), n = b.readUInt32LE(0); return JSON.parse(b.subarray(8, 8 + n)); })(), DT = 1 / 60;
const body = (look) => { const { bones, joints } = skeletons[look.sex]; return Object.assign(new Human({ meshes: [], bones: bones.map(([name, parent, at]) => ({ name, parent, at: new THREE.Vector3(...at) })), inverse: joints.map((j) => new THREE.Matrix4().makeTranslation(-j[0], -j[1], -j[2])) }, look), { detail() {} }); };

async function stage(temper, { x = 11, z = -2.4, v = 0 } = {}) {
  const { traffic } = scene('open'), c = traffic.all[0], k = { L: 4.1, W: 1.78, H: 1.45, sill: 0.25, doors: [0.285, 0.56, 0.765], axles: [0.8, 3.3], top: () => 1.4, belt: () => 0.9 }, blocks = new Blocks(), ground = { at: () => 0, top: () => 0 };
  traffic.all.length = 1; traffic.kinds.test = { k }; Object.assign(c, { v, temper, name: 'test', code: {}, colour: {} }); c.lane.v = v; if (!v) c.eager = 0;
  const cars = { kinds: { test: k }, civil: new Set(['test']), all: [], raise(o) { const g = new THREE.Group(); g.position.set(o.x, o.y ?? 0, o.z); g.rotation.y = o.yaw; g.updateMatrixWorld(true); return Object.assign(o, { group: g, kind: k, wheels: [] }); }, pose(o) { o.group.position.set(o.x, o.y ?? 0, o.z); o.group.rotation.y = o.yaw; o.group.updateMatrixWorld(true); this.posed = [o.x, o.z]; }, fold(o) { this.folded = o; }, stop() {} };
  const look = { sex: 'woman', age: 40, rhythm: 0.4 }, crowd = { all: [], apart: new Set(), edges: [], near: [{ a: 0, b: 1, l: 80 }], nodes: [[-20, 6], [60, 6]], ground, meet: (a, b, d) => ({ id: Math.floor(d * 1e6), sex: d < 0.5 ? 'woman' : 'man', temper: ['timid', 'normal', 'hot'][Math.floor(d * 30) % 3], voice: null, look: { ...look, sex: d < 0.5 ? 'woman' : 'man' } }), fresh: () => ({ fallen: 0, phones: false, dread: null }), scare() { this.scared = true; return 0; }, struck() {} };
  const got = { freed: 0, told: [], boarded: null, robbed: 0 }, extras = { get: (l, card) => ({ walker: body(l), card, fallen: 0 }), free() { got.freed++; } }, me = { mode: 'foot', x, y: 0, z, yaw: 0, v: 0, low: false };
  const cries = new Cries({ crowd, speaker: () => ({ load() {}, say({ begun }) { begun(1); return true; } }) }); cries.load(); await cries.loading;
  const door = { hinge: new THREE.Group(), swing(v) { this.open = v; }, end() { this.gone = true; } }, walker = body({ sex: 'man', rhythm: 0.5 }), camera = { position: new THREE.Vector3() };
  const jack = new Carjack({ me, traffic, cars, crowd, extras, blocks, ground, cries, walker, door: () => door, board(o) { got.boarded = o; me.mode = 'car'; }, report: (o) => got.told.push(o), fails: () => { got.lost = true; }, robbed: () => got.robbed++ });
  const step = (goes = false) => { traffic.time += DT; const player = { x: me.x, z: me.z, y: 0, yaw: me.yaw, v: 0, long: 0.25, wide: 0.3 }; if (jack.on) { jack.walk(DT, goes); walker.group.position.set(me.x, me.y, me.z); walker.move(me.v, DT); jack.pose(DT); } cries.update(DT, player); jack.update(DT, player, camera); if (c.lane) traffic.drive(c, DT, [], []);
    for (const w of [walker, jack.act?.o?.walker]) if (w) for (const b of Object.values(w.bones)) assert(Number.isFinite(b.quaternion.x + b.quaternion.w + b.position.y), 'a bone without a place'); };
  return { jack, traffic, c, cars, me, got, crowd, step, door, cries, until(f, most = 12) { let t = 0; while (!f() && t < most) { step(); t += DT; } assert(f(), `not reached after ${most} s: ${f}`); return t; } };
}

for (const [name, temper] of [['timid', 0.1], ['normal', 0.5], ['hot', 0.9]]) {
  const s = await stage(temper); assert.equal(mood(temper), name); assert.equal(s.jack.near(), s.c); assert(s.jack.begin(s.c)); s.jack.act.runs = false;
  assert(!s.jack.begin(s.c), 'only one at a time'); s.until(() => s.jack.act?.phase === 'open'); assert.equal(s.c.robbed, s.jack.act); const held = s.c.s; s.until(() => s.jack.act?.phase === 'pull'); assert.equal(s.c.s, held); assert(s.crowd.scared); assert(s.c.lane && !s.got.told.length);
  s.until(() => s.jack.act?.phase === 'enter'); assert(!s.c.lane && !s.c.robbed && !s.c.holds.size, 'the lane is free'); assert.equal(s.cars.all.length, 1); assert(s.cars.all[0].taken); assert(!s.got.told.length, 'nobody knows yet');
  const { o } = s.jack.act, t = s.until(() => s.got.boarded); assert(t < 2); assert(s.door.gone); assert.deepEqual(s.got.told, [o]); assert.equal(s.got.robbed, 1);
  s.until(() => s.crowd.all.includes(o)); assert(o.robbed && o.e && !s.jack.people.length); assert.equal(o.fallen > 0, name === 'normal'); assert.equal(!!o.dread, name === 'timid');
  const said = s.cries.said.map((q) => q.line); assert(said.includes('order') && said.includes(name === 'timid' ? 'plead' : 'pulled')); if (name === 'hot') assert(said.includes('robbed')); const own = s.cries.said.filter((q) => ['pulled', 'plead', 'robbed'].includes(q.line)); assert.equal(new Set(own.map((q) => q.by)).size, 1, 'one voice each');
}
{ // broken off before the driver is out: the car goes on, he still sits in it
  const s = await stage(0.5); s.jack.begin(s.c); s.jack.act.runs = false; s.until(() => s.jack.act?.phase === 'pull'); s.step(true);
  assert(!s.jack.on && s.c.lane && !s.c.robbed && s.c.fear > 0 && s.cars.folded && s.door.gone); assert.equal(s.got.freed, 1); assert(!s.got.told.length); }
{ // the car's own skin and its door are made on the way, out of sight, never both in one frame; shown where the car stands; put away when he turns back
  const s = await stage(0.5); s.jack.begin(s.c); const a = s.jack.act; a.runs = false; s.step(); assert(a.ready && !a.hung && !a.own); assert.equal(a.ready.group.visible, false); s.step(); assert(a.hung && !a.own && a.phase === 'reach');
  s.until(() => a.phase === 'open'); assert.equal(a.own, a.ready); assert(a.own.group.visible); assert.deepEqual(s.cars.posed, [s.c.x, s.c.z]);
  const q = await stage(0.5); q.jack.begin(q.c); const b = q.jack.act; q.step(); q.step(); q.jack.cancel(); assert.equal(q.cars.folded, b.ready); assert(q.door.gone && !q.c.robbed); }
{ // a key still held from walking up does not break it off
  const s = await stage(0.5); s.jack.begin(s.c); s.jack.act.runs = false; for (let i = 0; i < 40; i++) s.step(true); assert(s.jack.on); }
{ // put elsewhere (arrest, hospital) once he is out: told all the same, once
  const s = await stage(0.5); s.jack.begin(s.c); s.jack.act.runs = false; s.until(() => s.jack.act?.phase === 'enter'); s.jack.stop(); assert(!s.jack.on); assert.equal(s.got.told.length, 1); assert.equal(s.cars.all.length, 1); }
{ // knocked out of its lane meanwhile
  const s = await stage(0.5); s.jack.begin(s.c); s.jack.act.runs = false; s.until(() => s.jack.act?.phase === 'open'); const { lane } = s.c; s.traffic.gone(s.c); s.c.lane = lane; s.step(); assert(!s.jack.on && !s.c.robbed); assert.equal(s.got.freed, 1); }   // the traffic has used the object again for another car
{ // from the other side, round the car
  const s = await stage(0.5, { x: 9, z: 1.8 }); s.jack.begin(s.c); s.jack.act.runs = false; s.until(() => s.jack.act?.phase === 'open', 5); }
{ // something low beside the door: not offered, for one could not stand there
  const s = await stage(0.5); const b = s.jack.beside(s.c), p = s.jack.at(s.c, b.x, b.z); s.jack.blocks.add([p.x - 1, p.z - 0.1], [p.x + 1, p.z - 0.1], 0.45); assert.equal(s.jack.near(), null); }
{ // not those that go fast, nor those on duty
  const s = await stage(0.5, { v: 9 }); assert.equal(s.jack.near(), null); s.c.v = 0; assert(s.jack.near()); for (const n of ['bus', 'chase', 'call']) { s.c[n] = {}; assert.equal(s.jack.near(), null, n); delete s.c[n]; } }
{ // every line is spoken, by everybody who may have to say it
  const { lines, cast } = read('street/lines'), { lines: done } = read('street/recordings'), by = Object.fromEntries(lines.map((l) => [l.id, l]));
  for (const id of ['order', 'effort', 'pulled', 'plead', 'robbed', 'calls', 'theft']) { by[id].say.forEach((q, n) => { assert(q.es && q.en && existsSync(`public/street/${done[`${id}_${n}_${q.by}`]?.file}`), `${id} ${n}`); }); for (const v of cast[by[id].who]) assert(by[id].say.some((q) => q.by === v), `${id}: nothing for ${v}`); } }
// ---- a parked car: in and out through its door (src/play/parked.js)
async function beside(x, z) {
  const s = await stage(0.5), c = { name: 'test', x: 30, y: 0, z: 30, yaw: 0 }; s.cars.all.push(c); s.rested = 0; s.cars.rest = (o) => { s.rested++; delete o.group; }; Object.assign(s.me, { x: 30 + x, z: 30 + z, yaw: 0 }); return { ...s, p: c, parked: s.jack.parked, rested: () => s.rested };
}
{ // in: reach, open, enter, aboard; the door is put away
  const s = await beside(-2, 1), seen = new Set(); assert(s.parked.begin(s.p)); assert(s.jack.on && !s.parked.begin(s.p)); const t = s.until(() => { seen.add(s.jack.act?.phase); return s.got.boarded; }); assert.equal(s.got.boarded, s.p); assert(t < 2.2, `quick: ${t}`); assert(seen.has('open') && seen.has('enter')); assert(s.door.gone && !s.jack.on); assert(!s.got.told.length); }
{ // from the other side he goes round it
  const s = await beside(2, 1); assert(s.parked.begin(s.p)); s.until(() => s.jack.act?.phase === 'open', 5); assert(s.me.x < 30); }
{ // a wall along the driver's side: no scene, he is simply in
  const s = await beside(2, 1); s.jack.blocks.add([28.7, 20], [28.7, 40], 3); assert(!s.parked.begin(s.p)); assert(!s.jack.on); assert(!s.parked.lets(s.p)); }
{ // he walks off, or is put elsewhere: the car stands as before
  const s = await beside(-2, 3); s.parked.begin(s.p); s.until(() => s.p.group); s.step(); s.step(true); assert(!s.jack.on && !s.got.boarded && !s.p.group); assert.equal(s.rested(), 1);
  const q = await beside(-2, 1); q.parked.begin(q.p); q.until(() => q.jack.act?.phase === 'enter'); q.jack.stop(); assert(!q.jack.on && !q.got.boarded && !q.p.group && q.door.gone); }
{ // out: beside the car, and the door falls shut behind him
  const s = await beside(0, 0); s.cars.raise(s.p); assert(s.parked.lets(s.p)); s.parked.out(s.p); s.until(() => !s.jack.on, 1.5); assert(s.me.x < 30 - 0.89 - 0.2); assert(s.p.group, 'still open'); s.until(() => !s.p.group, 1); assert(s.door.gone); assert.equal(s.rested(), 1); }
console.log('Carjack OK');
