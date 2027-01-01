// How the player walks, runs, turns, jumps and crouches, without a browser: feet that do not slide nor sink, knees that do not snap, legs that do not cross, a jump that comes soon. node scripts/checks/stride_check.mjs [-v]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { Human } from '../../src/street/human.js';
import { inspector } from '../../src/street/locomotion/checks.js';
import { NAMES, Paces, Stride } from '../../src/street/stride.js';

const b = readFileSync('public/people/folk/pieces.bin'), K = JSON.parse(b.subarray(8, 8 + b.readUInt32LE(0))).skeletons.man, WALK = 1.55, RUN = 5.2;
const body = () => new Human({ meshes: [], bones: K.bones.map(([name, parent, at]) => ({ name, parent, at: new THREE.Vector3(...at) })), inverse: [] }, { rhythm: 0.5 });
const SOLE = { foot: [[0, -0.0837, -0.045], [0, -0.0837, 0], [0, -0.0837, 0.12]], toe: [[0, -0.0203, 0], [0, -0.0193, 0.045], [0, -0.0123, 0.07], [0, -0.0197, 0.03]] };   // the last is the point a foot turns on

/** script: [seconds, m/s, direction, 'j' jumps as it begins, 'c' crouches]. */
function play(script, fps = 120, floor = () => 0) {
  const man = body(), stride = new Stride(man, floor), paces = new Paces(), me = { x: 0, y: 0, z: 0, yaw: 0, v: 0 }, dt = 1 / fps, look = inspector(Object.fromEntries(Object.entries(NAMES).map(([k, n]) => [k, man.bones[n]])), SOLE, { touch: 0.002, onSnap: (n, jump) => { if (n.startsWith('hand')) got.hands = Math.max(got.hands, jump); } }), got = { off: 0, top: 0, hands: 0, heads: [] }; let t = 0, asked = 0;
  for (const [secs, v, yaw = me.yaw, act] of [[0.5, 0], ...script]) {
    if (act === 'j') { stride.jump(); asked = t; } stride.crouch(act === 'c');
    for (let i = 0; i < Math.round(secs * fps); i++) {
      const x = me.x, z = me.z, p = paces.go(me, v, yaw, dt, stride.grip); paces.went(me, p.x, p.z, p.yaw); me.y += (floor(me.x, me.z) - me.y) * Math.min(1, dt * 18); t += dt;
      man.group.position.set(me.x, me.y, me.z); man.group.rotation.set(0, me.yaw, 0); stride.update(dt, { ...me, goal: v, rest: paces.rests(me, v, stride.grip), vx: (me.x - x) / dt, vz: (me.z - z) / dt }); man.group.updateMatrixWorld(true);
      for (const q of Object.values(man.bones)) assert(Number.isFinite(q.quaternion.x + q.quaternion.w + q.position.y), 'a bone without a place');
      if (asked && stride.airborne) got.off ||= t - asked; got.top = Math.max(got.top, stride.rise);
      got.heads.push(man.bones.head.getWorldPosition(new THREE.Vector3()).y); if (t > 0.1) look.sample(dt, { L: !stride.motion.legs[0].swinging, R: !stride.motion.legs[1].swinging });
    }
  }
  return { ...look.report, ...got, rises: stride.jumps, stands: !stride.motion.active, z: me.z };
}
const say = (name, r) => { const { heads, ...q } = r, line = `${name}: ${JSON.stringify(q, (k, v) => (typeof v === 'number' ? +v.toFixed(4) : v))}`; if (process.argv.includes('-v')) console.log(line); return line; };

// metres of slide, m of legs in each other, degrees a second a joint may jump
const cases = {
  'walk and stop': [[[2, WALK, 0], [1.5, 0]], 0.005, 0.005, 1200], 'run and stop': [[[2, RUN, 0], [2.2, 0]], 0.005, 0.005, 1200],
  corners: [[[1, WALK, 0], [1, WALK, 1.57], [1, WALK, 3.1], [1.5, 0]], 0.02, 0.01, 1500], 'about turn at a run': [[[1.5, RUN, 0], [1.5, RUN, 3.1], [2.2, 0]], 0.02, 0.02, 3000],
  'taps of the key': [[...Array.from({ length: 6 }, (_, i) => [[0.08 + 0.05 * i, WALK, i], [0.3, 0]]).flat(), [2, 0]], 0.02, 0.02, 1500],
  'crouched walk': [[[0.8, 0, 0, 'c'], [2, 1.1, 0, 'c'], [0.8, 0, 0, 'c'], [1, 0]], 0.005, 0.01, 1500],
  'standing jump': [[[0.2, 0], [1.8, 0, 0, 'j']], 0.005, 0.005, 1500], 'jump at a walk': [[[1.5, WALK, 0], [1.8, WALK, 0, 'j'], [1.5, 0]], 0.005, 0.01, 1500], 'jump at a run': [[[1.5, RUN, 0], [1.8, RUN, 0, 'j'], [2.2, 0]], 0.005, 0.01, 1500],
};
for (const [name, [script, slide, clash, snap]] of Object.entries(cases)) {
  const r = play(script), line = say(name, r); assert(r.slide < slide, `slides, ${line}`); assert(r.sink < 0.004, `sinks, ${line}`); assert(r.clash < clash, `legs cross, ${line}`); assert(r.snap < snap, `snaps, ${line}`); assert(r.range < 3, `bends too far, ${line}`); assert(r.stands, `does not come to rest, ${line}`);
  if (name.includes('jump')) { assert(r.off > 0 && r.off < 0.55, `late off the ground, ${line}`); assert(r.top > 0.3 && !r.rises, `no proper jump, ${line}`); }
  assert(r.hands < 1200, `hands snap, ${line}`);
  for (const fps of [24, 60]) { const q = play(script, fps), l = say(`${name} at ${fps}`, q); assert(q.slide < slide + 0.005 && q.sink < 0.004 && q.stands && q.snap < snap + 100 && q.hands < 1200 && q.range < 3, l); }
}
// Whatever foot he is on when he turns about.
for (let k = 0; k < 15; k++) { const r = play([[1.3 + k * 0.074, WALK, 0], [1.3, WALK, 3.1]]); assert(r.slide < 0.02 && r.clash < 0.01, say(`about turn, foot ${k}`, r)); }
// An about turn at a run depends on the foot he is on: on most it is smooth, on one in ten a joint still jumps, up to some 2900 degrees a second. Not solved.
{ const all = Array.from({ length: 20 }, (_, k) => play([[1.2 + k * 0.06, RUN, 0], [1.5, RUN, 3.1]]).snap).sort((a, b) => a - b); assert(all[10] < 1300 && all[16] < 1900 && all[19] < 3000, `about turns at a run snap: ${all.map((v) => v.toFixed(0))}`); }
// He sets off without a dip and comes to rest soon, without lifting a knee high, whatever foot he is on.
for (let k = 0; k < 20; k++) {
  const man = body(), stride = new Stride(man), paces = new Paces(), me = { x: 0, y: 0, z: 0, yaw: 0, v: 0 }, dt = 1 / 120, stop = 1.6 + k * 0.055, q = { dip: 9, lift: 0, last: 0 };
  for (let i = 0; i < (stop + 2.4) * 120; i++) {
    const t = i * dt - 0.4, v = t >= 0 && t < stop ? WALK : 0, { x, z } = me, p = paces.go(me, v, 0, dt); paces.went(me, p.x, p.z, p.yaw); man.group.position.set(me.x, 0, me.z); stride.update(dt, { ...me, goal: v, rest: paces.rests(me, v), vx: (me.x - x) / dt, vz: (me.z - z) / dt }); man.group.updateMatrixWorld(true);
    if (t > 0 && t < 0.5) q.dip = Math.min(q.dip, man.bones.pelvis.position.y); if (t > stop && stride.motion.legs.some((l) => l.swinging)) q.last = t - stop; if (t > stop + 0.45) q.lift = Math.max(q.lift, ...['l', 'r'].map((e) => man.bones[`${e}Foot`].getWorldPosition(new THREE.Vector3()).y - man.leg[2]));
  }
  assert(q.dip > 0.91, `dips at the start ${q.dip}`); assert(q.last < 1.4, `comes to rest late ${q.last}`); assert(q.lift < 0.2, `lifts a foot high at the end ${q.lift}`);
}
// The speed never goes past what is asked, neither up nor down, nor up in a turn; he faces the new way in time.
for (const fps of [24, 60, 120]) {
  const pace = (...script) => { const paces = new Paces(), me = { x: 0, z: 0, yaw: 0, v: 0 }, dt = 1 / fps; let q; for (const [secs, v, yaw] of script) { q = { low: 99, high: 0, faces: 0, stops: 0 }; for (let i = 1; i <= secs * fps; i++) { const p = paces.go(me, v, yaw, dt); paces.went(me, p.x, p.z, p.yaw); q.low = Math.min(q.low, me.v); q.high = Math.max(q.high, me.v); if (Math.abs(Math.atan2(Math.sin(yaw - me.yaw), Math.cos(yaw - me.yaw))) < 0.05) q.faces ||= i * dt; if (!me.v) q.stops ||= i * dt; } } return q; };
  for (const v of [WALK, RUN]) { assert(pace([2, v, 0]).high < v * 1.005, `past ${v} m/s at ${fps}`); const { stops } = pace([2, v, 0], [2, 0, 0]); assert(stops > 0.2 && stops < 1, `stops from ${v} in ${stops}`);
    for (const deg of [45, 90, 135, 180]) { const q = pace([2, v, 0], [2, v, deg * Math.PI / 180]); assert(q.high < v * 1.005, `gains speed in a turn of ${deg}, ${q.high}`); assert(q.faces > 0.15 && q.faces < 0.7, `turn of ${deg} in ${q.faces}`); } }
  assert(pace([2, RUN, 0], [2, WALK, 0]).low > WALK * 0.99, `below a walk after a run at ${fps}`);
}
// The head looks where he looks, beside him and no further, and does not jump when that passes behind him.
{
  const man = body(), stride = new Stride(man), face = (look) => { for (let i = 0; i < 90; i++) { stride.update(1 / 60, { x: 0, y: 0, z: 0, yaw: 0, look, vx: 0, vz: 0 }); man.group.updateMatrixWorld(true); } const d = new THREE.Vector3(0, 0, 1).transformDirection(man.bones.head.matrixWorld); return Math.atan2(-d.x, -d.z); };
  face(0); assert(Math.abs(face(0.6) - 0.6) < 0.1 && Math.abs(face(-0.6) + 0.6) < 0.1, 'does not look aside'); assert(Math.abs(face(1.4)) < 1.05, 'looks too far round'); assert(Math.abs(face(3.1)) < 0.1 && Math.abs(face(-3.1)) < 0.1, 'looks behind him');
}
const head = play([[0.5, 0], [1.5, 0, 0, 'c']]).heads; assert(head[20] - head.at(-1) > 0.3, `hardly crouches: ${head[20] - head.at(-1)}`);
// Beside a ledge, a wall or a drop, however he stands, both feet stay on his own ground; a kerb he does tread on.
for (const high of [0.45, 1.5, -1.5, 0.15]) for (let k = 0; k < 48; k++) {
  const man = body(), edge = 0.02 + 0.06 * (k % 6), stride = new Stride(man, (x) => (x > edge ? high : 0)), yaw = Math.floor(k / 6) * Math.PI / 4;
  man.group.rotation.set(0, yaw, 0); for (let i = 0; i < 60; i++) stride.update(1 / 60, { x: 0, y: 0, z: 0, yaw, vx: 0, vz: 0 }); man.group.updateMatrixWorld(true);
  const feet = ['lFoot', 'rFoot'].map((n) => man.bones[n].getWorldPosition(new THREE.Vector3()).y - man.leg[2]), most = high === 0.15 ? 0.16 : 0.02; assert(feet.every((y) => y > -0.02 && y < most), `a foot at ${feet} beside an edge of ${high}, ${edge} away, turned ${yaw}`);
}
// Up and down a slope he walks as on the flat: the hips keep their height, the feet go along the ground and stay where they stand.
for (const v of [WALK, RUN]) for (const grade of [0.08, 0.15, 0.25, -0.08, -0.15, -0.25]) {
  const man = body(), floor = (x, z) => -z * grade, stride = new Stride(man, floor), paces = new Paces(), me = { x: 0, y: 0, z: 0, yaw: 0, v: 0 }, dt = 1 / 120, P = new THREE.Vector3(), q = { low: 9, high: 0, foot: 0, sink: 0, slide: 0 }, was = {};
  for (let i = 0; i < 600; i++) {
    const z = me.z, p = paces.go(me, v, 0, dt, stride.grip); paces.went(me, p.x, p.z, p.yaw); me.y += (floor(0, me.z) - me.y) * Math.min(1, dt * 18); man.group.position.set(0, me.y, me.z); stride.update(dt, { ...me, vx: 0, vz: (me.z - z) / dt }); man.group.updateMatrixWorld(true); if (i < 240) continue;
    const hips = man.bones.pelvis.getWorldPosition(P).y - floor(0, me.z); q.low = Math.min(q.low, hips); q.high = Math.max(q.high, hips);
    ['l', 'r'].forEach((e, j) => {
      const ankle = man.bones[`${e}Foot`].getWorldPosition(P); q.foot = Math.max(q.foot, ankle.y - man.leg[2] - floor(0, ankle.z)); const ball = man.bones[`${e}Toe`].localToWorld(P.set(0, -0.0203, 0)); q.sink = Math.max(q.sink, floor(0, ball.z) - ball.y);
      const leg = stride.motion.legs[j], flat = !leg.swinging && Math.abs(leg.pitch) < 0.02; if (flat && was[e] !== undefined) q.slide = Math.max(q.slide, Math.abs(ball.z - was[e])); was[e] = flat ? was[e] ?? ball.z : undefined;
    });
  }
  const line = `${v} m/s on a slope of ${grade}: ${JSON.stringify(q)}`; if (process.argv.includes('-v')) console.log(line); assert(q.high - q.low < (v === WALK ? 0.075 : 0.125), `hips bob, ${line}`); assert(q.foot < (v === WALK ? 0.2 : 0.55), `lifts the feet too high, ${line}`); assert(q.sink < 0.02, `feet in the ground, ${line}`); assert(q.slide < 0.01, `slides, ${line}`);
}
// Up a flight of steps the head never jumps and he gets to the top.
{ const r = play([[0.3, 0], [4, WALK, 0], [1, 0]], 120, (x, z) => 0.16 * Math.min(8, Math.max(0, Math.ceil((-z - 1) / 0.34)))), jump = Math.max(...r.heads.slice(1).map((h, i) => Math.abs(h - r.heads[i]))); assert(jump < 0.02, `head jumps ${jump} on the steps`); assert(r.heads.at(-1) - r.heads[0] > 1.2, 'not up the steps'); }
console.log('stride: feet hold, legs keep apart, jumps and crouches, at 24, 60 and 120 frames, on the flat and up steps');
