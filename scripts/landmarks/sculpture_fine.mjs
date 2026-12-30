// The two ends of scripts/landmarks/sculpture_bake.py, whose head has the whole way:
// node scripts/landmarks/sculpture_fine.mjs IN name ...           writes fine models for Blender: admiral, or of the Font del Centenari america, europa, asia, africa
// node scripts/landmarks/sculpture_fine.mjs --put OUT name ...    puts the light ones with their picture of normals (cwebp) into the .bin of their place and public/city/<name>_n.webp
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { carve, pack, shell, unpack } from '../../src/landmarks/figure.js';
import { admiral } from '../../src/landmarks/roger.js';
import { GROUPS } from '../../src/landmarks/centenari.js';

const MAP = 1024, NEAR = 7900, SOURCES = { admiral: { file: 'roger', make: () => carve(admiral(), 0.02) }, ...Object.fromEntries(Object.entries(GROUPS).map(([n, make]) => [n, { file: 'monuments', make: () => { const g = shell(make(), 0.016, { apart: false }); return Array.isArray(g) ? g[0] : g; } }])) };
const put = process.argv[2] === '--put', [dir, ...names] = process.argv.slice(put ? 3 : 2);
if (!dir || names.some((n) => !SOURCES[n])) { console.error(readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(0, 3).join('\n')); process.exit(1); }
if (!put) {
  mkdirSync(dir, { recursive: true }); const jobs = {};
  for (const n of names) {
    const g = SOURCES[n].make(), p = Float32Array.from(g.attributes.position.array), i = Uint32Array.from(g.index.array);
    writeFileSync(`${dir}/${n}.bin`, Buffer.concat([Buffer.from(p.buffer), Buffer.from(i.buffer)])); jobs[n] = { points: p.length / 3, triangles: i.length / 3, near: NEAR }; console.log(n, i.length / 3);
  }
  writeFileSync(`${dir}/jobs.json`, JSON.stringify(jobs));
} else for (const n of names) {
  const { points, triangles } = JSON.parse(readFileSync(`${dir}/${n}.json`)), b = new Uint8Array(readFileSync(`${dir}/${n}.bin`)).buffer, g = new THREE.BufferGeometry(), file = `public/city/${SOURCES[n].file}.bin`; let at = 0;
  for (const [k, size] of [['position', 3], ['normal', 3], ['hollow', 1], ['uv', 2]]) { g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(b, at, points * size), size)); at += points * size * 4; }
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(b, at, triangles * 3), 1));
  const all = unpack(new Uint8Array(readFileSync(file)).buffer); all[n] = g; writeFileSync(file, pack(all));
  execFileSync('cwebp', ['-quiet', '-q', '90', '-m', '6', '-resize', `${MAP}`, `${MAP}`, `${dir}/${n}_normal.png`, '-o', `public/city/${n}_n.webp`]); console.log(n, triangles, 'triangles,', points, 'points');
}
