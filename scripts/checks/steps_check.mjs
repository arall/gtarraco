// node scripts/checks/steps_check.mjs: who has not moved stands as before without asking the ground, and as soon as anything changes he asks; far things are measured again after every metre.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

registerHooks({ load(url, context, next) {
  if (!url.startsWith('file:') || url.includes('/node_modules/') || !url.includes('/src/')) return next(url, context);
  const path = new URL(url), source = readFileSync(path, 'utf8');
  return { format: 'module', source: path.pathname.endsWith('.json') ? `export default ${source}` : source.replaceAll('import.meta.env', "({ BASE_URL: '/' })"), shortCircuit: true };
} });
globalThis.window = globalThis.self = globalThis; globalThis.location = { search: '', hash: '' };
const { Cars } = await import('../../src/street/cars.js'), { steps } = await import('../../src/engine/steps.js');

let asked = 0; const hill = (x, z) => { asked++; return 0.08 * x + 0.3 * Math.sin(z / 7); }, ground = { top: hill };
const stand = (c) => Cars.prototype.stand.call({ ground }, c), pose = ({ y, pitch, roll }) => [y, pitch, roll], fresh = ({ x, z, yaw, bus }) => pose(stand({ x, z, yaw, bus }));
const c = { x: 3, z: 9, yaw: 0.4 }; stand(c); asked = 0;
for (let i = 0; i < 5; i++) { c.y += 0.2; c.pitch = c.roll = 9; stand(c); } assert.equal(asked, 0); assert.deepEqual(pose(c), fresh(c));
for (const [k, v] of [['x', 4], ['z', 30], ['yaw', 2]]) { c[k] = v; stand(c); assert.deepEqual(pose(c), fresh(c), k); }
ground.top = (x, z) => hill(x, z) + 1; stand(c); assert.deepEqual(pose(c), fresh(c), 'another ground');

const gone = steps(), p = { x: 0, y: 0, z: 0 }; let told = 0; assert.ok(gone(p)); assert.ok(!gone(p));
for (let i = 1; i <= 1000; i++) { p.x = i * 0.1; if (gone(p)) told++; } assert.ok(told >= 90 && told <= 100, `${told}`);
p.y += 1; assert.ok(gone(p)); p.x = 1e4; assert.ok(gone(p));
console.log('steps ok');
