// node scripts/checks/ground_stack_check.mjs — tiny synthetic layers, no game or browser.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';

// Keep the texture allocation small and substitute the base URL that Vite normally provides.
registerHooks({ load(url, ctx, next) {
  if (!url.endsWith('/src/city/surfaces.js')) return next(url, ctx);
  const source = readFileSync(new URL(url), 'utf8').replace('phone ? 512 : 1024', '4').replaceAll('import.meta.env.BASE_URL', "'/'");
  return { format: 'module', shortCircuit: true, source };
} });
const { stack, GROUND_SCANS, scansReady } = await import('../../src/city/surfaces.js');
const layers = ['tar', 'grain', 'pebble', 'grass', 'soil'].map(name => 'ground/' + name);
assert.deepEqual(GROUND_SCANS, layers);
const requests = new Set();
globalThis.fetch = async url => {
  assert.ok(!requests.has(url)); requests.add(url);
  return { ok: true, blob: async () => url };
};
globalThis.createImageBitmap = async url => ({ url, close() {} });
globalThis.document = { createElement() {
  let value;
  return { getContext: () => ({
    drawImage({ url }) { value = layers.findIndex(n => url.startsWith(`/tex/${n}_`)) + (url.endsWith('_c.jpg') ? 1 : 10); },
    getImageData: () => ({ data: new Uint8Array(4 * 4 * 4).fill(value) }),
  }) };
} };
const colour = stack(GROUND_SCANS, 'c'), normal = stack(GROUND_SCANS, 'n');
assert.notEqual(colour, normal);
assert.equal(stack(layers, 'c'), colour); assert.equal(stack(layers, 'n'), normal);
assert.equal(requests.size, 0);
colour.onUpdate(); normal.onUpdate();
await scansReady();
assert.equal(requests.size, 10);
for (const [texture, base] of [[colour, 1], [normal, 10]]) {
  const { width, height, depth, data } = texture.image;
  assert.deepEqual([width, height, depth], [4, 4, 5]);
  assert.deepEqual([...texture.layerUpdates], [0, 1, 2, 3, 4]);
  const stride = width * height * 3;
  assert.equal(data.length, stride * depth);
  for (let i = 0; i < depth; i++) assert.ok(data.subarray(stride * i, stride * (i + 1)).every(v => v === base + i));
}
console.log('Two shared textures, 10 unique requests, layer order, deferred loads and partial updates passed.');
