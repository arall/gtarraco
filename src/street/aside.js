/**
 * How people make way for the player on foot: who sees him come, or hears him behind, works out whether they would meet, and if so gives way by as much as is lacking, on the side
 * where he already is. He goes on walking, at his own pace; who stands takes a step. Nobody runs: that is for fear (fright.js). Who notices too late is run into (tumble.js).
 * `Crowd` asks it for everybody who is near. All numbers are guessed.
 */
const MOVES = 0.6, FAR = [2, 1.3], HEARS = 3.2, CLEAR = 0.85;   // m/s from which the player comes and does not just stand there; metres, and seconds of his way, from which he is seen; metres at which he is heard from behind; metres between their middles that are enough
const GRASPS = 0.35, SOON = 0.5, QUICK = 1.25, STEPS = 0.85;   // share of `nerve` until one reacts; seconds before they meet in which one hastens, and how much; share of his pace with which one who stands steps aside

/** Could he stand so far to that side? */
function room(crowd, o, x, z) {
  if (o.e.high) return o.e.half > 0.8; const { ground, blocks } = crowd, p = { x: o.x + x, z: o.z + z };
  return !blocks.push(p, 0.24, ground.at(p.x, p.z)) && !ground.bed?.(p.x, p.z) && !(ground.kinds && !o.e.may && !ground.kinds.walks(p.x, p.z) && ground.kinds.walks(o.x, o.z));
}

/** `p`: the player; (gx, gz): where he wants to go, `goes` at so many m/s. Gives { x, z, slow } instead, or null where nothing changes. */
export function aside(crowd, o, p, gx, gz, goes, dt) {
  const rx = o.x - p.x, rz = o.z - p.z, d = Math.hypot(rx, rz) || 1e-3, s = Math.sin(p.yaw), c = Math.cos(p.yaw), side = rx * c - rz * s, ahead = -(rx * s + rz * c), across = gx * c - gz * s;
  if (d > 12 || Math.abs((p.y ?? o.y) - o.y) > 1.2) { o.aside = null; return null; }
  if (p.v < MOVES) {   // he stands there: round him, as round anybody
    o.aside = null; if (d > 1.3 || !goes || rx * gx + rz * gz > 0) return null; const q = gx * rz - gz * rx > 0 ? -1 : 1, k = 0.9 * (1.3 - d) * q; return { x: gx + gz * k, z: gz - gx * k, slow: 1 };
  }
  let a = o.aside;
  if (!a) {
    if (ahead < 0.2 || ahead > FAR[0] + FAR[1] * p.v || Math.abs(side) > 1.8) return null;
    if (d > HEARS && Math.sin(o.yaw) * rx + Math.cos(o.yaw) * rz < 0.2 * d) return null;   // he looks elsewhere
    const closes = p.v + (gx * s + gz * c) * goes; if (closes < 0.3) return null;
    const miss = side + across * goes * ahead / closes; if (Math.abs(miss) > CLEAR) return null;
    let q = Math.sign(Math.abs(miss) > 0.12 ? miss : side) || 1; if (!room(crowd, o, q * c * 0.6, -q * s * 0.6)) q = room(crowd, o, -q * c * 0.6, q * s * 0.6) ? -q : 0;
    a = o.aside = { q, wait: o.nerve * GRASPS };
  }
  if (ahead < -0.5 || Math.abs(side) > 2.2) { o.aside = null; return null; }
  if ((a.wait -= dt) > 0) return null;
  if (!a.q) return { x: gx, z: gz, slow: 0 };   // no room on either side: he stands and lets him pass
  const lacks = CLEAR - a.q * side, in_ = Math.min(0, across * a.q) * a.q;
  if (lacks <= 0) {   // far enough: on along the way he comes, not back before him
    if (!goes) return { x: gx, z: gz, slow: 0 }; const x = gx - in_ * c, z = gz + in_ * s, l = Math.hypot(x, z); return l < 0.3 ? { x: gx, z: gz, slow: 0 } : { x: x / l, z: z / l, slow: Math.min(1, l) };
  }
  const quick = ahead < SOON * p.v ? QUICK : 1; if (!goes) return { x: a.q * c, z: -a.q * s, slow: STEPS * quick };
  const k = a.q * (0.4 + 0.5 * Math.min(1, lacks / 0.5)), x = gx - in_ * c + k * c, z = gz + in_ * s - k * s, l = Math.hypot(x, z); return { x: x / l, z: z / l, slow: quick };
}
