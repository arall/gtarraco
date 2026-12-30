// Distances include the turns and the partial lanes at both ends. Build a
// reverse tree once per destination so pickup and dispatch use the same roads.
export function route(traffic, goal, limit = 5000) {
  const metres = new Map([[goal.lane, goal.s]]), turns = new Map(), open = [goal.lane];
  while (open.length) {
    let i = 0;
    for (let j = 1; j < open.length; j++) if (metres.get(open[j]) < metres.get(open[i])) i = j;
    const [lane] = open.splice(i, 1);
    for (const prev of traffic.into[lane.n]) for (const turn of prev.turns) {
      if (turn.to !== lane || prev.closedUntil > traffic.time) continue;
      const d = metres.get(lane) + turn.line.l + prev.line.l;
      if (d > limit || d >= (metres.get(prev) ?? Infinity)) continue;
      if (!metres.has(prev)) open.push(prev);
      metres.set(prev, d); turns.set(prev, turn);
    }
  }
  return { goal, metres, turns };
}

export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Stop on a straight stretch, with room for the passenger on the right.
export function stops(traffic, point, radius, passenger = true) {
  const { ground, cars: { blocks } } = traffic, list = [];
  for (const lane of traffic.lanes) {
    const { line, stop } = lane;
    if (lane.k === 'round' || lane.k === 'motorway' || lane.closedUntil > traffic.time || !lane.turns.length || !traffic.into[lane.n].length) continue;
    const end = Math.min(line.l - 8 - lane.hold, stop ? stop[0] - 8 : Infinity);
    if (end < 8) continue;
    const at = line.beside(point.x, point.z);
    if (!at || Math.abs(at.off) > radius + 4 || distance(point, line.at(at.s, {})) > radius + 4) continue;
    for (const delta of [0, -6, 6, -12, 12]) {
      const s = Math.min(end, Math.max(8, at.s + delta));
      if (lane.cross.some(c => Math.abs(c.s - s) < 6)) continue;
      const mid = line.at(s, {}), exit = line.aside(s, 2.45, { ...mid });
      const d = distance(point, passenger ? exit : mid);
      if (d > radius || !ground.inside(mid.x, mid.z, 5)) continue;
      if (passenger) {
        const y = ground.top(mid.x, mid.z);
        if (Math.abs(ground.top(exit.x, exit.z) - y) > .48 || ground.bed?.(exit.x, exit.z) ||
          blocks.push({ ...exit }, .38, y) || blocks.free(mid.x, mid.z, exit.x, exit.z, y + .45) < 1) continue;
        if (lane.right || traffic.lanes.some(other => {
          if (other === lane) return false;
          const p = other.line.beside(exit.x, exit.z);
          return p && Math.abs(p.off) < 1.5 && distance(exit, other.line.at(p.s, {})) < 1.5;
        })) continue;
      }
      list.push({ lane, s, exit, d, ...mid });
      break;
    }
  }
  return list.sort((a, b) => a.d - b.d);
}

export function quote(traffic, me, mark) {
  const pickups = stops(traffic, me, 55).filter(p => route(traffic,p,650).turns.size >= 2);
  if (!pickups.length) return null;
  let best = null;
  for (const drop of stops(traffic, mark, 105).slice(0, 8)) {
    const ride = route(traffic, drop);
    for (const pickup of pickups) {
      const length = ride.metres.get(pickup.lane) - pickup.s;
      if (!(length >= 25)) continue;
      // Fixed game fare. No surcharge for time spent waiting in traffic.
      const price = Math.round(Math.max(4, 2.8 + length * .0016) * 100) / 100;
      const score = length + (pickup.d + drop.d) * 8;
      if (!best || score < best.score) best = { pickup, ride, price, length, score, mark: { ...mark } };
    }
  }
  return best;
}
