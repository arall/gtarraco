// Compressed scans: the grey shown first, the place of each layer in every size, and that a picture of another size is refused.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

registerHooks({ load(url, c, next) { return url.includes('/src/') ? { format: 'module', shortCircuit: true, source: readFileSync(new URL(url), 'utf8').replaceAll('import.meta.env.BASE_URL', "'/'") } : next(url, c); } });
const { greyLayers, packs, packScans, putLayer } = await import('../../src/city/packed_scans.js');

packScans({ extensions: { has: () => false } }); assert.equal(packs(), false, 'without the format the JPEG stays');
packScans({ extensions: { has: (n) => n === 'WEBGL_compressed_texture_s3tc' } }); assert.equal(packs(), true);

const t = greyLayers(16, 3), blocks = [16, 4, 1, 1, 1];
assert.deepEqual(t.mipmaps.map((m) => m.data.length), blocks.map((n) => n * 8 * 3));
const five = (v) => v * 255 / 31, six = (v) => v * 255 / 63, colour = (v) => [five(v >> 11), six(v >> 5 & 63), five(v & 31)];
for (const { data } of t.mipmaps) for (let n = 0; n < data.length; n += 8) {
  const a = data[n] | data[n + 1] << 8, b = data[n + 2] | data[n + 3] << 8; assert.ok(a < b, 'index 2 is the middle of the two only in this order');
  assert.deepEqual([...data.subarray(n + 4, n + 8)], [0xaa, 0xaa, 0xaa, 0xaa]); colour(a).forEach((v, i) => assert.ok(Math.abs((v + colour(b)[i]) / 2 - 127.5) < 1));
}
const one = blocks.map((n, k) => ({ data: new Uint8Array(n * 8).fill(k + 1) })), grey = t.mipmaps.map((m) => m.data.slice());
putLayer(t, 1, one);
t.mipmaps.forEach(({ data }, k) => { const long = blocks[k] * 8; assert.deepEqual(data.subarray(0, long), grey[k].subarray(0, long)); assert.deepEqual(data.subarray(long, 2 * long), one[k].data); assert.deepEqual(data.subarray(2 * long), grey[k].subarray(2 * long)); });
assert.throws(() => putLayer(t, 0, one.slice(1))); assert.throws(() => putLayer(t, 0, one.map(({ data }) => ({ data: data.subarray(1) }))));
console.log('Compressed scans: first grey, places of the layers and refusals passed.');
