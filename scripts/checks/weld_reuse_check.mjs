// node scripts/checks/weld_reuse_check.mjs [reference-tighten.js] — synthetic geometry only.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { tighten, tightReady } from '../../src/engine/tighten.js';

const reference = process.argv[2] && await import(pathToFileURL(process.argv[2]));
await Promise.all([tightReady, reference?.tightReady]);

function make(count, indexed, copies) {
  const g = new THREE.BufferGeometry();
  // Subarrays: both ends of the backing store are outside the submitted geometry.
  const p = new Float32Array(count * 3 + 8).subarray(4, 4 + count * 3);
  const c = new Uint8Array(count * 4);
  for (let i = 0; i < count; i++) {
    const k = copies ? i % 6 : i;
    p[3 * i] = Math.floor(k / 3); p[3 * i + 1] = k % 3 === 1 ? 1 : 0; p[3 * i + 2] = k % 3 === 2 ? 1 : 0;
    c[4 * i] = k % 251; c[4 * i + 3] = 255;
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.BufferAttribute(c, 4, true));
  if (indexed) g.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: count }, (_, i) => count - 1 - i), 1));
  return g;
}

function snapshot(g) {
  return [g.index, ...Object.values(g.attributes)].map(a => a && [a.itemSize, a.normalized, a.array.slice()]);
}

const saved = [];
let triangles = 0;
for (const n of [6, 33, 12, 65535, 65538, 9, 48]) for (const indexed of [true, false]) {
  const copies = n === 12 || n === 48;
  const g = make(n, indexed, copies), input = Object.values(g.attributes).map(a => a.array);
  if (g.index) input.push(g.index.array);
  assert.ok(tighten(g));
  assert.equal(g.index.count, n);
  assert.equal(g.index.array.constructor, n < 65536 ? Uint16Array : Uint32Array);
  assert.equal(g.attributes.position.count, copies ? 6 : n);
  assert.ok(g.attributes.color.normalized);
  assert.equal(g.index.array.buffer.byteLength, g.index.array.byteLength);
  if (reference) {
    const other = make(n, indexed, copies);
    assert.ok(reference.tighten(other));
    assert.deepEqual(snapshot(g), snapshot(other));
  }
  for (const a of input) a.fill(0);
  // All triangles keep the same winding, attributes and multiplicity, even when reordered.
  const hits = new Uint8Array((copies ? 6 : n) / 3);
  for (let t = 0; t < n; t += 3) {
    const x = g.attributes.position.getX(g.index.getX(t));
    assert.ok(x >= 0 && x < hits.length); hits[x]++;
    for (let j = 0; j < 3; j++) {
      const i = g.index.getX(t + j), k = indexed ? 2 - j : j;
      assert.equal(g.attributes.position.getX(i), x);
      assert.equal(g.attributes.position.getY(i), Number(k === 1));
      assert.equal(g.attributes.position.getZ(i), Number(k === 2));
      assert.equal(g.attributes.color.array[4 * i], (3 * x + k) % 251);
    }
  }
  assert.ok(hits.every(v => v === (copies ? n / 6 : 1)));
  triangles += n / 3; saved.push([g, snapshot(g)]);
}

// A failed conversion must leave the original arrays intact, even if welding already ran.
const invalid = [make(7, false), make(9, true), make(6, false), make(12, true)];
invalid[1].setDrawRange(0, 3);
invalid[2].getAttribute('color').setUsage(THREE.DynamicDrawUsage);
invalid[3].setAttribute('uv', new THREE.BufferAttribute(new Uint8Array(24), 2));
for (const g of invalid) {
  const before = snapshot(g); assert.equal(tighten(g), false); assert.deepEqual(snapshot(g), before);
}
for (const [g, before] of saved) assert.deepEqual(snapshot(g), before);
console.log(JSON.stringify({ meshes: saved.length, triangles, declined: invalid.length, compared: !!reference }));
