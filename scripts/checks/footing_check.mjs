// node scripts/checks/footing_check.mjs: walls stop the player by the floor he stands on, not by the old ground under it: kerb, steps, wall, inside a house, unsurveyed ground; both ways, on foot and by bike.
import assert from 'node:assert/strict';
import { Blocks } from '../../src/engine/blocks.js';
import { setupMoving } from '../../src/player/moving.js';

/** Moves along x from `from` for some seconds, over a floor that lies `up(x)` above the old ground, and tells where it ends. */
function go(mode, from, way, up, walls, { low = false } = {}) {
  const blocks = new Blocks(); for (const [x, top] of walls) blocks.add([x, -5], [x, 5], top);
  const ground = { at: () => 1, top: (x) => 1 + up(x), inside: () => true }, held = [], me = { mode, x: from, z: 0, y: 1 + up(from), yaw: -way * Math.PI / 2, v: 0, steer: 0, lean: 0, pitch: 0, rolled: 0, pedal: 0, low };
  const under = { well: () => false, hold: (p) => { held.push(p.x); return true; }, space: () => ({ floor: -2 }) };
  const my = { ground, blocks, me, under, cars: null, touch: { on: false, x: 0, y: 0 }, look: { yaw: 0 }, down: (...k) => k.includes('KeyW'), ahead: () => true, back: () => false, push: (p, r, y) => blocks.push(p, r, y), run() {}, play: { sprint: () => false, skill: { legs: 0 }, hurt() {} } };
  setupMoving(my); for (let i = 0; i < 360; i++) my[mode === 'bike' ? 'ride' : 'walk'](1 / 60);
  return { x: me.x, y: me.y, held };
}
const flat = () => 0, kerb = (x) => (x > 0 ? 0.14 : 0), stairs = (x) => Math.max(0, Math.min(8, Math.floor(x / 0.6) + 1)) * 0.16;   // the broad treads of a street, each with an edge of its own; a bike reaches 50 cm ahead, so of narrow ones it would meet two
for (const mode of ['foot', 'bike']) for (const way of [1, -1]) {
  const passes = (name, up, walls) => { const end = go(mode, -4 * way, way, up, walls); assert.ok(end.x * way > 3.5, `${mode} ${way} is stuck: ${name}, at ${end.x.toFixed(2)}`); assert.ok(Math.abs(end.y - 1 - up(end.x)) < 0.05, `${name}: stands on the floor`); };
  const stops = (name, up, walls) => { const end = go(mode, -4 * way, way, up, walls); assert.ok(end.x * way < 0, `${mode} ${way} goes through: ${name}, to ${end.x.toFixed(2)}`); };
  passes('a kerb', kerb, []); passes('a low edge beside a raised floor', () => 0.14, [[0, 1.4]]);
  passes('ground nobody surveyed', flat, [[0, 1.2]]); passes('a bridge of stairs over a wall', () => 1.4, [[0, 2.2]]);
  stops('a wall', flat, [[0, 3]]); stops('a wall on a raised pavement', () => 0.14, [[0, 3]]); stops('a low wall on unsurveyed ground', flat, [[0, 1.5]]);
}
for (const mode of ['foot', 'bike']) { const up = go(mode, -1, 1, stairs, [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i * 0.6, 1 + (i + 1) * 0.16])); assert.ok(up.x > 3.5, `${mode} is stuck on the steps at ${up.x.toFixed(2)}`); const down = go(mode, 6, -1, stairs, [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i * 0.6, 1 + (i + 1) * 0.16])); assert.ok(down.x < -0.5, `${mode} down the steps`); }
const inside = go('foot', 0, 1, flat, [[1, 3]], { low: true }); assert.ok(inside.held.length > 300 && inside.y < -1.9, 'inside a room below it is the room that holds him');
console.log('Footing: kerbs, steps, walls, rooms below and unsurveyed ground, both ways, on foot and by bike.');
