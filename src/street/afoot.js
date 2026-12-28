/**
 * Long ways on foot, along the pavements that the people of the street use (`Crowd`): how far every node of them is from a place, and which lane is nearest
 * to it on foot. What stands in the way between two nodes is left to src/street/ways.js.
 */
const FROM = 45, MOST = 380, BEYOND = 40;   // metres from the place to the first nodes, on foot in all, and further than the lane that was found
const KERB = 25;                            // metres from a node to a lane where a car may stop for it
const NEAR = 3;                             // metres from a node at which the next one is the goal
const SAME = 15;                            // metres a place may move and still be reached from the same last node
const AIR = 1.3;                            // what a metre across the open counts, for nobody knows what stands there

export class Afoot {
  /** `lanes`: those that a car can get to; `clear(p, q)`: is nothing between? */
  constructor({ nodes, ways }, lanes, clear) { Object.assign(this, { nodes, ways, lanes, clear, kerbs: new Map() }); }

  /** The nearest place on a lane: { lane, s, d }. */
  static nearest(lanes, x, z, most = Infinity) {
    let best = null;
    for (const q of lanes) for (let i = 1; i < q.p.length; i++) {
      const [a, b] = [q.p[i - 1], q.p[i]], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z);
      if (d < most) { most = d; best = { lane: q, s: q.line.sums[i - 1] + Math.hypot(dx, dz) * t, d }; }
    }
    return best;
  }
  kerb(n) {
    if (!this.kerbs.has(n)) { const [x, z] = this.nodes[n], k = Afoot.nearest(this.lanes, x, z, KERB); this.kerbs.set(n, k && this.clear({ x, z }, k.lane.line.at(k.s, {})) ? k : null); }
    return this.kerbs.get(n);
  }

  /** From a place outwards: { far: node -> metres, next: node -> the one before it, goal: { lane, s, foot } or null }. */
  field(x, z) {
    const { nodes, ways } = this, far = new Map(), next = new Map(), done = new Set(), open = [], put = (n, d, by) => { if (d < (far.get(n) ?? Infinity)) { far.set(n, d); next.set(n, by); let i = open.length; while (i && open[i - 1][0] < d) i--; open.splice(i, 0, [d, n]); } };
    const first = []; for (let n = 0; n < nodes.length; n++) { const [a, b, high] = nodes[n], d = Math.hypot(a - x, b - z); if (high === undefined && d < FROM) first.push([d, n]); }
    first.sort((a, b) => a[0] - b[0]); const seen = first.filter(([, n]) => this.clear({ x, z }, { x: nodes[n][0], z: nodes[n][1] })).slice(0, 4); for (const [d, n] of seen.length ? seen : first.slice(0, 3)) put(n, d * AIR, null);
    let goal = null;
    while (open.length) {
      const [d, n] = open.pop(); if (done.has(n)) continue; if (d > Math.min(MOST, (goal?.foot ?? Infinity) + BEYOND)) break; done.add(n);
      if (!goal || d < goal.foot) { const k = this.kerb(n); if (k && (!goal || d + k.d * AIR < goal.foot)) goal = { lane: k.lane, s: k.s, foot: d + k.d * AIR }; }
      for (const e of ways[n]) if (!e.high) put(e.a === n ? e.b : e.a, d + e.l, n);
    }
    return { x, z, far, next, goal };
  }

  /** Where `who` { x, z } runs to now on his way in: he keeps in `who.stage` the node he is after, and goes on to the next when he is near it. Null when the last one is behind him, or no pavement is near. */
  towards(field, who) {
    const { far, next } = field, { nodes } = this, away = (n) => Math.hypot(nodes[n][0] - who.x, nodes[n][1] - who.z), at = who.stage;
    // Who has the last node behind him does not turn back to it because the place was looked up again
    if (at?.n === null && at.field !== field && Math.hypot(at.field.x - field.x, at.field.z - field.z) < SAME) at.field = field;
    if (!at || at.field !== field) {
      // Another field after he was seen elsewhere: go on from the same node if it is in it
      let best = at?.n != null && far.has(at.n) ? at.n : null, least = Infinity;
      if (best === null) for (const [n, d] of far) { const a = away(n); if (a < 60 && d + a * AIR < least) { least = d + a * AIR; best = n; } }
      if (best === null) return null; who.stage = { field, n: best };
    }
    while (who.stage.n !== null && away(who.stage.n) < NEAR) who.stage.n = next.get(who.stage.n);
    const { n } = who.stage; return n === null ? null : { x: nodes[n][0], z: nodes[n][1] };
  }
}
