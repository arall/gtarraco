// node scripts/checks/hidden_ground_check.mjs — what src/city/hidden.js leaves out of the ground is really inside: no browser, seconds.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Areas, bury } from '../../src/city/hidden.js';

let seed = 7; const dice = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
// A star with a court in it, and random triangles: `holds` against a dense look at each of them
const star = Array.from({ length: 24 }, (_, i) => { const a = i / 24 * 2 * Math.PI, r = i % 2 ? 30 : 17; return [Math.cos(a) * r + 100, Math.sin(a) * r - 40]; }), court = [[94, -46], [106, -46], [106, -34], [94, -34]], more = 0.15;
const area = new Areas([[star, court]], more), far = ([x, z]) => Math.min(...[star, court].flatMap((r) => r.map((a, i) => { const b = r[(i + 1) % r.length], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); })));
const odd = (r, [x, z]) => { let on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > z !== r[j][1] > z && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) on = !on; return on; };
let held = 0, missed = 0;
for (let n = 0; n < 4000; n++) {
  const c = [70 + dice() * 60, -70 + dice() * 60], size = 0.5 + dice() * 6, t = Array.from({ length: 3 }, () => [c[0] + (dice() - 0.5) * size, c[1] + (dice() - 0.5) * size]), some = [];
  for (let i = 0; i <= 14; i++) for (let j = 0; i + j <= 14; j++) some.push([0, 1].map((k) => (t[0][k] * i + t[1][k] * j + t[2][k] * (14 - i - j)) / 14));
  const inside = some.every((p) => odd(star, p) && !odd(court, p)), clear = Math.min(...some.map(far));
  if (area.holds(t)) { held++; assert.ok(inside, `triangle ${n} is not inside`); assert.ok(clear > more * 0.5, `triangle ${n} lies too near the edge`); }
  else if (inside && clear > 0.6) {   // at a sharp corner the margin reaches further out: such ones may stay, for that is the safe side
    const l = t.map((p, i) => Math.hypot(t[(i + 1) % 3][0] - p[0], t[(i + 1) % 3][1] - p[1])), sharp = Math.min(...l.map((v, i) => { const u = l[(i + 1) % 3], w = l[(i + 2) % 3]; return Math.acos(Math.max(-1, Math.min(1, (v * v + u * u - w * w) / (2 * v * u)))); }));
    if (more / Math.sin(sharp / 2) < 0.6) missed++;
  }
}
assert.ok(held > 300, `only ${held} found`); assert.equal(missed, 0, `${missed} hidden ones not found`);

// A terrain that falls into the sea: only faces go that are deep and have deep neighbours
const nx = 21, nz = 11, step = 4, h = Float32Array.from({ length: nx * nz }, (_, i) => 6 - (i % nx) * 0.8), g = new THREE.BufferGeometry(), pos = [], index = [];
for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { pos.push(i * step, h[j * nx + i], j * step); if (i < nx - 1 && j < nz - 1) { const a = j * nx + i; index.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); } }
g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index);
const terrain = new THREE.Group(); terrain.add(new THREE.Mesh(g)); const all = index.length / 3, p = g.attributes.position;
bury(terrain, { nx, nz, h, x0: 0, z0: 0, step });
const left = new Set(); for (let t = 0; t < g.index.count; t += 3) left.add([0, 1, 2].map((k) => g.index.getX(t + k)).join());
let deep = 0; for (let t = 0; t < index.length; t += 3) if (!left.has(index.slice(t, t + 3).join())) { deep++; assert.ok(index.slice(t, t + 3).every((i) => p.getY(i) < -3 && (i % nx === 0 || h[i - 1] < -3)), 'the shore stays'); }
assert.ok(deep > 100); assert.equal(left.size + deep, all);
console.log(`${held} hidden triangles found, none wrongly; of ${all} faces of a shore the ${deep} deepest are left out`);
