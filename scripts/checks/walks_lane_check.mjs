// node scripts/checks/walks_lane_check.mjs [walks.json]: people walk on ground for walkers only. No way of public/people/walks.json lies on a carriageway but at a crossing, none on green or in a house,
// and nobody who keeps to his side of it gets there either. `may` marks the stretches over crossings and shared streets, no others.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KINDS, readPalette } from '../../src/city/ground_kinds.js';

const kinds = await readPalette(new Uint8Array(readFileSync('public/city/ground_kinds.png')).buffer), { nodes, edges } = JSON.parse(readFileSync(process.argv[2] ?? 'public/people/walks.json')), metres = {}, bad = [];
for (const [a, b, , half, may] of edges) {
  const [ax, az] = nodes[a], [bx, bz] = nodes[b], l = Math.hypot(bx - ax, bz - az) || 1e-6, n = Math.max(2, Math.ceil(l * 4)), ux = (bx - ax) / l, uz = (bz - az) / l; let wrong = 0, side = 0;
  for (let i = 0; i <= n; i++) {
    const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, k = kinds.kind(x, z); metres[k] = (metres[k] ?? 0) + l / (n + 1);
    if (!(kinds.walks(x, z) || (may && k === 'crossing'))) wrong += l / (n + 1);
    if (!may) for (const o of [-half, half]) if (['carriageway', 'green', 'house'].includes(kinds.kind(x - uz * o, z + ux * o))) side += l / (n + 1);
  }
  if (wrong > 0.3 || side > 0.6) bad.push([wrong, side, ax, az, bx, bz]);
}
const group = nodes.map((_, i) => i), top = (i) => { while (group[i] !== i) i = group[i] = group[group[i]]; return i; }, total = new Map(); for (const [a, b] of edges) group[top(a)] = top(b);
for (const [a, b] of edges) total.set(top(a), (total.get(top(a)) ?? 0) + Math.hypot(nodes[a][0] - nodes[b][0], nodes[a][1] - nodes[b][1])); const all = [...total.values()].reduce((p, q) => p + q), main = Math.max(...total.values());
console.log(KINDS.filter((k) => metres[k]).map((k) => `${k} ${Math.round(metres[k])} m`).join(', '), `| ${bad.length} bad | ${(main / all * 100).toFixed(0)} % hangs together`);
for (const b of bad.sort((p, q) => q[0] + q[1] - p[0] - p[1]).slice(0, 12)) console.log('BAD ', `${b[0].toFixed(1)} m on the wrong ground, ${b[1].toFixed(1)} beside it:`, b.slice(2).join(' '));
assert.equal(bad.length, 0); assert.ok(main > all * 0.8);
