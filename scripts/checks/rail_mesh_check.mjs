// node scripts/checks/rail_mesh_check.mjs: compare the expanded triangles of level and twisted railway quads.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { railMesh } from '../../src/city/railway.js';

function check(heights, painted, indexed, slope = 1) {
  const pos = [], col = [], colors = [];
  for (const [i, h] of heights.entries()) {
    const a = [i, 0, 0], b = [i + 1, slope, 0], c = [i + 1, slope, 1], d = [i, h, 1];
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    if (painted) {
      const tint = [0.31, i / heights.length, 0.23]; col.push(...tint);
      for (let k = 0; k < 6; k++) colors.push(...tint);
    }
  }
  const before = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (painted) before.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  before.computeVertexNormals(); before.computeBoundingSphere();
  const after = railMesh(pos, col), expanded = after.index ? after.toNonIndexed() : after;
  assert.equal(after.index?.array.constructor, indexed);
  assert.deepEqual(after.boundingSphere, before.boundingSphere);
  assert.deepEqual(Object.keys(expanded.attributes).sort(), Object.keys(before.attributes).sort());
  for (const [name, a] of Object.entries(before.attributes)) {
    const result = expanded.attributes[name];
    assert.equal(a.count, result.count);
    assert.ok(Buffer.from(a.array.buffer).equals(Buffer.from(result.array.buffer)), name);
  }
}
for (const painted of [false, true]) {
  // On a level quad three.js gives one triangle +0 and the other -0. Keep both encodings.
  check([0], painted, undefined, 0);
  check([0], painted, Uint16Array);
  check([1, -1, 1e-7], painted, undefined);
  check([0, 1, 0, -0.05, 0], painted, Uint16Array);
}
check(Array(16384).fill(0), true, Uint32Array);
console.log('9 railway cases: same expanded triangle bytes and bounds, including signed zero and 65536 distinct points.');
