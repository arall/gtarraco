// node scripts/checks/shifts_lane_check.mjs: no shift starts, ends or walks along a lane away from a crossing.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { city } from './traffic_fixture.mjs';
import { Routines } from '../../src/street/routines.js';
import { Riders } from '../../src/street/riders.js';

const { crowd, traffic } = city(), book = crowd.routines = new Routines(crowd, { minute: 480 }), places = ['places', 'places_own'].flatMap((n) => JSON.parse(readFileSync(`public/city/${n}.json`)));
book.shops(new Map(places.filter((p) => !p.gone).map((p) => [p.id, p])).values()); new Riders(crowd, traffic, null, traffic.fleet()).shifts();
const middle = traffic.lanes.filter((q) => q.k !== 'living_street').flatMap((q) => [q, ...q.turns]).flatMap(({ line }) => Array.from({ length: Math.ceil(line.l * 2) }, (_, d) => { const a = line.at(d / 2, {}), b = line.at(Math.min(line.l, d / 2 + 0.3), {}), l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [a.x, a.z, (b.x - a.x) / l, (b.z - a.z) / l]; }));
const cells = new Map(), cell = (x, z) => `${Math.floor(x / 2)},${Math.floor(z / 2)}`;   // squares of 2 m: a point within 1.5 m is in one of the nine round it
for (const m of middle) { const k = cell(m[0], m[1]); if (cells.has(k)) cells.get(k).push(m); else cells.set(k, [m]); }
const near = (x, z) => [-2, 0, 2].flatMap((i) => [-2, 0, 2].flatMap((j) => cells.get(cell(x + i, z + j)) ?? [])).filter((m) => Math.hypot(m[0] - x, m[1] - z) < 1.5), bad = []; let ways = 0;
for (const s of book.list) {
  for (const n of [s.home, s.work]) if (near(...crowd.nodes[n]).length) bad.push(`${s.place.name}: an end in a lane at ${crowd.nodes[n].slice(0, 2)}`);
  if (!s.path.length) continue; ways++; let on = 0;
  for (const e of s.path) { if (e.cross) continue; const [a, b] = [crowd.nodes[e.a], crowd.nodes[e.b]], n = Math.ceil(e.l * 2), ux = (b[0] - a[0]) / e.l, uz = (b[1] - a[1]) / e.l; for (let i = 0; i < n; i++) if (near(a[0] + (b[0] - a[0]) * (i + 0.5) / n, a[1] + (b[1] - a[1]) * (i + 0.5) / n).some((m) => Math.abs(m[2] * ux + m[3] * uz) > Math.SQRT1_2)) on += e.l / n; }
  if (on > 2) bad.push(`${s.place.name}: ${on.toFixed(1)} m along a lane`);
}
console.log(`${book.list.length} shifts, ${ways} with a way on foot, ${bad.length} bad`, bad.join('; ')); assert.ok(ways > 150); assert.equal(bad.length, 0);
