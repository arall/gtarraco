// node scripts/checks/porch_reads_check.mjs: only the part of the street that is read is measured before a porch (`readsOf`). Builds every described wall that has one and fails if it reads a spot that was not asked for.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

if (!existsSync('local/fronts.json')) { console.log('no described fronts here: local/fronts.json is made by npm run fronts'); process.exit(0); }
registerHooks({ load(url, context, next) {
  if (!url.startsWith('file:') || url.includes('/node_modules/') || !url.includes('/src/')) return next(url, context);
  const path = new URL(url), source = readFileSync(path, 'utf8');
  return { format: 'module', source: path.pathname.endsWith('.json') ? `export default ${source}` : source.replaceAll('import.meta.env', "({ BASE_URL: '/' })"), shortCircuit: true };
} });
globalThis.window = globalThis.self = globalThis; globalThis.location = { search: '', hash: '' };
// Words are not looked at: a pen that draws nothing will do
const wide = (s) => 40 * String(s).length, pen = () => new Proxy({ getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), measureText: (s) => ({ width: wide(s), actualBoundingBoxAscent: 30, actualBoundingBoxDescent: 8, actualBoundingBoxLeft: 0, actualBoundingBoxRight: wide(s) }), createLinearGradient: () => ({ addColorStop() {} }) }, { get: (t, k) => t[k] ?? (() => {}), set: () => true });
globalThis.document = { createElement: () => { const k = pen(); return { width: 0, height: 0, getContext: () => k }; } };
globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; this.k = pen(); } getContext() { return this.k; } };
globalThis.fetch = async (url) => { const name = String(url).replace(/^\//, ''); try { return new Response(readFileSync(name.startsWith('local/') ? name : `public/${name}`)); } catch { return new Response('', { status: 404 }); } };
const { readsOf, streetOf } = await import('../../src/fronts/floors.js'), { loadParts } = await import('../../src/fronts/core.js'), { make } = await import('../../src/fronts/make.js'); await loadParts();

const all = JSON.parse(readFileSync('local/fronts.json')), specs = all.walls ?? all, city = JSON.parse(readFileSync('local/city.json')), ground = { top: () => 12, at: () => 12 };
let walls = 0, spots = 0, read = 0, measured = 0;
for (const b of city.buildings) for (let r = b.r[0], n = r.length / 2, i = 0; i < n && !b.gone; i++) {
  const key = `${b.id}_${i}`, spec = specs[key]; if (!spec?.sections?.some((c) => c.ground?.some((g) => g.kind === 'porch'))) continue;
  const j = (i + 1) % n, left = [r[2 * j], r[2 * j + 1]], right = [r[2 * i], r[2 * i + 1]], street = streetOf(spec, left, right, 12, ground), asked = readsOf(spec, left, right), seen = new Set(), { x0, o0, step, nx, h } = street;
  street.h = new Proxy(h, { get(t, k) { if (typeof k === 'string' && /^\d+$/.test(k)) seen.add(+k); return t[k]; } });
  for (const [fine, mid] of [[true, false], [true, true], [false, false]]) await make([{ spec, left, right, foot: 12, street }], fine, mid);
  for (let k = 0; k < h.length; k++) { const known = asked(x0 + (k % nx) * step, o0 + Math.floor(k / nx) * step); if (known) measured++; if (seen.has(k)) { read++; assert.ok(known, `${key} reads ${x0 + (k % nx) * step}, ${o0 + Math.floor(k / nx) * step}, which was not measured`); } }
  walls++; spots += h.length;
}
assert.ok(walls > 100 && read > 1000, `${walls} walls and ${read} spots: too few to tell anything`);
console.log(`${walls} walls with a porch: ${measured} of ${spots} spots measured, ${read} read, none missing`);
