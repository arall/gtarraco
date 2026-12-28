// Bakes what people are put together from into public/people/pieces.bin: node scripts/street/people.mjs
// Pieces: skin, legs, heads by hair, tops, bottoms, shoes, bags, each for a man and a woman where they differ. src/street/walker.js joins them,
// so any top goes with any bottom. A new garment: a line in PIECES, then its name in public/people/wardrobe.json. `_far` is the coarse version.
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { MeshoptSimplifier as M } from 'three/addons/libs/meshopt_simplifier.module.js';
import { blob, block, crumple, pack, person, shell, slab, standing, tube } from '../../src/landmarks/figure.js';
import { portrait } from './people_portrait.mjs';

await M.ready;
const REST = { ...standing(), lWrist: [0.4, 0.93, 0.05], rWrist: [-0.4, 0.93, 0.05] }, X = [1, 0, 0], both = (f) => [1, -1].flatMap(f), G = (group) => ({ group });
const thin = (g, count) => {
  const P = g.attributes.position.array, N = g.attributes.normal.array, H = g.attributes.hollow.array, I = Uint32Array.from(g.index.array);
  const [index] = I.length > count * 3 ? M.simplifyWithAttributes(I, P, 3, N, 3, [0.3, 0.3, 0.3], null, count * 3, 0.2) : [I], map = new Map(), p = [], n = [], h = [];
  const next = Array.from(index, (i) => { if (!map.has(i)) { map.set(i, map.size); p.push(...P.subarray(3 * i, 3 * i + 3)); n.push(...N.subarray(3 * i, 3 * i + 3)); h.push(H[i]); } return map.get(i); });
  const t = new THREE.BufferGeometry();
  t.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); t.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); t.setAttribute('hollow', new THREE.Float32BufferAttribute(h, 1)); t.setIndex(next);
  return t;
};
const nude = (sex, o = {}) => person(REST, { dress: 'nude', sex, hair: sex === 'man' ? 'short' : 'long', ...o }), part = (shapes, skin, fine) => [{ name: 'cloth', shapes, skin, fine }];

// ---------------------------------------------------------------- garments: half widths and half depths, metres
const bust = (w) => (w ? both((q) => [blob([q * 0.07, 1.285, 0.085], [0.068, 0.068, 0.055], undefined, 0.05)]) : []);
const trunk = (w, hem, wide, k = 1) => tube([[0, hem, 0.004], [0, 1.0, 0.004], [0, 1.1, 0.004], [0, 1.27, 0], [0, 1.385, -0.008], [0, 1.44, -0.012]],
  w ? [[0.18 * wide, 0.134 * wide], [0.166 * wide, 0.123 * wide], [0.132 * k, 0.106 * k], [0.146 * k, 0.112 * k], [0.142, 0.088], [0.095, 0.068]] : [[0.186 * wide, 0.137 * wide], [0.175 * wide, 0.129 * wide], [0.16, 0.12], [0.175, 0.126], [0.168, 0.098], [0.105, 0.075]], X, 0.03);
const arm = (w, q, t) => { const s = [q * (w ? 0.16 : 0.172), 1.405, -0.01], e = [q * 0.312, 1.159, -0.05], h = [q * 0.4, 0.93, 0.05]; return t < 1 ? s.map((v, i) => v + (e[i] - v) * t) : e.map((v, i) => v + (h[i] - v) * (t - 1)); };
const sleeve = (w, to, r) => both((q) => { const at = (t) => arm(w, q, t), n = Math.max(2, Math.round(to * 3)); return tube(Array.from({ length: n + 1 }, (_, i) => at(to * i / n)), Array.from({ length: n + 1 }, (_, i) => (w ? 0.9 : 1) * (0.066 + (r - 0.066) * i / n)), X, 0.03); });
const straps = both((q) => [slab([q * 0.075, 1.36, 0.075], [q * 0.095, 1.455, -0.012], X, [0.026, 0.02], [0.024, 0.014], 0.02), slab([q * 0.095, 1.455, -0.012], [q * 0.08, 1.35, -0.09], X, [0.024, 0.014], [0.026, 0.02], 0.02)]);
const collar = both((q) => [slab([q * 0.02, 1.455, 0.068], [q * 0.074, 1.488, -0.01], [0, 1, 0], [0.024, 0.009], [0.026, 0.009], 0.004, G('collar')), slab([q * 0.074, 1.488, -0.01], [0, 1.5, -0.075], [0, 1, 0], [0.026, 0.009], [0.024, 0.009], 0.004, G('collar'))]);
const hips = (w) => [slab([0, 0.9, 0], [0, 1.045, 0.004], X, [w ? 0.166 : 0.158, 0.118], [w ? 0.14 : 0.156, w ? 0.11 : 0.116], 0.05)];
const legs = (w, points, radii) => both((q) => tube(points.map(([x, y, z]) => [q * x, y, z]), radii.map((r) => r * (w ? 1.02 : 1)), X, 0.03, G(q > 0 ? 'l' : 'r')));
const skirt = (w, hem, flare, top = 1.04) => tube([[0, top, 0.004], [0, 0.93, 0], [0, (0.93 + hem) / 2, 0], [0, hem, 0]], [[0.138, 0.108], [0.172, 0.128], [0.172 + (flare - 0.172) * 0.55, 0.128 + (flare * 0.8 - 0.128) * 0.55], [flare, flare * 0.8]], X, 0.03);
const soft = crumple(0.006), light = crumple(0.004), pleats = (deep) => (x, y, z) => deep * Math.max(0, Math.min(1, (0.95 - y) * 3)) * Math.sin(Math.atan2(x, z) * 13);
const toes = both((q) => tube([[q * 0.112, 0.05, -0.075], [q * 0.115, 0.045, -0.01], [q * 0.135, 0.036, 0.075], [q * 0.155, 0.03, 0.15]], [[0.036, 0.044], [0.041, 0.05], [0.049, 0.038], [0.04, 0.028]], X, 0.02, G(q > 0 ? 'l' : 'r')));

/** Cloth ends in a straight hem: what bulges below `y`, or beyond the end of the sleeve, is pressed flat. */
const hem = (y, w, to) => (p) => {
  if (to && Math.abs(p[0]) > 0.19) { const q = Math.sign(p[0]), e = arm(w, q, to), b = arm(w, q, to - 0.05), d = e.map((v, i) => v - b[i]), l = Math.hypot(...d), t = d.reduce((s, v, i) => s + v / l * (p[i] - e[i]), 0); return t > 0 ? p.map((v, i) => v - d[i] / l * t) : p; }
  return p[1] < y ? [p[0], y, p[2]] : p;
};
/** name: [parts, triangles near, triangles far, what is kept, its hem] */
const PIECES = {};
for (const sex of ['man', 'woman']) {
  const w = sex === 'woman', add = (name, parts, near, far, keep, end) => { PIECES[`${sex}_${name}`] = [parts, near, far, keep, end]; };
  const bare = nude(sex, { without: ['legs'] }).filter((p) => p.name !== 'head').map((p) => (/Hand/.test(p.name) ? { ...p, fine: 0.32 } : p));
  // as much of the body as a top leaves free
  add('skin_open', bare, 1900, 260, ([x, y]) => (y > 1.33 && y < 1.457) || Math.abs(x) > 0.2);
  add('skin_tee', bare, 1500, 220, (p) => (Math.abs(p[0]) > 0.215 && p[1] < 1.3)); add('skin_long', bare, 900, 120, (p) => (Math.abs(p[0]) > 0.3 && p[1] < 0.98));
  for (const [n, cut] of [['legs', 0.66], ['calves', 0.36]]) add(n, nude(sex, { without: ['arms', 'head'] }).filter((p) => p.name === 'body'), n === 'legs' ? 900 : 450, 130, ([, y]) => y < cut);
  for (const hair of w ? ['long', 'tail', 'fringe', 'short'] : ['short', 'bald', 'cap']) add(`head_${hair}`, null, 10500, 540);
  add('top_tee', part([...trunk(w, 0.9, w ? 1 : 1.03), ...bust(w), ...sleeve(w, w ? 0.5 : 0.72, 0.066)], soft), 1300, 200, undefined, hem(0.9, w, w ? 0.5 : 0.72));
  add('top_shirt', part([...trunk(w, 0.87, 1.05, 1.08), ...bust(w), ...sleeve(w, 0.8, 0.07), ...collar], soft), 1700, 220, undefined, hem(0.87, w, 0.8));
  add('top_long', part([...trunk(w, 0.87, 1.05, 1.08), ...bust(w), ...sleeve(w, 1.9, 0.046), ...collar], soft), 2000, 260, undefined, hem(0.87, w, 1.9));
  add('top_tank', part([...trunk(w, 0.92, 1.02).slice(0, -6), ...bust(w), ...straps], light, 0.8), 1000, 160, undefined, hem(0.92));
  const H = [0.09, 0.9, 0], M1 = [0.096, 0.7, 0.024], K = [0.103, 0.48, 0.042], S1 = [0.109, 0.3, 0.002], A = [0.115, 0.075, -0.026];
  add('low_shorts', part([...hips(w), ...legs(w, w ? [H, [0.094, 0.79, 0.012], [0.097, 0.69, 0.024]] : [H, M1, [0.101, 0.54, 0.036]], w ? [0.096, 0.1, 0.103] : [0.098, 0.099, 0.095])], soft), 900, 150, undefined, hem(w ? 0.69 : 0.54));
  add('low_trousers', part([...hips(w), ...legs(w, [H, M1, K, S1, A], [0.097, 0.092, 0.079, 0.076, 0.072])], soft), 1400, 200, undefined, hem(0.055));
  add('low_jeans', part([...hips(w), ...legs(w, [H, M1, K, S1, A], [0.096, 0.088, 0.068, 0.068, 0.056])], light), 1300, 200, undefined, hem(0.075));
  if (w) {
    add('low_skirt', part(skirt(w, 0.56, 0.225), pleats(0.007)), 900, 140, undefined, hem(0.56)); add('low_maxi', part(skirt(w, 0.16, 0.26), pleats(0.011)), 1100, 160, undefined, hem(0.16));
    add('low_wide', part([...hips(w), ...legs(w, [H, M1, K, S1, [0.118, 0.07, -0.005]], [0.098, 0.097, 0.099, 0.105, 0.112])], soft), 1300, 200, undefined, hem(0.04));
  }
  add('shoes', part(toes, undefined, 0.6), 500, 80);
}
PIECES.bag_pack = [part([block([0, 1.22, -0.2], [0.14, 0.2, 0.075], 0.05), ...both((q) => tube([[q * 0.085, 1.38, -0.13], [q * 0.115, 1.475, -0.03], [q * 0.115, 1.38, 0.105], [q * 0.13, 1.16, 0.115], [q * 0.165, 1.08, 0]], Array(5).fill([0.024, 0.012]), X, 0.006, G(`s${q}`)))], undefined, 0.5), 1000, 140];
PIECES.bag_cross = [part([block([0.2, 0.93, 0.04], [0.045, 0.085, 0.11], 0.03), ...tube([[0.19, 1.0, 0.07], [0.09, 1.14, 0.142], [-0.04, 1.32, 0.15], [-0.125, 1.475, 0.01], [-0.05, 1.33, -0.13], [0.08, 1.14, -0.135], [0.19, 1.0, -0.02]], Array(7).fill([0.016, 0.01]), X, 0.006, G('s'))], undefined, 0.5), 900, 110];
PIECES.bag_tote = [part([block([0.225, 1.0, -0.02], [0.04, 0.15, 0.15], 0.03), ...tube([[0.215, 1.12, 0.06], [0.165, 1.482, 0.02], [0.165, 1.482, -0.04], [0.215, 1.12, -0.1]], Array(4).fill([0.014, 0.01]), X, 0.006, G('s'))], undefined, 0.5), 700, 100];

// Cloth under tension at the waist, elbows and knees. Shade the troughs before simplification.
function drape(g, name) {
  const { position:p, normal:n, hollow:h } = g.attributes, top = name.includes('top');
  const bell = x => Math.exp(-x*x);
  for (let i=0; i<p.count; i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i), a=Math.atan2(x,z);
    const seam = top ? bell((y-1.024)/.104) + .5*bell((y-1.205)/.12) : bell((y-.47)/.08)+bell((y-.139)/.058)+.55*bell((y-.815)/.076);
    const crease = Math.sin(102*y+3*Math.sin(3*a+y*9)+11*x) * seam;
    const amount = .0032*crease + .0022*Math.sin(13*a+5*y)*bell((y-1.09)/.24);
    p.setXYZ(i,x+n.getX(i)*amount,y+n.getY(i)*amount,z+n.getZ(i)*amount);
    h.setX(i,h.getX(i)*(1+.25*Math.min(0,crease)));
  }
  g.computeVertexNormals();
}
const out = {}; let near = 0;
for (const [name, [parts, a, b, keep, end]] of Object.entries(PIECES)) {
  if (!parts) {
    const g = portrait(name.startsWith('woman'), name.split('_')[2]);
    out[name]=thin(g,a); out[`${name}_far`]=thin(g,b); near+=out[name].index.count/3; continue;
  }
  const hide = keep && ((p) => !keep(p));
  const make = (cell, detail) => {
    const g = shell(parts, cell, { hide, detail }), P = g.attributes.position;
    if (end) for (let i = 0; i < P.count; i++) P.setXYZ(i, ...end([P.getX(i), P.getY(i), P.getZ(i)]));
    if (detail && /_top_|_low_/.test(name)) drape(g,name);
    return g;
  };
  out[name] = thin(make(0.011, true), a * (/skin/.test(name) ? 2.8 : 2)); out[`${name}_far`] = thin(make(0.03, false), b); near += out[name].index.count / 3;
}
const bytes = pack(out); writeFileSync('public/people/pieces.bin', bytes);
console.log(Object.keys(PIECES).length, 'pieces,', near, 'triangles,', (bytes.length / 1e6).toFixed(2), 'MB');
