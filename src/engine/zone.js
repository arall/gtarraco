import { sites } from '../ui/atlas.js';

/**
 * ?at= starts the game at one spot and builds only what stands near it, for looking at a piece of work without waiting for the town.
 * at: x,z | x,z,tx,tz (looking at tx,tz) | the id of a house | a name of the map or of a street, or part of it (estacio, "carrer major"). r: metres, 180 unless given.
 * The ground is prepared as always, so all heights are the true ones. Beyond the circle there are no houses, paving, trees or landmarks, and there may be holes where these stand.
 * Not for judging speed, and what hangs on the order of all things (shapes of trees, letters of signs made by rule) may differ from the whole town.
 */
const ask = new URLSearchParams(location.search), plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'").toLowerCase().trim();

/** Where to stand to look at a spot: the nearest point of a road, though not on top of it. */
function before(city, [x, z]) {
  let best = null;
  for (const { p } of [...city.streets, ...city.roads]) for (let i = 1; i < p.length; i++) {
    const [a, b] = [p[i - 1], p[i]], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), q = [a[0] + dx * t, a[1] + dz * t], d = Math.hypot(q[0] - x, q[1] - z);
    if (d > 3 && (!best || d < best.d)) best = { d, q };
  }
  return { x: best.q[0], z: best.q[1], to: [x, z] };
}

function find(city, places, at) {
  const n = at.split(',').map(Number);
  if (n.length > 1 && n.every(Number.isFinite)) return { x: n[0], z: n[1], to: n.length > 3 ? [n[2], n[3]] : [n[0], n[1] - 1] };
  const house = city.buildings.find((b) => b.id === at.replace(/_\d+$/, ''));
  if (house) { const r = house.r[0], m = [0, 1].map((k) => r.reduce((s, v, i) => s + (i % 2 === k ? v : 0), 0) / (r.length / 2)); return before(city, m); }
  const name = plain(at), pick = (list, of) => list.find((e) => plain(of(e)) === name) || list.find((e) => plain(of(e)).includes(name));
  const place = pick(places, (p) => p.name); if (place) return place;
  const site = pick(sites, (s) => s[2]); if (site) return before(city, site);
  const street = pick(city.streets.filter((s) => s.n), (s) => s.n); if (!street) return null;
  const i = Math.max(1, Math.floor(street.p.length / 2)), [a, b] = [street.p[i - 1], street.p[i]]; return { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, to: b };
}

/** null without ?at=, else { place, r, holds(x, z), meets(x0, x1, z0, z1) }. */
export function zoneOf(city, places) {
  const at = ask.get('at'); if (!at) return null;
  const place = find(city, places, at); if (!place) { console.error(`?at=${at}: no such place, house or street; the whole town is loaded`); return null; }
  const r = +ask.get('r') || 180, { x, z } = place;
  console.info(`?at=${at}: only ${r} m round ${Math.round(x)}, ${Math.round(z)}`);
  return { place, r, holds: (a, b) => Math.hypot(a - x, b - z) < r, meets: (x0, x1, z0, z1) => Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(z0 - z, z - z1, 0)) < r };
}
