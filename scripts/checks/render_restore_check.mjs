// node scripts/checks/render_restore_check.mjs: a failed picture must give back everything it borrowed before the next call.
import { turns } from '../../src/engine/turns.js';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DrawList } from '../../src/engine/drawlist.js';
import { Finisher } from '../../src/engine/finish.js';
import { Shade } from '../../src/engine/shade.js';

const original = {}, scene = new THREE.Scene(), children = scene.children, moving = new THREE.Group();
const camera = new THREE.PerspectiveCamera(), light = new THREE.DirectionalLight(), sun = new THREE.Vector3(1, 1, 1).normalize();
scene.matrixWorldAutoUpdate = false;
scene.add(light, moving);
const list = new DrawList(scene, new Map(), { seen: 0, shadow: 1, nothing: 31 });
const clear = () => {};
const renderer = {
  clear, autoClear: true, shadowMap: { needsUpdate: false }, getPixelRatio: () => 1,
  target: original, getRenderTarget() { return this.target; }, setRenderTarget(t) { this.target = t; },
  initRenderTarget() {}, copyTextureToTexture() {}, render() {},
};
const shade = new Shade(renderer, scene, light, sun, moving);
light.shadow.map = { depthTexture: {} };
const at = { x: 1, y: 0, z: 0, stamp: 1 }, heading = new THREE.Vector3(0, 0, -1);
const fail = () => { throw new Error('broken picture'); };
function restored() {
  assert.equal(renderer.getRenderTarget(), original);
  assert.equal(renderer.clear, clear);
  assert.equal(renderer.autoClear, true);
  assert.equal(renderer.shadowMap.needsUpdate, false);
  assert.equal(scene.children, children);
  assert.equal(list.own, null);
  assert.equal(moving.visible, true);
}
for (const temporal of [false, true]) {
  const f = new Finisher(renderer, scene, camera, temporal);
  f.resize(320, 200);
  let ended = 0;
  f.timer = { end() { ended++; } }; f.ask = () => {};
  const before = camera.projectionMatrix.clone();
  renderer.render = () => { assert.equal(scene.children, list.list); fail(); };
  assert.throws(() => f.render(false), /broken picture/);
  assert.equal(ended, 1); assert.equal(f.frame, 0);
  assert.ok(camera.projectionMatrix.equals(before));
  restored();
}
// As src/main.js does: every frame begins with a new turn for heavy work
const frame = () => { turns.next(); shade.update(at, heading, false); };
renderer.render = () => { assert.equal(scene.children, list.casts); assert.equal(moving.visible, false); fail(); };
assert.throws(() => frame(), /broken picture/);
restored();
assert.ok(shade.stale);
renderer.render = () => { renderer.shadowMap.needsUpdate = false; };
renderer.copyTextureToTexture = fail;
assert.throws(() => frame(), /broken picture/);
restored(); assert.ok(shade.stale);
renderer.copyTextureToTexture = () => {};
renderer.render = s => { if (s === shade.alone) { assert.equal(renderer.autoClear, false); fail(); } renderer.shadowMap.needsUpdate = false; };
assert.throws(() => frame(), /broken picture/);
restored(); assert.ok(shade.stale);
{ // The card was lost: the copy of the shadows is made anew before anything is copied into it
  const made = [], { initRenderTarget, copyTextureToTexture } = renderer; let copies = 0;
  renderer.initRenderTarget = (t) => made.push(t); renderer.render = () => { renderer.shadowMap.needsUpdate = false; }; renderer.copyTextureToTexture = () => { copies++; assert.deepEqual(made, [shade.kept]); };
  shade.stale = false; shade.renew(); assert.ok(shade.stale); shade.update(at, heading, false); assert.ok(copies > 0); restored();
  Object.assign(renderer, { initRenderTarget, copyTextureToTexture }); shade.stale = true;
}
const added = new THREE.Group(); scene.add(added);
let full = 0, poses = 0;
renderer.render = s => {
  if (s === scene) { full++; assert.ok(s.children.includes(added)); }
  if (s === shade.alone) poses++;
  renderer.shadowMap.needsUpdate = false;
};
frame(); restored(); assert.equal(shade.stale, false);
frame(); restored();
at.stamp++; frame(); restored();
assert.equal(full, 1); assert.equal(poses, 2);
console.log('Restored after failures in MSAA, temporal, full shadows, copying and moving shadows. Redraw and reuse passed.');
