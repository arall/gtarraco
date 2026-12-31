// The bicycle of the player: within its triangles, as large as it is, and wheels, crank, pedals, bar and lean still turn.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Bike } from '../../src/street/bike.js';

const b = new Bike(); let triangles = 0; b.group.updateMatrixWorld(true); b.group.traverse((o) => { if (o.isMesh) triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; });
assert.ok(triangles <= 8000, `${triangles} triangles`);
const box = new THREE.Box3().setFromObject(b.group, true), size = box.getSize(new THREE.Vector3());
for (const [k, wanted] of [['x', 0.728], ['y', 1.108], ['z', 1.738]]) assert.ok(Math.abs(size[k] - wanted) < 0.006, `${k} ${size[k].toFixed(4)} m`);
assert.ok(Math.abs(box.min.y) < 0.003, 'it stands on the ground');
b.pose(1.7, 0.8, 0.3, 0.1); assert.ok(Math.abs(b.rear.rotation.x + 5) < 1e-9); assert.ok(Math.abs(b.front.rotation.x + 5) < 1e-9); assert.equal(b.crank.rotation.x, -0.8); assert.equal(b.bar.rotation.y, 0.3); assert.equal(b.lean.rotation.z, 0.1);
for (const p of b.pedals) { const up = new THREE.Vector3(0, 1, 0).transformDirection(p.matrixWorld), lean = new THREE.Vector3(0, 1, 0).transformDirection(b.lean.matrixWorld); assert.ok(up.distanceTo(lean) < 1e-6, 'the pedals stay level'); }
console.log(`Bicycle: ${triangles} triangles, ${size.toArray().map((v) => v.toFixed(3)).join(' x ')} m, its parts turn.`);
