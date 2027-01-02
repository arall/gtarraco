// The birds without the game: they stand, go up when something fast comes, keep clear of walls, come down again, and do the same each time. node scripts/checks/birds_check.mjs
import assert from 'node:assert/strict';
import { Blocks } from '../../src/engine/blocks.js';
import { Birds } from '../../src/street/birds.js';

const ground = { top: () => 0, kinds: { kind: () => 'promenade' } }, DT = 1 / 30;
function town() { const blocks = new Blocks(), at = [-150, 92]; for (const [a, b] of [[[-16, -12], [16, -12]], [[16, -12], [16, 12]], [[16, 12], [-16, 12]], [[-16, 12], [-16, -12]]]) blocks.add([at[0] + a[0], at[1] + a[1]], [at[0] + b[0], at[1] + b[1]], 30); return blocks; }   // a square of 32 by 24 m with houses round it
function run() {
  const blocks = town(), birds = new Birds(null, ground, blocks), f = birds.flocks[0], camera = { position: { x: f.x + 8, y: 2, z: f.z } }, told = {}; let through = 0, jump = 0, low = 0;
  const go = (s, near) => { for (let t = 0; t < s; t += DT) { const was = f.birds.map((b) => [b.x, b.y, b.z]); birds.update(DT, near(t), [], camera); f.birds.forEach((b, i) => { if (Math.abs(b.x + 150) > 15.9 || Math.abs(b.z - 92) > 11.9) through++; if (b.y < -0.01) low++; if (was[i][0] !== f.x || b.state !== 'ground') jump = Math.max(jump, t ? Math.hypot(b.x - was[i][0], b.y - was[i][1], b.z - was[i][2]) : 0); }); } return f.birds.filter((b) => b.state === 'ground').length; };
  told.at = go(20, () => []); told.stroll = go(14, (t) => [[f.x - 9 + 1.3 * t, f.z, 1.3, 0.25]]); told.chased = go(1.6, (t) => [[f.x - 12 + 9 * t, f.z, 9, 0.7]]); told.air = f.birds.filter((b) => b.state === 'air').length; told.stays = go(25, () => [[f.x, f.z, 0, 0.25]]); told.back = go(45, () => []);
  return { ...told, many: f.birds.length, through, jump: +jump.toFixed(2), low, end: f.birds.map((b) => b.x.toFixed(4)).join() };
}
const a = run(), b = run(); console.log(JSON.stringify({ ...a, end: undefined }));
assert.equal(a.at, a.many, 'all stand when nothing happens'); assert.ok(a.stroll >= a.many - 3, 'most only step aside for who strolls through them'); assert.ok(a.air >= a.many - 1, 'a bike at 9 m/s puts them up');
assert.equal(a.through, 0, 'none flies into a house'); assert.ok(a.stays >= 1, 'they come down again though somebody stands there'); assert.equal(a.low, 0, 'none sinks'); assert.ok(a.jump < 0.6, 'none jumps from place to place'); assert.equal(a.back, a.many, 'all come down again'); assert.deepEqual(a, b, 'the same each time');
console.log('all well');
