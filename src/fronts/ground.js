import * as THREE from 'three';
import { dressPen, opening, shade, skin } from './core.js';
import { MORE_EXTRAS, discLamp, domeAwning, glazing, porch } from './more.js';
import { shopSeed } from './materials.js';
import { ivy } from './ivy.js';

// Doors, shops, shutters, signs and the small things on a wall. Openings are built in a frame moved to the face of the wall there, so they sit between their back (`D`, -depth)
// and the street; what runs past an arch is hidden by the wall and its cheeks, so leaves and panes may stay rectangular.
const S = (m, ...t) => ({ m, t });
const STEEL = S('metal_brushed', 176, 178, 180), BLACK = S('metal_painted', 30, 30, 32), BRASS = S('metal_brushed', 188, 150, 78), DARK = S('plain', 24, 22, 21), IRON = S('metal_painted', 34, 34, 36);
const WHITE = S('metal_painted', 226, 225, 220), STONE = S('concrete', 186, 176, 158), RED = S('metal_painted', 186, 36, 32), RUBBER = S('plain', 38, 37, 36);
const has = (s, ...w) => w.some((k) => s.includes(k));
const low = (s) => String(s || '').toLowerCase();
/** Stone for single blocks: the walling skins draw joints of their own. */
const block = (s) => ({ ...s, m: { ashlar: 'concrete', rusticated: 'concrete', travertine: 'concrete', granite: 'concrete', ashlar_rough: 'stucco_rough' }[s.m] || s.m });
const pick = (list, d) => list[Math.min(list.length - 1, Math.floor(d * list.length))];
const bright = ([r, g, b]) => r * 0.3 + g * 0.59 + b * 0.11;
const inkOn = (t) => (bright(t) > 120 ? [34, 32, 30] : [244, 240, 230]);
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

// ------------------------------------------------ shapes
/** A round bar through the points [x, h, o]. */
function tube(f, pts, r, s, n = 6) {
  if (f.mid && r < 0.02 && pts.length > 4) pts = pts.filter((_, i) => i % 2 === 0 || i === pts.length - 1);
  if (r < 0.013 || f.mid && r < 0.03) n = Math.min(n, 3); else if (r < 0.03 || f.mid) n = Math.min(n, 5);
  const V = pts.map((p) => new THREE.Vector3(...p)), rings = V.map((p, i) => {
    const t = V[Math.min(i + 1, V.length - 1)].clone().sub(V[Math.max(i - 1, 0)]).normalize(), u = new THREE.Vector3(...(Math.abs(t.z) < 0.8 ? [0, 0, 1] : [0, 1, 0])).cross(t).normalize(), v = t.clone().cross(u);
    return Array.from({ length: n + 1 }, (_, j) => { const a = j / n * Math.PI * 2, d = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)); return [p.clone().addScaledVector(d, r).toArray(), d.toArray()]; });
  });
  for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < n; j++) {
    const [a, b, c, d] = [rings[i][j], rings[i][j + 1], rings[i + 1][j + 1], rings[i + 1][j]];
    f.tri(a[0], b[0], c[0], s, [a[1], b[1], c[1]]); f.tri(a[0], c[0], d[0], s, [a[1], c[1], d[1]]);
  }
  if (r > 0.015) for (const k of [0, rings.length - 1]) { const t = V[k].clone().sub(V[k ? k - 1 : 1]).toArray(); for (let j = 1; j + 1 < n; j++) f.tri(rings[k][0][0], rings[k][j][0], rings[k][j + 1][0], s, t); }
}
/** Flat iron along the points [x, h]: a ridged strip `w` wide whose edge lies at `o` and whose ridge stands `t` proud. */
function strip(f, pts, w, o, t, s) {
  const side = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l * w / 2, (b[0] - a[0]) / l * w / 2]; });
  for (let i = 0; i + 1 < pts.length; i++) for (const k of [-1, 1]) {
    const [p, q] = [pts[i], pts[i + 1]], [d, e] = [side[i], side[i + 1]];
    f.quad([...p, o + t], [...q, o + t], [q[0] + e[0] * k, q[1] + e[1] * k, o], [p[0] + d[0] * k, p[1] + d[1] * k, o], s, [0, 0, 1]);
  }
}
const arc = (x, h, r, a0, a1, n = 8, r1 = r) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n, q = r + (r1 - r) * i / n; return [x + Math.cos(a) * q, h + Math.sin(a) * q]; });
/** A forged C or S scroll in the box around x, h. */
function scroll(f, x, h, w, t, o, s, thick = 0.014) {
  const r = Math.min(Math.abs(w) / 2, t / 4), k = Math.sign(w);
  strip(f, [...arc(x, h + r, r * 0.25, Math.PI * (k > 0 ? 0 : 1), Math.PI * (k > 0 ? -1.6 : 2.6), 7, r), ...arc(x, h + t - r, r, Math.PI * (k > 0 ? 1.4 : -0.4), Math.PI * (k > 0 ? 0 : 1) - k * Math.PI * 0.4, 7, r * 0.25)], thick, o, 0.01, s);
}
/** Four sloping sides from the outer edge at o0 to the inner one, `d` further in, at o1; with a flat top if `cap`. */
function bevel(f, x0, x1, h0, h1, o0, o1, d, s, cap = true) {
  if (x1 - x0 < 2 * d || h1 - h0 < 2 * d) return;
  const A = [[x0, h0, o0], [x1, h0, o0], [x1, h1, o0], [x0, h1, o0]], B = [[x0 + d, h0 + d, o1], [x1 - d, h0 + d, o1], [x1 - d, h1 - d, o1], [x0 + d, h1 - d, o1]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; f.quad(A[i], A[j], B[j], B[i], s, [0, 0, 1]); }
  if (cap) f.quad(...B, s, [0, 0, 1]);
}
const flat = (f, x0, x1, h0, h1, o, s) => f.quad([x0, h0, o], [x1, h0, o], [x1, h1, o], [x0, h1, o], s, [0, 0, 1]);
const disc = (f, x, h, r, o, thick, s, n = 12) => f.plate(arc(x, h, r, 0, Math.PI * 2 * (n - 1) / n, n - 1), o, s, thick);
const ball = (f, x, h, o, r, s, n = 7) => f.add(new THREE.SphereGeometry(r, r < 0.04 ? 5 : n, r < 0.04 ? 3 : Math.max(4, n - 2)), x, h, o, s);
/** Outline of an opening of the ground floor: as `opening`, but a flat head may have rounded shoulders. */
function shape(g, n = 14) {
  const { x0, x1, h0, h1 } = g, q = (g.head || 'flat') === 'flat' && g.shoulders > 0 ? Math.min(g.shoulders, (x1 - x0) * 0.45, (h1 - h0) * 0.4) : 0;
  if (!q) return opening(g, n);
  const k = n > 8 ? 6 : 3, turn = Array.from({ length: k + 1 }, (_, i) => [q * (1 - Math.cos(Math.PI * i / k / 2)), q * (1 - Math.sin(Math.PI * i / k / 2))]);
  return [[x1, h0], ...turn.map(([a, b]) => [x1 - a, h1 - b]), ...turn.map(([a, b]) => [x0 + a, h1 - b]).reverse(), [x0, h0]];
}
/** The strip that follows an opening's jambs and head, between `a` and `b` metres outside its edge (negative: inside); its jambs may run down to `g.foot`. */
function around(f, g, a, b, o, thick, s, corner = null) {
  const at = (d, own) => { const l = shape({ ...g, x0: g.x0 - d, x1: g.x1 + d, h1: g.h1 + d, shoulders: g.shoulders > 0 ? own ?? Math.max(0.01, g.shoulders + d) : 0 }, 14); if (g.foot !== undefined) l[0] = [l[0][0], g.foot], l[l.length - 1] = [l[l.length - 1][0], g.foot]; return l; };
  f.plate([...at(b, corner), ...at(a).reverse()], o, s, thick);
}
/** A lining of its own skin on the cheeks of an opening, and the wall in the corners over rounded shoulders. */
function lining(f, c, g, D) {
  const own = g.reveal && skin(g.reveal, 'stucco_smooth'), soft = g.shoulders > 0 && (g.head || 'flat') === 'flat', m = (g.x0 + g.x1) / 2, l = shape(g, 14), wall = g.surround?.style === 'stone' ? block(skin(g.surround.skin, 'stucco_smooth')) : skin(c.skinAt(m, g.h1 + 0.02), 'stucco_smooth');
  if (soft) for (let i = 1; i + 2 < l.length; i++) {
    const a = l[i], b = l[i + 1], x = (a[0] + b[0]) / 2 > m ? g.x1 : g.x0; if (Math.abs(a[1] - b[1]) < 1e-6) continue;
    f.tri([x, g.h1, 0], [...a, 0], [...b, 0], wall, [0, 0, 1]); if (f.fine && !own) f.quad([...a, 0], [...b, 0], [...b, D], [...a, D], wall, [m - x, -1, 0]);
  }
  if (!own || !f.fine) return;
  const e = 0.004, h = (g.h0 + g.h1) / 2, p = l.map(([x, y]) => [x + (x > m ? -e : e), y > h ? y - e : y + e]), n = g.h0 > 0.3 ? p.length : p.length - 1;   // a door has its step there
  for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % p.length]; f.quad([...a, 0.001], [...b, 0.001], [...b, D], [...a, D], own, [m - (a[0] + b[0]) / 2, h - (a[1] + b[1]) / 2, 0]); }
}
const springOf = (g) => { const l = opening(g, 14); return l.length > 4 ? l[1][1] : g.h1; };
/** An upright pane that runs from [x, o] to [x, o]; its room lies on the left of that way. */
function pane(f, a, b, h0, h1, kind, seed, room) {
  if (f.built) { f.clear([a[0], h0, a[1]], [b[0], h0, b[1]], [b[0], h1, b[1]], [a[0], h1, a[1]]); return; }
  const t = f.yard.parts.glass, l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = f.turn((a[1] - b[1]) / l, 0, (b[0] - a[0]) / l), c = [[0, h0], [l, h0], [l, h1], [0, h1]];
  for (const i of [0, 1, 2, 0, 2, 3]) {
    const p = c[i][0] ? b : a;
    t.position.push(...f.world(p[0], c[i][1], p[1])); t.normal.push(...n); t.face.push(...n); t.cell.push(c[i][0] + 1, c[i][1] - room[2], l + 2, room[3]); t.sort.push(seed, kind);
  }
}
// Words as Letters of core.js draws them: in a picture 80 high with 6 clear at both ends, the middle of the letters at 43.
const inks = new Map();
/** The font of a thing with letters: its name, and `weight` (100-900, "light", "heavy"), `spacing` (share of the height of a letter) and `slant` if it has them. */
const fontOf = (e, d = 'sans') => { const w = { light: 300, thin: 200, heavy: 900 }[e.weight] || e.weight || '', g = e.spacing ? Math.round(e.spacing * 44) : ''; return (e.font || d) + (w || g || e.slant ? `@${w}@${g}@${e.slant ? 1 : ''}` : ''); };
let pen;
/** The picture of a word: its width W and where its ink lies in it, from the left and from the top. */
function inkOf(words, font) {
  if (typeof document === 'undefined') return null;
  const key = font + words; if (inks.has(key)) return inks.get(key);
  pen ??= document.createElement('canvas').getContext('2d'); dressPen(pen, font); pen.textBaseline = 'middle';
  const q = pen.measureText(words), k = { W: Math.ceil(q.width) + 12, l: 6 - q.actualBoundingBoxLeft, r: 6 + q.actualBoundingBoxRight, u: 43 - q.actualBoundingBoxAscent, d: 43 + q.actualBoundingBoxDescent };
  inks.set(key, k); return k;
}
/** Where a word goes so that its ink stays within `limit` ([x0, x1, h0, h1], or a test of such a box); it keeps `box` when it fits there. With `grow` it fills the limit. */
function place(words, font, box, limit = box, grow = false) {
  const k = inkOf(words, font), [x0, x1, h0, h1] = box, tall = k && Math.min(h1 - h0, (x1 - x0) * 80 / k.W); if (!k || !(tall > 0) || !(k.r > k.l)) return { words, box };
  const s = tall / 80, left = (x0 + x1) / 2 - k.W * s / 2, top = (h0 + h1) / 2 + tall / 2; let L = left + k.l * s, R = left + k.r * s, U = top - k.u * s, D = top - k.d * s, z = 1, cx = (L + R) / 2, ch = (U + D) / 2;
  if (typeof limit === 'function') { const w = (R - L) / 2, h = (U - D) / 2; while (z > 0.2 && !limit([cx - w * z, cx + w * z, ch - h * z, ch + h * z])) z *= 0.96; }
  else {
    const most = Math.min((limit[1] - limit[0]) / (R - L), (limit[3] - limit[2]) / (U - D)); if (most > 0) z = grow ? most : Math.min(1, most);
    const w = (R - L) / 2 * z, h = (U - D) / 2 * z, held = (c, a, b, e) => (grow || b - a < 2 * e ? (a + b) / 2 : Math.min(b - e, Math.max(a + e, c))); cx = held(cx, limit[0], limit[1], w); ch = held(ch, limit[2], limit[3], h);
  }
  const lack = [Math.max(0, 1 - k.l), Math.max(0, k.r - k.W + 1)];   // what the picture would cut off
  if (z > 0.9999 && z < 1.0001 && Math.abs(cx - (L + R) / 2) + Math.abs(ch - (U + D) / 2) < 1e-6 && !lack[0] && !lack[1]) return { words, box };
  const gap = inkOf(' ', font).W - 12, wider = ' '.repeat(Math.ceil(lack[0] / gap)) + words + ' '.repeat(Math.ceil(lack[1] / gap)), q = inkOf(wider, font), v = s * z, a = cx - (q.l + q.r) / 2 * v, b = ch + (q.u + q.d) / 2 * v;
  return { words: wider, box: [a, a + q.W * v + 1e-6, b - 80 * v, b] };
}
const put = (f, words, box, font, ink, at, n) => words && f.yard.words.push({ words: String(words).slice(0, 120), font, ink, box, at, n });
/** A line of paint, fitted. */
function write(f, words, x0, x1, h0, h1, o, ink, font = 'sans', limit) {
  if (!words) return; const q = place(String(words), font, [x0, x1, h0, h1], limit); put(f, q.words, q.box, font, ink, (x, h) => f.world(x, h, o), f.turn(0, 0, 1));
}
/** Letters on a face square to the wall: `side` -1 looks left, 1 looks right. */
function sideText(f, words, x, side, o0, o1, h0, h1, ink, font, grow = false) {
  if (!words) return; const box = [0, o1 - o0, h0, h1], q = place(String(words), font, box, box, grow);
  put(f, q.words, q.box, font, ink, (u, h) => f.world(x, h, side < 0 ? o0 + u : o1 - u), f.turn(side, 0, 0));
}

/** The front turned square to the wall at x, o. k 1: its face looks right and its x runs inward; -1: looks left, x runs outward. */
function aside(f, x, o, k) {
  const g = Object.create(f), p = f.world(x, 0, o);
  g.left = [p[0], p[2]]; g.X = f.O.map((v) => -v * k); g.O = f.X.map((v) => v * k);
  return g;
}

/** The front turned to run from p to q, [x, o] each; what faces the left of that way is its outside. */
function between(f, p, q) {
  const g = Object.create(f), a = f.world(p[0], 0, p[1]), l = Math.hypot(q[0] - p[0], q[1] - p[1]), x = (q[0] - p[0]) / l, o = (q[1] - p[1]) / l;
  g.left = [a[0], a[2]]; g.X = [f.X[0] * x + f.O[0] * o, f.X[1] * x + f.O[1] * o]; g.O = [-f.X[0] * o + f.O[0] * x, -f.X[1] * o + f.O[1] * x];
  return g;
}

// ------------------------------------------------ surrounds
function surround(f, c, at) {
  const q = at.surround, down = q?.foot, g = down === undefined ? at : { ...at, foot: down }, low_ = down ?? at.h0, w = q?.w || 0.15, out = q?.out || 0.05;
  if (!q || !q.style || q.style === 'none') return;
  let s = skin(q.skin, 'stucco_smooth', [214, 204, 184]);
  const base = c.outAt((g.x0 + g.x1) / 2, g.h1 + 0.05), o = base + out, spring = springOf(g), m = (g.x0 + g.x1) / 2;
  if (q.style === 'stone') {
    s = block(s);
    const top = Math.min(spring, g.h1), n = Math.max(2, Math.round((top - low_) / 0.38)), e = 0.006;
    for (const k of [-1, 1]) for (let i = 0; i < n; i++) {
      const h0 = low_ + (top - low_) * i / n, h1 = low_ + (top - low_) * (i + 1) / n, d = f.dice(g.x0, i, k), long = w * ((i + (k > 0)) % 2 ? 1 : 1.55) * (0.92 + d * 0.2), t = shade(s, 0.92 + d * 0.14), p = o - d * 0.012, x = k < 0 ? g.x0 : g.x1;
      f.box(k < 0 ? x - long : x, k < 0 ? x : x + long, h0 + e, h1 - e, base, p, t);
    }
    if (spring < g.h1 - 0.01) {   // voussoirs, a taller one in the middle
      const N = Math.max(5, Math.round((g.x1 - g.x0) / 0.36) | 1), line = opening(g, N * 3).slice(1, -1), lead = opening({ ...g, x0: g.x0 - w * 1.4, x1: g.x1 + w * 1.4, h1: g.h1 + w * 1.4 }, N * 3).slice(1, -1), k = (line.length - 1) / N;
      for (let i = 0; i < N; i++) {
        const a = Math.round(i * k), b = Math.round((i + 1) * k), d = f.dice(g.x0, i, 5), key = i === (N - 1) / 2 ? 1.12 : 1, L = line.slice(a, b + 1), R = lead.slice(a, b + 1).map((p, j) => mix(L[j], p, key * (0.94 + d * 0.1)));
        const cx = [...L, ...R].reduce((z, p) => [z[0] + p[0] / 2 / L.length, z[1] + p[1] / 2 / L.length], [0, 0]), pull = (p) => { const l = Math.hypot(p[0] - cx[0], p[1] - cx[1]); return mix(p, cx, 0.007 / l); };
        f.plate([...L, ...R.reverse()].map(pull), o + (key > 1 ? 0.02 : 0) - d * 0.01, shade(s, 0.92 + d * 0.14), o - base);
      }
    } else {
      const N = Math.max(3, Math.round((g.x1 - g.x0) / 0.42) | 1), a = g.x0 - w, b = g.x1 + w, t = Math.max(0.24, w * 1.5);
      for (let i = 0; i < N; i++) {
        const lean = (z) => (z / N - 0.5) * t * 0.7, x = (z, up) => (z === 0 ? a : z === N ? b : a + (b - a) * z / N + (up ? lean(z) : 0)), d = f.dice(g.x0, i, 7), key = i === (N - 1) / 2 ? 0.04 : 0;
        f.plate([[x(i) + e, g.h1 + e], [x(i + 1) - e, g.h1 + e], [x(i + 1, 1) - e, g.h1 + t + key], [x(i, 1) + e, g.h1 + t + key]], o + key / 3, shade(s, 0.93 + d * 0.12), o + key / 3 - base);
      }
    }
    return;
  }
  const doorFoot = low_ < 0.3;
  if (q.style === 'moulded' || q.style === 'ears') {
    around(f, g, 0, w * 0.2, base + out * 0.8, out * 0.8, s); around(f, g, w * 0.2, w * 0.72, base + out * 0.5, out * 0.5, s); around(f, g, w * 0.72, w, o, out, s);
    if (doorFoot) for (const x of [g.x0 - w - 0.015, g.x1 - 0.003]) f.box(x, x + w + 0.018, low_, low_ + 0.22, base, o + 0.015, s);
    if (q.style === 'ears') {
      if (spring >= g.h1) for (const [x, y] of [[g.x0 - w * 1.6, g.x0 - w + 0.002], [g.x1 + w - 0.002, g.x1 + w * 1.6]]) f.box(x, y, g.h1 - 0.22, g.h1 + w, base, o, s);
      f.plate([[m - 0.07, g.h1 - 0.01], [m + 0.07, g.h1 - 0.01], [m + 0.11, g.h1 + w + 0.05], [m - 0.11, g.h1 + w + 0.05]], o + 0.03, s, out + 0.03);
    }
  } else around(f, g, 0, w, o, out, s, q.round || 0);
}

// ------------------------------------------------ shared pieces
const COLOURS = { white: [232, 231, 226], black: [30, 30, 32], red: [188, 36, 34], blue: [38, 84, 150], green: [38, 108, 70], yellow: [236, 190, 50], orange: [222, 106, 38], pink: [226, 130, 156], grey: [130, 132, 132], brown: [92, 60, 40], turquoise: [80, 164, 168], gilt: [188, 150, 78], gold: [188, 150, 78], beige: [214, 200, 172] };
/** The colour word right before one of `nouns`, as in "red sale poster". */
const colourOf = (st, nouns, d) => { const m = st.match(new RegExp(`(pale |light |dark )?(${Object.keys(COLOURS).join('|')})(?: \\w+){0,2} (?:${nouns})`)); return !m ? d : m[1] ? mix(COLOURS[m[2]], m[1] === 'dark ' ? [20, 20, 22] : [236, 236, 232], 0.5) : COLOURS[m[2]]; };
const number = (st, re) => { const m = st.match(re); return m ? +m[1] : null; };
/** Which side a word such as "door at the left" names: 0 left, 0.5 middle, 1 right. */
const sideOf = (st, noun, d) => { const t = st.match(new RegExp(`${noun}[^,;]*?(left|right|middle|centre)`)) || st.match(new RegExp(`(left|right|middle|central)[^,;]{0,12}${noun}`)); return t ? { left: 0, right: 1 }[t[1]] ?? 0.5 : d; };
/** Height of the head of an opening over x. */
function headAt(g, x) {
  const l = opening(g, 24).slice(1, -1);
  for (let i = 0; i + 1 < l.length; i++) if (x <= l[i][0] && x >= l[i + 1][0]) { const d = l[i][0] - l[i + 1][0]; return d < 1e-6 ? l[i][1] : mix(l[i + 1], l[i], (x - l[i + 1][0]) / d)[1]; }
  return g.h1;
}
/** Four members between which something hangs; what touches the opening is not drawn. */
function frame(f, x0, x1, h0, h1, w, o0, o1, s, foot = w, head = w) {
  f.box(x0, x0 + w, h0, h1, o0, o1, s, 'ltb'); f.box(x1 - w, x1, h0, h1, o0, o1, s, 'rtb');
  if (foot) f.box(x0 + w, x1 - w, h0, h0 + foot, o0, o1, s, 'lrb');
  if (head) f.box(x0 + w, x1 - w, h1 - head, h1, o0, o1, s, 'lrt');
}
/** The inside of an opening, going back from o0 to o1 and getting darker. */
function tunnel(f, g, o0, o1, s, floor = s, rings = 1, back = null) {
  const l = shape(g, 12), cx = (g.x0 + g.x1) / 2, ch = (g.h0 + g.h1) / 2;
  for (let r = 0; r < rings; r++) {
    const a = o0 + (o1 - o0) * r / rings, b = o0 + (o1 - o0) * (r + 1) / rings, k = rings > 1 ? 0.62 * 0.62 ** r : 0.85;
    l.forEach((p, i) => { const q = l[(i + 1) % l.length], down = i === l.length - 1; f.quad([...p, a], [...q, a], [...q, b], [...p, b], shade(down ? floor : s, k), [cx - (p[0] + q[0]) / 2, ch - (p[1] + q[1]) / 2, 0]); });
  }
  if (back) f.plate(l, o1, back);
}
function knob(f, x, h, o, s = BRASS) { disc(f, x, h, 0.028, o + 0.006, 0.006, s, 10); tube(f, [[x, h, o], [x, h, o + 0.04]], 0.01, s, 5); ball(f, x, h, o + 0.055, 0.026, s, 8); }
function pull(f, x, h0, h1, o, s = STEEL, r = 0.014) {
  tube(f, [[x, h0, o + 0.06], [x, h1, o + 0.06]], r, s, 6);
  for (const h of [h0 + 0.08, h1 - 0.08]) tube(f, [[x, h, o], [x, h, o + 0.06]], r * 0.7, s, 5);
}
function lever(f, x, h, o, way, s = STEEL) { f.box(x - 0.02, x + 0.02, h - 0.1, h + 0.08, o, o + 0.008, s); tube(f, [[x, h, o], [x, h, o + 0.05], [x + way * 0.12, h, o + 0.05]], 0.009, s, 5); disc(f, x, h - 0.065, 0.007, o + 0.0095, 0, DARK, 6); }
function knocker(f, x, h, o, s = BRASS) { disc(f, x, h, 0.035, o + 0.012, 0.012, s, 10); tube(f, arc(0, 0, 0.052, Math.PI * 0.5, Math.PI * 2.5, 12).map(([a, b]) => [x + a, h - 0.05 + b, o + 0.024]), 0.008, s, 5); ball(f, x, h - 0.1, o + 0.022, 0.014, s, 6); }
function slot(f, x, h, o, s = BRASS) { bevel(f, x - 0.12, x + 0.12, h - 0.035, h + 0.035, o, o + 0.008, 0.008, s); flat(f, x - 0.085, x + 0.085, h - 0.008, h + 0.008, o + 0.0095, DARK); }
/** Forged iron before a pane: uprights, two belts, scrolls in the middle. */
function ironwork(f, x0, x1, h0, h1, o, s, rich = true) {
  const w = x1 - x0, t = h1 - h0, n = Math.max(2, Math.round(w / 0.11)), step = w / n;
  if (w < 0.08 || t < 0.08) return;
  if (s.way === 'level') { const k = Math.max(2, Math.round(t / 0.17)); for (let i = 0; i <= k; i++) f.box(x0, x1, h0 + (t - 0.016) * i / k, h0 + (t - 0.016) * i / k + 0.016, o, o + 0.016, s, 'lr'); return; }
  if (s.way === 'crossed') {   // square fields, each with a cross and a boss
    const k = Math.max(1, Math.round(t / Math.max(0.5, Math.min(1, w)))), d = t / k;
    for (let i = 0; i < k; i++) { const a = h0 + i * d, b = a + d, m = [(x0 + x1) / 2, (a + b) / 2]; strip(f, [[x0, a], [x1, b]], 0.016, o, 0.01, s); strip(f, [[x0, b], [x1, a]], 0.016, o, 0.01, s); f.box(m[0] - 0.035, m[0] + 0.035, m[1] - 0.035, m[1] + 0.035, o, o + 0.02, s); if (i) f.box(x0, x1, a - 0.03, a + 0.03, o, o + 0.02, s, 'lr'); }
    return;
  }
  for (let i = 1; i < n; i++) f.box(x0 + i * step - 0.006, x0 + i * step + 0.006, h0, h1, o, o + 0.014, s, 'tb');
  if (t < 0.45) return;
  for (const h of [h0 + Math.min(0.16, t * 0.14), h1 - Math.min(0.16, t * 0.14)]) f.box(x0, x1, h - 0.007, h + 0.007, o, o + 0.018, s, 'lr');
  if (!rich || s.bare) return;
  const m = (x0 + x1) / 2, c = (h0 + h1) / 2, a = Math.min(0.3, t * 0.2), b = Math.min(w * 0.42, 0.2);
  for (const k of [-1, 1]) { scroll(f, m + k * b * 0.5, c, b * k * 0.95, a, o + 0.014, s); scroll(f, m + k * b * 0.5, c, b * k * 0.95, -a, o + 0.014, s); }
  strip(f, [[m, c - a * 1.25], [m, c + a * 1.25]], 0.02, o + 0.014, 0.012, s); disc(f, m, c, 0.035, o + 0.032, 0.016, s, 8);
}
/** Leaves, a rosette and scrolls carved on a panel. */
function carving(f, x0, x1, h0, h1, o, s) {
  const m = (x0 + x1) / 2, c = (h0 + h1) / 2, r = Math.min(x1 - x0, h1 - h0) * 0.2, t = (h1 - h0) / 2, light = shade(s, 1.08);
  if (r < 0.03) return;
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, u = [Math.cos(a), Math.sin(a)], tip = [m + u[0] * r, c + u[1] * r, o], mid = [m + u[0] * r * 0.55, c + u[1] * r * 0.55, o + 0.02], side = (k) => [m + u[0] * r * 0.5 - u[1] * r * 0.24 * k, c + u[1] * r * 0.5 + u[0] * r * 0.24 * k, o];
    for (const k of [-1, 1]) { f.tri(tip, mid, side(k), light, [0, 0, 1]); f.tri([m, c, o + 0.008], side(k), mid, light, [0, 0, 1]); }
  }
  ball(f, m, c, o + 0.006, r * 0.2, light, 6);
  if (t > r * 2.1) for (const v of [-1, 1]) {
    for (const k of [-1, 1]) scroll(f, m + k * r * 0.55, c + v * r * 1.15, r * 1.0 * k, v * Math.min(t - r * 1.3, r * 2.2), o, light, 0.02);
    strip(f, [[m, c + v * r * 1.05], [m, c + v * Math.min(t * 0.94, r * 3.2)]], 0.024, o, 0.014, light);
  }
}
function step(f, g, D, s = STONE) {   // a worn threshold, or steps up to a higher door
  const n = g.h0 > 0.12 && g.h0 < 1 ? Math.ceil(g.h0 / 0.18) : 0;
  for (let i = 0; i < n; i++) f.box(g.x0 - 0.05, g.x1 + 0.05, g.h0 * i / n - (i ? 0 : 0.1), g.h0 * (i + 1) / n, 0, (n - i) * 0.28 - 0.1, s);
  f.box(g.x0, g.x1, g.h0 - 0.05, g.h0 + 0.045, D - 0.02, n ? 0.02 : 0.035, s, n ? 'l r' : '');
  return g.h0 + 0.045;
}
/** The bell board beside a door, where the wall is free. */
function intercom(f, c, g, old) {
  if (c.extras.some((e) => e.type === 'plaque' && e.x1 - e.x0 < 0.3 && e.h0 > 0.8 && e.h1 < 1.9 && e.x1 > g.x0 - 0.8 && e.x0 < g.x1 + 0.8)) return;   // the describer has put it
  const w = (g.surround?.style && g.surround.style !== 'none' ? (g.surround.w || 0.15) * 1.6 : 0) + 0.1, side = (q) => (q.surround?.style && q.surround.style !== 'none' ? (q.surround.w || 0.15) * 1.7 : 0), busy = [...c.ground.filter((q) => q !== g).map((q) => ({ x0: q.x0 - side(q), x1: q.x1 + side(q), h0: q.h0, h1: q.h1 })), ...c.extras.filter((e) => e.x1), ...c.trims.filter((t) => t.type === 'pilaster')];
  const x = [g.x1 + w, g.x0 - w - 0.13].find((x) => x > c.x0 + 0.05 && x + 0.13 < c.x1 - 0.05 && busy.every((q) => x + 0.16 < q.x0 || x - 0.03 > q.x1 || (q.h0 ?? 0) > 1.7 || (q.h1 ?? 9) < 1.2));
  if (x === undefined) return;
  const h = 1.28, o = c.outAt(x, h), s = old ? BRASS : STEEL;
  f.box(x, x + 0.13, h, h + 0.3, o, o + 0.014, s, 'k');
  for (let i = 0; i < 4; i++) flat(f, x + 0.03, x + 0.1, h + 0.232 + i * 0.012, h + 0.237 + i * 0.012, o + 0.0155, DARK);
  for (let i = 0; i < 10; i++) { const a = x + 0.02 + (i % 2) * 0.048, b = h + 0.022 + (i >> 1) * 0.04; f.box(a, a + 0.04, b, b + 0.026, o + 0.014, o + 0.018, i % 2 ? WHITE : shade(WHITE, 0.93), 'k'); }
}

// ------------------------------------------------ doors
/** One panelled leaf; `rows` are [from, to, kind] in shares of its height. */
function woodLeaf(f, x0, x1, h0, h1, o, s, rows, iron, seed, room, cols = 1, sort = 0) {
  const st = Math.min(0.1, (x1 - x0) * 0.17), T = h1 - h0, face = o + 0.045, deep = o + 0.018, dark = shade(s, 0.86);
  for (const [a, b, kind] of rows) for (let c = 0; c < cols; c++) {
    const w = (x1 - x0 - st) / cols, p = x0 + st + c * w, q = p + w - st, u = h0 + T * a, v = h0 + T * b;
    if (c) flat(f, p - st, p, u, v, face, s);
    bevel(f, p - 0.012, q + 0.012, u - 0.012, v + 0.012, face, face + 0.012, 0.01, s, false);   // the bolection, up and down again
    bevel(f, p - 0.002, q + 0.002, u - 0.002, v + 0.002, face + 0.012, deep, 0.022, s, false);
    if (kind === 'glass' || kind === 'iron') { f.glass(p, q, u, v, deep - 0.002, sort, seed, room); if (kind === 'iron') ironwork(f, p + 0.02, q - 0.02, u + 0.02, v - 0.02, deep + 0.004, iron); continue; }
    flat(f, p, q, u, v, deep, dark);
    if (kind === 'stepped') {   // a moulding whose corners step inward round a ring
      const g = Math.min(0.05, (q - p) * 0.1), n = Math.min(0.09, (q - p) * 0.17), a = p + g, b2 = q - g, lo = u + g, hi = v - g, line = [[a + n, lo], [b2 - n, lo], [b2 - n, lo + n], [b2, lo + n], [b2, hi - n], [b2 - n, hi - n], [b2 - n, hi], [a + n, hi], [a + n, hi - n], [a, hi - n], [a, lo + n], [a + n, lo + n], [a + n, lo]];
      strip(f, line, 0.02, deep + 0.001, 0.012, s); for (const [x, h] of [[a + n * 0.42, lo + n * 0.42], [b2 - n * 0.42, lo + n * 0.42], [b2 - n * 0.42, hi - n * 0.42], [a + n * 0.42, hi - n * 0.42]]) strip(f, arc(x, h, n * 0.3, 0, Math.PI * 2, 8), 0.012, deep + 0.001, 0.01, s);
      continue;
    }
    if (kind === 'louvre') { for (let h = u + 0.03; h < v - 0.04; h += 0.05) f.quad([p + 0.02, h, deep + 0.022], [q - 0.02, h, deep + 0.022], [q - 0.02, h + 0.045, deep], [p + 0.02, h + 0.045, deep], s, [0, 0, 1]); continue; }
    const e = Math.min(0.045, (q - p) * 0.12);
    bevel(f, p + e, q - e, u + e, v - e, deep, deep + 0.018, Math.min(0.04, (q - p) * 0.14), s);
    if (kind === 'carved') carving(f, p + e, q - e, u + e, v - e, deep + 0.018, s);
  }
  flat(f, x0, x0 + st, h0, h1, face, s); flat(f, x1 - st, x1, h0, h1, face, s);
  for (let i = 0; i <= rows.length; i++) flat(f, x0 + st, x1 - st, i ? h0 + T * rows[i - 1][1] : h0, i < rows.length ? h0 + T * rows[i][0] : h1, face, lying(s));
  for (const x of [x0, x1]) f.quad([x, h0, o], [x, h1, o], [x, h1, face], [x, h0, face], s, [x === x0 ? -1 : 1, 0, 0]);
  return face;
}
function plankLeaf(f, x0, x1, h0, h1, o, s, i, nails = true) {
  const n = Math.max(3, Math.round((x1 - x0) / 0.15)), w = (x1 - x0) / n;
  flat(f, x0, x1, h0, h1, o + 0.02, shade(s, 0.4));
  for (let k = 0; k < n; k++) { const d = f.dice(x0, k, i); f.box(x0 + k * w + 0.004, x0 + (k + 1) * w - 0.004, h0 + d * 0.012, h1, o + 0.02, o + 0.04 + d * 0.005, shade(s, 0.88 + 0.24 * d), 'tb'); }
  if (nails) for (const h of [h0 + (h1 - h0) * 0.14, h0 + (h1 - h0) * 0.82]) {   // strap hinges
    f.box(x0 + 0.02, x1 - 0.06, h - 0.022, h + 0.022, o + 0.04, o + 0.052, IRON);
    for (let k = 0; k < n; k++) ball(f, x0 + (k + 0.5) * w, h, o + 0.052, 0.011, IRON, 5);
  }
  return o + 0.045;
}
function glassLeaf(f, x0, x1, h0, h1, o, s, kind, seed, room, { w = 0.055, kick = 0.12, iron = null, handle = 'bar', way = 1, fit = STEEL } = {}) {
  frame(f, x0, x1, h0, h1, w, o, o + 0.045, s, kick);
  f.glass(x0 + w, x1 - w, h0 + kick, h1 - w, o + 0.018, kind, seed, room);
  if (iron) ironwork(f, x0 + w, x1 - w, h0 + kick, h1 - w, o + 0.024, iron);
  const x = way > 0 ? x1 - w / 2 - 0.005 : x0 + w / 2 + 0.005;
  if (handle === 'bar') pull(f, x, h0 + 0.75, Math.min(h1 - 0.25, h0 + 1.55), o + 0.045, fit);
  else if (handle === 'long') pull(f, x, h0 + 0.3, h1 - 0.2, o + 0.045, fit, 0.018);
  else if (handle) lever(f, x, h0 + 1.02, o + 0.045, -way, fit);
}
/** The light above a door: a pane, and iron in it when the door is old. */
function fan(f, g, h, o, s, iron, kind, seed, room, w = 0.06) {
  f.box(g.x0, g.x1, h - 0.05, h + 0.05, o, o + 0.075, s, 'lr'); f.box(g.x0, g.x1, h + 0.05, h + 0.075, o, o + 0.095, s, 'lr');
  f.glass(g.x0, g.x1, h + 0.05, g.h1, o + 0.012, kind, seed, room);
  const top = { ...g, h0: h + 0.05 }, m = (g.x0 + g.x1) / 2;
  around(f, top, -w, 0, o + 0.05, 0.04, s);
  if (!iron) return;
  if (iron.bare) { const a = g.x0 + w, b = g.x1 - w, n = Math.max(2, Math.round((b - a) / 0.11)); for (let i = 1; i < n; i++) { const x = a + (b - a) * i / n; f.box(x - 0.006, x + 0.006, h + 0.075, headAt(g, x) - w * 0.5, o + 0.02, o + 0.034, iron, 'tb'); } return; }
  const lift = h + 0.075, R = Math.min((g.x1 - g.x0) / 2 - w, g.h1 - w - lift), O = o + 0.026;
  if (g.head === 'round' && g.h1 - lift > (g.x1 - g.x0) * 0.32) {   // spokes and arches, as over the doors of the Rambla
    const X = (g.x1 - g.x0) / 2 - w, H = g.h1 - w - lift, at = (a, k) => [m + Math.cos(a) * X * k, lift + Math.sin(a) * H * k], N = 11;
    for (let i = 1; i < N; i++) { const a = Math.PI * i / N; strip(f, [at(a, 0.24), at(a, 1)], 0.013, O, 0.01, iron); }
    for (const k of [0.24, 0.72]) strip(f, Array.from({ length: 15 }, (_, i) => at(Math.PI * i / 14, k)), 0.018, O + 0.003, 0.012, iron);
    for (let i = 0; i < N; i++) { const [x, y] = at(Math.PI * (i + 0.5) / N, 0.85), r = R * 0.075; strip(f, arc(x, y, r, 0, Math.PI * 2, 8), 0.011, O + 0.002, 0.009, iron); }
    return;
  }
  const x0 = g.x0 + w, x1 = g.x1 - w, t = g.h1 - w - lift, n = Math.max(2, Math.round((x1 - x0) / Math.max(0.24, t * 0.7))), d = (x1 - x0) / n;
  if (t < 0.1) return;
  for (let i = 0; i < n; i++) {
    const c = x0 + (i + 0.5) * d;
    if (i) f.box(x0 + i * d - 0.006, x0 + i * d + 0.006, lift, g.h1 - w, O - 0.006, O + 0.01, iron, 'tb');
    for (const k of [-1, 1]) scroll(f, c + k * d * 0.24, lift + t * 0.06, k * d * 0.42, t * 0.86, O, iron, 0.013);
  }
}
const lying = (s) => ({ ...s, turn: 1 });   // the grain of a rail runs along it
const seedOf = (f, g) => shopSeed(LIKE[roomOf(g.inside)] || g.inside || 'office', f.dice(g.x0, 61));
const hall = (g) => [g.x0 - 0.9, g.x1 + 0.9, 0, Math.max(2.8, g.h1 + 0.2)];

const ANTIQUE = /knocker|\bstuds?\b|studded|strap hinge|iron ring|(two|three|four|six|eight) panels|small panels|stepped panels/, OLD_IRON = /old iron (and glass )?(double )?door|scrolled iron/;
function stud(f, x, h, o, r, s) { const c = [x, h, o + r * 0.8], C = [[x - r, h, o], [x, h - r, o], [x + r, h, o], [x, h + r, o]]; C.forEach((p, i) => f.tri(p, C[(i + 1) % 4], c, s, [0, 0, 1])); }
/** An iron ring on its plate. */
function ring(f, x, h, o, s = IRON, r = 0.062) { disc(f, x, h, r * 0.72, o + 0.01, 0.01, s, 8); ball(f, x, h, o + 0.016, r * 0.34, s, 6); tube(f, arc(0, 0, r, Math.PI * 0.5, Math.PI * 2.5, 12).map(([a, b]) => [x + a, h - r * 0.9 + b, o + 0.026]), r * 0.15, s, 5); }
/** A forged strap from the hinge side at x, running `long` towards `way`, ending in a spear. */
function strap(f, x, h, o, long, way, s = IRON) {
  const w = 0.026, at = (u, v) => [x + way * u, h + v], line = [at(0, -w), at(long * 0.8, -w * 0.62), at(long * 0.84, -w * 1.7), at(long, 0), at(long * 0.84, w * 1.7), at(long * 0.8, w * 0.62), at(0, w)];
  f.plate(way > 0 ? line : line.reverse(), o + 0.008, s, 0.008); for (const u of [0.1, 0.36, 0.62]) stud(f, x + way * long * u, h, o + 0.008, 0.013, s); tube(f, [[x, h - 0.05, o + 0.008], [x, h + 0.05, o + 0.008]], 0.014, s, 6);
}
/** One leaf of an old wooden door; its ironwork is what the words name. `way`: where the lock is. */
function oldLeaf(f, x0, x1, h0, h1, o, s, st, way, main, i) {
  const T = h1 - h0, w = x1 - x0, plank = has(st, 'plank'), n = { two: 2, three: 3, four: 4, six: 6, eight: 8 }[st.match(/(two|three|four|six|eight) panels/)?.[1]] || (has(st, 'small panels') ? 8 : has(st, 'stepped') ? 2 : 3), cols = n > 4 ? 2 : 1, k = Math.ceil(n / cols), kind = has(st, 'stepped') ? 'stepped' : 'panel', g = Math.min(0.045, 0.1 / T);
  const cuts = plank ? [] : k === 2 ? [0.03, has(st, 'low panel') ? 0.3 : 0.6, 0.97] : k === 3 ? [0.03, 0.26, 0.5, 0.97] : Array.from({ length: k + 1 }, (_, j) => 0.03 + 0.94 * j / k), rows = cuts.slice(1).map((b, j) => [cuts[j] + (j ? g / 2 : 0), b - (j < k - 1 ? g / 2 : 0), kind]);
  const u = plank ? plankLeaf(f, x0, x1, h0, h1, o, s, i, false) : woodLeaf(f, x0, x1, h0, h1, o, s, rows, IRON, 0, null, cols), hinge = way > 0 ? x0 : x1, hx = way > 0 ? x1 - 0.055 : x0 + 0.055, brass = has(st, 'brass') ? BRASS : IRON;
  if (/\bstuds?\b|studded/.test(st)) {
    const r = 0.014, line = (a, b, c, d) => { const m = Math.max(1, Math.round(Math.hypot(c - a, d - b) / 0.115)); for (let j = 0; j <= m; j++) stud(f, a + (c - a) * j / m, b + (d - b) * j / m, u, r, IRON); };
    if (plank) for (let h = h0 + 0.12; h < h1 - 0.05; h += Math.max(0.24, T / 9)) line(x0 + 0.06, h, x1 - 0.06, h);
    else { for (const c of cuts) { const h = h0 + T * Math.min(0.985, Math.max(0.014, c)); line(x0 + 0.05, h, x1 - 0.05, h); } for (const x of [x0 + 0.045, x1 - 0.045]) line(x, h0 + 0.12, x, h1 - 0.12); }
  }
  if (has(st, 'strap hinge')) for (const h of T > 2.5 ? [0.12, 0.5, 0.86] : [0.14, 0.84]) strap(f, hinge, h0 + T * h, u, w * 0.72, way);
  if (/knocker|iron ring/.test(st)) ring(f, (x0 + x1) / 2, h0 + Math.min(1.45, T * 0.56), u - (plank ? 0 : k < 4 ? 0.012 : -0.002), brass);
  if (main) { f.box(hx - 0.022, hx + 0.022, h0 + 0.94, h0 + 1.1, u, u + 0.006, brass); disc(f, hx, h0 + 0.975, 0.008, u + 0.0075, 0, DARK, 6); if (!has(st, 'no knob')) knob(f, hx, h0 + 1.06, u + 0.004, brass); if (has(st, 'letter slot')) slot(f, (x0 + x1) / 2, h0 + 1.0, u - 0.012, brass); }
  if (has(st, 'kick plate')) f.box(x0 + 0.02, x1 - 0.02, h0 + 0.012, h0 + 0.12, u, u + 0.004, brass, 'k');
  return u;
}
/** One leaf of an old iron door: a riveted sheet below, above it dark glass behind bars and scrolls. */
function ironLeaf(f, x0, x1, h0, h1, o, s, st, kind, seed, room, way, main) {
  const T = h1 - h0, w = 0.055, sheet = h0 + (has(st, 'to the ground') ? w : T * 0.34), a = x0 + w, b = x1 - w, z = o + 0.034, brass = has(st, 'brass') ? BRASS : IRON;
  frame(f, x0, x1, h0, h1, w, o, o + 0.045, s, w); f.glass(a, b, sheet, h1 - w, o + 0.012, kind, seed, room);
  if (sheet > h0 + 0.2) { f.box(a, b, h0 + w, sheet, o, o + 0.02, s, 'lrtb'); bevel(f, a + 0.05, b - 0.05, h0 + w + 0.05, sheet - 0.06, o + 0.02, o + 0.036, 0.016, s); if (has(st, 'scroll')) carving(f, a + 0.09, b - 0.09, h0 + w + 0.09, sheet - 0.1, o + 0.037, s); f.box(a, b, sheet - 0.025, sheet + 0.025, o, o + 0.052, s, 'lr'); }
  const top = h1 - w, H = top - sheet - 0.025, W = b - a, n = Math.max(2, Math.round(W / 0.12)), low_ = sheet + 0.025;
  for (let i = 1; i < n; i++) f.box(a + W * i / n - 0.006, a + W * i / n + 0.006, low_, top, z - 0.008, z + 0.006, s, 'tb');
  if (has(st, 'scroll')) {
    const band = Math.min(0.26, H * 0.17); for (const h of [low_ + band, top - band]) f.box(a, b, h - 0.008, h + 0.008, z - 0.008, z + 0.012, s, 'lr');
    const m = Math.max(1, Math.round(W / 0.34)), d = W / m; for (let i = 0; i < m; i++) for (const k of [-1, 1]) for (const [h, v] of [[low_ + 0.01, 1], [top - 0.01, -1]]) scroll(f, a + (i + 0.5) * d + k * d * 0.24, h, k * d * 0.42, v * (band - 0.02), z + 0.006, s, 0.016);
    const c = low_ + H / 2, q = Math.min(H * 0.26, 0.42), x = (a + b) / 2, l = Math.min(W * 0.42, 0.24); for (const k of [-1, 1]) for (const v of [-1, 1]) { scroll(f, x + k * l * 0.52, c, k * l, v * q, z + 0.006, s, 0.018); scroll(f, x + k * l * 0.3, c + v * q * 0.5, -k * l * 0.5, v * q * 0.45, z + 0.006, s, 0.014); }
    disc(f, x, c, 0.04, z + 0.022, 0.016, s, 8); for (const k of [-1, 1]) strip(f, arc(x, c + k * q * 1.12, 0.05, 0, Math.PI * 2, 10), 0.014, z + 0.006, 0.012, s);
  }
  const hx = way > 0 ? x1 - w / 2 : x0 + w / 2; if (main) { f.box(hx - 0.022, hx + 0.022, h0 + T * 0.4, h0 + T * 0.4 + 0.16, o + 0.045, o + 0.051, brass); knob(f, hx, h0 + T * 0.4 + 0.1, o + 0.05, brass); }
}

/** An open house door: its leaves folded back against the walls of a small hall, a glazed inner door or stairs at the end. */
function zaguan(f, c, g, D, st, s, foot, iron, fit, seed) {
  const deep = number(st, /(\d+\.?\d*) ?m deep/) || 2.4, Z = D - deep, wall = S('stucco_smooth', 216, 206, 186), tile = S('granite', 150, 142, 130), spring = Math.min(springOf(g), g.h1), n = g.leaves || (g.x1 - g.x0 > 1.15 ? 2 : 1), lw = (g.x1 - g.x0) / n, top = Math.min(spring, foot + Math.max(2.1, (g.h1 - foot) * 0.8)), m = (g.x0 + g.x1) / 2, room = { ...g, h0: foot };
  tunnel(f, room, D, Z, wall, tile, 2, shade(wall, 0.3));
  const rows = top - foot > 2.6 ? [[0.035, 0.17, 'panel'], [0.2, 0.36, 'panel'], [0.4, 0.72, 'panel'], [0.755, 0.965, 'panel']] : [[0.045, 0.24, 'panel'], [0.28, 0.43, 'panel'], [0.49, 0.95, 'panel']], half = has(st, 'half open', 'one leaf');
  const leaf = (q, a, b, i) => ANTIQUE.test(st) ? oldLeaf(q, a, b, foot, top, 0.005, s, st, i ? -1 : 1, i === 1, i) : has(st, 'plank') ? plankLeaf(q, a, b, foot, top, 0.005, s, i) : /^metal/.test(s.m) ? glassLeaf(q, a, b, foot, top, 0.005, s, 0, seed, hall(g), { handle: null }) : woodLeaf(q, a, b, foot, top, 0.005, s, rows, iron, seed, hall(g));
  leaf(aside(f, g.x0, D, 1), 0.01, lw, 0);
  if (n > 1 && !half) leaf(aside(f, g.x1, D - lw, -1), 0, lw - 0.01, 1);
  if (n > 1 && half) { const q = Object.create(f); q.left = [f.left[0] + f.O[0] * D, f.left[1] + f.O[1] * D]; leaf(q, m, g.x1 - 0.005, 1); knob(f, m + 0.06, foot + 1.05, D + 0.05, fit); }
  let floor = foot, end = Z;
  if (has(st, 'stair', 'steps')) for (let i = 0; i < 7; i++) f.box(g.x0, g.x1, foot, foot + 0.18 * (i + 1), Z, Z + 0.28 * (6 - i) + 0.02, shade(tile, 0.62 - i * 0.05), 'lrb');
  else {   // the inner door: glass in a wooden frame, with a pane over it
    const hh = Math.min(foot + 2.15, spring - 0.25), k = Math.max(1, Math.round((g.x1 - g.x0) / 0.8)), d = (g.x1 - g.x0) / k, dim = shade(/^wood/.test(s.m) ? s : S('wood_varnished', 104, 70, 44), 0.6); floor += 0.16; end += 0.03;
    f.box(g.x0, g.x1, foot, floor, Z, Z + 0.5, shade(tile, 0.6), 'lrb');
    for (let i = 0; i < k; i++) glassLeaf(f, g.x0 + i * d, g.x0 + (i + 1) * d, floor, hh, end, dim, 0, seed, hall(g), { w: 0.07, kick: 0.5, handle: i ? null : 'lever' });
    f.box(g.x0, g.x1, hh, hh + 0.07, end, end + 0.06, dim, 'lr'); f.plate(opening({ ...g, h0: hh + 0.07 }, 12), end + 0.01, S('panel', 92, 98, 100));
  }
  if (!has(st, 'no bell') && (!ANTIQUE.test(st) || /\bbell/.test(st))) intercom(f, c, g, true);
}
function door(f, c, g, D) {
  const st = low(g.style), wooden = /^wood/.test(g.skin?.m || '') || (!g.skin && !has(st, 'glass', 'metal', 'steel')) || has(st, 'wood', 'carved', 'plank'), old = has(st, 'old', 'carved', 'iron', 'fanlight', 'scroll', '19th') || (wooden && !has(st, 'modern', 'plain')), glazed = /glass|glaz|\bpanes?\b/.test(st), grille = has(st, 'iron', 'grille', 'bars', 'forged');
  // "dark glass" and "plain bars" mean just that: no curtains, scrolls or bells, unless the words name them.
  const strict = /dark (\w+ ){0,3}glass|glass, dark|(plain|upright|horizontal|level|crossed) (iron |metal )?(bars|grille)/.test(st), above = /(fanlight|light above)[^,]*(scroll|ornate|fan-shaped)|fan-shaped[^,]*fanlight|scrolls? (in|of) the fanlight/.test(st), scrolls = /scroll|ornate|wrought|forged|carved/.test(st.replace(/(fanlight|light above)[^,]*/g, '')), barred = has(st, 'bars', 'grille');
  const curtained = /curtain/.test(st) && !/no curtain/.test(st), flush = has(st, 'flush') || (/\bplain\b/.test(st) && !glazed && !barred), rich = strict ? /scroll|ornate/.test(st.replace(/(fanlight|light above)[^,]*/g, '')) : scrolls || wooden;
  const s = skin(g.skin, wooden ? 'wood_varnished' : 'metal_painted', wooden ? [104, 64, 38] : [44, 44, 46]), rod = has(st, 'gilt', 'gold') && !wooden ? BRASS : barred && has(st, 'white bars', 'grey bars') ? WHITE : IRON, iron = { ...rod, bare: !rich, way: /(horizontal|level) (iron |metal )?bars/.test(st) ? 'level' : /crossed (iron |metal )?bars/.test(st) ? 'crossed' : null }, arch = { ...rod, bare: !(above || rich || (old && !strict)) }, fit = has(st, 'gilt', 'gold', 'brass') || old ? BRASS : STEEL;
  const seed = f.dice(g.x0, 11), dim = !curtained && (strict || OLD_IRON.test(st) || !g.inside || g.inside === 'dark'), kind = curtained ? 0 : 1, seen = !kind ? seed * 40 : dim ? shopSeed('dark', seed) : seedOf(f, g), room = hall(g);
  const foot = step(f, g, D, skin(has(st, 'marble') ? { m: 'marble', t: [206, 200, 190] } : null, 'concrete', STONE.t)), spring = springOf(g), arched = spring < g.h1 - 0.02, o = D + 0.002;
  if (has(st, 'zaguan', 'zaguán', 'entrance hall', 'open hall')) { zaguan(f, c, g, D, st, s, foot, iron, fit, seed * 40); return; }
  let top = g.h1, light = +g.fanlight || 0;
  const oldIron = OLD_IRON.test(st) && !wooden, antique = ANTIQUE.test(st) && !oldIron && !flush;
  if (!light && has(st, 'fanlight', 'light above', 'top pane', 'transom')) light = arched ? Math.max(g.h1 - spring, 0.42) : Math.min(0.55, (g.h1 - g.h0) * 0.2);
  if (!light && arched && g.h1 - g.h0 > 2.6 && !has(st, 'full height', 'to the top')) light = g.h1 - spring;
  if (light) top = Math.max(foot + 1.6, g.h1 - light);
  const w = wooden ? 0.075 : 0.05, x0 = g.x0 + w, x1 = g.x1 - w, wide = x1 - x0;
  if (light) { fan(f, g, top, o, s, above || (old || grille) && !(strict && !barred) ? (oldIron ? { ...arch, bare: !has(st, 'scroll') } : arch) : null, kind, seen, room, w); f.box(g.x0, x0, foot, top - 0.05, o, o + 0.065, s, 'ltb'); f.box(x1, g.x1, foot, top - 0.05, o, o + 0.065, s, 'rtb'); top -= 0.05; }
  else { around(f, { ...g, h0: foot }, -w, 0, o + 0.065, 0.065, s); if (!arched) top -= w; }
  flat(f, g.x0, g.x1, foot, top, D + 0.001, DARK);
  let a = x0, b = x1;
  if (has(st, 'side pane', 'side light', 'side panel', 'side and', 'framed frosted pane', 'pane at the') && wide > 1.3) {
    const both = !/pane at the (left|right)/.test(st), lw = Math.min(0.6, wide * (both ? 0.2 : 0.36)), which = both ? [0, 1] : [sideOf(st, 'pane', 1)];
    for (const k of which) { const p = k ? b - lw : a, q = k ? b : a + lw; glassLeaf(f, p, q, foot, top, o, s, kind, seen, room, { handle: null, kick: 0.08 }); if (has(st, 'frosted')) flat(f, p + 0.055, q - 0.055, foot + 0.08, top - 0.055, o + 0.021, S('panel', 176, 188, 186)); if (k) b -= lw; else a += lw; }
  }
  const n = g.leaves || (has(st, 'double', 'two leaves') || b - a > 1.25 ? 2 : 1), lw = (b - a) / n, T = top - foot;
  for (let i = 0; i < n; i++) {
    const p = a + i * lw + 0.003, q = p + lw - 0.006, way = n > 1 ? (i % 2 ? -1 : 1) : f.dice(g.x0, 3) < 0.5 ? 1 : -1, hx = way > 0 ? q - 0.05 : p + 0.05, main = n === 1 || i % 2 === 1;
    if (oldIron) { ironLeaf(f, p, q, foot, top, o, s, st, kind, seen, room, way, main); continue; }
    if (antique) { oldLeaf(f, p, q, foot, top, o, s, st, way, main, i); if (n > 1 && i % 2 === 0) f.box(q - 0.022, q + 0.028, foot, top, o + 0.04, o + 0.06, s, 'tb'); continue; }
    if (wooden && !flush) {
      if (has(st, 'plank')) { const u = plankLeaf(f, p, q, foot, top, o, s, i); if (main) { knob(f, hx, foot + 1.02, u, IRON); knocker(f, hx, foot + 1.4, u, IRON); } continue; }
      const k = grille ? 'iron' : 'glass', plain = has(st, 'carved') ? 'carved' : 'panel', tall = T > 2.6;
      const rows = glazed || grille ? (has(st, 'tall') ? [[0.05, 0.2, 'panel'], [0.24, 0.95, k]] : tall ? [[0.04, 0.2, plain], [0.235, 0.68, k], [0.715, 0.96, plain]] : [[0.05, 0.3, plain], [0.35, 0.94, k]])
        : tall ? [[0.035, 0.17, 'panel'], [0.2, 0.36, plain], [0.4, 0.72, plain], [0.755, 0.965, plain]] : [[0.045, 0.24, 'panel'], [0.28, 0.43, 'panel'], [0.49, 0.95, plain]];
      const u = woodLeaf(f, p, q, foot, top, o, s, rows, iron, seen, room, lw > 0.95 ? 2 : 1, kind);
      if (has(st, 'kick') || f.dice(g.x0, 5) < 0.5) f.box(p + 0.02, q - 0.02, foot + 0.012, foot + T * 0.036, u, u + 0.004, fit, 'k');
      if (main) { knob(f, hx, foot + T * (tall ? 0.38 : 0.46), u, fit); if (!glazed && !grille && old) slot(f, (p + q) / 2, foot + T * (tall ? 0.38 : 0.46), u, fit); }
      if (old && !glazed && !grille && plain !== 'carved') knocker(f, (p + q) / 2, foot + Math.min(1.55, T * 0.62), u - 0.009, fit);
      disc(f, hx, foot + T * (tall ? 0.38 : 0.46) - 0.1, 0.014, u + 0.004, 0.004, fit, 8);
    } else if ((glazed || grille || !g.skin || has(st, 'modern')) && !flush) glassLeaf(f, p, q, foot, top, o, s, kind, seen, room, { iron: grille && (barred || has(st, 'forged', 'wrought', 'scroll') || !glazed || !strict) ? iron : null, kick: has(st, 'low panel', 'solid foot') ? T * 0.24 : 0.12, way, fit, handle: has(st, 'long', 'tall gilt', 'tall bar') ? (main ? 'long' : null) : main || n > 1 ? 'bar' : 'lever' });
    else {   // a flush leaf
      f.box(p, q, foot, top, o, o + 0.04, s); lever(f, hx, foot + 1.02, o + 0.04, -way, fit);
      f.box(p + 0.01, q - 0.01, foot + 0.01, foot + 0.17, o + 0.04, o + 0.043, shade(STEEL, 0.9), 'k');
      if (has(st, 'panel')) bevel(f, p + 0.12, q - 0.12, foot + 0.35, top - 0.15, o + 0.04, o + 0.052, 0.012, s);
      for (const h of [foot + 0.25, top - 0.3]) tube(f, [[way > 0 ? p : q, h, o + 0.044], [way > 0 ? p : q, h + 0.1, o + 0.044]], 0.009, STEEL, 5);
    }
    if (n > 1 && i % 2 === 0 && wooden) f.box(q - 0.03, q + 0.036, foot, top, o + 0.04, o + 0.068, s, 'tb');
  }
  if (!has(st, 'no bell') && (!(strict || oldIron || antique) || /\bbell/.test(st)) && !(wooden && has(st, 'plank'))) intercom(f, c, g, old);
}

// ------------------------------------------------ signs
const lines = (t) => String(t ?? '').split(/\n| \| | \/ /).filter(Boolean);
const wide = (words, font) => { const k = inkOf(words, font); return k ? pen.measureText && (dressPen(pen, font), pen.measureText(words).width) : words.length * 34; };
/** Two words of different ink on one line. */
function duo(f, a, b, x0, x1, h0, h1, o, ink, ink2, font) {
  const p = wide(a, font), q = wide(b, font), k = Math.min(h1 - h0, (x1 - x0) * 80 / (p + q + 12)) / 80, m = (h0 + h1) / 2, x = (x0 + x1) / 2 - (p + q + 12) * k / 2, e = 1e-4, free = () => true;
  write(f, a, x - e, x + (p + 12) * k + e, m - 40 * k, m + 40 * k, o, ink, font, free); write(f, b, x + p * k - e, x + (p + q + 12) * k + e, m - 40 * k, m + 40 * k, o, ink2, font, free);
}
/** Letters that stand off the wall: darker copies behind give them their thickness. `t` is that thickness, 0 for paint. They stay within `limit`, else within their box. */
function letters(f, words, x0, x1, h0, h1, o, ink, font, t = 0, lit = false, behind = null, second = null, limit = [x0, x1, h0, h1], grow = false) {
  const L = lines(words), tall = (h1 - h0) / (L.length || 1), ink2 = second?.ink || ink, n = f.turn(0, 0, 1);
  L.forEach((w, i) => {
    const b = h1 - (i + 1) * tall, two = second?.text && i === L.length - 1, own = grow && Array.isArray(limit) ? [limit[0], limit[1], limit[3] - (limit[3] - limit[2]) * (i + 0.96) / L.length, limit[3] - (limit[3] - limit[2]) * (i + 0.04) / L.length] : limit;
    const q = place(two ? w + second.text : w, font || 'sans', [x0, x1, b, b + tall], own, grow), [a0, a1, b0, b1] = q.box;
    const put_ = (e, dx, dh, at, c, c2 = c) => (two ? duo(f, w, second.text, a0 - e + dx, a1 + e + dx, b0 - e + dh, b1 + e + dh, at, c, c2, font) : put(f, q.words, [a0 - e + dx, a1 + e + dx, b0 - e + dh, b1 + e + dh], font || 'sans', c, (x, h) => f.world(x, h, at), n));
    if (t > 0.005) {
      if (lit) put_(tall * 0.03, 0, 0, o + 0.002, ink.map((v) => v * 0.75 + 60), ink2.map((v) => v * 0.75 + 60)); else put_(0, tall * 0.02, -tall * 0.035, o + 0.002, (behind || [120, 116, 108]).map((v) => v * 0.55));
      const m = f.mid ? 1 : Math.min(5, Math.ceil(t / 0.008));
      for (let j = 0; j < m; j++) put_(0, 0, 0, o + 0.004 + (t - 0.004) * j / m, ink.map((v) => v * 0.6), ink2.map((v) => v * 0.6));
    }
    put_(0, 0, 0, o + t + 0.003, ...[ink, ink2].map((c) => (lit ? c.map((v) => v * 1.25) : c)));
  });
}
/** Outline of a board that is no rectangle, `d` metres inside its edge. */
function boardLine(st, { x0, x1, h0, h1, rise }, d = 0, n = 32) {
  const m = (x0 + x1) / 2, a = (x1 - x0) / 2 - d, b = (h1 - h0) / 2 - d;
  if (has(st, 'oval')) return Array.from({ length: n }, (_, i) => [m + Math.cos(i * 2 * Math.PI / n) * a, (h0 + h1) / 2 + Math.sin(i * 2 * Math.PI / n) * b]);
  const k = Math.min(h1 - h0 - 0.02, rise || (h1 - h0) * 0.25), q = n / 2;
  return [[x0 + d, h0 + d], [x1 - d, h0 + d], ...Array.from({ length: q + 1 }, (_, i) => { const u = 1 - 2 * i / q; return [m + a * u, h1 - d - k * u * u]; })];
}
/** A sign from `back` to `o0 + out`; without a board its letters stand on `o0`. */
function sign(f, q, back, o0, behind) {
  const { x0, x1, h0, h1, text, lit } = q, font = fontOf(q), second = q.text2 ? { text: String(q.text2), ink: q.ink2 } : null, out = Math.max(0.015, q.out ?? 0.06), w = x1 - x0, t = h1 - h0, fills = has(low(q.style), 'filling'), edge = Math.min(0.04, t * 0.07, w * 0.07), face = [x0 + edge, x1 - edge, h0 + edge, h1 - edge];
  if (!(w > 0.02 && t > 0.02)) return;
  if (!q.board) {   // the measured box is that of the letters themselves, the picture of a word has air above and below
    const e = t / Math.max(1, lines(text).length) * 0.3;
    if (f.fine || t > 0.25) letters(f, text, x0 - 0.02, x1 + 0.02, h0 - e, h1 + e, o0, q.ink || [240, 240, 236], font, f.fine ? Math.min(0.03, out) : 0, lit, behind, second, [x0 - 0.005, x1 + 0.005, h0 - t * 0.02, h1 + t * 0.02], fills);
    return;
  }
  const s = q.skin?.m ? { ...skin(q.skin), t: q.board } : S(lit ? 'panel' : 'metal_painted', ...q.board), o = o0 + out, ink = q.ink || inkOn(q.board), st = low(q.style);
  if (/\boval\b|(curved|arched) (top|upper|head)/.test(st)) {
    const oval = has(st, 'oval'), k = oval ? 0 : Math.min(t - 0.02, q.rise || t * 0.25), g = Math.min(0.03, t * 0.06), n = lines(text).length || 1, [a, b, u, v] = oval ? [x0 + w * 0.13, x1 - w * 0.13, h0 + t * (n > 1 ? 0.16 : 0.12), h1 - t * (n > 1 ? 0.16 : 0.12)] : [x0 + w * 0.05, x1 - w * 0.05, h0 + t * 0.03, h1 - k * 0.6];
    f.plate(boardLine(st, q, 0, f.fine ? 32 : 12), o, s, f.fine ? o - back : 0);
    if (f.fine && has(st, 'outlined')) f.plate(boardLine(st, q), o + 0.002, S('panel', ...ink), 0, [boardLine(st, q, g)]);
    // The ink's corners stay on the board.
    const m = (x0 + x1) / 2, on = ([p, r, d, up]) => (oval ? [d, up].every((h) => ((r - p) / w) ** 2 + ((2 * h - h0 - h1) / t) ** 2 < 0.86) && p > x0 : p > x0 + edge && r < x1 - edge && d > h0 + edge && up < h1 - edge - k * (Math.max(m - p, r - m) * 2 / w) ** 2);
    if (f.fine) letters(f, text, a, b, u, v, o, ink, font, 0, lit, q.board, second, on); else if (t > 0.25) write(f, lines(text).join(' ') + (q.text2 || ''), a, b, u, v, o + 0.01, ink, font, on);
    return;
  }
  if (!f.fine) { flat(f, x0, x1, h0, h1, o, s); if (t > 0.25) write(f, lines(text).join(' ') + (q.text2 || ''), x0 + w * 0.04, x1 - w * 0.04, h0, h1, o + 0.01, ink, font, face); return; }
  if (lit && t > 0.2) {   // a light box: a pale face in a metal case
    f.box(x0, x1, h0, h1, back, o - 0.012, shade(STEEL, 0.8)); bevel(f, x0, x1, h0, h1, o - 0.012, o, 0.012, STEEL, false); flat(f, x0 + 0.012, x1 - 0.012, h0 + 0.012, h1 - 0.012, o - 0.002, { m: s.m, t: s.t.map((v) => Math.min(255, v * 1.12 + 8)) });
  } else { f.box(x0, x1, h0, h1, back, o, s); if (out > 0.04 && t > 0.3) { f.box(x0 - 0.012, x1 + 0.012, h1, h1 + 0.018, back, o + 0.014, shade(s, 0.8)); if (f.dice(x0, 71) < 0.5) f.box(x0 - 0.006, x1 + 0.006, h0 - 0.012, h0, back, o + 0.008, shade(s, 0.8)); } }
  const n = lines(text).length || 1, air = t / n * (n > 1 ? 0.02 : 0.06) - (t < 0.3 ? t * 0.12 : 0);
  letters(f, text, x0 + w * 0.05, x1 - w * 0.05, h0 + air, h1 - air, o, ink, font, !lit && t > 0.35 && out > 0.05 ? 0.012 : 0, lit, q.board, second, face, fills);
}

// ------------------------------------------------ rooms behind the glass
/** Built rooms: colours of the walls, the end wall and the floor. The other names of `inside` are drawn by the glass itself. */
const ROOMS = {
  food: { wall: [226, 220, 206], back: [214, 206, 190], floor: ['granite', 176, 168, 156] },
  ice: { wall: [186, 222, 216], back: [152, 208, 204], floor: ['granite', 206, 202, 194] },
  bakery: { wall: [226, 206, 174], back: [170, 126, 84], floor: ['wood_varnished', 156, 116, 78] },
  tables: { wall: [206, 190, 166], back: [126, 78, 56], floor: ['wood_varnished', 120, 84, 58] },
  market: { wall: [230, 232, 230], back: [222, 226, 224], floor: ['granite', 198, 198, 194] },
  pharmacy: { wall: [240, 244, 242], back: [226, 240, 232], floor: ['granite', 216, 220, 218] },
  rails: { wall: [232, 228, 220], back: [214, 208, 198], floor: ['wood_varnished', 176, 146, 112] },
  shoes: { wall: [226, 218, 206], back: [204, 190, 172], floor: ['wood_varnished', 146, 112, 82] },
  jewels: { wall: [70, 66, 78], back: [48, 46, 60], floor: ['granite_polished', 92, 88, 92] },
  glasses: { wall: [240, 240, 238], back: [214, 226, 232], floor: ['granite', 204, 206, 206] },
  empty: { wall: [196, 192, 184], back: [186, 182, 172], floor: ['concrete', 150, 146, 138] },
  hair: { wall: [232, 228, 226], back: [206, 196, 200], floor: ['granite', 188, 184, 182] },
};
const NAMES = [[/^food$|^neutral/, 'food'], [/ice ?cream|gelat/, 'ice'], [/baker|pastr|cake/, 'bakery'], [/restaur|caf[eé]|tables/, 'tables'], [/super|grocer/, 'market'], [/pharmac/, 'pharmacy'], [/rails|boutique|fashion/, 'rails'], [/shoe/, 'shoes'], [/jewel/, 'jewels'], [/optic/, 'glasses'], [/empty|to let|vacant/, 'empty'], [/hair|barber/, 'hair']];
const roomOf = (s) => NAMES.find(([k]) => k.test(low(s)))?.[1];
/** The nearest room the glass can draw, for shutters and doors one looks through. */
const LIKE = { food: 'bright', ice: 'bright', bakery: 'food', tables: 'bar', market: 'food', pharmacy: 'chemist', rails: 'clothes', shoes: 'bright', jewels: 'dark', glasses: 'bright', empty: 'dark', hair: 'bright' };
const HUES = { mixed: [[196, 60, 52], [232, 184, 70], [70, 120, 84], [58, 92, 150], [230, 226, 214], [206, 120, 60]], pale: [[236, 236, 230], [206, 222, 214], [222, 214, 196], [190, 206, 220]], bread: [[196, 138, 76], [172, 110, 58], [214, 164, 104], [148, 92, 50]], cream: [[246, 226, 190], [232, 150, 160], [122, 78, 54], [196, 220, 160], [250, 240, 226], [236, 190, 90], [186, 120, 160], [150, 206, 206]], leather: [[40, 36, 36], [120, 76, 48], [196, 170, 140], [170, 48, 46], [226, 222, 214], [60, 74, 104]], cloth: [[40, 44, 58], [206, 196, 180], [150, 62, 56], [96, 112, 98], [226, 222, 214], [70, 70, 74], [186, 150, 100]] };
const lampOf = (k = 1) => S('plain', 430 * k, 420 * k, 390 * k);   // brighter than white: it is lit

/** Things in a row on a board at h, their backs at z: fronts and tops only. */
function row(f, x0, x1, h, z, deep, tall, hues, id, kind = 'box') {
  hues = f.goods || hues; const w = x1 - x0, n = Math.max(1, Math.min(26, Math.round(w / ({ shoe: 0.3, loaf: 0.24, specs: 0.2, bag: 0.45 }[kind] || 0.17)))), d = w / n;
  for (let i = 0; i < n; i++) {
    const e = f.dice(id, i, x0), c = pick(hues, f.dice(id, i >> 1, 7)), a = x0 + i * d + d * 0.08, b = a + d * 0.84, m = (a + b) / 2, k = S('panel', ...mix(c, [200, 194, 184], 0.12)), o = z + deep * 0.92;
    if (e < 0.07) continue;
    if (kind === 'specs') { for (const s of [-1, 1]) f.plate(arc(m + s * d * 0.22, h + tall * 0.4, d * 0.17, 0, Math.PI * 1.67, 5), z + 0.03, S('plain', ...mix(c, [20, 20, 24], 0.6))); f.box(m - d * 0.08, m + d * 0.08, h + tall * 0.42, h + tall * 0.48, z + 0.02, z + 0.03, DARK, 'lrtb'); continue; }
    if (kind === 'shoe') { for (const s of [-1, 1]) { const x = m + s * d * 0.18; f.box(x - 0.04, x + 0.04, h, h + 0.05, z + deep * 0.15, o, k, 'b'); f.box(x - 0.035, x + 0.035, h + 0.05, h + 0.1, z + deep * 0.15, z + deep * 0.5, k, 'b'); } continue; }
    if (kind === 'loaf') { bevel(f, a, b, h, h + tall * (0.35 + 0.2 * e), z + deep * 0.5, o, 0.025, k); continue; }
    const t = tall * (0.5 + 0.42 * e); flat(f, a, b, h, h + t, o, k); f.quad([a, h + t, z], [b, h + t, z], [b, h + t, o], [a, h + t, o], shade(k, 1.1), [0, 1, 0]);
  }
}
/** Shelves against a wall whose face is at z. */
function rack(f, x0, x1, F, z, levels, gap, deep, s, hues, id, kind, from = 0.15) {
  if (x1 - x0 < 0.25) return;
  for (let i = 0; i < levels; i++) { const h = F + from + i * gap; f.box(x0, x1, h - 0.025, h, z, z + deep, s, 'lr'); row(f, x0 + 0.02, x1 - 0.02, h, z, deep, gap - 0.05, hues, id + i * 3.1, kind); }
  for (const x of [x0, x1 - 0.025]) f.box(x, x + 0.025, F, F + from + levels * gap - 0.04, z, z + deep, s, 'b');
}
/** A glazed counter: ice in tubs, or cakes on two boards. */
function vitrine(f, x0, x1, F, z0, z1, what, s, id) {
  const w = x1 - x0, top = F + 1.22, base = F + (what === 'tub' ? 0.82 : 0.42), n = Math.max(1, Math.min(16, Math.round(w / 0.24))), d = w / n;
  f.box(x0, x1, F, base, z0, z1, s); f.box(x0, x1, F, F + 0.08, z1, z1 + 0.004, DARK, 'lrtb');
  if (what === 'tub') for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const c = S('plain', ...pick(f.goods || HUES.cream, f.dice(id, i, j + 40))), a = x0 + i * d + 0.015, b = a + d - 0.03, p = z0 + 0.03 + (z1 - z0 - 0.06) * j / 2, q = p + (z1 - z0) / 2 - 0.05, e = base + 0.05 + 0.03 * f.dice(id, i, j), m = [(a + b) / 2, e + 0.04, (p + q) / 2], C = [[a, e, p], [b, e, p], [b, e, q], [a, e, q]]; C.forEach((v, k) => f.tri(v, C[(k + 1) % 4], m, c, [0, 1, 0])); }
  else for (const [h, q] of [[base, z1 - 0.06], [base + 0.38, z1 - 0.16]]) { if (h > base) f.box(x0, x1, h - 0.012, h, z0, q, WHITE, 'lr'); row(f, x0 + 0.03, x1 - 0.03, h, z0, q - z0, 0.26, [...HUES.bread, ...HUES.cream], id + h, 'loaf'); }
  f.box(x0, x1, top - 0.03, top, z0, z1 - 0.12, s); f.clear([x0, base, z1], [x1, base, z1], [x1, top - 0.02, z1 - 0.12], [x0, top - 0.02, z1 - 0.12]);
}
function counter(f, x0, x1, F, z0, z1, s, top = STONE) { f.box(x0, x1, F, F + 1, z0, z1, s); f.box(x0 - 0.03, x1 + 0.03, F + 1, F + 1.05, z0 - 0.03, z1 + 0.05, top); }
function chair(f, x, F, z, way, s) {   // way: where its back stands along x
  f.box(x - 0.19, x + 0.19, F + 0.43, F + 0.47, z - 0.19, z + 0.19, s); f.box(x + way * 0.18 - 0.015, x + way * 0.18 + 0.015, F + 0.47, F + 0.86, z - 0.18, z + 0.18, s, 'b');
  for (const a of [-0.17, 0.15]) for (const b of [-0.17, 0.15]) f.box(x + a, x + a + 0.025, F, F + 0.43, z + b, z + b + 0.025, s, 'tb');
}
function table(f, x, F, z, s, seat, cloth) {
  f.box(x - 0.33, x + 0.33, F + 0.72, F + 0.75, z - 0.33, z + 0.33, cloth || s); f.box(x - 0.03, x + 0.03, F, F + 0.72, z - 0.03, z + 0.03, IRON, 'tb'); f.box(x - 0.2, x + 0.2, F, F + 0.02, z - 0.2, z + 0.2, IRON, 'b');
  for (const k of [-1, 1]) chair(f, x + k * 0.52, F, z, k, seat);
}
const pendant = (f, x, h, H, z, s) => { f.box(x - 0.005, x + 0.005, h + 0.14, H, z - 0.005, z + 0.005, IRON, 'tb'); f.add(new THREE.CylinderGeometry(0.04, 0.16, 0.16, 8, 1, true), x, h + 0.08, z, s); f.plate(arc(0, 0, 0.15, 0, Math.PI * 1.75, 7).map(([a, b]) => [x + a, h + 0.05 + b * 0.35]), z + 0.03, lampOf()); };
const board = (f, x0, x1, h0, h1, z, t, id) => { flat(f, x0, x1, h0, h1, z, S('panel', ...t)); const ink = S('panel', ...mix(t, inkOn(t), 0.75)), n = Math.max(2, Math.floor((h1 - h0) / 0.11)); for (let i = 0; i < n; i++) { const h = h1 - (i + 0.65) * (h1 - h0) / n; flat(f, x0 + (x1 - x0) * 0.1, x0 + (x1 - x0) * (i ? 0.45 + 0.4 * f.dice(id, i) : 0.8), h, h + (i ? 0.025 : 0.05), z + 0.003, ink); } };

const FURNISH = {
  food(f, r) { const { x0, x1, F, z0, Z, W, L, R, id } = r; counter(f, x0 + W * 0.25, x1 - 0.1, F, Z + 0.75, Z + 1.25, S('wood_varnished', 178, 146, 108)); board(f, x0 + W * 0.3, x0 + W * 0.62, F + 1.55, F + 2.15, Z + 0.02, [58, 62, 62], id); rack(f, x0 + W * 0.66, x1 - 0.1, F, Z, 3, 0.4, 0.28, WHITE, HUES.pale, id, 'box', 1.1); rack(L, 0.7, r.deep - 0.9, F, 0, 3, 0.5, 0.3, S('wood_varnished', 170, 138, 100), HUES.pale, id + 5, 'box', 0.4); if (W > 3) for (let i = 0; i < 2; i++) f.box(x0 + 0.5 + i * 0.5, x0 + 0.9 + i * 0.5, F, F + 0.5, z0 - 0.95, z0 - 0.6, S('wood_varnished', 186, 152, 110)); },
  ice(f, r) {
    const { x0, x1, F, z0, Z, W, L, R, id } = r, a = x0 + W * (W > 3 ? 0.34 : 0.12); vitrine(f, a, x1 - 0.12, F, Z + 0.95, Z + 1.65, 'tub', S('panel', 244, 244, 240), id);
    const n = Math.max(2, Math.round((x1 - a) / 0.8)); for (let i = 0; i < n; i++) board(f, a + (x1 - a) * i / n + 0.05, a + (x1 - a) * (i + 1) / n - 0.05, F + 1.5, F + 2.15, Z + 0.02, i % 3 === 1 ? [236, 140, 156] : [246, 244, 236], id + i);
    if (W > 3) for (let i = 0; i < Math.min(3, W / 2.6); i++) table(f, x0 + 0.95 + i * 1.7, F, z0 - 0.55 - (i % 2) * 0.1, WHITE, S('metal_painted', 96, 176, 176));
    flat(L, 0.5, 1.3, F + 0.9, F + 2, 0.01, S('panel', 236, 122, 104)); L.plate(arc(0.9, F + 1.5, 0.24, 0, Math.PI * 1.85, 11), 0.015, S('panel', 250, 232, 206)); flat(R, 0.8, 1.7, F + 1, F + 2, 0.01, S('panel', 120, 190, 190));
    for (let i = 0; i < Math.max(1, Math.round(W / 1.5)); i++) pendant(f, a + 0.4 + i * 1.3 > x1 - 0.2 ? x1 - 0.3 : a + 0.4 + i * 1.3, Math.min(r.H - 0.4, F + 2.1), r.H, Z + 1.3, S('metal_painted', 240, 240, 236));
  },
  bakery(f, r) { const { x0, x1, F, z0, Z, W, L, id } = r; vitrine(f, x0 + W * 0.2, x1 - 0.1, F, Z + 1, Z + 1.6, 'cake', S('wood_varnished', 164, 118, 76), id); rack(f, x0 + 0.1, x1 - 0.1, F, Z, 3, 0.42, 0.32, S('wood_varnished', 140, 98, 62), HUES.bread, id, 'loaf', 1); rack(L, 0.6, r.deep - 1.1, F, 0, 4, 0.42, 0.32, S('wood_varnished', 140, 98, 62), HUES.bread, id + 5, 'loaf', 0.4); for (let i = 0; i < Math.max(1, Math.round(W / 1.4)); i++) pendant(f, x0 + W * (i + 0.5) / Math.max(1, Math.round(W / 1.4)), Math.min(r.H - 0.4, F + 2.1), r.H, Z + 1.4, S('metal_painted', 60, 56, 52)); },
  tables(f, r) {
    const { x0, x1, F, z0, Z, W, id } = r, wood = S('wood_varnished', 128, 88, 58), nx = Math.max(1, Math.min(4, Math.floor(W / 1.75))), linen = r.word.includes('restaur') ? S('fabric', 238, 234, 226) : null;
    for (let i = 0; i < nx; i++) for (let j = 0; j < 2; j++) { const x = x0 + W * (i + 0.5) / nx + (j ? 0.12 : -0.08), z = z0 - 0.6 - j * 1; table(f, x, F, z, wood, S('wood_varnished', 92, 62, 44), linen); f.box(x - 0.03, x + 0.03, F + 0.75, F + 0.9, z - 0.03, z + 0.03, pick([RED, WHITE, S('panel', 70, 110, 80)], f.dice(id, i, j)), 'b'); }
    counter(f, x0 + W * 0.3, x1 - 0.1, F, Z + 0.45, Z + 0.8, S('wood_varnished', 96, 62, 42)); rack(f, x0 + W * 0.36, x1 - 0.2, F, Z, 2, 0.4, 0.18, wood, HUES.mixed, id, 'box', 1.35); for (let i = 0; i < nx; i++) pendant(f, x0 + W * (i + 0.5) / nx, Math.min(r.H - 0.4, F + 1.9), r.H, z0 - 1.05, S('metal_painted', 40, 40, 42));
  },
  market(f, r) {
    const { x0, x1, F, z0, Z, W, L, R, id } = r, n = Math.max(1, Math.round(W / 1.7)); rack(f, x0 + 0.05, x1 - 0.05, F, Z, 5, 0.38, 0.3, WHITE, HUES.mixed, id, 'box'); rack(L, 0.5, r.deep - 0.4, F, 0, 5, 0.38, 0.3, WHITE, HUES.mixed, id + 20, 'box'); rack(R, 0.4, r.deep - 0.5, F, 0, 5, 0.38, 0.3, WHITE, HUES.mixed, id + 40, 'box');
    for (let i = 0; i < n; i++) { const a = x0 + 0.6 + (W - 1.2) * (i + 0.12) / n, b = x0 + 0.6 + (W - 1.2) * (i + 0.88) / n; f.box(a, b, F, F + 0.62, z0 - 0.95, z0 - 0.45, S('wood_varnished', 168, 128, 84)); for (let k = 0, m = Math.max(2, Math.round((b - a) / 0.36)); k < m; k++) { const p = a + (b - a) * k / m, c = pick([[222, 60, 44], [236, 150, 40], [104, 156, 60], [240, 206, 70], [150, 44, 60]], f.dice(id, i, k)); bevel(f, p + 0.01, p + (b - a) / m - 0.01, F + 0.6, F + 0.76, z0 - 0.45, z0 - 0.42, 0.02, S('plain', ...c)); f.quad([p, F + 0.77, z0 - 0.93], [p + (b - a) / m, F + 0.77, z0 - 0.93], [p + (b - a) / m, F + 0.74, z0 - 0.43], [p, F + 0.74, z0 - 0.43], S('plain', ...c), [0, 1, 0]); } }
  },
  pharmacy(f, r) {
    const { x0, x1, F, Z, W, L, R, id } = r, m = x0 + W / 2, g = S('plain', 60, 190, 110), h = F + 2.05; counter(f, x0 + W * 0.18, x1 - W * 0.18, F, Z + 0.8, Z + 1.3, WHITE, S('panel', 236, 240, 238)); flat(f, x0 + W * 0.18 + 0.1, x1 - W * 0.18 - 0.1, F + 0.35, F + 0.6, Z + 1.302, g);
    for (const [a, b] of [[x0 + 0.05, m - 0.45], [m + 0.45, x1 - 0.05]]) rack(f, a, b, F, Z, 6, 0.31, 0.22, WHITE, HUES.pale, id + a, 'box'); f.box(m - 0.07, m + 0.07, h - 0.21, h + 0.21, Z, Z + 0.04, g); f.box(m - 0.21, m + 0.21, h - 0.07, h + 0.07, Z, Z + 0.04, g); rack(L, 0.5, r.deep - 0.4, F, 0, 6, 0.31, 0.22, WHITE, HUES.pale, id + 20, 'box'); rack(R, 0.4, r.deep - 0.5, F, 0, 6, 0.31, 0.22, WHITE, HUES.pale, id + 40, 'box');
  },
  rails(f, r) {
    const { x0, x1, F, z0, Z, W, L, R, id } = r;
    const rail = (q, a, b, z, h, k) => { if (b - a < 0.4) return; tube(q, [[a, h, z], [b, h, z]], 0.012, STEEL, 4); for (const x of [a + 0.02, b - 0.02]) q.box(x - 0.01, x + 0.01, F, h, z - 0.01, z + 0.01, STEEL, 'tb'); const n = Math.min(24, Math.round((b - a) / 0.09)); for (let i = 0; i < n; i++) { const x = a + 0.06 + (b - a - 0.12) * i / n, t = 0.62 + 0.4 * q.dice(id, i >> 2, k), c = S('fabric', ...pick(q.goods || HUES.cloth, q.dice(id, i >> 1, k + 1))), w = 0.045; q.plate([[x - w, h - t], [x + w, h - t], [x + w * 0.8, h - 0.1], [x, h - 0.03], [x - w * 0.8, h - 0.1]], z + 0.2, shade(c, 0.85 + 0.3 * q.dice(i, k)), 0.4); } };
    rail(f, x0 + 0.3, x1 - 0.3, Z + 0.3, F + 1.75, 1); rail(L, 0.7, r.deep - 0.7, 0.3, F + 1.55, 2); rail(R, 0.7, r.deep - 0.7, 0.3, F + 1.55, 3); if (W > 2) { f.box(x0 + W * 0.35, x0 + W * 0.65, F, F + 0.7, z0 - 1.5, z0 - 0.9, S('wood_varnished', 196, 166, 128)); for (let i = 0; i < 4; i++) f.box(x0 + W * (0.37 + 0.07 * i), x0 + W * (0.42 + 0.07 * i), F + 0.7, F + 0.76 + 0.08 * r.f.dice(id, i), z0 - 1.4, z0 - 1.05, S('fabric', ...pick(HUES.cloth, r.f.dice(id, i, 4)))); }
  },
  shoes(f, r) { const { x0, x1, F, z0, Z, W, L, R, id } = r, s = S('wood_varnished', 206, 176, 138); rack(f, x0 + 0.1, x1 - 0.1, F, Z, 5, 0.36, 0.3, s, HUES.leather, id, 'shoe', 0.3); rack(L, 0.5, r.deep - 0.5, F, 0, 5, 0.36, 0.3, s, HUES.leather, id + 20, 'shoe', 0.3); rack(R, 0.5, r.deep - 0.5, F, 0, 5, 0.36, 0.3, s, HUES.leather, id + 40, 'shoe', 0.3); const m = x0 + W / 2; f.box(m - Math.min(0.6, W * 0.25), m + Math.min(0.6, W * 0.25), F + 0.28, F + 0.45, z0 - 1.5, z0 - 1.05, S('fabric', 120, 60, 58)); f.box(m - Math.min(0.55, W * 0.22), m + Math.min(0.55, W * 0.22), F, F + 0.28, z0 - 1.45, z0 - 1.1, DARK, 'tb'); },
  jewels(f, r) {
    const { x0, x1, F, z0, Z, W, id } = r, n = Math.max(1, Math.round(W / 1)), velvet = S('fabric', 226, 220, 208), gold = S('metal_brushed', 214, 176, 90);
    for (let i = 0; i < n; i++) { const a = x0 + W * (i + 0.08) / n, b = x0 + W * (i + 0.92) / n, m = (a + b) / 2; f.box(a, b, F, F + 0.85, z0 - 0.75, z0 - 0.3, S('wood_varnished', 74, 50, 40)); f.box(a + 0.03, b - 0.03, F + 0.85, F + 0.87, z0 - 0.72, z0 - 0.33, velvet, 'b'); for (let k = 0; k < 3; k++) { const x = a + (b - a) * (k + 0.5) / 3, h = 0.14 + 0.12 * f.dice(id, i, k); f.plate([[x - 0.06, F + 0.87], [x + 0.06, F + 0.87], [x + 0.045, F + 0.87 + h], [x, F + 0.9 + h], [x - 0.045, F + 0.87 + h]], z0 - 0.5, velvet, 0.08); strip(f, arc(x, F + 0.87 + h, 0.04, Math.PI, Math.PI * 2, 5), 0.01, z0 - 0.498, 0.006, gold); } flat(f, a, b, F + 1.5, F + 2.1, Z + 0.02, lampOf(0.4)); rack(f, a + 0.05, b - 0.05, F, Z + 0.03, 2, 0.3, 0.14, S('metal_brushed', 190, 160, 100), [[214, 176, 90], [226, 226, 230], [60, 50, 70]], id + i, 'box', 1.52); }
  },
  glasses(f, r) {
    const { x0, x1, F, z0, Z, W, L, R, id } = r; for (const [q, a, b] of [[f, x0 + 0.15, x1 - 0.15], [L, 0.5, r.deep - 0.4], [R, 0.4, r.deep - 0.5]]) { const z = q === f ? Z : 0; q.box(a, b, F + 0.75, F + 2.05, z, z + 0.03, S('panel', 250, 250, 248)); for (let i = 0; i < 5; i++) { q.box(a, b, F + 0.9 + i * 0.23, F + 0.91 + i * 0.23, z + 0.03, z + 0.08, STEEL, 'lrb'); row(q, a + 0.05, b - 0.05, F + 0.92 + i * 0.23, z + 0.02, 0.05, 0.17, HUES.leather, id + i, 'specs'); } }
    const m = x0 + W * 0.5, w = Math.min(0.7, W * 0.28); f.box(m - w, m + w, F + 0.72, F + 0.76, z0 - 1.6, z0 - 1.1, WHITE); for (const k of [-1, 1]) f.box(m + k * (w - 0.05) - 0.03, m + k * (w - 0.05) + 0.03, F, F + 0.72, z0 - 1.55, z0 - 1.15, WHITE, 'tb'); f.plate(arc(m, F + 1, 0.13, 0, Math.PI * 1.83, 11), z0 - 1.35, STEEL); chair(f, m + w * 0.3, F, z0 - 0.85, 1, S('metal_painted', 60, 110, 150));
  },
  empty(f, r) { const { x0, x1, F, H, z0, Z, W, id } = r, m = x0 + W * (0.3 + 0.4 * f.dice(id, 1)); for (const k of [-1, 1]) f.quad([m + k * 0.22 - 0.02, F, Z + 0.5], [m + k * 0.22 + 0.02, F, Z + 0.5], [m + k * 0.14 + 0.02, F + 1.7, Z + 0.12], [m + k * 0.14 - 0.02, F + 1.7, Z + 0.12], STEEL, [0, 0, 1]); for (let i = 1; i < 6; i++) f.box(m - 0.2, m + 0.2, F + i * 0.28, F + i * 0.28 + 0.025, Z + 0.47 - i * 0.063, Z + 0.52 - i * 0.063, STEEL, 'lr'); f.box(x1 - 0.9, x1 - 0.5, F, F + 0.3, Z + 0.3, Z + 0.65, S('wood_varnished', 176, 146, 106)); flat(f, x0 + W * 0.1, x0 + W * 0.2, F + 0.9, F + 1.7, Z + 0.006, S('stucco_smooth', 214, 210, 202)); tube(f, [[x0 + W * 0.7, H, z0 - 1.2], [x0 + W * 0.7 + 0.03, H - 0.45, z0 - 1.2]], 0.006, IRON, 4); },
  hair(f, r) {
    const { x0, x1, F, z0, Z, W, id } = r, n = Math.max(1, Math.round(W / 1.25)); for (let i = 0; i < n; i++) { const m = x0 + W * (i + 0.5) / n, c = Math.min(0.32, W / n * 0.35); f.box(m - c - 0.03, m + c + 0.03, F + 0.95, F + 2.05, Z, Z + 0.03, S('metal_painted', 48, 46, 48)); flat(f, m - c, m + c, F + 0.98, F + 2.02, Z + 0.032, S('metal_brushed', 196, 208, 214)); for (const k of [-1, 1]) f.box(m + k * (c + 0.05) - 0.02, m + k * (c + 0.05) + 0.02, F + 1.15, F + 1.85, Z, Z + 0.04, lampOf()); f.box(m - c, m + c, F + 0.82, F + 0.86, Z, Z + 0.3, WHITE);
      row(f, m - c + 0.05, m + c * 0.4, F + 0.86, Z + 0.05, 0.12, 0.2, HUES.mixed, id + i, 'box'); const z = Z + 0.95, k = S('panel', 40, 40, 44); f.add(new THREE.CylinderGeometry(0.24, 0.26, 0.04, 10, 1), m, F + 0.02, z, STEEL); f.box(m - 0.035, m + 0.035, F + 0.04, F + 0.42, z - 0.035, z + 0.035, STEEL, 'tb'); f.box(m - 0.26, m + 0.26, F + 0.42, F + 0.54, z - 0.24, z + 0.26, k); f.box(m - 0.25, m + 0.25, F + 0.54, F + 1.08, z + 0.18, z + 0.27, k, 'b'); f.quad([m - 0.25, F + 0.54, z + 0.18], [m + 0.25, F + 0.54, z + 0.18], [m + 0.25, F + 1.08, z + 0.18], [m - 0.25, F + 1.08, z + 0.18], k, [0, 0, -1]); for (const q of [-1, 1]) f.box(m + q * 0.27 - 0.03, m + q * 0.27 + 0.03, F + 0.62, F + 0.68, z - 0.2, z + 0.2, k); }
  },
};
const raised = new WeakMap();   // the rooms already built of a section
/** Builds the room of a shop, once for all its openings that lie over each other; gives a front whose panes are see-through. */
function interior(f, c, g, D) {
  const name = roomOf(g.inside); if (!name) return null;
  const q = Object.create(f); q.built = true; q.glass = (x0, x1, h0, h1, o) => f.clear([x0, h0, o], [x1, h0, o], [x1, h1, o], [x0, h1, o]);
  const all = c.ground.filter((k) => k.kind === 'shop' && roomOf(k.inside) === name && k.x0 < g.x1 - 0.1 && k.x1 > g.x0 + 0.1), done = raised.get(c.ground) || new Set(); raised.set(c.ground, done);
  if (done.has(f.yard) && all.some((k) => done.has(k))) return q;
  if (!done.has(f.yard)) { done.clear(); done.add(f.yard); }
  all.forEach((k) => done.add(k));
  const a = Math.min(...all.map((k) => k.x0)), b = Math.max(...all.map((k) => k.x1)), least = Math.min(...all.map((k) => k.h0)), rest = c.ground.filter((k) => !all.includes(k)), F = least < 0.35 ? least + 0.03 : least < 1.4 ? 0 : least - 1, H = Math.max(F + 2.35, ...all.map((k) => k.h1 + 0.1));
  const x0 = Math.max(c.x0 + 0.04, a - 0.7, ...rest.filter((k) => k.x1 <= a + 0.05).map((k) => k.x1 + 0.05)), x1 = Math.min(c.x1 - 0.04, b + 0.7, ...rest.filter((k) => k.x0 >= b - 0.05).map((k) => k.x0 - 0.05)), deep = Math.min(2.8, Math.max(1.8, g.room || 2.8)), z0 = D + 0.001, Z = z0 - deep, look = ROOMS[name], P = (t) => S('stucco_smooth', ...t), b0 = Math.min(Math.max(x0, deep), (x0 + x1) / 2 - 0.4), b1 = Math.max(Math.min(x1, f.len - deep), (x0 + x1) / 2 + 0.4), W = x1 - x0;
  const own = g.walls || look.wall, wall = P(own), [m, ...tile] = look.floor, dimmed = new Map();
  f = Object.create(f); f.goods = g.goods?.length ? g.goods : null;   // lit, but still in the shade of the house
  f.tri = function (a, b, c, s, n) { if (!dimmed.has(s)) dimmed.set(s, s.t[0] > 255 ? s : shade(s, 0.97)); Object.getPrototypeOf(f).tri.call(this, a, b, c, dimmed.get(s), n); };
  f.quad([x0, F, z0], [x1, F, z0], [b1, F, Z], [b0, F, Z], S(m, ...tile), [0, 1, 0]); f.quad([x0, H, z0], [x1, H, z0], [b1, H, Z], [b0, H, Z], P(mix(own, [236, 236, 232], 0.6)), [0, -1, 0]); f.quad([b0, F, Z], [b1, F, Z], [b1, H, Z], [b0, H, Z], P(g.walls ? g.walls.map((v) => v * 0.94) : look.back), [0, 0, 1]);
  f.quad([x0, F, z0], [b0, F, Z], [b0, H, Z], [x0, H, z0], wall, [1, 0, 0.2]); f.quad([x1, F, z0], [b1, F, Z], [b1, H, Z], [x1, H, z0], wall, [-1, 0, 0.2]);
  if (name !== 'empty') { const n = Math.max(1, Math.round(W / 1.3)); for (let i = 0; i < n; i++) for (const z of [z0 - 0.7, z0 - 1.9]) { const x = Math.max(b0, x0) + (Math.min(b1, x1) - Math.max(b0, x0)) * (i + 0.5) / n, w = name === 'market' || name === 'pharmacy' ? 0.4 : 0.09; f.quad([x - w, H - 0.004, z - 0.08], [x + w, H - 0.004, z - 0.08], [x + w, H - 0.004, z + 0.08], [x - w, H - 0.004, z + 0.08], lampOf(), [0, -1, 0]); } }
  FURNISH[name](f, { f, x0: Math.max(x0, b0), x1: Math.min(x1, b1), F, H, z0, Z, W: Math.min(x1, b1) - Math.max(x0, b0), deep, id: a * 3.7 + 1, word: low(g.inside), L: between(f, [x0, z0], [b0, Z]), R: between(f, [b1, Z], [x1, z0]) });
  return q;
}

// ------------------------------------------------ shops
/** What stands in a show window: `z` is its floor, from o0 (behind) to o1. */
function display(f, x0, x1, z, h1, o0, o1, inside, st, i) {
  if (has(st, 'cake', 'pastr')) { vitrine(f, x0, x1, z, o0 + 0.05, o1 - 0.03, 'cake', S('wood_varnished', 150, 112, 78), i); return; }
  const w = x1 - x0, m = (o0 + o1) / 2, n = Math.max(1, Math.round(w / 0.75)), pale = [S('panel', 226, 222, 214), S('panel', 196, 178, 150), S('panel', 60, 60, 62)];
  for (let k = 0; k < n; k++) {
    const x = x0 + (k + 0.5) * w / n + (f.dice(x0, k, i) - 0.5) * 0.1, d = f.dice(x0, k, i + 9), s = pick(pale, f.dice(x0, i));
    if ((inside === 'clothes' && d < 0.72 && h1 - z > 1.5) || has(st, 'mannequin')) {
      const cloth = S('fabric', ...pick([[168, 52, 48], [44, 54, 82], [222, 214, 198], [82, 98, 78], [40, 40, 42], [198, 156, 92]], f.dice(x, 1))), low_ = S('fabric', ...pick([[52, 62, 88], [36, 36, 38], [150, 128, 98]], f.dice(x, 2))), flesh = S('plain', 222, 206, 190), dress = d < 0.3;
      const body = (pts, c) => f.add(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 8).scale(1, 1, 0.62), x, z + 0.06, m, c);
      f.box(x - 0.16, x + 0.16, z, z + 0.012, m - 0.12, m + 0.12, STEEL);
      if (dress) body([[0.05, 0.04], [0.05, 0.5]], flesh); else for (const e of [-0.075, 0.075]) tube(f, [[x + e, z + 0.02, m], [x + e, z + 0.86, m]], 0.066, low_, 6);
      body(dress ? [[0.27, 0.42], [0.2, 0.75], [0.13, 1.02], [0.175, 1.25], [0.19, 1.36], [0.06, 1.44]] : [[0.17, 0.76], [0.15, 0.98], [0.185, 1.24], [0.2, 1.36], [0.06, 1.44]], cloth);
      for (const e of [-1, 1]) tube(f, [[x + e * 0.19, z + 1.4, m], [x + e * 0.25, z + 1.12, m + 0.02], [x + e * 0.22, z + 0.84, m + 0.07]], 0.036, cloth, 5);
      body([[0.045, 1.36], [0.045, 1.5]], flesh); f.add(new THREE.SphereGeometry(0.1, 8, 6).scale(0.85, 1.2, 0.95), x, z + 1.66, m, flesh);
      continue;
    }
    const tall = 0.18 + d * 0.5, half = Math.min(0.2, w / n * 0.4);
    f.box(x - half, x + half, z, z + tall, m - 0.14, m + 0.14, s);
    for (let j = 0, h = z + tall; j < 2 + (d > 0.5); j++) { const e = f.dice(x, j, 3), a = half * (0.75 - j * 0.2), t = 0.09 + e * 0.13, dx = (e - 0.5) * 0.06; f.box(x + dx - a, x + dx + a, h, h + t, m - 0.1, m + 0.09 - j * 0.02, S('panel', ...mix(pick(Object.values(COLOURS), f.dice(x, j, 4)), [214, 206, 194], 0.35)), 'b'); h += t; }
  }
}
function poster(f, x0, x1, h0, h1, o, t, words, i, ink = inkOn(t), st = '') {
  const w = x1 - x0, h = h1 - h0, two = mix(t, bright(t) > 120 ? [50, 60, 74] : [240, 232, 214], 0.7), P = (...c) => S('panel', ...c), X = (k) => x0 + w * k, H = (k) => h0 + h * k, z = o + 0.0055, shape = (pts, c, up = 0) => f.plate(pts.map(([a, b]) => [X(a), H(b)]), z + up * 0.001, c), oval = (a, b, ra, rb, c, up, n = 14) => shape(arc(0, 0, 1, 0, Math.PI * 2 * (n - 1) / n, n - 1).map(([p, q]) => [a + p * ra, b + q * rb]), c, up);
  f.box(x0, x1, h0, h1, o, o + 0.004, P(...t));
  const flesh = P(214, 164, 134), dark = P(44, 36, 36);
  if (has(st, 'picture')) {   // a few large soft shapes, near the colour of the sheet: a dish, or things standing in a row
    const lo = 0.1, hi = words ? 0.8 : 0.92, tone = (c, k) => P(...mix(t, c, k)), v = (k) => f.dice(x0, h0, i + k), hues = [[206, 128, 70], [176, 84, 62], [150, 154, 92], [222, 178, 96], [128, 88, 66], [214, 150, 130]], hue = (k) => hues[Math.floor(v(k) * 5.99)], mh = (lo + hi) / 2;
    oval(0.5, mh, 0.44, (hi - lo) * 0.47, tone(hue(1), 0.16), 0, 24);
    if (has(st, 'product', 'bottle')) for (let k = 0; k < 3; k++) { const a = 0.25 + k * 0.25, u = 0.085 + 0.03 * v(k + 10), top = lo + (hi - lo) * (0.62 + 0.24 * v(k + 14)), c = tone(hue(k + 2), 0.5); shape([[a - u, lo + 0.08], [a + u, lo + 0.08], [a + u, top - 0.09], [a + u * 0.45, top - 0.04], [a + u * 0.45, top], [a - u * 0.45, top], [a - u * 0.45, top - 0.04], [a - u, top - 0.09]], c, 1); oval(a, lo + (top - lo) * 0.42, u * 0.72, (top - lo) * 0.13, tone([246, 242, 232], 0.75), 2, 14); }
    else { const y = lo + (hi - lo) * 0.42, ry = Math.min((hi - lo) * 0.3, 0.38 * w / h); oval(0.5, y, 0.38, ry, tone([250, 248, 242], 0.85), 1, 24); oval(0.5, y, 0.29, ry * 0.74, tone(hue(3), 0.22), 2, 22); for (let k = 0; k < 3; k++) { const a = v(7) * 6.28 + k * 2.1; oval(0.5 + Math.cos(a) * 0.12, y + Math.sin(a) * ry * 0.3, 0.13 + 0.05 * v(k + 20), ry * (0.32 + 0.12 * v(k + 24)), tone(hues[(Math.floor(v(3) * 6) + k * 2 + 1) % 6], 0.55), 3 + k, 18); } }
    if (words) { const n = lines(words).length, tall = Math.min(0.2, n * 0.1); letters(f, words, X(0.08), X(0.92), H(0.95 - tall), H(0.95), o + 0.0125, ink, has(st, 'serif') ? 'serif' : 'sans'); }
    return;
  }
  if (has(st, 'face', 'woman', 'portrait')) {   // a head at the right, hair behind it
    shape([[0.98, 0.02], [0.98, 0.72], [0.84, 0.77], [0.68, 0.74], [0.6, 0.62], [0.58, 0.3], [0.5, 0.02]], dark); oval(0.76, 0.5, 0.17, 0.17, flesh, 1); shape([[0.7, 0.36], [0.68, 0.1], [0.92, 0.1], [0.88, 0.4]], flesh, 1); shape([[0.56, 0.12], [0.7, 0.2], [0.9, 0.2], [0.98, 0.12], [0.98, 0.02], [0.5, 0.02]], P(236, 232, 226), 2);
    shape([[0.6, 0.62], [0.72, 0.6], [0.92, 0.5], [0.94, 0.7], [0.76, 0.76]], dark, 2); for (const a of [0.68, 0.83]) { oval(a, 0.52, 0.035, 0.012, dark, 3, 8); shape([[a - 0.05, 0.55], [a + 0.05, 0.555], [a + 0.05, 0.565], [a - 0.05, 0.56]], dark, 3); } oval(0.75, 0.4, 0.045, 0.014, P(176, 70, 70), 3, 8); shape([[0.735, 0.44], [0.775, 0.44], [0.76, 0.51]], P(194, 142, 114), 3);
  } else if (has(st, 'bottle', 'hand')) {   // an arm bent up, holding a bottle
    shape([[0.02, 0.3], [0.2, 0.26], [0.5, 0.16], [0.6, 0.02], [0.02, 0.02]], flesh); shape([[0.46, 0.2], [0.58, 0.06], [0.8, 0.48], [0.7, 0.52]], flesh); shape([[0.7, 0.5], [0.8, 0.46], [0.74, 0.6], [0.5, 0.68], [0.4, 0.67], [0.44, 0.63], [0.58, 0.6]], flesh, 1);
    shape([[0.28, 0.32], [0.42, 0.32], [0.44, 0.48], [0.39, 0.55], [0.31, 0.55], [0.26, 0.48]], P(150, 138, 62), 2); shape([[0.32, 0.55], [0.38, 0.55], [0.38, 0.62], [0.32, 0.62]], P(70, 54, 40), 2); shape([[0.29, 0.38], [0.41, 0.38], [0.42, 0.46], [0.28, 0.46]], P(222, 206, 150), 3);
  } else if (!has(st, 'plain', 'words only')) {   // some picture: fields of its own colours
    const a = 0.3 + 0.14 * f.dice(x0, i), hi = words ? 0.6 : 0.88; shape([[0.08, 0.2], [0.92, 0.2], [0.92, hi], [0.08, hi]], P(...mix(t, two, 0.35))); shape([[0.08, 0.2], [0.92, 0.2], [0.92, a], [0.66, a + 0.1], [0.4, a - 0.02], [0.08, a + 0.06]], P(...mix(t, two, 0.65)), 1);
    if (h > 0.6) for (let k = 0; k < 3; k++) flat(f, X(0.08), X(0.92 - 0.3 * f.dice(k, i)), H(0.06 + k * 0.035), H(0.072 + k * 0.035), z, P(...ink));
  }
  if (words) { const n = lines(words).length, tall = Math.min(0.34, n * 0.13); letters(f, words, X(0.06), X(0.94), H(0.95 - tall), H(0.96), o + 0.0095, ink, has(st, 'serif') ? 'serif' : 'condensed'); }
}
function stickers(f, x, h, o) {
  f.box(x, x + 0.15, h, h + 0.21, o, o + 0.002, S('panel', 236, 234, 228));
  letters(f, 'HORARI | 9.30 - 13.30 | 17.00 - 20.30', x + 0.01, x + 0.14, h + 0.05, h + 0.2, o + 0.003, [50, 50, 54], 'condensed');
  if (f.dice(x, 5) < 0.7) flat(f, x + 0.01, x + 0.11, h - 0.09, h - 0.02, o + 0.002, S('panel', 44, 92, 160)); if (f.dice(x, 6) < 0.5) disc(f, x + 0.06, h - 0.16, 0.045, o + 0.002, 0, S('panel', 196, 52, 44), 10);
}

function shop(f, c, g, D) {
  if (!g.inside) g = { ...g, inside: 'dark' };
  const bare = /\b(no|without) (posters?|stickers?)/.test(low(g.style)), st = low(g.style).replace(/\b(no|without) (posters?|stickers?)/g, ''), asked = has(st, 'poster', 'sale', 'offer'), s = skin(g.skin, 'metal_painted', [40, 40, 42]), timber = /^wood/.test(s.m), slim = has(st, 'frameless', 'slim'), oldFront = timber && g.h0 < 0.35 && !has(st, 'modern', 'plain', 'slim'), w = slim ? 0.03 : timber ? 0.075 : 0.05, seed = seedOf(f, g), room = [g.x0 - 0.6, g.x1 + 0.6, 0, Math.max(2.9, g.h1 + 0.15)], o = D + 0.002, T = 0.06, wide = g.x1 - g.x0, lit = g.inside !== 'dark';
  const under = g.sign, grounded = g.h0 < 0.35, built = interior(f, c, g, D);
  if (built) f = built;
  let a = g.x0, b = g.x1, top = g.h1, foot = g.h0, front = D;
  if (grounded) f.box(a, b, g.h0 - 0.05, foot += 0.03, D - 0.02, 0.012, skin(has(st, 'marble') ? { m: 'marble', t: [200, 196, 188] } : null, 'concrete', STONE.t), 'lr');
  if (oldFront && wide > 1.6) {   // pilasters and entablature of a timber shopfront
    const p = Math.min(0.17, wide * 0.06), e = Math.min(0.36, (g.h1 - g.h0) * 0.12); front = 0.045;
    for (const x of [a, b - p]) {
      f.box(x, x + p, foot, top - e, D, front - 0.012, s, 'tb'); bevel(f, x + 0.03, x + p - 0.03, foot + 0.4, top - e - 0.16, front - 0.012, front, 0.012, s);
      f.box(x - 0.008, x + p + 0.008, foot, foot + 0.3, D, front + 0.008, s); f.box(x - 0.01, x + p + 0.01, top - e - 0.1, top - e, D, front + 0.012, s);
    }
    f.box(a, b, top - e, top, D, front, lying(s), 't'); f.profile([[0.02, top + 0.04], [0.17, top + 0.04], [0.17, top], [0.11, top - 0.02], [0.075, top - 0.06], [0.05, top - 0.07]].map(([u, h]) => [u, h]), a - 0.05, b + 0.05, lying(s));
    f.box(a, b, top - e, top - e + 0.02, D, front + 0.012, s);
    a += p; b -= p; top -= e;
  }
  // A panel at the head: said so, or needed to carry the letters.
  const strip_ = st.match(/(white|black|red|blue|green|yellow|orange|grey|dark|wood\w*)? ?(panel|strip|fascia|band) (at|along|over|across) the (top|head)/), carries = under && !under.board && under.text && under.h1 <= g.h1 + 0.05 && under.h1 > g.h1 - 0.5 && under.h0 > g.h0 + 1.7 && !has(st, 'hung', 'on the glass', 'on the pane');
  if ((strip_ || carries) && top === g.h1) {
    const h = carries ? Math.max(g.h0 + 1.8, under.h0 - 0.08) : top - Math.min(0.45, (top - foot) * 0.13); front = Math.max(front, D + T + 0.02);
    f.box(a, b, h, top, D, front, strip_?.[1] in COLOURS ? { m: 'panel', t: COLOURS[strip_[1]] } : s, 'lrt'); top = h;
  }
  if ((g.head && g.head !== 'flat') || g.shoulders > 0) around(f, { ...g, h0: foot }, -w, 0, o + T, T, s);
  const holds = /\((\d+\.?\d*) to (\d+\.?\d*) ?m\)/.exec(st), shutter = has(st, 'shutter') && !has(st, 'open shutter');
  // The door: where the words say, else at one side of any front that reaches the ground.
  const noDoor = !grounded || has(st, 'show window', 'shop window', 'fixed', 'poster', 'no door', 'window only', 'one tall pane', 'one pane') && !has(st, 'door', 'entrance'), open = has(st, 'open') && !has(st, 'open shutter'), recess = has(st, 'recess'), W = b - a;
  let parts = [[a, b, 'pane']];
  if (shutter) { const p = holds ? Math.max(a, +holds[1]) : a, q = holds ? Math.min(b, +holds[2]) : b; parts = [[a, p, 'pane'], [p, q, 'shutter'], [q, b, 'pane']]; }
  else if (open && has(st, 'wide open', 'open glass entrance', 'open front', 'fully open')) parts = [[a, a + W * 0.2, 'pane'], [a + W * 0.2, b - W * 0.2, 'open'], [b - W * 0.2, b, 'pane']];
  else if (!noDoor) {
    const dw = W < 1.7 ? W : Math.min(W * 0.55, has(st, 'double door') || W > 5 ? 1.8 : 1), k = sideOf(st, 'door|entrance', recess || W > 5 ? 0.5 : pick([0, 1], f.dice(g.x0, 13))), p = a + (W - dw) * k;
    parts = [[a, p, 'pane'], [p, p + dw, open ? 'open' : recess ? 'recess' : 'door'], [p + dw, b, 'pane']];
  }
  parts = parts.filter((q) => q[1] - q[0] > 0.12);
  const said = { two: 2, three: 3, four: 4, five: 5, six: 6, eight: 8, single: 1, one: 1 }[st.match(/(two|three|four|five|six|eight|single|one)(?: \w+){0,2} panes?/)?.[1]];
  const riser = !grounded ? 0 : has(st, 'stall', 'riser', 'low wall') || oldFront ? 0.55 : slim ? 0.04 : 0.1, bar = top - foot > 2.75 && !has(st, 'tall', 'frameless', 'no transom') ? foot + Math.min(2.35, (top - foot) * 0.76) : 0;
  const post = (x, h0 = foot) => f.box(x - w / 2, x + w / 2, h0, top, D, o + T, s, 'tb');
  const words = pick(['OFERTA', 'NOU', 'REBAIXES', '-50%', 'TARDOR', '2 x 1'], f.dice(g.x0, 21)), tag = asked || has(st, 'sticker') || (!bare && lit && grounded && f.dice(g.x0, 22) < 0.4), show = has(st, 'display', 'mannequin', 'plinth', 'counter', 'cake') || (g.inside === 'clothes' && !slim && f.dice(g.x0, 23) < 0.7);
  const pictured = /picture poster|poster picture/.test(st);
  let stuck = false, shown = false;
  parts.forEach(([p, q, kind], i) => {
    if (i) post(p);
    const u = p + (i ? w / 2 : 0), v = q - (i + 1 < parts.length ? w / 2 : 0), end = (x) => x === a || x === b;
    if (kind === 'shutter') { curtain(f, u, v, foot, top, o, s, st, g.x0, built ? seed : null, room); return; }
    if (kind === 'open' || kind === 'recess') {
      const deep = kind === 'recess' ? 0.95 : 1.3, e = kind === 'recess' && v - u > 1.5 ? 0.3 : 0.02, Z = D - deep, wall = lit ? S('stucco_smooth', 206, 198, 184) : S('stucco_smooth', 92, 88, 82), hh = bar || top, tile = S('granite', 128, 122, 114), bareRoom = built && kind === 'open';
      if (!bareRoom) f.quad([u, foot + 0.004, o + T], [v, foot + 0.004, o + T], [v - e, foot + 0.004, Z], [u + e, foot + 0.004, Z], tile, [0, 1, 0]);
      if (!bareRoom) f.quad([u, hh, o + T], [v, hh, o + T], [v - e, hh, Z], [u + e, hh, Z], shade(wall, 0.9), [0, -1, 0]);
      for (const [x, y, k] of [[u, u + e, 1], [v, v - e, -1]]) {
        if (kind === 'recess') { const A = [x, D], B = [y, Z]; pane(f, ...(k > 0 ? [B, A].reverse() : [B, A]), foot + riser, hh - 0.03, 1, seed, room); f.quad([x, foot, D], [y, foot, Z], [y, foot + riser, Z], [x, foot + riser, D], s, [k, 0, 0.3]); f.quad([x, hh - 0.03, D], [y, hh - 0.03, Z], [y, hh, Z], [x, hh, D], s, [k, 0, 0.3]); }
        else if (!bareRoom) f.quad([x, foot, D], [y, foot, Z], [y, hh, Z], [x, hh, D], shade(wall, 0.85), [k, 0, 0]);
      }
      if (kind === 'recess') { const n = v - u - 2 * e > 1.3 ? 2 : 1, d = (v - u - 2 * e) / n; for (let j = 0; j < n; j++) glassLeaf(f, u + e + j * d, u + e + (j + 1) * d, foot, hh, Z, s, 1, seed, room, { way: j ? -1 : 1, kick: 0.16 }); for (const x of [u + 0.03, v - 0.03]) tube(f, [[x, foot, D + 0.02], [x, hh, D + 0.02]], 0.02, s, 6); }
      else {
        if (!built) f.glass(u, v, foot, hh, Z, 1, seed, room);
        const x = v - u > 1.5 ? [u + 0.03, v - 0.03] : [f.dice(g.x0, 14) < 0.5 ? u + 0.03 : v - 0.03];   // the leaves folded back
        for (const y of x) { const k = y === u + 0.03 ? 1 : -1; for (const [m0, m1] of [[D, D - 0.05], [D - 0.8, D - 0.85]]) f.box(y - 0.015, y + 0.015, foot, hh, m1, m0, s); for (const [m0, m1] of [[foot, foot + 0.1], [hh - 0.05, hh]]) f.box(y - 0.015, y + 0.015, m0, m1, D - 0.85, D, s); f.clear([y, foot + 0.1, D - 0.05], [y, foot + 0.1, D - 0.8], [y, hh - 0.05, D - 0.8], [y, hh - 0.05, D - 0.05]); tube(f, [[y + k * 0.05, foot + 0.8, D - 0.76], [y + k * 0.05, foot + 1.5, D - 0.76]], 0.012, STEEL, 5); }
      }
      if (bar) { f.box(u, v, bar, bar + w, D, o + T, lying(s), 'lr'); f.glass(u, v, bar + w, top, o + 0.02, 1, seed, room); }
      return;
    }
    if (kind === 'door') {
      const hh = bar || top, n = v - u > 1.3 ? 2 : 1, d = (v - u) / n; if (!built) flat(f, u, v, foot, hh, D + 0.001, DARK);
      for (let j = 0; j < n; j++) glassLeaf(f, u + j * d + 0.004, u + (j + 1) * d - 0.004, foot + 0.01, hh, o + 0.008, s, 1, seed, room, { way: n > 1 ? (j ? -1 : 1) : p === a ? 1 : -1, kick: oldFront ? 0.55 : 0.12, w: slim ? 0.035 : timber ? 0.09 : 0.055, handle: has(st, 'long') ? 'long' : 'bar' });
      if (oldFront) for (let j = 0; j < n; j++) bevel(f, u + j * d + 0.12, u + (j + 1) * d - 0.12, foot + 0.1, foot + 0.5, o + 0.053, o + 0.066, 0.02, s);
      if (bar) { f.box(u, v, bar, bar + w, D, o + T, lying(s), 'lr'); f.glass(u, v, bar + w, top - w, o + 0.02, 1, seed, room); f.box(u, v, top - w, top, D, o + T, lying(s), 'lrt'); }
      if (lit && !/no sticker/.test(low(g.style))) stickers(f, p === a ? u + 0.1 : v - 0.27, foot + 1.35, o + 0.028);
      return;
    }
    // Panes between posts, on a riser.
    const n = said && parts.length === 1 ? said : Math.max(1, Math.round((v - u) / (oldFront ? 1.1 : slim ? 2.6 : 1.9))), r = grounded ? riser : w, z = foot + r, d = (v - u) / n;
    if (end(p)) f.box(u, u + w, foot, top, D, o + T, s, 'ltb'); if (end(q)) f.box(v - w, v, foot, top, D, o + T, s, 'rtb');
    f.box(u, v, foot, z, D, o + T, r > 0.3 ? s : lying(s), 'lrb'); f.box(u, v, top - w, top, D, o + T, lying(s), 'lrt');
    if (r > 0.3) { f.box(u, v, z - 0.02, z + 0.02, D, o + T + 0.03, lying(s), 'lr'); for (let j = 0; j < n; j++) bevel(f, u + j * d + 0.1, u + (j + 1) * d - 0.1, foot + 0.1, z - 0.08, o + T, o + T + 0.016, 0.025, s); }
    if (bar) f.box(u, v, bar, bar + w, D, o + T, lying(s), 'lr');
    for (let j = 1; j < n; j++) f.box(u + j * d - w / 2, u + j * d + w / 2, z, top - w, D, o + T, s, 'tb');
    const deck = show && !shown && v - u > 0.9 && z < 1.4, Z = D - 0.6, hh = bar || top - w; shown ||= deck;
    if (deck && built) { f.box(u, v, z - 0.03, z, Z, o, S('wood_varnished', 176, 150, 116), 'lr'); display(f, u + w, v - w, z, hh, Z + 0.05, D - 0.02, g.inside, st, 31); f.glass(u, v, z, top - w, o + 0.024); }
    else if (deck) {   // a show window without its pane: panes hide whatever stands behind them, so the room begins behind the goods
      const wall = S('stucco_smooth', 226, 220, 208);
      f.quad([u, z, o], [v, z, o], [v, z, Z], [u, z, Z], S('wood_varnished', 176, 150, 116), [0, 1, 0]); f.quad([u, hh, o], [v, hh, o], [v, hh, Z], [u, hh, Z], wall, [0, -1, 0]);
      f.quad([u, z, o], [u, z, Z], [u, hh, Z], [u, hh, o], wall, [1, 0, 0]); f.quad([v, z, o], [v, z, Z], [v, hh, Z], [v, hh, o], wall, [-1, 0, 0]);
      f.glass(u, v, z, hh, Z, 1, seed, room); display(f, u + w, v - w, z, hh, Z + 0.05, D - 0.02, g.inside, st, 31);
      f.clear([u, z, o + 0.024], [v, z, o + 0.024], [v, hh, o + 0.024], [u, hh, o + 0.024]);
      if (bar) f.glass(u, v, bar, top - w, o + 0.02, 1, seed, room);
    } else for (let j = 0; j < n; j++) f.glass(u + j * d, u + (j + 1) * d, z, top - w, o + 0.02, 1, seed, room);
    if (tag && !stuck && (!deck || asked) && d > (asked ? 0.3 : 0.5)) { stuck = true; const pw = Math.min(0.75, d * 0.6), ph = Math.min(pw * 1.42, (hh - z) * 0.6), m = u + d * (0.5 + 0.15 * (f.dice(g.x0, 24) - 0.5)); poster(f, m - pw / 2, m + pw / 2, z + (hh - z - ph) * 0.45, z + (hh - z - ph) * 0.45 + ph, o + 0.021, colourOf(st, 'poster|sale|laptop|offer', pictured ? [234, 228, 212] : pick([COLOURS.red, COLOURS.white, COLOURS.yellow, COLOURS.turquoise], f.dice(g.x0, 25))), pictured ? null : words, 26, undefined, pictured ? 'picture' : ''); }
  });
  return front;
}

// ------------------------------------------------ the small things on a wall
/** Leaves growing from a spot, never into the wall at `o`. */
function tuft(f, m, h, z, r, H, o, N = 34, flower = null) {
  for (let j = 0; j < N; j++) {
    const a = f.dice(m, j, 1) * 6.283, up = 0.35 + 0.65 * f.dice(m, j, 2), lean = r * (0.5 + f.dice(m, j, 3)), at = (k, y) => [m + Math.cos(a) * k, h + y, Math.max(o + 0.015, z + Math.sin(a) * k)], q = at(lean, H * up), b = 0.028 + 0.02 * f.dice(j, m), u = [-Math.sin(a) * b, 0, Math.cos(a) * b], add = (v, y) => v.map((c, x) => c + u[x] * y), n = [Math.cos(a) * 0.4, 0.8, 0.5];
    const g = flower && j % 4 === 0 ? S('plain', ...flower) : S('plain', 58 + 34 * f.dice(m, j, 4), 96 + 40 * f.dice(m, j, 5), 46);
    f.tri(at(r * 0.3, 0), add(q, 1), add(q, -1), g, n); f.tri(add(q, 1), add(q, -1), at(lean * 1.35, H * up * 0.86), g, n);
  }
}
/** A small fan palm. */
function palm(f, m, h, z, r, H, o) {
  for (let j = 0; j < 13; j++) {
    const a = j * 2.4 + f.dice(m, 1) * 6, lift = 0.25 + 0.7 * f.dice(m, j, 2), L = Math.min(r * 1.5, H * 0.75), u = [Math.cos(a) * Math.cos(lift), Math.sin(lift), Math.sin(a) * Math.cos(lift)], v = [-Math.sin(a), 0, Math.cos(a)], hub = [m + u[0] * L * 0.6, h + H * 0.18 + u[1] * L * 0.8, z + u[2] * L * 0.6], g = S('plain', 70 + 34 * f.dice(m, j, 3), 104 + 34 * f.dice(m, j, 4), 58), at = (p) => [p[0], p[1], Math.max(o + 0.015, p[2])];
    tube(f, [[m, h, z], at(hub)], 0.007, shade(g, 0.8), 3);
    for (let i = -4; i <= 4; i++) { const t = i * 0.3, l = L * 0.62 * (1 - Math.abs(i) * 0.05), d = u.map((c, k) => c * Math.cos(t) + v[k] * Math.sin(t)), e = u.map((c, k) => (v[k] * Math.cos(t) - c * Math.sin(t)) * l * 0.075), p = (k, y) => at(hub.map((c, q) => c + d[q] * l * k + e[q] * y - (q === 1 ? k * k * l * 0.22 : 0))); f.tri(at(hub), p(0.5, 1), p(0.5, -1), g, [u[0] * 0.3, 1, 0.4]); f.tri(p(0.5, 1), p(0.5, -1), p(1, 0), g, [u[0] * 0.3, 1, 0.4]); }
  }
}
/** Iron bars with spear tips between two rails, a row of scrolls under the tips. */
function spears(f, x0, x1, h0, h1, o, s, rich = true) {
  const n = Math.max(2, Math.round((x1 - x0) / (f.fine ? 0.18 : 0.6))), d = (x1 - x0) / n, r = f.fine ? 0.009 : 0.016, rail = h1 - (rich ? 0.48 : 0.26);
  for (const h of rich ? [h0 + 0.05, rail] : [h0 + 0.05, rail]) f.box(x0, x1, h - 0.02, h + 0.02, o - 0.018, o + 0.018, s, 'lr');
  for (let i = 0; i <= n; i++) {
    const x = Math.min(x1 - r, Math.max(x0 + r, x0 + i * d)); f.box(x - r, x + r, h0, h1 - 0.1, o - r, o + r, s, 'tb');
    if (!f.fine) continue;
    f.add(new THREE.CylinderGeometry(0, 0.02, 0.13, 4, 1).scale(1, 1, 0.6), x, h1 - 0.065, o, s);
    if (rich && i < n) { const k = i % 2 ? 1 : -1, m = x0 + (i + 0.5) * d, R = Math.min(0.075, d * 0.42); strip(f, arc(m, rail + 0.13, R * 0.2, k > 0 ? 0 : Math.PI, k > 0 ? 6 : Math.PI - 6, 9, R).map(([a, b]) => [a, b]), 0.014, o, 0.008, s); if (i % 2) strip(f, [[x, rail + 0.03], [x, rail + 0.1]], 0.05, o, 0.012, s); }
  }
}
/** A brick pier on a stone foot; `cap`: horseshoe, pyramid or flat. */
function pier(f, x0, x1, h0, h1, o, s, cap, green) {
  const w = x1 - x0, m = (x0 + x1) / 2, d = Math.min(0.32, w / 2), stone = S('ashlar_rough', 206, 200, 186), foot = h0 + 0.32;
  f.box(x0 - 0.05, x1 + 0.05, h0 - 0.4, foot, o - d - 0.04, o + d + 0.05, stone);
  if (cap === 'raked') {   // bricks on edge, falling to the street and to the back, on two corbelled courses
    const b = { ...s, turn: 1 }, y = d + 0.24, e = 0.2, top = h1, eave = h1 - Math.min(0.42, w * 0.6), X0 = x0 - e, X1 = x1 + e;
    f.box(x0, x1, foot, eave, o - d, o + d, s, 't'); for (const [k, h] of [[0.06, 0.18], [0.12, 0.1]]) f.box(x0 - k, x1 + k, eave - h, eave - h + 0.09, o - d - k, o + d + k, s);
    for (const k of [1, -1]) { f.quad([X0, eave, o + k * y], [X1, eave, o + k * y], [X1, top, o], [X0, top, o], b, [0, 1, k]); f.quad([X0, eave - 0.1, o + k * y], [X1, eave - 0.1, o + k * y], [X1, eave, o + k * y], [X0, eave, o + k * y], shade(b, 0.85), [0, 0, k]); }
    f.quad([X0, eave - 0.1, o - y], [X1, eave - 0.1, o - y], [X1, eave - 0.1, o + y], [X0, eave - 0.1, o + y], shade(b, 0.55), [0, -1, 0]);
    for (const [x, k] of [[X0, -1], [X1, 1]]) { f.tri([x, eave, o - y], [x, eave, o + y], [x, top, o], s, [k, 0, 0]); f.quad([x, eave - 0.1, o - y], [x, eave - 0.1, o + y], [x, eave, o + y], [x, eave, o - y], s, [k, 0, 0]); }
    return;
  }
  if (cap === 'horseshoe') {
    const R = w * 0.62, r = w * 0.3, c = h1 - R, low_ = c - R * 0.42, N = f.fine ? 23 : 7, from = -0.42, to = Math.PI + 0.42, plain_ = { m: 'stucco_rough', t: s.t };
    f.box(x0, x1, foot, low_ + 0.02, o - d, o + d, s); f.plate([[m - r, low_], [m + r, low_], ...arc(m, c, r, 0, Math.PI, 10)], o + d - 0.1, s);
    for (let i = 0; i < N; i++) {
      const a = from + (to - from) * i / N, b = from + (to - from) * (i + 1) / N - (f.fine ? 0.012 : 0), at = (q, t) => [m + Math.cos(t) * q, c + Math.sin(t) * q];
      f.plate([at(r, a), at(R, a), at(R, b), at(r, b)], o + d + 0.04, shade(plain_, 0.86 + 0.26 * f.dice(x0, i, 71)), 2 * d + 0.04);
    }
    for (const k of [-1, 1]) f.box(k < 0 ? x0 - 0.06 : m + r * 0.9, k < 0 ? m - r * 0.9 : x1 + 0.06, low_ - 0.05, low_ + 0.03, o - d, o + d + 0.05, shade(plain_, 0.9));
    return;
  }
  const tall = cap === 'pyramid' ? Math.min(0.42, w * 0.75) : 0.1, neck = h1 - tall;
  f.box(x0, x1, foot, neck, o - d, o + d, s, 't');
  if (cap !== 'pyramid') { f.box(x0 - 0.05, x1 + 0.05, neck, h1, o - d - 0.05, o + d + 0.05, stone); return; }
  for (const [e, h] of [[0.03, 0.16], [0.06, 0.08]]) f.box(x0 - e, x1 + e, neck - h, neck - h + 0.085, o - d - e, o + d + e, shade(s, 0.9));
  const cone = new THREE.CylinderGeometry(w * 0.42, w * 0.8, tall, 8, 1).rotateY(Math.PI / 8).toNonIndexed(); cone.computeVertexNormals(); f.add(cone, m, neck + tall / 2, o, green);
}

/** A forged bracket with one to four milky globes hanging at its end. */
function globes(f, e, o, s, st, out) {
  const { h0, h1 } = e, t = h1 - h0, m = (e.x0 + e.x1) / 2, said = st.match(/(one|two|three|four|1|2|3|4)(?: \w+){0,2} globe/)?.[1], n = said ? { one: 1, two: 2, three: 3, four: 4 }[said] || +said : has(st, 'globes') ? 3 : 1;
  const r = Math.min(0.18, t * 0.17, out * 0.28), ring = n > 1 ? r * 1.3 : 0, z = o + Math.max(out - r - ring * 0.5, 0.15), L = z - o, milk = S('panel', 232, 232, 226), H = (k) => h0 + t * k, g = aside(f, m, o, -1), low_ = h0 + r, hub = low_ + r + t * 0.14;
  f.box(m - 0.035, m + 0.035, H(0.02), H(0.94), o, o + 0.022, s); for (const h of [H(0.02), H(0.94)]) ball(f, m, h, o + 0.015, 0.03, s, 6);
  tube(f, [[m, H(0.3), o + 0.02], [m, H(0.52), o + L * 0.22], [m, H(0.74), o + L * 0.55], [m, H(0.88), o + L * 0.85], [m, H(0.9), z], [m, H(0.84), z + 0.03]], 0.017, s, 6); tube(f, [[m, H(0.86), o + 0.02], [m, H(0.93), o + L * 0.5], [m, H(0.9), z]], 0.011, s, 5);
  for (const [x, h, w, q] of [[0.24, 0.5, 0.42, 0.4], [0.55, 0.66, -0.34, 0.24], [0.17, 0.1, 0.3, 0.34], [0.14, 0.92, -0.26, 0.24], [0.72, 0.9, 0.3, 0.16]]) scroll(g, L * x, H(h), L * w, t * q, 0, s, 0.024);
  tube(f, [[m, H(0.9), z], [m, hub, z]], 0.014, s, 6); ball(f, m, hub, z, 0.035, s, 6);
  for (let i = 0; i < n; i++) {
    const a = n === 2 ? Math.PI * i : Math.PI / 2 + Math.PI * 2 * i / n, x = m + Math.cos(a) * ring, q = z + Math.sin(a) * ring;
    if (n > 1) tube(f, [[m, hub, z], [m + Math.cos(a) * ring * 0.6, hub + t * 0.03, z + Math.sin(a) * ring * 0.6], [x, hub - t * 0.02, q], [x, low_ + r * 0.9, q]], 0.01, s, 5);
    f.add(new THREE.CylinderGeometry(r * 0.22, r * 0.6, r * 0.34, 8, 1, true), x, low_ + r * 0.98, q, s); f.add(new THREE.SphereGeometry(r, 12, 8), x, low_, q, milk); f.add(new THREE.CylinderGeometry(r * 1.015, r * 1.015, r * 0.07, 12, 1, true), x, low_, q, shade(milk, 0.8));
  }
}
/** The lantern of the upper town: a plate on the wall, a level arm of two bars with long scrolls between them, the four-sided lantern standing on a fork at its end. */
function longArm(f, e, o, s, out, lit) {
  const { x0, x1, h0, h1 } = e, t = h1 - h0, m = (x0 + x1) / 2, H = (k) => h0 + t * k, R = (x1 - x0) / 2.3, L = Math.max(0.2, out - R * 1.15), z = o + L, hi = H(0.4), lo = H(0.4) - Math.min(0.2, t * 0.13), g = aside(f, m, o, -1), gap = hi - lo, q = gap * 0.36;
  f.box(m - 0.055, m + 0.055, lo - gap * 0.35, hi + gap * 0.3, o, o + 0.03, s);
  f.box(m - 0.012, m + 0.012, hi - 0.012, hi + 0.012, o, z + 0.03, s); f.box(m - 0.01, m + 0.01, lo - 0.01, lo + 0.01, o, z - L * 0.08, s);
  const n = Math.max(1, Math.round(L / 0.3)), d = (L * 0.9 - 0.03) / n, turn = Math.PI * 2;
  for (let i = 0; i < n; i++) {   // one S after the other, every other one upside down
    const a = 0.04 + i * d + q, b = 0.04 + (i + 1) * d - q, line = [...arc(a, lo + q, q * 0.2, Math.PI / 2 + turn * 1.1, Math.PI / 2, 11, q), ...arc(b, hi - q, q, -Math.PI / 2, -Math.PI / 2 + turn * 1.1, 11, q * 0.2)];
    strip(g, i % 2 ? line.map(([x, h]) => [x, lo + hi - h]) : line, 0.02, -0.004, 0.012, s);
    f.box(m - 0.008, m + 0.008, lo, hi, o + 0.04 + (i + 1) * d - 0.006, o + 0.04 + (i + 1) * d + 0.006, s, 'tb');
  }
  scroll(g, 0.06, lo - gap * 1.5, 0.11, gap * 1.45, -0.004, s, 0.02); tube(f, [[m, lo - gap * 0.3, o + 0.02], [m, lo - gap * 1.3, o + 0.02]], 0.01, s, 5);   // the tail under the plate
  // Fork and lantern.
  const foot = H(0.55), eave = H(0.82), four = (k, h) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [m + x * R * k, h, z + y * R * k]), A = four(0.56, foot), B = four(0.94, eave), C = four(1.15, eave), D = four(0.62, H(0.89)), E = four(0.5, H(0.89)), F = four(0.26, H(0.95));
  tube(f, [[m, lo - 0.05, z], [m, H(0.47), z]], 0.016, s, 6); ball(f, m, lo - 0.06, z, 0.022, s, 6); ball(f, m, H(0.45), z, 0.026, s, 6);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, u = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]][i], up = [u[0], 0.8, u[2]];
    tube(f, [[m, H(0.47), z], A[i]], 0.009, s, 4); tube(f, [A[i], B[i]], 0.011, s, 4); tube(f, [A[i], A[j]], 0.011, s, 4); f.clear(A[i], A[j], B[j], B[i], [222, 230, 228]);
    f.quad(C[i], C[j], D[j], D[i], s, up); f.quad(E[i], E[j], F[j], F[i], s, up); f.quad(...[C[i], C[j]].flatMap((p, k) => (k ? [p, [p[0], p[1] - t * 0.018, p[2]]] : [[p[0], p[1] - t * 0.018, p[2]], p])), s, u);
  }
  f.quad(...C.map((p) => [p[0], p[1] - t * 0.018, p[2]]), shade(s, 0.7), [0, -1, 0]); f.quad(...D, s, [0, 1, 0]);
  f.add(new THREE.CylinderGeometry(R * 0.2, R * 0.2, t * 0.03, 8, 1), m, H(0.965), z, s); f.add(new THREE.CylinderGeometry(R * 0.12, R * 0.3, t * 0.02, 8, 1), m, H(0.99), z, s);
  f.add(new THREE.SphereGeometry(R * 0.62, 10, 5, 0, turn, Math.PI / 2, Math.PI / 2).scale(1, 0.6, 1), m, eave - t * 0.02, z, lit || S('panel', 214, 218, 214));   // the milky bowl under the roof
}
const heart = (x, h, r) => [[0, -1], [0.55, -0.42], [0.95, 0.1], [0.9, 0.55], [0.5, 0.78], [0.15, 0.62], [0, 0.35], [-0.15, 0.62], [-0.5, 0.78], [-0.9, 0.55], [-0.95, 0.1], [-0.55, -0.42]].map(([a, b]) => [x + a * r, h + b * r]);

/** A box with nothing but its doors: for meters, fuses, gas. */
function cupboard(f, e, o) {
  const st = low(e.style), s = skin(e.skin, 'metal_painted', [214, 212, 204]), { x0, x1, h0, h1 } = e, z = o + Math.max(0.02, e.out ?? 0.15), w = x1 - x0, t = h1 - h0, n = e.doors ?? (has(st, 'double') ? 2 : 1), g = Math.min(0.03, w * 0.07, t * 0.07), d = (w - 2 * g) / Math.max(1, n);
  f.box(x0, x1, h0, h1, o, z, s);
  for (let i = 0; i < n; i++) {
    const a = x0 + g + i * d + 0.002, b = a + d - 0.004, x = i % 2 || n === 1 ? a + d * 0.1 : b - d * 0.1;
    flat(f, a - 0.003, b + 0.003, h0 + g - 0.003, h1 - g + 0.003, z + 0.001, shade(s, 0.45)); f.box(a, b, h0 + g, h1 - g, z, z + 0.006, s);
    disc(f, x, (h0 + h1) / 2, Math.min(0.012, d * 0.05), z + 0.009, 0.003, S('plain', 60, 60, 60), 8);
  }
  if (has(st, 'meter')) { const m = (x0 + x1) / 2, a = Math.min(w * 0.26, 0.09), h = h1 - t * 0.32, b = Math.min(t * 0.13, 0.06); f.box(m - a - 0.006, m + a + 0.006, h - b - 0.006, h + b + 0.006, z + 0.006, z + 0.01, shade(s, 0.8)); flat(f, m - a, m + a, h - b, h + b, z + 0.011, S('panel', 44, 48, 52)); }
}

const EXTRAS = {
  downpipe(f, e, o) {
    const s = skin(e.skin, 'metal_painted', [150, 146, 138]), r = Math.max(0.03, Math.min(0.08, (e.x1 - e.x0) / 2)), x = (e.x0 + e.x1) / 2, z = o + r + 0.02, shoe = e.h0 < 0.5, h0 = shoe ? Math.max(0.12, e.h0) : e.h0;
    if (shoe) { tube(f, [[x, e.h1, z], [x, h0 + 0.12, z], [x, h0 + 0.03, z + 0.05], [x, h0 - 0.02, z + 0.14]], r, s, 8); if (e.sleeve && e.h1 > 2.4) tube(f, [[x, 1.9, z], [x, h0 + 0.16, z]], r + 0.012, e.sleeve.t ? skin(e.sleeve, 'metal_painted') : shade(S('metal_painted', ...s.t), 0.82), 8); }
    else tube(f, [[x, h0, z], [x, e.h1, z]], r, s, 8);
    const n = Math.max(1, Math.round((e.h1 - h0) / 1.9));
    for (let i = 0; i < n; i++) { const h = h0 + (e.h1 - h0) * (i + 0.6) / n; f.box(x - r - 0.012, x + r + 0.012, h, h + 0.03, o, z + r + 0.008, shade(s, 0.8)); if (i % 2) tube(f, [[x, h + 0.14, z], [x, h + 0.22, z]], r + 0.008, s, 8); }
  },
  ac(f, e, o) {
    if (has(low(e.style), 'plain', 'meter', 'cupboard')) { cupboard(f, e, o); return; }
    const s = skin(e.skin, 'metal_painted', [222, 220, 210]), d = Math.max(0.22, Math.min(0.4, e.out || 0.3)), { x0, x1, h0, h1 } = e, a = o + 0.05, b = o + d, w = x1 - x0, t = h1 - h0, r = Math.min(t * 0.42, w * 0.3), m = w > t * 1.15 ? x0 + r + 0.06 : (x0 + x1) / 2, c = (h0 + h1) / 2;
    const ring = arc(m, c, r, 0, Math.PI * 2 * 15 / 16, 15); f.box(x0, x1, h0, h1, a, b, s, 'f'); f.plate([[x0, h0], [x1, h0], [x1, h1], [x0, h1]], b, s, 0, [ring]);
    f.plate(ring, b - 0.05, S('plain', 34, 34, 34)); ring.forEach((p, i) => { const q = ring[(i + 1) % 16]; f.quad([...p, b], [...q, b], [...q, b - 0.05], [...p, b - 0.05], shade(s, 0.6), [m - p[0], c - p[1], 0]); });
    for (let i = 0; i < 3; i++) { const u = i * 2.094 + f.dice(x0, 1) * 2; f.quad([m, c, b - 0.03], [m + Math.cos(u) * r * 0.9, c + Math.sin(u) * r * 0.9, b - 0.045], [m + Math.cos(u + 0.7) * r * 0.9, c + Math.sin(u + 0.7) * r * 0.9, b - 0.02], [m + Math.cos(u + 0.9) * r * 0.4, c + Math.sin(u + 0.9) * r * 0.4, b - 0.02], S('plain', 70, 70, 72), [0, 0, 1]); }
    for (const k of [0.38, 0.62, 0.84]) strip(f, arc(m, c, r * k, 0, Math.PI * 2, 14), 0.007, b, 0.003, s);
    for (let i = 0; i < 4; i++) { const u = i * Math.PI / 4 + 0.4; strip(f, [[m - Math.cos(u) * r, c - Math.sin(u) * r], [m + Math.cos(u) * r, c + Math.sin(u) * r]], 0.007, b, 0.004, s); }
    disc(f, m, c, r * 0.17, b + 0.006, 0.006, s, 10);
    if (w > t * 1.15) for (let i = 0; i < 6; i++) f.box(m + r + 0.05, x1 - 0.03, h1 - 0.06 - i * 0.025, h1 - 0.052 - i * 0.025, b, b + 0.004, shade(s, 0.7), 'lr');
    for (const x of [x0 + w * 0.18, x1 - w * 0.18]) { f.box(x - 0.015, x + 0.015, h0 - 0.03, h0, o, b, STEEL); f.box(x - 0.015, x + 0.015, h0 - 0.26, h0 - 0.03, o, o + 0.012, STEEL); tube(f, [[x, h0 - 0.24, o + 0.01], [x, h0 - 0.03, b - 0.05]], 0.008, STEEL, 4); }
    tube(f, [[x1, h0 + 0.12, a + 0.1], [x1 + 0.05, h0 + 0.1, a + 0.09], [x1 + 0.06, h0 - 0.05, a + 0.02], [x1 + 0.05, h0 - 0.4, o + 0.02]], 0.018, S('plain', 214, 210, 200), 6);
  },
  awning(f, e, o) {
    const s = skin(e.skin, 'fabric', [150, 44, 42]), st = low(e.style) + low(e.text), out = Math.max(0.12, e.out ?? 1), { x0, x1, h1 } = e, w = x1 - x0, stripe = has(st, 'striped'), words = String(e.text || '').replace(/striped|closed|cassette/gi, '').trim(), dark = S('metal_painted', 196, 194, 188), pale = { m: s.m, t: [230, 224, 208] };
    if (has(st, 'half dome', 'half-dome')) { domeAwning(f, e, o, s); const w0 = w * 0.3; if (words) letters(f, words, (x0 + x1) / 2 - w0, (x0 + x1) / 2 + w0, e.h0, e.h0 + Math.min(0.24, (h1 - e.h0) * 0.25), o + out + 0.006, e.ink || inkOn(s.t), fontOf(e)); return; }
    const h0 = Math.min(e.h0, h1 - 0.12), v = Math.min(0.24, (h1 - h0) * 0.35), lip = h0 + v, H = h1 - 0.06;
    if (has(st, 'closed', 'cassette') || out < 0.25) { f.box(x0, x1, h1 - 0.16, h1, o, o + 0.15, dark); f.box(x0 + 0.02, x1 - 0.02, h1 - 0.21, h1 - 0.16, o + 0.03, o + 0.15, s); f.box(x0 - 0.02, x0, h1 - 0.18, h1 + 0.01, o, o + 0.16, shade(dark, 0.8)); f.box(x1, x1 + 0.02, h1 - 0.18, h1 + 0.01, o, o + 0.16, shade(dark, 0.8)); if (words) letters(f, words, x0 + 0.1, x1 - 0.1, h1 - 0.15, h1, o + 0.152, [60, 60, 62], 'sans'); return; }
    const n = stripe ? Math.max(3, Math.round(w / 0.2) | 1) : Math.max(2, Math.round(w / 0.9)), edge = o + out;
    f.box(x0, x1, H - 0.02, h1 + 0.03, o, o + 0.1, dark);   // the roll
    for (let i = 0; i < n; i++) {
      const a = x0 + w * i / n, b = x0 + w * (i + 1) / n, c = stripe && i % 2 ? pale : s, sag = 0.015 + out * 0.012, m = [(H + lip) / 2 - sag, (o + 0.09 + edge) / 2];
      f.quad([a, H, o + 0.09], [b, H, o + 0.09], [b, m[0], m[1]], [a, m[0], m[1]], c, [0, 1, 0.5]); f.quad([a, m[0], m[1]], [b, m[0], m[1]], [b, lip, edge], [a, lip, edge], c, [0, 1, 0.5]);
      const under = shade(c, 0.62), z = 0.006; f.quad([a, H - z, o + 0.09], [b, H - z, o + 0.09], [b, m[0] - z, m[1]], [a, m[0] - z, m[1]], under, [0, -1, -0.5]); f.quad([a, m[0] - z, m[1]], [b, m[0] - z, m[1]], [b, lip - z, edge], [a, lip - z, edge], under, [0, -1, -0.5]);
      if (stripe || has(st, 'scallop')) { const k = 5, pts = [[b, lip], [a, lip], ...Array.from({ length: k + 1 }, (_, j) => [a + (b - a) * j / k, h0 + v * 0.3 * (1 - Math.sin(Math.PI * j / k))])]; f.plate(pts, edge + 0.004, c, 0.005); }
      else f.quad([a, h0, edge + 0.004], [b, h0, edge + 0.004], [b, lip, edge + 0.004], [a, lip, edge + 0.004], c, [0, 0, 1]);
      if (i && (stripe || !words)) f.box(a - 0.003, a + 0.003, h0 + (stripe ? v * 0.3 : 0), lip, edge + 0.004, edge + 0.006, shade(c, 0.8), 'tb');
    }
    f.box(x0, x1, lip - 0.03, lip + 0.008, edge - 0.03, edge + 0.003, dark);
    for (const x of [x0 + 0.05, x1 - 0.05]) { const k = x < (x0 + x1) / 2 ? 1 : -1, q = Math.min(w * 0.2, out * 0.35), lo = lip - 0.02; f.box(x - 0.03, x + 0.03, H - 0.12, H, o, o + 0.05, dark); tube(f, [[x, H - 0.07, o + 0.03], [x + k * q, (H + lo) / 2 - 0.05, o + out * 0.5], [x, lo, edge - 0.03]], 0.016, dark, 6); ball(f, x + k * q, (H + lo) / 2 - 0.05, o + out * 0.5, 0.026, dark, 6); }
    if (words && stripe) flat(f, x0 + w * 0.06, x1 - w * 0.06, h0 + v * 0.3, lip - 0.01, edge + 0.0075, s);
    if (words) letters(f, words, x0 + w * 0.08, x1 - w * 0.08, h0 + v * (stripe ? 0.3 : 0.05), lip - v * 0.1, edge + 0.008, e.ink || inkOn(s.t), fontOf(e));
    const q = e.slope; if (q?.text) {   // painted on the cloth itself: `h0`, `h1` are shares of the slope, from its lower edge
      const long = Math.hypot(edge - o - 0.09, H - lip), box = [q.x0 ?? x0 + w * 0.1, q.x1 ?? x1 - w * 0.1, long * (q.h0 ?? 0.2), long * (q.h1 ?? 0.8)], L = lines(q.text), d = (box[3] - box[2]) / L.length, n_ = f.turn(0, (edge - o - 0.09) / long, (H - lip) / long);
      L.forEach((l, i) => { const b = [box[0], box[1], box[3] - (i + 1) * d, box[3] - i * d], p = place(l, fontOf(q), b, b, true); put(f, p.words, p.box, fontOf(q), q.ink || inkOn(s.t), (x, y) => { const k = y / long; return f.world(x, lip + (H - lip) * k + 0.014 - 4 * k * (1 - k) * (0.015 + out * 0.012) * 0.9, edge + (o + 0.09 - edge) * k + 0.012); }, n_); });
    }
  },
  sign(f, e, o, c) { const deep = e.board === null ? null : sunk(f, c, e, o); if (deep !== null) { sign(f, { ...e, out: 0.015, board: e.board || e.skin?.t || [226, 224, 216] }, deep - 0.025, deep - 0.015, null); return; } sign(f, { ...e, out: e.out ?? 0.05, board: e.board === null ? null : e.board || e.skin?.t || [226, 224, 216] }, o - 0.01, o, c.skinAt((e.x0 + e.x1) / 2, (e.h0 + e.h1) / 2).t); },
  blade_sign(f, e, o) {
    const s = skin(e.skin, 'panel', [226, 226, 222]), st = low(e.style), out = Math.max(0.2, e.out || 0.55), t = Math.min(0.12, Math.max(0.03, e.x1 - e.x0)), rim = has(st, 'steel', 'metal frame') ? STEEL : shade(s, 0.8), m = (e.x0 + e.x1) / 2, x0 = m - t / 2, x1 = m + t / 2, a = o + 0.08, b = o + out, { h0, h1 } = e, ink = e.ink || inkOn(s.t), words = String(e.text || '');
    if (has(st, 'cross') && (e.ink || e.light || has(st, 'unlit', 'outlined'))) {   // case, a ring of small lights, a cross of other lights in the middle; dull by day
      const lit = /\blit\b/.test(st), r = Math.min(b - a, h1 - h0) / 2, z = (a + b) / 2, h = (h0 + h1) / 2, k = r * 0.42, X = (q, p) => [[p, q], [p, p], [q, p], [q, -p], [p, -p], [p, -q], [-p, -q], [-p, -p], [-q, -p], [-q, p], [-p, p], [-p, q]].map(([u, v]) => [u, h + v]);
      const night = [38, 44, 44], own = (c, w) => S('panel', ...(lit ? c.map((v) => Math.min(255, v * 1.25 + 20)) : mix(night, c, w))), ring = own(e.light || [70, 190, 110], 0.62), core = own(e.ink || [84, 130, 220], 0.7), d = Math.max(0.03, r / 9);
      aside(f, x1, z, 1).plate(X(r, k), 0, skin(e.skin, 'metal_painted', [44, 104, 66]), t);
      for (const [x, side] of [[x0, -1], [x1, 1]]) {
        const g = aside(f, x, z, side), R = r - d * 0.7, K = k - d * 0.7, i1 = r * 0.6, i2 = k * 0.5; if (side < 0) g.plate(X(r, k), 0, skin(e.skin, 'metal_painted', [44, 104, 66]));
        g.plate(X(R, K), 0.003, S('panel', ...night)); g.plate(X(i1, i2), 0.006, core);
        for (let u = -Math.floor(R / d); u <= R / d; u++) for (let v = -Math.floor(R / d); v <= R / d; v++) { const p = Math.abs(u * d), q = Math.abs(v * d), inside = (A, B, m) => (p < A - m && q < B - m) || (q < A - m && p < B - m); if (inside(R, K, d * 0.3) && !inside(i1, i2, -d * 0.45)) flat(g, u * d - d * 0.36, u * d + d * 0.36, h + v * d - d * 0.13, h + v * d + d * 0.13, 0.005, ring); }
      }
    } else if ((has(low(words), 'creu', 'cross', 'farm') && !has(st, 'round', 'slant', 'outlined', 'along', 'filling')) || has(st, 'cross')) {   // the green cross of a chemist
      const g = S('panel', 58, 214, 112), r = Math.min(b - a, h1 - h0) / 2, z = (a + b) / 2, h = (h0 + h1) / 2, k = r * 0.36;
      for (const [p, q, u, v] of [[z - r, z + r, h - k, h + k], [z - k, z + k, h - r, h - k], [z - k, z + k, h + k, h + r]]) f.box(x0, x1, u, v, p, q, g);
      for (const x of [x0 - 0.002, x1 + 0.002]) f.quad([x, h - k * 0.4, z - r * 0.8], [x, h - k * 0.4, z + r * 0.8], [x, h + k * 0.4, z + r * 0.8], [x, h + k * 0.4, z - r * 0.8], S('plain', 190, 255, 206), [x < m ? -1 : 1, 0, 0]);
    } else if (e.lean || has(st, 'slant', 'rounded', 'outlined', 'along')) {   // a flat shape in the plane o, h, turned by `lean` degrees: its top away from the wall
      const lean = (e.lean ?? (has(st, 'slant') ? 25 : 0)) * Math.PI / 180, [C, N] = [Math.cos(lean), Math.sin(lean)], A = (b - a) / 2, B = (h1 - h0) / 2, zc = a + A * C + B * Math.abs(N), hc = (h0 + h1) / 2, P = (x, u, v) => [x, hc - u * N + v * C, zc + u * C + v * N], R = has(st, 'rounded') ? Math.min(A, B) * 0.6 : 0.002;
      const edge = (d) => [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].flatMap(([p, q, k]) => arc(p * (A - R), q * (B - R), Math.max(0.001, R - d), Math.PI / 2 * k, Math.PI / 2 * (k + 1), 4).map(([u, v]) => (R < 0.01 ? [p * (A - d), q * (B - d)] : [u, v]))), E = edge(0), line = S('panel', ...ink);
      E.forEach((p, i) => { const q = E[(i + 1) % E.length], n = P(0, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); f.quad(P(x0, ...p), P(x1, ...p), P(x1, ...q), P(x0, ...q), rim, [0, n[1] - hc, n[2] - zc]); });
      for (const k of [-1, 1]) {
        const x = k < 0 ? x0 : x1; for (let i = 1; i + 1 < E.length; i++) f.tri(P(x, ...E[0]), P(x, ...E[i]), P(x, ...E[i + 1]), s, [k, 0, 0]);
        if (has(st, 'outlined')) { const I = edge(0.035), J = edge(0.05); I.forEach((p, i) => { const j = (i + 1) % I.length; f.quad(P(x + k * 0.004, ...p), P(x + k * 0.004, ...I[j]), P(x + k * 0.004, ...J[j]), P(x + k * 0.004, ...J[i]), line, [k, 0, 0]); }); }
        const fills = has(st, 'filling'), paint = (word, u0, u1, v0, v1, turn) => { if (!word) return; const box = [u0, u1, v0, v1], q = place(String(word), e.font || 'sans', box, box, fills); put(f, q.words, q.box, e.font || 'sans', ink, (u, v) => f.world(...P(x + k * 0.012, turn ? k * v : -k * u, turn ? u : v)), f.turn(k, 0, 0)); }, L = lines(words), g = fills && has(st, 'outlined') ? 0.15 : 0.07;
        if (has(st, 'along')) L.forEach((l, i) => { const d = (2 * A - g) / L.length; paint(l, -B + g, B - g, A - g / 2 - (i + 1) * d, A - g / 2 - i * d, true); });
        else { const S_ = L.length === 1 && B > A * 1.8 && words.length < 12 ? [...words] : L, d = (2 * B - 2 * g) / (S_.length || 1); S_.forEach((l, i) => paint(l, -A + g / 2, A - g / 2, B - g - (i + 1) * d, B - g - i * d, false)); }
      }
    } else if (has(st, 'round')) {
      const r = Math.min(b - a, h1 - h0) / 2, z = (a + b) / 2, h = (h0 + h1) / 2, at = (x, q) => Array.from({ length: 24 }, (_, i) => [x, h + Math.sin(i * Math.PI / 12) * q, z + Math.cos(i * Math.PI / 12) * q]), L = lines(words), d = r * 1.1 / (L.length || 1);
      for (const k of [-1, 1]) {
        const x = k < 0 ? x0 : x1; const R = at(x, r - 0.015), Q = at(x, r); for (let i = 1; i < 23; i++) f.tri(R[0], R[i], R[i + 1], s, [k, 0, 0]); for (let i = 0; i < 24; i++) f.quad(Q[i], Q[(i + 1) % 24], R[(i + 1) % 24], R[i], rim, [k, 0, 0]);
        L.forEach((l, i) => sideText(f, l, x + k * 0.01, k, z - r * 0.8, z + r * 0.8, h + r * 0.55 - (i + 1) * d, h + r * 0.55 - i * d, ink, e.font || 'sans'));
      }
      const A = at(x0, r), B = at(x1, r); for (let i = 0; i < 24; i++) { const j = (i + 1) % 24; f.quad(A[i], B[i], B[j], A[j], rim, [0, A[i][1] + A[j][1] - 2 * h, A[i][2] + A[j][2] - 2 * z]); }
    } else {
      f.box(x0, x1, h0, h1, a, b, rim, 'lr'); f.quad([x0, h0, a], [x1, h0, a], [x1, h1, a], [x0, h1, a], rim, [0, 0, -1]);
      for (const k of [-1, 1]) {
        const x = k < 0 ? x0 : x1, g = Math.min(0.012, (b - a) * 0.05), P = (u, v) => [x, h0 + g + v * (h1 - h0 - 2 * g), a + g + u * (b - a - 2 * g)], Q = (u, v) => [x, h0 + v * (h1 - h0), a + u * (b - a)], C = [[0, 0], [1, 0], [1, 1], [0, 1]];   // board and rim lie in one plane: nothing to flicker from afar
        f.quad(...C.map((p) => P(...p)), s, [k, 0, 0]); C.forEach((p, i) => { const q = C[(i + 1) % 4]; f.quad(Q(...p), Q(...q), P(...q), P(...p), rim, [k, 0, 0]); });
        const fills = has(st, 'filling'), L = lines(words), up = L.length === 1 && h1 - h0 > (b - a) * 1.8 && words.length < 12 ? [...words] : L.length === 1 && words.length > 9 ? words.split(' ') : L, d = (h1 - h0 - 0.06) / (up.length || 1);
        up.forEach((l, i) => sideText(f, l, x + k * 0.01, k, a + 0.03, b - 0.03, h1 - 0.03 - (i + 1) * d + (fills ? d * 0.06 : 0), h1 - 0.03 - i * d - (fills ? d * 0.06 : 0), ink, e.font || 'sans', fills));
      }
    }
    const turn = (e.lean ?? (has(st, 'slant') ? 25 : 0)) * Math.PI / 180, reach = (k) => { if (!turn) return a + 0.005; const A = (b - a) / 2, B = (h1 - h0) / 2, N = Math.sin(turn), C = Math.cos(turn), v = Math.max(-B, Math.min(B, ((k - 0.5) * 2 * B - A * N) / C)); return a + B * Math.abs(N) + v * N + 0.06; };   // to the edge of a leaning board
    f.box(m - 0.05, m + 0.05, h0 + (h1 - h0) * 0.3, h1 - (h1 - h0) * 0.3, o, o + 0.012, STEEL); for (const k of [0.36, 0.64]) f.box(m - 0.015, m + 0.015, h0 + (h1 - h0) * k - 0.015, h0 + (h1 - h0) * k + 0.015, o, reach(k), STEEL);
  },
  lamp(f, e, o) {
    const s = skin(e.skin, 'metal_painted', [32, 34, 34]), st = low(e.style) + low(e.text), { x0, x1, h0, h1 } = e, m = (x0 + x1) / 2, t = h1 - h0, w = x1 - x0, out = Math.max(0.12, e.out || 0.3), warm = /\blit\b/.test(st) ? S('plain', 255, 236, 196) : S('panel', 186, 194, 194);   // unlit by day unless said
    if (has(st, 'disc', 'dish')) { discLamp(f, e, o, s, out); return; }
    if (has(st, 'globe')) { globes(f, e, o, s, st, out); return; }
    if (has(st, 'bell')) {   // a small bell on a bent arm
      const z = o + out - w / 2, c = skin(e.skin, 'metal_painted', [232, 230, 224]), prof = [[0.16, 1], [0.24, 0.82], [0.34, 0.45], [0.62, 0.16], [1, 0]].map(([r, h]) => new THREE.Vector2(r * w / 2, h * t * 0.62));
      disc(f, m, h0 + t * 0.6, 0.035, o + 0.012, 0.012, c, 8); tube(f, [[m, h0 + t * 0.6, o], [m, h0 + t * 0.72, o + out * 0.25], [m, h1, o + out * 0.5], [m, h1 - t * 0.04, z - 0.02], [m, h0 + t * 0.6, z]], 0.009, c, 5);
      f.add(new THREE.LatheGeometry(prof, 12), m, h0, z, c); ball(f, m, h0 + t * 0.1, z, w * 0.17, /\blit\b/.test(st) ? warm : S('panel', 226, 226, 218), 6); return;
    }
    if (/long (\w+ ){0,2}arm/.test(st)) { longArm(f, e, o, s, out, /\blit\b/.test(st) ? warm : null); return; }
    if (has(st, 'flood', 'spot', 'modern') || t < w * 0.8) {   // a floodlight on a stirrup
      f.box(m - 0.04, m + 0.04, h0 + t * 0.2, h1, o, o + 0.03, s); tube(f, [[m, h0 + t * 0.6, o], [m, h0 + t * 0.7, o + out * 0.6]], 0.012, s, 5);
      const a = o + out * 0.5, b = o + out, P = (x, h, z) => [x, h, z], q = [[x0, h0 + t * 0.3, a], [x1, h0 + t * 0.3, a], [x1, h0, b], [x0, h0, b]], r = q.map(([x, h, z]) => P(x, h + t * 0.45, z + 0.02));
      f.quad(...q, warm, [0, -1, 0]); f.quad(...r, s, [0, 1, 0]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; f.quad(q[i], q[j], r[j], r[i], s, [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]][i]); }
      return;
    }
    if (t > w * 2 && out < 0.25) { f.box(x0, x1, h0, h1, o, o + out, s, 'tb'); flat(f, x0, x1, h0, h1, o + out, s); for (const h of [h0, h1]) f.quad([x0, h, o], [x1, h, o], [x1, h, o + out], [x0, h, o + out], warm, [0, h === h0 ? -1 : 1, 0]); return; }
    // The iron lantern: hanging from its arm, or standing on it.
    const n = has(st, 'six') ? 6 : 4, stand = has(st, 'standing'), R = Math.min(w / 2, out * 0.45), z = o + out - R, b = h0 + t * (stand ? 0.32 : 0.08), c = h0 + t * (stand ? 0.78 : 0.62), up = t * (stand ? 0.14 : 0.2);
    const ring = (k, h) => Array.from({ length: n }, (_, i) => { const a = Math.PI * (2 * i + 1) / n, q = R * k / Math.cos(Math.PI / n); return [m + Math.cos(a) * q, h, z + Math.sin(a) * q]; }), A = ring(0.6, b), B = ring(1, c), C = ring(1.15, c), D = ring(0.25, c + up);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = Math.PI * (2 * i + 2) / n, u = [Math.cos(a), 0, Math.sin(a)]; f.quad(A[i], A[j], B[j], B[i], warm, u); f.quad(C[i], C[j], D[j], D[i], s, [u[0], 1, u[2]]); f.tri(C[i], C[j], [m, c, z], shade(s, 0.7), [0, -1, 0]); f.tri(A[i], A[j], [m, b, z], s, [0, -1, 0]); f.tri(D[i], D[j], [m, c + up + 0.01, z], s, [0, 1, 0]); tube(f, [A[i], B[i]], 0.007, s, 4); tube(f, [B[i], B[j]], 0.009, s, 4); tube(f, [A[i], A[j]], 0.008, s, 4); }
    if (stand) {
      const a = h0 + t * 0.2, g = aside(f, m, o, -1), L = out - R; f.box(m - 0.035, m + 0.035, h0, h0 + t * 0.34, o, o + 0.016, s);
      tube(f, [[m, a, o], [m, a, z]], 0.014, s, 6); tube(f, [[m, a, z], [m, b, z]], 0.016, s, 6); tube(f, [[m, h0 + t * 0.03, o + 0.01], [m, h0 + t * 0.08, o + L * 0.5], [m, a, o + L * 0.92]], 0.009, s, 5); ball(f, m, a, z, 0.026, s, 6); ball(f, m, h1 - t * 0.03, z, Math.min(0.03, t * 0.03), s, 6); tube(f, [[m, c + up, z], [m, h1 - t * 0.03, z]], 0.008, s, 4);
      const q = Math.max(1, Math.round(L / 0.28)); for (let i = 0; i < q; i++) scroll(g, L * (i + 0.5) / q, a + 0.012, L / q * 0.9 * (i % 2 ? -1 : 1), Math.min(0.24, t * 0.2), 0, s, 0.018);
    } else { f.box(m - 0.03, m + 0.03, c - 0.02, h1, o, o + 0.014, s); tube(f, [[m, c, o + 0.01], [m, h1 - t * 0.06, o + out * 0.25], [m, h1, z - 0.01], [m, h1 - t * 0.04, z], [m, c + up, z]], 0.01, s, 6); ball(f, m, b - 0.012, z, 0.014, s, 5); }
  },
  flag(f, e, o) {
    const s = skin(e.skin, 'fabric', [200, 40, 44]), named = /^(senyera|estelada|catal\w*|spain|spanish|espan\w*|españ\w*|white)([ ,]+(flag|stripes|hung|banner))*$/.test(low(e.text).trim()), st = `${low(e.style)} ${named ? low(e.text) : ''}`, words = named ? '' : String(e.text || '').trim(), { x0, x1, h0, h1 } = e, w = x1 - x0, t = h1 - h0, out = Math.max(0.05, e.out || 0.9);
    const star = has(st, 'estelada'), bars = star || has(st, 'senyera', 'catal'), spain = has(st, 'spain', 'spanish', 'espan', 'españ'), blue = S('fabric', 32, 74, 156), pale = S('fabric', 240, 238, 230), upright = has(st, 'upright', 'vertical') || (t > w && !has(st, 'lying', 'horizontal'));
    const dye = (v) => bars ? S('fabric', ...(Math.floor(v * 9) % 2 ? [198, 32, 38] : [248, 204, 40])) : spain ? S('fabric', ...(v > 0.25 && v < 0.75 ? [246, 196, 40] : [190, 28, 36])) : s;
    // The cloth: u from the pole or the top along the stripes, v across them. `at` puts a point of it in space, `d` metres before it.
    const weave = (at, U, V, long, wide_, hint, sides) => {
      for (let i = 0; i < U; i++) for (let k = 0; k < V; k++) f.quad(at(i / U, k / V, 0), at((i + 1) / U, k / V, 0), at((i + 1) / U, (k + 1) / V, 0), at(i / U, (k + 1) / V, 0), dye((k + 0.5) / V), hint);
      if (!star) return;
      const L = Math.min(0.6, 0.8 * wide_ / long), M = 8, r = wide_ * 0.17, c = L * 0.36;
      for (const d of sides) {
        for (let k = 0; k < V; k++) for (let i = 0; i < M; i++) { const e0 = L * (1 - Math.abs(2 * k / V - 1)), e1 = L * (1 - Math.abs(2 * (k + 1) / V - 1)); f.quad(at(e0 * i / M, k / V, d), at(e0 * (i + 1) / M, k / V, d), at(e1 * (i + 1) / M, (k + 1) / V, d), at(e1 * i / M, (k + 1) / V, d), blue, [hint[0] * Math.sign(d), hint[1], hint[2] * Math.sign(d)]); }
        const tip = Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5, q = r * (i % 2 ? 0.4 : 1); return at(c - Math.cos(a) * q / long, 0.5 + Math.sin(a) * q / wide_, d * 1.8); }), mid = at(c, 0.5, d * 1.8);
        tip.forEach((p, i) => f.tri(mid, p, tip[(i + 1) % 10], pale, [hint[0] * Math.sign(d), hint[1], hint[2] * Math.sign(d)]));
      }
    };
    if (out < 0.4 || words || has(st, 'banner', 'hung')) {   // hung on a railing or the wall
      const soft = words ? 0.004 : 0.012, z = (x) => o + Math.max(0.015, out) + soft * Math.sin(x * 19 + x0) * Math.min(1, t), X = (k) => x0 + w * k, sag = (k, h) => (h < 0.001 ? 0.012 * Math.sin(k * 14 + x0) : 0), at = upright ? (u, v, d) => [X(v), h1 - t * u + sag(v, 1 - u), z(X(v)) + d] : (u, v, d) => [X(u), h1 - t * v + sag(u, 1 - v), z(X(u)) + d], K = Math.max(4, Math.min(40, Math.round(w / 0.07)));
      weave(at, upright ? 6 : K, bars || spain ? (upright ? 18 : 18) : upright ? K : 4, upright ? t : w, upright ? w : t, [0, 0, 1], [0.007]);
      if (words) { const n = lines(words).length, a = t * 0.12, H = Math.min(t - 2 * a, n * w * 0.45), m = (h0 + h1) / 2; letters(f, words, x0 + w * 0.05, x1 - w * 0.05, m - H / 2, m + H / 2, o + Math.max(0.015, out) + 0.012, e.ink || inkOn(s.t), e.font || 'sans'); }
      return;
    }
    const m = x0 + w * 0.5, foot = [m, h0 + t * 0.35, o], tip = [m, h1, o + out], dir = [tip[1] - foot[1], tip[2] - foot[2]], drop = t * 0.62;   // a pole aslant, the cloth falling from it
    f.box(m - 0.05, m + 0.05, foot[1] - 0.08, foot[1] + 0.08, o, o + 0.015, IRON); tube(f, [foot, tip], 0.016, S('metal_painted', 214, 210, 200), 6); ball(f, tip[0], tip[1] + 0.02, tip[2] + 0.02, 0.032, BRASS, 6);
    weave((d, v, off) => { const a = 0.98 - 0.68 * v; return [m + Math.sin(a * 17 + x0 * 3) * 0.12 * w * d + (f.dice(x0, 2) - 0.5) * 0.1 * d + off, foot[1] + dir[0] * a - drop * d, foot[2] + dir[1] * (a + (0.62 - a) * 0.5 * d)]; }, 7, 18, drop, 0.68 * Math.hypot(...dir), [1, 0, 0.4], [0.012, -0.012]);
  },
  cable(f, e, o) {
    if (has(low(e.style), 'bundle', 'thick', 'untidy')) { EXTRAS.cables(f, e, o); return; }
    const s = skin(e.skin, 'plain', [40, 39, 38]), w = e.x1 - e.x0, t = e.h1 - e.h0;
    if (t > w) { for (let i = 0; i < 2; i++) { const x = (e.x0 + e.x1) / 2 + i * 0.018, N = Math.ceil(t / 1.2); tube(f, Array.from({ length: N + 1 }, (_, j) => [x + (f.dice(x, j) - 0.5) * 0.012, e.h0 + t * j / N, o + 0.014]), 0.008, s, 4); } return; }
    const h = (e.h0 + e.h1) / 2, n = Math.max(1, Math.round(w / 1.3)), many = w > 1 ? 3 : 2, z = o + 0.02;
    for (let i = 0; i < many; i++) tube(f, Array.from({ length: n * 4 + 1 }, (_, j) => { const u = (j % 4) / 4, k = Math.floor(j / 4), sag = (0.02 + (e.h0 > 5 ? 0.02 : 0.07) * f.dice(e.x0, k, i)) * 4 * u * (1 - u); return [e.x0 + w * j / (n * 4), h + (i - 1) * 0.016 - sag, z + i * 0.004 + sag * 0.25]; }), (e.h0 > 5 ? 0.012 : 0.0075) + 0.003 * f.dice(i, e.x0), shade(s, 0.9 + i * 0.12), 4);
    for (let k = 0; k <= n; k++) { const x = Math.min(e.x1 - 0.02, e.x0 + w * k / n); f.box(x - 0.008, x + 0.008, h - 0.032, h + 0.034, o, z + 0.024, STEEL); }
    if (w > 3 && f.dice(e.x0, 9) < 0.7) { const x = e.x0 + w * (0.2 + 0.6 * f.dice(e.x0, 8)); f.box(x, x + 0.13, h - 0.2, h - 0.04, o, o + 0.055, S('plain', 60, 60, 60)); }
  },
  vent(f, e, o) {
    const s = skin(e.skin, 'metal_painted', [190, 188, 180]), { x0, x1, h0, h1 } = e, w = 0.02, z = o + Math.max(0.015, Math.min(0.06, e.out || 0));
    flat(f, x0, x1, h0, h1, o + 0.003, shade(s, 0.25)); frame(f, x0, x1, h0, h1, w, o, z, s); f.box(x0, x1, h1 - 0.001, h1, o, z, s, 'fb'); for (const [x, k] of [[x0, -1], [x1, 1]]) f.quad([x, h0, o], [x, h0, z], [x, h1, z], [x, h1, o], s, [k, 0, 0]);
    const d = Math.max(0.035, (h1 - h0) / 16); for (let h = h0 + w; h + d * 0.8 < h1 - w + 0.01; h += d) f.quad([x0 + w, h, z - 0.002], [x1 - w, h, z - 0.002], [x1 - w, h + d * 0.7, o + 0.005], [x0 + w, h + d * 0.7, o + 0.005], s, [0, 0.6, 1]);
  },
  plaque(f, e, o) {
    if (has(low(e.style), 'no parking')) { noParking(f, e.x0, e.x1, e.h0, e.h1, o, e.text); return; }
    const s = skin(e.skin, 'metal_brushed', [196, 180, 140]), { x0, x1, h0, h1 } = e, z = o + Math.max(0.01, e.out || 0.02), w = x1 - x0, t = h1 - h0; f.box(x0, x1, h0, h1, o, z - 0.004, s); bevel(f, x0, x1, h0, h1, z - 0.004, z, 0.005, s);
    for (const [x, h] of [[x0, h0], [x1, h0], [x0, h1], [x1, h1]]) if (w > 0.12) disc(f, x + (x === x0 ? 0.018 : -0.018), h + (h === h0 ? 0.018 : -0.018), 0.006, z + 0.002, 0.002, STEEL, 6);
    const ink = e.ink || inkOn(s.t); if (e.text) letters(f, e.text, x0 + w * 0.08, x1 - w * 0.08, h0 + t * 0.06, h1 - t * 0.06, z + 0.001, ink, e.font || 'serif'); else for (let i = 0; i < Math.min(5, Math.floor(t / 0.035)); i++) flat(f, x0 + w * 0.16, x1 - w * (0.16 + 0.22 * f.dice(x0, i)), h1 - t * 0.2 - i * 0.03, h1 - t * 0.2 - i * 0.03 + 0.009, z + 0.0015, S('plain', ...mix(s.t, ink, 0.6)));
  },
  camera(f, e, o) {
    const s = skin(e.skin, 'metal_painted', [226, 226, 222]), m = (e.x0 + e.x1) / 2, h = (e.h0 + e.h1) / 2, out = Math.max(0.14, Math.min(0.4, e.out || 0.2)), k = f.dice(e.x0, 1) < 0.5 ? -1 : 1, r = Math.min(0.04, (e.h1 - e.h0) * 0.3);
    disc(f, m, h + r, 0.035, o + 0.012, 0.012, s, 10); tube(f, [[m, h + r, o], [m, h + r, o + out * 0.35], [m, h, o + out * 0.45]], 0.011, s, 6); const a = [m - k * 0.03, h + 0.012, o + out * 0.3], b = [m + k * 0.07, h - 0.03, o + out]; tube(f, [a, b], r, s, 8); const d = b.map((v, i) => v + (v - a[i]) * 0.02); tube(f, [b, d], r * 0.78, DARK, 8);
  },
  alarm(f, e, o) {
    const s = skin(e.skin, 'panel', [206, 44, 38]), { x0, x1, h0, h1 } = e, z = o + Math.max(0.05, Math.min(0.12, e.out || 0.09)), m = (x0 + x1) / 2, w = x1 - x0, t = h1 - h0; f.box(x0, x1, h0, h1, o, z - 0.02, s); bevel(f, x0, x1, h0, h1, z - 0.02, z, 0.02, s);
    f.box(m - w * 0.12, m + w * 0.12, h0 - 0.025, h0, o + 0.015, z - 0.025, S('panel', 60, 110, 200)); if (e.text) letters(f, e.text, x0 + 0.03, x1 - 0.03, h0 + t * 0.35, h1 - t * 0.1, z + 0.001, inkOn(s.t), 'sans'); for (let i = 0; i < 3; i++) flat(f, x0 + w * 0.25, x1 - w * 0.25, h0 + t * 0.16 + i * 0.014, h0 + t * 0.16 + i * 0.014 + 0.006, z + 0.001, shade(s, 0.4));
  },
  house_number(f, e, o) {
    const s = skin(e.skin, 'tile_ceramic', [232, 230, 222]), t = s.m === 'tile_ceramic' ? { m: 'panel', t: s.t } : s, { x0, x1, h0, h1 } = e, z = o + 0.016, blue = [34, 62, 128], ink = e.ink || (bright(t.t) > 120 ? blue : [244, 242, 234]);
    f.box(x0, x1, h0, h1, o, z - 0.004, t); bevel(f, x0, x1, h0, h1, z - 0.004, z, 0.006, t); const g = 0.012, W = 0.005, line = S('panel', ...ink); for (const q of [[x0 + g, x1 - g, h0 + g, h0 + g + W], [x0 + g, x1 - g, h1 - g - W, h1 - g], [x0 + g, x0 + g + W, h0 + g, h1 - g], [x1 - g - W, x1 - g, h0 + g, h1 - g]]) flat(f, ...q, z + 0.001, line);
    letters(f, e.text, x0 + 0.02, x1 - 0.02, h0 + 0.004, h1 - 0.004, z + 0.001, ink, e.font || 'serif');
  },
  antenna(f, e, o) {
    const s = skin(e.skin, 'metal_brushed', [170, 170, 170]), m = (e.x0 + e.x1) / 2, w = e.x1 - e.x0, t = e.h1 - e.h0, z = o + Math.min(0.3, Math.max(0.08, e.out || 0.1));
    if (has(low(e.style) + low(e.text), 'dish') || t < w * 1.3) {   // a bowl looking up and out, its eye on an arm from the lower rim
      const r = Math.min(w, t) / 2, h = (e.h0 + e.h1) / 2, R = r * 1.6, tip = 0.4, go = (d, v) => [m, h + Math.sin(tip) * d + Math.cos(tip) * v, z + Math.cos(tip) * d - Math.sin(tip) * v], eye = go(r * 0.95, -r * 0.1), rim = go(R - Math.cos(0.675) * R, -r);
      f.add(new THREE.SphereGeometry(R, 14, 4, 0, Math.PI * 2, 0, 0.675).rotateX(-Math.PI / 2).translate(0, 0, R).rotateX(-tip), m, h, z, S('metal_painted', 214, 212, 206));
      tube(f, [[m, h - r * 0.5, o], [m, h - r * 0.5, o + (z - o) * 0.6], go(0, 0)], 0.016, s, 6); f.box(m - 0.05, m + 0.05, h - r * 0.5 - 0.06, h - r * 0.5 + 0.06, o, o + 0.012, s); tube(f, [rim, eye], 0.008, s, 4); tube(f, [eye, go(r * 0.75, -r * 0.08)], 0.024, WHITE, 6); return;
    }
    tube(f, [[m, e.h0, z], [m, e.h1, z]], 0.016, s, 6); for (const h of [e.h0 + 0.1, e.h0 + Math.min(t * 0.4, 0.8)]) f.box(m - 0.012, m + 0.012, h, h + 0.02, o, z, s);
    const h = e.h1 - 0.1; tube(f, [[m, h, z - w * 0.25], [m, h, z + w * 0.9]], 0.009, s, 4); for (let i = 0; i < 8; i++) { const k = w / 2 * (1 - i * 0.07), y = z - w * 0.2 + w * 1.05 * i / 7; tube(f, [[m - k, h, y], [m + k, h, y]], 0.005, s, 4); }
  },
  plants(f, e, o) {
    const s = skin(e.skin, 'stucco_rough', [164, 92, 60]), { x0, x1, h0, h1 } = e, w = x1 - x0, t = h1 - h0, d = Math.min(0.45, Math.max(0.16, e.out || 0.3)), n = Math.max(1, Math.round(w / Math.max(0.3, Math.min(0.55, t * 0.6)))), k = w / n;
    for (let i = 0; i < n; i++) {
      const m = x0 + (i + 0.5) * k, r = Math.min(d / 2, k * 0.42), p = Math.min(t * 0.38, 0.5), z = o + r + 0.03; f.add(new THREE.CylinderGeometry(r, r * 0.74, p, 10, 1, true), m, h0 + p / 2, z, s); f.add(new THREE.CylinderGeometry(r * 1.07, r * 1.07, p * 0.16, 10, 1, true), m, h0 + p * 0.94, z, s); f.add(new THREE.CircleGeometry(r * 1.05, 10).rotateX(-Math.PI / 2), m, h0 + p * 0.97, z, S('plain', 58, 42, 30));
      if (has(low(e.style), 'palm')) palm(f, m, h0 + p, z, Math.max(r, 0.24), t - p, o); else tuft(f, m, h0 + p, z, r, t - p, o);
    }
  },
  /** A small fixed roof: a slab or a pane on arms. */
  shade(f, e, o) {
    const s = skin(e.skin, 'metal_painted', [70, 70, 70]), { x0, x1, h0, h1 } = e, out = Math.max(0.1, e.out || 0.6);
    if (h1 - h0 > 0.35 && s.m !== 'metal_painted' && s.m !== 'panel') { EXTRAS.awning(f, { ...e, skin: s, style: `${e.style || ''} plain` }, o); return; }
    const t = Math.min(h1 - h0, 0.6), b = h1 - t; f.box(x0, x1, b, h1, o, o + out, s); f.box(x0 - 0.015, x1 + 0.015, h1, h1 + 0.02, o, o + out + 0.015, shade(s, 0.85)); if (t < 0.15 && out > 0.4) for (const x of [x0 + 0.15, x1 - 0.15]) tube(f, [[x, h1 + out * 0.6, o], [x, h1 + 0.02, o + out * 0.85]], 0.009, STEEL, 5);
    if (e.text) letters(f, e.text, x0 + 0.1, x1 - 0.1, b, h1, o + out + 0.001, e.ink || inkOn(s.t), e.font || 'sans');
  },
};

Object.assign(EXTRAS, {
  /** An iron post at `out` (on a balcony's rail) held to the wall by struts from its top, with a knot of iron on it. */
  stay(f, e, o) {
    const s = skin(e.skin, 'metal_painted', [40, 42, 46]), { h0, h1 } = e, m = (e.x0 + e.x1) / 2, t = h1 - h0, z = o + (e.out || 0.8), k = h1 - t * 0.12; tube(f, [[m, h0, z], [m, h1 - t * 0.05, z]], 0.02, s, 6);
    for (const x of [e.x0, e.x1]) { tube(f, [[m, k, z], [x, h0 + t * 0.35, o]], 0.014, s, 5); disc(f, x, h0 + t * 0.35, 0.04, o + 0.01, 0.01, s, 6); }
    const g = aside(f, m, z, -1); for (const y of [-1, 1]) { scroll(f, m + y * 0.06, k - 0.04, y * 0.13, 0.2, z, s, 0.022); scroll(g, y * 0.06, k - 0.04, y * 0.13, 0.2, 0, s, 0.022); } f.add(new THREE.CylinderGeometry(0, 0.024, 0.16, 5, 1), m, h1 - 0.06, z, s);
  },
  /** A thick untidy bundle within the box: strands that part and meet again at the clips, loops, loose ends. */
  cables(f, e, o) {
    const s = skin(e.skin, 'plain', [40, 39, 38]), { x0, x1, h0, h1 } = e, up = h1 - h0 > x1 - x0, long = up ? h1 - h0 : x1 - x0, thick = up ? x1 - x0 : h1 - h0, n = Math.max(1, Math.round(long / 1.1)), many = Math.max(5, Math.min(11, Math.round(thick / 0.03))), P = (a, b, z) => (up ? [x0 + b, h0 + a, z] : [x0 + a, h0 + b, z]), knot = (k) => thick * (up ? 0.44 + 0.12 * f.dice(x0, k, 91) : 0.4 + 0.3 * f.dice(x0, k, 91)), wide = Math.min(thick * 0.8, many * 0.017);
    for (let i = 0; i < many; i++) {
      const r = 0.006 + 0.007 * f.dice(x0, i, 92), pts = Array.from({ length: n * 3 + 1 }, (_, j) => { const k = Math.floor(j / 3), u = (j % 3) / 3, loose = Math.sin(Math.PI * u), base = knot(k) * (1 - u) + knot(k + 1) * u; if (up) return P(long * j / (n * 3), Math.min(thick, Math.max(0, base + (i / (many - 1) - 0.5) * wide * (0.85 + 0.15 * loose) + loose * (f.dice(i, k, 93) - 0.5) * 0.014)), o + 0.015 + 0.02 * f.dice(i, 94) + loose * 0.006 * f.dice(i, k, 95)); return P(long * j / (n * 3), Math.min(thick, Math.max(0, base + (i / many - 0.5) * 0.07 + loose * ((f.dice(i, k, 93) - 0.5) * thick * 0.9 - (up ? 0 : 0.02)))), o + 0.015 + 0.03 * f.dice(i, 94) + loose * 0.025 * f.dice(i, k, 95)); });
      tube(f, pts, r, shade(s, 0.75 + 0.6 * f.dice(x0, i, 96)), 4);
    }
    for (let k = 0; k <= n; k++) { const a = Math.min(long - 0.02, long * k / n), b = knot(k); f.box(...(up ? [x0 + b - wide / 2 - 0.012, x0 + b + wide / 2 + 0.012, h0 + a, h0 + a + 0.014] : [x0 + a, x0 + a + 0.014, h0 + b - 0.05, h0 + b + 0.05]), o, o + 0.052, STEEL); }
    if (!up) for (let k = 0; k < Math.ceil(long / 2.5); k++) { const a = long * (0.15 + 0.7 * f.dice(x0, k, 97)), l = 0.12 + 0.25 * f.dice(x0, k, 98); tube(f, [P(a, thick * 0.5, o + 0.03), P(a + 0.03, thick * 0.3, o + 0.05), P(a + 0.02, thick * 0.4 - l, o + 0.025)], 0.006, s, 4); }
    if (has(low(e.style), 'coil')) { const c = up ? P(long * 0.5, thick * 0.5, 0) : P(Math.min(0.3, long * 0.2), thick * 0.5, 0); for (let i = 0; i < 5; i++) { const r = 0.13 + 0.05 * f.dice(x0, i, 99); tube(f, arc(c[0] + (f.dice(i, 1) - 0.5) * 0.05, c[1] - 0.06, r, 0, Math.PI * 2, 12, r * 1.05).map(([a, b]) => [a, b, o + 0.03 + i * 0.012]), 0.008, shade(s, 0.8 + i * 0.1), 4); } }
  },
  /** A painting on the wall. style: hearts | landscape with arches | sunflower; `skin` its ground (none under hearts and sunflowers unless given), `ink` its main colour. */
  mural(f, e, o) {
    const st = low(e.style) + low(e.text), { x0, x1, h0, h1 } = e, w = x1 - x0, t = h1 - h0, m = (x0 + x1) / 2, P = (...c) => S('stucco_smooth', ...c), z = o + 0.004, step = f.fine ? 0.005 : 0.02;
    if (has(st, 'heart')) {
      if (e.skin) flat(f, x0, x1, h0, h1, z, skin(e.skin)); if (!f.fine) return;
      const r = Math.min(0.16, t * 0.3, w * 0.3), n = Math.max(1, Math.min(14, Math.round(w * t / (r * r * 9)))), ink = P(...(e.ink || [196, 40, 48]));
      for (let i = 0; i < n; i++) { const k = r * (0.55 + 0.45 * f.dice(x0, i, 101)); f.plate(heart(x0 + r + (w - 2 * r) * (i + 0.2 + 0.6 * f.dice(x0, i, 102)) / n, h0 + r + (t - 2 * r) * f.dice(x0, i, 103), k), z + step, shade(ink, 0.9 + 0.2 * f.dice(i, 104))); }
      return;
    }
    if (has(st, 'flower')) {
      if (e.skin) flat(f, x0, x1, h0, h1, z, skin(e.skin)); if (!f.fine) return;
      const R = Math.min(w, t) / 2, c = (h0 + h1) / 2, gold = P(...(e.ink || [232, 164, 40]));
      for (const [k, n, q] of [[1, 12, 0.85], [0.78, 12, 1.08]]) for (let i = 0; i < n; i++) { const a = Math.PI * 2 * (i + (k < 1 ? 0.5 : 0)) / n, u = [Math.cos(a), Math.sin(a)], p = (l, s_) => [m + u[0] * R * l - u[1] * R * s_, c + u[1] * R * l + u[0] * R * s_]; f.plate([p(0.3 * k, -0.09), p(0.7 * k, -0.13), p(k, 0), p(0.7 * k, 0.13), p(0.3 * k, 0.09)], z + (k < 1 ? 2 : 1) * step, shade(gold, q)); }
      f.plate(arc(m, c, R * 0.34, 0, Math.PI * 1.875, 15), z + 3 * step, P(112, 66, 34)); return;
    }
    // Sky, hills, a row or two of Roman arches, big blocks at the foot.
    const sky = skin(e.skin, 'stucco_smooth', [120, 178, 206]), sand = P(...(e.ink || [206, 158, 98])), hill = (base, amp, p) => Array.from({ length: 13 }, (_, i) => [x1 - w * i / 12, h0 + t * (base + amp * Math.sin(i / 12 * 5 + p + x0))]);
    flat(f, x0, x1, h0, h1, z, sky); f.plate([[x0, h0], [x1, h0], ...hill(0.42, 0.08, 1)], z + step, P(126, 150, 104)); if (!f.fine) { flat(f, x0 + w * 0.1, x1 - w * 0.1, h0 + t * 0.15, h0 + t * 0.62, z + 2 * step, sand); return; }
    f.plate(arc(x1 - w * 0.14, h1 - t * 0.2, Math.min(w, t) * 0.09, 0, Math.PI * 1.875, 15), z + step, P(246, 214, 120));
    const a = x0 + w * 0.06, b = x1 - w * 0.06, n = Math.max(3, Math.round((b - a) / (t * 0.3))), d = (b - a) / n, tiers = t > 1 ? [[0.12, 0.45], [0.45, 0.68]] : [[0.12, 0.62]], holes = tiers.flatMap(([p, q]) => Array.from({ length: n }, (_, i) => opening({ x0: a + i * d + d * 0.16, x1: a + (i + 1) * d - d * 0.16, h0: h0 + t * (p + 0.015), h1: h0 + t * (q - 0.06), head: 'round' }, 8)));
    f.plate([[a, h0 + t * 0.12], [b, h0 + t * 0.12], [b, h0 + t * tiers.at(-1)[1]], [a, h0 + t * tiers.at(-1)[1]]], z + 2 * step, sand, 0, holes);
    for (const [, q] of tiers) flat(f, a, b, h0 + t * (q - 0.025), h0 + t * q, z + 3 * step, shade(sand, 0.78));
    flat(f, x0, x1, h0, h0 + t * 0.14, z + 2.5 * step, shade(sand, 0.55)); const k = Math.max(3, Math.round(w / 0.5)); for (let i = 0; i < k; i++) flat(f, x0 + w * i / k + 0.008, x0 + w * (i + 1) / k - 0.008, h0 + 0.008, h0 + t * 0.14 - 0.008, z + 3.5 * step, shade(sand, 0.85 + 0.25 * f.dice(x0, i, 105)));
  },
  poster(f, e, o) {
    const s = skin(e.skin, 'panel', [226, 222, 212]), { x0, x1, h0, h1 } = e, z = o + Math.max(0.018, Math.min(0.1, e.out || 0.03)), bare = has(low(e.style), 'frameless', 'no frame'), w = bare ? 0 : Math.min(0.035, (x1 - x0) * 0.06), rim = has(low(e.style), 'black') ? BLACK : STEEL;
    if (!f.fine) { flat(f, x0, x1, h0, h1, z, s); return; }
    if (bare) f.box(x0, x1, h0, h1, o, z - 0.005, s, 'f'); else { f.box(x0, x1, h0, h1, o, z, rim, 'f'); frame(f, x0, x1, h0, h1, w, z - 0.012, z, rim); for (const [a, b, c, d] of [[x0, x0 + w, h0, h1], [x1 - w, x1, h0, h1]]) f.box(a, b, c, d, z - 0.012, z, rim, 'lrtbf'); }
    poster(f, x0 + w, x1 - w, h0 + w, h1 - w, z - 0.011, s.t, e.text, 51, e.ink || undefined, low(e.style));
  },
  graffiti(f, e, o, c) {
    const t = e.ink || e.skin?.t || [70, 74, 92], { x0, x1, h0, h1 } = e, w = x1 - x0, h = h1 - h0;
    if (!f.fine) return;
    if (/filled|\btags?\b/.test(low(e.style))) { sprayed(f, e, o + Math.min(0.03, Math.max(0, e.out || 0)), low(e.style), c && shutterAt(c, e)); return; }
    if (!e.text) { graffiti(f, x0 + w * 0.06, x1 - w * 0.06, h0, h1, o + 0.004, t, x0 + h0); return; }
    letters(f, e.text, x0 - h * 0.1, x1 + h * 0.1, h0 - h * 0.15, h1 + h * 0.15, o + 0.006, t, e.font || (f.dice(x0, h0) < 0.6 ? 'script' : 'condensed'), 0, false, null, null, [x0, x1, h0 - h * 0.02, h1 + h * 0.02]);
    strip(f, [[x0, h0 + h * 0.06], [x0 + w * 0.4, h0 + h * 0.1], [x1, h0 + h * 0.02], [x0 + w * 0.75, h0 - h * 0.05]], 0.02, o + 0.004, 0.001, S('plain', ...t));
  },
  cash_machine(f, e, o) {
    const s = skin(e.skin, 'metal_painted', [128, 130, 132]), { x0, x1, h0, h1 } = e, w = x1 - x0, t = h1 - h0, z = o + Math.max(0.04, Math.min(0.15, e.out || 0.05)), X = (k) => x0 + w * k, H = (k) => h0 + t * k, blue = S('panel', ...(e.ink || [30, 92, 160]));
    if (!f.fine) { flat(f, x0, x1, h0, h1, z, s); flat(f, X(0.15), X(0.85), H(0.45), H(0.82), z + 0.01, S('plain', 58, 92, 110)); return; }
    f.box(x0, x1, h0, h1, o, z, s, 'f'); frame(f, x0, x1, h0, h1, w * 0.08, o, z, s, t * 0.05, t * 0.18);   // a case with a sunk middle
    const a = X(0.08), b = X(0.92), lo = H(0.05), hi = H(0.82), k = o + 0.012, desk = lo + (hi - lo) * 0.4;
    flat(f, a, b, desk, hi, k, shade(s, 0.55)); f.quad([a, lo, z - 0.004], [b, lo, z - 0.004], [b, desk, k], [a, desk, k], STEEL, [0, 0.6, 1]); flat(f, X(0.05), X(0.95), H(0.85), H(0.98), z + 0.001, blue);
    if (e.text) letters(f, e.text, X(0.08), X(0.92), H(0.84), H(0.99), z + 0.003, [244, 246, 246], 'sans');
    const sx = X(0.16), sy = X(0.66), s0 = desk + (hi - desk) * 0.22, s1 = hi - (hi - desk) * 0.1; f.box(sx, sy, s0, s1, k, k + 0.012, DARK); flat(f, sx + 0.015, sy - 0.015, s0 + 0.015, s1 - 0.015, k + 0.0135, S('panel', 74, 130, 168)); for (let i = 0; i < 3; i++) flat(f, sx + 0.035, sy - 0.05 - 0.02 * i, s1 - 0.045 - i * 0.03, s1 - 0.036 - i * 0.03, k + 0.0145, WHITE);
    f.box(X(0.72), X(0.87), s1 - 0.06, s1 - 0.02, k, k + 0.02, BLACK); flat(f, X(0.735), X(0.855), s1 - 0.043, s1 - 0.037, k + 0.0215, S('plain', 90, 230, 130)); f.box(X(0.72), X(0.87), s0, s0 + 0.035, k, k + 0.014, BLACK);   // card and receipt
    const at = (u, v) => [X(0.3) + u * w * 0.4, lo + (desk - lo) * (0.35 + 0.5 * v), z - 0.004 + (k - z + 0.004) * (0.35 + 0.5 * v) + 0.004];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const u = i / 4, v = j / 4; f.quad(at(u, v), at(u + 0.2, v), at(u + 0.2, v + 0.2), at(u, v + 0.2), i === 3 ? pick([RED, S('plain', 226, 190, 60), S('plain', 60, 160, 90), WHITE], j / 4) : WHITE, [0, 0.6, 1]); }
    f.box(X(0.16), X(0.84), lo + 0.012, lo + 0.05, z - 0.004, z + 0.004, BLACK);   // where the notes come
  },
  /** Letters standing on the front edge of a canopy, `out` from the wall. */
  canopy_letters(f, e, o) {
    const { x0, x1, h0, h1 } = e, z = o + (e.out ?? 1), t = h1 - h0, ink = e.ink || e.skin?.t || [40, 38, 40], n = Math.max(2, Math.round((x1 - x0) / 0.5)), k = t / Math.max(1, lines(e.text).length) * 0.3, second = e.text2 ? { text: String(e.text2), ink: e.ink2 } : null;
    letters(f, e.text, x0 - 0.02, x1 + 0.02, h0 - k, h1 + k, z, ink, e.font || 'sans', f.fine ? 0.035 : 0, e.lit, ink, second, [x0 - 0.005, x1 + 0.005, h0 - t * 0.02, h1 + t * 0.02]);
    if (!f.fine) return;
    f.box(x0, x1, h0 - 0.015, h0 + 0.005, z - 0.02, z + 0.02, IRON); for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * (i + 0.5) / n; f.box(x - 0.006, x + 0.006, h0 - 0.06, h0, z - 0.01, z + 0.01, IRON); tube(f, [[x, h0, z - 0.012], [x, h0 + t * 0.7, z - 0.006]], 0.005, IRON, 4); }
  },
  /** Fabric on posts, from `from` (0: the wall) to `out`; h0 is the foot of the hanging edge, h1 the ridge. */
  terrace_canopy(f, e) {
    const s = skin(e.skin, 'fabric', [44, 44, 48]), st = low(e.style) + low(e.text2), { x0, x1, h0, h1 } = e, z0 = e.from || 0, z1 = z0 + Math.max(0.6, (e.out ?? 3) - z0), w = x1 - x0, free = z0 > 0.05, lip = h0 + Math.min(0.45, (h1 - h0) * 0.5), steel = S('metal_painted', 58, 60, 64), stripe = has(st, 'striped'), pale = { m: s.m, t: [230, 224, 208] };
    const ridge = free ? z0 + (z1 - z0) * 0.4 : 0.03, inset = free ? Math.min(0.4, w * 0.1) : 0, n = !f.fine ? 1 : stripe ? Math.round(w / 0.22) | 1 : Math.max(2, Math.round(w / 0.85)), top = (u) => x0 + inset + (w - 2 * inset) * u;
    const both = (a, b, c, d, k, hint) => { f.quad(a, b, c, d, k, hint); if (f.fine) f.quad(...[a, b, c, d].map((p) => [p[0], p[1] - 0.008, p[2]]), shade(k, 0.6), hint.map((v) => -v)); };
    for (let i = 0; i < n; i++) {
      const u = i / n, v = (i + 1) / n, a = x0 + w * u, b = x0 + w * v, k = stripe && i % 2 ? pale : s, sag = f.fine ? 0.02 + (z1 - ridge) * 0.012 : 0, mh = (h1 + lip) / 2 - sag, mz = (ridge + z1) / 2, ma = (a + top(u)) / 2, mb = (b + top(v)) / 2;
      both([top(u), h1, ridge], [top(v), h1, ridge], [mb, mh, mz], [ma, mh, mz], k, [0, 1, 0.3]); both([ma, mh, mz], [mb, mh, mz], [b, lip, z1], [a, lip, z1], k, [0, 1, 0.3]);
      if (free) both([top(u), h1, ridge], [top(v), h1, ridge], [b, lip, z0], [a, lip, z0], k, [0, 1, -0.3]);
      f.quad([a, h0, z1 + 0.004], [b, h0, z1 + 0.004], [b, lip, z1 + 0.004], [a, lip, z1 + 0.004], k, [0, 0, 1]);
      if (f.fine && i) f.box(a - 0.003, a + 0.003, h0, lip, z1 + 0.004, z1 + 0.007, shade(k, 0.8), 'tb');
    }
    for (const [x, r, k] of [[x0, x0 + inset, -1], [x1, x1 - inset, 1]]) {
      if (free) both([x, lip, z0], [x, lip, z1], [r, h1, ridge], [r, h1, ridge], s, [k, 1, 0]); else f.tri([x, lip, z0], [x, lip, z1], [x, h1, ridge], s, [k, 0, 0]);
      if (free || has(st, 'sides')) f.quad([x, h0, z0], [x, h0, z1], [x, lip, z1], [x, lip, z0], s, [k, 0, 0]);
      if (has(st, 'glass') && f.fine) { f.clear([x, 0.12, z0 + 0.05], [x, 0.12, z1 - 0.05], [x, lip - 0.04, z1 - 0.05], [x, lip - 0.04, z0 + 0.05]); f.box(x - 0.02, x + 0.02, 0.06, 0.12, z0 + 0.03, z1 - 0.03, steel); }
    }
    const posts = Math.max(1, Math.round(w / 4)), r = 0.045;
    for (const z of free ? [z0 + r, z1 - r] : [z1 - r]) for (let i = 0; i <= posts; i++) { const x = x0 + r + (w - 2 * r) * i / posts; f.box(x - r, x + r, -0.4, lip, z - r, z + r - 0.004, steel, 'tb'); if (f.fine) f.box(x - 0.11, x + 0.11, -0.05, 0.012, z - 0.11, z + 0.11, steel, 'b'); }
    if (!f.fine) return;
    f.box(x0, x1, lip - 0.05, lip - 0.01, z1 - 0.05, z1, steel); if (free) f.box(x0, x1, lip - 0.05, lip - 0.01, z0, z0 + 0.05, steel); else f.box(x0, x1, h1 - 0.04, h1 + 0.05, 0, 0.09, steel);
    if (e.text && stripe) flat(f, x0 + w * 0.08, x1 - w * 0.08, h0 + 0.01, lip - 0.01, z1 + 0.0075, s);   // a plain field for the letters
    if (free) tube(f, [[top(0), h1 + 0.012, ridge], [top(1), h1 + 0.012, ridge]], 0.028, STEEL, 6);
    if (e.text) letters(f, e.text, x0 + w * 0.1, x1 - w * 0.1, h0, lip, z1 + 0.008, e.ink || inkOn(s.t), e.font || 'sans');
  },
  /** A fence `out` in front of the wall. style: pier (one alone) | gate (sheet below, bars above) | railing, with "piers" for brick piers along it. */
  fence(f, e) {
    const st = low(e.style), s = skin(e.skin, 'metal_painted', [72, 76, 80]), brick = skin(e.pier, 'brick_red', [176, 112, 80]), green = S('tile_ceramic', 60, 128, 98), cap = has(st, 'horseshoe') ? 'horseshoe' : has(st, 'pyramid') ? 'pyramid' : has(st, 'raked') ? 'raked' : 'flat', { x0, x1, h0, h1 } = e, o = e.out ?? 2, w = x1 - x0;
    if (/\bpier\b/.test(st)) { pier(f, x0, x1, h0, h1, o, e.skin ? s : brick, cap, green); return; }
    if (has(st, 'gate')) {
      const n = has(st, 'double', 'two') || w > 1.8 ? 2 : 1, d = w / n, T = h1 - h0, sheet = h0 + (e.base ?? T * 0.42), rail = h1 - 0.48;
      for (let i = 0; i < n; i++) {
        const a = x0 + i * d, b = a + d; f.box(a + 0.006, b - 0.006, h0 + 0.03, sheet, o - 0.01, o + 0.01, s); spears(f, a + 0.03, b - 0.03, sheet, h1, o, s);
        if (!f.fine) continue;
        for (const x of [a + 0.006, b - 0.046]) f.box(x, x + 0.04, h0 + 0.03, rail, o - 0.02, o + 0.026, s, 'b'); f.box(a, b, sheet - 0.03, sheet + 0.01, o - 0.02, o + 0.022, s, 'lr');
        const rivet = (x, h) => bevel(f, x - 0.014, x + 0.014, h - 0.014, h + 0.014, o + 0.01, o + 0.022, 0.008, s); for (let x = a + 0.12; x < b - 0.08; x += 0.17) for (const h of [sheet - 0.055, h0 + 0.07]) rivet(x, h); for (let h = h0 + 0.2; h < sheet - 0.1; h += 0.17) for (const x of [a + 0.066, b - 0.066]) rivet(x, h);
        const [p, q] = n > 1 && i === 0 ? [b, a] : [a, b]; strip(f, [[p, sheet + 0.02], [q, rail - 0.02]], 0.055, o + 0.018, 0.012, s);
      }
      if (n > 1) {   // the post in the middle with its flower
        const m = x0 + d; f.box(m - 0.035, m + 0.035, h0 + 0.03, h1 + 0.1, o - 0.03, o + 0.035, s); if (!f.fine) return;
        for (const k of [-1, 1]) { scroll(f, m + k * 0.06, h1 + 0.08, k * 0.13, 0.2, o + 0.01, s, 0.02); scroll(f, m + k * 0.045, h1 + 0.24, k * 0.08, -0.12, o + 0.01, s, 0.016); }
        ball(f, m, h1 + 0.2, o, 0.035, s, 6); f.add(new THREE.CylinderGeometry(0, 0.022, 0.24, 5, 1), m, h1 + 0.36, o, s);
      } else if (f.fine) f.box(x0 + w * 0.3, x0 + w * 0.62, sheet - 0.27, sheet - 0.22, o + 0.01, o + 0.016, DARK);
      return;
    }
    const base = e.base ?? (has(st, 'piers', 'wall') ? 0.9 : 0.12), rubble = skin(e.wall, 'rubble', [206, 194, 172]), piers = has(st, 'piers') ? Math.max(1, Math.round(w / 4)) : 0, P = has(st, 'piers') ? 0.5 : 0;
    const cope = base > 0.5 ? 0.38 : 0, top = h0 + base;
    if (base > 0) f.box(x0, x1, h0 - 0.4, top - cope, o - 0.2, o + 0.2, rubble, cope ? 't' : '');
    if (cope) {   // bricks on edge, sloping to the street
      const b = { ...brick, turn: 1 }, A = [top, o - 0.12], B = [top - 0.3, o + 0.27], C = [top - cope - 0.01, o + 0.25];
      f.quad([x0, ...A], [x1, ...A], [x1, ...B], [x0, ...B], b, [0, 1, 0.8]); f.quad([x0, ...B], [x1, ...B], [x1, ...C], [x0, ...C], shade(b, 0.85), [0, 0, 1]); f.quad([x0, ...C], [x1, ...C], [x1, C[0], o + 0.19], [x0, C[0], o + 0.19], shade(b, 0.6), [0, -1, 0]);
      for (const [x, k] of [[x0, -1], [x1, 1]]) f.quad([x, ...A], [x, ...B], [x, ...C], [x, top - cope, o - 0.12], b, [k, 0, 0]);
    }
    const d = piers ? (w - P) / piers : w;
    for (let i = 0; i <= piers && piers; i++) pier(f, x0 + i * d, x0 + i * d + P, h0, h1 + 0.7, o, brick, cap, green);
    for (let i = 0; i < Math.max(1, piers); i++) spears(f, x0 + i * d + P, x0 + (i + 1) * d, top - (cope ? 0.02 : 0), h1, o, s, !has(st, 'plain'));
  },
  /** Builders' netting: cloth hanging in soft folds, laced along its edges. */
  net(f, e, o, c) {
    const s = skin(e.skin, 'fabric', [78, 168, 152]), { x0, x1, h0, h1 } = e, w = x1 - x0, t = h1 - h0, out = Math.max(0.03, e.out ?? 0.05), z = o + out, st = low(e.style), open = has(st, 'see-through', 'mesh', 'open'), thin = has(st, 'thin', 'veil');
    const round = has(st, 'rounded') || out > 0.2 && c?.balconies?.some((b) => b.shape === 'rounded' && Math.abs(b.x0 - x0) < 0.25 && Math.abs(b.x1 - x1) < 0.25 && b.h > h0 - 1.3 && b.h < h1), r = Math.min(0.4, out * 0.75, w * 0.3);
    // Its foot line on the plan, from left to right: [x, o].
    const path = round ? [[x0, o], ...arc(x0 + r, z - r, r, Math.PI, Math.PI / 2, 4), ...arc(x1 - r, z - r, r, Math.PI / 2, 0, 4), [x1, o]] : [[x0, z], [x1, z]], line = [path[0]];
    for (let i = 1; i < path.length; i++) { const p = path[i - 1], q = path[i], k = f.fine ? Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / (has(st, 'torn') ? Math.max(0.15, w / (thin ? 22 : 40)) : thin || open ? Math.max(0.28, w / 14) : 0.28))) : 1; for (let j = 1; j <= k; j++) line.push(mix(p, q, j / k)); }
    const n = line.length - 1, nh = f.fine ? Math.max(2, Math.round(t / (has(st, 'torn') ? Math.max(0.2, t / (thin ? 22 : 40)) : thin || open ? Math.max(0.6, t / 16) : 0.6))) : 1, a = Math.min(0.045, out * 0.6), side = line.map((p, i) => { const u = line[Math.max(0, i - 1)], v = line[Math.min(n, i + 1)], l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [-(v[1] - u[1]) / l, (v[0] - u[0]) / l]; });
    const at = (i, j) => { const u = j / nh, edge = i === 0 || i === n || !f.fine, d = edge ? 0 : (f.dice(x0, i, 82) - 0.5) * 2 * a * (0.4 + 0.6 * (1 - u)) + (f.dice(i, j, 83) - 0.5) * a * 0.7; return [line[i][0] + side[i][0] * d, h0 + t * u + (j === 0 && !edge ? 0.05 * f.dice(x0, i, 81) : 0), line[i][1] + side[i][1] * d]; };
    const far = line.reduce((l, p, i) => [...l, i ? l[i - 1] + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0], []), weave = thin ? [0.03, 0.17, 0] : [0.016, 0.36, 0];
    /** One cell of see-through net, or the three corners of it that begin at `half`. */
    const sheet = (i, j, k, g, half = -1) => { const C = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], P = half < 0 ? C : [0, 1, 2].map((q) => C[(half + q) % 4]); f.mesh(P.map((q) => at(...q)), P.map(([a, b]) => [far[a], t * b / nh]), k, weave, g); };
    const torn = has(st, 'torn'), soft = (u, v) => { const a = Math.floor(u), b = Math.floor(v), x = u - a, y = v - b, d = (p, q) => f.dice(x0 + h0, p, q + 131), s2 = (k) => k * k * (3 - 2 * k); return (d(a, b) * (1 - s2(x)) + d(a + 1, b) * s2(x)) * (1 - s2(y)) + (d(a, b + 1) * (1 - s2(x)) + d(a + 1, b + 1) * s2(x)) * s2(y); }, gone = (i, j) => torn && (i < 0 || j < 0 || i >= n || j >= nh || soft(i / n * w / 0.6, j / nh * t / 1) * 0.86 + f.dice(x0, i, j + 171) * 0.14 < 0.36 + 0.3 * Math.max(0, 0.25 - j / nh));
    if (thin || torn) {   // threads with next to nothing between them; where it is torn, rags at the edges of the holes
      for (let i = 0; i < n; i++) for (let j = 0; j < nh; j++) {
        if (gone(i, j)) continue; const g = [side[i][0], 0, side[i][1]], C = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], k = shade(s, 0.94 + 0.12 * f.dice(i, 84)), ragged = torn && f.fine && [gone(i, j - 1), gone(i + 1, j), gone(i, j + 1), gone(i - 1, j)].filter(Boolean).length > 1, half = ragged ? Math.floor(f.dice(i, j, 91) * 4) : -1;
        if (!thin) { if (ragged) f.tri(C[half], C[(half + 1) % 4], C[(half + 2) % 4], k, g); else f.quad(...C, k, g); continue; }
        sheet(i, j, k, g, half);
      }
      if (torn && f.fine) for (let q = 0; q < Math.max(2, Math.round(w)); q++) { const x = x0 + w * f.dice(x0, q, 191), h = h0 + t * (0.2 + 0.7 * f.dice(x0, q, 192)), l = 0.2 + 0.5 * f.dice(x0, q, 193); tube(f, [[x, h, z], [x + 0.03, h - l * 0.5, z + 0.03], [x - 0.02, h - l, z + 0.01]], 0.003, s, 3); }   // loose threads
      return;
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < nh; j++) {
      const k = shade(s, 0.94 + 0.12 * f.dice(i, 84)), g = [side[i][0], 0, side[i][1]];
      if (open) sheet(i, j, k, g); else f.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), k, g);
    }
    if (!open && !round) { f.quad([x0, h1, o], [x1, h1, o], [x1, h1, z], [x0, h1, z], s, [0, 1, 0]); for (const [x, k] of [[x0, -1], [x1, 1]]) f.quad([x, h0, o], [x, h0, z], [x, h1, z], [x, h1, o], shade(s, 0.9), [k, 0, 0]); }
    if (f.fine) for (let h = h0 + 1; h < h1 - 0.3; h += 1.1) tube(f, line.map((p, i) => [p[0] + side[i][0] * a * 1.1, h + 0.015 * Math.sin(i * 1.7), p[1] + side[i][1] * a * 1.1]), 0.006, shade(s, 0.6), 3);
  },
  ivy,
  planter(f, e, o) {
    const s = skin(e.skin, 'stucco_rough', [164, 92, 60]), { x0, x1, h0, h1 } = e, w = x1 - x0, t = h1 - h0, d = Math.max(0.14, Math.min(0.7, e.out || 0.3)), p = Math.min(t * 0.5, 0.55), a = o + 0.015, b = a + d;
    if (has(low(e.style), 'hedge')) {   // leaves from end to end, `from` the wall (behind a railing)
      const z = o + (e.from || 0) + d / 2, n = Math.max(2, Math.round(w / 0.2)); f.box(x0 + 0.03, x1 - 0.03, h0, h0 + t * 0.7, z - d * 0.28, z + d * 0.28, S('fabric', 40, 62, 34)); if (!f.fine) return;
      for (let i = 0; i < n; i++) for (const [h, k] of [[0, 1], [0.35, 1], [0.62, 0.7]]) tuft(f, x0 + w * (i + 0.5) / n + k * 0.01 + h * 0.03, h0 + t * h, z, d * 0.45 * k, t * 0.42, o + (e.from || 0) - 0.1, 14, has(low(e.style), 'flower') ? colourOf(low(e.style), 'flower', [200, 40, 60]) : null);
      return;
    }
    f.box(x0, x1, h0, h0 + p, a, b, s, 't');
    if (!f.fine) { f.box(x0 + 0.03, x1 - 0.03, h0 + p, h0 + t * 0.85, a + 0.03, b - 0.02, S('plain', 74, 112, 50)); return; }
    f.quad([x0, h0 + p - 0.03, a], [x1, h0 + p - 0.03, a], [x1, h0 + p - 0.03, b], [x0, h0 + p - 0.03, b], S('plain', 58, 42, 30), [0, 1, 0]); f.box(x0 - 0.012, x1 + 0.012, h0 + p - 0.045, h0 + p, b - 0.018, b + 0.012, shade(s, 1.05)); for (const x of [x0 - 0.012, x1 - 0.018]) f.box(x, x + 0.03, h0 + p - 0.045, h0 + p, a, b - 0.018, shade(s, 1.05));
    if (has(low(e.style), 'palm')) { const n = Math.max(1, Math.round(w / 0.7)); for (let i = 0; i < n; i++) palm(f, x0 + w * (i + 0.5) / n, h0 + p - 0.03, (a + b) / 2, 0.36, Math.max(0.5, t - p), o); return; }
    const st = low(e.style) + low(e.text), n = Math.max(1, Math.round(w / 0.26)), flower = has(st, 'flower', 'geranium') ? colourOf(st, 'flower|geranium', [200, 40, 60]) : null; for (let i = 0; i < n; i++) tuft(f, x0 + w * (i + 0.5) / n, h0 + p - 0.03, (a + b) / 2, Math.min(0.15, d * 0.45), t - p, o, 22, flower);
  },
});
const shutterAt = (c, e) => { const m = (e.x0 + e.x1) / 2, h = (e.h0 + e.h1) / 2; return c.ground.find((g) => ['roller', 'garage'].includes(g.kind) && m > g.x0 && m < g.x1 && h > g.h0 && h < g.h1); };
/** Paint that reaches past the shutter lies on something hung before it. */
const beyond = (g, e) => e.x0 < g.x0 - 0.02 || e.x1 > g.x1 + 0.02 || e.h1 > g.h1 + 0.02;
/** Where paint lies: on the wall, or on the shutter it is sprayed on. */
function painted(c, e, o) {
  const g = shutterAt(c, e);
  return g ? c.outAt((g.x0 + g.x1) / 2, g.h1 - 0.05) - (g.depth ?? 0.2) + 0.055 : o;
}
const ALONE = ['fence', 'terrace_canopy'];   // these stand in the street: their `out` counts from the plane of the wall

const TURNS = ['sign', 'poster', 'plaque', 'house_number', 'graffiti', 'mural', 'alarm', 'vent', 'camera', 'cash_machine'];
/** The front turned about an upright at x, o by `deg`: more than 0, its right goes back from the street (that upright is its left end); less, its left. */
function turned(f, x, o, deg) {
  const g = Object.create(f), a = deg * Math.PI / 180, p = f.world(x, 0, o), C = Math.cos(a), N = Math.sin(a);
  g.left = [p[0], p[2]]; g.X = f.X.map((v, i) => v * C - f.O[i] * N); g.O = f.O.map((v, i) => v * C + f.X[i] * N); return g;
}

const WRITE = (f, q, x0, x1, h0, h1, o) => letters(f, q.text, x0, x1, h0, h1, o, q.t || q.ink || [30, 30, 32], fontOf(q), 0, false, null, null, [x0, x1, h0, h1], true);
WRITE.side = (f, e, x, side, o0, o1, h0, h1) => { const L = lines(e.text), up = has(low(e.style), 'along'), ink = e.ink || inkOn(e.skin?.t || [180, 40, 44]), d = (h1 - h0) / L.length; if (!up) { const t = Math.min(d, (o1 - o0) * 0.9), m = (h0 + h1) / 2 + t * L.length / 2; L.forEach((l, i) => sideText(f, l, x, side, o0, o1, m - (i + 1) * t, m - i * t, ink, fontOf(e))); return; } const w = (o1 - o0) / L.length; L.forEach((l, i) => { const box = [h0, h1, 0, w], q = place(l, fontOf(e), box, box, true); put(f, q.words, q.box, fontOf(e), ink, (u, v) => f.world(x, u, side > 0 ? o0 + (L.length - 1 - i) * w + v : o0 + i * w + (w - v)), f.turn(side, 0, 0)); }); };

/** Where a board with `out` below 0 has its face: that far behind the wall, inside the opening it hangs in but never behind its pane. */
function sunk(f, c, q, wall) {
  if (!f.fine || !(q.out < 0) || q.from !== undefined) return null;
  const m = (q.x0 + q.x1) / 2, h = (q.h0 + q.h1) / 2, g = [...c.ground, ...c.windows].find((g) => m > g.x0 && m < g.x1 && h > g.h0 && h < g.h1);
  return !g ? null : ['porch', 'passage'].includes(g.kind) ? wall + q.out : Math.max(wall + q.out, wall - (g.depth ?? 0.2) + 0.08);
}
/** A sign without a board whose middle lies on another sign's board stands on the face of that board, not behind it. */
function onBoard(c, e, o) {
  if (e.type !== 'sign' || e.board || e.from !== undefined || e.out < 0) return null;
  const m = (e.x0 + e.x1) / 2, h = (e.h0 + e.h1) / 2, out = Math.max(0.015, e.out ?? 0.06);
  const face = Math.max(...[...c.extras.filter((q) => q.type === 'sign' && !q.turn), ...c.ground.map((g) => g.sign)].filter((q) => q?.board && !(q.out < 0) && m > q.x0 && m < q.x1 && h > q.h0 && h < q.h1).map((q) => standing(c, (q.x0 + q.x1) / 2, (q.h0 + q.h1) / 2) + (q.from || 0) + Math.max(0.015, q.out ?? 0.06)));
  return face > o + Math.min(0.03, out) ? { o: face, out: Math.max(0.015, o + out - face) } : null;
}

export function extras(f, c) {
  for (const e of c.extras) {
    if (MORE_EXTRAS[e.type]) { const w = e.wall ?? c.outAt(e.x ?? e.line?.[0][0] ?? (e.x0 + e.x1) / 2, e.h0 ?? e.line?.[0][1] ?? 1); const g = e.type === 'painting' && shutterAt(c, e), on = e.type === 'painting' && !e.cloth && !(e.out > 0.1) && !(g && beyond(g, e)); MORE_EXTRAS[e.type](f, on && g ? { ...e, ribbed: true } : e, e.type === 'bar' || e.type === 'dome' ? 0 : on && f.fine ? painted(c, e, w) : w, c, WRITE); continue; }
    if (!(e.x1 > e.x0 && e.h1 > e.h0)) continue;
    if (e.turn && TURNS.includes(e.type)) {   // on a slanting wall or the cheek of a porch
      if (!f.fine && !['sign', 'poster', 'mural'].includes(e.type)) continue;
      const w = e.x1 - e.x0, x = e.turn > 0 ? e.x0 : e.x1, g = turned(f, x, c.outAt(x, (e.h0 + e.h1) / 2) + (e.from || 0), e.turn), own = Object.create(c); Object.assign(own, { outAt: () => 0, skinAt: () => c.skinAt(x, (e.h0 + e.h1) / 2), trims: [], ground: [] });
      EXTRAS[e.type](g, { ...e, turn: 0, x0: e.turn > 0 ? 0 : -w, x1: e.turn > 0 ? w : 0 }, 0, own); continue;
    }
    const wall = ALONE.includes(e.type) ? 0 : standing(c, (e.x0 + e.x1) / 2, (e.h0 + e.h1) / 2) + (TURNS.includes(e.type) ? e.from || 0 : 0) + (e.type === 'sign' && e.board === null ? Math.min(0, e.out || 0) : 0), o = f.fine && ['graffiti', 'mural'].includes(e.type) ? painted(c, e, wall) : ['cable', 'cables'].includes(e.type) ? Math.max(wall, ...Array.from({ length: 12 }, (_, i) => standing(c, e.x0 + (e.x1 - e.x0) * (i + 0.5) / 12, (e.h0 + e.h1) / 2)).filter((v) => v < wall + 0.12)) : wall;
    const over = onBoard(c, e, o); if (over) { EXTRAS.sign(f, { ...e, out: over.out }, over.o, c); continue; }
    if (f.fine || ['poster', 'cash_machine', 'canopy_letters', 'terrace_canopy', 'fence', 'net', 'planter', 'ivy', 'sign', 'mural'].includes(e.type)) { (EXTRAS[e.type] || EXTRAS.plaque)(f, e, o, c); continue; }
    if (e.type === 'awning' && has(low(e.style), 'half dome', 'half-dome')) domeAwning(f, e, o, skin(e.skin, 'fabric', [150, 44, 42]));
    else if (e.type === 'awning') { const s = skin(e.skin, 'fabric', [150, 44, 42]), lip = e.h0 + (e.h1 - e.h0) * 0.35, z = o + (e.out ?? 1); f.quad([e.x0, e.h1, o], [e.x1, e.h1, o], [e.x1, lip, z], [e.x0, lip, z], s, [0, 1, 0.5]); f.quad([e.x0, e.h0, z], [e.x1, e.h0, z], [e.x1, lip, z], [e.x0, lip, z], s, [0, 0, 1]); }
    else if (e.type === 'flag' && (e.x1 - e.x0) * (e.h1 - e.h0) > 1 && has(low(e.style), 'hung', 'banner')) flat(f, e.x0, e.x1, e.h0, e.h1, o + (e.out || 0.05), skin(e.skin, 'fabric', has(low(e.style) + low(e.text), 'senyera', 'estelada', 'catal') ? [224, 120, 40] : [200, 40, 44]));
    else if (e.type === 'shade') f.box(e.x0, e.x1, e.h0, e.h1, o, o + (e.out || 0.6), skin(e.skin, 'metal_painted', [70, 70, 70]));
  }
}

// ------------------------------------------------ shutters, garages, gates, passages, plain windows
/** How far something is let down, 0 to 1. */
const down = (st) => has(st, 'half open', 'half up', 'half down', 'half drawn') ? 0.5 : has(st, 'nearly closed', 'almost closed') ? 0.86 : has(st, 'open') && !has(st, 'closed') ? 0.15 : 1;
/** A roller curtain in its rails under its box, with whatever is behind when it is up or can be seen through. */
function curtain(f, x0, x1, h0, h1, o, s, st, at, seed = null, room) {
  const box = Math.min(0.28, (h1 - h0) * 0.1), top = h1 - box, foot = h1 - box - (top - h0) * down(st), rail = shade(s, 0.82), sheer = has(st, 'see-through', 'perforated', 'chain', 'grille', 'mesh'), a = x0 + 0.045, b = x1 - 0.045, z = o + 0.045;
  f.box(x0, x1, top, h1, o, o + 0.13, s, 'lrt'); f.box(x0, x1, top + 0.02, top + 0.035, o + 0.13, o + 0.137, rail, 'lr');
  for (const [p, q] of [[x0, a], [b, x1]]) { f.box(p, q, h0, top, o, o + 0.085, rail, 'tb'); }
  if (foot > h0 + 0.02 || sheer) { if (seed !== null) f.glass(a, b, h0, sheer ? top : foot, o + 0.004, 1, seed, room); else flat(f, a, b, h0, sheer ? top : foot, o + 0.004, DARK); }
  if (sheer) {
    const T = top - foot, low_ = Math.min(T - 0.2, number(st, /sheet[^,]*? to (\d+\.?\d*) ?m/) ? number(st, /sheet[^,]*? to (\d+\.?\d*) ?m/) - h0 : has(st, 'half mesh', 'half sheet', 'half chain') ? T * 0.48 : has(st, 'full mesh', 'no sheet') ? 0.08 : has(st, 'chain', 'mesh', 'grille') ? Math.min(0.42, T * 0.2) : 0.2), sole = foot + Math.max(0.08, low_), sheet = { ...s, m: 'shutter_metal' }, W = b - a;
    f.quad([a, foot, z], [b, foot, z], [b, sole, z], [a, sole, z], sheet, [0, 0, 1]);
    if (has(st, 'chain', 'mesh', 'grille')) {   // wire rods hooked into each other: rows of scales
      const H = top - sole, d0 = Math.max(0.13, Math.sqrt(W * H / (f.mid ? 60 : 150))), n = Math.max(2, Math.round(W / d0)), d = W / n, rows = Math.max(1, Math.round(H / (d * 0.62))), p = H / rows, e = 0.0075;
      for (let j = 0; j < rows; j++) for (let i = 0; i < n + (j % 2); i++) {
        const x = a + (i - (j % 2) / 2) * d, y = sole + j * p, L = [[0, 1], [0.2, 0.3], [0.5, 0], [0.8, 0.3], [1, 1]].map(([u, v]) => [x + u * d, y + v * p]), q = z - 0.012 + (j % 2) * 0.006;
        for (let k = 0; k < 4; k++) { if ((L[k][0] + L[k + 1][0]) / 2 < a || (L[k][0] + L[k + 1][0]) / 2 > b) continue; const [u, v] = [L[k], L[k + 1]], l = Math.hypot(v[0] - u[0], v[1] - u[1]), nx = -(v[1] - u[1]) / l * e, nh = (v[0] - u[0]) / l * e; f.quad([u[0] - nx, u[1] - nh, q], [v[0] - nx, v[1] - nh, q], [v[0] + nx, v[1] + nh, q], [u[0] + nx, u[1] + nh, q], s, [0, 0, 1]); }
      }
    } else if (has(st, 'bars', 'rods')) {   // tubes, tied by uprights
      for (let h = sole + 0.03; h < top - 0.02; h += 0.085) f.box(a, b, h, h + 0.045, z - 0.014, z, s, 'lrk');
      const n = Math.max(1, Math.round(W / 0.4)); for (let i = 1; i < n; i++) f.box(a + W * i / n - 0.008, a + W * i / n + 0.008, sole, top, z - 0.004, z + 0.003, shade(s, 0.85), 'tbk');
    } else {   // sheet with a row of slots in every lath
      const head = top - 0.16, rows = Math.max(1, Math.round((head - sole) / 0.1)), p = (head - sole) / rows, n = Math.max(2, Math.round(W / Math.max(0.13, Math.sqrt(W * (head - sole) / (f.mid ? 60 : 190))))), d = W / n;
      f.quad([a, head, z], [b, head, z], [b, top, z], [a, top, z], sheet, [0, 0, 1]);
      for (let j = 0; j < rows; j++) { const h = sole + j * p; f.quad([a, h + p * 0.4, z], [b, h + p * 0.4, z], [b, h + p, z], [a, h + p, z], s, [0, 0, 1]); f.quad([a, h + p * 0.4, z], [b, h + p * 0.4, z], [b, h + p * 0.4, z - 0.014], [a, h + p * 0.4, z - 0.014], shade(s, 0.6), [0, -1, 0]); for (let i = 0; i <= n; i++) { const x = a + (i + (j % 2) / 2) * d, e = d * 0.13; if (x - e < b) f.quad([Math.max(a, x - e), h, z], [Math.min(b, x + e), h, z], [Math.min(b, x + e), h + p * 0.4, z], [Math.max(a, x - e), h + p * 0.4, z], s, [0, 0, 1]); } }
    }
  } else {
    const c = { ...s, m: has(st, 'panel') ? s.m : 'shutter_metal' }; f.quad([a, foot, z], [b, foot, z], [b, top, z], [a, top, z], c, [0, 0, 1]);
    if (f.dice(at, 41) < 0.35 && has(st, 'graffiti') === false && b - a > 1.4) f.box((a + b) / 2 - 0.012, (a + b) / 2 + 0.012, foot, foot + 0.02, z, z + 0.03, rail);
  }
  f.box(a, b, foot, foot + 0.075, o + 0.02, z + 0.022, rail, 'lr'); f.box(a, b, foot - 0.012, foot, o + 0.025, z + 0.012, RUBBER, 'lrt');
  const m = (a + b) / 2; f.box(m - 0.05, m + 0.05, foot + 0.012, foot + 0.066, z + 0.022, z + 0.034, STEEL); disc(f, m, foot + 0.04, 0.013, z + 0.036, 0, DARK, 6);
  if (b - a > 1.2) for (const x of [a + 0.22, b - 0.32]) f.box(x, x + 0.1, foot + 0.02, foot + 0.05, z + 0.022, z + 0.05, rail);
}
// A hand-painted alphabet: strokes of points in a square, `|` between strokes.
const HAND = Object.fromEntries(Object.entries({
  A: '0,0 .45,1 .55,1 1,0|.18,.36 .84,.36', B: '.05,0 .05,1 .7,.95 .8,.75 .6,.54 .1,.52 .8,.46 .95,.22 .75,.02 .05,0', C: '.95,.85 .6,1 .2,.85 .02,.5 .2,.12 .6,0 .97,.16', D: '.05,0 .05,1 .6,.93 .95,.5 .6,.06 .05,0', E: '.9,1 .1,.97 .08,.03 .95,0|.1,.52 .75,.52', F: '.95,1 .08,.96 .08,0|.1,.52 .75,.54',
  G: '.92,.86 .55,1 .15,.82 .02,.45 .25,.05 .7,0 .95,.2 .95,.46 .6,.46', H: '.05,1 .08,0|.92,1 .95,0|.08,.5 .92,.52', I: '.5,1 .5,0', J: '.85,1 .85,.25 .55,0 .1,.12', K: '.08,1 .08,0|.95,1 .12,.45 .95,0', L: '.1,1 .08,.03 .95,0', M: '0,0 .12,1 .5,.3 .88,1 1,0', N: '.05,0 .08,1 .9,0 .95,1', O: '.5,1 .1,.8 .03,.4 .3,.02 .72,.03 .97,.4 .88,.82 .5,1', P: '.08,0 .08,1 .7,.97 .95,.74 .7,.48 .1,.46',
  Q: '.5,1 .1,.8 .03,.4 .3,.02 .72,.03 .97,.4 .88,.82 .5,1|.6,.3 1,-.05', R: '.08,0 .08,1 .7,.97 .92,.74 .65,.5 .1,.48|.45,.48 .97,0', S: '.92,.86 .55,1 .12,.86 .12,.62 .5,.5 .9,.36 .88,.1 .45,0 .04,.14', T: '0,.97 1,1|.5,.98 .48,0', U: '.05,1 .06,.3 .3,.02 .7,.02 .94,.3 .95,1', V: '0,1 .48,0 1,1', W: '0,1 .24,0 .5,.7 .76,0 1,1', X: '.02,1 .98,0|.96,1 .03,0', Y: '.02,1 .5,.5 .98,1|.5,.5 .45,0', Z: '.05,.97 .95,1 .05,.02 .98,0',
  0: '.5,1 .08,.75 .08,.25 .5,0 .92,.25 .92,.75 .5,1', 1: '.2,.75 .55,1 .55,0', 2: '.05,.78 .4,1 .85,.85 .8,.55 .05,.02 .95,0', 3: '.08,.92 .55,1 .88,.78 .45,.54 .92,.28 .5,0 .05,.1', 4: '.7,0 .7,1 .03,.32 .97,.32', 5: '.9,1 .2,.98 .12,.56 .6,.6 .93,.32 .55,0 .06,.08', 6: '.85,.95 .3,.75 .06,.32 .4,0 .88,.2 .7,.5 .12,.4', 7: '.04,.97 .96,1 .35,0', 8: '.5,.52 .12,.76 .5,1 .88,.76 .5,.52 .06,.24 .5,0 .94,.24 .5,.52', 9: '.88,.6 .4,.5 .12,.75 .5,1 .88,.8 .8,.3 .4,0', '!': '.5,1 .5,.3|.5,.06 .5,0', '?': '.1,.8 .5,1 .9,.76 .5,.45 .5,.28|.5,.06 .5,0', '-': '.1,.5 .9,.5', '&': '.95,0 .2,.75 .45,1 .7,.78 .08,.25 .4,0 .95,.45',
}).map(([k, v]) => [k, v.split('|').map((l) => l.split(' ').map((p) => p.split(',').map(Number)))]));
const SIGNS = ['.95,.9 .3,1 .05,.6 .2,.1 .8,0|.3,.5 .9,.6', '.1,0 .05,.9 .6,1 .9,.7 .3,.45 .95,0', '.05,1 .1,.2 .5,0 .9,.25 .95,1|.5,.9 .5,.4', '.9,1 .1,.9 .75,.55 .1,.4 .2,.02 .95,.1', '.5,1 .05,.5 .5,0 .95,.5 .5,1|.5,.6 .55,.4', '.05,.05 .15,1 .55,.35 .9,1 .95,0', '.05,.95 .95,.9 .45,.5 .9,0|.1,.45 .1,0'].map((v) => v.split('|').map((l) => l.split(' ').map((p) => p.split(',').map(Number))));
/** Strokes bent round their points, as a hand draws them. */
const bend = (l) => (l.length < 3 ? l : l.flatMap((p, i) => (i && i < l.length - 1 ? [mix(p, l[i - 1], 0.22), mix(mix(l[i - 1], l[i + 1], 0.5), p, 0.72), mix(p, l[i + 1], 0.22)] : [p])));
/** A flat stroke `w` wide with round joints. */
function stroke(f, pts, w, o, s, joints = 6) {
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[i + 1]; if (joints) { const a = arc(p[0], p[1], w / 2, 0, Math.PI * 2 * (joints - 1) / joints, joints - 1); for (let k = 1; k + 1 < joints; k++) f.tri([...a[0], o], [...a[k], o], [...a[k + 1], o], s, [0, 0, 1]); }
    if (!q) continue; const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, x = -(q[1] - p[1]) / l * w / 2, h = (q[0] - p[0]) / l * w / 2; f.quad([p[0] + x, p[1] + h, o], [q[0] + x, q[1] + h, o], [q[0] - x, q[1] - h, o], [p[0] - x, p[1] - h, o], s, [0, 0, 1]);
  }
}
/** Painted by hand, flat: "filled" fat letters with an outline, or a thin "tag"; without words, signs like letters. On a shutter (`ribbed`) its laths show in the paint. */
function sprayed(f, e, o, st, ribbed) {
  const { x0, x1, h0, h1 } = e, m = ribbed ? 'shutter_metal' : 'plain', ink = S(m, ...(e.ink || e.skin?.t || [40, 40, 46])), fat = has(st, 'filled'), W = x1 - x0, H = h1 - h0, said = String(e.text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(), L = said ? lines(said) : [null], tall = H / L.length;
  L.forEach((word, row) => {
    const n = word ? word.length : Math.max(2, Math.min(9, Math.round(W / (tall * (fat ? 0.7 : 0.55))))), b = h1 - (row + 1) * tall, narrow = (k) => (word && /[I1!]/.test(word[k]) ? 0.5 : 1), sum = Array.from({ length: n }, (_, k) => narrow(k)).reduce((a, c) => a + c, 0), step = W / sum, w = fat ? Math.min(tall * 0.2, step * 0.3) : Math.max(0.012, Math.min(0.035, tall * 0.07)), rim = fat ? Math.max(0.018, Math.min(0.05, w * 0.3)) : 0, pad = w / 2 + rim;
    let x = x0;
    for (let i = 0; i < n; i++) {
      const own = step * narrow(i), d = (k) => f.dice(x0 + row, i, k + 111), over = fat ? (word ? 0.1 : 0.2) : 0.02, a = Math.max(x0, x - own * over) + pad, c = Math.min(x1, x + own * (1 + over)) - pad, lo = b + pad + tall * 0.08 * d(1), hi = b + tall - pad - tall * 0.12 * d(2), lean = fat ? (d(3) - 0.5) * 0.12 : 0.12 + 0.1 * d(3); x += own;
      if (c - a < 0.01 || hi - lo < 0.01) continue;
      const shape_ = word ? HAND[word[i]] || [] : SIGNS[(Math.floor(f.dice(x0, row, 109) * 7) + i * 3) % 7], at = ([u, v]) => { const y = lo + (hi - lo) * Math.min(1, Math.max(0, v + (d(4) - 0.5) * 0.1 * u)); return [Math.min(c, Math.max(a, a + (c - a) * (u * (1 - Math.abs(lean)) + (lean > 0 ? lean * v : -lean * (1 - v))))), y]; }, z = o + (i % 2) * 0.004;
      for (const l of shape_) { const line = bend(l).map(at); if (fat) stroke(f, line, w + 2 * rim, z, ink, 8); else stroke(f, line, w * (0.8 + 0.4 * d(5)), o + 0.001, ink, 5); }
      if (!fat) continue;
      const fill = S(m, ...((i % 2 && e.fill2) || e.fill || mix(ink.t, [236, 236, 230], 0.6))); for (const l of shape_) stroke(f, bend(l).map(at), w, z + 0.002, fill, 8);
      if (e.fill2 && shape_[0]) { const p = bend(shape_[0]).map(at), k = Math.floor(p.length * 0.3); stroke(f, p.slice(k, k + 3).map(([u, v]) => [u - w * 0.18, v + w * 0.14]), w * 0.18, z + 0.003, S(m, ...mix(fill.t, [250, 250, 246], 0.6)), 5); }   // a gleam
    }
  });
  if (!fat && has(st, 'underlined')) stroke(f, bend([[x0, h0 + H * 0.03], [x0 + W * 0.6, h0 + H * 0.08], [x1, h0 + H * 0.02], [x0 + W * 0.7, h0 + 0.01]]), 0.018, o + 0.001, ink, 0);
}
/** Sprayed names: loose strokes of paint. */
function graffiti(f, x0, x1, h0, h1, o, t, seed) {
  const s = S('plain', ...t), n = Math.max(3, Math.round((x1 - x0) / 0.28)), d = (x1 - x0) / n, H = h1 - h0;
  for (let i = 0; i < n; i++) {
    const r = (k) => f.dice(seed, i, k), pts = [];
    for (let j = 0; j <= 18; j++) { const a = j / 18; pts.push([x0 + d * (i + 0.5 + Math.sin(a * 7 + r(1) * 6) * 0.42 + a * 0.3 - 0.15), h0 + H * (0.5 + 0.42 * Math.sin(a * (4 + r(2) * 4) + r(3) * 6))]); }
    strip(f, pts, 0.03, o + 0.001, 0.001, s);
  }
  strip(f, [[x0 - 0.1, h0 + H * 0.1], [(x0 + x1) / 2, h0 + H * 0.2], [x1 + 0.15, h0 + H * 0.05]], 0.028, o + 0.001, 0.001, s);
}
function roller(f, c, g, D) {
  const all = low(g.style), st = all.replace(/sheet[^,]*? to \d+\.?\d* ?m/, ''), s = skin(g.skin, 'shutter_metal', [150, 150, 148]), T = g.h1 - g.h0, seed = seedOf(f, g), room = [g.x0 - 0.6, g.x1 + 0.6, 0, Math.max(2.9, g.h1)], arched = springOf(g) < g.h1 - 0.02;
  let top = arched ? Math.max(springOf(g), g.h0 + T * 0.6) : g.h1, h = number(st, /shutter[^,]* to (\d+\.?\d*) ?m/); if (h && h < g.h1 - 0.1) top = Math.max(g.h0 + 1, h);
  const beam = /(\d+\.?\d*) to (\d+\.?\d*) ?m/.exec(st);
  if (top < g.h1) {   // glass over it, on a beam
    const b0 = beam && +beam[2] < g.h1 ? +beam[2] : top + 0.07, m = { m: 'metal_painted', t: colourOf(st, 'cross beam|beam|frame', s.t) };
    f.box(g.x0, g.x1, top, b0, D, D + 0.14, m, 'lr'); f.glass(g.x0, g.x1, b0, g.h1, D + 0.02, 1, seed, room); around(f, { ...g, h0: b0 }, -0.05, 0, D + 0.07, 0.07, m);
  }
  const n = g.leaves > 1 ? g.leaves : 1, d = (g.x1 - g.x0) / n;
  for (let i = 0; i < n; i++) curtain(f, g.x0 + i * d, g.x0 + (i + 1) * d, g.h0, top, D, s, all, g.x0 + i, seed, room);
  if (has(st, 'graffiti')) graffiti(f, g.x0 + d * 0.15, g.x0 + d * 0.8, g.h0 + T * 0.32, g.h0 + T * 0.6, D + 0.046, colourOf(st, 'graffiti', bright(s.t) > 130 ? [52, 60, 84] : [176, 200, 208]), g.x0);
  return D + 0.13;
}
/** White plate, blue disc in a red ring with a red stroke across; `words` below it. */
function noParking(f, x0, x1, h0, h1, o, words) {
  const m = (x0 + x1) / 2, w = x1 - x0, t = h1 - h0, r = Math.min(w * 0.4, t * (words ? 0.32 : 0.42)), c = words ? h1 - r - t * 0.07 : (h0 + h1) / 2, z = o + 0.017, d = r * 0.8, q = r * 0.09;
  f.box(x0, x1, h0, h1, o, z, WHITE); disc(f, m, c, r, z + 0.002, 0, RED, 18); disc(f, m, c, d, z + 0.003, 0, S('panel', 40, 72, 150), 18);
  f.plate([[m - d * 0.74 - q, c + d * 0.74 - q], [m + d * 0.74 - q, c - d * 0.74 - q], [m + d * 0.74 + q, c - d * 0.74 + q], [m - d * 0.74 + q, c + d * 0.74 + q]], z + 0.004, RED);
  if (words) write(f, words, x0 + w * 0.05, x1 - w * 0.05, h0 + t * 0.02, c - r, z + 0.003, [30, 30, 32], 'sans');
}
function garage(f, c, g, D) {
  const st = low(g.style), s = skin(g.skin, has(st, 'wood', 'plank') ? 'wood_painted' : 'metal_painted', [142, 136, 124]), o = D + 0.002, w = 0.06, x0 = g.x0 + w, x1 = g.x1 - w, top = g.h1 - w, T = top - g.h0;
  around(f, g, -w, 0, o + 0.07, 0.07, shade(s, 0.85));
  if (has(st, 'plank', 'swing', 'two leaves', 'double')) {
    const m = (x0 + x1) / 2; for (const [a, b, i] of [[x0, m - 0.004, 0], [m + 0.004, x1, 1]]) plankLeaf(f, a, b, g.h0, top, o, s, i);
    pull(f, m + 0.09, g.h0 + 0.95, g.h0 + 1.2, o + 0.045, IRON, 0.01); f.box(m - 0.03, m + 0.03, g.h0, top, o + 0.04, o + 0.055, s, 'tb');
  } else {
    const up = has(st, 'up-and-over', 'up and over', 'tilt'), n = up ? 1 : Math.max(3, Math.round(T / 0.52)), d = T / n, face = o + 0.045;
    flat(f, x0, x1, g.h0, top, o + 0.02, shade(s, 0.4));
    for (let i = 0; i < n; i++) {
      const a = g.h0 + i * d + 0.004, b = g.h0 + (i + 1) * d - 0.004; f.box(x0, x1, a, b, o + 0.02, face, s, 'lr');
      if (up) { const k = Math.round((x1 - x0) / 0.18); for (let j = 1; j < k; j++) f.box(x0 + (x1 - x0) * j / k - 0.014, x0 + (x1 - x0) * j / k + 0.014, a + 0.08, b - 0.08, face, face + 0.014, s); }
      else if (has(st, 'ribbed', 'modern')) for (const h of [0.33, 0.66]) f.box(x0, x1, a + d * h - 0.008, a + d * h + 0.008, face, face + 0.006, s, 'lr');
      else { const k = Math.max(2, Math.round((x1 - x0) / 0.62)), e = (x1 - x0) / k; for (let j = 0; j < k; j++) { const p = x0 + j * e; if (i === n - 2 && has(st, 'window', 'glass')) { frame(f, p + 0.06, p + e - 0.06, a + 0.08, b - 0.08, 0.025, face, face + 0.012, s); f.glass(p + 0.08, p + e - 0.08, a + 0.1, b - 0.1, face + 0.003, 0, 3); } else { bevel(f, p + 0.06, p + e - 0.06, a + 0.07, b - 0.07, face, face + 0.012, 0.012, s); bevel(f, p + 0.1, p + e - 0.1, a + 0.11, b - 0.11, face + 0.0125, face + 0.004, 0.014, shade(s, 0.97)); } } }
    }
    f.box(x0, x1, g.h0 - 0.005, g.h0 + 0.03, o, face + 0.006, RUBBER, 'lr'); pull(f, (x0 + x1) / 2, g.h0 + 0.62, g.h0 + 0.8, face, STEEL, 0.009);
  }
  if (has(st, 'wicket', 'small door')) { const x = x0 + (x1 - x0) * 0.62; frame(f, x, x + 0.85, g.h0 + 0.12, g.h0 + 2.05, 0.03, o + 0.045, o + 0.066, shade(s, 0.9)); lever(f, x + 0.76, g.h0 + 1.02, o + 0.06, -1); }
  if (has(st, 'gual', 'no parking', 'sign')) { const m = (x0 + x1) / 2; noParking(f, m - 0.16, m + 0.16, g.h0 + 1.45, g.h0 + 1.87, o + 0.045, has(st, 'gual') ? 'GUAL' : null); }
}
function gate(f, c, g, D) {
  const st = low(g.style), s = skin(g.skin, 'metal_painted', [44, 46, 48]), o = D + 0.03, wide = g.x1 - g.x0, T = g.h1 - g.h0, wall = shade(c.skinAt((g.x0 + g.x1) / 2, g.h1 + 0.05), 0.9);
  if (has(st, 'folding', 'scissor')) {   // a lazy-tongs grille before a closed shop
    const n = Math.max(4, Math.round(wide / 0.13)), d = wide / n, k = Math.max(2, Math.round(T / 0.62)), t = (T - 0.1) / k, band = t * 0.62, q = band / 2;
    f.glass(g.x0, g.x1, g.h0, g.h1, D + 0.004, 1, seedOf(f, g), [g.x0 - 0.6, g.x1 + 0.6, 0, Math.max(2.9, g.h1)]);
    for (let i = 0; i <= n; i++) { const x = Math.min(g.x1 - 0.016, g.x0 + i * d + (i ? -0.007 : 0.002)), mid = i === n >> 1 ? 0.016 : 0; f.box(x - mid, x + 0.014 + mid, g.h0 + 0.03, g.h1 - 0.03, o, o + 0.02 + mid, s, 'tb'); }
    for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) for (const v of [0, 1]) {   // the tongs come in belts of two crossings, bars alone between them
      const x = g.x0 + i * d, h = g.h0 + 0.05 + j * t + (t - band) / 2 + v * q; for (const [p, r_] of [[0, q], [q, 0]]) f.quad([x, h + p - 0.011, o + 0.024], [x + d, h + r_ - 0.011, o + 0.024], [x + d, h + r_ + 0.011, o + 0.024], [x, h + p + 0.011, o + 0.024], s, [0, 0, 1]);
    }
    for (const [x, u] of [[g.x0, 1], [g.x1, -1]]) f.quad([x, g.h1 - 0.24, o + 0.03], [x, g.h1 - 0.2, o + 0.03], [x + u * 0.18, g.h1 - 0.04, o + 0.03], [x + u * 0.14, g.h1 - 0.04, o + 0.03], s, [0, 0, 1]);
    f.box(g.x0, g.x1, g.h0, g.h0 + 0.03, o - 0.01, o + 0.04, STEEL, 'lr'); f.box(g.x0, g.x1, g.h1 - 0.05, g.h1, o - 0.02, o + 0.05, shade(s, 0.8), 'lr'); return;
  }
  tunnel(f, g, D, D - 3, wall, S('granite', 130, 124, 116), 3, shade(DARK, 0.8));
  const free = has(st, 'low') || (T > 3.4 && !has(st, 'full')), spring = Math.min(springOf(g), g.h1), n = g.leaves || (wide > 1.4 ? 2 : 1), lw = wide / n, sheet = has(st, 'sheet', 'plate', 'solid') ? T * 0.36 : 0.18, dense = Math.max(3, Math.round(lw / 0.115));
  for (let i = 0; i < n; i++) {
    const a = g.x0 + i * lw + 0.008, b = a + lw - 0.016, rail = free ? Math.min(spring, g.h0 + 2.3) : spring - 0.3;
    for (const x of [a, b - 0.04]) f.box(x, x + 0.04, g.h0 + 0.03, rail + 0.04, o - 0.02, o + 0.02, s, 'b');
    f.box(a + 0.04, b - 0.04, g.h0 + 0.03, g.h0 + sheet, o - 0.004, o + 0.004, s, 'lr');
    for (const h of [g.h0 + 0.03, g.h0 + sheet, rail]) f.box(a + 0.04, b - 0.04, h, h + 0.04, o - 0.016, o + 0.016, s, 'lr');
    for (let j = 1; j < dense; j++) {
      const x = a + (b - a) * j / dense, tip = free ? rail + 0.24 : Math.min(rail + 0.2, headAt(g, x) - 0.05), r = 0.009;
      f.box(x - r, x + r, g.h0 + sheet, tip, o - r, o + r, s, 'tb');
      f.add(new THREE.CylinderGeometry(0, 0.024, 0.11, 4, 1).scale(1, 1, 0.6), x, tip + 0.05, o, s);
      if (j % 2 && !has(st, 'plain')) strip(f, arc(x, rail - 0.12, 0.038, 0, Math.PI * 2, 8), 0.012, o + 0.004, 0.008, s);
    }
    if (!has(st, 'plain')) f.box(a + 0.04, b - 0.04, rail - 0.2, rail - 0.18, o - 0.012, o + 0.012, s, 'lr');
  }
  const x = n > 1 ? g.x0 + lw : g.x1 - 0.12; f.box(x - 0.07, x + 0.05, g.h0 + 0.98, g.h0 + 1.16, o - 0.02, o + 0.032, s); lever(f, x + 0.02, g.h0 + 1.06, o + 0.032, -1);
}
function passage(f, c, g, D) {
  const st = low(g.style), wall = skin(g.skin, 'stucco_old', c.skinAt((g.x0 + g.x1) / 2, g.h1 + 0.05).t), spring = springOf(g);
  tunnel(f, g, D, D - 4, wall, S('granite', 136, 130, 122), 4, shade(wall, 0.09));
  if (!has(st, 'plain')) { const m = (g.x0 + g.x1) / 2, h = Math.min(spring, g.h1) - 0.3; f.box(m - 0.55, m + 0.55, g.h0, g.h0 + 2.2, D - 3.98, D - 3.95, S('wood_old', 44, 30, 22)); if (has(st, 'lamp', 'lit')) { tube(f, [[m, g.h1 - 0.02, D - 1.2], [m, h, D - 1.2]], 0.008, IRON, 5); ball(f, m, h - 0.08, D - 1.2, 0.09, S('plain', 255, 236, 190), 8); } }
}
function plain(f, c, g, D) {
  const st = low(g.style), s = skin(g.skin, 'metal_painted', [60, 58, 56]), o = D + 0.002, w = 0.05, n = has(st, 'strip', 'square panes') ? Math.max(2, Math.round((g.x1 - g.x0) / Math.max(0.45, g.h1 - g.h0))) : g.leaves || Math.max(1, Math.round((g.x1 - g.x0) / 0.9)), d = (g.x1 - g.x0) / n;
  if (has(st, 'louvre', 'vent')) { flat(f, g.x0, g.x1, g.h0, g.h1, o, shade(s, 0.35)); for (let h = g.h0 + 0.03; h < g.h1 - 0.02; h += 0.07) f.quad([g.x0, h, o + 0.045], [g.x1, h, o + 0.045], [g.x1, h + 0.06, o + 0.008], [g.x0, h + 0.06, o + 0.008], s, [0, 0.6, 1]); around(f, g, -w, 0, o + 0.055, 0.055, s); return; }
  if (has(st, 'panel over', 'metal panel', 'blind panel', 'boarded')) { f.box(g.x0, g.x1, g.h0, g.h1, o - 0.02, o + 0.02, s, 'lrtb'); for (let i = 1; i < n; i++) f.box(g.x0 + i * d - 0.004, g.x0 + i * d + 0.004, g.h0, g.h1, o + 0.02, o + 0.024, shade(s, 0.7), 'tb'); return; }
  const seed = f.dice(g.x0, 11) * 40, room = [g.x0 - 0.9, g.x1 + 0.9, 0, Math.max(2.8, g.h1 + 0.2)], frost = has(st, 'frosted', 'opal') ? { m: 'panel', t: colourOf(st, 'frosted|glass', [186, 198, 196]) } : null;
  around(f, g, -w, 0, o + 0.055, 0.055, s); f.box(g.x0, g.x1, g.h0, g.h0 + w, o, o + 0.055, lying(s), 'lrb');
  for (let i = 1; i < n; i++) f.box(g.x0 + i * d - w / 2, g.x0 + i * d + w / 2, g.h0 + w, g.h1, o, o + 0.055, s, 'tb');
  if (frost) flat(f, g.x0, g.x1, g.h0, g.h1, o + 0.02, frost); else for (let i = 0; i < n; i++) f.glass(g.x0 + i * d, g.x0 + (i + 1) * d, g.h0, g.h1, o + 0.02, g.inside && g.inside !== 'dark' ? 1 : 0, g.inside && g.inside !== 'dark' ? seedOf(f, g) : seed, room);
  if (has(st, 'grille', 'bars', 'iron')) { const z = Math.min(-0.02, D + 0.12); ironwork(f, g.x0, g.x1, g.h0 + 0.02, g.h1 - 0.02, z, IRON, has(st, 'scroll', 'ornate', 'forged')); }
  if (g.h0 > 0.4 && !c.ground.some((k) => k !== g && k.x0 < g.x1 - 0.05 && k.x1 > g.x0 + 0.05 && k.h1 > g.h0 - 0.12 && k.h0 < g.h0 - 0.1)) f.box(g.x0 - 0.05, g.x1 + 0.05, g.h0 - 0.06, g.h0, 0, 0.06, c.skinAt((g.x0 + g.x1) / 2, g.h0 - 0.1));
}

const KINDS = { door, shop, roller, garage, gate, passage, window: plain, glazing: (f, c, g, D) => glazing(f, c, g, D, 1, seedOf(f, g)) };
/** How far the wall stands out at a spot, flat mouldings included. */
const standing = (c, x, h) => c.outAt(x, h) + Math.max(0, ...c.trims.filter((t) => ['panel', 'slab_edge', 'parapet'].includes(t.type) && t.style !== 'sunk' && x > t.x0 && x < t.x1 && h > t.h0 && h < t.h1).map((t) => t.out || 0));

/** The same front and section, with o counted from the face of the wall at an opening. */
function faced(f, c, face) {
  if (!face) return [f, c];
  const g = Object.create(f), d = Object.create(c);
  g.left = [f.left[0] + f.O[0] * face, f.left[1] + f.O[1] * face]; d.outAt = (x, h) => c.outAt(x, h) - face;
  return [g, d];
}

export function ground(front, section) {
  for (const g of section.ground) {
    if (!(g.x1 - g.x0 > 0.05 && g.h1 - g.h0 > 0.05)) continue;
    if (g.gap) continue;
    if (g.porch) porch(front, section, g);
    const [f, c] = faced(front, section, section.outAt((g.x0 + g.x1) / 2, g.h1 - 0.05)), D = -(g.depth ?? 0.2), q = g.sign, glassy = g.kind === 'shop' || g.kind === 'glazing' || g.kind === 'window' || (g.kind === 'door' && has(low(g.style), 'glass'));
    if (!f.fine && g.kind === 'porch') { if (q) sign(f, q, 0, standing(c, (q.x0 + q.x1) / 2, (q.h0 + q.h1) / 2) + 0.03); continue; }
    if (!f.fine) {
      const s = skin(g.skin, 'metal_painted', [60, 56, 52]), seen = g.kind === 'shop' && ROOMS[roomOf(g.inside)], t = seen ? S('plain', ...mix(seen.back, [30, 30, 30], 0.45)) : g.kind === 'passage' || g.kind === 'gate' ? S('plain', 28, 26, 25) : glassy ? S('plain', ...(g.inside && g.inside !== 'dark' ? [96, 84, 66] : [40, 44, 48])) : s;
      f.plate(shape(g, 6), 0, t);   // in the plane of the wall, for seen from afar the openings have no cheeks
      if (glassy) { if (springOf(g) >= g.h1) flat(f, g.x0, g.x1, g.h1 - 0.12, g.h1, 0.02, s); flat(f, g.x0, g.x1, g.h0, g.h0 + 0.15, 0.02, s); }
      if (q) sign(f, q, 0, standing(c, (q.x0 + q.x1) / 2, (q.h0 + q.h1) / 2) + 0.03);
      continue;
    }
    const built = g.kind === 'porch' ? 0 : (KINDS[g.kind] || door)(f, c, g, D) ?? D + 0.05;
    lining(f, c, g, D); surround(f, c, g);
    if (!q) continue;
    const m = (q.x0 + q.x1) / 2, h = (q.h0 + q.h1) / 2, within = m > g.x0 && m < g.x1 && h > g.h0 && h < g.h1, wall = standing(c, m, h), over = q.h0 < g.h1 && q.h1 > g.h0 && q.x0 < g.x1 && q.x1 > g.x0;
    const deep = q.board ? sunk(f, c, q, wall) : null; if (deep !== null) { sign(f, { ...q, out: 0.015 }, Math.min(D, deep - 0.02), deep - 0.015, null); continue; }
    sign(f, q, over ? D : wall - 0.01, q.board ? wall : within ? built + 0.001 : wall + Math.min(0, q.out || 0), within ? g.skin?.t : c.skinAt(m, h).t);
  }
}
