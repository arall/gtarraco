/**
 * People who are afraid: of a shot, of a car that comes over the pavement, of somebody run over before their eyes. They run from the place along the pavements,
 * do not wait at the kerb, and calm down after a while. `Crowd` moves them; here is who takes fright, where to, and how fast. All numbers are guessed.
 */
const LASTS = [9, 20], SOUND = 60, SLOW = 0.7;   // seconds they run; metres after which the start takes a second longer; seconds at most until one grasps it
const RUN = [3.4, 5.2], OLD = 65, WALKS = 2.1;   // m/s of those who can; years from which one only hurries, and how fast
const SHOCK = 26, MOWS = { v: 6, road: 3.4, near: 9, ahead: 1.6, again: 0.5 };   // metres round somebody run over; the player's car: m/s, metres from the middle of a lane, metres round it, seconds ahead of it, seconds between two looks

const run = (o, dice) => ((o.walker.look?.age ?? 30) > OLD ? WALKS : RUN[0] + (RUN[1] - RUN[0]) * dice());

/** One person alone runs from a place. */
export function flees(crowd, o, x, z) {
  crowd.part(o); o.pause = 0; o.heed = null;
  o.dread = { x, z, wait: 0, left: LASTS[0], v: run(o, crowd.dice), turned: false };
}

/** Those within `most` metres of a place take fright, all `but` one; who sits gets up. Gives how many. */
export function scare(crowd, x, z, most = 60, but = null) {
  let n = 0; const { dice } = crowd;
  for (const o of [...crowd.sitting]) if (o.seat && Math.hypot(o.x - x, o.z - z) < most) rise(crowd, o);
  for (const o of crowd.all) {
    const d = Math.hypot(o.x - x, o.z - z); if (!o.walker.group.visible || o.fallen || d > most || o === but) continue; n++;
    crowd.part(o); o.pause = 0; o.heed = null; if (o.dread) { Object.assign(o.dread, { x, z }); o.dread.left = Math.max(o.dread.left, LASTS[0]); continue; }
    o.dread = { x, z, wait: d / SOUND + dice() * SLOW, left: LASTS[0] + dice() * (LASTS[1] - LASTS[0]), v: run(o, dice), turned: false };
  }
  return n;
}

/** Who sat is one of those who walk from now on, from the nearest pavement; his seat stays empty for this visit. */
function rise(crowd, o) {
  const { seat, walker, x, z } = o, who = { ...crowd.fresh(walker.look), card: o.card, walker, x, z, yaw: walker.group.rotation.y, v: 0, y: crowd.ground.top(x, z) }; if (!enters(crowd, who)) return;
  (crowd.fled ??= new Set()).add(seat); crowd.sitting.splice(crowd.sitting.indexOf(o), 1);
}
/** Somebody who was elsewhere is one of those who walk, from the nearest pavement within `least` metres; false when there is none. */
export function enters(crowd, o, least = 25) {
  let best = null;
  for (const e of crowd.near) { if (e.high) continue; const [p, q] = [crowd.nodes[e.a], crowd.nodes[e.b]], dx = q[0] - p[0], dz = q[1] - p[1], t = Math.max(0, Math.min(1, ((o.x - p[0]) * dx + (o.z - p[1]) * dz) / (e.l * e.l))), d = Math.hypot(p[0] + dx * t - o.x, p[1] + dz * t - o.z); if (d < least) { least = d; best = e; } }
  if (!best) return false; crowd.all.push(Object.assign(o, { e: best, from: best.a, to: best.b, side: 0, plan: null, zone: null, tries: 0, routine: null })); return true;
}

/** Every picture, before he moves: true while he runs. */
export function afraid(crowd, o, dt) {
  const f = o.dread; if (!f) return false; if (f.wait > 0) { f.wait -= dt; return false; }
  if ((f.left -= dt) <= 0) { o.dread = null; return false; }
  if (!f.turned) { f.turned = true; const [p, q] = [crowd.nodes[o.from], crowd.nodes[o.to]], back = Math.hypot(o.x - p[0], o.z - p[1]), on = Math.hypot(o.x - q[0], o.z - q[1]), to = ((f.x - o.x) * (q[0] - p[0]) + (f.z - o.z) * (q[1] - p[1])) / (o.e.l * Math.max(1, Math.hypot(f.x - o.x, f.z - o.z)));
    // to the end that lies away from it, unless that leads nowhere
    o.plan = null; if (escape(crowd, o.from, o.to, f) - back * 0.25 - Math.max(0, -to) * 30 > escape(crowd, o.to, o.from, f) - on * 0.25 - Math.max(0, to) * 30) { [o.from, o.to] = [o.to, o.from]; o.side = -o.side; } }
  return true;
}
/** How well one gets away from there: the furthest place from it within so many metres of pavement, and none that leads past it. */
function escape(crowd, start, from, { x, z }, most = 70) {
  const off = (n) => Math.hypot(crowd.nodes[n][0] - x, crowd.nodes[n][1] - z), first = off(from); let best = -Infinity; const far = new Map([[start, 0], [from, 0]]), open = [[start, off(start)]];
  for (let n = 0; open.length && n < 60; n++) { const [at, low] = open.shift(), d = far.get(at); best = Math.max(best, off(at) - 1.5 * Math.max(0, first - low) - d * 0.25); for (const e of crowd.ways[at]) { const to = e.a === at ? e.b : e.a, l = d + e.l; if (l < most && !far.has(to)) { far.set(to, l); open.push([to, Math.min(low, off(to))]); } } }
  return best;
}
/** How fast he runs now; the last seconds he slows down. */
export const pace = (o) => o.pace + (Math.max(o.dread.v, o.pace) - o.pace) * Math.min(1, o.dread.left / 3);

/** The next stretch: the one that leads furthest from it, not all the same one. */
export function flee(crowd, o) {
  let best = null, most = -Infinity;
  for (const e of crowd.ways[o.to]) { const n = e.a === o.to ? e.b : e.a, d = escape(crowd, n, o.to, o.dread) + crowd.dice() * 5 - (e === o.e ? 15 : 0); if (d > most) { most = d; best = [e, n]; } }
  return best;
}

/** The player's car over a pavement or through a square: who stands about or before it runs before it is there. */
export function mown(crowd, player, dt) {
  if ((crowd.looks = (crowd.looks ?? 0) - dt) > 0) return; const v = Math.abs(player.v); if (!player.strikes || v < MOWS.v || !crowd.traffic || crowd.traffic.road(player.x, player.z) < MOWS.road) return;
  crowd.looks = MOWS.again; const way = Math.sign(player.v), d = v * MOWS.ahead / 2; scare(crowd, player.x - Math.sin(player.yaw) * way * d, player.z - Math.cos(player.yaw) * way * d, MOWS.near + d);
}
export const shocked = (crowd, o, but) => scare(crowd, o.x, o.z, SHOCK, but);
