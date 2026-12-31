import rules from './road_rules.json';   // scripts/city/road_rules.py

const CLOSE = 40, WALK = 15, TURN = 60;   // metres: from which one sees the place and needs no line; that are shown as a walk at its end; that turning a car round is worth

/** What the line is drawn in, by whom it leads to: the place the player marked, the mission, work. */
export const INK = { mark: '#ff4f8b', mission: '#f2b51f', work: '#4fc27a' };
/** Draws the found way: what is driven whole, what is left to walk in dots. `metre`: pixels for one. */
export function stroke(c, { points, walk }, kind, metre, wide) {
  const line = (list) => { c.beginPath(); for (const p of list) c.lineTo(...p); c.lineWidth = wide * 1.6 / metre; c.strokeStyle = '#14181dc0'; c.stroke(); c.lineWidth = wide / metre; c.strokeStyle = INK[kind]; c.stroke(); };
  if (points.length) line(points); if (walk.length) { c.setLineDash([0.1, wide * 2 / metre]); line(walk); c.setLineDash([]); }
}

/** The way along the streets to a place, for the line on the map. By car one keeps to the roads and their direction, else every street will do, both ways. */
class Net {
  constructor(lines) {
    this.nodes = []; this.edges = []; const known = new Map(), node = ([x, z]) => { const k = `${x.toFixed(1)},${z.toFixed(1)}`; if (!known.has(k)) { known.set(k, this.nodes.length); this.nodes.push({ x, z, into: [], from: [], group: -1 }); } return known.get(k); };
    for (const { p, one, stop } of lines) for (let i = 1; i < p.length; i++) { const a = node(p[i - 1]), b = node(p[i]); if (a !== b) this.edges.push({ a, b, l: Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), one, stop }); }
    // only what hangs together with most of the town
    const next = this.nodes.map(() => []); for (const e of this.edges) { next[e.a].push(e.b); next[e.b].push(e.a); }
    const sizes = []; this.nodes.forEach((n, i) => { if (n.group >= 0) return; const g = sizes.length, open = [i]; n.group = g; let size = 0; while (open.length) { size++; for (const j of next[open.pop()]) if (this.nodes[j].group < 0) { this.nodes[j].group = g; open.push(j); } } sizes.push(size); });
    const main = sizes.indexOf(Math.max(...sizes)); this.edges = this.edges.filter((e) => this.nodes[e.a].group === main);
    const tie = (a, b, l) => { this.nodes[a].from.push([b, l]); this.nodes[b].into.push([a, l]); }; for (const e of this.edges) { tie(e.a, e.b, e.l); if (!e.one) tie(e.b, e.a, e.l); }
  }

  /** The nearest spot on a street; `range(edge)` gives the part of it that counts, [from, to] in shares, or null. */
  foot(x, z, range = () => [0, 1]) {
    let best = null;
    for (const e of this.edges) {
      const part = range(e); if (!part) continue;
      const a = this.nodes[e.a], b = this.nodes[e.b], dx = b.x - a.x, dz = b.z - a.z, k = Math.min(part[1], Math.max(part[0], ((x - a.x) * dx + (z - a.z) * dz) / (e.l * e.l))), X = a.x + dx * k, Z = a.z + dz * k, d = Math.hypot(X - x, Z - z);
      if (!best || d < best.d) best = { e, k, x: X, z: Z, d };
    }
    return best;
  }

  /** Distances from the nodes `seeds` [distance, node] to all others, and the node one came by. `ways`: 'from' as one drives, 'into' backwards. */
  field(seeds, ways) {
    const far = new Float64Array(this.nodes.length).fill(Infinity), by = new Int32Array(this.nodes.length).fill(-1), heap = [];
    const put = (d, i) => { let n = heap.push([d, i]) - 1; while (n) { const p = (n - 1) >> 1; if (heap[p][0] <= heap[n][0]) break; [heap[p], heap[n]] = [heap[n], heap[p]]; n = p; } };
    const take = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; for (let n = 0; ;) { let c = 2 * n + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[n][0] <= heap[c][0]) break; [heap[c], heap[n]] = [heap[n], heap[c]]; n = c; } } return top; };
    for (const [d, i] of seeds) if (d < far[i]) { far[i] = d; put(d, i); }
    while (heap.length) { const [d, i] = take(); if (d > far[i]) continue; for (const [j, l] of this.nodes[i][ways]) if (d + l < far[j]) { far[j] = d + l; by[j] = i; put(far[j], j); } }
    return { far, by };
  }

  /** From the foot `start` to the foot `goal` with the `field` of the goal: the spots between, or null where no way leads there. `yaw`: which way the car looks. */
  way(start, goal, { far, by }, yaw) {
    const { e, k } = start; if (e === goal.e && (!e.one || goal.k >= k)) return [];
    const [a, b] = [this.nodes[e.a], this.nodes[e.b]], back = yaw !== undefined && !e.one ? (-Math.sin(yaw) * (b.x - a.x) - Math.cos(yaw) * (b.z - a.z)) / e.l : 0;   // 1 looking to b, -1 to a
    const to = far[e.b] + e.l * (1 - k) + (back < -0.5 ? TURN : 0), off = e.one ? Infinity : far[e.a] + e.l * k + (back > 0.5 ? TURN : 0); if (Math.min(to, off) === Infinity) return null;
    const list = []; for (let i = off < to ? e.a : e.b; i >= 0; i = by[i]) list.push([this.nodes[i].x, this.nodes[i].z]); return list;
  }
}

export function makeRoute(city) {
  const nets = {}, round = new Set(rules.round), closed = new Set(rules.closed); let known = null;
  if (rules.roads !== city.roads.length) console.error('road_rules.json is of another map: run scripts/city/road_rules.py');
  const lines = (car) => (car ? city.roads.map(({ p, o, k }, i) => ({ p, one: !!o || round.has(i), stop: !k.startsWith('motorway'), shut: closed.has(i) })).filter((r) => !r.shut) : [...city.streets, ...city.roads].map(({ p }) => ({ p, one: false, stop: true }))).concat(rules.more.map(({ p, o }) => ({ p, one: car && !!o, stop: true })));
  const measure = (points) => points.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0), 0);
  /** `to` { x, z }: { points: [[x, z], ...], walk, length } from `from` { x, z, yaw }, or null. `walk`: the end that is gone on foot, [[x, z], [x, z]] or empty. */
  return (from, to, car) => {
    if (!to) return null;
    const straight = Math.hypot(to.x - from.x, to.z - from.z); if (straight < CLOSE) return { points: [], walk: [], length: straight };
    const net = nets[car] ??= new Net(lines(car)); if (!net.edges.length) return null;
    if (known?.net !== net || known.x !== to.x || known.z !== to.z) { const goal = net.foot(to.x, to.z, (e) => e.stop && [0, 1]), { e, k } = goal; known = { net, x: to.x, z: to.z, goal, field: net.field([[e.l * k, e.a], ...(e.one ? [] : [[e.l * (1 - k), e.b]])], 'into') }; }
    let { goal, field } = known; const start = net.foot(from.x, from.z); let between = net.way(start, goal, field, car ? from.yaw : undefined);
    if (!between) {   // no car may go there: as near as it may, and the rest on foot
      const { e, k } = start, { far, by } = net.field([[e.l * (1 - k), e.b], ...(e.one ? [] : [[e.l * k, e.a]])], 'from');
      goal = net.foot(to.x, to.z, (f) => f.stop && (far[f.a] < Infinity || (!f.one && far[f.b] < Infinity) ? [0, 1] : f === e ? [k, 1] : null)) ?? { ...start, d: Math.hypot(start.x - to.x, start.z - to.z) }; between = [];
      if (goal.e !== e || (e.one && goal.k < k)) { const { e: f, k: q } = goal, side = !f.one && far[f.b] + f.l * (1 - q) < far[f.a] + f.l * q ? f.b : f.a; for (let i = side; i >= 0; i = by[i]) between.unshift([net.nodes[i].x, net.nodes[i].z]); }
    }
    const points = [[start.x, start.z], ...between, [goal.x, goal.z]], walk = goal.d > WALK ? [[goal.x, goal.z], [to.x, to.z]] : [];
    return { points, walk, length: start.d + goal.d + measure(points) };
  };
}
