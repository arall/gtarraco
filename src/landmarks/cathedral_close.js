import { SKIN, arc, centre, circle, polygon, rect } from './cathedral_kit.js';

/**
 * The houses of the chapter round the cloister: the palace in Carrer de Sant Pau's lower end, the long range on Pla de Palau, the one on Carrer de Sant Pau
 * and the old walls down to Plaça de Sant Joan. Read off panoramas laid square on every wall (local/landmarks/cathedral/elev.py): places and heights within 0.1 to 0.2 m.
 * Guessed: all sides that look into the courts, and the roofs behind the eaves (aerial survey, about 1 m).
 */
const { pink, pinkLow, old, grey, wall, jamb, carved, coping, leaf, iron, dark, pane, tile, terrace, flat, creamSmooth } = SKIN;
const LOW = -1.5, flush = (l) => l.map((p) => [p[0], p[1]]);
const cheeks = (f, line, deep, s, x, h) => line.forEach((p, i) => { const q = line[(i + 1) % line.length]; f.quad([...p, 0], [...q, 0], [...q, -deep], [...p, -deep], s, [x - (p[0] + q[0]) / 2, h - (p[1] + q[1]) / 2, 0]); });

/** Two lights under a pointed arch with a round eye, a hood on heads and a sill. */
function gothic(k, f, x, h0, h1) {
  const half = 0.47, rise = 0.92, c = centre(half, rise), R = half + c, sp = h1 - rise, line = flush(arc(x, sp, R, c, k.fine ? 6 : 2, h0)), o = -0.3;
  cheeks(f, line, -o + 0.12, jamb, x, (h0 + h1) / 2); f.plate(line, o - 0.1, pane);
  f.box(x - 0.66, x + 0.66, h0 - 0.14, h0, 0, 0.14, creamSmooth);
  if (!k.fine) { f.box(x - 0.05, x + 0.05, h0, sp + 0.2, o - 0.1, o, carved); return line; }
  const lights = [-1, 1].map((e) => flush(arc(x + e * half / 2, sp + 0.02, half / 2 - 0.045, 0, 4, sp - 0.02)));
  f.plate([[x + half, sp - 0.02], ...flush(arc(x, sp, R, c, 6)).slice(1, -1), [x - half, sp - 0.02], ...lights[0].slice().reverse(), ...lights[1].slice().reverse()], o, carved, 0.1, [circle(x, sp + 0.46, 0.17, 10)]);
  k.shaft(f, x, o + 0.02, 0.045, h0, sp, carved, { base: 0.1, cap: 0.16, n: 6 });
  k.arch(f, x, sp, R + 0.12, c, [[0, 0], [0.02, 0.1], [0.1, 0.12], [0.16, 0]], creamSmooth, 6);
  for (const e of [-1, 1]) k.knob(f, x + e * (half + 0.2), sp - 0.08, 0.08, 0.13, creamSmooth); k.knob(f, x, h1 + 0.32, 0.08, 0.13, creamSmooth);
  f.box(x - half, x + half, h0 + (sp - h0) * 0.55, h0 + (sp - h0) * 0.55 + 0.04, o - 0.1, o - 0.07, leaf);
  return line;
}

/** Two round-headed lights with a small column between them; `cage` hangs a grille before them. */
function twin(k, f, x, h0, h1, { half = 0.2, cage = false, flatHead = false } = {}) {
  const got = [-1, 1].map((e) => { const m = x + e * (half + 0.07), line = flatHead ? [[m + half, h0], [m + half, h1], [m - half, h1], [m - half, h0]] : flush(arc(m, h1 - half, half, 0, k.fine ? 4 : 2, h0)); cheeks(f, line, 0.28, jamb, m, (h0 + h1) / 2); f.plate(line, -0.28, pane); return line; });
  f.box(x - 0.56, x + 0.56, h0 - 0.1, h0, 0, 0.09, creamSmooth);
  if (!k.fine) return got;
  k.shaft(f, x, 0.0, 0.05, h0, h1 - half, carved, { base: 0.08, cap: 0.16, n: 6 });
  if (cage) { const w = 0.66; for (let i = 0; i <= 8; i++) { const q = x - w + i * w / 4; f.box(q - 0.012, q + 0.012, h0 - 0.12, h1 + 0.3 + (i % 2 ? 0 : 0.14), 0.2, 0.224, iron, 'tb'); } for (const h of [h0 - 0.08, (h0 + h1) / 2, h1 + 0.02, h1 + 0.2]) f.box(x - w, x + w, h, h + 0.03, 0.2, 0.225, iron); for (const e of [-w, w]) for (const h of [h0 - 0.08, h1 + 0.02]) f.box(x + e - 0.012, x + e + 0.012, h, h + 0.03, 0, 0.2, iron); }
  else for (const e of [-1, 1]) f.box(x + e * (half + 0.07) - half, x + e * (half + 0.07) + half, (h0 + h1) / 2, (h0 + h1) / 2 + 0.035, -0.28, -0.25, leaf);
  return got;
}

/** A round-arched door of old boards with nails, between long voussoirs. */
function gate(k, f, x, half, h0, h1) {
  const line = flush(arc(x, h1 - half, half, 0, k.fine ? 12 : 5, h0 - 0.8)); cheeks(f, line, 0.4, jamb, x, h0 + 1.2); f.plate(line, -0.4, leaf);
  if (!k.fine) return line;
  k.arch(f, x, h1 - half, half, 0, [[0, 0.012], [0.62, 0.012]], pinkLow, 12);
  f.box(x - 0.01, x + 0.01, h0, h1, -0.4, -0.385, dark);
  for (let i = -3; i <= 3; i++) for (let h = h0 + 0.3; h < h1 - 0.25; h += 0.42) if (i && Math.hypot(i * half / 3.6, Math.max(0, h - h1 + half)) < half * 0.92) k.knob(f, x + i * half / 3.6, h, -0.39, 0.024, iron);
  return line;
}

/** A stone band; over a door it steps up into a frame [x0, x1, h]. */
function band(k, f, h, frames = [], x0 = 0, x1 = f.len) {
  const strip = (a, b, y) => f.profile([[0, y + 0.08], [0.1, y + 0.05], [0.11, y - 0.02], [0, y - 0.1]], a, b, creamSmooth); let x = x0;
  for (const [a, b, y] of frames) { strip(x, a, h); strip(a, b, y); for (const q of [a, b]) f.box(q - 0.05, q + 0.05, h, y, 0, 0.08, creamSmooth); x = b; }
  strip(x, x1, h);
}
function diamond(k, f, x, h, r) {
  k.bar(f, [[x + r, h], [x, h + r], [x - r, h], [x, h - r]], r * 0.34, 0.12, 0.12, grey, true); f.plate([[x + r * 0.7, h], [x, h + r * 0.7], [x - r * 0.7, h], [x, h - r * 0.7]], 0.012, creamSmooth);
  if (k.fine) { for (let i = 0; i < 4; i++) k.bar(f, circle(x + Math.cos(i * Math.PI / 2) * r * 0.24, h + Math.sin(i * Math.PI / 2) * r * 0.24, r * 0.17, 7), 0.05, 0.06, 0.05, carved, true); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) k.knob(f, x + a * r * 1.08, h + b * r * 1.08, 0.08, r * 0.2, grey); }
}
/** The eave: a dark slab on small trefoil arches with heads. */
function eave(k, f, h, x0 = 0, x1 = f.len) {
  f.box(x0 - 0.05, x1 + 0.05, h - 0.16, h, -0.3, 0.42, coping); k.corbels(f, x0, x1, h - 0.4, pink, { gap: 0.62, tall: 0.62, out: 0.26, top: 0.24 });
}
/** One street wall, warm below the band and paler above. */
function front(k, f, top, line, holes, low = LOW) { const cut = (a, b) => holes.filter((r) => { const m = r.reduce((s, p) => s + p[1], 0) / r.length; return m > a && m < b; }); k.face(f, 0, f.len, low, line, pinkLow, cut(low, line)); k.face(f, 0, f.len, line, top, pink, cut(line, top)); eave(k, f, top); }

export function palace(k) {
  const top = 15.95, f = k.wall([35.8, -76.3], [35.8, -56.2]), S = [3.15, 7, 13.35, 17.15], holes = [];
  for (const x of [3.15, 7, 10.15, 13.35, 17.15]) holes.push(...twin(k, f, x, 13.15, 14.25));
  for (const x of S) holes.push(gothic(k, f, x, 9.35, 11.75));
  for (const x of S.slice(0, 2)) holes.push(...twin(k, f, x, 6.05, 7, { flatHead: true })); for (const x of S.slice(2)) { holes.push(...twin(k, f, x, 5.45, 7.2)); const q = [[x + 0.26, 3.75], [x + 0.26, 4.5], [x - 0.26, 4.5], [x - 0.26, 3.75]]; holes.push(q); f.plate(q, -0.2, dark); cheeks(f, q, 0.2, jamb, x, 4.1); for (const e of [-0.13, 0, 0.13]) f.box(x + e - 0.01, x + e + 0.01, 3.75, 4.5, -0.05, -0.03, iron); }
  holes.push(gate(k, f, 10.15, 0.9, 4.05, 7.25)); diamond(k, f, 10.15, 11.35, 0.68); band(k, f, 8.05, [[8.65, 11.65, 9.3]]); front(k, f, top, 8.05, holes);
  // its ends, and the side to the court
  for (const [a, b] of [[[35.8, -56.2], [50.6, -56.2]], [[50.6, -76.3], [35.8, -76.3]]]) { const g = k.wall(a, b), got = []; for (const x of [3, 7.4, 11.8]) { got.push(...twin(k, g, x, 13.15, 14.25)); if (k.fine || a[1] > -60) got.push(...twin(k, g, x, 9.4, 11.4)); } band(k, g, 8.05); front(k, g, top, 8.05, got); }
  const r = k.wall([50.6, -56.2], [50.6, -76.3]); k.face(r, 0, r.len, LOW, top, pink); eave(k, r, top); k.ridge([35.4, 51, -76.7, -55.8], top, 18.4, 'v', tile, [6, 0]);
  // the low wall that shuts the court beside it
  const c = k.wall([36.1, -79.4], [35.9, -76.3]); k.face(c, 0, c.len, LOW, 8.6, pinkLow); k.block(c, 0, c.len, 8.6, 8.75, -0.3, 0.12, coping); k.cover(rect(36, 50.6, -79.4, -76.3), 7.4, flat);
}

export function plaRange(k) {
  const top = 19.8, line = 13.62, curve = [[46.7, -88.6], [44.5, -88.4], [42.5, -87.7], [40.4, -86.5], [38.7, -84.9], [37.3, -82.7], [36.4, -80.8], [36.1, -79.3]];
  {
    const f = k.wall([67.2, -85.4], [46.7, -88.6]), holes = []; for (const x of [1.25, 5.1, 12.8, 19.6]) holes.push(gothic(k, f, x, 14.98, 17.35), ...twin(k, f, x, 10.7, 12.1));
    holes.push(gate(k, f, 8.9, 0.9, 9.6, 12.7)); diamond(k, f, 8.9, 16.9, 0.66); band(k, f, line, [[7.35, 10.4, 14.75]]); front(k, f, top, line, holes, 6);
  }
  {
    const f = k.wall([98.5, -80.3], [67.2, -85.4]), holes = []; for (const x of [3.6, 7.5, 11.4, 15.4, 19.5, 24.3, 28.6]) { holes.push(gothic(k, f, x, 15, 17.4)); if (x !== 11.4) holes.push(...twin(k, f, x, 11.2, 12.65)); }
    holes.push(gate(k, f, 11.35, 0.75, 10.35, 12.85)); band(k, f, line, [[9.9, 13, 14.5]]); front(k, f, top, line, holes, 6); f.box(0, 10.3, 6, 10.6, 0, 0.07, pinkLow); f.box(12.4, f.len, 6, 10.3, 0, 0.07, pinkLow);
  }
  for (let i = 0; i + 1 < curve.length; i++) { const f = k.wall(curve[i], curve[i + 1]), holes = []; if (i === 2 || i === 4) holes.push(gothic(k, f, f.len / 2, 14.98, 17.35), ...twin(k, f, f.len / 2, 10.7, 12.1)); band(k, f, line); front(k, f, top, line, holes, 1); }
  const inner = [[36.1, -79.4], [51, -79.4], [51, -69], [98.5, -69], [98.5, -80.3]]; for (let i = 0; i + 1 < inner.length; i++) { const f = k.wall(inner[i], inner[i + 1]), got = []; if (k.fine) for (let x = 2.4; x < f.len - 1; x += 4.4) got.push(...twin(k, f, x, 14, 15.8)); k.face(f, 0, f.len, i > 1 ? 6 : 3, top, pink, got); eave(k, f, top); }
  k.cover([[98.5, -80.3], [67.2, -85.4], ...curve, ...inner.slice(1)], top - 0.12, terrace); k.ridge([52, 98, -76, -69], top - 0.1, 21.2, 'u', tile, [2, 2]);
  for (const u of [57, 64, 76, 91]) { k.prism(rect(u, u + 3.4, -80.6, -77.6), top - 0.2, 20.5, creamSmooth); k.ridge([u - 0.1, u + 3.5, -80.7, -77.5], 20.5, 21.1, 'u', pane); }
  // the court with the eight-sided chapel, behind a high wall
  for (const [a, b, h0, h1] of [[[113.4, -81.15], [105, -81.5], 15.45, 15.8], [[105, -81.5], [99.9, -80.6], 15.8, 15.2], [[99.9, -80.6], [98.5, -80.3], 15.2, 15.1]]) { const f = k.wall(a, b), L = f.len; f.plate([[0, 6], [L, 6], [L, h1], [0, h0]], 0, pinkLow); f.quad([0, h0 - 0.16, 0.13], [L, h1 - 0.16, 0.13], [L, h1, 0.13], [0, h0, 0.13], coping, [0, 0, 1]); f.quad([0, h0, 0.13], [L, h1, 0.13], [L, h1 + 0.1, -0.4], [0, h0 + 0.1, -0.4], coping, [0, 1, 0]); f.box(0, L, 6, 10.5, 0, 0.08, pinkLow); }
  k.cover([[98.5, -69], [113.4, -69], [113.4, -81.1], [105, -81.3], [99.9, -80.4], [98.5, -80.2]], 11, flat);
  const o = [106, -76.3]; k.prism(polygon(o, 3.7), 10, 16.5, wall, (f, l) => { f.box(-0.1, l + 0.1, 16.25, 16.5, 0, 0.3, creamSmooth); if (k.fine) k.round(f, l / 2, 15.5, 0.22, [[0, 0.01], [0.04, 0.06], [0.1, 0.01]], creamSmooth, 12); f.plate(circle(l / 2, 15.5, 0.22, 10), 0.01, dark); return []; }); k.cone(polygon(o, 4.05), 16.5, [...o, 18.2], tile);
}

export function paulRange(k) {
  {
    const f = k.wall([128, -60.6], [117.4, -81.1]), top = 18.55, line = 15.8, holes = [gate(k, f, 10.5, 0.8, 10.2, 13.5)];
    for (const x of [5.2, 15.9]) holes.push(...twin(k, f, x, 16.02, 17.05), ...twin(k, f, x, 11.95, 13.75, { cage: true, half: 0.23 })); diamond(k, f, 10.5, 15.5, 0.5); band(k, f, line, [[9.3, 11.7, 16.85]]); front(k, f, top, line, holes, 6);
  }
  {
    const f = k.wall([134.8, -16], [128, -60.6]), top = 18.85, line = 15.98, holes = [gate(k, f, 6.6, 0.92, 9, 12.35)];
    for (const x of [18.8, 24.6, 30.6, 36.7, 42.4]) holes.push(...twin(k, f, x, 16.15, 17.2), ...twin(k, f, x, 11.95, 13.95, { cage: true, half: 0.23 }));
    for (const x of [3.5, 9.5]) { holes.push(k.slit(f, x, 0.24, 13.35, 14.5, jamb, 0.3)); for (let i = 0; i < 4; i++) f.plate(circle(x + Math.cos(i * Math.PI / 2) * 0.12, 17.1 + Math.sin(i * Math.PI / 2) * 0.12, 0.13, 7), 0.006 + i * 0.001, dark); }
    for (const x of [18.4, 24.1]) { f.box(x - 0.3, x + 0.3, 9.25, 10.2, 0, 0.012, dark); if (k.fine) for (const e of [-0.2, 0, 0.2]) f.box(x + e - 0.012, x + e + 0.012, 9.25, 10.2, 0.03, 0.05, iron); }
    diamond(k, f, 6.6, 15.5, 0.5); band(k, f, line, [[5.2, 7.75, 16.85]]); front(k, f, top, line, holes, 5);
  }
  const tip = k.wall([117.4, -81.1], [113.3, -81.1]); band(k, tip, 15.85); front(k, tip, 18.7, 15.85, [], 6);
  const end = k.wall([113.3, -16], [134.8, -16]), side = k.wall([113.3, -81.1], [113.3, -16]), got = []; if (k.fine) for (let x = 14; x < 62; x += 4.6) got.push(...twin(k, side, x, 14, 15.8)); k.face(side, 0, side.len, 6, 18.7, pink, got); eave(k, side, 18.7);
  end.plate([[0, 0], [21.5, 0], [21.5, 18.85], [16.6, 20.1], [0, 19.4]], 0, wall); k.bar(end, [[21.7, 18.75], [16.6, 20.05], [0, 19.35]], 0.3, 0.3, 0.3, coping); for (const [x, h] of [[18.4, 17.2], [13.6, 16.7]]) k.round(end, x, h, 0.22, [[0, 0.01], [0.05, 0.06], [0.12, 0.01]], jamb, 12);
  // roofs: a slope to the street, a flatter one to the court
  const E = [[117.2, -81.5], [128.4, -60.7], [135.2, -15.8]], R = [[114.6, -78], [123.6, -59.8], [129.8, -15.8]]; for (let i = 0; i < 2; i++) { k.pitch([...E[i], i ? 18.8 : 18.55], [...E[i + 1], 18.8], [...R[i + 1], 20.1], [...R[i], 20.1], tile); k.pitch([113, R[i][1], 18.7], [113, R[i + 1][1], 18.7], [...R[i + 1], 20.1], [...R[i], 20.1], tile); }
}

/** A house with its gable to the street: x0 to x1 on f, both eaves and the ridge at x. */
function gabled(k, f, x0, x1, h0, h1, x, top, s, holes, deep) {
  f.plate([[x0, 1], [x1, 1], [x1, h1], [x, top], [x0, h0]], 0, s, 0, holes);
  k.bar(f, [[x0 - 0.15, h0 - 0.02], [x, top + 0.02], [x1 + 0.15, h1 - 0.02]], 0.24, 0.34, 0.34, coping);
  for (const [a, b, ha, hb, e] of [[x0, x, h0, top, -1], [x, x1, top, h1, 1]]) f.quad([a - (e < 0 ? 0.2 : 0), ha, 0.35], [b + (e > 0 ? 0.2 : 0), hb, 0.35], [b + (e > 0 ? 0.2 : 0), hb, -deep], [a - (e < 0 ? 0.2 : 0), ha, -deep], tile, [e * 0.3, 1, 0]);
  for (const [q, h, e] of [[x0, h0, -1], [x1, h1, 1]]) f.quad([q, 1, 0], [q, 1, -deep], [q, h, -deep], [q, h, 0], s, [e, 0, 0]); f.quad([x0, 1, -deep], [x1, 1, -deep], [x1, h1, -deep], [x0, h0, -deep], s, [0, 0, -1]); f.tri([x0, h0, -deep], [x1, h1, -deep], [x, top, -deep], s, [0, 0, -1]);
}
export function orchard(k) {
  {
    const f = k.wall([135.2, 6.5], [135, -4.4]), holes = [gate(k, f, 5.5, 0.85, 7.55, 10.9), k.slit(f, 2.3, 0.12, 13.6, 14.5, jamb, 0.3), k.slit(f, 8.5, 0.12, 13.6, 14.5, jamb, 0.3)];
    for (const e of [-0.52, 0, 0.52]) holes.push(k.slit(f, 5.5 + e, 0.21, 13, 14.72, jamb, 0.3)); if (k.fine) for (const e of [-0.26, 0.26]) k.shaft(f, 5.5 + e, 0, 0.045, 13, 14.5, carved, { base: 0.08, cap: 0.14, n: 6 });
    const w = [[2.95, 8.85], [2.95, 10.7], [2.05, 10.7], [2.05, 8.85]]; holes.push(w); cheeks(f, w, 0.3, jamb, 2.5, 9.8); f.plate(w, -0.3, pane); if (k.fine) for (let i = 0; i < 8; i++) f.box(1.98 + i * 0.15, 2 + i * 0.15, 8.7, 11, 0.15, 0.17, iron); for (const h of [8.8, 9.8, 10.8]) f.box(1.95, 3.07, h, h + 0.03, 0, 0.18, iron);
    gabled(k, f, 0, 10.9, 16.7, 16.5, 5.55, 18.6, pinkLow, holes, 12); band(k, f, 12.9, [], 0, 10.9); k.round(f, 5.55, 16.4, 0.18, [[0, 0.02], [0.05, 0.07], [0.12, 0.01]], jamb, 14); f.plate(circle(5.55, 16.4, 0.18, 10), 0.012, dark);
    if (k.fine) for (let i = 0; i < 18; i++) { const x = 0.3 + i * 0.605, h = 18.6 - Math.abs(x - 5.55) * 0.36; f.box(x - 0.09, x + 0.09, h - 0.72, h - 0.34, 0, 0.24, pink); k.bar(f, flush(arc(x + 0.3, h - 0.5, 0.2, 0, 3)), 0.12, 0.2, 0.2, pink); }
  }
  // garden walls between the houses, stained black under their coping
  for (const [a, b, h, s] of [[[135, -4.4], [134.85, -16], 12.1, pinkLow], [[135.6, 12.9], [135.25, 6.5], 11.35, old]]) { const f = k.wall(a, b); k.face(f, 0, f.len, 1, h, s); k.block(f, 0, f.len, h, h + 0.14, -0.4, 0.14, coping); f.box(0, f.len, 1, h - 3.4, 0, 0.1, s); }
  { const f = k.wall([135.8, 26.2], [135.6, 19.6]); gabled(k, f, 0, 6.6, 12.35, 12.2, 3.8, 13.7, old, [], 7.4); if (k.fine) f.box(2.35, 2.85, 8.95, 9.22, 0, 0.03, creamSmooth); }
  { const f = k.wall([135.55, 19.6], [135.3, 12.9]); gabled(k, f, 0, 6.7, 10.4, 10.55, 3.3, 12.45, old, [k.slit(f, 3.3, 0.16, 8.6, 11.1, old, 0.35)], 13); f.box(0.3, 6.5, 1, 7.9, 0, 0.12, old); for (const x of [0.15, 6.5]) f.box(x - 0.2, x + 0.25, 1, 10.4, 0, 0.3, old); }
  // what stands behind, towards the cloister
  k.prism(rect(113.6, 123, -16, 10.3), LOW, 14.3, pink); k.ridge([113.4, 123.2, -16.2, 10.5], 14.3, 16, 'v', tile);
}
