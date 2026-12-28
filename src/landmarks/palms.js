import * as THREE from 'three';
import { random } from '../city/buildings.js';

/**
 * Palms as they stand on the Passeig de les Palmeres and under the Balcó: Phoenix canariensis (feathers, a stem of lozenge scars), Washingtonia and
 * Chamaerops (fans). Leaflets are painted with their gaps and cut out; a frond is a strip folded along its rib that bends and hangs.
 */
const TAU = Math.PI * 2, lin = (t) => new THREE.Color().setRGB(...t.map((v) => v / 255), THREE.SRGBColorSpace).toArray();
export function painted(w, h, draw, seed, wrap) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const k = c.getContext('2d'); k.lineCap = 'round'; draw(k, random(seed));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
/** Leaves cut out of a picture: what the smaller pictures lose in cover is given back, and light comes through them. */
export function leafy(map, size, fill = 0.3) {
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `vec4 leaf = texture2D(map, vMapUv); leaf.rgb /= max(leaf.a, .06);
      leaf.a *= 1. + max(0., log2(max(length(dFdx(vMapUv) * ${size.toFixed(1)}), length(dFdy(vMapUv) * ${size.toFixed(1)})))) * ${fill.toFixed(2)}; diffuseColor *= leaf;`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(.10, .115, .05);');
  };
  m.customProgramCacheKey = () => `leafy${size}${fill}`;
  return m;
}

/** Half a feather: the rib along the lower edge, 74 narrow leaflets that lean forward, each with its keel. */
function feather(k, rnd) {
  const W = 1024, H = 256;
  for (let i = 0; i < 62; i++) {
    const x = 6 + i * 16.4, lean = 58 + rnd() * 26, top = 8 + rnd() * 26, wide = 5.4 + rnd() * 1.8, bend = (rnd() - 0.5) * 22, light = 17 + rnd() * 10, hue = 72 + rnd() * 16;
    for (const [w, l] of [[wide, light], [wide * 0.34, light + 9]]) { k.fillStyle = `hsl(${hue} 25% ${l}%)`; k.beginPath(); k.moveTo(x - w / 2, H); k.quadraticCurveTo(x + lean * 0.34 + bend - w * 0.6, H * 0.46, x + lean, top); k.quadraticCurveTo(x + lean * 0.4 + bend + w * 0.7, H * 0.5, x + w, H); k.fill(); }
  }
  k.fillStyle = 'hsl(60 30% 38%)'; k.fillRect(0, H - 9, W, 9);
}
/** A fan: pleats joined to the middle, free beyond, their ends split. */
function fan(k, rnd) {
  const c = 256, n = 40;
  for (let i = 0; i < n; i++) {
    const a = -2.35 + 4.7 * i / (n - 1), r = 236 - 26 * Math.abs(a / 2.35) ** 2 - rnd() * 16, w = 0.061, P = (q, b) => [c + Math.sin(b) * q, 300 - Math.cos(b) * q];
    for (const [s, l] of [[-1, 0], [1, 9]]) { k.fillStyle = `hsl(${80 + rnd() * 12} 22% ${18 + l * 0.8 + rnd() * 6}%)`; k.beginPath(); k.moveTo(...P(8, a)); k.lineTo(...P(r * 0.62, a + s * w)); k.lineTo(...P(r, a + s * 0.012)); k.lineTo(...P(r * 0.9, a)); k.fill(); }
  }
}
/** Lozenges left by the leaves, each with a pale lip over a dark gap. `bumps` draws their height instead. */
const scars = (bumps) => (k, rnd) => {
  const W = 512, H = 512, nu = 10, nv = 14, w = W / nu, h = H / nv; k.fillStyle = bumps ? '#222' : '#6b5c4e'; k.fillRect(0, 0, W, H);
  const own = Array.from({ length: nu * nv * 2 }, () => rnd());
  for (let j = -1; j <= nv * 2; j++) for (let i = -1; i <= nu; i++) {
    const q = own[(((j + nv * 2) % (nv * 2)) * nu + (i + nu) % nu)], x = (i + (j % 2 ? 0.5 : 0)) * w + w / 2 + (q - 0.5) * 7, y = j * h / 2 + (((q * 13) % 1) - 0.5) * 6, g = 0.84 + 0.12 * ((q * 7) % 1), L = (a, b) => [x + a * w * 0.5 * g, y + b * h * 0.5 * g];
    const shape = (s) => { k.beginPath(); k.moveTo(...L(-s, 0.05)); k.quadraticCurveTo(...L(-0.35 * s, -0.55 * s), ...L(0, -0.95 * s)); k.quadraticCurveTo(...L(0.35 * s, -0.55 * s), ...L(s, 0.05)); k.quadraticCurveTo(...L(0.4 * s, 0.75 * s), ...L(0, 0.95 * s)); k.quadraticCurveTo(...L(-0.4 * s, 0.75 * s), ...L(-s, 0.05)); k.fill(); };
    if (bumps) { const v = (a) => `rgb(${a},${a},${a})`; k.fillStyle = v(120 + q * 40); shape(1); k.fillStyle = v(200 + q * 50); shape(0.72); } else { k.fillStyle = `hsl(${30 + q * 8} 16% ${44 + q * 12}%)`; shape(1); k.fillStyle = `hsl(${32 + q * 8} 16% ${52 + q * 16}%)`; shape(0.7); k.strokeStyle = 'rgba(50,38,28,.4)'; k.lineWidth = 1.2; for (let f = 0; f < 3; f++) { const a = (rnd() - 0.5) * 0.7; k.beginPath(); k.moveTo(...L(a, -0.3)); k.lineTo(...L(a * 0.8, 0.45)); k.stroke(); } }
  }
};
/** Rings and long cracks of a Washingtonia. */
function rings(k, rnd) { k.fillStyle = '#9a8c7c'; k.fillRect(0, 0, 256, 512); for (let i = 0; i < 46; i++) { const y = i * 11.13; k.fillStyle = `rgba(60,48,38,${0.14 + rnd() * 0.2})`; k.fillRect(0, y, 256, 2 + rnd() * 3); } for (let i = 0; i < 130; i++) { const x = rnd() * 256, y = rnd() * 512; k.strokeStyle = `rgba(48,38,30,${0.2 + rnd() * 0.35})`; k.lineWidth = 1 + rnd() * 1.6; for (const d of [0, 512]) { k.beginPath(); k.moveTo(x, y - d); k.lineTo(x + (rnd() - 0.5) * 4, y - d + 14 + rnd() * 40); k.stroke(); } } }
/** A bunch of dates on its golden strands. */
function dates(k, rnd) { for (let i = 0; i < 34; i++) { const x = 128 + (rnd() - 0.5) * 190, y = 70 + rnd() * 175; k.strokeStyle = 'hsl(38 70% 46%)'; k.lineWidth = 2; k.beginPath(); k.moveTo(128, 0); k.quadraticCurveTo(128 + (x - 128) * 0.7, 20, x, y); k.stroke(); for (let j = 0; j < 13; j++) { const f = 0.35 + j / 13 * 0.65; k.fillStyle = `hsl(${30 + rnd() * 10} 82% ${40 + rnd() * 16}%)`; k.beginPath(); k.arc(128 + (x - 128) * f ** 0.8 + (rnd() - 0.5) * 9, y * f + (rnd() - 0.5) * 6, 4.4, 0, 7); k.fill(); } } }

class Mesh3 {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.index = []; }
  point(p, n, u, v, c) { this.pos.push(...p); this.nor.push(...n); this.uv.push(u, v); this.col.push(...c); return this.pos.length / 3 - 1; }
  quad(a, b, c, d) { this.index.push(a, b, c, a, c, d); }
  build() { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', this.pos, 3], ['normal', this.nor, 3], ['uv', this.uv, 2], ['color', this.col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(this.index); return g; }
}

/** The feathers of a crown of radius one about its heart. */
function plumes(seed, count, n, two) {
  const m = new Mesh3(), rnd = random(seed);
  for (let f = 0; f < count; f++) {
    const q = (f + 0.5) / count, yaw = f * 2.39996 + rnd() * 0.35, c = Math.cos(yaw), s = Math.sin(yaw), side = (rnd() - 0.5) * 0.5, long = (0.84 + 0.2 * rnd()) * (0.8 + 0.3 * Math.sin(Math.min(1, q * 1.7) * Math.PI / 2)), lift = 1.45 - 1.62 * q ** 0.9 + (rnd() - 0.5) * 0.14, droop = 1.1 + 0.75 * Math.sin(Math.PI * Math.min(1, q * 1.15)), old = q > 0.93;
    const tone = (0.7 + 0.38 * (1 - q)) * (0.86 + 0.28 * rnd()), warm = old ? [1.6, 1.18, 0.75] : q > 0.55 && rnd() < 0.4 ? [1.22, 1.1, 0.8] : [1, 1, 1], rows = []; let r = 0.05, y = 0.03 + 0.05 * (1 - q), yaw2 = 0;
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = lift - droop * t ** 1.7, C = Math.cos(yaw2), S = Math.sin(yaw2), dx = c * C - s * S, dz = s * C + c * S, out = [dx * Math.cos(a), Math.sin(a), dz * Math.cos(a)], up = [-dx * Math.sin(a), Math.cos(a), -dz * Math.sin(a)], w = [-dz, 0, dx], wide = 0.185 * Math.min(1, 0.12 + t * 3.4) * (1 - 0.62 * t ** 3), fold = 0.5 + 0.35 * t, light = (0.72 + 0.4 * t) * tone, col = warm.map((v) => v * light), P = rows.length ? rows.at(-1).p : [c * 0.05, y, s * 0.05];
      const p = i ? P.map((v, j) => v + out[j] * long / n) : P, V = (e, d, h) => p.map((v, j) => v + w[j] * e * wide * d + up[j] * h * wide);
      const N = (e, k) => up.map((v, j) => v + w[j] * e * k + (j === 1 ? 0.25 : 0)), row = { p, v: [] };
      for (const e of [-1, 1]) row.v.push(m.point(V(0, 0, 0), N(e, -0.5), t, 0, col), m.point(V(e, two ? 0.55 : 0.95, two ? fold * 0.42 : 0.05), N(e, -0.35), t, two ? 0.55 : 1, col), two ? m.point(V(e, 0.98, 0.05 - 0.3 * t), N(e, 0.4), t, 1, col.map((v) => v * 1.1)) : -1);
      rows.push(row); yaw2 += side / n;
    }
    for (let i = 0; i < n; i++) for (const o of [0, 3]) for (let k = 0; k < (two ? 2 : 1); k++) m.quad(rows[i].v[o + k], rows[i + 1].v[o + k], rows[i + 1].v[o + k + 1], rows[i].v[o + k + 1]);
  }
  return m.build();
}
/** Fans on their stalks about a heart; radius one. */
function fans(seed, count, dense) {
  const m = new Mesh3(), rnd = random(seed), stalk = lin([120, 130, 70]);
  for (let f = 0; f < count; f++) {
    const q = (f + 0.5) / count, yaw = f * 2.39996 + rnd() * 0.4, a = 1.4 - (dense ? 2.0 : 2.35) * q, dx = Math.cos(yaw), dz = Math.sin(yaw), out = [dx * Math.cos(a), Math.sin(a), dz * Math.cos(a)], w = [-dz, 0, dx], reach = dense ? 0.42 : 0.46, size = 0.6 + 0.08 * rnd(), dead = !dense && q > 0.86, k = (0.75 + 0.35 * (1 - q)) * (0.85 + 0.3 * rnd()), tone = dead ? [1.7 * k, 1.15 * k, 0.8 * k] : dense ? [0.95 * k, 1.02 * k, 1.05 * k] : [k, k, 0.9 * k], b = out.map((v) => v * reach);
    const N = out.map((v, j) => v * 0.55 + (j === 1 ? 0.8 : 0)), s0 = m.point([dx * 0.03, 0, dz * 0.03], N, 0.498, 0.455, stalk), s1 = m.point(b.map((v, j) => v + w[j] * 0.012), N, 0.502, 0.47, stalk), s2 = m.point(b.map((v, j) => v - w[j] * 0.012), N, 0.498, 0.47, stalk); m.index.push(s0, s1, s2);
    // the blade: a middle line that bends down, its wings folded back
    const up = [-dx * Math.sin(a), Math.cos(a), -dz * Math.sin(a)], bend = dead ? 1.3 : 0.75 + 0.3 * q, L = [[-0.32, 0], [0.12, 0.02], [0.55, -0.05 * bend], [0.98, -0.34 * bend]], rows = L.map(([t, h]) => [-1, 0, 1].map((e) => m.point(b.map((v, j) => v + (out[j] * t + up[j] * (h - Math.abs(e) * (0.16 + 0.12 * Math.max(0, t))) + w[j] * e * 0.94) * size), N.map((v, j) => v + w[j] * e * 0.35), 0.5 + e * 0.47, 0.414 + t * 0.47 * 1.2, tone)));
    for (let i = 0; i < 3; i++) for (let e = 0; e < 2; e++) m.quad(rows[i][e], rows[i + 1][e], rows[i + 1][e + 1], rows[i][e + 1]);
  }
  return m.build();
}
/** A stem one metre high to be stretched: `line` gives [share of the height, radius, tone]. */
function stem(line, sides, colour) {
  const m = new Mesh3(), c = lin(colour);
  line.forEach(([t, r, k], j) => { const slope = j ? (line[j - 1][1] - r) * 0.25 : 0; for (let i = 0; i <= sides; i++) { const a = i / sides * TAU; m.point([Math.cos(a) * r, t, Math.sin(a) * r], [Math.cos(a), slope, Math.sin(a)], i / sides, t, c.map((v) => v * k)); } });
  for (let j = 0; j + 1 < line.length; j++) for (let i = 0; i < sides; i++) { const a = j * (sides + 1) + i, b = a + sides + 1; m.quad(a, b, b + 1, a + 1); }
  return m.build();
}
function bunches(seed) { const m = new Mesh3(), rnd = random(seed), one = [1, 1, 1]; for (let i = 0; i < 6; i++) { const yaw = i * 1.05 + rnd(), c = Math.cos(yaw), s = Math.sin(yaw), r = 0.2 + rnd() * 0.05, size = 0.13 + rnd() * 0.05, y = 0.05 - rnd() * 0.05; for (const e of [0, 1.57]) { const dx = Math.cos(yaw + 1.57 + e) * size, dz = Math.sin(yaw + 1.57 + e) * size, x = c * r, z = s * r, n = [c, 0.5, s]; m.quad(m.point([x - dx, y - size * 2.1, z - dz], n, 0, 0, one), m.point([x + dx, y - size * 2.1, z + dz], n, 1, 0, one), m.point([x + dx, y, z + dz], n, 1, 1, one), m.point([x - dx, y, z - dz], n, 0, 1, one)); } } return m.build(); }

const FULL = [[0, 0.47, 1.18], [0.012, 0.45, 1.2], [0.035, 0.38, 1.15], [0.08, 0.335, 1.08], [0.16, 0.315, 1], [0.3, 0.31, 0.86], [0.5, 0.31, 0.72], [0.72, 0.31, 0.7], [0.84, 0.325, 0.78], [0.9, 0.37, 0.92], [0.95, 0.42, 1], [0.985, 0.41, 0.9], [1.02, 0.24, 0.6]];
const THIN = [[0, 0.3, 1.05], [0.03, 0.24, 1], [0.12, 0.19, 1], [0.5, 0.165, 0.95], [0.9, 0.15, 0.85], [0.94, 0.24, 0.7], [1.0, 0.2, 0.6]];
let kept = null;
/** Geometries and materials, made once: { phoenix: { near: [[geometry, material, 'crown' | 'stem'], ...], far }, washingtonia, chamaerops }. */
export function palmShapes() {
  if (kept) return kept;
  const leaf = leafy(painted(1024, 256, feather, 5), 512, 0.34), palmate = leafy(painted(512, 512, fan, 6), 512, 0.22), fruit = leafy(painted(256, 256, dates, 7), 256, 0.3);
  const bark = (map, metres, bump) => {
    const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.95, ...(bump ? { bumpMap: bump, bumpScale: 3 } : {}) });
    // The pattern keeps its size however long the stem is.
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_INSTANCING\n float rise = length(instanceMatrix[1].xyz) / ${metres.toFixed(2)}; vMapUv.y *= rise;\n #ifdef USE_BUMPMAP\n vBumpMapUv.y *= rise;\n #endif\n#endif`); };
    m.customProgramCacheKey = () => `bark${metres}`; return m;
  };
  const lozenge = bark(painted(512, 512, scars(false), 3, true), 1.15, painted(512, 512, scars(true), 3, true)), ringed = bark(painted(256, 512, rings, 4, true), 1.6), few = (l) => l.filter((_, i) => i % 3 === 0 || i === l.length - 1);
  kept = {
    phoenix: { near: [[plumes(3, 60, 9, true), leaf, 'crown'], [bunches(9), fruit, 'crown'], [stem(FULL, 22, [214, 196, 170]), lozenge, 'stem']], far: [[plumes(3, 44, 4, false), leaf, 'crown'], [stem(few(FULL), 8, [214, 196, 170]), lozenge, 'stem']] },
    washingtonia: { near: [[fans(4, 40, false), palmate, 'crown'], [stem(THIN, 14, [205, 194, 180]), ringed, 'stem']], far: [[fans(4, 24, false), palmate, 'crown'], [stem(few(THIN), 6, [205, 194, 180]), ringed, 'stem']] },
    chamaerops: { near: [[fans(8, 64, true), palmate, 'crown'], [stem(THIN, 10, [150, 126, 104]), ringed, 'stem']], far: [[fans(8, 30, true), palmate, 'crown'], [stem(few(THIN), 6, [150, 126, 104]), ringed, 'stem']] },
  };
  return kept;
}
const UP = new THREE.Vector3(0, 1, 0);
/** Groups of instances for a list of { at: [x, y, z], stem, size, lean }: the near and the far version. */
export function raisePalms(kind, list, seed = 54) {
  const shapes = palmShapes()[kind], rnd = random(seed), places = list.map(({ at: [x, y, z], stem: h, size, lean = [0, 0], girth = 1 }) => {
    const top = new THREE.Vector3(x + lean[0], y + h, z + lean[1]), way = new THREE.Vector3(lean[0], h, lean[1]).normalize(), turn = new THREE.Quaternion().setFromAxisAngle(UP, rnd() * TAU), tilt = new THREE.Quaternion().setFromUnitVectors(UP, way);
    return { crown: new THREE.Matrix4().compose(top, tilt.clone().multiply(turn), new THREE.Vector3(size, size, size)), stem: new THREE.Matrix4().compose(new THREE.Vector3(x, y - 0.06, z), tilt.clone().multiply(turn), new THREE.Vector3(girth, Math.hypot(h, ...lean) + 0.06, girth)) };
  });
  return ['near', 'far'].map((level) => { const group = new THREE.Group(); for (const [g, m, part] of shapes[level]) { const o = new THREE.InstancedMesh(g, m, places.length); places.forEach((p, i) => o.setMatrixAt(i, p[part])); o.computeBoundingSphere(); o.computeBoundingBox(); group.add(o); } return group; });
}

/** Bushes of a few crossed pictures of leaves: cheap, for slopes seen from above. Unit size, foot at 0. */
export function bushShape(seed = 2, cards = 7) {
  const m = new Mesh3(), rnd = random(seed);
  for (let i = 0; i < cards; i++) { const yaw = i * 2.4, lean = i < 3 ? 0.15 : 0.95 + rnd() * 0.4, c = Math.cos(yaw), s = Math.sin(yaw), y = 0.12 + rnd() * 0.3, o = i < 3 ? 0 : 0.2, w = 0.62, tone = 0.75 + 0.35 * rnd(); const P = (u, v) => { const h = v * 0.95; return [c * (o + h * Math.sin(lean) * 0.45) - s * u * w, y - 0.12 + h * Math.cos(lean * 0.7), s * (o + h * Math.sin(lean) * 0.45) + c * u * w]; }; const q = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([u, v]) => { const p = P(u, v); return m.point(p, [p[0], 0.6 + p[1], p[2]], (u + 1) / 2, v, [tone, tone, tone].map((k) => k * (0.6 + 0.5 * v))); }); m.quad(...q); }
  return m.build();
}
export const bushLeaf = () => leafy(painted(256, 256, (k, rnd) => { for (let i = 0; i < 260; i++) { const f = i * 2.39996, o = 112 * rnd() ** 0.65, x = 128 + Math.cos(f) * o, y = 128 + Math.sin(f) * o, a = rnd() * 6.3, s = 9 + rnd() * 9; k.fillStyle = `hsl(${72 + rnd() * 30} ${18 + rnd() * 16}% ${9 + i / 260 * 11 + rnd() * 8}%)`; k.beginPath(); k.ellipse(x, y, s, s * 0.36, a, 0, 7); k.fill(); } }, 12), 256, 0.3);
