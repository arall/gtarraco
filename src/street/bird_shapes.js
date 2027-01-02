import * as THREE from 'three';

/**
 * Pigeons and gulls out of plain faces, head towards -z, feet at y 0, in metres. `part` tells the shader what moves: 0 body, 1 head, 2 and 3 legs, 4 and 5 wings.
 * Sizes are those of the species (rock dove 33 cm long, 66 cm across; yellow-legged gull 58 cm, 135 cm); the forms are our own.
 */
const lin = (c) => new THREE.Color().setRGB(...c.map((v) => v / 255), THREE.SRGBColorSpace).toArray();
export const KINDS = {
  pigeon: { long: 0.33, span: 0.66, stand: 0.07, girth: 0.058, body: [104, 108, 120], belly: [122, 126, 136], head: [62, 68, 82], neck: [66, 88, 90], breast: [88, 82, 98], wing: [134, 138, 148], bar: [34, 36, 42], tip: [52, 54, 62], tail: [64, 68, 80], legs: [158, 62, 56], beak: [44, 42, 44], eye: [170, 76, 30], chord: 0.13, bill: 0.022 },
  gull: { long: 0.58, span: 1.35, stand: 0.13, girth: 0.08, body: [214, 214, 212], belly: [222, 222, 220], head: [222, 222, 220], neck: [220, 220, 218], breast: [222, 222, 220], wing: [112, 118, 130], bar: [196, 198, 200], tip: [24, 24, 28], tail: [216, 216, 214], legs: [196, 156, 52], beak: [206, 146, 32], eye: [40, 36, 30], chord: 0.17, bill: 0.052 },
};

export function birdShape(name, { fine = true, flying = false } = {}) {
  const k = KINDS[name], pos = [], col = [], part = [], index = [], add = (p, c, w) => { pos.push(...p); col.push(...c); part.push(w); return part.length - 1; }, tri = (...v) => index.push(...v);
  const L = k.long, S = flying ? 0 : k.stand, n = fine ? 9 : 4, c = Object.fromEntries(['body', 'belly', 'head', 'neck', 'breast', 'wing', 'bar', 'tip', 'tail', 'legs', 'beak', 'eye'].map((q) => [q, lin(k[q])])), blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  /** A round form: rings [z, y, half width, half height, colour above, colour below]; its ends are points. */
  const loft = (rings, w) => {
    const rows = rings.map(([z, y, a, b, t, u = t]) => (a ? Array.from({ length: n }, (_, i) => { const q = i / n * 2 * Math.PI; return add([Math.sin(q) * a, y + Math.cos(q) * b, z], blend(u, t, 0.5 + 0.5 * Math.cos(q)), w); }) : [add([0, y, z], t, w)]));
    for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < n; i++) { const [a, b] = [rows[r], rows[r + 1]], h = (i + 1) % n, A = a[i % a.length], B = a[h % a.length], C = b[i % b.length], D = b[h % b.length]; if (A !== B) tri(A, C, B); if (C !== D) tri(B, C, D); }
  };
  const g = k.girth, up = flying ? 0 : 0.14, mid = S + g * 1.02, at = (z) => mid - z * L * up * 1.5;   // a standing bird holds its breast higher than its tail
  const body = [[-0.27, 0.45, 0.5, c.breast, c.breast], [-0.2, 0.78, 0.84, c.breast, c.breast], [-0.08, 0.98, 1, c.wing, c.belly], [0.06, 0.96, 0.94, c.wing, c.belly], [0.19, 0.66, 0.66, c.body, c.belly], [0.29, 0.34, 0.3, c.body, c.belly]].map(([z, a, b, t, u]) => [z * L, at(z), a * g, b * g, t, u]);
  loft([[-0.31 * L, at(-0.31), 0, 0, c.breast], ...(fine ? body : [body[1], body[3]]), [0.36 * L, at(0.36), 0, 0, c.body]], 0);
  const hr = name === 'gull' ? 0.5 * g : 0.42 * g, hy = flying ? mid + 0.06 * L : mid + 0.3 * L, hz = flying ? -0.43 * L : -0.315 * L, root = [-0.2 * L, at(-0.2) + 0.25 * g];
  if (fine) {
    loft([[root[0] + 0.03 * L, root[1] - 0.1 * g, g * 0.62, g * 0.7, c.neck, c.breast], [(root[0] * 1.2 + hz) / 2.2, (root[1] * 1.1 + hy) / 2.1, g * 0.5, g * 0.52, c.neck], [hz + 0.35 * hr, hy - 0.45 * hr, hr * 0.98, hr * 0.98, blend(c.neck, c.head, 0.6)], [hz - 0.1 * hr, hy, hr * 0.95, hr * 0.92, c.head], [hz - 0.75 * hr, hy + 0.02 * hr, hr * 0.62, hr * 0.62, c.head], [hz - 1.12 * hr, hy - 0.1 * hr, 0, 0, c.head]], 1);
    const z = hz - 0.9 * hr, y = hy - 0.12 * hr, b = [[hr * 0.26, y, z], [-hr * 0.26, y, z], [0, y + hr * 0.24, z], [0, y - hr * 0.24, z], [0, y - hr * 0.2, z - k.bill]].map((q) => add(q, c.beak, 1)); tri(b[0], b[4], b[2], b[2], b[4], b[1], b[1], b[4], b[3], b[3], b[4], b[0]);
    for (const e of [-1, 1]) { const q = [[0, 0.3], [0.2, 0.05], [-0.2, 0.05]].map(([u, v]) => add([e * hr * 0.86, hy + v * hr * 0.8, hz - 0.42 * hr + u * hr], c.eye, 1)); tri(q[0], q[1], q[2]); }
  } else { const a = [[g * 0.5, root[1], root[0]], [-g * 0.5, root[1], root[0]], [0, hy + hr * 0.9, hz + 0.2 * hr], [0, hy - hr * 0.4, hz - hr * 1.3], [0, root[1] - g * 0.5, root[0] - 0.05 * L]].map((q, i) => add(q, i < 2 || i === 4 ? c.neck : c.head, 1)); tri(a[0], a[3], a[2], a[2], a[3], a[1], a[0], a[4], a[3], a[4], a[1], a[3]); }
  const fan = flying ? 0.13 : 0.075, T = [[-0.05, 0.24], [0.05, 0.24], [fan, 0.46], [fan * 0.9, 0.51], [-fan * 0.9, 0.51], [-fan, 0.46]].map(([x, z], i) => add([x * L, at(z) + 0.1 * g, z * L], i < 2 ? c.body : i === 2 || i === 5 ? c.tail : name === 'gull' ? c.tail : c.bar, 0)); tri(T[0], T[2], T[1], T[0], T[5], T[2], T[5], T[3], T[2], T[5], T[4], T[3]);
  for (const e of [-1, 1]) {
    const w = e < 0 ? 4 : 5, side = (...v) => { for (let i = 0; i < v.length; i += 3) if (e < 0) tri(v[i], v[i + 1], v[i + 2]); else tri(v[i], v[i + 2], v[i + 1]); };
    if (flying) {   // shoulder, wrist, tip, and the bar along the hind edge
      const H = k.span / 2, C = k.chord, y = mid + g * 0.45, P = [[0.35 * g, -0.5 * C, c.wing], [0.45 * H, -0.85 * C, c.wing], [0.78 * H, -0.5 * C, c.tip], [H, 0.15 * C, c.tip], [0.72 * H, 0.35 * C, c.tip], [0.45 * H, 0.42 * C, c.bar], [0.35 * g, 0.62 * C, c.bar], [0.44 * H, 0.05 * C, c.wing], [0.35 * g, 0.2 * C, c.wing]].map(([x, z, t]) => add([e * x, y, z - 0.03 * L], t, w));
      side(P[0], P[1], P[8], P[1], P[7], P[8], P[8], P[7], P[6], P[7], P[5], P[6], P[1], P[2], P[7], P[2], P[4], P[7], P[7], P[4], P[5], P[2], P[3], P[4]);
    } else if (fine) {   // folded: a shell over the flank, two dark bars across it, the long feathers crossed over the tail
      const Z = [-0.2, -0.06, 0.07, 0.105, 0.135, 0.17, 0.2], rows = Z.map((z, i) => { const a = Math.min(1, 1.06 - 1.1 * Math.max(0, z)) * (i ? 1.07 : 0.8), t = name === 'pigeon' && (i === 3 || i === 5) ? c.bar : c.wing; return [[0.25, 0.93], [0.82, 0.55], [1, 0.05], [0.8, -0.38 + 0.9 * Math.max(0, z)]].map(([x, h]) => add([e * x * g * a, at(z) + h * g * a, z * L], t, 0)); });
      for (let i = 0; i + 1 < rows.length; i++) for (let q = 0; q < 3; q++) side(rows[i][q], rows[i][q + 1], rows[i + 1][q], rows[i][q + 1], rows[i + 1][q + 1], rows[i + 1][q]);
      const end = add([e * 0.1 * g, at(0.47) + 0.28 * g, 0.47 * L], c.tip, 0), last = rows.at(-1).map((v, i) => add(pos.slice(3 * v, 3 * v + 3), i > 1 ? c.tip : c.wing, 0)); for (let q = 0; q < 3; q++) side(last[q], last[q + 1], end);
    }
    if (!flying) { const u = L / 0.33, r = 0.0035 * u, x = e * g * 0.42, t = e < 0 ? 2 : 3, z = 0.02 * L, top = S + 0.25 * g; if (fine) { const v = [[x - r, top, z], [x + r, top, z], [x, 0.004, z + r], [x, top, z - 2 * r]].map((q) => add(q, c.legs, t)); tri(v[0], v[2], v[1], v[1], v[2], v[3], v[3], v[2], v[0]); for (const a of [-0.55, 0, 0.55, Math.PI]) { const l = (a > 1 ? 0.014 : 0.027) * u, q = [[x - r * Math.cos(a), 0.004, z + r * Math.sin(a)], [x + r * Math.cos(a), 0.004, z - r * Math.sin(a)], [x - Math.sin(a) * l, 0.002, z - Math.cos(a) * l]].map((h) => add(h, c.legs, t)); tri(q[0], q[1], q[2]); } } else { const v = [[x - r, top, z], [x + r, top, z], [x, 0, z]].map((q) => add(q, c.legs, t)); tri(v[0], v[2], v[1]); } }
  }
  const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); s.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); s.setAttribute('part', new THREE.Float32BufferAttribute(part, 1)); s.setIndex(index); s.computeVertexNormals(); return s;
}

/** One for all: `act` of each bird is [phase of the wings or the steps, how far it pecks, how far the wings beat, size]. */
export function birdMaterial(name, flying) {
  const { long: L, stand, girth } = KINDS[name], f = (v) => v.toFixed(4), hip = stand + 0.6 * girth, root = [stand + 1.31 * girth, -0.2 * L];   // heights and places as in birdShape
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => `bird ${name}${flying}`;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float part; attribute vec4 act;').replace('#include <begin_vertex>', `#include <begin_vertex>
      ${flying ? `if (part > 3.5) { float out_ = abs(position.x), a = act.z * sin(act.x), b = a + act.z * .55 * sin(act.x - 1.1) * smoothstep(.1, .3, out_); transformed.x *= cos(b); transformed.y += out_ * sin(b) + .12 * out_ * (1. - act.z); }`
    : `if (part < 1.5) {   // to peck the whole body tips over the hips, and the neck bends on from its root
        float p = act.y, d = (${f(root[1])} - position.z) + (position.y - ${f(root[0])}), w = part > .5 ? smoothstep(${f(-0.06 * L)}, ${f(0.2 * L)}, d) : 0.;
        vec2 r = vec2(${f(root[0])}, ${f(root[1])}), q = position.yz - r; float a = 1.25 * p * w; q = vec2(q.x * cos(a) + q.y * sin(a), q.y * cos(a) - q.x * sin(a)) + r;
        q.y += .022 * sin(act.x * 2.) * (1. - p) * w; r = vec2(${f(hip)}, 0.); q -= r; a = .62 * p; transformed.yz = vec2(q.x * cos(a) + q.y * sin(a), q.y * cos(a) - q.x * sin(a)) + r;
      }
      else if (part > 1.5) transformed.z += (part < 2.5 ? 1. : -1.) * .03 * sin(act.x) * (1. - smoothstep(0., .09, position.y));`}
      transformed *= act.w;`);
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * .12;');
  };
  return m;
}
