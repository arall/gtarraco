import { chance } from './cars.js';

/**
 * When the traffic indicates. The lamps are part of the modelled cars: `shine` in fine.js. Sides: -1 left, 1 right, 2 both. All numbers are guessed.
 * A driver tells the turn he has chosen, not that the lane bends: only where he has a choice or others join him.
 */
const AHEAD = 30, SECONDS = 3, BEND = 0.5, ASIDE = 0.6, LEAST = 0.7;   // metres or seconds before a turn; radians that count as one; metres aside that one tells; seconds it stays on at least
const BEAT = 60 / 90, LIT = 0.55;   // seconds between two flashes, share of that it is lit

/** The side of a turn that one tells, or 0. Into a roundabout nobody tells anything, out of it to the right. */
function side(traffic, { from, to, turn }) {
  if (to.k === 'round') return 0;
  if (from.k === 'round') return 1;
  return Math.abs(turn) >= BEND && (from.turns.length > 1 || traffic.into[to.n].length > 1) ? Math.sign(turn) : 0;
}

/** The turn he is in, or comes to soon; never one beyond a junction that lies before it, which others would take it for. */
function turning(traffic, c) {
  const list = c.turn ? [c.turn, ...c.more] : c.next ? [c.next, ...c.more] : [], far = Math.max(AHEAD, c.v * SECONDS);
  let d = c.turn ? -c.s : c.lane.line.l - c.s;
  for (const t of list) {
    if (d > far) return 0;
    const to = side(traffic, t);
    if (to) return chance(c.temper ?? 0, t.from.n, t.to.n) < 0.02 + 0.08 * (c.temper ?? 0) ? 0 : to;   // some forget
    if (t.from.turns.length > 1 && !(t === c.turn)) return 0;
    d += t.line.l + t.to.line.l;
  }
  return 0;
}

function wants(traffic, c) {
  const { bus, call, path } = c;
  if (c.chase || c.fear > 0 || c.free) return 0;
  if (bus?.wait > 0) return bus.wait < 2.5 && !bus.holdDoors ? -1 : 1;
  if (bus && !c.turn) { const stop = bus.calls[bus.stop]; if (stop.lane === c.lane && stop.s > c.s && stop.s - c.s < AHEAD) return 1; }
  if (call?.halt) return 2;
  if (call?.goal.lane === c.lane && !c.turn && call.goal.s - c.s < AHEAD && call.goal.s > c.s) return 1;
  if (path && !path.dodges) {
    const aside = traffic.off(path, c.way + Math.max(6, c.v * 1.5)) - traffic.off(path, c.way);
    if (Math.abs(aside) > ASIDE) return Math.sign(aside);
  }
  return turning(traffic, c);
}

/** After a car has driven: what it tells the others, in `c.tells`, since `c.told`. */
export function indicate(traffic, c) {
  const want = wants(traffic, c), { time } = traffic;
  if (want === (c.tells ?? 0) || (!want && time - c.told < LEAST)) return;
  c.tells = want; c.told = time;
}
/** How bright his indicators are now, 0 to 1: a filament warms up and cools down. */
function glow(c, time) {
  if (!c.tells) return 0;
  const t = ((time - c.told) / BEAT) % 1 * BEAT, on = LIT * BEAT;
  return t < on ? Math.min(1, t / 0.07) : Math.max(0, 1 - (t - on) / 0.11);
}
/**
 * What is lit on a car, in two numbers for the shader of the modelled ones (fine.js); cars by rule have no lamps that light. The part after the point is how
 * bright the indicators are, of the left side in x and of the right in y; the whole part of x adds 1 brake, 2 day light, 4 reverse, 8 full beam.
 */
export function signs(c, time, { brakes = false, day = true, back = false, beam = false } = {}, out = c.lamplight ??= { x: 0, y: 0 }) {
  const g = glow(c, time) * 0.99; out.x = brakes + 2 * day + 4 * back + 8 * beam + (c.tells === -1 || c.tells === 2 ? g : 0); out.y = c.tells > 0 ? g : 0; return out;
}
/** Does a car of the traffic brake? While it stands its driver keeps his foot there. The lamp stays on a moment, or it would flicker. */
export function braking(c, time) {
  const dt = time - (c.seenAt ?? time), slows = dt > 0 ? ((c.seenV ?? c.v) - c.v) / dt : 0; c.seenAt = time; c.seenV = c.v;
  if (slows > 0.9 || Math.abs(c.v) < 0.15) c.brakesTo = time + 0.25;
  return c.brakesTo > time;
}
