// node scripts/checks/place_doors_check.mjs [--all]: does every shop open before its own entrance? Looks at the doors that were read from a described front
// (scripts/city/place_doors.py, or by hand in places_own.json): within 1 m of an opening of that wall, near the sign that names the place, and outside every house.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const json = (f) => JSON.parse(readFileSync(f)), houses = json('local/city.json').buildings.filter((b) => !b.gone), byId = new Map(houses.map((b) => [b.id, b]));
const places = [...new Map(['places', 'places_own'].flatMap((n) => json(`public/city/${n}.json`)).filter((p) => !p.gone).map((p) => [p.id, p])).values()], own = new Set(json('public/city/places_own.json').map((p) => p.id));
const box = new Map(houses.map((b) => { const r = b.r[0], x = r.filter((_, i) => !(i % 2)), z = r.filter((_, i) => i % 2); return [b, [Math.min(...x), Math.max(...x), Math.min(...z), Math.max(...z)]]; }));
const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const houseAt = (x, z) => houses.find((b) => { const [a, c, d, e] = box.get(b); return x > a && x < c && z > d && z < e && inRing(b.r[0], x, z) && !b.r.slice(1).some((r) => inRing(r, x, z)); });
const KINDS = ['shop', 'glazing', 'roller', 'porch', 'door', 'gate', 'garage'];

/** What is wrong with the door of a place, or nothing. */
export function fault(p) {
  const [x, z] = p.door, inside = houseAt(x, z); if (inside) return `its door lies inside house ${inside.id}`;
  const [id, edge] = p.wall.split('_'), file = `local/fronts/${p.wall}.json`; if (!byId.has(id) || !existsSync(file)) return `no front ${p.wall}`;
  const r = byId.get(id).r[0], n = r.length / 2, i = +edge, j = (i + 1) % n, q = [r[j * 2], r[j * 2 + 1]], long = Math.hypot(r[i * 2] - q[0], r[i * 2 + 1] - q[1]), u = [(r[i * 2] - q[0]) / long, (r[i * 2 + 1] - q[1]) / long];
  const along = (x - q[0]) * u[0] + (z - q[1]) * u[1], off = Math.abs((x - q[0]) * u[1] - (z - q[1]) * u[0]), sections = json(file).sections, beside = (o) => Math.max(0, o.x0 - along, along - o.x1);
  const gap = Math.min(...sections.flatMap((s) => s.ground ?? []).filter((o) => KINDS.includes(o.kind)).map((o) => Math.hypot(beside(o), off))), sign = Math.min(...sections.flatMap((s) => s.extras ?? []).filter((o) => o.text && 'x0' in o).map(beside));
  if (own.has(p.id)) return off > 1.2 || along < 0 || along > long ? `it stands ${off.toFixed(1)} m before its wall` : '';   // settled by hand: some have no opening in the front
  return gap > 1.05 ? `${gap.toFixed(1)} m from the nearest opening of its front` : sign > 2.5 ? `${sign.toFixed(1)} m from the nearest sign of its front` : '';
}

const read = places.filter((p) => p.door && p.wall), bad = [...read.map((p) => [p, fault(p)]), ...places.filter((p) => p.door && !p.wall).map((p) => [p, houseAt(...p.door) ? 'its door lies inside a house' : ''])].filter(([, f]) => f), rest = places.filter((p) => !p.door);
for (const [p, f] of bad) console.log('BAD ', p.id, f);
if (process.argv.includes('--all')) for (const p of rest) console.log('no described front:', p.id);
console.log(`${places.length} places, ${read.length} with the door of their front, ${bad.length} bad; ${rest.length} without one keep to the wall towards the nearest street`);
// Doors moved on purpose must be told
const one = read.find((p) => !own.has(p.id)); assert.ok(fault({ ...one, door: [one.door[0] + 6, one.door[1] + 6] })); assert.ok(fault({ ...one, door: [one.x + (one.x - one.door[0]) * 2, one.z + (one.z - one.door[1]) * 2] }));
assert.equal(bad.length, 0); assert.ok(read.length > 150);
