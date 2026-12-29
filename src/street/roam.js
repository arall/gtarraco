/**
 * How a car drives where no lane leads it: over the pavement, against the traffic, after somebody. It tries some positions of the wheel, forwards and back, looks how
 * far each would get before it strikes something, and takes the best. No three.js here. Who may do so, and where to, is said by src/street/traffic.js.
 */
const WHEEL = [0, 0.08, -0.08, 0.17, -0.17, 0.28, -0.28, 0.42, -0.42, 0.6, -0.6], AGAIN = 0.1;   // radians the front wheels may stand; seconds between two looks
const PACE = 1, FAR = 22, BRAKES = 7, PULLS = 4.5, ASIDE = 7.5;   // metres between two places that are looked at, metres looked ahead; m/s2 of the brakes, of the engine, and to the side
const ROAD = 2.4, KERB = 0.35;                                    // metres from the middle of a lane that are still road; height of a step, from one place to the next, that a car cannot take
const REVERSE = 2.5, STANDS = 0.5;                                // m/s backwards; seconds it stands until it tries that

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** `size`: { L, W, base }. Where the car is after `d` metres (behind it when d < 0) with its wheels at `steer`. */
function along({ x, z, yaw }, steer, d, base) {
  const turn = d * Math.tan(steer) / base, mid = yaw + turn / 2; return { x: x - Math.sin(mid) * d, z: z - Math.cos(mid) * d, yaw: yaw + turn };
}

/** Does the car touch something there? `soon`: seconds until it is there. */
function strikes(p, { L, W }, { blocks, ground }, boxes, y, soon) {
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw), r = W / 2 + 0.12, half = L / 2 - W / 2;
  for (const [bx, bz, yaw, v, long, wide, soft] of boxes) {
    const x = bx - Math.sin(yaw) * v * soon, z = bz - Math.cos(yaw) * v * soon, dx = x - p.x, dz = z - p.z; if (Math.abs(dx) + Math.abs(dz) > L + long * 2 + 2) continue;
    const t = Math.cos(yaw - p.yaw), n = Math.abs(Math.sin(yaw - p.yaw)), f = Math.abs(dx * s + dz * c), a = Math.abs(dx * c - dz * s), more = soft ? 0.5 : 0.2;
    if (f < L / 2 + long * Math.abs(t) + wide * n + more && a < W / 2 + long * n + wide * Math.abs(t) + more) return true;
  }
  if (!blocks) return false;
  for (const o of [-half, 0, half]) {
    const x = p.x + s * o, z = p.z + c * o;
    for (const { a, b, top } of blocks.near(x, z, r)) { if (top < y + KERB) continue; const ex = b[0] - a[0], ez = b[1] - a[1], t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1), 0, 1); if (Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t) < r) return true; }
  }
  return !!ground.inside && !ground.inside(p.x, p.z, 12);
}

/**
 * One step of a car that drives freely. `to`: { x, z, v: m/s it should have, keep: metres it stays away }; `town`: { blocks, ground, road(x, z): metres to the nearest lane };
 * `boxes`: [x, z, yaw, v, half its length, half its width, soft: a person].
 */
export function roam(c, size, to, town, boxes, dt) {
  const f = c.free, { base } = size;
  if ((f.look -= dt) <= 0) {
    f.look = AGAIN; const near = boxes.filter(([x, z]) => Math.hypot(x - c.x, z - c.z) < FAR + 8), v = Math.abs(c.v), want = Math.hypot(to.x - c.x, to.z - c.z);
    let best = null;
    const test = (steer, way) => {
      const most = way < 0 ? 7 : Math.min(FAR, Math.max(7, 4 + v * 1.3)); let free = 0, off = 0, p = c, high = town.ground.at?.(c.x, c.z) ?? 0, close = want;
      for (let d = PACE; d <= most; d += PACE) {
        const q = along(c, steer, d * way, base), h = town.ground.at?.(q.x, q.z) ?? 0; if (Math.abs(h - high) > KERB || strikes(q, size, town, near, c.y ?? 0, d / Math.max(3, v))) break;
        high = h; p = q; free = d; if (d % 4 < PACE) off += Math.max(0, town.road(q.x, q.z) - ROAD); const l = Math.hypot(to.x - q.x, to.z - q.z); if (l < close) close = l; else if (way > 0 && l < 5) break;
      }
      if (free < PACE) return; const dx = to.x - p.x, dz = to.z - p.z, l = Math.hypot(dx, dz) || 1, turn = Math.atan2(-dx, -dz) - p.yaw, off_ = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
      const cost = Math.min(close, l) + off_ * 4 * Math.min(1, l / 6) + off * 0.7 + (free < most && close > 3 ? (most - free) * 1.3 : 0) + Math.abs(steer - (f.steer ?? 0)) * 1.5 + (way < 0 ? 5 : 0);
      if (!best || cost < best.cost) best = { cost, steer, way, free, whole: free >= most };
    };
    for (const s of WHEEL) test(s, 1);
    if (f.back > 0 || f.still > STANDS || !best) for (const s of WHEEL) test(s, -1);
    f.best = best; f.steer = best?.steer ?? 0; f.back = best?.way < 0 ? 0.8 : (f.back ?? 0) - AGAIN;
  }
  const { best } = f, left = Math.hypot(to.x - c.x, to.z - c.z) - (to.keep ?? 0); let go = 0;
  if (best) go = best.way < 0 ? -REVERSE : Math.min(to.v, Math.sqrt(ASIDE * base / Math.max(0.02, Math.tan(Math.abs(best.steer)))), best.whole ? 99 : Math.sqrt(2 * BRAKES * Math.max(0, best.free - 1)) + 0.8, to.keep ? Math.max(0, (to.along ?? 0) + left * 1.2) : 99);
  c.v += clamp(go - c.v, -BRAKES * dt, PULLS * (1 - Math.max(0, c.v) / 32) * dt); if (Math.abs(c.v) < 0.05 && !go) c.v = 0;
  c.steer += clamp((f.steer ?? 0) - c.steer, -2.6 * dt, 2.6 * dt); const p = along(c, c.steer, c.v * dt, base);
  // what it cannot go through stops it, whatever it wanted; of two cars that touch, only the one that goes on into the other
  const into = boxes.some(([x, z, yaw, , long, wide, soft]) => { if (soft) return false; const deep = (q) => { const s = Math.sin(q.yaw), k = Math.cos(q.yaw), dx = x - q.x, dz = z - q.z, t = Math.abs(Math.cos(yaw - q.yaw)), n = Math.abs(Math.sin(yaw - q.yaw)); return Math.min(size.L / 2 + long * t + wide * n - Math.abs(dx * s + dz * k), size.W / 2 + long * n + wide * t - Math.abs(dx * k - dz * s)); }, now = deep(p); return now > 0.05 && now > deep(c) + 1e-4; });
  if (into) { c.v *= 0.3; f.look = Math.min(f.look, 0.03); f.still = (f.still ?? 0) + dt; return; }
  if (strikes(p, { ...size, W: size.W - 0.3, L: size.L - 0.3 }, town, [], c.y ?? 0, 0) && !strikes(c, { ...size, W: size.W - 0.3, L: size.L - 0.3 }, town, [], c.y ?? 0, 0)) { c.v = 0; f.look = 0; } else { c.x = p.x; c.z = p.z; c.yaw = p.yaw; c.rolled += c.v * dt; }
  f.still = Math.abs(c.v) < 0.4 && left > 2 ? (f.still ?? 0) + dt : 0;
}
