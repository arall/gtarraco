// On and off the bike without the game: he gets there, sits as `ride` has him, nothing jumps, no foot goes into the ground. node scripts/checks/mount_check.mjs [-v]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { Blocks } from '../../src/engine/blocks.js';
import { Bike } from '../../src/street/bike.js';
import { Human } from '../../src/street/human.js';
import { Mount } from '../../src/street/mount.js';
import { Stride } from '../../src/street/stride.js';

const b = readFileSync('public/people/folk/pieces.bin'), K = JSON.parse(b.subarray(8, 8 + b.readUInt32LE(0))).skeletons.man, verbose = process.argv.includes('-v');
const body = () => new Human({ meshes: [], bones: K.bones.map(([name, parent, at]) => ({ name, parent, at: new THREE.Vector3(...at) })), inverse: [] }, { sex: 'man' });
/** From (x, z) beside a bike that looks to `yaw`; `walls` in the space of the town. */
function play(x, z, { yaw = 0.7, fps = 60, walls = [], top = () => 0, off = false } = {}) {
  const walker = body(), bike = new Bike(), blocks = new Blocks(), ground = { top, at: top }, look = { yaw: 0 }, stride = new Stride(walker, top), dt = 1 / fps, got = { secs: 0, jump: 0, low: 9, turn: 0 }; for (const w of walls) blocks.add(...w);
  bike.group.position.set(5, top(5, 3), 3); bike.group.rotation.set(0, yaw, 0, 'YXZ'); bike.group.updateMatrixWorld(true); const mount = new Mount({ me: null, look, walker, bike, stride, ground, blocks, floor: top }), p = mount.at(x, z), me = mount.me = { x: p.x, z: p.z, y: top(p.x, p.z), yaw: yaw + 2, v: 0, pedal: 0.6, rolled: 0, lean: 0, steer: 0 };
  let last = { x: me.x, z: me.z }, was = null, mode = null; const names = ['head', 'lFoot', 'rFoot', 'lHand', 'rHand', 'pelvis'];
  const ride = () => { bike.pose(0, me.pedal, 0, 0); bike.group.updateMatrixWorld(true); walker.ride(bike, me, dt); walker.group.updateMatrixWorld(true); };
  if (off) { Object.assign(me, { x: 5, z: 3, y: top(5, 3), yaw }); ride(); if (!mount.leave()) return null; } else { stride.update(dt, { ...me, vx: 0, vz: 0 }); walker.group.position.set(me.x, me.y, me.z); walker.group.rotation.set(0, me.yaw, 0); if (!mount.begin()) return null; }
  const see = () => { walker.group.updateMatrixWorld(true); const now = names.map((n) => walker.bones[n].getWorldPosition(new THREE.Vector3())); if (was) now.forEach((q, i) => { const d = q.distanceTo(was[i]) * fps; if (d > got.jump) { got.jump = d; got.what = `${names[i]} ${mount.act?.phase ?? mode} ${(mount.act?.t ?? 0).toFixed(2)}`; } }); was = now; for (const i of [1, 2]) got.low = Math.min(got.low, now[i].y - top(now[i].x, now[i].z)); for (const q of Object.values(walker.bones)) assert(Number.isFinite(q.quaternion.x + q.quaternion.w + q.position.y), 'a bone without a place'); };
  for (let i = 0; i < 8 * fps && !mode; i++) {
    mode = mount.walk(dt, false); got.secs += dt;
    if (mode === 'bike') ride(); else if (mount.close) mount.pose(dt); else { walker.group.position.set(me.x, me.y, me.z); walker.group.rotation.set(0, me.yaw, 0, 'YXZ'); stride.update(dt, { ...me, vx: (me.x - last.x) * fps, vz: (me.z - last.z) * fps }); } last = { x: me.x, z: me.z }; see();
  }
  if (mode === 'foot') for (let i = 0; i < 30; i++) { walker.group.position.set(me.x, me.y, me.z); walker.group.rotation.set(0, me.yaw, 0, 'YXZ'); stride.update(dt, { ...me, vx: 0, vz: 0 }); see(); }
  const at = mount.at(-0.46, 0.02); return { ...got, mode, gap: mode === 'bike' ? Math.hypot(me.x - 5, me.z - 3) : Math.hypot(me.x - at.x, me.z - at.z), yaw: Math.abs(Math.atan2(Math.sin(me.yaw - yaw), Math.cos(me.yaw - yaw))) };
}
for (const fps of [30, 60, 120]) for (const [name, x, z, more, on] of [['from its left', -0.9, 0.3], ['as it is called', -0.9, 0], ['from its right', 1.2, 0.2], ['from before it', 0.1, -1.8], ['from behind it', 0.2, 1.9], ['on a slope', -1, 0, { top: (x) => x * 0.1 }], ['off it', 0, 0, { off: true }], ['off it on a slope', 0, 0, { off: true, top: (x, z) => z * 0.1 }]]) {
  const r = play(x, z, { fps, ...more }), line = `${name} at ${fps}: ${JSON.stringify(r, (k, q) => (typeof q === 'number' ? +q.toFixed(3) : q))}`; if (verbose) { console.log(line); continue; }
  assert(r && r.mode === (more?.off ? 'foot' : 'bike'), line); assert(r.secs < (more?.off ? 1.1 : 3.6), `slow, ${line}`); assert(r.gap < 0.05 && r.yaw < 0.05, `not in his place, ${line}`); assert(r.jump < 14, `jumps, ${line}`);   // m/s of a foot: 12 in a sharp turn at a walk with the keys, 15 at a run assert(r.low > 0.05, `a foot in the ground, ${line}`);
}
// A wall on its left: no scene, he is simply on it or off it
{ const yaw = 0.7, s = Math.sin(yaw), c = Math.cos(yaw), at = (x, z) => [5 + x * c + z * s, 3 - x * s + z * c], walls = [[at(-0.5, -3), at(-0.5, 3), 3]]; assert.equal(play(0.9, 0, { walls }), null); assert.equal(play(0, 0, { walls, off: true }), null); }
if (!verbose) console.log('mount: on the bike and off it from every side, without a jump');
