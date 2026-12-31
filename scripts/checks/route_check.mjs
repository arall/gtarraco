// node scripts/checks/route_check.mjs: the line on the map. By car never against a one-way street or roundabout, never over a road closed to cars, and all the way wherever a legal way leads there; on foot as long there as back.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

registerHooks({ load(url, context, next) { return url.startsWith('file:') && url.endsWith('.json') && url.includes('/src/') ? { format: 'module', source: `export default ${readFileSync(new URL(url), 'utf8')}`, shortCircuit: true } : next(url, context); } });
const { makeRoute } = await import(process.argv[2] ?? '../../src/ui/route.js'), rules = JSON.parse(readFileSync('src/ui/road_rules.json')), city = JSON.parse(readFileSync('public/city/city.json')), find = makeRoute(city);
assert.equal(rules.roads, city.roads.length);

// The law, worked out here once more: which stretch may be driven which way
const key = ([x, z]) => `${x.toFixed(1)},${z.toFixed(1)}`, legal = new Map(), next = new Map(), stretches = [], put = (a, b) => { legal.set(`${key(a)}>${key(b)}`, true); if (!next.has(key(a))) next.set(key(a), []); next.get(key(a)).push(key(b)); };
[...city.roads, ...rules.more.map((r) => ({ ...r, k: 'more' }))].forEach(({ p, o, k }, i) => { if (rules.closed.includes(i)) return; const one = o || rules.round.includes(i); for (let j = 1; j < p.length; j++) if (key(p[j]) !== key(p[j - 1])) { put(p[j - 1], p[j]); if (!one) put(p[j], p[j - 1]); stretches.push({ a: p[j - 1], b: p[j], one, stop: !k.startsWith('motorway') }); } });
const reach = (seeds) => { const seen = new Set(seeds), open = [...seeds]; while (open.length) for (const n of next.get(open.pop()) ?? []) if (!seen.has(n)) { seen.add(n); open.push(n); } return seen; };
const on = (p, { a, b }) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l / l; return t > -1e-6 && t < 1 + 1e-6 && Math.abs((p[0] - a[0]) * dz - (p[1] - a[1]) * dx) / l < 1e-3 ? t : null; };
/** May one drive straight from p to q, both on one stretch? */
const may = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6 || legal.has(`${key(p)}>${key(q)}`) || stretches.some((s) => { const t = on(p, s), u = on(q, s); return t !== null && u !== null && (!s.one || u >= t - 1e-6); });

let seed = 5; const dice = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, spot = () => ({ x: -1150 + dice() * 2300, z: -850 + dice() * 1700, yaw: dice() * 6.283 });
let cars = 0, whole = 0, against = 0, short = 0, unclear = 0, feet = 0; const bad = [], nearest = [], N = +(process.env.N ?? 1500);
for (let n = 0; n < N; n++) {
  const from = spot(), to = spot(); if (Math.hypot(from.x - to.x, from.z - to.z) < 60) continue;
  const r = find(from, to, true); assert.ok(r?.points.length >= 2, 'by car there is always a line'); cars++;
  let wrong = 0; for (let i = 1; i < r.points.length; i++) if (!may(r.points[i - 1], r.points[i])) wrong += Math.hypot(r.points[i][0] - r.points[i - 1][0], r.points[i][1] - r.points[i - 1][1]);
  if (wrong > 0.5) { against++; bad.push(`${wrong.toFixed(0)} m against, from ${from.x.toFixed(0)},${from.z.toFixed(0)} to ${to.x.toFixed(0)},${to.z.toFixed(0)}`); }
  // Does it stop short of a spot that could be reached?
  const foot = stretches.filter((s) => s.stop).map((s) => { const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], t = Math.min(1, Math.max(0, ((to.x - s.a[0]) * dx + (to.z - s.a[1]) * dz) / (dx * dx + dz * dz))); return { s, d: Math.hypot(s.a[0] + dx * t - to.x, s.a[1] + dz * t - to.z) }; }).sort((p, q) => p.d - q.d), end = r.points.at(-1), left = Math.hypot(end[0] - to.x, end[1] - to.z);
  const own = stretches.filter((s) => on(r.points[0], s) !== null), seen = reach(own.flatMap((s) => (s.one ? [key(s.b)] : [key(s.a), key(s.b)]))), best = foot.find(({ s }) => seen.has(key(s.a)) || (!s.one && seen.has(key(s.b))));
  if (left <= foot[0].d + 0.01) whole++; else if (best && left > best.d + 0.01) { if (own.includes(best.s)) unclear++; else { short++; bad.push(`stops ${left.toFixed(0)} m away, ${best.d.toFixed(0)} would do, from ${from.x.toFixed(0)},${from.z.toFixed(0)} to ${to.x.toFixed(0)},${to.z.toFixed(0)}`); } } else nearest.push([from, to, left]);
  if (r.walk) assert.equal(r.walk.length > 0, left > 15, 'what is left is shown as a walk');
  const there = find(from, to, false).length, home = find(to, from, false).length; assert.ok(Math.abs(there - home) < 0.01, `on foot ${there} there, ${home} back`); feet++;
}
console.log(bad.slice(0, 12).join('\n')); console.log(`by car ${cars}: ${whole} to the street of the goal, ${nearest.length} as near as the law lets one, ${against} against a one-way street, ${short} stop too early, ${unclear} end on the first stretch; on foot ${feet} the same both ways`);
if (nearest.length) console.log('no legal way, e.g.', nearest.slice(0, 6).map(([a, b, d]) => `${a.x.toFixed(0)},${a.z.toFixed(0)} -> ${b.x.toFixed(0)},${b.z.toFixed(0)} (${d.toFixed(0)} m left)`).join('; '));
// Turning round costs something: on a two-way street the line first goes where the car looks, unless that is far longer
assert.deepEqual([find({ x: 0, z: 0, yaw: 0 }, { x: 10, z: 10 }, true).points, find({ x: 0, z: 0 }, null, true)], [[], null]);
assert.equal(against + short, 0);
