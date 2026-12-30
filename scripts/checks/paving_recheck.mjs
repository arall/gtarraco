// A pending program must be left alone. The others are requested together, once, under the lights of the town.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { askMissing } from '../../src/engine/shaders.js';

const materials = Array.from({ length: 20 }, () => new THREE.MeshStandardMaterial());
const camera = new THREE.PerspectiveCamera(), scene = new THREE.Scene(), previous = new THREE.WebGLRenderTarget(8, 8);
const live = new Set([0, 2, 4, 6, 10, 16, 18]);
const pending = { isReady() { assert.fail('waited for a pending program'); } };
const properties = new Map(materials.map((m, i) => [m, live.has(i) ? { currentProgram: pending } : {}]));
let target = previous, calls = 0, disposed = 0, fail = false;
const renderer = {
  properties, getRenderTarget: () => target, setRenderTarget: t => { target = t; },
  compile(group, eye, town) {
    calls++; assert.equal(eye, camera); assert.equal(town, scene);
    assert.equal(target.texture.type, THREE.HalfFloatType);
    target.addEventListener('dispose', () => disposed++);
    if (fail) throw Error('test interruption');
    assert.deepEqual(group.children.map(m => materials.indexOf(m.material)), [1, 3, 5, 7, 8, 9, 11, 12, 13, 14, 15, 17, 19]);
    for (const m of group.children) { assert.ok(m.receiveShadow); properties.get(m.material).currentProgram = pending; }
  },
};
const submit = () => askMissing(renderer, scene, camera, materials);
assert.equal(submit(), 13); assert.equal(submit(), 0);
assert.equal(calls, 1); assert.equal(target, previous); assert.equal(disposed, 1);
fail = true; properties.get(materials[11]).currentProgram = null;
assert.throws(submit, /test interruption/);
assert.equal(target, previous); assert.equal(disposed, 2);
console.log('Requested 13 missing programs, left 7 assigned materials alone, no duplicate requests, target restored after failure.');
