// Packs the baked models of a build with meshopt; src/engine/packed_model.js opens them. `vite build` calls it (vite.config.js), so nothing goes out without it.
// usage: node scripts/engine/pack_models.mjs [public]   only tells what each model would weigh, and checks that it comes back whole
// A new .bin or .glb must be named here, in MODELS or in GRIDS: the build stops at one it does not know.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { MeshoptEncoder as E } from 'meshoptimizer';
import { MAGIC, openModel } from '../../src/engine/packed_model.js';

/** Heights in rows and turns of bones, not models: the server's gzip is enough for them. */
const GRIDS = /^(city\/(ground|ground_houses|far|balco|ferrers|palmeres|prim|prim_base|prim_plot|seafront|walls)|people\/folk\/gait)\.bin$/;
const json = (b, at, size) => JSON.parse(new TextDecoder().decode(b.subarray(at, at + size)));
const u32 = (b, at) => new DataView(b.buffer, b.byteOffset).getUint32(at, true);

/** Each says where the meshes of a file lie: { n, points: [[at, bytes a point]], index: [at, count, bytes], keep }. `keep`: the order of its triangles or points matters. */
const figures = (b) => {
  const size = u32(b, 0), from = 4 + size;
  return Object.values(json(b, 4, size)).map((h) => ({ n: h.n, points: [[from + h.p, 6], [from + h.q, 3], [from + h.h, 1], ...(h.u === undefined ? [] : [[from + h.u, 4]])], index: [from + h.i, h.m, h.wide ? 4 : 2] }));
};
const folk = (b) => {
  const start = u32(b, 4);
  return json(b, 8, u32(b, 0)).pieces.flatMap((p) => p.levels.filter(Boolean)).map((l) => ({ n: l.points, points: [8, 4, 8, 4, 4, 4, 4].map((wide, k) => [start + l.at[k], wide]), index: [start + l.at[7], l.count, 2] }));
};
const amphitheatre = (b, file) => {
  const d = JSON.parse(readFileSync(file.replace(/bin$/, 'json'))), up = (n) => Math.ceil(n / 4) * 4, p = up(d.nx * d.nz * 2);
  return [{ n: d.points, points: [[p, 6]], index: [p + up(d.points * 6), d.triangles * 3, 4], keep: true }];
};
/** Hair and lashes are seen through: their triangles stay in order. Places are rounded to 1/65536 m, directions to 1/4096, places in pictures to 1/32768. */
const glb = (b) => {
  const size = u32(b, 12), doc = json(b, 20, size), from = 28 + size, SIZE = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }, WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }, done = new Set();
  const place = (i) => { const a = doc.accessors[i], v = doc.bufferViews[a.bufferView], wide = SIZE[a.componentType] * WIDE[a.type]; if (v.byteStride && v.byteStride !== wide) throw Error('glb: points are interleaved'); return { a, at: from + (v.byteOffset || 0) + (a.byteOffset || 0), wide }; };
  const out = [];
  const points = (i, name) => {
    if (done.has(i)) return; done.add(i);
    const { a, at, wide } = place(i), step = a.componentType === 5126 && { POSITION: 65536, NORMAL: 4096, TEXCOORD_0: 32768 }[name];
    if (step) { const v = new DataView(b.buffer, b.byteOffset + at, a.count * wide); for (let o = 0; o < v.byteLength; o += 4) v.setFloat32(o, Math.round(v.getFloat32(o, true) * step) / step, true); }
    out.push({ n: a.count, points: [[at, wide]], keep: true });
  };
  const index = (i) => { if (done.has(i)) return; done.add(i); const { a, at, wide } = place(i); if (wide > 1) out.push({ n: 0, points: [], index: [at, a.count, wide], keep: true }); };
  for (const m of doc.meshes) {
    for (const p of m.primitives) { for (const set of [p.attributes, ...(p.targets || [])]) for (const [name, i] of Object.entries(set)) points(i, name); if (p.indices !== undefined) index(p.indices); }
    for (const i of m.extras?.lods || []) index(i);
  }
  return out;
};
/** Cars of scripts/street/car_models/bake.py. */
const fine = (b) => {
  const size = u32(b, 0), from = 4 + size;
  return Object.values(json(b, 4, size).meshes).map((h) => ({ n: h.n, points: [[from + h.p, 6], [from + h.q, 3], [from + h.t, 4], [from + h.s, 4], [from + h.u, 4]], index: [from + h.i, h.m, 2] }));
};
// Free Tree interleaves all attributes of each vertex. Pack the whole row once.
function tree(b) {
  const size = u32(b, 12), doc = json(b, 20, size), from = 28 + size;
  return doc.meshes.flatMap(m => m.primitives.map(p => {
    const a = doc.accessors[p.attributes.POSITION], v = doc.bufferViews[a.bufferView];
    const i = doc.accessors[p.indices], indices = doc.bufferViews[i.bufferView];
    if (v.byteStride * a.count !== v.byteLength || i.componentType !== 5123) throw Error('Unexpected tree layout');
    return { n: a.count, points: [[from + (v.byteOffset || 0), v.byteStride]], index: [from + (indices.byteOffset || 0) + (i.byteOffset || 0), i.count, 2], keep: true };
  }));
}
const MODELS = [[/^city\/sycamore\.glb$/, tree], [/^cars\/fine\/[^/]+\.bin$/, fine], [/^city\/(cathedral|monuments|roger)\.bin$/, figures], [/^people\/pieces\.bin$/, figures], [/^people\/folk\/pieces\.bin$/, folk], [/^city\/amphitheatre\.bin$/, amphitheatre], [/^people\/humans\/[^/]+\.glb$/, glb]];

/** Triangles in the order the card likes best, points in the order they are asked for; nothing is lost. */
function reorder(b, { n, points, index: [at, count, wide] }) {
  const Kind = wide === 4 ? Uint32Array : Uint16Array, corners = Uint32Array.from(new Kind(b.slice(at, at + count * wide).buffer)), [to, used] = E.reorderMesh(corners, true, true);
  let next = used;
  for (let i = 0; i < n; i++) if (i >= to.length || to[i] === 0xffffffff) throw Error(`point ${i} of ${n} is in no triangle (${next})`);
  b.set(new Uint8Array(Kind.from(corners).buffer), at);   // reorderMesh has put the new numbers in already
  for (const [from, size] of points) { const old = b.slice(from, from + n * size); for (let i = 0; i < n; i++) b.set(old.subarray(i * size, (i + 1) * size), from + to[i] * size); }
}

export function packModel(source, file, find) {
  const b = Uint8Array.from(source), streams = [], chunks = [], taken = [];
  const put = (kind, at, count, wide, data) => { streams.push([kind, at, count, wide, data.length]); chunks.push(data); };
  for (const m of find(b, file)) {
    if (!m.keep) reorder(b, m);
    for (const [at, wide] of m.points) {
      const full = Math.ceil(wide / 4) * 4, all = new Uint8Array(m.n * full);
      for (let i = 0; i < m.n; i++) all.set(b.subarray(at + i * wide, at + (i + 1) * wide), i * full);
      put('points', at, m.n, wide, E.encodeVertexBufferLevel(all, m.n, full, 3, 1)); taken.push([at, at + m.n * wide]);
    }
    if (m.index) { const [at, count, wide] = m.index; put('index', at, count, wide, E.encodeIndexBuffer(b.slice(at, at + count * wide), count, wide)); taken.push([at, at + count * wide]); }
  }
  let at = 0;
  for (const [from, to] of [...taken.sort((p, q) => p[0] - q[0]), [b.length, b.length]]) { if (from < at) throw Error(`${file}: meshes overlap at ${from}`); if (from > at) put('raw', at, 0, 0, b.slice(at, from)); at = to; }
  const head = new TextEncoder().encode(JSON.stringify({ bytes: b.length, streams })), first = new Uint8Array(8), v = new DataView(first.buffer);
  v.setUint32(0, MAGIC, true); v.setUint32(4, head.length, true);
  return { bytes: Buffer.concat([first, head, ...chunks]), plain: b };
}

/** A corner a line, a triangle turned so that its smallest corner comes first: meshopt may turn triangles, never mirror them. */
const turned = (index) => { const out = index.slice(); for (let i = 0; i < out.length; i += 3) { const [a, b, c] = out.subarray(i, i + 3); out.set(a <= b && a <= c ? [a, b, c] : b <= a && b <= c ? [b, c, a] : [c, a, b], i); } return out; };
async function check(file, packed, plain, find) {
  const back = new Uint8Array(await openModel(Uint8Array.from(packed).buffer)), was = Uint8Array.from(plain);
  if (back.length !== was.length) throw Error(`${file}: comes back with another size`);
  for (const { index } of find(Uint8Array.from(plain), file)) if (index) for (const b of [back, was]) {
    const [at, count, wide] = index, Kind = wide === 4 ? Uint32Array : Uint16Array;
    b.set(new Uint8Array(turned(new Kind(b.slice(at, at + count * wide).buffer)).buffer), at);
  }
  if (Buffer.compare(back, was)) throw Error(`${file}: does not come back whole`);
}

/** Packs all models under `folder`; with `write` false it only tells. */
export async function packModels(folder, write = true) {
  await E.ready;
  const all = readdirSync(folder, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && /\.(bin|glb|gltf)$/.test(f.name)).map((f) => relative(folder, join(f.parentPath, f.name)).split(sep).join('/')).filter((f) => !f.startsWith('local/')).sort();
  const unknown = all.filter((f) => !GRIDS.test(f) && !MODELS.some(([name]) => name.test(f)));
  if (unknown.length) throw Error(`models that scripts/engine/pack_models.mjs does not know: ${unknown.join(', ')}`);
  const sum = [0, 0, 0, 0], mb = (v) => (v / 1e6).toFixed(2).padStart(6), zip = (b) => gzipSync(b).length;
  for (const f of all) {
    const find = MODELS.find(([name]) => name.test(f))?.[1], path = join(folder, f);
    if (!find) continue;
    const source = readFileSync(path);
    if (source.readUInt32LE(0) === MAGIC) continue;
    const { bytes, plain } = packModel(source, path, find);
    await check(path, bytes, plain, find);
    if (write) writeFileSync(path, bytes);
    const row = [source.length, zip(source), bytes.length, zip(bytes)]; row.forEach((v, i) => { sum[i] += v; });
    console.log(`${f.padEnd(28)} ${mb(row[0])} MB (gzip ${mb(row[1])}) -> ${mb(row[2])} MB (gzip ${mb(row[3])})`);
  }
  console.log(`${'models'.padEnd(28)} ${mb(sum[0])} MB (gzip ${mb(sum[1])}) -> ${mb(sum[2])} MB (gzip ${mb(sum[3])})`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await packModels(process.argv[2] || 'public', false);
