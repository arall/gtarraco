import * as THREE from 'three';
import { Letters, skin } from '../fronts/core.js';
import { makePlants } from '../city/plants.js';
import { SHADOW } from '../engine/sight.js';
import { Site, hash, rough, shade } from './circus_head.js';
import { coverMaterial, gridMesh, loadKinds, reader } from './cover.js';

/**
 * The Roman walls. Built so far: Via de l'Imperi Roma with its tower, the Portal del Roser, the bastion at the way into the Passeig Arqueologic and
 * the wall over the Baixada del Roser. Places are metres of the game, heights metres over the sea. Measured: lines, tops, thickness, slopes (laser),
 * the great stones by the gate one by one, skins, openings (panoramas unrolled on the wall). Guessed: the side to the garden, the vault of the way in.
 */
const base = import.meta.env.BASE_URL + 'city/', T = (m, t, wear, k = 1) => Object.assign(skin({ m, t, wear }), { k });
const S = {
  ashlar: T('masonry_old', [198, 164, 122], 0.45, 0.66), grey: T('masonry_old', [184, 162, 132], 0.6, 0.66), small: T('masonry_old', [202, 174, 136], 0.35, 1.05), rubble: T('masonry_old', [190, 156, 118], 0.4, 1.05), dusk: T('masonry_old', [180, 150, 116], 0.45, 1.15),
  town: T('masonry_old', [202, 168, 126], 0.4, 1.5), tower: T('rubble', [184, 154, 120], 0.5, 0.95), bastion: T('rubble', [188, 164, 132], 0.4, 0.9), stain: T('masonry_old', [138, 120, 94], 0.6, 0.66), bed: T('stucco_old', [138, 112, 82], 0.5), far: T('rubble', [190, 160, 122], 0.4, 0.3),
  dressed: T('stucco_old', [212, 184, 144], 0.35), cordon: T('stucco_old', [202, 180, 146], 0.4), coping: T('stucco_rough', [198, 184, 160], 0.3), deck: T('concrete', [196, 194, 188], 0.2), planks: T('wood_old', [122, 74, 58], 0.3), grate: T('metal_painted', [112, 114, 114], 0.2),
  dark: T('plain', [24, 21, 19]), iron: T('metal_painted', [50, 46, 44], 0.2), door: T('wood_old', [104, 80, 62], 0.4), spout: T('stucco_old', [196, 148, 84], 0.2), plate: T('marble', [222, 218, 208], 0.1), lawn: T('fabric', [66, 84, 36]), moss: T('stucco_old', [96, 104, 58], 0), log: T('wood_old', [116, 96, 74], 0.4), bronze: T('metal_painted', [58, 60, 56], 0.2), cable: T('plain', [38, 34, 32]),
};
const STONES = [[206, 176, 136], [200, 168, 126], [194, 164, 128], [190, 164, 132], [204, 172, 132], [186, 160, 130], [198, 170, 136]].map((t) => T('stucco_old', t, 0.4, 0.8));
const table = (t) => (s) => { if (s <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (s <= t[i][0]) { const [a, p] = t[i - 1], [b, q] = t[i]; return p + (q - p) * (s - a) / (b - a || 1); } return t.at(-1)[1]; };

export async function loadWalls() {
  const get = (n, k) => fetch(base + n).then((r) => { if (!r.ok) throw new Error(n); return r[k](); }), [d, raw, kinds] = await Promise.all([get('walls.json', 'json'), get('walls.bin', 'arrayBuffer'), loadKinds(base + 'walls.png')]);
  d.h = Float32Array.from(new Int16Array(raw), (v) => v / 100); d.at = reader(d, d.h); d.kinds = kinds; return d;
}
const inside = (ring, x, z) => { let odd = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [ax, az] = ring[i], [bx, bz] = ring[j]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) odd = !odd; } return odd; };

/** Takes the old boxes, trees and a few houses that are the wall itself out, and puts the measured ground in. Before anything stands on it. */
export function prepareWalls(d, city, ground, things, photos) {
  const wide = ground.nx - 1, cells = new Uint8Array(wide * (ground.nz - 1)), before = ground.at.bind(ground);
  ground.holes ??= new Uint8Array(cells.length);
  for (const c of d.cells) { cells[c] = 1; ground.holes[c] = 1; }
  const mine = (x, z) => cells[Math.floor((z - ground.z0) / ground.step) * wide + Math.floor((x - ground.x0) / ground.step)];
  ground.at = (x, z) => (mine(x, z) ? d.at(x, z) : before(x, z));
  // What is not built yet keeps its boxes
  const done = ([x, z]) => x < 115 && z > -312 && z < -100;
  city.walls = city.walls.flatMap((w) => { if (!w.c || !w.p.some(done)) return [w]; const runs = [[]]; for (const p of w.p) if (done(p)) { if (runs.at(-1).length) runs.push([]); } else runs.at(-1).push(p); return runs.filter((r) => r.length > 1).map((p) => ({ ...w, p })); });
  const on = (x, z) => inside(d.garden, x, z) || inside(d.promenade, x, z) || GREAT.near(x, z) < 7.5 || (x > -112 && x < 24 && z < -114 && z > -226 && Math.abs((x + 112) * 0.55 + (z + 128)) < 13);
  city.trees = [...city.trees.filter(([x, z]) => !on(x, z)), ...d.trees.map(([x, z, k, h, w]) => [x, z, h, 0, { k, at: [x, z], h, low: k === 'cypress' ? Math.max(2, h * 0.24) : h * 0.25, w: k === 'cypress' ? Math.max(2.4, w) : w, full: 1, lean: [0, 0] }])];
  for (const b of city.buildings) if (['442289294', '442289279', '1147325343'].includes(b.id)) b.gone = 1;
  const k = city.buildings.findIndex((b) => b.id === '442289249'), bare = [7, 8, 9];   // the tower
  if (k >= 0) { const b = city.buildings[k]; b.f[0] = [...b.f[0]].map((f, i) => (bare.includes(i) ? '0' : f)).join(''); if (photos?.relief) photos.relief.walls = photos.relief.walls.filter(({ at }) => at[0] !== k || !bare.includes(at[2])); for (const e of bare) photos?.walls.delete(`${k},0,${e}`); }
  for (let i = things.length - 1; i >= 0; i--) if (things[i][0] === 'lamp' && [[79.11, -255.29], [98.8, -272.47], [36.96, -228.66]].some(([x, z]) => Math.hypot(things[i][1] - x, things[i][2] - z) < 0.5)) things.splice(i, 1);
  for (const [x, z] of [[43.6, -249.2], [45.1, -247.7], [46.6, -246.2]]) things.push(['bench', x, z, -0.795]);
}

/** A line that is asked by metres from its start; `o` goes to its left hand, away from the town when it is walked clockwise. */
class Line {
  constructor(p) { this.p = p; this.s = [0]; for (let i = 1; i < p.length; i++) this.s.push(this.s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); this.len = this.s.at(-1); }
  at(s) { let i = 0; while (i + 2 < this.p.length && this.s[i + 1] < s) i++; const t = (s - this.s[i]) / (this.s[i + 1] - this.s[i]), [a, b] = [this.p[i], this.p[i + 1]]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  side(s) { const e = 0.4, a = this.at(Math.max(0, s - e)), b = this.at(Math.min(this.len, s + e)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }
  spot(s, o, y) { const [x, z] = this.at(s), [a, b] = this.side(s); return [x + a * o, y, z + b * o]; }
  near(x, z) { let d = 1e9; for (let i = 0; i + 1 < this.p.length; i++) { const [a, b] = [this.p[i], this.p[i + 1]], u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v))); d = Math.min(d, Math.hypot(x - a[0] - u * t, z - a[1] - v * t)); } return d; }
}

/** Masons' tools on a line. */
class Mason extends Site {
  /** A triangle whose skin lies by metres along the wall and heights. */
  put(a, b, c, s, uv, n) { const at = this.yard.parts.solid.at, from = at.length; this.f.tri(a, b, c, s, n); if (at.length > from) uv.forEach(([u, v], i) => { at[from + 2 * i] = u * s.k; at[from + 2 * i + 1] = v * s.k; }); }
  four(p, uv, s, n) { this.put(p[0], p[1], p[2], s, [uv[0], uv[1], uv[2]], n); this.put(p[0], p[2], p[3], s, [uv[0], uv[2], uv[3]], n); }
  /** Upright or lying quad between two places on a line: [s, o, y] each. */
  panel(line, q, s, hint, uv = q.map(([u, , y]) => [u, y])) { this.four(q.map((p) => line.spot(...p)), uv, s, hint); }
  box(line, s0, s1, o0, o1, y0, y1, s) {
    const [nx, nz] = line.side((s0 + s1) / 2), P = (a, o, y) => [a, o, y];
    this.panel(line, [P(s0, o1, y0), P(s1, o1, y0), P(s1, o1, y1), P(s0, o1, y1)], s, [nx, 0, nz]); this.panel(line, [P(s0, o0, y0), P(s1, o0, y0), P(s1, o0, y1), P(s0, o0, y1)], s, [-nx, 0, -nz]);
    this.panel(line, [P(s0, o0, y1), P(s1, o0, y1), P(s1, o1, y1), P(s0, o1, y1)], s, [0, 1, 0], [[s0, o0], [s1, o0], [s1, o1], [s0, o1]]); this.panel(line, [P(s0, o0, y0), P(s1, o0, y0), P(s1, o1, y0), P(s0, o1, y0)], s, [0, -1, 0], [[s0, o0], [s1, o0], [s1, o1], [s0, o1]]);
    for (const [a, w] of [[s0, -1], [s1, 1]]) this.panel(line, [P(a, o0, y0), P(a, o1, y0), P(a, o1, y1), P(a, o0, y1)], s, [-nz * w, 0, nx * w], [[o0, y0], [o1, y0], [o1, y1], [o0, y1]]);
  }

  /** A face from `foot` to `top`, leaning from off[0] to off[1]; `skinAt(s, y)`; `gate`: { a, b, spring } an arched way through it; `way` -1 looks to the town. */
  face(line, s0, s1, foot, top, off, skinAt, { way = 1, bump = 0.05, cuts = [], gate = null, step = 0.55, tall = 0.7, pinch = [0, 0] } = {}) {
    const fine = this.fine, raw = [s0, s1]; if (fine) raw.push(...cuts.filter((c) => c > s0 && c < s1));
    const n = Math.max(1, Math.round((s1 - s0) / (fine ? step : 4))); for (let i = 1; i < n; i++) raw.push(s0 + (s1 - s0) * i / n);
    if (gate) for (let i = 0, m = fine ? 14 : 6; i <= m; i++) raw.push((gate.a + gate.b) / 2 - Math.cos(Math.PI * i / m) * (gate.b - gate.a) / 2);
    raw.sort((a, b) => a - b); const X = raw.filter((v, i) => !i || v - raw[i - 1] > 0.03), F = typeof foot === 'function' ? foot : () => foot, O = typeof off === 'function' ? off : () => off, back = fine ? 0 : 0.3;
    const rows = fine ? Math.max(1, Math.round(Math.max(...X.map((s) => top(s) - F(s))) / tall)) : 2;
    const low = (s) => { if (!gate || s < gate.a - 1e-3 || s > gate.b + 1e-3) return F(s); const R = (gate.b - gate.a) / 2, u = (s - (gate.a + gate.b) / 2) / R; return gate.spring + R * Math.sqrt(Math.max(0, 1 - u * u)); };
    const P = (s, y) => { const [a, b] = O(s), f = F(s), t = Math.max(0, Math.min(1, (y - f) / (top(s) - f))), [x, z] = line.at(s), u = (s - s0) / (s1 - s0), q = s + t * (pinch[0] * (1 - u) - pinch[1] * u); return line.spot(q, a + (b - a) * t + way * ((fine ? rough(x, y, z, 1.4) * bump * 2 : 0) - back), y); };
    for (let i = 0; i + 1 < X.length; i++) {
      const [a, b] = [X[i], X[i + 1]], mid = (a + b) / 2, door = gate && mid > gate.a && mid < gate.b, [nx, nz] = line.side(mid).map((v) => v * way), la = door ? low(a) : F(a), lb = door ? low(b) : F(b);
      for (let j = 0; j < rows; j++) { const y = (s, l, q) => l + (top(s) - l) * q / rows, q = [[a, y(a, la, j)], [b, y(b, lb, j)], [b, y(b, lb, j + 1)], [a, y(a, la, j + 1)]]; this.four(q.map((p) => P(...p)), q, fine ? skinAt(mid, (q[0][1] + q[2][1]) / 2) : S_far(skinAt(mid, (q[0][1] + q[2][1]) / 2)), [nx, 0.05, nz]); }
    }
  }
  /** The crown between two offsets: `profile(s)` lists [offset, height, skin] across the wall. */
  crown(line, s0, s1, profile, step = 0.8) {
    const n = Math.max(1, Math.round((s1 - s0) / (this.fine ? step : 5)));
    for (let i = 0; i < n; i++) { const a = s0 + (s1 - s0) * i / n, b = s0 + (s1 - s0) * (i + 1) / n, A = profile(a, (a + b) / 2), B = profile(b, (a + b) / 2), [nx, nz] = line.side((a + b) / 2); for (let j = 0; j + 1 < A.length; j++) { const q = [[a, A[j][0], A[j][1]], [b, B[j][0], B[j][1]], [b, B[j + 1][0], B[j + 1][1]], [a, A[j + 1][0], A[j + 1][1]]], rise = A[j + 1][1] - A[j][1]; this.panel(line, q, A[j][2] || S.coping, Math.abs(rise) > 0.4 ? [nx * Math.sign(rise), 0, nz * Math.sign(rise)] : [0, 1, 0], Math.abs(rise) > 0.4 ? undefined : q.map(([s, o]) => [s, o])); } }
  }

  /** One great stone: rounded, dented, standing `out` before the wall. */
  boulder(line, s0, s1, y0, y1, o, out, seed) {
    if (!this.fine) return;
    const nu = Math.min(14, Math.max(5, Math.round((s1 - s0) / 0.2))), nv = Math.min(10, Math.max(5, Math.round((y1 - y0) / 0.18))), ms = (s0 + s1) / 2, my = (y0 + y1) / 2, W = (s1 - s0) / 2 + 0.05, Y = (y1 - y0) / 2 + 0.05, s = shade(STONES[Math.floor(hash(seed, 1) * STONES.length)], 0.9 + 0.18 * hash(seed, 2)), J = (i, j) => (hash(seed, i * 3 + j + 20) - 0.5) * 0.34, tilt = (hash(seed, 3) - 0.5) * 0.12, R = (i) => 0.03 + 0.09 * hash(seed, i);
    const G = [], ends = (v) => Math.sin(v * Math.PI / 2) * 0.5 + v * 0.5;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const a = ends(i / nu * 2 - 1), b = ends(j / nv * 2 - 1), q = (a > 0 ? 4 : 5) + (b > 0 ? 2 : 0), ja = (J(0, 0) * (1 - a) * (1 - b) + J(1, 0) * (1 + a) * (1 - b) + J(0, 1) * (1 - a) * (1 + b) + J(1, 1) * (1 + a) * (1 + b)) / 4 * Math.min(W, Y), jb = (J(2, 0) * (1 - a) * (1 - b) + J(3, 0) * (1 + a) * (1 - b) + J(2, 1) * (1 - a) * (1 + b) + J(3, 1) * (1 + a) * (1 + b)) / 4 * Math.min(W, Y), u = ms + ja + a * W * (1 - R(q) * Math.abs(b) ** 4) - b * Y * tilt, v = my + jb + b * Y * (1 - R(q + 4) * Math.abs(a) ** 4) + a * W * tilt, e = Math.max(Math.abs(a), Math.abs(b)), [x, z] = line.at(u);
      const bulge = out * (1 - e ** 7) * (0.75 + 0.5 * hash(seed, 9)) + (1 - e ** 10) * (rough(x + seed, v, z, 0.7) * 0.42 + rough(x, v + seed, z, 0.3) * 0.24) - (e > 0.99 ? 0.1 : 0);
      G.push({ p: line.spot(u, o(u, v) + bulge, v), uv: [u, v], n: new THREE.Vector3() });
    }
    const at = (i, j) => G[i * (nv + 1) + j], [nx, nz] = line.side(ms), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), T3 = [];
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) for (const t of [[at(i, j), at(i + 1, j), at(i + 1, j + 1)], [at(i, j), at(i + 1, j + 1), at(i, j + 1)]]) { e1.set(...t[1].p).sub(e2.set(...t[0].p)); const c = new THREE.Vector3(...t[2].p).sub(e2); e1.cross(c); if (e1.x * nx + e1.z * nz < 0) e1.negate(); for (const v of t) v.n.add(e1); T3.push(t); }
    for (const v of G) v.n.normalize(); for (const t of T3) this.put(...t.map((v) => v.p), s, t.map((v) => v.uv), t.map((v) => v.n.toArray()));
  }
  /** Rows of such stones where nobody could read them one by one. */
  heap(line, s0, s1, foot, top, o, size, out, seed) {
    if (!this.fine) return;
    const F = typeof foot === 'function' ? foot : () => foot, H = typeof top === 'function' ? top : () => top; let r = 0;
    for (let h = 0; h < 6; r++) {
      const tall = size * (0.7 + 0.55 * hash(r, seed)); let any = false;
      for (let s = s0 - size * hash(r, seed, 1), i = 0; s < s1; i++) { const w = tall * (1 + 1.9 * hash(i, r, seed)), a = Math.max(s0, s), b = Math.min(s1, s + w), m = (a + b) / 2, y0 = F(m) + h - 0.1 + (hash(i, seed, r) - 0.5) * 0.12 * size, y1 = y0 + tall * (0.86 + 0.24 * hash(i, r, 5)); if (b - a > 0.3 && (y0 + y1) / 2 < H(m)) { this.boulder(line, a, b, y0, y1, o, out, r * 97 + i * 13 + seed); any = true; } s += w; }
      h += tall; if (!any) break;
    }
  }

  /** Stones of an arch on a face at offset `o`, and its jambs down to `foot`. */
  arch(line, { a, b, spring }, foot, o, way, wide = 0.6) {
    const m = (a + b) / 2, R = (b - a) / 2, n = this.fine ? 13 : 5, hint = line.side(m).map((v) => v * way), e = (o1) => (typeof o === 'function' ? o(m, spring) : o) + way * o1;
    for (let i = 0; i < n; i++) { const [t0, t1] = [i + 0.03, i + 0.97].map((k) => Math.PI * k / n), P = (t, r, q) => [m - Math.cos(t) * r, e(q), spring + Math.sin(t) * r], s = shade(S.dressed, 0.9 + 0.2 * hash(i, 3)); this.panel(line, [P(t0, R, 0.1), P(t1, R, 0.1), P(t1, R + wide, 0.1), P(t0, R + wide, 0.1)], s, [hint[0], 0, hint[1]]); if (this.fine) this.panel(line, [P(t0, R + wide, 0.1), P(t1, R + wide, 0.1), P(t1, R + wide, -0.2), P(t0, R + wide, -0.2)], s, [0, 1, 0]); }
    for (const [s0, s1] of [[a - wide, a], [b, b + wide]]) for (let y = foot, i = 0; y < spring - 0.05; i++) { const y1 = Math.min(spring, y + 0.5); this.box(line, s0, s1, ...[e(0.1), e(-0.25)].sort((p, q) => p - q), y + 0.008, y1, shade(S.dressed, 0.9 + 0.2 * hash(i, s0))); y = y1; }
  }
  /** The barrel through a wall. */
  barrel(line, { a, b, spring }, o0, o1, foot, s = S.rubble) {
    const m = (a + b) / 2, R = (b - a) / 2, n = this.fine ? 12 : 5, [tx, tz] = [-line.side(m)[1], line.side(m)[0]];
    for (const [u, w] of [[a, 1], [b, -1]]) this.panel(line, [[u, o0, foot], [u, o1, foot], [u, o1, spring], [u, o0, spring]], s, [tx * w, 0, tz * w], [[o0, foot], [o1, foot], [o1, spring], [o0, spring]]);
    for (let i = 0; i < n; i++) { const P = (k, o) => [m - Math.cos(Math.PI * k / n) * R, o, spring + Math.sin(Math.PI * k / n) * R], c = Math.cos(Math.PI * (i + 0.5) / n); this.panel(line, [P(i, o0), P(i + 1, o0), P(i + 1, o1), P(i, o1)], s, [tx * c, -0.6, tz * c], [[o0, i * 0.4], [o0, i * 0.4 + 0.4], [o1, i * 0.4 + 0.4], [o1, i * 0.4]]); }
  }
  /** A barred or boarded opening set into a face. */
  hole(line, s0, s1, y0, y1, o, bars, fill = S.dark, frame = S.dressed) {
    const e = o((s0 + s1) / 2, (y0 + y1) / 2), hint = line.side((s0 + s1) / 2); this.panel(line, [[s0, e + 0.03, y0], [s1, e + 0.03, y0], [s1, e + 0.03, y1], [s0, e + 0.03, y1]], fill, [hint[0], 0, hint[1]]);
    if (!this.fine) return;
    if (frame) for (const [a, b, c, d] of [[s0 - 0.24, s0, y0, y1], [s1, s1 + 0.24, y0, y1], [s0 - 0.3, s1 + 0.3, y1, y1 + 0.3]]) this.box(line, a, b, e - 0.2, e + 0.14, c, d, frame);
    for (let i = 1; i < bars; i++) { const s = s0 + (s1 - s0) * i / bars; this.bar(line.spot(s, e + 0.1, y0), line.spot(s, e + 0.1, y1), 0.013, S.iron, 4); }
    if (bars) for (const t of [0.2, 0.5, 0.8]) this.bar(line.spot(s0, e + 0.1, y0 + (y1 - y0) * t), line.spot(s1, e + 0.1, y0 + (y1 - y0) * t), 0.014, S.iron, 4);
  }
}
/** From afar the rows of great stones are one coarse skin. */
const S_far = (s) => (s === S.bed ? S.far : s);
const ragged = (top, by) => (s) => top(s) + (Math.round(hash(Math.floor(s / 0.6), 3) * 3) / 3 - 0.6) * by + rough(s, 1, 0, 0.9) * by;

// ------------------------------------------------ the great wall, from the houses of the Via de l'Imperi Roma to the bend over the Baixada
const GREAT = new Line([[18.6, -200.6], [43.2, -226.6], [56.2, -240.5], [63.5, -248], [92, -271.5], [108.8, -285.2], [112.5, -299]]), GATE = 35.79, BEND = 54.83;
const TOP = table([[0, 69.2], [GATE, 70.5], [BEND, 72.1], [60.8, 72.8], [65.3, 73.5], [71.3, 74.3], [80.3, 75.7], [92.3, 77.1], [102.2, 78.2], [111.2, 79.2], [123.9, 80.6], [138, 81]]), FOOT = table([[0, 57], [12, 57.5], [30, 58.4], [GATE, 58.5], [44.8, 59], [BEND, 60.2], [60, 61.6], [68.3, 62.8], [77.3, 63.6], [86.3, 65], [98.3, 66.4], [111.2, 68.2], [123.9, 69.7], [138, 70.6]]), STREET = table([[33, 58.8], [44.8, 59.6], [BEND, 60.5], [65.3, 61.4], [77.3, 62.8], [89.3, 64.5], [102.2, 66.4], [111.2, 67.6], [121, 68.8]]);
const THICK = (s) => (s < 33.4 ? 3.6 : s < 122 ? 4.95 : 3.2), OUT = [0.85, 0], lean = (s, y) => 0.85 * (1 - Math.max(0, Math.min(1, (y - FOOT(s)) / (TOP(s) - FOOT(s)))));
const PORTAL = { a: 33.69, b: 36.49, spring: 61 };
/** Read off the unrolled photographs: [from, to, foot, top], metres to the right of the gate, then to the right of the bend. */
const RIGHT = [[3, 5.4, 58.7, 60.6], [3, 4.9, 57.7, 58.8], [5.4, 8.2, 57.8, 60.4], [8.3, 10.2, 59.4, 60.4], [9.4, 10.9, 58.4, 59.4], [8.4, 9.4, 58.2, 59.3], [9.2, 11.1, 57.6, 58.3], [10.2, 13, 59.2, 60.1], [11, 15, 57.9, 59.2], [13, 15, 59.1, 60], [15, 17.7, 58.6, 59.7], [15, 16.6, 57.3, 58.6], [16.7, 19.1, 57.3, 58.5], [17.7, 20.6, 58.5, 59.5], [19.2, 20.6, 57.4, 58.4], [20.6, 21.8, 58.2, 59.1], [20.6, 21.8, 59.1, 59.6], [21.8, 26, 58.95, 60.2], [21.9, 23.2, 58.1, 58.95], [21.5, 23.2, 57, 58.1], [24.7, 26, 58.3, 58.95], [24.7, 26, 57, 58.3], [26, 28.4, 58.7, 59.5], [26, 27.6, 57, 58.7], [27.7, 31.2, 56.9, 58.8], [28.5, 30.2, 58.8, 59.3], [30.4, 31.4, 58.7, 59.2], [31.4, 33.5, 58, 58.8], [32.3, 33.6, 58.75, 59.2], [33.7, 35.4, 58.6, 59.2], [31.3, 33, 56.9, 58], [33.1, 35.4, 56.9, 58.6]];
const LEFT = [[0, 1.3, 61.9, 62.6], [1.2, 2.5, 61.9, 62.5], [2.6, 4.1, 61.9, 62.6], [0.4, 4, 60.8, 61.9], [0, 3.3, 59.3, 60.8], [3.2, 5.8, 59.2, 60.9], [3.9, 6.5, 61, 61.7], [5.7, 8.7, 59, 60.9], [6.5, 8, 61, 61.6], [8, 10.4, 60.8, 61.5], [8.6, 12.5, 58.6, 61.1], [12.4, 14.8, 60.4, 61.2], [12.7, 15.8, 59.6, 60.4], [12.4, 13.2, 58.8, 59.5], [13.1, 14.9, 58.3, 59.6], [14.9, 16.1, 59, 59.6], [14.9, 17, 58.1, 59], [14.8, 15.6, 60.3, 61.1], [15.6, 17, 60, 61.1], [15.8, 17, 59.4, 60]];
const BASE = table([[0, 58.9], [9.6, 59.6], [14, 60.2], [22, 59.9], [27.6, 60.5], [33, 60.7], [36.6, 61], [42, 61.2], [47, 61.7], [BEND, 62.6], [60, 64.4], [80, 66.4], [100, 69.2], [124, 72.2], [138, 73]]);
const LAID = table([[0, 66.8], [28, 66.4], [31, 64.7], [GATE, 64.7], [39.5, 65.3], [44, 62.6], [58, 63], [66, 69], [100, 73], [138, 75]]);
function outer(s, y) {
  if (y < BASE(s) - 0.75) return S.bed;
  for (const [at, y0, y1] of [[GATE - 17, 59.8, 65.9], [GATE - 29, 59.6, 66.5]]) if (Math.abs(s - at) < 0.33 && y > y0 && y < y1) return S.stain;
  const edge = LAID(s) + rough(s, 0, 0, 1.6) * 2; return y < edge ? (y > edge - 1.6 && hash(Math.floor(s), 4) < 0.4 ? S.small : S.ashlar) : s > GATE + 6 || y > 69.4 ? S.dusk : S.rubble;
}
const inner = (s, y) => { const h = y - STREET(s); return s > 54 && s < 59.5 && h > 0.8 && h < 6.6 ? S.ashlar : s > 92 && h > 1.8 && h < 6 + rough(s, 1, 0, 2) * 4 ? S.small : s > 74 && s < 90 && y > 72 ? S.town : h > 5.5 ? S.town : S.dusk; };
const walk = (s, m) => { const y = TOP(s), t = THICK(s), d = y - 1.05, floor = m < 88 ? S.planks : S.grate; return m < 66 || m > 122 ? [[0, y, S.coping], [-0.6, y + 0.02, S.deck], [-t + 0.5, y, S.coping], [-t, y]] : [[0, y, S.coping], [-0.65, y, S.town], [-0.65, d, floor], [-t + 0.65, d, S.town], [-t + 0.65, y, S.coping], [-t, y]]; };
/** A piece of it: the outer face with its stones, the face to the town, the crown. */
const great = (s0, s1) => (k) => {
  const gate = s0 <= PORTAL.a && s1 >= PORTAL.b ? PORTAL : null, stains = [17, 29].flatMap((q) => [GATE - q - 0.33, GATE - q + 0.33]);
  k.face(GREAT, s0, s1, (s) => FOOT(s) - 1.2, TOP, OUT, outer, { gate, cuts: stains });
  if (s1 > 33.4) k.face(GREAT, Math.max(s0, 33.4), Math.min(s1, 121), (s) => STREET(s) - 1, TOP, (s) => [-THICK(s) - 0.15, -THICK(s)], inner, { way: -1, gate });
  k.crown(GREAT, s0, s1, walk);
  RIGHT.forEach(([a, b, y0, y1], i) => { const m = GATE - (a + b) / 2; if (m >= s0 && m < s1) k.boulder(GREAT, GATE - b, GATE - a, y0, y1, lean, 0.26, i + 5); });
  LEFT.forEach(([a, b, y0, y1], i) => { const m = BEND - (a + b) / 2; if (m >= s0 && m < s1) k.boulder(GREAT, BEND - b, BEND - a, y0, y1, lean, 0.26, i + 55); });
  if (s1 > BEND + 5) k.heap(GREAT, Math.max(s0, BEND + 5), s1, (s) => FOOT(s) - 0.2, (s) => BASE(s) - 0.3, lean, 1, 0.28, Math.round(s0) + 9);
  const town = (s) => -THICK(s) - 0.1, back = new Line([...GREAT.p].reverse()), L = GREAT.len;
  for (const [a, b, h, size] of [[54, 59.4, 1.9, 0.75], [61.6, 66, 2, 0.6], [74, 121, 2, 0.7]]) { const u = Math.max(a, s0), v = Math.min(b, s1); if (v > u) k.heap(back, L - v, L - u, (s) => STREET(L - s) - 0.1, (s) => STREET(L - s) + h, (s) => -town(L - s), size, 0.2, Math.round(u) + 31); }
};
function portal(k) {
  k.arch(GREAT, PORTAL, 58.2, lean, 1); k.arch(GREAT, PORTAL, 58.3, (s) => -THICK(s) - 0.12, -1, 0.5); k.barrel(GREAT, PORTAL, 0.8, -5, 58);
  k.panel(GREAT, [[33.4, -3.6, 58], [33.4, -5, 58], [33.4, -5, 70.4], [33.4, -3.6, 70.4]], S.rubble, [-0.69, 0, 0.73], [[0, 58], [1.4, 58], [1.4, 70.4], [0, 70.4]]);
  if (k.fine) k.box(GREAT, GATE - 5.6, GATE - 5, lean(30, 61.9), lean(30, 61.9) + 0.07, 61.7, 62.05, S.plate);
}
/** A pale slab let into the wall over the street. */
const plaque = (k) => { if (k.fine) k.box(GREAT, 104.6, 106.2, -5.16, -4.9, 69.1, 69.7, S.plate); };
const spouts = (list) => (k) => { for (const s of list) { const y = TOP(s) - 0.75; k.bar(GREAT.spot(s, -0.2, y), GREAT.spot(s, 1.15, y - 0.35), 0.09, S.spout, 7); } };
function cellar(k) { k.hole(GREAT, GATE - 24.7, GATE - 23.2, 56.9, 58.95, lean, 9, S.dark, null); }
/** What is left of a wall that ran down into the town. */
function stub(k) {
  const a = GREAT.spot(61, -4.8, 0), b = GREAT.spot(61, -8, 0), line = new Line([[a[0], a[2]], [b[0], b[2]]]), top = table([[0, 71.8], [1.4, 70.2], [3.2, 66.9]]);
  for (const [w, o] of [[1, 0.75], [-1, -0.75]]) k.face(line, 0, 3.2, 60, top, [o * 1.1, o], (s, y) => (y < 62.6 ? S.ashlar : S.town), { way: w, bump: 0.12 });
  const [nx, nz] = line.side(3); k.panel(line, [[3.2, -0.8, 60], [3.2, 0.8, 60], [3.2, 0.75, 66.9], [3.2, -0.75, 66.9]], S.town, [-nz, 0, nx].map((v) => -v), [[0, 60], [1.6, 60], [1.6, 67], [0, 67]]);
  k.crown(line, 0, 3.2, (s) => [[0.75, top(s), S.town], [0, top(s) + 0.1, S.town], [-0.75, top(s)]], 0.5); k.heap(line, 0, 3.2, 60.4, 62.2, () => 0.8, 0.7, 0.16, 71);
}
function fenceTown(k) { if (!k.fine) return; const P = [[54.6, -231.2], [58.4, -235], [63, -237.4], [68.4, -243.4], [73.4, -248.6]].map(([x, z]) => [x, k.ground.at(x, z), z]); for (let i = 0; i + 1 < P.length; i++) { const [a, b] = [P[i], P[i + 1]], n = Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.9), at = (t, h) => a.map((v, j) => v + (b[j] - v) * t + (j === 1 ? h : 0)); k.bar(at(0, 0.52), at(1, 0.52), 0.05, S.log, 6); for (let j = 0; j <= n; j++) k.bar(at(j / n, -0.2), at(j / n, 0.55), 0.055, S.log, 6); } }

// ------------------------------------------------ the bastion of the 18th century and the way in
const PROW = new Line([[41, -253.5], [50.5, -243.8]]), FLANK = new Line([[41, -253.5], [60, -270], [91, -296]]), FL = FLANK.len, turned = (t) => (s) => t(FL - s), DOORWAY = new Line([[51.3, -245.6], [57.4, -242.1]]);
/** A sloping rampart face with its string course and parapet. Lines are walked with the outside on the left hand. */
function slope(k, line, s0, s1, foot, off, ledge, top, broad, pinch = [0, 0]) {
  k.face(line, s0, s1, foot, ledge, (s) => { const [a, b] = off(s); return [a, b]; }, () => S.bastion, { bump: 0.04, pinch });
  k.crown(line, s0 + pinch[0], s1 - pinch[1], (s) => { const b = off(s)[1], y = ledge(s), t = top(s), w = broad(s); if (!k.fine) return [[b - 0.4, y - 0.5, S.bastion], [b - 0.45, t - 0.1, S.coping], [b - w - 0.1, t - 0.1, S.bastion], [b - w - 0.1, t - 2.2]]; return [[b, y, S.cordon], [b + 0.14, y + 0.02, S.cordon], [b + 0.16, y + 0.24, S.cordon], [b, y + 0.28, S.bastion], [b - 0.06, t, S.coping], [b - w, t, S.bastion], [b - w, t - 2.2]]; }, 1.2);
}
function prow(k) {
  const L = PROW.len, rev = new Line([[50.5, -243.8], [41, -253.5]]);
  slope(k, rev, 0, L, 57.8, () => [0.15, -1.85], () => 65, () => 67.15, () => 0.65, [0, 1.9]);
  k.face(rev, 0, L, 57.8, () => 60, [0.3, 0.12], () => S.small, { bump: 0.02 }); k.crown(rev, 0, L, () => [[0.12, 60, S.cordon], [-0.7, 60.12]]);
  // corner stones down the edge
  if (k.fine) for (let y = 58, i = 0; y < 65; y += 0.42, i++) { const t = Math.min(1, (y + 0.4 - 57.8) / 7.2), o = 0.15 - 2 * t, w = i % 2 ? 0.75 : 0.45; k.box(rev, L - 1.9 * t - w - 0.02, L - 1.9 * t + 0.05, o - 0.4, o + 0.03, y, y + 0.4, shade(S.dressed, 0.88 + 0.2 * hash(i, 8))); }
}
const flankOff = turned(table([[0, 3.6], [16, 2.7], [30, 2], [39, 1.3], [48, 0.9], [FL, 0.15]])), flankIn = turned(table([[0, 2.8], [16, 1.4], [30, 0.9], [38, 0], [46, -0.9], [54, -1.6], [FL, -1.85]])), flankTop = turned(table([[0, 70.9], [9, 70.3], [18, 69.3], [24, 68.8], [33, 68], [42, 67.3], [FL, 67.15]]));
const flank = (a, b) => (k) => slope(k, FLANK, a, b, (s) => { const [x, z] = FLANK.at(s), [u, v] = FLANK.side(s); return k.ground.at(x + u * 4.5, z + v * 4.5) - 1.2; }, (s) => [flankOff(s), flankIn(s)], (s) => flankTop(s) - 2.1, flankTop, turned(table([[0, 4], [34, 4], [39, 0.65], [FL, 0.65]])), [a ? 0 : 1.9, 0]);
function doorway(k) {
  const L = DOORWAY.len, g = { a: L / 2 - 1.15, b: L / 2 + 1.15, spring: 62.5 };
  // the wall with the gate is seen from the square, on the right hand of this line
  const rev = new Line([...DOORWAY.p].reverse()), h = { a: L - g.b, b: L - g.a, spring: 62.5 };
  k.face(rev, 0, L, 59, () => 67.1, [0, -0.1], () => S.bastion, { gate: h, bump: 0.03 }); k.crown(rev, 0, L, () => [[-0.1, 67.1, S.coping], [-0.7, 67.1, S.bastion], [-0.7, 65]]); k.arch(rev, h, 59.6, 0, 1, 0.42);
  k.crown(rev, 0, L, () => [[-0.05, 65, S.cordon], [0.12, 65.05, S.cordon], [0.12, 65.28, S.cordon], [-0.08, 65.32]]);
  // two leaves of iron standing open, and the vault under the garden
  const vault = new Line([[61.2, -249.6], [54.4, -243.7]]), V = vault.len, W = 1.5, top = 62.6;
  for (const e of [-1, 1]) { const [tx, tz] = vault.side(1); k.panel(vault, [[0, e * W, 59.5], [V, e * W, 59.5], [V, e * W, top], [0, e * W, top]], S.bastion, [-tx * e, 0, -tz * e]); if (k.fine) for (let i = 0; i < 8; i++) k.bar(vault.spot(V - 0.4 - i * 0.14, e * (W - 0.12), 60.5), vault.spot(V - 0.4 - i * 0.14, e * (W - 0.12), 62.9), 0.014, S.iron, 4); }
  for (let i = 0, n = k.fine ? 10 : 4; i < n; i++) { const P = (q, s) => [s, -Math.cos(Math.PI * q / n) * W, top + Math.sin(Math.PI * q / n) * W], c = Math.cos(Math.PI * (i + 0.5) / n), [tx, tz] = vault.side(1); k.panel(vault, [P(i, 0), P(i, V), P(i + 1, V), P(i + 1, 0)], S.bastion, [tx * c, -0.6, tz * c], [[0, i * 0.4], [V, i * 0.4], [V, i * 0.4 + 0.4], [0, i * 0.4 + 0.4]]); }
  k.panel(vault, [[0, -2.4, 66.42], [V - 0.9, -2.4, 66.42], [V - 0.9, 2.4, 66.42], [0, 2.4, 66.42]], S.moss, [0, 1, 0], [[0, 0], [V, 0], [V, 4.8], [0, 4.8]]);
  const [ax, , az] = vault.spot(0, 3.4, 0), [bx, , bz] = vault.spot(0, -3.4, 0), exit = new Line([[bx, bz], [ax, az]]), door = { a: 3.4 - W, b: 3.4 + W, spring: top };
  for (const way of [1, -1]) k.face(exit, 0, 6.8, 60.8, () => 66.9, [way * 0.25, way * 0.25], () => S.bastion, { way, gate: door, bump: 0.02 }); k.crown(exit, 0, 6.8, () => [[0.25, 66.9], [-0.25, 66.9]]);
}
/** The low wall beside the broad steps, and the steps. */
function steps(k) {
  const line = new Line([[42.7, -236.4], [50.6, -243.4]]), top = table([[0, 59.5], [10.6, 61.1]]);
  for (const w of [1, -1]) k.face(line, 0, line.len, 57.6, top, [w * 0.25, w * 0.25], () => S.bastion, { way: w, bump: 0.02 }); k.crown(line, 0, line.len, (s) => [[0.32, top(s) + 0.08, S.coping], [-0.32, top(s) + 0.08]]);
  for (let i = 0; i < 6; i++) { const a = 41.5 + i * 2, y = 58.93 + i * 0.235; k.box(GREAT, a, 54.2, 0.4, 5.6 - i * 0.15, y - 0.6, y, S.coping); }
}
/** Two guns behind the parapet and the old stones on the lawn. */
function garden(k) {
  for (const [x, z, a] of [[46.6, -253.6, 3.05], [54.6, -261.4, 3.9]]) {
    const y = k.ground.at(x, z), c = Math.cos(a), s = Math.sin(a), g = new THREE.LatheGeometry([[0.001, -1.45], [0.09, -1.42], [0.1, -1.34], [0.05, -1.28], [0.21, -1.2], [0.22, -1.1], [0.2, -0.4], [0.17, -0.38], [0.16, 0.4], [0.13, 0.42], [0.12, 1.35], [0.17, 1.42], [0.16, 1.5], [0.075, 1.5], [0.07, 1.1]].map(([r, h]) => new THREE.Vector2(r, h)), k.fine ? 18 : 7).rotateZ(-Math.PI / 2 + 0.06).rotateY(-a);
    k.f.add(g, x, y + 1.12, z, S.bronze); const l = new Line([[x - c * 1.3, z - s * 1.3], [x + c * 0.9, z + s * 0.9]]); for (const e of [-0.3, 0.3]) k.box(l, 0, 2.2, e - 0.06, e + 0.06, y + 0.25, y + 1.02, S.log); for (const q of [0.35, 1.75]) k.bar(l.spot(q, -0.5, y + 0.28), l.spot(q, 0.5, y + 0.28), 0.26, S.log, 10);
  }
  for (const [x, z] of [[81.2, -283], [75.3, -277.8]]) { const y = k.ground.at(x, z), l = new Line([[x - 0.8, z + 0.6], [x + 0.8, z - 0.6]]); k.box(l, 0, 2, -0.5, 0.5, y - 0.2, y + 0.55, S.dressed); k.box(l, -0.1, 2.1, -0.58, 0.58, y + 0.55, y + 0.72, S.coping); }
}

// ------------------------------------------------ Via de l'Imperi Roma
/** Free pieces: line, metres it stands out at its foot, thick, top, how ragged, skin. */
const EAST = new Line([[-33, -167.4], [-11.05, -181]]), MIDDLE = new Line([[-52.4, -155.6], [-40.4, -162.95]]), WEST = new Line([[-95.9, -126.8], [-78.6, -139]]);   // west of it c3535128CF5533C draws the Roman stone: joined at its height and depth
const FREE = {
  east: [EAST, 0.75, 2.6, table([[0, 64.7], [4, 63.9], [10, 64.1], [16, 63.9], [22, 64.2], [25.8, 64.6]]), 0.35, (s, y) => (s < 1.2 ? S.rubble : y > 62.6 + rough(s, 2, 0, 2) * 2 ? S.small : y > 59.2 + rough(s, 7, 0, 3) * 3 ? S.grey : S.ashlar)],
  middle: [MIDDLE, 0.55, 2.8, table([[0, 60.9], [6, 61.1], [10, 61.6], [13.9, 62.4]]), 0.4, (s, y) => (y > 60.2 ? S.dusk : y > 57 + rough(s, 7, 0, 3) * 2 ? S.grey : S.ashlar)],
  west: [WEST, 0.75, 1.1, table([[0, 61.9], [2.7, 61.9], [6.7, 62.1], [10.7, 61.1], [14.7, 61.1], [16.7, 62.5], [21.2, 62.8]]), 0.4, (s, y) => (y > 60.4 ? S.dusk : S.small)],
};
const free = (name) => (k) => {
  const [line, out, thick, high, rag, skinAt] = FREE[name], top = k.fine ? ragged(high, rag) : high, shift = name === 'west' ? 0.45 : 0, foot = (s) => { const [x, z] = line.at(s), [a, b] = line.side(s); return k.ground.at(x + a * 1.8, z + b * 1.8) - 0.8; };
  k.face(line, 0, line.len, foot, top, [out + shift, shift], skinAt, { bump: 0.07 }); k.face(line, 0, line.len, (s) => foot(s) + 0.5, top, [shift - thick, shift - thick], () => S.dusk, { way: -1 });
  k.crown(line, 0, line.len, (s) => [[shift, top(s), S.dusk], [shift - thick / 2, top(s) + (k.fine ? 0.1 + rough(s, 4, 0, 0.7) * 0.4 : 0), S.dusk], [shift - thick, top(s)]], 0.6);
  for (const [s, w] of [[0, -1], [line.len, 1]]) { const [nx, nz] = line.side(s), f = foot(s), t = top(s); k.panel(line, [[s, shift - thick, f], [s, out + shift, f], [s, shift, t], [s, shift - thick, t]], S.rubble, [-nz * w, 0, nx * w], [[0, f], [thick + out, f], [thick, t], [0, t]]); }
  if (name === 'west') { k.crown(line, 0, line.len, () => [[-0.6, 60.85, S.lawn], [-5, 60.85]]); for (let i = 0; i < 8 && k.fine; i++) k.bar(line.spot(i * 2.6, 0.98, 55.3 - i * 0.02), line.spot(i * 2.6 + 2.6, 0.98, 55.28 - i * 0.02), 0.025, S.cable, 4); }
};
const CORNERS = [[-40.4, -162.6], [-42.15, -164.65], [-36.4, -170.05], [-32.8, -167.3]];
function tower(k) {
  const tops = [table([[0, 64.6], [2.7, 65.1]]), table([[0, 65.5], [2.9, 65.5], [3, 64.7], [5.1, 64.6], [5.2, 65.4], [7.9, 65.4]]), table([[0, 65.3], [1.5, 65], [4.5, 64.3]])];
  tops.forEach((high, i) => {
    const line = new Line([CORNERS[i], CORNERS[i + 1]]), L = line.len, top = k.fine ? ragged(high, 0.22) : high, foot = (s) => { const [x, , z] = line.spot(s, 1.6, 0); return k.ground.at(x, z) - 0.8; };
    k.face(line, 0, L, foot, top, [0.12, 0], (s, y) => ((s < 0.55 || s > L - 0.55) && y < 63.5 ? S.ashlar : S.tower), { bump: 0.06, cuts: [0.55, L - 0.55] }); k.crown(line, 0, L, (s) => [[0, top(s), S.tower], [-0.6, top(s), S.tower], [-0.6, 63.2]], 0.5);
    if (i === 1) { k.hole(line, 3.3, 4.75, 58.9, 61.5, () => 0.06, 9, S.dark, S.dressed); k.hole(line, 3.05, 4.75, 53.4, 56.7, () => 0.1, 0, S.door, S.small); }
  });
}
/** Pieces of about 40 m, each with a light version for the distance: that one alone throws the shadows. */
const PARTS = [[free('west')], [free('middle'), tower, free('east')], [great(0, 31), cellar, spouts([GATE - 29, GATE - 17])], [great(31, 59.5), portal, spouts([47]), stub, fenceTown, doorway, steps], [prow], [flank(0, 14), garden], [flank(14, FL)], [great(59.5, 95)], [great(95, 138), plaque, spouts([100, 107, 113])]];
export function makeOldWalls(d, ground, blocks, terrain, materials) {
  const group = new THREE.Group(), letters = new Letters(64), sites = [], shades = []; group.name = 'walls';
  // The same again a little lower: large squares beside small ones leave hairline cracks
  const floor = gridMesh(d, ground, [d.h], () => 0, coverMaterial(terrain, d.kinds, d)), under = floor.clone(); under.position.y = -0.05; group.add(floor, under);
  for (const make of PARTS) {
    const [near, far] = [true, false].map((fine) => { const k = new Mason(fine); k.ground = ground; for (const m of make) m(k); const g = k.yard.build(materials, letters); g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } }); group.add(g); return g; });
    const box = new THREE.Box3().setFromObject(far), shadow = far.clone(); shadow.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; o.layers.mask = 1 << SHADOW; shades.push(o); } });   // src/engine/sight.js leaves alone what is not culled
    group.add(shadow); near.visible = false; sites.push({ near, far, box });
  }
  const wall = (line, s0, s1, o, top) => { const n = Math.max(1, Math.ceil((s1 - s0) / 5)); for (let i = 0; i < n; i++) { const [a, b] = [i, i + 1].map((j) => line.spot(s0 + (s1 - s0) * j / n, o, 0)); blocks.add([a[0], a[2]], [b[0], b[2]], top); } }, tie = (line, s, o0, o1, top) => { const [a, b] = [line.spot(s, o0, 0), line.spot(s, o1, 0)]; blocks.add([a[0], a[2]], [b[0], b[2]], top); };
  for (const [a, b] of [[0, PORTAL.a], [PORTAL.b, 138]]) wall(GREAT, a, b, 1.05, 72);
  for (const [a, b] of [[33.4, PORTAL.a], [PORTAL.b, 121]]) wall(GREAT, a, b, -5.2, 72);
  for (const s of [PORTAL.a, PORTAL.b]) tie(GREAT, s, 1.05, -5.2, 72);
  for (const name of ['east', 'middle', 'west']) wall(FREE[name][0], 0, FREE[name][0].len, 1, 62);
  for (let i = 0; i < 3; i++) blocks.add(CORNERS[i], CORNERS[i + 1], 64); tie(GREAT, 61, -4.8, -8.1, 67);
  blocks.add([50.4, -243.7], [40.9, -253.5], 66); wall(FLANK, 0, FL, 0.4, 66.5); blocks.add([42.7, -236.4], [50.6, -243.4], 60.4);
  const way = new Line([[61.2, -249.6], [54.4, -243.7]]); for (const o of [-1.5, 1.5]) wall(way, 0, way.len, o, 66); blocks.add([51.3, -245.6], [53.3, -244.4], 66); blocks.add([55.4, -243.2], [57.4, -242.1], 66);
  const shrubs = [[55.4, -232.6], [57, -234.2], [59, -236], [62.8, -238.9], [66.4, -242.8], [68.2, -244.8], [71.6, -248.2]].map(([x, z], i) => ['green', x, z, hash(i, 3) * 6, 0.8 + hash(i, 4) * 0.4, 0.9 + hash(i, 5) * 0.5]), plants = makePlants(shrubs, [], ground); group.add(plants);
  /** The full version within 45 m of a piece. */
  group.userData.update = (camera) => {
    for (const o of shades) { o.frustumCulled = true; o.layers.mask = 1 << SHADOW; } shades.length = 0; plants.userData.update(camera);
    for (const s of sites) { const near = s.box.distanceToPoint(camera.position) < (s.near.visible ? 50 : 45); s.near.visible = near; s.far.visible = !near; }
  };
  return group;
}
