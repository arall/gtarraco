import assert from 'node:assert/strict';
import * as THREE from 'three';
import { preparePaving } from '../../src/engine/shaders.js';

const canvas = new EventTarget(), camera = new THREE.PerspectiveCamera(), scene = new THREE.Scene();
const materials = Array.from({length: 4}, () => new THREE.MeshStandardMaterial());
const properties = new Map(materials.map(m => [m, {}])), calls = [];
let target = null, lost = true, available = false;
const renderer = {
  domElement: canvas, properties,
  getContext: () => ({ isContextLost: () => lost }),
  extensions: { has() { assert(!lost); return available; } },
  getRenderTarget: () => target, setRenderTarget(t) { target = t; },
  compile(group, eye, town) {
    assert.equal(eye, camera); assert.equal(town, scene); assert.ok(target);
    calls.push(group.children.map(m => materials.indexOf(m.material)));
    for (const m of group.children) properties.get(m.material).currentProgram = {};
  },
};
canvas.addEventListener('webglcontextrestored', () => { lost = false; });
const restored = () => canvas.dispatchEvent(new Event('webglcontextrestored'));
const stop = preparePaving(renderer, scene, camera, materials);
restored(); assert.equal(calls.length, 0);
available = true; restored(); restored();
assert.deepEqual(calls, [[0,1,2,3]]);
properties.set(materials[2], {}); restored();
assert.deepEqual(calls[1], [2]);
stop(); properties.set(materials[1], {}); restored();
assert.equal(calls.length, 2);
preparePaving(renderer, scene, camera, materials)();
assert.deepEqual(calls[2], [1]); assert.equal(target, null);
console.log('Startup: context recovery, missing-only submission, cleanup and normal startup passed.');
