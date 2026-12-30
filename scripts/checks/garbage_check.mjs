// node --expose-gc scripts/checks/garbage_check.mjs [OUT.json] [OTHER.json]
// Lays the paving of the whole town and makes the fronts by rule without a browser, tile by tile, with the real surveys, ground and porches: garbage and time a tile, and a hash
// of every attribute and index. With OTHER, a file written before, it tells whether any tile differs. Needs `npm run fronts` and python3 with Pillow.
// SRC=folder takes the modules of another copy of the project, FEW=20 stops after so many places, GC=1 collects before every tile: slow, but only so
// are the typed lists counted right. TIMES=1 tells the times too: on a quiet machine. The last line is what stays in memory when all has been laid.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { getHeapStatistics } from 'node:v8';

const [out, other] = process.argv.slice(2), root = resolve(process.env.SRC || '.'), FEW = +process.env.FEW || Infinity, collect = process.env.GC ? globalThis.gc : () => {};
if (!collect) throw new Error('GC=1 needs --expose-gc');

// ---------------------------------------------------------------- what the modules expect of Vite and of a browser
const ENV = JSON.stringify({ BASE_URL: '/', DEV: false, PROD: true, MODE: 'open' });
registerHooks({ load(url, context, next) {
  if (!url.startsWith('file:') || url.includes('/node_modules/')) return next(url, context);
  const path = new URL(url);
  if (path.pathname.endsWith('.json')) return { format: 'module', source: `export default ${readFileSync(path, 'utf8')}`, shortCircuit: true };
  if (!path.pathname.includes('/src/')) return next(url, context);
  return { format: 'module', source: readFileSync(path, 'utf8').replaceAll('import.meta.env', `(${ENV})`), shortCircuit: true };
} });
globalThis.self = globalThis; globalThis.location = { search: '', hash: '', href: 'http://localhost/' }; globalThis.window = globalThis;
globalThis.fetch = async (url) => { const name = String(url).replace(/^\//, ''); try { return new Response(readFileSync(join(root, name.startsWith('local/') ? '' : 'public', name))); } catch { return new Response('', { status: 404 }); } };
globalThis.createImageBitmap = async (blob) => {
  const r = spawnSync('python3', ['-c', 'import sys,io;from PIL import Image;i=Image.open(io.BytesIO(sys.stdin.buffer.read())).convert("RGBA");sys.stdout.buffer.write(i.width.to_bytes(4,"little")+i.height.to_bytes(4,"little")+i.tobytes())'], { input: Buffer.from(await blob.arrayBuffer()), maxBuffer: 1 << 30 });
  if (r.status) throw new Error(r.stderr.toString());
  return { width: r.stdout.readUInt32LE(0), height: r.stdout.readUInt32LE(4), data: new Uint8ClampedArray(r.stdout.subarray(8)), close() {} };
};
const pen = () => { let image; return new Proxy({ drawImage: (i) => { image = i; }, getImageData: (x, y, w, h) => ({ data: image?.data ?? new Uint8ClampedArray(w * h * 4) }), measureText: () => ({ width: 1 }) }, { get: (t, k) => t[k] ?? (() => {}), set: () => true }); };
globalThis.document = { createElement: () => { const k = pen(); return { width: 0, height: 0, getContext: () => k }; } };
globalThis.Worker = class { postMessage() {} terminate() {} };   // the picture of the clearing is not what is looked at here
const clock = performance.now.bind(performance);

// ---------------------------------------------------------------- the ground as src/main.js prepares it, in the same order
const load = (name) => import(pathToFileURL(join(root, 'src', name))), base = '/city/', file = (name, kind) => fetch(base + name).then((r) => r[kind]());
const { Ground } = await load('city/ground.js'), { loadFacades } = await load('city/facades.js'), { loadAmphitheatre, prepare } = await load('landmarks/amphitheatre.js'), { clearCircus } = await load('landmarks/circus_head.js');
const { loadBalco, prepareBalco } = await load('landmarks/balco.js'), { loadPalmeres, preparePalmeres } = await load('landmarks/palmeres.js'), { loadFerrers, prepareFerrers } = await load('landmarks/ferrers.js'), { loadPrim, preparePrim } = await load('landmarks/prim.js');
const { loadRailway, prepareRailway } = await load('city/railway.js'), walls = await load('landmarks/walls.js'), { prepareAugust } = await load('landmarks/august.js'), { levelSteps } = await load('landmarks/cathedral.js');
const { porchFloors } = await load('fronts/floors.js'), { marketCut } = await load('landmarks/market_ramp.js'), { makePaving } = await load('city/paving.js'), { default: names } = await load('city/pavings.json');
const photos = await loadFacades(); if (!photos?.relief?.fronts) throw new Error('no fronts: npm run fronts');
const { city } = photos, street = await file('street.json', 'json'), things = await file('furniture.json', 'json'), surveys = await Promise.all(names.map((n) => file(`ground/${n}.json`, 'json')));
const ground = new Ground(city.grid, await file('ground.bin', 'arrayBuffer'));
ground.houses(await file('ground_houses.bin', 'arrayBuffer')); ground.raise(await createImageBitmap(await file('step.webp', 'blob')));
const balco = await loadBalco(), palmeres = await loadPalmeres(), ferrers = await loadFerrers(), prim = await loadPrim();
prepare(await loadAmphitheatre(base), city, ground); clearCircus(city, ground, await file('circus.json', 'json'), photos, things);
prepareBalco(balco, city, ground, street); prepareRailway(await loadRailway(), city, ground, balco.shore, things); preparePalmeres(palmeres, city, ground, street, balco, things);
walls.prepareWalls(await walls.loadWalls(), city, ground, things, photos); prepareFerrers(ferrers, ground, things); preparePrim(prim, ground, city); prepareAugust(city);
surveys.push(balco, palmeres, ferrers, prim); levelSteps(ground, surveys, things, city);
const paving = await makePaving(surveys, ground, [...porchFloors(photos.relief.fronts, city, ground), ...palmeres.site.cuts, marketCut]);

// ---------------------------------------------------------------- lay it all
// While the clock stands still the paving finishes what it began: one stretch from afar and one tile a call.
performance.now = () => 0;
const THREE = await import(pathToFileURL(join(root, 'node_modules/three/build/three.module.js'))), TILE = 32, eye = { position: new THREE.Vector3() }, bytes = () => getHeapStatistics().total_allocated_bytes;
let come = []; paving.userData.changed = (m) => { if (m) come.push(m); };
const hash = (list) => { const h = createHash('sha256'); for (const m of list) { const g = m.geometry; for (const [k, a] of [...Object.entries(g.attributes), ['index', g.index]]) if (a) h.update(`${k},${a.itemSize},${a.normalized},${a.array.constructor.name},${a.count};`).update(new Uint8Array(a.array.buffer, a.array.byteOffset, a.array.byteLength)); h.update(m.userData.looks.map((q) => paving.userData.materials.indexOf(q)).join()); } return h.digest('hex'); };
const rows = { far: [], near: [] };
const step = (kind) => {
  come = []; collect();
  const lists = process.memoryUsage().arrayBuffers, heap = bytes(), t0 = clock();
  paving.userData.update(eye);
  const ms = clock() - t0, made = bytes() - heap, typed = process.memoryUsage().arrayBuffers - lists;
  if (come.length) rows[kind].push({ ms, heap: made, typed, meshes: come.length, points: come.reduce((n, m) => n + m.geometry.attributes.position.count, 0), hash: hash(come) });
  return come.length;
};
const spots = new Map();
for (const d of surveys) for (const p of [...d.outline.map((q) => q[0]), ...d.areas.map((q) => q.p[0])]) {
  const [xs, zs] = [0, 1].map((i) => p.map((q) => q[i]));
  for (let i = Math.floor(Math.min(...xs) / TILE); i <= Math.floor(Math.max(...xs) / TILE); i++) for (let j = Math.floor(Math.min(...zs) / TILE); j <= Math.floor(Math.max(...zs) / TILE); j++) spots.set(`${i},${j}`, [i, j]);
}
const way = [...spots.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]).filter((_, i) => i < FEW);
for (const [i, j] of way) { const x = (i + 0.5) * TILE, z = (j + 0.5) * TILE; eye.position.set(x, ground.at(x, z) + 100, z); while (step('far')); }
for (const [i, j] of way) { const x = (i + 0.5) * TILE, z = (j + 0.5) * TILE; eye.position.set(x, ground.at(x, z) + 1.6, z); while (step('near')); }

// ---------------------------------------------------------------- the fronts by rule, every wall that was read
const { Relief } = await load('city/relief.js'), relief = new Relief(photos.relief, '/local/relief/');
relief.materials = { photo: Array.from({ length: relief.count }, () => null) }; relief.letters = { place: (i) => ({ long: 4 + i % 5, u0: 0.1, u1: 0.6, v0: i / 64, v1: (i + 1) / 64 }) };
for (const w of relief.walls.values()) { const [b, ring, edge] = w.at, r = city.buildings[b]?.r[ring], n = r?.length / 2, j = (edge + 1) % n; if (r && edge < n) relief.place(w, b, [r[2 * edge], r[2 * edge + 1]], [r[2 * j], r[2 * j + 1]]); }
for (const [kind, fine] of [['plain fronts', false], ['fronts', true]]) {
  rows[kind] = [];
  for (const t of relief.tiles.values()) {
    collect(); const heap = bytes(), t0 = clock(), { children } = relief.raise(t, fine), ms = clock() - t0, made = bytes() - heap, h = createHash('sha256'); let points = 0;
    for (const { geometry: g } of children) { points += g.attributes.position.count; for (const [k, a] of Object.entries(g.attributes)) h.update(`${k},${a.itemSize},${a.array.constructor.name},${a.count};`).update(new Uint8Array(a.array.buffer, a.array.byteOffset, a.array.byteLength)); }
    rows[kind].push({ ms, heap: made, typed: 0, meshes: children.length, points, hash: h.digest('hex') });
  }
}

for (const [kind, list] of Object.entries(rows)) {
  const line = (k, unit) => { const v = list.map((r) => r[k] / unit).sort((a, b) => a - b), at = (q) => v[Math.min(v.length - 1, Math.floor(q * v.length))]; return `mean ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2)}, median ${at(0.5).toFixed(2)}, 95 % ${at(0.95).toFixed(2)}, most ${at(1).toFixed(2)}`; };
  console.log(`${kind}: ${list.length} built, ${list.reduce((n, r) => n + r.meshes, 0)} meshes, ${list.reduce((n, r) => n + r.points, 0)} points${process.env.TIMES ? `\n  ms          ${line('ms', 1)}` : ''}\n  JS heap MB  ${line('heap', 1e6)}${process.env.GC && list[0]?.typed ? `\n  typed MB    ${line('typed', 1e6)}` : ''}`);
}
if (globalThis.gc) { come = []; gc(); await new Promise((done) => setTimeout(done, 50)); gc(); const m = process.memoryUsage(); console.log(`kept: JS heap ${(m.heapUsed / 1e6).toFixed(1)} MB, typed ${(m.arrayBuffers / 1e6).toFixed(1)} MB`); }
if (out) writeFileSync(out, JSON.stringify(rows));
if (other) {
  const then = JSON.parse(readFileSync(other, 'utf8')); let differ = 0, same = 0;
  for (const kind of Object.keys(rows)) for (let i = 0; i < Math.max(rows[kind].length, then[kind].length); i++) if (rows[kind][i]?.hash === then[kind][i]?.hash) same++; else differ++;
  console.log(`hashes: ${same} equal, ${differ} differ`); process.exitCode = differ ? 1 : 0;
}
process.exit();
