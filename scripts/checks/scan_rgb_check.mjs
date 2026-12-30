// Synthetic pixels only. Use a tiny odd width to test packing and layer boundaries.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';

registerHooks({ load(url, ctx, next) {
  if (!url.includes('/src/city/surfaces.js?')) return next(url, ctx);
  const mobile = url.endsWith('?phone');
  const source = readFileSync(new URL(url), 'utf8')
    .replace('phone ? 512 : 1024', '5').replace('phone ? 4 : 3', mobile ? '4' : '3')
    .replaceAll('import.meta.env.BASE_URL', "'/'");
  return { format: 'module', shortCircuit: true, source };
} });
const requests = [];
globalThis.fetch = async url => { requests.push(url); return { ok: true, blob: async () => url }; };
globalThis.createImageBitmap = async url => ({ url, close() {} });
const names = ['ground/tar', 'fronts/fine', 'stone'];
const pixels = (i, p) => [i * 80 + p, 255 - p, (p * 13 + i) % 256, 255];
globalThis.document = { createElement() {
  let layer;
  return { getContext: () => ({
    drawImage(image) { layer = names.findIndex(n => image.url.startsWith(`/tex/${n}_`)); },
    getImageData() { return { data: new Uint8ClampedArray(Array.from({ length: 25 }, (_, p) => pixels(layer, p)).flat()) }; },
  }) };
} };
for (const [mode, channels] of [['desktop', 3], ['phone', 4]]) {
  const { stack, scansReady } = await import(`../../src/city/surfaces.js?${mode}`);
  const prior = requests.length, maps = ['c', 'n'].map(part => stack(names, part));
  assert.equal(stack(names, 'c'), maps[0]);
  assert.equal(requests.length, prior);
  for (const [k, t] of maps.entries()) {
    assert.equal(t.format, channels === 3 ? THREE.RGBFormat : THREE.RGBAFormat);
    assert.equal(t.internalFormat, channels === 3 ? 'RGB8' : null);
    assert.equal(t.unpackAlignment, 1);
    assert.equal(t.image.data.byteLength, channels * 75);
    for (let i = 0; i < 75; i++) {
      const fill = k ? [128, 128, i >= 25 && i < 50 ? 128 : 245, 255] : [127,127,127,255];
      assert.deepEqual([...t.image.data.subarray(i*channels, (i+1)*channels)], fill.slice(0,channels));
    }
    t.onUpdate();
  }
  await scansReady();
  assert.equal(requests.length - prior, 6);
  for (const t of maps) {
    assert.deepEqual([...t.layerUpdates], [0,1,2]);
    assert.deepEqual([...t.image.data], Array.from({length:75}, (_,i) => pixels(Math.floor(i/25),i%25).slice(0,channels)).flat());
  }
  if (mode === 'phone') continue;   // there the page is loaded anew when the card has lost its pictures
  // On the card, then lost and asked for again, three times
  const exact = Array.from({ length: 75 }, (_, i) => pixels(Math.floor(i / 25), i % 25).slice(0, channels)).flat(), [t] = maps;
  for (let cycle = 0; cycle < 3; cycle++) {
    const asked = requests.length, whole = t.image.data; assert.equal(requests.length, asked, 'reading what is still here fetches nothing');
    t.clearLayerUpdates(); t.onUpdate(); assert.equal(requests.length, asked, 'nothing is fetched before somebody asks');
    const again = t.image.data; assert.notEqual(again, whole); assert.equal(t.image.data, again); assert.deepEqual([...again.subarray(0, 3)], [127, 127, 127]);
    t.onUpdate(); assert.equal(t.image.data, again, 'the means are kept until the scans are here');
    await scansReady(); assert.equal(requests.length - asked, names.length); assert.deepEqual([...t.image.data], exact); assert.deepEqual([...t.layerUpdates], [0, 1, 2]);
  }
}
console.log('RGB and RGBA: initial colours, cache, exact scan bytes, layer updates, release and three returns passed.');
