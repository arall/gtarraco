import * as THREE from 'three';
import { random } from './buildings.js';
import { SHADOW } from '../engine/layers.js';
import { WIND, wind } from './wind.js';

const TILE = 40, NEAR = 34, SEEN = 170;
const lin = (c) => new THREE.Color().setRGB(...c.map((v) => v / 255), THREE.SRGBColorSpace).toArray();
const mix = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);

/** Leaves as plain faces: no picture with holes, so nothing shimmers. `fine` is false for the version seen from afar: fewer and larger ones. */
class Leaves {
  constructor(seed, fine) { this.rnd = random(seed); this.fine = fine; this.pos = []; this.nor = []; this.col = []; }

  face(p, n, c) { for (let i = 0; i < 3; i++) { this.pos.push(...p[i]); this.nor.push(...n); this.col.push(...(Array.isArray(c[0]) ? c[i] : c)); } }

  /** A long leaf from the foot: it rises at `lean` from upright and bends over by `droop`. Colours: foot, tip, and a pale edge if any. */
  blade(x, z, yaw, lean, long, wide, droop, foot, tip, edge) {
    const n = this.fine ? 4 : 2, sx = Math.cos(yaw), sz = Math.sin(yaw), L = []; let r = 0, y = 0;
    for (let i = 0; i <= n; i++) {
      const f = i / n, a = lean + droop * f * f, w = wide / 2 * Math.min(1, 0.55 + 1.6 * f) * (1 - f ** 3);
      L.push([[x + sx * r - sz * w, y, z + sz * r + sx * w], [x + sx * r, y - w * 0.25, z + sz * r], [x + sx * r + sz * w, y, z + sz * r - sx * w], mix(foot, tip, f)]);
      r += Math.sin(a) * long / n; y += Math.cos(a) * long / n;
    }
    const N = [sx * 0.55, 0.83, sz * 0.55], half = this.fine ? [[0, 1], [1, 2]] : [[0, 2]];
    for (let i = 0; i < n; i++) for (const [a, b] of half) {
      const [p, q] = [L[i], L[i + 1]], c = edge && a === 0 ? [edge, edge] : [p[3], q[3]];
      this.face([p[a], p[b], q[b]], N, [c[0], c[0], c[1]]);
      if (i < n - 1) this.face([p[a], q[b], q[a]], N, [c[0], c[1], c[1]]);
    }
  }

  /** A broad leaf at `p`, folded along its rib, looking along `out`. */
  leaf(p, out, long, wide, c) {
    const { rnd } = this, u = new THREE.Vector3(...out).normalize(), side = new THREE.Vector3(rnd() - 0.5, 0.2 * (rnd() - 0.5), rnd() - 0.5).cross(u).normalize();
    const way = new THREE.Vector3().crossVectors(side, u).multiplyScalar(rnd() < 0.5 ? -1 : 1).addScaledVector(u, 0.35); way.y -= 0.3; way.normalize();
    const at = (a, b, d = 0) => [0, 1, 2].map((i) => p[i] + way.getComponent(i) * a * long + side.getComponent(i) * b * wide + u.getComponent(i) * d * long);
    const n = [u.x, Math.max(u.y, 0) + 0.25, u.z], dark = c.map((v) => v * 0.8);
    if (!this.fine) { this.face([at(-0.5, 0), at(0, 0.5, 0.08), at(0.5, 0, -0.08)], n, c); this.face([at(-0.5, 0), at(0.5, 0, -0.08), at(0, -0.5, 0.08)], n, dark); return; }
    for (const [s, t] of [[1, c], [-1, dark]]) { const a = at(-0.5, 0), b = at(-0.18, 0.5 * s, 0.07), d = at(0.14, 0.4 * s, 0.03), e = at(0.5, 0, -0.14); this.face([a, b, d], n, t); this.face([a, d, e], n, t); }
  }

  /** A bush: leaves over a dark heart. `tones` from the common to the rare; `box`: 0 round, 1 clipped square. */
  bush(R, H, count, long, wide, tones, { box = 0, airy = 0, foot = 0.08, wild = 1, cone = 0, flowers } = {}) {
    const { rnd, fine } = this, k = fine ? 1 : 0.3, grow = fine ? 1 : 1.7, heart = lin(tones[0]).map((v) => v * 0.16);
    // Uneven outline: broad swellings, and single shoots that reach out
    const lump = (a, e) => (0.93 + wild * (0.17 * Math.sin(a * 2 + 1.3) * Math.cos(e * 3) + 0.12 * Math.sin(a * 5 + e * 6) + 0.07 * Math.sin(a * 11 - e * 9)));
    const spot = (a, e, f) => { let c = Math.cos(a) * Math.cos(e), s = Math.sin(a) * Math.cos(e); if (box) { const m = Math.max(Math.abs(c), Math.abs(s)) / Math.cos(e) || 1; c *= 1 + (1 / m - 1) * box; s *= 1 + (1 / m - 1) * box; } const g = f * lump(a, e), taper = 1 - cone * (0.25 + 0.75 * Math.max(0, Math.sin(e))) * 0.7; c *= taper; s *= taper; return [c * R * g, foot + (H - foot) * (0.42 + 0.58 * Math.sin(e) * g), s * R * g]; };
    if (!airy) {
      const nu = fine ? 10 : 7, E = [-0.75, -0.2, 0.35, 0.9, Math.PI / 2];
      for (let i = 0; i < nu; i++) for (let j = 0; j + 1 < E.length; j++) {
        const [a, b] = [i / nu * 2 * Math.PI, (i + 1) / nu * 2 * Math.PI], q = [spot(a, E[j], 0.7), spot(b, E[j], 0.7), spot(b, E[j + 1], 0.7), spot(a, E[j + 1], 0.7)], n = [Math.cos(a), 0.4, Math.sin(a)];
        this.face([q[0], q[1], q[2]], n, heart); this.face([q[0], q[2], q[3]], n, heart);
      }
    }
    for (let i = 0; i < count * k; i++) {
      const a = rnd() * 2 * Math.PI, e = Math.asin(-0.6 + 1.6 * rnd()), d = airy ? 0.35 + 0.65 * rnd() : 0.7 + 0.32 * rnd() ** 0.7 + (rnd() < 0.08 * wild ? 0.16 : 0), p = spot(a, e, d), out = [Math.cos(a) * Math.cos(e), Math.sin(e) + 0.15, Math.sin(a) * Math.cos(e)];
      const t = lin(tones[Math.min(tones.length - 1, Math.floor(tones.length * rnd() ** 1.5))]), light = (0.5 + 0.5 * Math.min(1, p[1] / H)) * Math.min(1.1, 0.32 + 0.68 * ((d - (airy ? 0.35 : 0.7)) / (airy ? 0.65 : 0.3))) * (0.75 + 0.45 * rnd());
      this.leaf(p, out, long * grow * (0.75 + 0.5 * rnd()), wide * grow, t.map((v) => v * light));
    }
    if (flowers) for (let i = 0; i < flowers[1] * k; i++) { const a = rnd() * 2 * Math.PI, e = Math.asin(-0.3 + 1.3 * rnd()); this.leaf(spot(a, e, 1.03), [Math.cos(a), 0.6, Math.sin(a)], flowers[2] * grow, flowers[2] * grow, lin(flowers[0])); }
    if (airy) for (let i = 0; i < 9; i++) { const a = i * 2.4; this.blade(0, 0, a, 0.25 + 0.5 * rnd(), H * 0.85, 0.018, 0.2, lin([92, 74, 56]), lin([112, 92, 70])); }
  }

  tuft(count, long, wide, lean, droop, foot, tip, { edge, spread = 0.1, rare, share = 0 } = {}) {
    const { rnd, fine } = this, n = Math.round(count * (fine ? 1 : 0.45));
    for (let i = 0; i < n; i++) {
      const yaw = i * 2.39996 + rnd() * 0.5, f = Math.sqrt((i + 0.5) / n), r = spread * f, odd = rnd() < share, k = 0.75 + 0.45 * rnd(), l = long * (0.65 + 0.45 * rnd()) * (1.05 - 0.25 * f);
      this.blade(Math.cos(yaw) * r, Math.sin(yaw) * r, yaw, lean * f * (0.7 + 0.6 * rnd()), l, wide * (fine ? 1 : 1.9) * (0.8 + 0.4 * rnd()), droop * (0.4 + f * rnd()), lin(foot).map((v) => v * 0.6 * k), lin(odd ? rare : tip).map((v) => v * k), edge && lin(edge).map((v) => v * k));
    }
  }

  build() {
    const g = new THREE.BufferGeometry();
    for (const [k, a] of [['position', this.pos], ['normal', this.nor], ['color', this.col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
    return g;
  }
}

// Sizes in metres as they were read beside the trunks; an instance stretches them a little.
export const KINDS = {
  /** New Zealand flax, green with bronze edges */
  flax: (l) => l.tuft(190, 1.5, 0.085, 1.3, 0.7, [58, 76, 54], [92, 110, 76], { edge: [122, 108, 80], spread: 0.55, rare: [146, 112, 84], share: 0.2 }),
  redflax: (l) => l.tuft(46, 1.4, 0.06, 0.5, 0.3, [96, 48, 46], [172, 98, 84], { edge: [196, 124, 104], spread: 0.13, rare: [112, 58, 56], share: 0.4 }),
  bronze: (l) => l.tuft(80, 0.72, 0.022, 1.0, 0.7, [82, 44, 40], [142, 78, 60], { spread: 0.12, rare: [96, 48, 46], share: 0.4 }),
  grass: (l) => l.tuft(130, 0.8, 0.02, 0.9, 1.7, [82, 112, 48], [146, 176, 84], { spread: 0.14 }),
  strap: (l) => l.tuft(48, 0.7, 0.036, 1.05, 0.9, [70, 98, 50], [114, 142, 76], { spread: 0.12 }),
  striped: (l) => l.tuft(64, 0.72, 0.03, 1.2, 0.5, [112, 122, 66], [178, 172, 104], { edge: [200, 190, 122], spread: 0.08 }),
  agapanthus(l) {
    l.tuft(54, 0.7, 0.036, 1.1, 1.0, [66, 98, 48], [112, 146, 74], { spread: 0.14 });
    for (let i = 0; i < 6; i++) { const a = i * 2.4 + 0.5, q = 0.16 + 0.2 * l.rnd(), h = 0.95 + 0.2 * l.rnd(); l.blade(0, 0, a, q, h, 0.02, 0, lin([92, 122, 64]), lin([120, 146, 88])); const p = [Math.cos(a) * Math.sin(q) * h, Math.cos(q) * h, Math.sin(a) * Math.sin(q) * h]; for (let j = 0; j < (l.fine ? 22 : 7); j++) { const o = [l.rnd() - 0.5, l.rnd() - 0.4, l.rnd() - 0.5]; l.leaf(p.map((v, k) => v + o[k] * 0.15), o, l.fine ? 0.05 : 0.09, l.fine ? 0.035 : 0.07, lin([186, 178, 208])); } }
  },
  /** Bird of paradise: stiff stalks, each with a paddle at its end */
  strelitzia(l) {
    for (let i = 0; i < 9; i++) {
      const yaw = i * 2.39996 + l.rnd(), f = Math.sqrt((i + 0.5) / 9), lean = 0.12 + 0.5 * f * (0.6 + 0.6 * l.rnd()), h = 0.42 + 0.2 * l.rnd(), x = Math.cos(yaw) * 0.14 * f, z = Math.sin(yaw) * 0.14 * f, k = 0.75 + 0.45 * l.rnd();
      l.blade(x, z, yaw, lean, h, 0.028, 0.05, lin([66, 84, 48]), lin([96, 116, 66]));
      const s = new Leaves(1, l.fine), r = Math.sin(lean) * h * 0.92, y = Math.cos(lean) * h * 0.92;
      s.blade(0, 0, yaw, lean + 0.1, 0.4, 0.105, 0.35, lin([50, 74, 52]).map((v) => v * k), lin([84, 110, 76]).map((v) => v * k));
      for (let j = 0; j < s.pos.length; j += 3) l.pos.push(s.pos[j] + x + Math.cos(yaw) * r, s.pos[j + 1] + y, s.pos[j + 2] + z + Math.sin(yaw) * r);
      for (const v of s.nor) l.nor.push(v);
      for (const v of s.col) l.col.push(v);
    }
  },
  /** Copperleaf: large leaves, dark red to coral */
  copper: (l) => l.bush(0.95, 1.4, 760, 0.17, 0.115, [[126, 58, 56], [152, 74, 66], [98, 48, 50], [180, 100, 84], [92, 78, 56]], { cone: 0.7, wild: 1.5 }),
  green: (l) => l.bush(0.88, 1.1, 1000, 0.12, 0.07, [[82, 108, 62], [100, 126, 74], [66, 92, 54], [124, 146, 90]]),
  low: (l) => l.bush(0.45, 0.45, 300, 0.085, 0.045, [[88, 114, 62], [108, 130, 70], [140, 146, 70], [70, 94, 54]]),
  grey: (l) => l.bush(0.55, 0.42, 300, 0.08, 0.025, [[134, 152, 134], [112, 134, 116], [160, 174, 156]]),
  /** Loose shrub with pale variegated leaves */
  pale: (l) => l.bush(0.78, 1.45, 720, 0.08, 0.05, [[150, 152, 104], [188, 178, 134], [104, 118, 72], [206, 190, 156]], { airy: 1 }),
  /** Glossy abelia, coppery at the tips, with small white flowers; one metre and a bit square, set close to make the hedge */
  hedge: (l) => l.bush(0.76, 1.1, 1500, 0.075, 0.046, [[104, 116, 62], [134, 126, 72], [84, 100, 54], [172, 136, 92], [186, 124, 90]], { box: 0.9, foot: 0, wild: 0.55, flowers: [[226, 206, 190], 110, 0.034] }),
  fern: (l) => l.bush(0.55, 0.5, 300, 0.17, 0.035, [[96, 132, 64], [118, 150, 76], [76, 108, 54], [150, 128, 76]], { foot: 0 }),
  /** One square metre and a bit of ivy */
  ivy(l) {
    const n = l.fine ? 430 : 130, g = l.fine ? 1 : 1.7;
    for (let i = 0; i < n; i++) {
      const x = (l.rnd() - 0.5) * 1.25, z = (l.rnd() - 0.5) * 1.25, y = 0.05 + 0.1 * l.rnd() + 0.04 * Math.sin(x * 6) * Math.cos(z * 5), k = (0.62 + 3 * y) * (0.75 + 0.5 * l.rnd());
      l.leaf([x, y, z], [(l.rnd() - 0.5) * 1.3, 1, (l.rnd() - 0.5) * 1.3], 0.125 * g, 0.12 * g, lin(l.rnd() < 0.15 ? [124, 146, 88] : [66, 96, 56]).map((v) => v * k));
    }
  },
  /** Golden euonymus, clipped round */
  gold: (l) => l.bush(0.6, 0.62, 620, 0.07, 0.042, [[164, 152, 58], [192, 176, 74], [120, 128, 54], [206, 192, 104]], { wild: 0.8 }),
  /** Evergreen clipped to a tall cone; it stands last so that the others keep their dice */
  cone: (l) => l.bush(1, 2.7, 2100, 0.1, 0.055, [[62, 84, 48], [78, 100, 56], [52, 72, 42], [104, 92, 56]], { cone: 0.85, wild: 0.35, foot: 0 }),
  /** Red bedding flowers, close and even */
  begonia: (l) => l.bush(0.42, 0.42, 260, 0.075, 0.055, [[96, 112, 62], [122, 92, 66], [84, 100, 56]], { box: 0.7, foot: 0, wild: 0.6, flowers: [[214, 46, 36], 300, 0.062] }),
  /** Box clipped to a ball, on the stem of a planter */
  ball: (l) => l.bush(0.46, 0.9, 1300, 0.05, 0.032, [[58, 84, 48], [74, 100, 58], [48, 70, 42], [92, 116, 66]], { wild: 0.25, foot: 0 }),
  /** Blue oat grass, a dense tuft; last for the same reason */
  blue: (l) => l.tuft(170, 0.72, 0.012, 0.95, 0.9, [84, 104, 100], [140, 160, 156], { spread: 0.16, rare: [176, 164, 122], share: 0.12 }),
  /** Crown of a dwarf fan palm, one metre about its heart: single fans on their stalks, with air between them */
  fanpalm(l) {
    const n = 34, fingers = l.fine ? 15 : 6, stalk = lin([104, 116, 66]);
    for (let i = 0; i < n; i++) {
      const q = (i + 0.5) / n, yaw = i * 2.39996 + 0.5 * l.rnd(), a = 1.35 - 2 * q + 0.25 * (l.rnd() - 0.5), out = [Math.cos(yaw) * Math.cos(a), Math.sin(a), Math.sin(yaw) * Math.cos(a)], side = [-Math.sin(yaw), 0, Math.cos(yaw)], up = [-Math.cos(yaw) * Math.sin(a), Math.cos(a), -Math.sin(yaw) * Math.sin(a)];
      const reach = 0.4 + 0.16 * l.rnd(), size = 0.42 + 0.12 * l.rnd(), old = q > 0.93, tone = lin(old ? [146, 122, 78] : [[82, 106, 58], [98, 122, 64], [66, 90, 52]][i % 3]).map((v) => v * (0.62 + 0.5 * (1 - q)) * (0.85 + 0.3 * l.rnd())), at = (r, t, h) => out.map((v, k) => v * (reach + r) + side[k] * t + up[k] * h), nor = out.map((v, k) => v * 0.5 + up[k] * 0.5 + (k === 1 ? 0.6 : 0));
      l.face([[0, 0, 0], at(0, 0.012, 0), at(0, -0.012, 0)], nor, stalk);
      for (let j = 0; j < fingers; j++) {
        const b = (j + 0.5) / fingers * 3.9 - 1.95, w = 1.95 / fingers, long = size * (0.95 - 0.1 * (b / 1.95) ** 2 + 0.1 * l.rnd()), P = (r, c, h) => at(Math.cos(c) * r, Math.sin(c) * r, h - 0.05 * Math.abs(b)), tip = P(long, b, -0.22 * long * (0.5 + l.rnd())), dark = tone.map((v) => v * 0.68);
        l.face([[...at(0, 0, 0)], P(long * 0.62, b - w, 0), P(long * 0.66, b, 0.02)], nor, dark); l.face([[...at(0, 0, 0)], P(long * 0.66, b, 0.02), P(long * 0.62, b + w, 0)], nor, tone);
        l.face([P(long * 0.62, b - w, 0), tip, P(long * 0.66, b, 0.02)], nor, dark); l.face([P(long * 0.66, b, 0.02), tip, P(long * 0.62, b + w, 0)], nor, tone);
      }
    }
  },
  /** Slim Italian cypress without its stem: 6.6 m high, 1.9 m wide, of close upright sprays */
  spire(l) {
    const H = 6.6, R = 0.95, wide = (t) => R * (t < 0.3 ? 0.4 + 0.6 * Math.sin(t / 0.3 * Math.PI / 2) : (1 - ((t - 0.3) / 0.7) ** 2.3) ** 0.85), fold = (a, t) => 1 + 0.07 * Math.sin(a * 5 + t * 4) + 0.05 * Math.sin(a * 9 - t * 13), nu = l.fine ? 14 : 8, nv = l.fine ? 14 : 8, heart = lin([26, 38, 28]).map((v) => v * 0.55), tones = [[46, 70, 48], [58, 84, 54], [38, 60, 44], [78, 104, 64]].map(lin);
    const spot = (a, t, f) => { const r = wide(t) * fold(a, t) * f; return [Math.cos(a) * r, t * H, Math.sin(a) * r]; };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const [a, b] = [i / nu * 2 * Math.PI, (i + 1) / nu * 2 * Math.PI], [t, u] = [j / nv, (j + 1) / nv], q = [spot(a, t, 0.86), spot(b, t, 0.86), spot(b, u, 0.86), spot(a, u, 0.86)], n = [Math.cos(a), 0.2, Math.sin(a)]; l.face([q[0], q[1], q[2]], n, heart); l.face([q[0], q[2], q[3]], n, heart); }
    const count = l.fine ? 6500 : 800, grow = l.fine ? 1 : 2.2;
    for (let i = 0; i < count; i++) {
      const t = 0.985 * ((i + l.rnd()) / count) ** 1.12, a = i * 2.39996 + l.rnd(), f = 0.84 + 0.2 * l.rnd(), p = spot(a, t, f), c = Math.cos(a), s = Math.sin(a), long = (0.2 + 0.18 * l.rnd()) * grow, w = (0.02 + 0.016 * l.rnd()) * grow, e = 0.12 + 0.2 * l.rnd(), at = (h, o) => [p[0] + c * e * h - s * o, p[1] + h, p[2] + s * e * h + c * o];
      const tone = tones[Math.floor(4 * l.rnd() ** 1.6)].map((v) => v * (0.45 + 0.75 * (f - 0.84) / 0.2) * (0.85 + 0.35 * l.rnd()) * (0.9 + 2.2 * (fold(a, t) - 1))), n = [c + 0.5 * (l.rnd() - 0.5), 0.35, s + 0.5 * (l.rnd() - 0.5)];
      l.face([at(-long * 0.3, 0), at(long * 0.25, w), at(long, 0)], n, tone); l.face([at(-long * 0.3, 0), at(long, 0), at(long * 0.25, -w)], n, tone.map((v) => v * 0.8));
    }
  },
  /** Blue oat grass grown together, with straw-coloured stalks over it */
  oat(l) { l.tuft(300, 1.02, 0.018, 1.15, 1.1, [40, 58, 56], [78, 102, 100], { spread: 0.34, rare: [100, 120, 104], share: 0.2 }); l.tuft(9, 1.5, 0.011, 0.45, 0.25, [120, 112, 76], [196, 172, 122], { spread: 0.2 }); },
  /** Red fountain grass: arching leaves under pinkish plumes; nearly two metres wide */
  plume(l) {
    l.tuft(330, 1.25, 0.015, 1.15, 1.5, [58, 48, 36], [126, 78, 64], { spread: 0.3, rare: [98, 98, 62], share: 0.2 });
    for (let i = 0; i < (l.fine ? 90 : 40); i++) {
      const a = i * 2.39996, q = 0.1 + 0.85 * Math.sqrt((i + 0.5) / 90) * (0.8 + 0.3 * l.rnd()), h = 1.15 + 0.3 * l.rnd(), c = Math.cos(a), s = Math.sin(a), P = (f) => [c * Math.sin(q) * h * f, Math.cos(q) * h * f, s * Math.sin(q) * h * f], tone = lin([[172, 116, 102], [152, 94, 82], [188, 138, 122]][i % 3]).map((v) => v * (0.75 + 0.35 * l.rnd()));
      l.blade(0, 0, a, q, h, 0.01, 0, lin([104, 82, 62]), lin([164, 118, 100]));
      for (let j = 0; j < (l.fine ? 5 : 2); j++) l.leaf(P(0.78 + 0.05 * j * (l.fine ? 1 : 2.4)), [c + l.rnd() - 0.5, 0.6, s + l.rnd() - 0.5], l.fine ? 0.075 : 0.14, l.fine ? 0.04 : 0.07, tone);
    }
  },
  /** Dark evergreen clipped square, one metre high; set close it makes a hedge */
  laurel: (l) => l.bush(0.66, 1.05, 1300, 0.085, 0.045, [[54, 80, 46], [68, 96, 54], [44, 66, 40], [92, 120, 70]], { box: 0.9, foot: 0, wild: 0.6 }),
};

function leafMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.time = wind.time;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${WIND}`).replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 blown; { vec3 at = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz; float high = max(position.y, 0.), give = min(high * high, 1.6);
        vec2 to = BLOWS * (.055 * gust(at.xz) + .012 * flap(at.xz, at.x * 3. + at.z * 2.)) + vec2(-BLOWS.y, BLOWS.x) * .010 * flap(at.zx, at.x * 5. - at.z * 4.);
        blown = vec3(to.x, 0., to.y) * mat3(instanceMatrix) / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz) * give; transformed += blown; }`).replace('#include <worldpos_vertex>', 'transformed -= blown;   // shadows are drawn still\n#include <worldpos_vertex>');
    // The tone curve deepens colours; those above are as photographed, so it is taken back beforehand (as in stands.js)
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { float g = dot(diffuseColor.rgb, vec3(.3, .59, .11)); diffuseColor.rgb = pow(max(mix(vec3(g), diffuseColor.rgb, .72), 0.), vec3(.86)); }`);
    // Leaves let light through: both sides are lit as the outside of the plant is
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(.16, .17, .1);');
  };
  return m;
}

/** Bare earth and bark in the lawns: [x, z, turn, half length, half width, tone]. They follow the ground and fray at the edge. */
function earth(list, ground) {
  const pos = [], col = [], index = [], RINGS = 7, ROUND = 30, TONES = { mulch: [122, 74, 58], earth: [126, 98, 74], litter: [112, 88, 64] };
  list.forEach(([x, z, turn, a, b, tone], n) => {
    const rnd = random(500 + n), c = Math.cos(turn), s = Math.sin(turn), base = pos.length / 3, t = lin(TONES[tone]), rough = Array.from({ length: ROUND }, () => 0.86 + 0.28 * rnd());
    for (let i = 0; i <= RINGS; i++) for (let j = 0; j < ROUND; j++) {
      const w = j / ROUND * 2 * Math.PI, f = i / RINGS * (1 + (rough[j] - 1) * i / RINGS), u = Math.cos(w) * a * f, v = Math.sin(w) * b * f, X = x + u * c + v * s, Z = z - u * s + v * c, k = 0.72 + 0.5 * rnd();
      pos.push(X, ground.top(X, Z) + 0.016, Z); col.push(...t.map((q) => q * k), i === RINGS ? 0 : i === RINGS - 1 ? 0.55 + 0.4 * rnd() : 1);
      if (i < RINGS) { const p = base + i * ROUND + j, q = base + i * ROUND + (j + 1) % ROUND; index.push(p, p + ROUND, q, q, p + ROUND, q + ROUND); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(index); g.computeVertexNormals();
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vSpot;
      float dice(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(dice(i), dice(i + vec2(1., 0.)), f.x), mix(dice(i + vec2(0., 1.)), dice(i + 1.), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 q = mod(vSpot, 512.); float wide = length(fwidth(q)), near = 1. - smoothstep(.006, .03, wide);
        float n = mix(.5, soft(q * 45.) * .6 + soft(q * 21.) * .4, near) ; diffuseColor.rgb *= .62 + .76 * n; diffuseColor.a *= smoothstep(.18, .5, diffuseColor.a * (.55 + .9 * soft(q * 9.))); }`);
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true; mesh.renderOrder = 1;
  return mesh;
}

/** One kind as a shape, near or far. */
export const plantShape = (kind, fine) => { const l = new Leaves(Object.keys(KINDS).indexOf(kind) + 31, fine); KINDS[kind](l); return l.build(); };

/** What grows in the beds: [kind, x, z, turn, how much wider, how much taller]. */
export function makePlants(list, soil, ground, { tile = TILE, reach = NEAR } = {}) {
  const group = Object.assign(new THREE.Group(), { name: 'plants' }), material = leafMaterial(), shapes = {}, tiles = new Map(), all = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const p of list) { const key = `${p[0]},${Math.floor(p[1] / tile)},${Math.floor(p[2] / tile)}`; if (!tiles.has(key)) tiles.set(key, []); tiles.get(key).push(p); }
  for (const [key, spots] of tiles) {
    const kind = key.split(',')[0];
    shapes[kind] ??= [true, false].map((fine) => plantShape(kind, fine));
    const pair = shapes[kind].map((shape) => {
      const inst = new THREE.InstancedMesh(shape, material, spots.length);
      spots.forEach(([, x, z, turn, w, h], i) => inst.setMatrixAt(i, m.compose(new THREE.Vector3(x, ground.top(x, z) - 0.02, z), q.setFromAxisAngle(up, turn), new THREE.Vector3(w, h, w))));
      inst.receiveShadow = true; inst.computeBoundingSphere(); group.add(inst);
      return inst;
    });
    // The far one alone throws the shadows of both
    const cast = new THREE.InstancedMesh(shapes[kind][1], material, spots.length); cast.instanceMatrix = pair[1].instanceMatrix; cast.castShadow = true; cast.userData.only = 1 << SHADOW; cast.computeBoundingSphere(); group.add(cast);
    all.push({ near: pair[0], far: pair[1], cast, fine: false });
  }
  if (soil.length) group.add(earth(soil, ground));
  group.userData.update = (camera) => {
    for (const bed of all) {
      const { near, far } = bed, s = near.boundingSphere, d = s.center.distanceToSquared(camera.position);
      bed.fine = d < (s.radius + reach - (bed.fine ? 0 : 3)) ** 2;
      near.visible = bed.fine;
      far.visible = !bed.fine && (bed.cast.visible = d < (s.radius + SEEN) ** 2); if (bed.fine) bed.cast.visible = true;
    }
  };
  return group;
}
