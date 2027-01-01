// node scripts/checks/asset_budgets.mjs [OUT.json]
// Triangles of every model, level by level, without a browser: baked figures and people, cars, wheels, trains, surveyed trees, plants, street furniture and all described houses.
// `may`: metres to which a level may be shown by the rule of docs/game_standards.md, 333 x sqrt(surface of its box in m2 / triangles). `budget`: from budgets.json, if it has one.
// It only reports. FRONTS=0 leaves out the described houses, which take a minute; they need `npm run fronts`.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

const ENV = JSON.stringify({ BASE_URL: '/', DEV: false, PROD: true, MODE: 'open' });
registerHooks({ load(url, context, next) {
  if (!url.startsWith('file:') || url.includes('/node_modules/')) return next(url, context);
  const path = new URL(url);
  if (path.pathname.endsWith('.json')) return { format: 'module', source: `export default ${readFileSync(path, 'utf8')}`, shortCircuit: true };
  return path.pathname.includes('/src/') ? { format: 'module', source: readFileSync(path, 'utf8').replaceAll('import.meta.env', `(${ENV})`), shortCircuit: true } : next(url, context);
} });
// Pictures are not looked at: a pen that draws nothing will do.
const pen = () => new Proxy({ getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), measureText: (s) => ({ width: 40 * String(s).length }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) }, { get: (t, k) => t[k] ?? (() => {}), set: () => true });
globalThis.self = globalThis; globalThis.window = globalThis; globalThis.location = { search: '', hash: '', href: 'http://localhost/' };
globalThis.document = { createElement: () => { const k = pen(); return { width: 0, height: 0, getContext: () => k }; } };
globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; this.k = pen(); } getContext() { return this.k; } };
globalThis.fetch = async (url) => { const name = String(url).replace(/^\//, ''); try { return new Response(readFileSync(name.startsWith('local/') ? name : `public/${name}`)); } catch { return new Response('', { status: 404 }); } };

const read = (f) => JSON.parse(readFileSync(f)), load = (f) => import(`../../src/${f}`), buffer = (f) => { const b = readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const { budgets, perM2 } = read('scripts/checks/budgets.json'), rows = [];
const count = (g) => (g.index ?? g.attributes.position).count / 3, face = ([x, y, z]) => 2 * (x * y + y * z + z * x);
const boxOf = (g) => { g.computeBoundingBox(); const { min, max } = g.boundingBox; return [max.x - min.x, max.y - min.y, max.z - min.z]; };
/** `size`: metres of its box; `more`: figures that go with it. */
const add = (kind, name, level, triangles, size, more) => rows.push({ kind, name, level, triangles: Math.round(triangles), size: size?.map((v) => +v.toFixed(2)), may: size ? Math.round(333 * Math.sqrt(face(size) / triangles)) : null, budget: budgets[kind]?.[level] ?? (perM2[kind]?.[level] && more?.area ? Math.max(5000, Math.round(perM2[kind][level] * more.area)) : null), ...more });

// ---------------------------------------------------------------- baked figures
const { unpack } = await load('landmarks/figure.js');
for (const file of ['monuments', 'roger', 'cathedral']) for (const [key, g] of Object.entries(unpack(buffer(`public/city/${file}.bin`)))) {
  const [, name, level] = /^(.*?)(?:_(far|fine))?$/.exec(key), group = /^(despullats|verdaguer)/.test(name);
  add(group ? 'group of figures' : 'statue', `${file}/${name}`, level === 'far' ? 'far' : file !== 'cathedral' || level === 'fine' ? 'near' : 'middle', count(g), boxOf(g));
}

// ---------------------------------------------------------------- people
for (const who of ['boada', 'passer', 'player']) {
  const b = readFileSync(`public/people/humans/${who}.glb`), doc = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))), lods = doc.meshes.flatMap((m) => m.extras?.lods || []);
  add('named person', who, 'near', doc.meshes.flatMap((m) => m.primitives).reduce((n, p) => n + doc.accessors[p.indices ?? p.attributes.POSITION].count / 3, 0), [0.6, 1.75, 0.4]);
  lods.forEach((i, n) => add('named person', who, `level ${n + 2}`, doc.accessors[i].count / 3, [0.6, 1.75, 0.4]));
}
{
  const b = readFileSync('public/people/folk/pieces.bin'), { pieces } = JSON.parse(b.subarray(8, 8 + b.readUInt32LE(0)));
  for (let l = 0; l < 4; l++) add('pieces of the crowd', `all ${pieces.length}`, `level ${l + 1}`, pieces.reduce((n, p) => n + (p.levels[l]?.count ?? 0) / 3, 0), null);
}

// ---------------------------------------------------------------- cars, wheels, trains
const { tightReady } = await load('engine/tighten.js'), { lighterReady } = await load('engine/lighter.js'); await Promise.all([tightReady, lighterReady]);
const { LEVELS, RIMS, kind, wheels: rimsOf } = await load('street/car.js'), catalogue = { ...read('public/cars/catalogue.json'), ...read('public/cars/service.json') }, wheels = {};
const STEPS = ['own skin', 'near', 'light', 'far'];   // the first: driven, dented, with an open door
for (const rim of Object.keys(RIMS)) wheels[rim] = rimsOf(rim).map((g, i) => { add('wheel', rim, STEPS[i], count(g), boxOf(g).map((v) => v * 0.31)); return count(g); });
for (const [id, entry] of Object.entries(catalogue)) { const k = kind(entry, 64); [k.body, ...k.levels].forEach((g, i) => add('car with wheels', id, STEPS[i], count(g) + 4 * wheels[k.rim][i], [k.L, k.W, k.H], { body: count(g), shown: LEVELS.to[i - 1] })); }
{
  const { unpackFine } = await load('street/fine.js'), sum = (meshes, names) => names.reduce((n, name) => n + (meshes[name] ? count(meshes[name]) * (name.endsWith('wheel') ? 4 : 1) : 0), 0);
  for (const [id, entry] of Object.entries(catalogue)) if (entry.modelled) {
    const { meshes } = unpackFine(buffer(`public/cars/fine/${id}.bin`)); add('car with wheels', id, 'modelled', sum(meshes, ['solid', 'glass', 'leaf', 'pane', 'steering', 'wheel']), entry.size);
    for (const level of ['near', 'light', 'far']) add('car with wheels', `${id} modelled`, level, sum(meshes, [level, `${level}_glass`, `${level}_wheel`]), entry.size);
  }
}
await load('city/railway.js');
const { SIZE } = await load('street/timetable.js'), { shape } = await load('street/rolling.js');
for (const id of Object.keys(SIZE)) { const s = shape(id), size = boxOf(s.skin), out = count(s.skin) + (s.glass ? count(s.glass) : 0); add('train vehicle', id, 'outside', out, size); add('train vehicle', id, 'far', count(shape(id, true).skin) + (s.glass ? count(s.glass) : 0), size); if (s.inside) add('train vehicle', id, 'with inside', out + count(s.inside), size); }

// ---------------------------------------------------------------- trees, plants, furniture
{
  const { growAll } = await load('city/trees.js'), { palmShapes } = await load('landmarks/palms.js'), sums = {}, sizes = {};
  const surveyed = read('src/city/pavings.json').flatMap((n) => read(`public/city/ground/${n}.json`).trees || []);
  const grown = growAll(surveyed.map((t, i) => [[t, 0, 100 + i * 7]]));
  grown.forEach((levels, i) => { for (const [level, parts] of Object.entries(levels)) for (const [part, p] of parts) { const s = (sums[`${surveyed[i].k} ${level}`] ??= { n: new Set(), wood: 0, leaves: 0 }); s.n.add(i); s[part === 'wood' ? 'wood' : 'leaves'] += p.index.length / 3; const z = sizes[surveyed[i].k] ??= [0, 0, 0]; if (level === 'near' && part !== 'wood') p.box[1].forEach((v, j) => { z[j] += v - p.box[0][j]; }); } });
  for (const [key, { n, wood, leaves }] of Object.entries(sums)) { const [name, level] = key.split(' '); add('surveyed tree', `${name} (${n.size})`, level, (wood + leaves) / n.size, sizes[name].map((v) => v / n.size), { wood: +(wood / (wood + leaves)).toFixed(2) }); }
  for (const level of ['near', 'far']) { const all = Object.entries(sums).filter(([k]) => k.endsWith(level)).map(([, v]) => v), n = surveyed.length, wood = all.reduce((s, v) => s + v.wood, 0), whole = wood + all.reduce((s, v) => s + v.leaves, 0); add('surveyed tree', `mean of ${n}`, level, whole / n, null, { wood: +(wood / whole).toFixed(2) }); }
  // The trees of the map: three broad ones and a palm, for all of them
  const { mapShapes } = await load('city/trees.js'), { broad, palm } = mapShapes(), size = [9, 8, 9];
  broad.forEach(({ near, far, wood }, i) => { add('tree of the map', `broad ${i + 1}`, 'near', count(near) + count(wood), size, { wood: +(count(wood) / (count(near) + count(wood))).toFixed(2) }); add('tree of the map', `broad ${i + 1}`, 'far', count(far) + count(wood), size, { wood: +(count(wood) / (count(far) + count(wood))).toFixed(2) }); });
  add('tree of the map', 'palm', 'near', palm.reduce((n, g) => n + count(g), 0), [5, 10, 5]);
  for (const [name, levels] of Object.entries(palmShapes())) for (const [level, parts] of Object.entries(levels)) add('palm', name, level, parts.reduce((n, [g]) => n + count(g), 0), null);
}
{
  const { KINDS, plantShape } = await load('city/plants.js'), { pieceShapes } = await load('city/furniture.js'), { shapes, slim } = pieceShapes();
  for (const name of Object.keys(KINDS)) for (const [level, fine] of [['near', true], ['far', false]]) { const g = plantShape(name, fine); add('plant', name, level, count(g), boxOf(g)); }
  for (const [name, g] of Object.entries(shapes)) { add('street furniture', name, 'near', count(g), boxOf(g)); if (slim[name]) add('street furniture', name, 'far', count(slim[name]), boxOf(slim[name])); }
}

// ---------------------------------------------------------------- the described houses, wall by wall
const described = process.env.FRONTS !== '0' && existsSync('local/fronts.json'); if (process.env.FRONTS !== '0' && !described) console.log('described houses left out: local/fronts.json is made by npm run fronts');
if (described) {
  const { Front, Yard, buildFront, loadParts, seedOf } = await load('fronts/core.js'); await loadParts();
  const specs = Object.values(read('local/fronts.json')).filter((s) => s?.sections), houses = {};
  for (const spec of specs) {
    const long = Math.max(...spec.sections.map((s) => s.x1)), top = Math.max(...spec.sections.map((s) => s.top)), house = houses[spec.wall.slice(0, spec.wall.lastIndexOf('_'))] ??= { fine: 0, middle: 0, far: 0, area: 0, zone: spec.zone };
    house.area += long * top;
    for (const [level, fine, mid] of [['fine', true, false], ['middle', true, true], ['far', false, false]]) {
      const yard = new Yard(); buildFront(new Front(yard, [0, 0], [long, 0], 0, fine, seedOf(spec.wall), mid), spec);
      const n = Object.values(yard.parts).reduce((s, p) => s + p.position.length / 9, 0) + yard.words.length * 2; house[level] += n;
      add('described wall', spec.wall, level, n, null, { area: Math.round(long * top) });
    }
  }
  for (const [id, h] of Object.entries(houses)) for (const level of ['fine', 'middle', 'far']) add('described house', id, level, h[level], null, { area: Math.round(h.area), zone: h.zone });
}

// ---------------------------------------------------------------- what is told
const at = (v, q) => v[Math.min(v.length - 1, Math.floor(v.length * q))], groups = Map.groupBy(rows, (r) => `${r.kind}, ${r.level}`);
console.log('kind, level                       models      least     middle   9 of 10       most  may be shown to     budget  over');
for (const [key, list] of groups) {
  const one = new Set(list.map((r) => r.budget)).size === 1, t = list.map((r) => r.triangles).sort((a, b) => a - b), may = list.map((r) => r.may).filter(Boolean).sort((a, b) => a - b), { budget } = list[0], over = list.filter((r) => r.budget && r.triangles > r.budget);
  console.log(`${key.padEnd(32)} ${String(list.length).padStart(7)} ${[t[0], at(t, 0.5), at(t, 0.9), t.at(-1)].map((v) => v.toLocaleString('en').padStart(10)).join('')} ${(may.length ? `${may[0]} to ${may.at(-1)} m` : '').padStart(16)} ${(!budget ? '-' : one ? budget.toLocaleString('en') : 'by size').padStart(10)} ${budget ? String(over.length).padStart(5) : ''}`);
}
const over = rows.filter((r) => r.budget && r.triangles > r.budget);
if (over.length) { console.log('\nover their budget:'); for (const [key, list] of Map.groupBy(over, (r) => `${r.kind}, ${r.level}`)) console.log(`  ${key} (${new Set(list.map((r) => r.budget)).size === 1 ? list[0].budget.toLocaleString('en') : 'by size'}): ${list.map((r) => `${r.name} ${r.triangles.toLocaleString('en')}`).join(', ')}`); }
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(rows));
