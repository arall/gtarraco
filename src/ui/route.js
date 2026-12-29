const CLOSE = 40;   // metres from which one sees the place and needs no line

/**
 * The way along the streets to a place, for the line on the map. From the goal all distances are worked out once, backwards; where one is only the
 * nearest street is looked for, and the line followed down. By car one keeps to the roads and their direction, else every street will do.
 */
class Net {
  constructor(lines, directed) {
    this.nodes = []; this.edges = []; const known = new Map(), node = ([x, z]) => { const k = `${x.toFixed(1)},${z.toFixed(1)}`; if (!known.has(k)) { known.set(k, this.nodes.length); this.nodes.push({ x, z, into: [], group: -1 }); } return known.get(k); };
    for (const { p, o } of lines) for (let i = 1; i < p.length; i++) { const a = node(p[i - 1]), b = node(p[i]); if (a !== b) this.edges.push({ a, b, l: Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), one: directed && !!o }); }
    // only what hangs together with most of the town
    const next = this.nodes.map(() => []); for (const e of this.edges) { next[e.a].push(e.b); next[e.b].push(e.a); }
    const sizes = []; this.nodes.forEach((n, i) => { if (n.group >= 0) return; const g = sizes.length, open = [i]; n.group = g; let size = 0; while (open.length) { size++; for (const j of next[open.pop()]) if (this.nodes[j].group < 0) { this.nodes[j].group = g; open.push(j); } } sizes.push(size); });
    const main = sizes.indexOf(Math.max(...sizes)); this.edges = this.edges.filter((e) => this.nodes[e.a].group === main);
    for (const e of this.edges) { this.nodes[e.b].into.push([e.a, e.l]); this.nodes[e.a].into.push([e.b, e.one ? e.l + 1e5 : e.l]); }   // the wrong way only where there is no other
  }

  /** The nearest spot on a street. */
  foot(x, z) {
    let best = null;
    for (const e of this.edges) {
      const a = this.nodes[e.a], b = this.nodes[e.b], dx = b.x - a.x, dz = b.z - a.z, k = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (e.l * e.l))), X = a.x + dx * k, Z = a.z + dz * k, d = Math.hypot(X - x, Z - z);
      if (!best || d < best.d) best = { e, k, x: X, z: Z, d };
    }
    return best;
  }

  /** Distances from every node to the goal, and the node that comes next. */
  field(goal) {
    const far = new Float64Array(this.nodes.length).fill(Infinity), next = new Int32Array(this.nodes.length).fill(-1), heap = [], { e, k } = goal;
    const put = (d, i) => { let n = heap.push([d, i]) - 1; while (n) { const p = (n - 1) >> 1; if (heap[p][0] <= heap[n][0]) break; [heap[p], heap[n]] = [heap[n], heap[p]]; n = p; } };
    const take = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; for (let n = 0; ;) { let c = 2 * n + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[n][0] <= heap[c][0]) break; [heap[c], heap[n]] = [heap[n], heap[c]]; n = c; } } return top; };
    far[e.a] = e.l * k; put(far[e.a], e.a); far[e.b] = e.l * (1 - k) + (e.one ? 1e5 : 0); put(far[e.b], e.b);
    while (heap.length) { const [d, i] = take(); if (d > far[i]) continue; for (const [j, l] of this.nodes[i].into) if (d + l < far[j]) { far[j] = d + l; next[j] = i; put(far[j], j); } }
    return { far, next };
  }
}

export function makeRoute(city) {
  const nets = {}; let known = null;
  /** `to` { x, z }: { points: [[x, z], ...], length } from `from`, or null. */
  return (from, to, car) => {
    if (!to) return null;
    const straight = Math.hypot(to.x - from.x, to.z - from.z); if (straight < CLOSE) return { points: [], length: straight };
    const net = nets[car] ??= new Net(car ? city.roads : [...city.streets, ...city.roads], car); if (!net.edges.length) return null;
    if (known?.net !== net || known.x !== to.x || known.z !== to.z) { const goal = net.foot(to.x, to.z); known = { net, x: to.x, z: to.z, goal, ...net.field(goal) }; }
    const { goal, far, next } = known, start = net.foot(from.x, from.z), { e, k } = start, points = [[start.x, start.z]];
    if (!(e === goal.e && (!e.one || goal.k >= k))) {
      let i = far[e.a] + e.l * k + (e.one ? 1e5 : 0) < far[e.b] + e.l * (1 - k) ? e.a : e.b;
      for (; i >= 0; i = next[i]) points.push([net.nodes[i].x, net.nodes[i].z]);
    }
    points.push([goal.x, goal.z]);
    let length = start.d + goal.d; for (let i = 1; i < points.length; i++) length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    return { points, length };
  };
}
