import assert from 'node:assert/strict';
import { DataTexture } from 'three';
import { releasePaint } from '../../src/engine/car_paint.js';

const source = Uint8Array.of(14, 128, 90, 0, 7, 37, 119, 255);
const texture = new DataTexture(source, 2, 1);
let calls = 0;
releasePaint(texture, () => { calls++; return source.slice(); });
assert.equal(texture.image.data, source);
assert.equal(calls, 0);
for (let cycle = 1; cycle <= 3; cycle++) {
  texture.onUpdate(texture);
  assert.equal(texture.image.width, 2);
  assert.equal(texture.image.height, 1);
  assert.equal(calls, cycle - 1);
  const restored = texture.image.data;
  assert.notEqual(source, restored);
  assert.deepEqual(restored, source);
  assert.equal(texture.image.data, restored);
  assert.equal(calls, cycle);
}
console.log('Car body paint: first upload and three lazy reloads passed.');
