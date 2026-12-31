// node scripts/checks/containers_check.mjs: rows of containers lie on level, sloping, bent and kerbed streets, each container by itself; without the game. In the whole town: containers_city.mjs.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ROWS, layRow } from '../../src/city/containers.js';

/** The foot of every container against the ground, all round: most in the air, most sunk. */
export function gaps(row, top) {
  let air = 0, sunk = 0;
  for (const { matrix, wide } of row.cans) { const m = new THREE.Matrix4().fromArray(matrix), h = wide / 2 - 0.03; for (let i = -8; i <= 8; i++) for (const [a, b] of [[i / 8, -1], [i / 8, 1], [-1, i / 8], [1, i / 8]]) { const p = new THREE.Vector3(a * h, 0.03, b * 0.74).applyMatrix4(m), d = p.y - top(p.x, p.z); air = Math.max(air, d); sunk = Math.max(sunk, -d); } }
  return { air, sunk };
}
const lay = (top, turn = 0.7, kind = 'recycling', free) => layRow(kind, 3, 5, turn, { top }, free);
for (const kind of Object.keys(ROWS)) for (const turn of [0, 0.7, -2.4]) for (const [name, top] of Object.entries({ level: () => 4, slope: (x, z) => 0.12 * x - 0.08 * z, crest: (x) => -0.004 * x * x, hollow: (x, z) => 0.003 * (x * x + z * z) })) {
  const row = lay(top, turn, kind), { air, sunk } = gaps(row, top); assert.ok(row.well && row.moved === 0, `${name}: stays`); assert.ok(air < 0.03 && sunk < 0.05, `${kind} ${name}: ${air.toFixed(3)} in the air, ${sunk.toFixed(3)} sunk`);
  assert.equal(row.cans.length, ROWS[kind].length - 1);
  for (const { matrix } of row.cans) { const m = new THREE.Matrix4().fromArray(matrix); assert.ok(Math.abs(m.determinant() - 1) < 1e-9, 'neither stretched nor mirrored'); }
}
// A kerb of 13 cm under the back of the row, which looks to +z
const kerb = (at) => (x, z) => (z < at ? 0.13 : 0), good = (row, top) => { const { air, sunk } = gaps(row, top); return air < 0.03 && sunk < 0.05; };
let top = kerb(4.6), row = lay(top, 0); assert.ok(row.well && row.moved > 0 && row.moved <= 0.6 && good(row, top), 'forward off a kerb that is just behind');
top = kerb(5.5); row = lay(top, 0); assert.ok(row.well && row.moved < 0 && good(row, top), 'back onto the pavement');
row = lay(top, 0, 'recycling', (x, z) => z > 4); assert.ok(!row.well && row.cans.every(({ ring }) => ring.every(([, z]) => z > 4)), 'not into what stands behind');
top = (x) => 0.5 * x; row = lay(top, 0); assert.ok(!row.well && good(row, top), 'a bank is told of, and it lies on it all the same');
console.log('Containers: level, sloping, bent and kerbed streets, every row lies on the ground.');
