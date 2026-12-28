import * as THREE from 'three';
import { WIRE } from '../street/rolling.js';

/**
 * Masts and wires of the railway. Gantries by the station: read from the orthophoto (where their masts stand); all others are put every 48 m by rule. The
 * wire hangs WIRE over the rails; the cable that carries it sags between the masts. Guessed: heights, cross sections, which sidings have a wire (all).
 */
const GANTRIES = [[277.5, 310, 285.5, 326], [241.5, 329, 250.5, 344.5], [212.5, 345.5, 224.5, 366], [190, 358, 202.5, 381.5], [167, 371.8, 175.5, 389], [138.5, 388.5, 146.5, 400], [116.7, 402.5, 128.7, 418], [88.7, 421.7, 99.5, 437.7], [62.7, 439, 72.5, 452.7], [41, 461.7, 58, 485], [20, 487, 34, 506], [-2.5, 507.5, 11.7, 525.5], [-28, 526, -13, 546], [-58, 551, -43, 571], [-90, 576, -74, 597], [-122, 601, -105, 622], [-155, 627, -137, 648], [-190, 655, -172, 676], [-226, 682, -209, 705]];
const SPAN = 48, HIGH = WIRE + 1.25, SAG = 0.8, BEAM = WIRE + 1.55, CLEAR = 2.45;   // over the rails; metres from a track to a mast

export function makeCatenary(plan, ground, blocks, RAIL, bar) {
  const { main } = plan, wires = [], heap = [], put = (a, b, w, t = 0) => bar(heap, a, b, w, t), top = (x, z) => plan.level(x, z) + RAIL;
  const spots = GANTRIES.map(([x0, z0, x1, z1]) => main.near((x0 + x1) / 2, (z0 + z1) / 2).s).sort((a, b) => a - b), first = spots[0], last = spots.at(-1);
  for (let s = first - SPAN; s > 0; s -= SPAN) spots.push(s); for (let s = last + SPAN; s < main.l; s += SPAN) spots.push(s);
  const steep = (s) => { const p = main.at(s); return plan.level(...p) - ground.at(...p) > 1.2; };
  const poles = spots.map((s) => { for (const d of [0, 8, -8, 14, -14]) if (!steep(s + d)) return s + d; return s; }).sort((a, b) => a - b).filter((s) => ground.inside(...main.at(s), 20));
  const frame = (s) => { const p = main.at(s), q = main.at(s + 1), l = Math.hypot(q[0] - p[0], q[1] - p[1]); return { p, n: [-(q[1] - p[1]) / l, (q[0] - p[0]) / l] }; };
  // where every track goes through the plane of every mast
  const cross = (f) => plan.tracks.flatMap((t) => { const side = (q) => (q[0] - f.p[0]) * f.n[1] - (q[1] - f.p[1]) * f.n[0], out = []; for (let i = 1; i < t.p.length; i++) { const a = side(t.p[i - 1]), b = side(t.p[i]); if (a * b > 0 || a === b) continue; const k = a / (a - b), x = t.p[i - 1][0] + (t.p[i][0] - t.p[i - 1][0]) * k, z = t.p[i - 1][1] + (t.p[i][1] - t.p[i - 1][1]) * k, o = (x - f.p[0]) * f.n[0] + (z - f.p[1]) * f.n[1]; if (Math.abs(o) < 58) out.push(o); } return out; }).sort((a, b) => a - b).filter((o, i, l) => !i || o - l[i - 1] > 0.6);
  const lattice = (x, z, n, high) => {
    const y0 = Math.min(ground.at(x, z), plan.level(x, z)) - 0.3, y1 = high + 0.5; for (const e of [-1, 1]) put([x + n[0] * 0.17 * e, y0, z + n[1] * 0.17 * e], [x + n[0] * 0.13 * e, y1, z + n[1] * 0.13 * e], 0.085); for (let y = y0 + 0.7; y < y1; y += 0.62) put([x - n[0] * 0.16, y, z - n[1] * 0.16], [x + n[0] * 0.16, y, z + n[1] * 0.16], 0.075);
    put([x, y0 - 0.2, z], [x, plan.level(x, z) + 0.25, z], 0.62, 1); blocks.add([x - 0.3, z - 0.3], [x + 0.3, z + 0.3], y0 + 3); blocks.add([x - 0.3, z + 0.3], [x + 0.3, z - 0.3], y0 + 3);
  };
  for (const s of poles) {
    const f = frame(s), over = cross(f); if (!over.length) continue; const at = (o, y) => [f.p[0] + f.n[0] * o, y, f.p[1] + f.n[1] * o], y = top(...f.p);
    const free = (o, way) => { for (let k = 0; k < 40 && over.some((q) => Math.abs(q - o) < CLEAR); k++) o += way * 0.25; return o; };
    // one side of a pair of tracks, or a beam over them all, with a mast between where it gets long
    if (over.length < 3) for (const o of over) {
      const way = over.length === 1 || o === over.at(-1) ? 1 : -1, m = free(o + way * CLEAR, way), p = at(m, 0); lattice(p[0], p[2], f.n, y + BEAM); put(at(m, y + WIRE + 0.35), at(o + way * 1.2, y + HIGH + 0.12), 0.06); put(at(o + way * 1.2, y + HIGH + 0.12), at(o - way * 0.25, y + HIGH + 0.12), 0.06); put(at(o, y + HIGH + 0.12), at(o, y + HIGH - 0.02), 0.09, 2); put(at(o + way * 1.25, y + WIRE + 0.22), at(o, y + WIRE + 0.03), 0.035); put(at(m, y + WIRE + 0.3), at(o + way * 1.25, y + WIRE + 0.22), 0.045);
    } else {
      const ends = [free(over[0] - CLEAR, -1), free(over.at(-1) + CLEAR, 1)], masts = [ends[0]]; while (ends[1] - masts.at(-1) > 26) { const want = masts.at(-1) + 19; let best = null; for (let o = want - 9; o < want + 6; o += 0.25) if (over.every((q) => Math.abs(q - o) > 2.05) && (best === null || Math.abs(o - want) < Math.abs(best - want))) best = o; if (best === null) break; masts.push(best); } masts.push(ends[1]);
      for (const m of masts) { const p = at(m, 0); lattice(p[0], p[2], f.n, y + BEAM + 0.35); }
      for (let i = 0; i + 1 < masts.length; i++) { const [a, b] = [masts[i], masts[i + 1]], n = Math.max(2, Math.round((b - a) / 1.3)); if (b - a < 13) { put(at(a, y + BEAM + 0.12), at(b, y + BEAM + 0.12), 0.15); continue; } for (const h of [0, 0.5]) put(at(a, y + BEAM + h), at(b, y + BEAM + h), 0.075); for (let k = 0; k < n; k++) put(at(a + (b - a) * k / n, y + BEAM + (k % 2) * 0.5), at(a + (b - a) * (k + 1) / n, y + BEAM + ((k + 1) % 2) * 0.5), 0.045); }
      for (const o of over) { put(at(o, y + BEAM), at(o, y + HIGH - 0.02), 0.08, 2); put(at(o + 0.85, y + BEAM), at(o + 0.85, y + WIRE + 0.2), 0.05); put(at(o + 0.85, y + WIRE + 0.2), at(o, y + WIRE + 0.03), 0.035); }
    }
  }
  // the wires, a piece of track at a time; how far they sag follows from how far along the main line one is between two masts
  for (const t of plan.tracks) {
    const n = Math.max(1, Math.ceil(t.l / 4)); let was = null;
    for (let i = 0; i <= n; i++) {
      const p = t.at(t.l * i / n), { s, d } = main.near(...p); if (d > 55 || !ground.inside(...p, 10)) { was = null; continue; }
      let k = poles.findIndex((q) => q > s); if (k < 1) k = k < 0 ? poles.length - 1 : 1; const f = Math.min(1, Math.max(0, (s - poles[k - 1]) / (poles[k] - poles[k - 1]))), y = top(...p), cable = y + HIGH - SAG * 4 * f * (1 - f), now = { p, y: y + WIRE, cable, drop: Math.floor(f * 7) + k * 7 };
      if (was) { wires.push(was.p[0], was.y, was.p[1], p[0], now.y, p[1], was.p[0], was.cable, was.p[1], p[0], now.cable, p[1]); if (was.drop !== now.drop) wires.push(p[0], now.y, p[1], p[0], now.cable, p[1]); } was = now;
    }
  }
  const lines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)), new THREE.LineBasicMaterial({ color: 0x2c2d2c, transparent: true, opacity: 0.7 }));
  return { heap, lines, poles, masts: heap };
}
