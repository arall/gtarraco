// node scripts/checks/standoff_check.mjs: a car and somebody who waits at the kerb must not wait for each other for ever.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { Traffic } from '../../src/street/traffic.js';
import { tightReady } from '../../src/engine/tighten.js';
await tightReady;
const kind = { L: 4.659, W: 1.814, H: 1.5, axles: [.9, 3.58], radius: .32, track: .78, rim: 'five', levels: [1, 2, 3].map(() => new THREE.BoxGeometry()), material: new THREE.MeshBasicMaterial() }, DT = 1 / 30;
const cars = { kinds: { a: kind }, blocks: { push: () => null, free: () => 1 }, wheels: { five: [] }, round: kind.material, stand: (c) => Object.assign(c, { y: 0, pitch: 0, roll: 0 }), some: () => ({}), place: () => new THREE.Matrix4() };
const t = new Traffic({ top: () => 0, inside: () => true }, cars, JSON.parse(readFileSync('public/cars/roads.json')));
const lane = t.lanes.find((q) => q.line.l > 90 && !q.stop && q.p.length === 2 && q.k === 'residential'); t.all.length = 0;
/** A car 12 m before somebody who stands `side` metres from the middle of its way. */
function meet(side) {
  t.all.length = 0; const at = lane.line.aside(42, side, lane.line.at(42, {})), who = { x: at.x, z: at.z, yaw: 0, v: 0 };
  const c = { name: 'a', lane, turn: null, before: null, s: 28, next: null, v: 5, eager: 1, temper: .5, rush: 0, fear: 0, rolled: 0, steer: 0, stuck: 0, waits: 0, yields: new Set(), holds: new Set(), past: new Set(), dare: 0, more: [], way: 0, path: null, front: null, calm: 0, free: null, dodges: 0, behind: 0, noside: 0, presses: 0 };
  t.all.push(c); t.pose(c, 1); return { c, who };
}
const zone = { list: [{ lane, s: 42 }], on: 0, wait: 1 };
{ // room to pass: it waits a while, then goes by at a walking pace and touches nobody
  const { c, who } = meet(1.25); let stood = 0, fast = 0, near = 9;
  for (let i = 0; i < 40 / DT && c.s < 50; i++) {
    t.time += DT; t.drive(c, DT, [], [who]); if (c.v < .05) stood += DT;
    const f = -((who.x - c.x) * Math.sin(c.yaw) + (who.z - c.z) * Math.cos(c.yaw)), r = Math.abs((who.x - c.x) * Math.cos(c.yaw) - (who.z - c.z) * Math.sin(c.yaw));
    if (Math.abs(f) < kind.L / 2) { fast = Math.max(fast, c.v); near = Math.min(near, r - kind.W / 2 - .25); }
  }
  console.log('beside its way', { s: +c.s.toFixed(1), stood: +stood.toFixed(1), fast: +fast.toFixed(2), room: +near.toFixed(2) });
  assert.ok(c.s >= 50, 'the car never passes'); assert.ok(stood > 2); assert.ok(fast < 1.6 && near > 0);
}
{ // no room: the car stays, and who stands there may cross
  const { c, who } = meet(.8); for (let i = 0; i < 1 / DT; i++) { t.time += DT; t.drive(c, DT, [], [who]); }
  assert.equal(t.free(zone, 3), false, 'steps out before a car that has just come');
  for (let i = 0; i < 12 / DT; i++) { t.time += DT; t.drive(c, DT, [], [who]); }
  console.log('in its way', { s: +c.s.toFixed(1), v: c.v, free: t.free(zone, 3) });
  assert.ok(c.v < .05 && c.s < 41); assert.equal(t.free(zone, 3), true, 'both wait for ever');
  c.v = 5; assert.equal(t.free(zone, 3), false, 'steps out before a moving car');
}
console.log('ok');
