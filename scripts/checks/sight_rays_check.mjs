import assert from 'node:assert/strict';
import { Scene } from 'three';
import { Sight } from '../../src/engine/sight.js';

const sight = new Sight(new Scene()), rays = 4096, steps = 24;
sight.eye.set(0, 1, 0);
const wall = { x: 10, z: 0, r: 5, edges: [[10, 5, 10, -5, 6]], holes: [] };
sight.cells.set(0, [wall]);
const front = { min: {x: 20, z: -1}, max: {x: 21, y: 4, z: 1} };
const back = { min: {x: -21, z: -1}, max: {x: -20, y: 4, z: 1} };
for (const [from, to] of [[0,4096],[0,50],[4092,4096],[3800,4300],[1000,2200],[32,32],[256,4351]]) {
  sight.from = from; sight.to = to;
  sight.look();
  for (let ray = 0; ray < rays; ray++) {
    const watched = (ray - from + rays) % rays <= to - from;
    assert.equal(sight.high[ray * steps] === -Infinity, watched);
    assert.equal(sight.high[(ray + 1) * steps - 1] === Infinity, !watched);
  }
  assert(!sight.sees(front));
  assert.equal(sight.sees(back), (2048 - from + rays) % rays <= to - from);
}
wall.holes.push([[10, -2], [10, 2]]);
sight.from = 4080; sight.to = 4100; sight.look();
assert(sight.sees(front));
console.log('Visibility: full, narrow, wraparound, edge rays, wall and passage passed.');
