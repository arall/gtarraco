// Makes four versions of every piece of scripts/street/folk.py, from near to far, and packs them. usage: node scripts/street/folk_pack.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

await MeshoptSimplifier.ready;
const doc = JSON.parse(readFileSync('local/human/folk.json')), raw = readFileSync('local/human/folk.bin'), out = [], total = [0, 0, 0, 0];
const MOST = { head: [3600, 1500, 420, 90], hair: [2200, 900, 260, 60], hat: [900, 400, 120, 40], top: [4200, 1700, 460, 130], low: [3200, 1300, 380, 110], shoes: [1700, 600, 160, 40], bag: [700, 320, 110, 30], eyes: [420, 160, 40, 0] }, SLACK = [0.004, 0.012, 0.05, 0.25];
let at = 0; const put = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), gap = Buffer.alloc((4 - b.length % 4) % 4); out.push(b, gap); const here = at; at += b.length + gap.length; return here; };
/** How far a point moves when one sits, three times ten bits over 1.2 m, in the two numbers that place and girth leave over; src/street/folk.js opens them. */
const seated = (S, at) => { const [x, y, z] = [0, 1, 2].map((c) => Math.max(0, Math.min(1023, Math.round(S[at + c] / 1.2 * 1023) + 512))); return [x | (y & 31) << 10, y >> 5 | z << 5]; };
const PLAYER = 2;   // the head that src/play/wardrobe.js comes to: it has a fifth version, whole, which nobody else wears
for (const [which, p] of doc.pieces.entries()) {
  const buf = raw.buffer.slice(raw.byteOffset + p.at, raw.byteOffset + raw.length), n = p.points; let o = 0; const take = (T, k) => { const a = new T(buf, o, n * k); o += a.byteLength; return a; };
  const P = take(Float32Array, 3), N = take(Float32Array, 3), H = take(Float32Array, 3), U = take(Float32Array, 2), J = take(Uint8Array, 4), W = take(Uint8Array, 4), K = take(Uint8Array, 4), S = take(Float32Array, 3), I = new Uint32Array(buf.slice(o, o + p.index * 4));
  const sits = S.some((v) => v), wide = sits ? 8 : 5, extra = new Float32Array(n * wide); for (let i = 0; i < n; i++) extra.set([N[3 * i], N[3 * i + 1], N[3 * i + 2], U[2 * i], U[2 * i + 1], ...(sits ? S.subarray(3 * i, 3 * i + 3) : [])], wide * i);
  p.levels = [...MOST[p.slot], ...(which === PLAYER ? [Infinity] : [])].map((most, l) => {
    if (!most) return null;
    const most_ = p.whole ? most * 1.5 : most, idx = I.length / 3 <= most_ ? I : MeshoptSimplifier.simplifyWithAttributes(I, P, 3, extra, wide, [...(l < 2 ? [0.4, 0.4, 0.4, 1, 1] : [0.1, 0.1, 0.1, 0.3, 0.3]), ...(sits ? [3, 3, 3] : [])], null, Math.floor(most_) * 3, SLACK[l], l < 2 ? ['LockBorder'] : l < 3 ? [] : ['Prune'])[0];
    const map = new Map(), index = new Uint16Array(idx.length); idx.forEach((v, i) => { if (!map.has(v)) map.set(v, map.size); index[i] = map.get(v); }); const m = map.size;
    const pos = new Int16Array(m * 4), nor = new Int8Array(m * 4), fat = new Int16Array(m * 4), uv = new Uint16Array(m * 2), j = new Uint8Array(m * 4), w = new Uint8Array(m * 4), k = new Uint8Array(m * 4), s = (v, most) => Math.max(-most, Math.min(most, Math.round(v)));
    for (const [v, i] of map) { for (let c = 0; c < 3; c++) { pos[4 * i + c] = s(P[3 * v + c] / 2 * 32767, 32767); nor[4 * i + c] = s(N[3 * v + c] * 127, 127); fat[4 * i + c] = s(H[3 * v + c] / 0.5 * 32767, 32767); } [pos[4 * i + 3], fat[4 * i + 3]] = seated(S, 3 * v); for (let c = 0; c < 2; c++) uv[2 * i + c] = Math.max(0, Math.min(65535, Math.round(U[2 * v + c] * 65535))); for (let c = 0; c < 4; c++) { j[4 * i + c] = J[4 * v + c]; w[4 * i + c] = W[4 * v + c]; k[4 * i + c] = K[4 * v + c]; } }
    if (l < 4) total[l] += idx.length / 3; return { points: m, count: index.length, at: [pos, nor, fat, uv, j, w, k, index].map(put) };
  });
  for (const k of ['at', 'index', 'points', 'double']) delete p[k];
}
const head = Buffer.from(JSON.stringify(doc)), size = Buffer.alloc(8); size.writeUInt32LE(head.length); size.writeUInt32LE(8 + head.length + (4 - head.length % 4) % 4, 4);
writeFileSync('public/people/folk/pieces.bin', Buffer.concat([size, head, Buffer.alloc((4 - head.length % 4) % 4), ...out])); console.log(doc.pieces.length, 'pieces, triangles by distance', total, (at / 1e6).toFixed(1), 'MB');
