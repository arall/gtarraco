// Marks of sliding tyres: what leaves them and what does not, with the physics of src/street/driving.js; that the ring never grows, and that they follow the ground.
import assert from 'node:assert/strict';
import start from 'jolt-physics/wasm-compat';
import * as THREE from 'three';
import { Blocks } from '../../src/engine/blocks.js';
import { Driving } from '../../src/street/driving.js';
import { Knocks } from '../../src/street/knocks.js';
import { Skids, rubs } from '../../src/street/skids.js';
import { Ground } from '../../src/city/ground.js';

const Jolt = await start(), kind = { L: 4.2, W: 1.78, H: 1.45, base: 2.6, axles: [0.85, 3.45], track: 0.778, radius: 0.31 }; let last = null;
/** The darkest rub in each stage of a drive: [seconds, keys, until]. */
function drive(...stages) {
  last?.end(); const top = () => 0, me = { x: 0, z: 0, yaw: 0, v: 0, steer: 0, rolled: 0 }, car = { kind }, d = last = new Driving(Jolt, { ground: { top, at: top }, blocks: new Blocks(), stand: (c) => { c.y = c.pitch = c.roll = 0; }, stays: () => true, passing: () => [], kind: () => kind });
  return stages.map(([seconds, keys, until]) => { let most = 0; for (let i = 0; i < seconds * 60; i++) { d.update(me, car, { want: 0, ...keys }, 1 / 60); most = Math.max(most, rubs(d)); if (until?.(me)) break; } return most; });
}
const fast = (kmh) => (me) => me.v > kmh / 3.6;
{ const [go, bend] = drive([30, { gas: true }, fast(50)], [3, { gas: true, want: 1 }]); assert.equal(go, 0, 'a start leaves nothing'); assert.equal(bend, 0, 'nor a bend at 50 km/h'); }
{ const [, bend] = drive([60, { gas: true }, fast(90)], [3, { gas: true, want: 1 }]); assert.equal(bend, 0, 'nor one at 90'); }
{ const [, stop] = drive([60, { gas: true }, fast(70)], [6, { back: true }, (me) => me.v < 0.5]); assert.equal(stop, 0, 'nor the foot brake'); }
{ const [, turn] = drive([60, { gas: true }, fast(60)], [1.5, { hand: true, want: 1 }]); assert.ok(turn > 0.7, 'the hand brake does'); }
assert.equal(rubs({ slip: 0.6, speed: 1 }), 0, 'nor a car that hardly moves'); assert.ok(rubs({ slip: -0.5, speed: 12 }) > 0.7, 'a slide to either side does');

const s = new Skids(), slope = (x) => x * 0.1; let most = 0;
for (let i = 0; i < 3000; i++) { s.touch(2, i * 0.1, slope(i * 0.1), 0, 1); most = Math.max(most, s.mesh.geometry.instanceCount); }
assert.equal(most, 480, 'the ring is full and grows no more');
for (let i = 0; i < 480; i++) for (const a of [s.parts.from, s.parts.to]) assert.ok(Math.abs(a.getY(i) - slope(a.getX(i))) < 1e-4, 'it lies on the slope');
{ const n = s.next; s.touch(2, 900, 0, 0, 1); s.touch(2, 900.1, 0, 0, 1); assert.equal(s.next, n, 'a car that was moved draws no line across the town'); s.touch(2, 900.2, 0, 0, 0); s.touch(2, 905, 0, 0, 1); assert.equal(s.next, n, 'nor from one slide to the next'); }
for (const code of [s.mesh.material.vertexShader, s.mesh.material.fragmentShader]) assert.ok(!/\d\.\d+\.|undefined|NaN/.test(code), 'its numbers are written as the card reads them');
s.update(1); assert.ok(s.mesh.visible); s.update(50); assert.ok(!s.mesh.visible && s.count === 0, 'after its time it is gone and costs nothing');

// The whole way, from the slide to the mark: `hard` says what lies under the wheels
globalThis.innerHeight = 720; globalThis.devicePixelRatio = 1;
for (const [hard, down, wanted] of [[true, true, true], [false, true, false], [true, false, false]]) {
  const group = new THREE.Object3D(), wheels = [0, 1, 2, 3].map((i) => { const hub = new THREE.Object3D(); hub.position.set(i % 2 ? 0.78 : -0.78, 0.31, i > 1 ? 1.3 : -1.3); return { hub }; });
  const k = new Knocks({ ground: { hard: () => hard }, cars: { raised: [] } }), car = { group, wheels, kind, sprung: wheels.map(() => ({ down })) };
  for (let i = 0; i < 60; i++) { group.position.x = i * 0.2; group.updateMatrixWorld(true); k.update(1 / 60, car, { slip: 0.5, hand: true, speed: 12 }, new THREE.PerspectiveCamera()); }
  assert.equal(k.skids.count > 40, wanted, `hard ground ${hard}, wheels down ${down}: ${k.skids.count}`); if (wanted) assert.ok(Math.abs(k.skids.parts.to.getY(0) - 0.012) < 1e-4, 'at the foot of the wheel');
}

const g = Object.assign(Object.create(Ground.prototype), { x0: 100, z0: 50 }), px = new Uint8Array([200, 0, 0, 255, 0, 200, 0, 255, 0, 0, 200, 255, 0, 0, 0, 255]); assert.equal(g.hard(100, 50), false, 'unknown ground is not hard'); g.pave(px, 2);
assert.deepEqual([[100.5, 50.5], [101.5, 50.5], [100.5, 51.5], [101.5, 51.5]].map((p) => g.hard(...p)), [true, true, false, false], 'road and pavement are, grass and earth are not');
{ const w = 20, q = Object.assign(Object.create(Ground.prototype), { x0: 0, z0: 0 }), all = new Uint8Array(w * w * 4); for (let i = 0; i < all.length; i += 4) all[i + 1] = 255; q.pave(all, w);
  q.soften([[[4, 4], [14, 4], [14, 12], [4, 12]], [[8, 6], [10, 6], [10, 9], [8, 9]]]); assert.deepEqual([[5, 5], [13.5, 11.5], [9, 7.5], [3.5, 5], [15, 5], [5, 12.6]].map((p) => q.hard(...p)), [false, false, true, true, true, true], 'a bed is soft, but not the paving in its middle nor round it'); q.soften([[[-9, -9], [2, -9], [2, 2], [-9, 2]]]); assert.equal(q.hard(1, 1), false); assert.equal(q.hard(19, 0.5), true, 'a bed that reaches out of the town'); }
last.end(); console.log('Skids: hand brake and slides leave marks, starts, bends and the foot brake do not; 480 stretches at most, on the slope, gone after their time.');
