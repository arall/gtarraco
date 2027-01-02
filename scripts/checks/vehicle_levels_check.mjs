// node scripts/checks/vehicle_levels_check.mjs — every shape of cars, wheels and trains, near and far: sound numbers, the same size as the full one, fewer triangles, within its budget.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

registerHooks({ load(url, context, next) {
  if (!url.startsWith('file:') || url.includes('/node_modules/')) return next(url, context);
  const path = new URL(url); if (path.pathname.endsWith('.json')) return { format: 'module', source: `export default ${readFileSync(path, 'utf8')}`, shortCircuit: true };
  return path.pathname.includes('/src/') ? { format: 'module', source: readFileSync(path, 'utf8').replaceAll('import.meta.env', "({ BASE_URL: '/' })"), shortCircuit: true } : next(url, context);
} });
const pen = () => new Proxy({ getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), measureText: () => ({ width: 40 }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) }, { get: (t, k) => t[k] ?? (() => {}), set: () => true });
globalThis.window = globalThis.self = globalThis; globalThis.location = { search: '', hash: '' }; globalThis.document = { createElement: () => { const k = pen(); return { getContext: () => k }; } };
const load = (f) => import(`../../src/${f}`), read = (f) => JSON.parse(readFileSync(f)), { budgets } = read('scripts/checks/budgets.json');
await (await load('engine/tighten.js')).tightReady; await (await load('engine/lighter.js')).lighterReady; await load('city/railway.js');
for (const { name, years: [first, last] } of Object.values(read('public/cars/catalogue.json'))) {
  assert.match(name, /^[^()]+ [^()]+ (?:19|20)\d{2}$/);
  const year = Number(name.slice(-4));
  assert.ok(year >= first && year <= last && !/ (?:[IVX]+|\d{4}) \d{4}$/.test(name), name);
}
const { shape } = await load('street/rolling.js'), { SIZE } = await load('street/timetable.js'), { LEVELS, RIMS, kind, wheels } = await load('street/car.js'), { Rows } = await load('street/cars.js');
const count = (g) => (g.index ?? g.attributes.position).count / 3, box = (g) => { g.computeBoundingBox(); const { min, max } = g.boundingBox; return [min.x, min.y, min.z, max.x, max.y, max.z]; };
const sound = (name, g) => { const { position: p, normal } = g.attributes; assert.ok(count(g) > 0, `${name} is empty`); for (const a of [p, normal]) assert.ok(a.array.every(Number.isFinite), `${name} has points that are no numbers`); if (g.index) assert.ok(g.index.array.every((i) => i < p.count), `${name} asks for points it has not`); };
const alike = (name, a, b, most) => box(a).forEach((v, i) => assert.ok(Math.abs(v - box(b)[i]) < most, `${name}: side ${i} moves ${Math.abs(v - box(b)[i]).toFixed(2)} m`));
let looked = 0;
for (const id of Object.keys(SIZE)) { const near = shape(id), far = shape(id, true); for (const s of [near, far]) for (const k of ['skin', 'glass', 'inside']) if (s[k]) { sound(`${id} ${k}`, s[k]); looked++; } alike(id, near.skin, far.skin, 0.6); assert.ok(count(far.skin) < count(near.skin) * 0.55, id); assert.ok(count(far.skin) + (near.glass ? count(near.glass) : 0) <= budgets['train vehicle'].far, id); }
const rims = Object.fromEntries(Object.keys(RIMS).map((r) => [r, wheels(r)])), steps = ['own skin', 'near', 'light', 'far'];
for (const [r, list] of Object.entries(rims)) list.forEach((g, i) => { sound(`wheel ${r} ${i}`, g); looked++; if (i) assert.ok(count(g) < count(list[i - 1])); assert.ok(count(g) <= budgets.wheel[steps[i]], `wheel ${r} ${steps[i]}`); if (i) alike(`wheel ${r} ${i}`, list[0], g, 0.12); });
for (const [id, entry] of Object.entries({ ...read('public/cars/catalogue.json'), ...read('public/cars/service.json') })) { const k = kind(entry, 64), all = [k.body, ...k.levels]; all.forEach((g, i) => { sound(`${id} ${steps[i]}`, g); looked++; assert.ok(count(g) + 4 * count(rims[k.rim][i]) <= budgets['car with wheels'][steps[i]], `${id} ${steps[i]}`); if (i) alike(`${id} ${steps[i]}`, k.body, g, 0.15); }); }
// A car that stands where it changes level does not go to and fro
for (const at of LEVELS.to) { const c = {}; Rows.level(c, at - 1); let turned = 0, was = c.level; for (let i = 0; i < 400; i++) { const now = Rows.level(c, at + 0.9 * Math.sin(i)); if (now !== was) turned++; was = now; } assert.ok(turned <= 1, `${turned} changes at ${at} m`); }
console.log(`${looked} shapes sound, of the right size and within their budgets`);
// What the worker sends is what one makes here
{ const { openShapes, packShapes, shapes } = await load('street/car.js'), entry = read('public/cars/catalogue.json').seat_ibiza_3, a = shapes(entry), b = openShapes(structuredClone(packShapes(a))); a.forEach((g, i) => { assert.deepEqual(b[i].index.array, g.index.array); for (const n of Object.keys(g.attributes)) assert.deepEqual(b[i].attributes[n].array, g.attributes[n].array); }); assert.equal(b[0].attributes.position, b[3].attributes.position); }
