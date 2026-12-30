// node scripts/checks/ground_speed_check.mjs — what is asked of the ground by the million while loading gives the same answers by the short way.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

registerHooks({ load(url, context, next) {
  if (!url.startsWith('file:') || url.includes('/node_modules/') || !url.includes('/src/')) return next(url, context);
  const path = new URL(url), json = path.pathname.endsWith('.json'), source = readFileSync(path, 'utf8');
  return { format: 'module', source: json ? `export default ${source}` : source.replaceAll('import.meta.env', "({ BASE_URL: '/' })"), shortCircuit: true };
} });
globalThis.window = globalThis.self = globalThis; globalThis.location = { search: '', hash: '' };
const { Porches, floorOf, reads, streetOf, streetSteps } = await import('../../src/fronts/floors.js'), { Track } = await import('../../src/city/railway.js');

// Nearest spot of a track, against the plain way
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, line = Array.from({ length: 60 }, (_, i) => [i * 13 + rnd() * 9, 40 * Math.sin(i / 7) + rnd() * 5]), track = new Track(line);
for (let k = 0; k < 4000; k++) {
  const x = rnd() * 900 - 60, z = rnd() * 260 - 130; let best = { s: 0, d: Infinity };
  for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz, t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < best.d) best = { d, s: track.sums[i - 1] + t * Math.sqrt(l2) }; }
  const got = track.near(x, z); assert.ok(Math.abs(got.d - best.d) < 1e-9 && Math.abs(got.s - best.s) < 1e-6);
}

// Floors of all porches: what is not read is made wrong on purpose
if (!existsSync('local/fronts.json')) { console.log('tracks agree; no described fronts here'); process.exit(0); }
const specs = JSON.parse(readFileSync('local/fronts.json')), city = JSON.parse(readFileSync('local/city.json')); let asked = 0, all = 0, spots = 0;
const top = (x, z) => 12 + 0.03 * x + 0.02 * z + 0.08 * Math.sin(x * 1.7) * Math.cos(z * 1.3), ground = { top: (x, z) => { asked++; return top(x, z); }, at: (x, z) => 12 + 0.03 * x + 0.02 * z };
const porches = new Porches(specs.walls ?? specs, city, ground);
for (const p of porches.rooms) {
  const f = (list) => { const s = list; let r; do r = s.next(); while (!r.done); return r.value; }, only = reads(p);
  asked = 0; const whole = streetOf(p.spec, p.L, p.E, p.foot, ground); all += asked; asked = 0; const part = f(streetSteps(p.spec, p.L, p.E, p.foot, ground, only)); const now = asked;
  const { x0, o0, step, nx, no } = part; for (let j = 0; j < no; j++) for (let i = 0; i < nx; i++) if (!only(x0 + i * step, o0 + j * step)) part.h[j * nx + i] = NaN;
  const a = floorOf(p, whole), b = floorOf(p, part); assert.equal(a.joins, b.joins, p.key);
  for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) { const x = p.X0 + (p.X1 - p.X0) * i / 12, o = -(p.T + p.deep) * j / 12, u = a.height(x, o), v = b.height(x, o); assert.ok(Math.abs(u - v) < 1e-6, `${p.key} at ${x.toFixed(2)}, ${o.toFixed(2)}: ${u} and ${v}`); spots++; }
  spots += 0; asked = 0; track.read = (track.read ?? 0) + now;
}
console.log(`tracks agree; ${porches.rooms.length} porches have the same floor at ${spots} spots with ${track.read} instead of ${all} questions`);
