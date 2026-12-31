// Bakes the figures of src/landmarks/castellers.js, centenari.js, column.js and verdaguer_statue.js into public/city/monuments.bin: node scripts/landmarks/monuments.mjs [name ...]
// Run it after changing a pose there or anything in src/landmarks/figure.js. Given names (push0, column, ...) only those are made again.
// `despullats` comes from Blender: DESPULLATS=<folder that scripts/landmarks/despullats_blender.py wrote>; without it the one in the file stays.
// What other parts or neighbours hide is left out, then the skin is thinned to a number of triangles; `<name>_far` is the coarse version, which also throws the shadows.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { MeshoptSimplifier as M } from 'three/addons/libs/meshopt_simplifier.module.js';
import { join, pack, shell, unpack } from '../../src/landmarks/figure.js';
import { apart, crown, poses } from '../../src/landmarks/castellers.js';
import { column } from '../../src/landmarks/column.js';
import { rock, woman } from '../../src/landmarks/verdaguer_statue.js';
import { GROUPS } from '../../src/landmarks/centenari.js';

await M.ready;
const only = process.argv.slice(2), file = 'public/city/monuments.bin', out = only.length && existsSync(file) ? unpack(new Uint8Array(readFileSync(file)).buffer) : {};

/** As many triangles as wanted, taken where the skin is flat; its light stays that of the full one. */
export function thin(g, count) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, H = g.attributes.hollow.array, I = Uint32Array.from(g.index.array);
  if (I.length <= count * 3) return g;
  const [index] = M.simplifyWithAttributes(I, P, 3, N, 3, [0.35, 0.35, 0.35], null, count * 3, 0.2), map = new Map(), p = [], n = [], h = [];
  const next = Array.from(index, (i) => { if (!map.has(i)) { map.set(i, map.size); p.push(P[3 * i], P[3 * i + 1], P[3 * i + 2]); n.push(N[3 * i], N[3 * i + 1], N[3 * i + 2]); h.push(H[i]); } return map.get(i); });
  const t = new THREE.BufferGeometry();
  t.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); t.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); t.setAttribute('hollow', new THREE.Float32BufferAttribute(h, 1)); t.setIndex(next);
  return t;
}
const add = (name, make, cell, near, far, hide) => {
  if (only.length && !only.includes(name)) return;
  const parts = make(), full = shell(parts, cell, { hide, apart: true }), n = full.map((g) => g.index.count / 3), share = n.map((v) => v ** 0.7), k = near / share.reduce((a, b) => a + b, 0);
  out[name] = join(full.map((g, i) => thin(g, Math.max(24, Math.round(share[i] * k)))));   // small parts, heads and hands, keep more of theirs
  out[`${name}_far`] = thin(shell(parts.filter((p) => !/Hand|pipe|stick|rolls/.test(p.name)), far > 3000 ? 0.05 : 0.055, { hide, detail: false }), far);
  console.log(name, n.reduce((a, b) => a + b, 0), out[name].index.count / 3, out[`${name}_far`].index.count / 3);
};
/** Points, normals, hollows, places in the picture of normals (near only) and corners, as Blender wrote them. */
const blender = (folder, name) => {
  const { points: n, triangles } = JSON.parse(readFileSync(`${folder}/${name}.json`)), b = new Uint8Array(readFileSync(`${folder}/${name}.bin`)).buffer, g = new THREE.BufferGeometry(); let at = 0;
  for (const [k, size] of [['position', 3], ['normal', 3], ['hollow', 1], ['uv', 2]]) { if (k !== 'uv' || name === 'near') g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(b, at, n * size), size)); at += n * size * 4; }
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(b, at, triangles * 3), 1)); return g;
};
const { DESPULLATS } = process.env, kept = unpack(new Uint8Array(readFileSync(file)).buffer);
if (only.includes('despullats') && !DESPULLATS) throw Error('despullats: DESPULLATS=<folder> says where Blender left it');
for (const [name, from] of [['despullats', 'near'], ['despullats_far', 'far']]) out[name] = DESPULLATS ? blender(DESPULLATS, from) : kept[name];
const P = poses(), A = apart();
for (const [name, parts] of Object.entries(P)) {
  const [near, far] = name.startsWith('push') ? [1400, 260] : name.startsWith('in') ? [380, 110] : name === 'hold' ? [450, 130] : [1400, 260];
  // the front of the outer ring, the soles, and what the shoulders below cover are not seen
  add(name, () => parts, 0.03, near, far, name.startsWith('push') ? (p, n) => p[1] < 1.12 && p[1] > 0.12 && n[2] > 0.75 : name.startsWith('up') || name === 'low' ? (p, n) => n[1] < -0.9 && p[1] < 0.06 : undefined);
}
for (const [name, parts] of Object.entries(A)) add(name, () => parts, 0.024, 3300, 500);
add('crown', crown, 0.024, 8000, 1500);
for (const [name, make] of Object.entries(GROUPS)) { add(name, make, 0.022, 15000, 2600); if (out[name] && kept[name]) out[name] = kept[name]; }   // near by they come from Blender (sculpture_bake.py), with a picture of their relief: after a change of pose bake them again there
add('column', column, 0.022, 7950, 900);
add('verdaguer_rock', rock, 0.035, 6500, 800, (p) => p[1] < 0.002);
add('verdaguer_woman', woman, 0.016, 13500, 1500);
const bytes = pack(out);
writeFileSync(file, bytes);
console.log('bytes', bytes.length);
