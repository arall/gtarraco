// The player who runs into walls, posts, low things and people, with the physics but without the game: who falls, who reels, who gets up, where his feet and head are. node scripts/checks/tumble_check.mjs [-v]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import start from 'jolt-physics/wasm-compat';
import * as THREE from 'three';
import { Blocks } from '../../src/engine/blocks.js';
import { Driving } from '../../src/street/driving.js';
import { Human, readGait } from '../../src/street/human.js';
import { Falls } from '../../src/street/ragdoll.js';
import { Paces, Stride } from '../../src/street/stride.js';
import { Tumbles } from '../../src/street/tumble.js';

const Jolt = await start(), b = readFileSync('public/people/folk/pieces.bin'), K = JSON.parse(b.subarray(8, 8 + b.readUInt32LE(0))).skeletons.man, g = readFileSync('public/people/folk/gait.bin'), P = new THREE.Vector3(), verbose = process.argv.includes('-v');
readGait(g.buffer.slice(g.byteOffset, g.byteOffset + g.length));
const body = () => new Human({ meshes: [], bones: K.bones.map(([name, parent, at]) => ({ name, parent, at: new THREE.Vector3(...at) })), inverse: K.joints.map((j) => new THREE.Matrix4().makeTranslation(-j[0], -j[1], -j[2])) }, { sex: 'man' });

/** Runs at `v` towards -z from z = 4; `walls`: [a, b, top]; `folk`: people who stand at [x, z]. */
function play({ v, walls = [], folk = [], secs = 8, fps = 60, top = () => 0, physics = true, car = null }) {
  const ground = { top, at: top }, blocks = new Blocks(); for (const w of walls) blocks.add(...w);
  const driving = physics ? new Driving(Jolt, { ground, blocks, stand() {}, stays: () => true, passing: () => [], kind: () => null }) : null, man = body(), me = { x: 0, y: top(0, 4), z: 4, yaw: 0, v: 0 }, look = { yaw: 0 }, paces = new Paces(), stride = new Stride(man, top), dt = 1 / fps, got = { fell: 0, reeled: 0, hurt: 0, folkFell: 0, folkReeled: 0, low: 9, jump: 0, secs: 0 };
  const people = folk.map(([x, z]) => { const walker = body(); walker.group.position.set(x, top(x, z), z); walker.move(0, dt); walker.group.updateMatrixWorld(true); return { walker, x, z, y: top(x, z), yaw: Math.PI, v: 0, fallen: 0 }; }), crowd = { all: people, part() {}, falls: driving && new Falls(driving, ground) };
  const t = new Tumbles({ me, look, walker: man, stride, paces, ground, crowd, driving: () => driving, hurt: (h) => { got.hurt += h; } }), last = { x: me.x, z: me.z }; let head = null, was = false;
  for (let i = 0; i < secs * fps; i++) {
    if (!t.on) {
      const p = paces.go(me, (i < 4 * fps ? v : 0) * t.holds, 0, dt, stride.grip); let hit = blocks.push(p, 0.28, top(p.x, p.z)); if (car && i === car.at) hit = { x: 1, z: 0, into: car.v }; const { vx, vz } = paces; paces.went(me, p.x, p.z, p.yaw, hit); if (!t.bump(hit, vx, vz)) t.meets(vx, vz); me.y = top(me.x, me.z);
    }
    driving?.rest(dt); t.update(dt); if (!t.on) { man.group.position.set(me.x, me.y, me.z); man.group.rotation.set(0, me.yaw, 0); stride.update(dt, { ...me, vx: (me.x - last.x) / dt, vz: (me.z - last.z) / dt }); t.pose(); } last.x = me.x; last.z = me.z;
    for (const o of people) { if (o.reel) got.folkReeled = 1; if (o.fallen) { got.folkFell = 1; crowd.falls.move(o, dt); } }
    man.group.updateMatrixWorld(true); for (const q of Object.values(man.bones)) assert(Number.isFinite(q.quaternion.x + q.position.y), 'a bone without a place');
    if (t.on && !was) got.fell++; if (t.reel) got.reeled = 1; if (t.on) got.secs += dt; was = t.on;
    const h = man.bones.head.getWorldPosition(new THREE.Vector3()); if (head) got.jump = Math.max(got.jump, h.distanceTo(head) * fps); head = h;
    for (const n of ['head', 'chest', 'lFoot', 'rFoot', 'lHand', 'rHand']) { const q = man.bones[n].getWorldPosition(P); got.low = Math.min(got.low, q.y - top(q.x, q.z)); }
  }
  driving?.end(); const feet = ['lFoot', 'rFoot'].map((n) => man.bones[n].getWorldPosition(P).y - man.leg[2] - top(P.x, P.z)); return { ...got, on: t.on, stands: head.y - me.y, feet: Math.max(...feet.map(Math.abs)), z: me.z, folkUp: people.every((o) => !o.fallen) };
}
const say = (name, r) => { const line = `${name}: ${JSON.stringify(r, (k, q) => (typeof q === 'number' ? +q.toFixed(3) : q))}`; if (verbose) console.log(line); return line; };
const WALL = [[-3, 0], [3, 0], 3], LOW = [[[-3, 0], [3, 0], 0.5], [[-3, -0.5], [3, -0.5], 0.5]], POST = [[[-0.1, -0.1], [0.1, 0.1], 4], [[-0.1, 0.1], [0.1, -0.1], 4]], ASIDE = POST.map(([a, c, h]) => [[a[0] + 0.3, a[1]], [c[0] + 0.3, c[1]], h]);
const stood = (r, line) => { assert(!r.on && r.stands > 1.45 && r.feet < 0.06, `does not stand again, ${line}`); assert(r.low > -0.1, `in the ground, ${line}`); assert(r.jump < 13, `jumps, ${line}`); };
const cases = [
  ['runs into a wall', { v: 5.2, walls: [WALL] }, (r) => r.fell === 1 && r.hurt > 0 && r.hurt < 0.1], ['runs into a lamp post', { v: 5.2, walls: POST }, (r) => r.fell === 1], ['grazes a post', { v: 5.2, walls: ASIDE }, (r) => r.fell === 0 && r.reeled],
  ['walks into a wall', { v: 1.55, walls: [WALL] }, (r) => !r.fell && !r.reeled && !r.hurt], ['trips over something low', { v: 5.2, walls: LOW }, (r) => r.fell === 1], ['a wall without physics', { v: 5.2, walls: [WALL], physics: false }, (r) => !r.fell && r.reeled],
  ['runs into somebody', { v: 5.2, folk: [[0, 0]] }, (r) => r.folkFell && r.folkUp && r.reeled && !r.fell, 12], ['brushes past somebody', { v: 5.2, folk: [[0.4, 0]] }, (r) => !r.folkFell && r.folkReeled && !r.fell], ['walks into somebody', { v: 1.55, folk: [[0, 2]] }, (r) => !r.folkFell && !r.folkReeled && !r.fell],
  ['struck by a car', { v: 0, car: { at: 40, v: 7 } }, (r) => r.fell === 1 && r.hurt > 0.1], ['a wall on a slope', { v: 5.2, walls: [WALL], top: (x, z) => -z * 0.15 }, (r) => r.fell === 1],
];
for (const [name, how, right, secs] of cases) for (const fps of [30, 60]) { const r = play({ ...how, fps, secs: secs ?? 9 }), line = say(`${name} at ${fps}`, r); if (!verbose) { assert(right(r), line); stood(r, line); } else if (!right(r)) console.log('  ^ NOT RIGHT'); }
console.log('tumble: falls where he runs into things, reels where he grazes them, gets up and stands');
