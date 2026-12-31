import * as THREE from 'three';

/** Height of the street before a wall over the wall's foot, from the grid `streetOf` made; null where nobody measured it. */
export function streetAt(street, x, o) {
  if (!street) return null;
  const { x0, o0, step, nx, no, h } = street, u = Math.min(nx - 1.001, Math.max(0, (x - x0) / step)), v = Math.min(no - 1.001, Math.max(0, (o - o0) / step)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * nx + i;
  return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + nx] * (1 - a) + h[k + nx + 1] * a) * b;
}
const porchesOf = (spec) => (spec?.sections || []).flatMap((c) => (c.ground || []).filter((g) => g.kind === 'porch').map((g) => ({ c, g })));

/** The street round a wall that has a porch, as numbers the worker can take. left, right: its ends [x, z] seen from the street. */
export function streetOf(...wall) { const steps = streetSteps(...wall); for (;;) { const { done, value } = steps.next(); if (done) return value; } }

/** The same, stopping after every row: on a street with many surveys a long wall takes 20 ms, more than a frame has. `asked(x, o)`: only what will be read, the rest stays 0. */
export function* streetSteps(spec, left, right, foot, ground, asked = null) {
  if (!ground || !porchesOf(spec).length) return null;
  const len = Math.hypot(right[0] - left[0], right[1] - left[1]), X = [(right[0] - left[0]) / len, (right[1] - left[1]) / len], step = 0.25, x0 = -1.5, o0 = -7, nx = Math.ceil((len + 3) / step) + 1, no = Math.ceil(7.5 / step) + 1, h = new Float32Array(nx * no);
  for (let j = 0; j < no; j++) {
    const plain = ground.plain; ground.plain = false;   // houses may be measured from an older ground, the street never
    for (let i = 0; i < nx; i++) { const x = x0 + i * step, o = o0 + j * step; if (asked && !asked(x, o)) continue; h[j * nx + i] = ground.top(left[0] + X[0] * x - X[1] * o, left[1] + X[1] * x + X[0] * o) - foot; }
    ground.plain = plain; yield;
  }
  return { x0, o0, step, nx, no, h };
}

/** Convex rings [[x, z], ...] of the floors of all porches at street level: the paving is cut out there, a little under the walls too. */
export function porchFloors(specs, city, ground) {
  const list = new Porches(specs, city, ground).list, out = [];
  for (const { g, at, T, X0, X1, deep, F, foot, world } of list) {
    const a = at[0].x0, e = at.at(-1).x1, street = ground.top(...world((a + e) / 2, 0.4));
    if (Math.abs(foot + F - street) > 1) continue;   // the ground is still the old one here, up to 0.7 m off
    const ring = (...p) => out.push(p.map(([x, o]) => world(x, o)));
    ring([a, 0.005], [e, 0.005], [e, -T], [a, -T]);
    if (g.plan) for (const t of THREE.ShapeUtils.triangulateShape(g.plan.map((p) => new THREE.Vector2(...p)), [])) ring(...t.map((k) => g.plan[k]));
    else if (deep) {
      // At an open exit there is no back wall to hide a cut beyond the floor.
      const end = -T - deep + (g.back === 'open' && Number.isFinite(g.exitLevel) ? 0.01 : -0.12);
      ring([X0 - 0.12, -T], [X1 + 0.12, -T], [X1 + 0.12, end], [X0 - 0.12, end]);
    }
    for (const q of doors(g.left)) { const t = q.thick ?? 0.5; ring([X0, -T - q.x0], [X0, -T - q.x1], [X0 - t - 0.1, -T - q.x1], [X0 - t - 0.1, -T - q.x0]); }
    for (const q of doors(g.right)) { const t = q.thick ?? 0.5; ring([X1, -T - deep + q.x0], [X1, -T - deep + q.x1], [X1 + t + 0.1, -T - deep + q.x1], [X1 + t + 0.1, -T - deep + q.x0]); }
  }
  return out;
}

const known = new WeakMap();
/** The box of a ring and the way it turns: asked for again with every piece of paving. */
const shapeOf = (ring) => {
  let shape = known.get(ring);
  if (!shape) {
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
    known.set(ring, shape = { box: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], way: Math.sign(ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) || 1 });
  }
  return shape;
};

/** What is left of convex pieces when a convex ring is taken out of them. */
const less = (polys, ring, { box, way }) => polys.flatMap((poly) => {
  if (poly.every((p) => p[0] <= box[0]) || poly.every((p) => p[0] >= box[1]) || poly.every((p) => p[1] <= box[2]) || poly.every((p) => p[1] >= box[3])) return [poly];
  const out = []; let rest = poly;
  for (let i = 0; i < ring.length && rest.length > 2; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], side = (v) => ((q[0] - p[0]) * (v[1] - p[1]) - (q[1] - p[1]) * (v[0] - p[0])) * way, a = [], b = [];
    rest.forEach((v, k) => { const w = rest[(k + 1) % rest.length], s = side(v), t = side(w); if (s >= 0) a.push(v); if (s <= 0) b.push(v); if (s * t < 0) { const u = s / (s - t), m = [v[0] + (w[0] - v[0]) * u, v[1] + (w[1] - v[1]) * u]; a.push(m); b.push(m); } });
    if (b.length > 2) out.push(b); rest = a;
  }
  return rest.length > 2 ? out : [poly];
});
/** What is left of convex pieces when convex rings are taken out of them. */
export function without(polys, rings) {
  // Cutting never makes them reach further, and most rings lie in other streets.
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const poly of polys) for (const p of poly) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  for (let i = 0; i < rings.length; i++) { const shape = shapeOf(rings[i]), { box } = shape; if (!(x1 <= box[0] || x0 >= box[1] || z1 <= box[2] || z0 >= box[3])) polys = less(polys, rings[i], shape); }
  return polys;
}

const lim = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
/** Height of the floor of a porch over the foot of its wall: level with the street at its openings, its own height at the back. */
export function floorOf({ g, at, F, T, X0, X1, deep, face = 0 }, street) {
  const back = face - T, o1 = back - deep, right = g.right === 'open', left = g.left === 'open';
  const ends = at.flatMap((k) => [k.x0, k.x1]).map((x) => streetAt(street, x, face + 0.3)), joins = !g.stepped && ends.every((h) => h !== null && Math.abs(h - F) < 0.5), D = (x, o) => (joins ? streetAt(street, x, o) - F + 0.004 : 0);
  const height = (x, o) => {
    if (!joins) return F;
    const df = D(x, face + 0.3); if (o >= back - 1e-4) return F + df;
    const a = lim((back - o) / Math.max(0.3, back - o1), 0, 1);
    if (!right && !left) {
      // A through passage may emerge on a higher street. Keep the entrance test local.
      if (g.back === 'open' && Number.isFinite(g.exitLevel)) return mix(F + df, g.exitLevel, a);
      return F + df * (1 - a);
    }
    const b = lim((right ? X1 - x : x - X0) / (X1 - X0), 0, 1), dr = D(right ? X1 + T + 0.3 : X0 - T - 0.3, o); return F + (df * b * (1 - a) + dr * a * (1 - b)) / Math.max(1e-4, a + b);
  };
  return { joins, height };
}

/** Which spots of the grid `floorOf` reads: the street 30 cm before the wall, and beyond an open side. */
export const reads = ({ g, T, X0, X1, L, E, face = 0 }) => { const near = (v, w) => Math.abs(v - w) < 0.2501, len = Math.hypot(E[0] - L[0], E[1] - L[1]), held = (x) => Math.min(-1.5 + Math.ceil((len + 3) / 0.25) * 0.25, Math.max(-1.5, x)), beyond = [g.right === 'open' && held(X1 + T + 0.3), g.left === 'open' && held(X0 - T - 0.3)].filter((v) => v !== false); return (x, o) => near(o, face + 0.3) || beyond.some((v) => near(x, v)); };
/**
 * The same for a whole wall that is to be built. Its bands may bring a porch forward, so the street is read from the wall out to beyond the furthest of them;
 * the builder (more.js) takes the sides of the room from `inner` even where the porch has a plan, `measure` from the plan: both are asked for.
 */
export function readsOf(spec, L, E) {
  const all = porchesOf(spec).map(({ c, g }) => {
    const outs = [0, ...(c.bands || []).map((b) => (b.out || 0) + 0.004)], open = g.right === 'open' || g.left === 'open', ways = open ? [measure(g, c), ...(g.plan ? [measure({ ...g, plan: undefined }, c)] : [])] : [];
    return { least: Math.min(...outs) + 0.3 - 0.2501, most: Math.max(...outs) + 0.3 + 0.2501, sides: ways.map((m) => reads({ ...m, L, E })) };
  });
  return (x, o) => all.some((q) => (o > q.least && o < q.most) || q.sides.some((side) => side(x, o)));
}
/** Measures of a porch, in metres along its wall and out from it. */
export function measure(g, c) {
  const wide = g.x1 - g.x0, at = (g.openings?.length ? g.openings.map((q) => ({ x0: g.x0, x1: g.x1, h0: g.h0, h1: g.h1, ...q })) : (g.xs?.length ? g.xs : [g.x0]).map((x) => ({ x0: x, x1: x + wide, h0: g.h0, h1: g.h1 }))).sort((p, q) => p.x0 - q.x0), T = g.thick ?? 0.5;
  let [X0, X1] = g.inner || [Math.max(c.x0 + 0.05, at[0].x0 - 0.35), Math.min(c.x1 - 0.05, at.at(-1).x1 + 0.35)], deep = g.deep ?? 3;
  if (g.plan) { X0 = Math.min(...g.plan.map((p) => p[0])); X1 = Math.max(...g.plan.map((p) => p[0])); deep = -T - Math.min(...g.plan.map((p) => p[1])); }
  return { g, at, T, X0, X1, deep, F: g.level ?? Math.min(...at.map((q) => q.h0)), H: g.ceiling?.h ?? Math.max(...at.map((q) => q.h1)) + (g.ceiling?.style?.includes('vault') ? 0.3 : 0.12) };
}
const doors = (side) => (typeof side === 'object' && side ? (side.ground || []).filter((q) => q.kind === 'porch') : []), linked = (side) => side === 'open' || doors(side).length > 0;
const cutAt = (list) => (a, e, f) => { const cuts = [...new Set([0, 1, ...list(a, e).filter((s) => s > 0.001 && s < 0.999)])].sort((p, q) => p - q), P = (s) => [mix(a[0], e[0], s), mix(a[1], e[1], s)]; return cuts.slice(1).map((s, i) => ({ s0: cuts[i], s1: s, a: P(cuts[i]), e: P(s), ...f(P((cuts[i] + s) / 2)) })); };

const ownOf = ({ L, X }, [x, z]) => [(x - L[0]) * X[0] + (z - L[1]) * X[1], (z - L[1]) * X[0] - (x - L[0]) * X[1]];
function within(p, at, more = 0) { const [x, o] = ownOf(p, at); return o < -0.05 && o > -p.T - p.deep + 0.05 && x > p.X0 + (linked(p.g.left) && more ? -more : 0.05) && x < p.X1 - (linked(p.g.right) && more ? -more : 0.05); }
export function over(rooms, a, e) {
  const mx = (a[0] + e[0]) / 2, mz = (a[1] + e[1]) / 2, near = rooms.filter(({ L, E }) => Math.min(Math.hypot(L[0] - mx, L[1] - mz), Math.hypot(E[0] - mx, E[1] - mz)) < 40);
  if (!near.length) return [{ s0: 0, s1: 1, a, e, lift: null }];
  const lines = (u, v) => near.flatMap((p) => { const [x0, o0] = ownOf(p, u), [x1, o1] = ownOf(p, v); return [[x0, x1, [p.X0 - 0.7, p.X0 + 0.05, p.X1 - 0.05, p.X1 + 0.7]], [o0, o1, [-0.05, -p.T - p.deep + 0.05]]].flatMap(([s, t, vs]) => vs.map((q) => (Math.abs(t - s) < 1e-6 ? -1 : (q - s) / (t - s)))); });
  return cutAt(lines)(a, e, (m) => { const p = near.find((q) => within(q, m, 0.7)); return { lift: p ? p.foot + p.H - 0.02 : null }; });
}

/** All porches one can walk into: what the walls of the plan leave open for them, what stops the rider in them, and where he stands. */
export class Porches {
  constructor(specs, city, ground) {
    this.list = []; this.walls = new Map(); this.ground = ground;
    const plain = ground.plain;
    for (const b of specs ? city.buildings : []) {
      if (b.gone) continue;
      const r = b.r[0], n = r.length / 2;
      for (let i = 0; i < n; i++) {
        const key = `${b.id}_${i}`, spec = specs[key], found = porchesOf(spec); if (!found.length) continue;
        const j = (i + 1) % n, L = [r[2 * j], r[2 * j + 1]], E = [r[2 * i], r[2 * i + 1]], len = Math.hypot(E[0] - L[0], E[1] - L[1]), X = [(E[0] - L[0]) / len, (E[1] - L[1]) / len], foot = ground.at((L[0] + E[0]) / 2, (L[1] + E[1]) / 2);
        const world = (x, o) => [L[0] + X[0] * x - X[1] * o, L[1] + X[1] * x + X[0] * o], own = ([x, z]) => [(x - L[0]) * X[0] + (z - L[1]) * X[1], (z - L[1]) * X[0] - (x - L[0]) * X[1]];
        for (const { c, g } of found) {
          const p = { ...measure(g, c), key, house: b.id, spec, L, E, foot, world, own };
          ground.plain = false;
          for (const q of p.at) q.open = q.x1 - q.x0 >= 1.2 && q.h1 - p.F > 1.9 && Math.abs(foot + p.F - ground.top(...world((q.x0 + q.x1) / 2, 0.4))) < 0.35 + 0.05;
          ground.plain = plain;
          p.X = X; this.list.push(p);
          if (!this.walls.has(key)) this.walls.set(key, []);
          this.walls.get(key).push(p);
        }
      }
    }
    // One without a room of its own is a way only where it leads into the room of another.
    const rooms = this.list.filter((p) => p.deep >= 0.6 && p.at.some((q) => q.open));
    this.rooms = rooms.filter((p) => rooms.includes(p));
    for (const p of this.list) if (!this.rooms.includes(p)) for (const q of p.at) q.open &&= p.deep < 0.6 && this.rooms.some((r) => r !== p && this.within(r, p.world((q.x0 + q.x1) / 2, -p.T - 0.5)));
  }

  /** Is a place in the room of a porch? `more`: how far to go on where its sides lead further. */
  within(p, at, more = 0) { return within(p, at, more); }

  /** A wall of the plan in pieces {a, e, s0, s1, lift}: over a porch it begins at `lift`, elsewhere lift is null. */
  over(a, e) { return over(this.rooms, a, e); }

  /** The rooms as a worker can be told them; `over` takes them too. */
  plain() { return this.rooms.map(({ L, E, X, X0, X1, T, H, deep, foot, g }) => ({ L, E, X, X0, X1, T, H, deep, foot, g: { left: g.left, right: g.right } })); }

  /** The parts of a wall of the plan that stop the rider; `key`: the wall, if it is described. */
  stops(a, e, key) {
    const own = this.walls.get(key)?.filter((p) => p.at.some((q) => q.open));
    if (own?.length) return cutAt((u, v) => own.flatMap((p) => { const x0 = p.own(u)[0], x1 = p.own(v)[0]; return p.at.filter((q) => q.open).flatMap((q) => [q.x0, q.x1]).map((x) => (x - x0) / (x1 - x0)); }))(a, e, (m) => ({ way: own.some((p) => { const x = p.own(m)[0]; return p.at.some((q) => q.open && x > q.x0 && x < q.x1); }) })).filter((q) => !q.way);
    return this.over(a, e).filter((q) => q.lift === null);
  }

  /** Puts blocks at the inner walls, the back, the cheeks of the openings and the piers. */
  block(blocks) {
    for (const p of this.list) {
      const { T, X0, X1, deep, world, g } = p, top = p.foot + p.H, line = (u, v) => blocks.add(world(...u), world(...v), top);
      const ways = p.at.filter((q) => q.open); if (!ways.length) continue;
      /** A wall from u to v without its openings [from, to], in metres from u; each opening has cheeks `thick` deep towards `out`. */
      const wall = (u, v, gaps, thick, out) => {
        const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, P = (d, k = 0) => [u[0] + (v[0] - u[0]) / l * d + out[0] * k, u[1] + (v[1] - u[1]) / l * d + out[1] * k]; let from = 0;
        for (const [a, e] of [...gaps].sort((s, t) => s[0] - t[0])) { if (a > from) line(P(from), P(a)); for (const d of [a, e]) if (thick > 0.03) line(P(d), P(d, thick)); from = e; }
        if (from < l) line(P(from), P(l));
      };
      const lo = Math.min(X0, ...ways.map((q) => q.x0)), hi = Math.max(X1, ...ways.map((q) => q.x1));
      wall([lo, -T], [hi, -T], ways.map((q) => [q.x0 - lo, q.x1 - lo]), T, [0, 1]);
      if (deep >= 0.6) {
        const side = (s, x, out, flip) => { if (s === 'open') return; const d = doors(s).filter((q) => q.x1 - q.x0 >= 1.2); wall([x, flip ? -T - deep : -T], [x, flip ? -T : -T - deep], d.map((q) => [Math.max(0, q.x0), Math.min(deep, q.x1)]), Math.max(0, ...d.map((q) => q.thick ?? 0.5)), out); };
        side(g.left, X0, [-1, 0], false); side(g.right, X1, [1, 0], true); if (g.back !== 'open') line([X0, -T - deep], [X1, -T - deep]);
      }
      for (const x of g.piers?.at || []) { const o = -(g.piers.o ?? T / 2), r = (g.piers.w || 0.4) / 2; line([x - r, o - r], [x + r, o + r]); line([x - r, o + r], [x + r, o - r]); }
    }
  }

  /** From now on the ground knows the floors of the porches. */
  teach() {
    const { ground } = this, top = ground.top.bind(ground), floors = this.rooms.map((p) => { const { height } = floorOf(p, streetOf(p.spec, p.L, p.E, p.foot, ground, reads(p))), c = p.world((p.X0 + p.X1) / 2, -p.T - p.deep / 2); return { p, height, c, r: Math.hypot(p.X1 - p.X0 + 1.4, p.deep + p.T) / 2 + 0.6 }; });
    ground.top = (x, z) => {
      for (const { p, height, c, r } of floors) {
        if (Math.abs(x - c[0]) > r || Math.abs(z - c[1]) > r) continue;
        const [u, o] = p.own([x, z]), near = o > -p.T ? p.at.some((q) => u > q.x0 && u < q.x1) : u > p.X0 - (linked(p.g.left) ? 0.35 : 0) && u < p.X1 + (linked(p.g.right) ? 0.35 : 0);
        if (near && o < 0 && o > -p.T - p.deep) return p.foot + height(lim(u, p.X0, p.X1), o);
      }
      return top(x, z);
    };
  }

  /** Houses one can look through from one side to another. */
  through(id) { return this.rooms.some((p) => p.house === id && (linked(p.g.left) || linked(p.g.right))); }
}
