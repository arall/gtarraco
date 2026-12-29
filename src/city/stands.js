import * as THREE from 'three';
import { paintSheets } from './sheets.js';

const TILE = 40;
const GREEN = [46, 60, 58], DARK = [36, 45, 44], ZINC = [108, 128, 124], ALU = [176, 175, 168], STEEL = [150, 154, 154], BOTTLE = [36, 88, 68], IRON = [38, 42, 42], SLATE = [112, 124, 136];
const POSTS = { red: [138, 52, 44], grey: [140, 142, 138], dark: [58, 62, 66] };

/** Faces of one stand in its own frame: x to the right of who looks at its front, z out of the front, y up. Coloured, or with a sheet on it. */
class Kit {
  constructor(sheets) { this.sheets = sheets; this.pos = []; this.nor = []; this.uv = []; this.col = []; this.walls = []; }

  /** Corners against the clock seen from outside, the first at the lower left. */
  quad(a, b, c, d, tint, [u0, v0, u1, v1] = this.sheets.at('white')) {
    const u = b.map((v, i) => v - a[i]), w = d.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1;
    if (!tint.lin) tint.lin = new THREE.Color().setRGB(...tint.map((v) => v / 255), THREE.SRGBColorSpace).toArray();
    for (const [p, s, t] of [[a, u0, v0], [b, u1, v0], [c, u1, v1], [a, u0, v0], [c, u1, v1], [d, u0, v1]]) { this.pos.push(...p); this.nor.push(...n.map((v) => v / l)); this.uv.push(s, t); this.col.push(...tint.lin); }
  }

  /** The upright rectangle from a to b (b > a) on the side s, n, w or e, at `z` (or x) and between two heights. */
  side(way, a, b, y0, y1, at, tint, spot) {
    const p = { s: (q, y) => [q, y, at], n: (q, y) => [-q, y, at], w: (q, y) => [at, y, q], e: (q, y) => [at, y, -q] }[way], [l, r] = way === 's' || way === 'w' ? [a, b] : [-b, -a];
    this.quad(p(l, y0), p(r, y0), p(r, y1), p(l, y1), tint, spot);
  }
  sheet(name, way, a, b, y0, y1, at, u0, u1) { this.side(way, a, b, y0, y1, at, WHITE, this.sheets.at(name, u0, u1)); }

  /** Four corners with the parts of a sheet that lie there, from -1 to 1 across it. */
  piece(corners, name, parts) {
    const [u0, v0, u1, v1] = this.sheets.at(name), from = this.uv.length;
    this.quad(...corners, WHITE);
    [0, 1, 2, 0, 2, 3].forEach((n, i) => { this.uv[from + i * 2] = u0 + (u1 - u0) * (parts[n][0] + 1) / 2; this.uv[from + i * 2 + 1] = v0 + (v1 - v0) * (parts[n][1] + 1) / 2; });
  }

  box(x0, x1, y0, y1, z0, z1, tint) {
    this.side('s', x0, x1, y0, y1, z1, tint); this.side('n', x0, x1, y0, y1, z0, tint); this.side('w', z0, z1, y0, y1, x0, tint); this.side('e', z0, z1, y0, y1, x1, tint);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], tint); this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], tint);
  }
  /** A round bar between two points. */
  bar(a, b, r, tint, n = 6) {
    const A = new THREE.Vector3(...a), way = new THREE.Vector3(...b).sub(A), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize());
    const ring = (y, i) => new THREE.Vector3(Math.sin(i / n * 2 * Math.PI) * r, y, Math.cos(i / n * 2 * Math.PI) * r).applyQuaternion(q).add(A).toArray(), l = way.length();
    for (let i = 0; i < n; i++) this.quad(ring(0, i), ring(0, i + 1), ring(l, i + 1), ring(l, i), tint);
  }
  /** What the rider runs into. */
  wall(x0, x1, z0, z1, top) { this.walls.push([[[x0, z0], [x1, z0], [x1, z1], [x0, z1]], top]); }
}
const WHITE = [255, 255, 255];

/** Newspaper kiosk "roslena". Measured in five panoramas (0.05 m); what lies in the shade of its open side is only suggested. */
function roslena(k) {
  const X = 2.105, Z = 2.225, TOP = 2.9;
  k.box(-X, X, -0.3, 0.16, -Z + 0.05, Z - 0.04, [92, 78, 66]);
  // the body, open to the walk between its two piers
  k.side('s', -X, X, 0.16, TOP, Z, GREEN); k.side('w', -Z, Z, 0.16, TOP, -X, GREEN); k.side('e', -Z, Z, 0.16, TOP, X, GREEN);
  k.side('n', -X, -1.95, 0.16, TOP, -Z, GREEN); k.side('n', 1.95, X, 0.16, TOP, -Z, GREEN); k.side('n', -1.95, 1.95, 2.5, TOP, -Z, GREEN);
  const BACK = -1.35;
  k.sheet('inside', 'n', -1.95, 1.95, 0.16, 2.5, BACK); k.side('e', -Z, BACK, 0.16, 2.5, -1.95, DARK); k.side('w', -Z, BACK, 0.16, 2.5, 1.95, DARK);
  k.quad([-1.95, 0.17, BACK], [1.95, 0.17, BACK], [1.95, 0.17, -Z], [-1.95, 0.17, -Z], [70, 62, 54]); k.quad([-1.95, 2.5, -Z], [1.95, 2.5, -Z], [1.95, 2.5, BACK], [-1.95, 2.5, BACK], DARK);
  k.box(-1.1, 1.2, 2.42, 2.46, -2.05, -2, [250, 250, 240]);
  // boards with the name
  for (const [way, at] of [['s', Z], ['w', -X], ['e', X], ['n', -Z]]) { const a = way === 's' || way === 'n' ? X : Z; k.sheet(way === 'w' ? 'fascia_w' : 'fascia_s', way, -a + 0.04, a - 0.04, 2.57, 2.88, at + (way === 's' || way === 'e' ? 0.03 : -0.03)); }
  // posters and the door
  [[-1.875, -1.325, 'ovo_green'], [-1.155, -0.575, 'ovo_orange'], [-0.385, 0.205, 'ovo_red'], [0.375, 1.015, 'ovo_violet']].forEach(([a, b, name]) => { frame(k, 's', a, b, 0.24, 2.46, Z, 0.07); k.sheet(name, 's', a, b, 0.24, 2.46, Z + 0.025); });
  k.sheet('door', 's', 1.1, X - 0.03, 0.17, 2.53, Z + 0.02); k.bar([1.2, 1.05, Z + 0.07], [1.2, 1.3, Z + 0.07], 0.012, STEEL);
  // the glazed cases with books
  [[-1.945, -1.115], [-0.995, -0.085], [0.135, 0.995], [1.175, 2.045]].forEach(([a, b], i) => { frame(k, 'w', a, b, 0.3, 2.46, -X, 0.075); k.sheet('cases', 'w', a, b, 0.3, 2.46, -X - 0.012, i / 4, (i + 1) / 4); });
  k.sheet('zk', 'e', -0.8, Z - 0.03, 0.17, 2.54, X + 0.012);
  // the locker, and the two leaves that stand open
  k.box(X, X + 0.49, 0.06, 2.08, -2.095, -0.805, DARK); k.sheet('locker', 'e', -2.095, -0.805, 0.06, 2.08, X + 0.5); k.sheet('locker_side', 's', X, X + 0.49, 0.06, 2.08, -0.79);
  for (const [a, b, out] of [[-2.925, -2.145, 'w'], [2.24, 3.03, 'e']]) {
    k.box(a, b, 0.17, 2.52, -3.5, -2.42, DARK); k.box(a + 0.1, b - 0.1, -0.1, 0.17, -3.4, -2.5, DARK);
    k.sheet('leaf', 's', a + 0.09, b - 0.09, 0.3, 2.42, -2.41); k.sheet('leaf', 'n', a + 0.09, b - 0.09, 0.3, 2.42, -3.51); k.sheet('ovo_green', out, -3.28, -2.64, 0.27, 2.44, out === 'w' ? a - 0.01 : b + 0.01);
    k.wall(a, b, -3.5, -2.42, 2.5);
  }
  // counter with its papers, and the turning rack
  k.box(-0.6, 0.72, 0.05, 0.86, -2.5, -1.75, [203, 194, 164]); k.sheet('counter', 'n', -0.6, 0.72, 0.05, 0.86, -2.51);
  k.quad([0.72, 0.87, -2.52], [-0.6, 0.87, -2.52], [-0.6, 1.4, -1.85], [0.72, 1.4, -1.85], WHITE, k.sheets.at('papers'));
  k.box(-1.6, -1, 0.3, 1.95, -3.2, -2.85, [120, 124, 122]); for (const [way, a, b, at] of [['n', -1.62, -0.98, -3.22], ['s', -1.62, -0.98, -2.83], ['w', -3.22, -2.83, -1.63], ['e', -3.22, -2.83, -0.97]]) k.sheet('rack', way, a, b, 0.32, 1.97, at); k.box(-1.5, -1.1, 0.04, 0.1, -3.2, -2.85, IRON);
  // the roof: zinc on four slopes, its ridge across the street
  const E = [-2.4, 2.45, -2.62, 2.5], [x0, x1, z0, z1] = E, y0 = 3.12, y1 = 3.2, rx = -0.15, ra = -0.85, rb = 1.05, h = 3.92, W = 0.02;
  k.quad([x0, y1, z1], [x1, y1, z1], [rx, h, rb], [rx, h, rb], ZINC); k.quad([x1, y1, z0], [x0, y1, z0], [rx, h, ra], [rx, h, ra], ZINC);
  k.quad([x1, y1, z1], [x1, y1, z0], [rx, h, ra], [rx, h, rb], ZINC); k.quad([x0, y1, z0], [x0, y1, z1], [rx, h, rb], [rx, h, ra], ZINC);
  for (const [a, b] of [[[x0, z0], [rx, ra]], [[x1, z0], [rx, ra]], [[x0, z1], [rx, rb]], [[x1, z1], [rx, rb]], [[rx, ra], [rx, rb]]]) k.bar([a[0], a[0] === rx ? h : y1, a[1]], [b[0], h, b[1]], W, [112, 130, 126], 4);
  for (const f of [0.25, 0.5, 0.75]) { const z = z0 + (z1 - z0) * f, q = Math.min(1, (z - z0) / (ra - z0), (z1 - z) / (z1 - rb)); for (const x of [x0, x1]) k.bar([x, y1, z], [x + (rx - x) * q, y1 + (h - y1) * q, z], 0.014, [118, 136, 132], 4); }
  k.side('s', x0, x1, y0, y1 + 0.01, z1, DARK); k.side('n', x0, x1, y0, y1 + 0.01, z0, DARK); k.side('w', z0, z1, y0, y1 + 0.01, x0, DARK); k.side('e', z0, z1, y0, y1 + 0.01, x1, DARK);
  k.quad([x0, y0, z1], [-X, TOP, Z], [X, TOP, Z], [x1, y0, z1], DARK); k.quad([x1, y0, z0], [X, TOP, -Z], [-X, TOP, -Z], [x0, y0, z0], DARK); k.quad([x0, y0, z0], [-X, TOP, -Z], [-X, TOP, Z], [x0, y0, z1], DARK); k.quad([x1, y0, z1], [X, TOP, Z], [X, TOP, -Z], [x1, y0, z0], DARK);
  // the flap over the walk
  const [a, b, ya, yb, za, zb] = [-3.35, 3.1, 3.13, 2.84, -2.55, -3.42], CLOTH = [126, 144, 152];
  k.quad([b, yb, zb], [a, yb, zb], [a, ya, za], [b, ya, za], CLOTH); k.quad([a, yb - 0.02, zb], [b, yb - 0.02, zb], [b, ya - 0.02, za], [a, ya - 0.02, za], [196, 200, 198]); k.side('n', a, b, yb - 0.07, yb, zb, IRON);
  for (let i = 0; i <= 6; i++) { const x = a + (b - a) * i / 6; k.bar([x, yb + 0.01, zb], [x, ya + 0.01, za], 0.018, IRON, 4); }
  // cooler and mast
  k.box(1.7, 2.3, 3.3, 3.93, 0.1, 0.8, [168, 170, 166]); k.box(1.72, 2.28, 3.4, 3.86, 0.8, 0.81, [70, 74, 74]); k.bar([2.5, 2.4, 2.06], [2.5, 5.8, 2.06], 0.045, IRON); k.box(2.1, 2.5, 3.02, 3.09, 2.03, 2.09, IRON);
  k.wall(-X, X, -Z, Z, 3); k.wall(X, X + 0.5, -2.1, -0.8, 2); k.wall(-1.62, 0.72, -3.2, -Z, 1.4);
}

/** A frame round a sheet, standing a little out of the wall. */
function frame(k, way, a, b, y0, y1, at, w) {
  const o = way === 's' || way === 'e' ? 0.045 : -0.045, p = (x0, x1, h0, h1) => (way === 's' || way === 'n' ? k.box(x0, x1, h0, h1, Math.min(at, at + o), Math.max(at, at + o), DARK) : k.box(Math.min(at, at + o), Math.max(at, at + o), h0, h1, x0, x1, DARK));
  p(a - w, a, y0 - w, y1 + w); p(b, b + w, y0 - w, y1 + w); p(a, b, y0 - w, y0); p(a, b, y1, y1 + w);
}

/** "Flores Carrió": seven panes on an arc, a flat front to the walk, a round roof on posts. */
function flowers(k) {
  const R = 2.08, C = 0.1, F = 0.68, p = [-84, -60, -36, -12, 12, 36, 60, 84].map((d) => [R * Math.sin(d * Math.PI / 180), C - R * Math.cos(d * Math.PI / 180)]);
  const pane = ([ax, az], [bx, bz], y0, y1, out, tint, spot) => { const l = Math.hypot(bx - ax, bz - az), nx = (bz - az) / l * out, nz = -(bx - ax) / l * out; k.quad([bx + nx, y0, bz + nz], [ax + nx, y0, az + nz], [ax + nx, y1, az + nz], [bx + nx, y1, bz + nz], tint, spot); };
  const all = [[-2.05, F], ...p, [2.05, F]];
  for (let i = 0; i + 1 < all.length; i++) {
    const [a, b] = [all[i], all[i + 1]], end = i === 0 || i === all.length - 2;
    pane(a, b, -0.3, 0.17, 0.03, [196, 190, 176]); pane(a, b, 0.17, 2.44, 0, ALU);
    const m = (f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], [c, d] = [m(0.09), m(0.91)];
    if (end) { pane(c, d, 0.24, 0.8, 0.012, WHITE, k.sheets.at('service')); pane(c, d, 0.86, 2.2, 0.012, WHITE, k.sheets.at('rose')); continue; }
    pane(c, d, 0.2, 0.74, 0.012, [136, 140, 144]); pane(c, d, 0.87, 2.16, 0.012, WHITE, k.sheets.at(i === 3 || i === 4 ? 'plants_b' : 'plants_a')); pane(c, d, 2.22, 2.36, 0.012, [88, 92, 90]);
    for (const q of [a, b]) k.box(q[0] - 0.035, q[0] + 0.035, 0.17, 2.44, q[1] - 0.035, q[1] + 0.035, ALU);
  }
  k.side('s', -2.05, 2.05, -0.3, 2.44, F, ALU); k.sheet('bouquets', 's', -1.98, 1.98, 0.66, 2, F + 0.012); k.box(-2.1, 2.1, 2.02, 2.45, F, F + 0.09, [160, 158, 150]); k.sheet('florist', 's', -2.09, 2.09, 2.03, 2.44, F + 0.1);
  for (const [a, b] of [[-0.96, -0.04], [0.06, 0.94]]) k.sheet('buckets', 's', a, b, 0.17, 0.6, F + 0.014);
  k.quad([-2.05, 2.44, F], [2.05, 2.44, F], [p[5][0], 2.44, p[5][1]], [p[2][0], 2.44, p[2][1]], ALU); k.quad([-2.05, 2.44, F], [p[2][0], 2.44, p[2][1]], [p[1][0], 2.44, p[1][1]], [p[0][0], 2.44, p[0][1]], ALU);
  k.quad([2.05, 2.44, F], [p[7][0], 2.44, p[7][1]], [p[6][0], 2.44, p[6][1]], [p[5][0], 2.44, p[5][1]], ALU); k.quad([p[2][0], 2.44, p[2][1]], [p[5][0], 2.44, p[5][1]], [p[4][0], 2.44, p[4][1]], [p[3][0], 2.44, p[3][1]], ALU);
  // the roof, twelve-sided, its underside falling to the middle
  const n = 12, rim = (i, r) => [r * Math.sin((i + 0.5) / n * 2 * Math.PI), r * Math.cos((i + 0.5) / n * 2 * Math.PI)], U = [150, 150, 148];
  for (let i = 0; i < n; i++) {
    const [a, b] = [rim(i, 2.88), rim(i + 1, 2.88)];
    k.quad([a[0], 3.1, a[1]], [b[0], 3.1, b[1]], [b[0], 3.21, b[1]], [a[0], 3.21, a[1]], [188, 180, 166]);
    k.quad([a[0], 3.21, a[1]], [b[0], 3.21, b[1]], [0, 3.16, 0], [0, 3.16, 0], [150, 146, 136]); k.quad([b[0], 3.1, b[1]], [a[0], 3.1, a[1]], [0, 2.95, 0], [0, 2.95, 0], U);
    k.bar([a[0], 3.08, a[1]], [0, 2.92, 0], 0.03, [168, 166, 160], 4);
    const q = rim(i, 1.72); if (q[1] < F) k.bar([q[0], 2.44, q[1]], [q[0], 3.04, q[1]], 0.04, [150, 146, 136], 6);
  }
  k.bar([0, 2.44, 0], [0, 4.25, 0], 0.07, STEEL, 8); for (let i = 0; i < 6; i++) { const q = rim(i * 2, 2.1); k.bar([0, 4.05, 0], [q[0], 3.21, q[1]], 0.012, STEEL, 3); }
  k.box(-1.15, -0.35, 2.45, 3, -1.05, -0.72, [196, 194, 184]); k.box(-1.1, -0.65, 2.52, 2.94, -1.06, -1.05, [70, 72, 72]);
  k.wall(-2.05, 2.05, -1, F, 2.4); k.wall(-1.25, 1.25, -1.95, -1, 2.4);
}

/** The green kiosk by the end of the walk, shut and painted over. Its west and north sides and the front are seen, the east one is guessed. */
function green(k, s = 'bubbles', n = 'dena', w = 'silver', e = 'tags', plain = 0) {
  const X = 1.475, Z = 1.4, HOOD = [[0.42, 2.33], [0.44, 2.6], [0.36, 2.86], [0.2, 3.05], [0, 3.14]];
  k.box(-X, X, -0.3, 0.14, -Z, Z, [168, 156, 140]); k.box(-X, X, 0.14, 2.4, -Z, Z, BOTTLE);
  k.sheet(s, 's', -X + 0.11, X - 0.11, 0.15, 2.28, Z + 0.012); k.sheet(n, 'n', -X + 0.11, X - 0.11, 0.15, 2.28, -Z - 0.012); k.sheet(w, 'w', -Z + 0.11, Z - 0.11, 0.15, 2.28, -X - 0.012); k.sheet(e, 'e', -Z + 0.11, Z - 0.11, 0.15, 2.28, X + 0.012);
  const tone = [70, 94, 80], hood = (L, D, at) => {
    for (let i = 0; i + 1 < HOOD.length; i++) { const [o0, y0] = HOOD[i], [o1, y1] = HOOD[i + 1]; k.quad(at(-L, y0, D + o0), at(L, y0, D + o0), at(L, y1, D + o1), at(-L, y1, D + o1), i < 1 ? [58, 88, 72] : tone); for (const s of [-1, 1]) { const q = [at(s * L, y0, D), at(s * L, y0, D + o0), at(s * L, y1, D + o1), at(s * L, y1, D)]; k.quad(...(s > 0 ? [q[1], q[0], q[3], q[2]] : q), BOTTLE); } }
    k.quad(at(-L, 2.33, D), at(L, 2.33, D), at(L, 2.33, D + 0.42), at(-L, 2.33, D + 0.42), DARK);
  };
  hood(X, Z, (x, y, o) => [x, y, o]); hood(X, Z, (x, y, o) => [-x, y, -o]); hood(Z, X, (x, y, o) => [-o, y, x]); hood(Z, X, (x, y, o) => [o, y, -x]);
  k.side('s', -X, X, 2.4, 3.14, Z, BOTTLE); k.side('n', -X, X, 2.4, 3.14, -Z, BOTTLE); k.side('w', -Z, Z, 2.4, 3.14, -X, BOTTLE); k.side('e', -Z, Z, 2.4, 3.14, X, BOTTLE);
  const c = 0.5, y = 3.62, q = [[-X, Z], [X, Z], [X, -Z], [-X, -Z]];
  q.forEach(([x, z], i) => { const [a, b] = q[(i + 1) % 4]; k.quad([x, 3.14, z], [a, 3.14, b], [Math.sign(a) * c, y, Math.sign(b) * c], [Math.sign(x) * c, y, Math.sign(z) * c], tone); });
  k.quad([-c, y, c], [c, y, c], [c, y, -c], [-c, y, -c], tone);
  if (plain) { k.wall(-X, X, -Z, Z, 3); return; }
  k.box(-c, c, y - 0.1, 4.2, -c, c, BOTTLE); k.box(-c + 0.1, c - 0.1, 4.2, 4.32, -c + 0.06, c - 0.06, BOTTLE);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2) { const a = -0.2 + i * 0.08, h = 3.85 + j * 0.065; k.side('s', a, a + 0.08, h, h + 0.065, c + 0.005, DARK); k.side('n', a, a + 0.08, h, h + 0.065, -c - 0.005, DARK); k.side('w', a, a + 0.08, h, h + 0.065, -c - 0.005, DARK); }
  // the cloth half drawn in on its west side
  k.quad([-X - 0.5, 2.1, -1.25], [-X - 0.5, 2.1, 1.25], [-X - 0.02, 2.3, 1.25], [-X - 0.02, 2.3, -1.25], [122, 112, 104]); k.side('w', -1.25, 1.25, 1.95, 2.1, -X - 0.5, [122, 112, 104]); k.quad([-X - 0.5, 2.09, 1.25], [-X - 0.5, 2.09, -1.25], [-X - 0.02, 2.29, -1.25], [-X - 0.02, 2.29, 1.25], [100, 92, 86]);
  k.wall(-X, X, -Z, Z, 3);
}

/** A cabin under a wide flat roof: half its width and depth, height of wall and eave board, how far the roof stands out, and the sheets of its sides. */
function cabin(k, X, Z, wall, board, out, { s, n, e, w }, body, roof, band) {
  k.box(-X - 0.06, X + 0.06, -0.4, 0.08, -Z - 0.06, Z + 0.06, [150, 138, 120]); k.box(-X, X, 0.08, wall, -Z, Z, body);
  for (const [way, name, a, at] of [['s', s, X, Z], ['n', n, X, -Z], ['e', e, Z, X], ['w', w, Z, -X]]) k.sheet(name, way, -a + 0.05, a - 0.05, 0.1, wall - 0.02, at + Math.sign(at) * 0.012);
  const U = X + out, V = Z + out, top = wall + board, rise = band ? 0.16 : 0.42, m = band ? 0.62 : 0.86;
  k.box(-U, U, wall, top, -V, V, roof);
  if (band) for (const [way, a, at] of [['s', U, V], ['n', U, -V], ['e', V, U], ['w', V, -U]]) k.sheet(band, way, -a, a, wall, top, at + Math.sign(at) * 0.012);
  const q = [[-1, 1], [1, 1], [1, -1], [-1, -1]], [x, z] = band ? [U, V] : [X + 0.12, Z + 0.12];
  q.forEach(([a, b], i) => { const [c, d] = q[(i + 1) % 4]; k.quad([a * x, top, b * z], [c * x, top, d * z], [c * x * m, top + rise, d * z * m], [a * x * m, top + rise, b * z * m], roof); });
  k.quad(...q.map(([a, b]) => [a * x * m, top + rise, b * z * m]), roof); k.box(-0.42, 0.42, top + rise - 0.02, top + rise + 0.09, -0.42, 0.42, band ? [128, 126, 122] : roof);
  k.wall(-X, X, -Z, Z, 3);
}

/** The tourist office: a grey case covered with great pictures. Its east side is not seen well: plain. */
function tourism(k) {
  const X = 2.7, Z = 2.03, T = 2.64;
  k.box(-X, X, -0.3, T, -Z, Z, SLATE); k.box(-X + 0.05, X - 0.05, T, T + 0.02, -Z + 0.05, Z - 0.05, [120, 122, 122]);
  k.sheet('legion', 's', -2.52, 1.18, 0.24, T - 0.06, Z + 0.012); k.sheet('blue', 's', 1.98, 2.64, 0.12, T - 0.04, Z + 0.012); k.box(1.24, 1.92, 1.95, T - 0.02, Z, Z + 0.06, [92, 98, 104]);
  for (let i = 0; i < 9; i++) k.side('s', 1.29, 1.87, 2 + i * 0.064, 2.03 + i * 0.064, Z + 0.064, [48, 52, 56]);
  k.sheet('town', 'n', -2.64, 0.84, 0.14, T - 0.04, -Z - 0.012); k.sheet('castle', 'n', 1.2, 2.32, 0.18, 2.34, -Z - 0.012); k.side('n', 1.18, 2.4, 2.38, T - 0.05, -Z - 0.012, [226, 228, 224]);
  k.sheet('shore', 'w', -Z + 0.1, Z - 0.1, 0.2, T - 0.05, -X - 0.012); k.side('e', -Z + 0.1, Z - 0.1, 0.2, T - 0.05, X + 0.012, [70, 84, 98]);
  k.box(0.88, 1.14, 0, 3.65, -Z - 0.14, -1.1, [52, 104, 152]); k.sheet('mast', 'n', 0.88, 1.14, 0.1, 3.63, -Z - 0.15); k.bar([-2.55, T, 0.4], [-2.55, 4.6, 0.4], 0.03, STEEL); k.wall(-X, X, -Z, Z, 3);
}

const cabinet = (w, h, d, tint, sides, lid) => (k) => { k.box(-w / 2, w / 2, -0.3, h, -d / 2, d / 2, tint); for (const [way, name] of Object.entries(sides)) { const a = 'sn'.includes(way) ? w / 2 : d / 2, at = ('sn'.includes(way) ? d / 2 : w / 2) + 0.012; k.sheet(name, way, -a, a, 0.04, h - 0.02, 'nw'.includes(way) ? -at : at); } k.box(-w / 2 - 0.03, w / 2 + 0.03, h, h + 0.06, -d / 2 - 0.03, d / 2 + 0.03, lid || tint); k.wall(-w / 2, w / 2, -d / 2, d / 2, h); };

function panel(k, face, back, posts, big) {
  const y0 = big ? 0.92 : 0.82, y1 = big ? 3.8 : 3.42, tint = POSTS[posts];
  for (const x of [-0.67, 0.67]) k.box(x - 0.035, x + 0.035, -0.2, y1 + (posts === 'dark' ? 0.02 : 0.45), -0.09, -0.02, tint);
  k.box(-0.88, 0.88, y0 - 0.03, y1 + 0.03, -0.02, 0.05, [206, 200, 186]); k.sheet(face, 's', -0.85, 0.85, y0, y1, 0.056); k.sheet(`back_${back}`, 'n', -0.78, 0.78, y0 + 0.08, y1 - 0.08, -0.026);
  k.wall(-0.72, 0.72, -0.08, 0.02, 2);
}
function lit(k, ahead, behind) {
  const F = [44, 48, 50];
  k.box(-0.33, 0.33, -0.2, 0.36, -0.13, 0.13, [128, 126, 118]); k.box(-0.66, 0.66, 0.36, 2.78, -0.1, 0.1, [122, 116, 108]);
  for (const [way, at, name] of [['s', 0.105, ahead], ['n', -0.105, behind]]) { k.side(way, -0.63, 0.63, 0.4, 2.75, at, F); k.sheet(name, way, -0.55, 0.55, 0.52, 2.5, at * 1.05); }
  k.wall(-0.66, 0.66, -0.1, 0.1, 2.5);
}
function totem(k) { k.box(-0.38, 0.38, -0.2, 2.76, -0.1, 0.1, STEEL); k.sheet('totem', 's', -0.36, 0.36, 0.03, 2.74, 0.106); k.sheet('totem', 'n', -0.36, 0.36, 0.03, 2.74, -0.106); k.wall(-0.38, 0.38, -0.1, 0.1, 2.5); }
function pole(k) { k.box(-0.035, 0.035, -0.2, 4.3, -0.035, 0.035, POSTS.red); k.wall(-0.05, 0.05, -0.05, 0.05, 2); }
/** Six boards on one post, for who comes down the north road; their backs are bare. */
function ways(k) {
  const TAN = [196, 172, 128];
  k.bar([0, 0, 0], [0, 4.75, 0], 0.05, TAN, 10);
  ['renfe', 'forum', 'andreas', 'lauria', 'balco', 'express'].forEach((name, i) => { const y = 4.375 - i * 0.355; k.box(-0.36, 1.38, y, y + 0.3, 0.05, 0.11, TAN); k.sheet(`way_${name}`, 's', -0.35, 1.37, y + 0.01, y + 0.29, 0.114); for (const q of [0.05, 0.25]) k.box(-0.36, 1.38, y + q, y + q + 0.02, 0.035, 0.05, [172, 150, 110]); });
  k.wall(-0.05, 0.05, -0.05, 0.05, 2);
}

/** The lottery kiosk by Carrer Sant Agusti: blue frame, murals on its shutters, a white board all round. */
function lottery(k) {
  const X = 1.3, Z = 1.27, BLUE = [44, 74, 164], T = 2.62;
  k.box(-X, X, -0.3, 0.16, -Z, Z, [176, 172, 160]); k.box(-X, X, 0.16, T, -Z, Z, BLUE);
  for (const [way, at, name] of [['s', Z, 'lot_shut'], ['n', -Z, 'lot_man'], ['e', X, 'lot_tower'], ['w', -X, 'lot_bird']]) k.sheet(name, way, -1.13, 1.13, 0.2, 2.34, at + (way === 's' || way === 'e' ? 0.012 : -0.012));
  const O = 1.62, y0 = 2.6, y1 = 3.0;
  k.box(-O, O, y0, y1, -O, O, [226, 226, 222]); k.box(-O - 0.02, O + 0.02, y1, y1 + 0.07, -O - 0.02, O + 0.02, BLUE); k.box(-O - 0.01, O + 0.01, y0 - 0.02, y0 + 0.04, -O - 0.01, O + 0.01, BLUE);
  for (const [way, at] of [['s', O], ['n', -O], ['e', O], ['w', -O]]) k.sheet('lot_board', way, -O + 0.03, O - 0.03, y0 + 0.05, y1 - 0.02, at + (at > 0 ? 0.012 : -0.012));
  k.box(-0.9, 0.9, 2.2, 2.42, Z, Z + 0.26, [66, 150, 200]); k.box(0.5, 1.1, y1, y1 + 0.45, -0.9, -0.3, [150, 152, 150]);
  k.wall(-X, X, -Z, Z, 3);
}

/** Lift down to the car park: frosted glass below, posters above. */
function lift(k) {
  const X = 1.22, H = 3.96;
  k.box(-X, X, -0.3, 0.06, -X, X, [128, 130, 128]); k.box(-X, X, 0.06, H, -X, X, [150, 172, 168]); k.box(-X - 0.1, X + 0.1, H, H + 0.14, -X - 0.1, X + 0.1, [150, 142, 130]);
  for (const [way, at] of [['s', X], ['n', -X], ['e', X], ['w', -X]]) { const o = at + (at > 0 ? 0.012 : -0.012); k.sheet('lift_glass', way, -X + 0.04, X - 0.04, 0.1, 1.98, o); k.sheet(way === 'n' || way === 's' ? 'lift_park' : 'lift_central', way, -X + 0.02, X - 0.02, 2.02, H - 0.04, o); }
  k.wall(-X, X, -X, X, 3);
}

const RUST = [156, 118, 84], CLEAR = [150, 176, 172];
/** Walls of a hole in the ground, a rail of glass over them. The ground is not cut: a picture of the way down lies on it. */
function parapet(k, X, Z, h, thick, posts) {
  k.box(-X, X, -1.1, h, -Z, -Z + thick, RUST); k.box(-X, X, -1.1, h, Z - thick, Z, RUST); k.box(-X, -X + thick, -1.1, h, -Z + thick, Z - thick, RUST);
  for (const z of [-Z + thick / 2, Z - thick / 2]) { for (let i = 0; i <= posts; i++) { const x = -X + 0.15 + (2 * X - 0.3) * i / posts; k.box(x - 0.025, x + 0.025, h, h + 0.3, z - 0.02, z + 0.02, [70, 72, 72]); } k.box(-X + 0.1, X - 0.1, h + 0.24, h + 0.27, z - 0.012, z + 0.012, CLEAR); }
  k.wall(-X, X, -Z, -Z + thick, h + 0.3); k.wall(-X, X, Z - thick, Z, h + 0.3); k.wall(-X, -X + thick, -Z, Z, h + 0.3);
}
/** Stairs down to the car park, open towards +x. */
function stair(k) { parapet(k, 2.65, 0.73, 0.82, 0.13, 3); k.quad([-2.5, 0.05, 0.6], [2.6, 0.05, 0.6], [2.6, 0.05, -0.6], [-2.5, 0.05, -0.6], WHITE, k.sheets.at('steps')); k.wall(2.4, 2.5, -0.6, 0.6, 1); }
/** The way down for cars, open towards -x. */
function ramp(k) {
  const X = 9.75, Z = 2.2, q = new Kit(k.sheets); parapet(q, X, Z, 0.92, 0.28, 9);
  // turned about: the shared walls are open at the other end
  for (let i = 0; i < q.pos.length; i += 3) { k.pos.push(-q.pos[i], q.pos[i + 1], -q.pos[i + 2]); k.nor.push(-q.nor[i], q.nor[i + 1], -q.nor[i + 2]); }
  k.uv.push(...q.uv); k.col.push(...q.col); for (const [ring, top] of q.walls) k.walls.push([ring.map(([x, z]) => [-x, -z]), top]);
  k.quad([-X, 0.05, Z - 0.28], [X - 0.28, 0.05, Z - 0.28], [X - 0.28, 0.05, -Z + 0.28], [-X, 0.05, -Z + 0.28], WHITE, k.sheets.at('rampway'));
  for (const z of [-Z + 0.14, Z - 0.14]) k.box(-X, X, 0.92, 0.95, z - 0.15, z + 0.15, [170, 144, 112]);
  k.wall(-X + 0.6, -X + 0.7, -Z, Z, 1);
}

/** Carved block with dancers on a stepped foot. */
function drum(k) {
  const S = [198, 188, 166];
  k.box(-0.78, 0.78, -0.3, 0.42, -0.7, 0.7, [150, 122, 92]); k.box(-0.5, 0.5, 0.42, 0.86, -0.5, 0.5, S);
  const n = 16, R = 0.52, p = (i) => [R * Math.sin(i / n * 2 * Math.PI), R * Math.cos(i / n * 2 * Math.PI)];
  for (let i = 0; i < n; i++) { const [a, b] = [p(i), p(i + 1)]; k.quad([a[0], 0.86, a[1]], [b[0], 0.86, b[1]], [b[0], 1.95, b[1]], [a[0], 1.95, a[1]], WHITE, k.sheets.at('dancers', (i % 8) / 8, (i % 8 + 1) / 8)); k.quad([a[0], 1.95, a[1]], [b[0], 1.95, b[1]], [0, 1.95, 0], [0, 1.95, 0], S); }
  k.wall(-0.78, 0.78, -0.7, 0.7, 1.9);
}
/** A pillar with sloping sides. */
function taper(k, w0, w1, y0, y1, c) { const a = (y, w) => [[-w, y, w], [w, y, w], [w, y, -w], [-w, y, -w]], p = a(y0, w0), q = a(y1, w1); for (let i = 0; i < 4; i++) k.quad(p[i], p[(i + 1) % 4], q[(i + 1) % 4], q[i], c); k.quad(...q, c); }
function stele(k) { const S = [196, 190, 174]; k.box(-0.32, 0.32, -0.3, 0.16, -0.32, 0.32, S); taper(k, 0.25, 0.19, 0.16, 1.75, S); k.wall(-0.3, 0.3, -0.3, 0.3, 1.4); }
/** Man in a long coat, bronze, his hat in his hand, on a low plinth. */
function statue(kit) {
  const T = 1.19, k = new Kit(kit.sheets);
  const B = [62, 62, 56];
  k.box(-0.5, 0.5, -0.3, 0.12, -0.5, 0.5, [186, 178, 160]); k.box(-0.36, 0.36, 0.12, 0.3, -0.36, 0.36, [74, 72, 66]);
  for (const s of [-1, 1]) { k.bar([s * 0.11, 0.3, 0], [s * 0.1, 1.1, 0], 0.085, B, 8); k.box(s * 0.11 - 0.06, s * 0.11 + 0.06, 0.3, 0.38, -0.08, 0.18, B); k.bar([s * 0.24, 1.72, 0], [s * 0.3, 1.32, 0.04], 0.07, B, 8); k.bar([s * 0.3, 1.32, 0.04], [s * 0.27, 1.02, 0.12], 0.055, B, 8); }
  taper(k, 0.24, 0.17, 0.72, 1.3, B); k.bar([0, 1.25, 0], [0, 1.78, 0], 0.2, B, 10); k.bar([-0.2, 1.76, 0], [0.2, 1.76, 0], 0.09, B, 8); k.bar([0, 1.78, 0], [0, 1.9, 0], 0.06, B, 8);
  k.bar([0, 1.88, 0.01], [0, 2.12, 0.01], 0.1, B, 10); k.bar([0, 2.1, 0.01], [0, 2.15, 0.01], 0.07, B, 10); k.bar([0.27, 0.95, 0.05], [0.27, 0.95, 0.2], 0.13, B, 10);
  k.wall(-0.45, 0.45, -0.45, 0.45, 2);
  // drawn 1.85 m tall, it stands larger than life
  for (let i = 1; i < k.pos.length; i += 3) if (k.pos[i] > 0.3) k.pos[i] = 0.3 + (k.pos[i] - 0.3) * T;
  for (const n of ['pos', 'nor', 'uv', 'col']) kit[n].push(...k[n]);
  kit.walls.push(...k.walls);
}
/** White stone cross on a stepped foot; what is carved on it is left out. */
function cross(k) {
  const S = [214, 206, 188];
  k.box(-1.1, 1.1, -0.3, 0.35, -1.1, 1.1, S); k.box(-0.75, 0.75, 0.35, 1.2, -0.75, 0.75, S); taper(k, 0.62, 0.42, 1.2, 1.7, S); taper(k, 0.4, 0.27, 1.7, 5.6, S); k.box(-0.8, 0.8, 4.35, 4.85, -0.25, 0.25, S);
  k.wall(-1.1, 1.1, -1.1, 1.1, 2);
}
/** Signs that are not square, by slices from left to right: [x, foot, top], all from -1 to 1. */
const ROUND = Array.from({ length: 21 }, (_, i) => { const a = i / 20 * Math.PI; return [-Math.cos(a), -Math.sin(a), Math.sin(a)]; }), EIGHT = [[-1, -0.414, 0.414], [-0.414, -1, 1], [0.414, -1, 1], [1, -0.414, 0.414]], DOWN = [[-1, 0.94, 1], [0, -1, 1], [1, 0.94, 1]], UP = [[-1, -1, -0.94], [0, -1, 1], [1, -1, -0.94]];
const cutOf = (name) => (name === 'sign_stop' ? EIGHT : name === 'sign_give' ? DOWN : /_(twoway|warnwalk|warnhump)$/.test(name) ? UP : /_(closed|noright|noleft|nopark|nopark_load|nopark_wheel|nostop|ahead|oncoming|novehicles|novehicles_motos|notrucks|left|right|leftturn|rightturn|leftright|keepright|round)$/.test(name) ? ROUND : null);
/** A sign on a lamp post, or on a post of its own. */
function hung(k, name, y, w, h) {
  k.box(-0.09, 0.09, y - 0.03, y + 0.03, 0, 0.11, IRON);
  const cut = cutOf(name);
  if (!cut) { k.box(-w / 2, w / 2, y - h / 2, y + h / 2, 0.11, 0.13, [150, 152, 152]); k.sheet(name, 's', -w / 2, w / 2, y - h / 2, y + h / 2, 0.137); return; }
  const at = ([x, v], z) => [x * w / 2, y + v * h / 2, z];
  for (let i = 1; i < cut.length; i++) {
    const [a, b] = [cut[i - 1], cut[i]], ring = [[a[0], a[1]], [b[0], b[1]], [b[0], b[2]], [a[0], a[2]]];
    k.piece(ring.map((p) => at(p, 0.13)), name, ring); k.quad(...[1, 0, 3, 2].map((n) => at(ring[n], 0.12)), [150, 152, 152]);
  }
}
function post(k, name, y, w, h) { k.bar([0, 0, 0], [0, y + h / 2, 0], 0.035, [146, 146, 140], 8); hung(k, name, y, w, h); k.wall(-0.05, 0.05, -0.05, 0.05, 2); }

// Those that stand in a bed are as high as its soil, the others as the walk.
const bons = (k) => cabin(k, 1.1, 1.07, 2.22, 0.3, 0.52, { s: 'bons_red', n: 'bons_red', e: 'bons_gold', w: 'bons_gold' }, [150, 48, 66], [146, 44, 62]);
const telpark = (k) => cabin(k, 1.12, 1.02, 3.22, 0.2, 0.5, { s: 'tel_canalla', n: 'tel_canalla', e: 'tel_pillar', w: 'tel_seu' }, [206, 200, 178], [214, 212, 206], 'tel_band');
const STANDS = { bons, telpark, lottery, lift, stair, ramp, drum, stele, statue, cross, hung, post, roslena, flowers, green, tourism, panel, case: lit, totem, pole, ways, jungle: cabinet(2.3, 1.35, 0.7, [36, 46, 42], { n: 'jungle', s: 'jungle', e: 'jungle', w: 'jungle' }, [70, 76, 72]), vent: cabinet(1.05, 0.98, 1.4, [70, 150, 182], { s: 'louvre', w: 'arches', e: 'arches' }), painted: cabinet(0.62, 1.9, 1.6, [226, 220, 206], { w: 'painted', e: 'painted' }, [70, 150, 182]), cabinet: cabinet(0.8, 1.35, 0.45, [146, 148, 144], {}, [168, 168, 162]) };
const IN_BED = new Set(['bons', 'telpark', 'hung', 'post', 'jungle', 'vent', 'painted']);

// Long ones lie on the slope of the street between their ends, whatever dip the terrain has there: half their length
const LYING = { ramp: 9.7, stair: 2.6 };

/** A sign on its post, for a car that knocks against it: kg, m/s of the knock that fells it, m/s that it costs the car. Guessed. */
const SIGN = [18, 3.5, 0.4];

/**
 * Kiosks, poster panels and cabinets of the promenade: [kind, x, z, turn, ...]. All share one picture and one material.
 * Signs may fall: those on a post of their own with it, the others with the lamp or traffic light they hang on, which `userData.hang` looks for.
 */
export function makeStands(list, ground, blocks) {
  const sheets = paintSheets(), tiles = new Map(), group = new THREE.Group(), signs = new Map();
  const material = new THREE.MeshLambertMaterial({ map: sheets.map, vertexColors: true, side: THREE.DoubleSide });
  // The tone curve of the picture darkens and deepens paint; colours here are as photographed, so it is taken back beforehand.
  material.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    { float g = dot(diffuseColor.rgb, vec3(.3, .59, .11)); diffuseColor.rgb = pow(max(mix(vec3(g), diffuseColor.rgb, .8), 0.), vec3(.8)); }`); };
  for (const [kind, x, z, turn, ...more] of list) {
    const k = new Kit(sheets), c = Math.cos(turn), s = Math.sin(turn), foot = IN_BED.has(kind) || (x + 270) * 0.83282 + (z - 28) * 0.55355 > 212.5 ? ground.top(x, z) : ground.at(x, z), key = `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;
    STANDS[kind](k, ...more);
    if (!tiles.has(key)) tiles.set(key, { pos: [], nor: [], uv: [], col: [] });
    const t = tiles.get(key), from = t.pos.length, half = LYING[kind], [up, low] = half ? [1, -1].map((q) => ground.top(x + q * c * half, z - q * s * half)) : [foot, foot], lie = half ? (up - low) / 2 / half : 0, base = (up + low) / 2;
    for (let i = 0; i < k.pos.length; i += 3) {
      t.pos.push(x + k.pos[i] * c + k.pos[i + 2] * s, base + k.pos[i + 1] + lie * k.pos[i], z - k.pos[i] * s + k.pos[i + 2] * c);
      t.nor.push(k.nor[i] * c + k.nor[i + 2] * s, k.nor[i + 1], -k.nor[i] * s + k.nor[i + 2] * c);
    }
    for (const v of k.uv) t.uv.push(v);
    for (const v of k.col) t.col.push(v);
    if (kind === 'post' || kind === 'hung') {
      const at = `${x},${z}`; if (!signs.has(at)) signs.set(at, { x, z, y: foot, turn, boards: [], parts: [] });
      const o = signs.get(at); o.boards.push([kind, turn, ...more]); o.parts.push([t, from, t.pos.length]);
      if (kind === 'post') { o.post = true; continue; }
    }
    for (const [ring, top] of k.walls) { const at = ring.map(([u, v]) => [x + u * c + v * s, z - u * s + v * c]); at.forEach((p, i) => blocks.add(p, at[(i + 1) % 4], ground.at(x, z) + top)); }
  }
  for (const t of tiles.values()) {
    const g = new THREE.BufferGeometry();
    for (const [name, data, size] of [['position', t.pos, 3], ['normal', t.nor, 3], ['uv', t.uv, 2], ['color', t.col, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    const m = new THREE.Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    group.add(m); t.at = g.attributes.position; t.kept = t.at.array;
  }
  /** Takes the boards of a place out of the mesh of their tile and gives them as one of their own, in the frame of what falls. */
  const loose = (o, { x, y, z, turn }) => {
    for (const [t, a, b] of o.parts) { t.at.array = t.kept; t.kept.fill(0, a, b); t.at.needsUpdate = true; }   // a telephone has let go of the list: src/engine/lean.js
    const all = { pos: [], nor: [], uv: [], col: [] };
    for (const [kind, way, ...more] of o.boards) {
      const k = new Kit(sheets), c = Math.cos(way - turn), s = Math.sin(way - turn), dx = o.x - x, dz = o.z - z, u = dx * Math.cos(turn) - dz * Math.sin(turn), w = dx * Math.sin(turn) + dz * Math.cos(turn);
      STANDS[kind](k, ...more);
      for (let i = 0; i < k.pos.length; i += 3) {
        all.pos.push(u + k.pos[i] * c + k.pos[i + 2] * s, o.y - y + k.pos[i + 1], w - k.pos[i] * s + k.pos[i + 2] * c);
        all.nor.push(k.nor[i] * c + k.nor[i + 2] * s, k.nor[i + 1], -k.nor[i] * s + k.nor[i + 2] * c);
      }
      for (const v of k.uv) all.uv.push(v);
      for (const v of k.col) all.col.push(v);
    }
    const g = new THREE.BufferGeometry();
    for (const [name, data, size] of [['position', all.pos, 3], ['normal', all.nor, 3], ['uv', all.uv, 2], ['color', all.col, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    return new THREE.Mesh(g, material);
  };
  for (const o of signs.values()) {
    if (!o.post) continue;
    const { x, y, z, turn } = o, high = Math.max(...o.boards.map(([, , , h, , tall]) => h + tall / 2)), top = ground.at(x, z) + 2, r = 0.05;
    const thing = { kind: 'sign', x, y, z, turn, r, high, weight: SIGN, plates: o.boards.map(([, way, , h, wide, tall]) => [way - turn, h, wide, tall]) };
    thing.lines = [blocks.add([x - r, z - r], [x + r, z + r], top), blocks.add([x - r, z + r], [x + r, z - r], top)]; for (const l of thing.lines) l.thing = thing;
    thing.fell = () => { for (const l of thing.lines) l.top = -Infinity; const all = new THREE.Group(); all.add(loose(o, thing)); return all; };
  }
  /** Ties the signs without a post to what carries them. Call it when lamps and traffic lights stand. */
  group.userData.hang = () => {
    const free = [];
    for (const o of signs.values()) {
      if (o.post) continue;
      let best = null, least = 0.4;
      for (const { thing } of blocks.near(o.x, o.z, 8)) {
        if (!thing || thing.kind === 'sign') continue;
        for (const [ax, az] of [[thing.x, thing.z], ...(thing.arms ?? [])]) {      // the post, or anywhere on its arm over the road
          const dx = ax - thing.x, dz = az - thing.z, l = dx * dx + dz * dz, f = l ? Math.max(0, Math.min(1, ((o.x - thing.x) * dx + (o.z - thing.z) * dz) / l)) : 0, d = Math.hypot(thing.x + dx * f - o.x, thing.z + dz * f - o.z);
          if (d < least) { least = d; best = thing; }
        }
      }
      if (!best) { free.push([o.x, o.z]); continue; }
      const own = best.fell; best.carries = (best.carries ?? 0) + o.boards.length; best.fell = () => { const all = own(); all.add(loose(o, best)); return all; };
    }
    return free;
  };
  return group;
}
