// How people make way for the player who runs or walks at them: they give way at a walk, they do not run. node scripts/checks/aside_check.mjs [-v]
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { city } from './traffic_fixture.mjs';
import { Blocks } from '../../src/engine/blocks.js';

const { crowd: base } = city(), ground = { at: () => 0, top: () => 0 }, camera = new PerspectiveCamera(), verbose = process.argv.includes('-v'), turn = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
/** Somebody on a pavement along z, the player comes from z = 14 towards -z; `off`: metres between their lines; `yaw`: where he looks, 0 away from the player; `walls`: metres to each side. */
function meet({ v = 5.2, off = 0, yaw = Math.PI, stands = false, nerve = 0.6, walls = 0, fps = 60 }) {
  const blocks = new Blocks(), crowd = new base.constructor(ground, blocks, base.wardrobe, { nodes: [[0, -40], [0, 40]], edges: [[0, 1, 1, 2]] }); crowd.group.add = () => {}; if (walls) for (const x of [-walls, walls]) blocks.add([x, -40], [x, 40], 3);
  const player = { x: 0, y: 0, z: 14, yaw: 0, v, long: 0.25, wide: 0.3 }, o = crowd.body(null, crowd.meet(0, 0, 0.4)), south = yaw !== 0, q = { fast: 0, turned: 0, near: 9, aside: 0, flips: 0 }; crowd.at = { x: 0, z: 0 }; crowd.near = [];
  Object.assign(o, { x: off, z: 0, y: 0, e: crowd.edges?.[0] ?? crowd.ways[0][0], from: south ? 0 : 1, to: south ? 1 : 0, side: south ? -off : off, pace: 1.3, v: stands ? 0 : 1.3, yaw, nerve, pause: 0, stroll: 99, rest: 99 }); let sign = 0;
  for (let i = 0; i < 5 * fps; i++) {
    if (stands) o.pause = 9; player.z -= v / fps; crowd.update(1 / fps, player, camera); q.fast = Math.max(q.fast, o.v); q.turned = Math.max(q.turned, turn(o.yaw - yaw)); q.near = Math.min(q.near, Math.hypot(o.x - player.x, o.z - player.z)); q.aside = Math.max(q.aside, Math.abs(o.x - off));
  }
  return q;
}
const cases = {
  'runs at one who comes': {}, 'a little beside him': { off: 0.3 }, 'well beside him': { off: 1.3 }, 'from behind': { yaw: 0 }, 'at one who stands': { stands: true }, 'at one who stands, from behind': { stands: true, yaw: 0 },
  'walks at one who comes': { v: 1.55 }, 'in a narrow lane': { walls: 0.5 }, 'slow to see it': { nerve: 1.05 },
};
for (const [name, how] of Object.entries(cases)) for (const fps of [30, 60]) {
  const q = meet({ ...how, fps }), line = `${name} at ${fps}: fastest ${q.fast.toFixed(2)} m/s, turned ${(q.turned * 57.3).toFixed(0)} degrees, nearest ${q.near.toFixed(2)} m, aside ${q.aside.toFixed(2)} m`; if (verbose) { console.log(line); continue; }
  assert(q.fast < 1.75, `runs, ${line}`); if (!how.stands) assert(q.turned < 1.2, `turns off his way, ${line}`); assert(q.aside < 1.35, `goes too far, ${line}`);
  if (name === 'well beside him') assert(q.aside < 0.1, `gives way for nothing, ${line}`); else if (!how.walls && how.yaw !== 0) assert(q.near > 0.58, `is run into, ${line}`);
}
if (!verbose) console.log('aside: people make way for the player at a walk');
