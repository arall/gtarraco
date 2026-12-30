// node scripts/checks/preload_check.mjs — no browser or graphics card needed.
import assert from 'node:assert/strict';
import { onApproach } from '../../src/engine/preload.js';

const maps = Array.from({ length: 18 }, () => ({})), sent = [];
const renderer = { initTexture: texture => sent.push(texture) };
const near = { x: 3, z: 5 }, edge = { x: 3, z: -67 }, far = { x: -69, z: 6 };
const next = onApproach(renderer, [3, 5], 72, [...maps, ...maps]);
assert.equal(next(far), true);
assert.equal(sent.length, 0);
assert.equal(next(edge), true);
assert.equal(next(far), true);
assert.equal(sent.length, 1);
for (let i = 2; i <= maps.length; i++) {
  assert.equal(next(near), i < maps.length);
  assert.equal(sent.length, i);
}
assert.equal(next(near), false);
assert.equal(sent.length, maps.length);
assert.ok(maps.every(m => sent.includes(m)));
assert.equal(onApproach(renderer, [3, 5], 72, [])(near), false);
const retry = onApproach(renderer, [3, 5], 72, [maps[0]]);
const send = renderer.initTexture;
renderer.initTexture = () => { throw Error('interrupted'); };
assert.throws(() => retry(near), /interrupted/);
renderer.initTexture = send;
assert.equal(retry(near), false);
assert.equal(sent.at(-1), maps[0]);
console.log('18 unique maps, one per frame; approach, departure, return, empty list and interruption passed');
