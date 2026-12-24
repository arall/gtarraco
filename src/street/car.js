import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { phone, shedTexture } from '../lean.js';

/**
 * Cars from a description: an entry of public/cars/catalogue.json gives `size` [length, width, height, wheelbase] and `body`, a key of BODIES.
 * Everything in BODIES can be said again in the entry under `look`, and only what differs has to be.
 *
 * The body is one skin over cross-sections. What lies on it (panes, lamps, joints of the doors) is drawn from the same numbers into a picture
 * with four views: side, top, front and rear. So a kind of car takes one draw call for all bodies of any colour, and one for all wheels.
 * Forward is -z, the ground y = 0, the middle of the length z = 0. Along the car, `s` runs from the nose (0) to the tail (1); heights are shares of
 * the height, and `x` in the views of nose and tail runs from the middle (0) to the side (1): what is said once is drawn on both sides.
 *
 *   profile   nose: height of the edge of the bonnet; cowl: foot of the windscreen [s, y]; top: its head; peak: s of the highest place;
 *             end: end of the roof; glass: foot of the rear pane
 *   panes     side windows from the front, [from, to, to at the top]; post: 'frame' black pillars, 'paint' pillars in the colour of the car
 *   lamps, tails   the outline at the nose or tail; the last two numbers of `wrap` are metres round the corner and the height there
 *   marks     anything else: [view, kind, points, options] with view 'face', 'back' or 'side' and a kind of KINDS.
 *             Options: bars (how many), mesh, rim (a kind, drawn round it), line (a stroke so many metres thick).
 *             Also [view, 'badge', [x, y], { form, r }], [view, 'text', [x, y], { say, high }]
 *   plate     its height at the nose and at the tail; rim: a key of RIMS; mirrors, handles: a kind
 */
const HATCH = {
  profile: { nose: 0.56, cowl: [0.245, 0.67], top: [0.455, 0.965], peak: 0.56, end: [0.885, 0.93], glass: [0.957, 0.67] },
  belt: [[0, 0.58], [0.3, 0.605], [0.9, 0.675]],
  floor: 0.13, nose: 0.8, tail: 0.84, lean: 0.36, wheel: 0.31, front: 0.5, rim: 'five', mirrors: 'paint', handles: 'paint', post: 'frame',
  panes: [[0.3, 0.55, 0.55], [0.57, 0.755, 0.75], [0.77, 0.835, 0.8]], doors: [0.285, 0.56, 0.765],
  lamps: { shape: [[0.5, 0.46], [0.98, 0.49], [0.98, 0.58], [0.56, 0.54]], wrap: [0.42, 0.575] }, tails: { shape: [[0.62, 0.53], [0.99, 0.52], [0.99, 0.65], [0.66, 0.64]], wrap: [0.3, 0.63] },
  plate: [0.365, 0.35], cladding: 0,
  marks: [['face', 'hole', [[0, 0.45], [0.38, 0.46], [0.43, 0.53], [0, 0.53]], { bars: 3, rim: 'chrome' }], ['face', 'hole', [[0, 0.2], [0.6, 0.2], [0.64, 0.3], [0, 0.3]], { bars: 4 }],
    ['face', 'trim', [[0.7, 0.22], [0.9, 0.24], [0.88, 0.31], [0.72, 0.29]]], ['face', 'lamp', [[0.77, 0.25], [0.84, 0.25], [0.84, 0.285], [0.77, 0.285]]],
    ['face', 'badge', [0, 0.5], { form: 'round', r: 0.045 }], ['back', 'badge', [0, 0.6], { form: 'round', r: 0.045 }]],
};
export const BODIES = {
  hatch: HATCH,
  suv: { ...HATCH, floor: 0.16, wheel: 0.345, nose: 0.86, tail: 0.88, cladding: 0.075, belt: [[0, 0.6], [0.3, 0.63], [0.9, 0.7]], rim: 'twin',
    profile: { nose: 0.6, cowl: [0.245, 0.69], top: [0.44, 0.965], peak: 0.55, end: [0.9, 0.93], glass: [0.96, 0.7] } },
  mpv: { ...HATCH, belt: [[0, 0.55], [0.25, 0.575], [0.9, 0.62]], panes: [[0.25, 0.49, 0.49], [0.505, 0.71, 0.71], [0.725, 0.87, 0.85]], doors: [0.24, 0.498, 0.715],
    profile: { nose: 0.52, cowl: [0.2, 0.63], top: [0.42, 0.965], peak: 0.55, end: [0.91, 0.93], glass: [0.965, 0.64] } },
};
/** The outline from the side: short straight pieces for the panes, soft ones between. */
function outline({ nose, cowl: [c, cy], top: [t, ty], peak, end: [e, ey], glass: [g, gy] }) {
  return [[0, nose - 0.2], [0.004, nose - 0.15], [0.014, nose - 0.08], [0.04, nose], [c * 0.5, nose + (cy - nose) * 0.6], [c, cy], [c + (t - c) / 3, cy + (ty - cy) * 0.4], [c + (t - c) * 0.68, cy + (ty - cy) * 0.75], [t, ty],
    [peak, 1], [peak + (e - peak) * 0.55, 1 - (1 - ey) * 0.35], [e, ey], [e + (g - e) / 2, (ey + gy) / 2 + 0.012], [g, gy], [g + (1 - g) * 0.45, gy - 0.07], [g + (1 - g) * 0.85, gy - 0.12], [1, gy - 0.16]];
}
export const describe = (entry) => {
  const body = BODIES[entry.body], d = { ...body, ...entry.look, size: entry.size };
  return Object.assign(d, { roof: outline({ ...body.profile, ...entry.look?.profile }), profile: { ...body.profile, ...entry.look?.profile } });
};

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** A smooth line through points that never swings past them. */
function line(points) {
  const n = points.length, d = points.slice(1).map((p, i) => (p[1] - points[i][1]) / (p[0] - points[i][0]));
  const m = points.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i])));
  return (x) => {
    if (x <= points[0][0]) return points[0][1];
    if (x >= points[n - 1][0]) return points[n - 1][1];
    let i = 0; while (x > points[i + 1][0]) i++;
    const h = points[i + 1][0] - points[i][0], t = (x - points[i][0]) / h, u = 1 - t;
    return points[i][1] * u * u * (1 + 2 * t) + m[i] * h * t * u * u + points[i + 1][1] * t * t * (3 - 2 * t) - m[i + 1] * h * t * t * u;
  };
}

/** Measures of a car that the skin, the picture and whoever drives it share; metres. */
export function frame(d) {
  const [L, W, H, base] = d.size, roof = line(d.roof), belt = line(d.belt), first = (L - base) * d.front;
  return { L, W, H, base, axles: [first, first + base], arch: d.wheel + 0.045, track: W / 2 - 0.115, top: (s) => roof(s) * H, belt: (s) => belt(s) * H };
}

function skin(d) {
  const f = frame(d), { L, W, H, axles, arch } = f, floor = d.floor * H, at = new Set();
  for (let i = 0; i <= 56; i++) at.add(i / 56 * L);
  for (const [s] of d.roof) at.add(s * L);
  for (const a of axles) for (let k = 0; k <= 14; k++) at.add(a - Math.cos(k / 14 * Math.PI) * arch);
  const stations = [...at].sort((a, b) => a - b).filter((s, i, all) => !i || s - all[i - 1] > 0.004);
  const half = (s) => {
    const n = clamp(s / 0.6), t = clamp((L - s) / 0.5);
    return W / 2 * mix(d.nose, 1, Math.sqrt(1 - (1 - n) ** 2)) * mix(d.tail, 1, Math.sqrt(1 - (1 - t) ** 2));
  };
  const under = [], shell = [];
  for (const s of stations) {
    const w = half(s), T = f.top(s / L), low = floor + 0.05 * (soft(0.35, 0, s) + soft(0.4, 0, L - s)), B = Math.min(f.belt(s / L), T - 0.03), g = T - B, high = clamp((g - 0.03) / 0.3);
    const a = axles.find((c) => Math.abs(s - c) < arch), lift = a === undefined ? 0 : d.wheel + Math.sqrt(arch * arch - (s - a) ** 2);
    const ends = 0.17 * Math.exp(-s / 0.3), back = 0.12 * Math.exp(-(L - s) / 0.3);
    const P = (x, y) => [x * w, y, s - L / 2 + (ends - back) * x * x];
    const up = (y) => Math.max(y, Math.min(lift, B - 0.05)), edge = 0.965 - d.lean * g / w - 0.1 * soft(0.72, 1, s / L);   // the cabin draws in towards the tail
    under.push([P(0, low), P(0.66, low), P(0.66, up(low)), P(0.93, up(low))]);
    const y1 = mix(low, B, 0.22), y2 = mix(low, B, 0.5), y3 = mix(low, B, 0.8);
    shell.push([P(0.93, up(low)), P(0.965, up(low + 0.035)), P(0.985, up(y1)), P(1, up(y2)), P(0.992, up(y3)), P(0.965, B),
      P(mix(0.94, 0.955, high), mix(mix(B, T, 0.5), B + 0.025, high)), P(mix(0.9, mix(0.965, edge, 0.5), high), mix(mix(B, T, 0.8), mix(B, T, 0.48), high)),
      P(mix(0.84, edge, high), T - mix(0.004, 0.075, high)), P(mix(0.74, edge - 0.045, high), T - mix(0, 0.028, high)), P(mix(0.55, edge - 0.14, high), T - mix(-0.002, 0.008, high)), P(0.3, T + 0.006), P(0, T + 0.008)]);
  }
  const strip = (rows) => {
    const n = rows[0].length, p = [], index = [], full = rows.map((r) => [...r.map(([x, y, z]) => [-x, y, z]), ...r.slice().reverse().filter(([x]) => x > 0 || r[0][0] !== 0)]);
    const m = full[0].length;
    for (const r of full) for (const v of r) p.push(...v);
    for (let i = 0; i + 1 < full.length; i++) for (let j = 0; j + 1 < m; j++) { const a = i * m + j, b = a + 1, c = a + m, e = c + 1; index.push(a, c, b, b, c, e); }
    return { p, index, m, n, rows: full.length };
  };
  const body = strip(shell);
  // the ends of nose and tail, bent like the sections beside them
  for (const [i, way] of [[0, 1], [stations.length - 1, -1]]) {
    const ring = shell[i], w = half(stations[i]), z = stations[i] - L / 2, bulge = way > 0 ? 0.17 : -0.12, from = body.p.length / 3, n = 13;
    for (const [x, y] of ring) for (let j = 0; j < n; j++) { const u = (j / (n - 1) * 2 - 1) * x; body.p.push(u, y, z + bulge * (u / w) ** 2); }
    for (let r = 0; r + 1 < ring.length; r++) for (let j = 0; j + 1 < n; j++) { const a = from + r * n + j, b = a + 1, c = a + n, e = c + 1; if (way > 0) body.index.push(a, c, b, b, c, e); else body.index.push(a, b, c, b, e, c); }
  }
  // Under the car: dark, and open where the wheels turn. The middle is given twice, once for each side.
  const dark = { p: [], index: [] };
  for (const side of [-1, 1]) {
    const from = dark.p.length / 3, m = 4;
    for (const r of under) for (const [x, y, z] of r) dark.p.push(x * side, y, z);
    for (let i = 0; i + 1 < under.length; i++) for (let j = 0; j + 1 < m; j++) { const a = from + i * m + j, b = a + 1, c = a + m, e = c + 1; if (side > 0) dark.index.push(a, b, c, b, e, c); else dark.index.push(a, c, b, b, c, e); }
  }
  const make = ({ p, index }, shade) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(index); g.computeVertexNormals();
    g.setAttribute('dark', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3).fill(shade), 1));
    return g;
  };
  // mirrors
  const s = d.panes[0][0] + 0.012, y = f.belt(s) + 0.075, mirrors = [-1, 1].map((q) => {
    const g = new THREE.SphereGeometry(1, 14, 10).scale(0.105, 0.068, 0.062).translate(q * (W / 2 + 0.055), y, s * L - L / 2);
    g.deleteAttribute('uv'); g.setAttribute('dark', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(d.mirrors === 'paint' ? 0.5 : 1), 1)); return g;
  });
  return mergeGeometries([make(body, 0), make(dark, 1), ...mirrors]);
}

// ---------------------------------------------------------------- the picture
export const SPAN = 4.7;   // metres that the picture is wide
const ROWS = { side: 0, top: 0.375, end: 0.585 }, GLYPHS = { at: 0.96, high: 0.04 }, SIGNS = '0123456789BCDFGHJKLMNPRSTVWXYZA';

/** The last plate of every year from 2000 on, from memory: right to some weeks. Before September 2000 plates named the province. */
const SERIES = { 2000: 'BHZ', 2001: 'BTZ', 2002: 'CDV', 2003: 'CRV', 2004: 'DFZ', 2005: 'DVW', 2006: 'FKZ', 2007: 'FYY', 2008: 'GJV', 2009: 'GTC', 2010: 'HBP', 2011: 'HJR', 2012: 'HRG', 2013: 'HXD', 2014: 'JDR', 2015: 'JMZ', 2016: 'JXF', 2017: 'KGR', 2018: 'KTG', 2019: 'LDR', 2020: 'LKJ', 2021: 'LTG', 2022: 'MBW', 2023: 'MKZ', 2024: 'MXC', 2025: 'NKS' };
/** Seven signs of a plate for a car of that year; `a`, `b` are dice. As two numbers for the shader. */
export function plate(year, a, b) {
  const L = 'BCDFGHJKLMNPRSTVWXYZ', count = (t) => [...t].reduce((n, c) => n * 20 + L.indexOf(c), 0), digits = String(Math.floor(b * 10000)).padStart(4, '0');
  let say = `T${digits}A${L[Math.floor(a * 20)]}`;
  if (year >= 2000) { const from = year === 2000 ? 0 : count(SERIES[Math.min(year, 2025) - 1]), n = Math.floor(from + (count(SERIES[Math.min(year, 2025)]) - from) * a); say = digits + L[Math.floor(n / 400)] + L[Math.floor(n / 20) % 20] + L[n % 20]; }
  const c = [...say].map((g) => SIGNS.indexOf(g)), many = SIGNS.length;
  return Object.assign(new THREE.Vector2(((c[0] * many + c[1]) * many + c[2]) * many + c[3], (c[4] * many + c[5]) * many + c[6]), { say });
}
/** Kinds of surface: colour, and in the alpha what it is: 255 paint (its colour comes from the car; kept here is how much is taken from it, so that no pale line shows beside dark things), 90 smooth as glass, 0 dull. */
const KINDS = { paint: ['#000000', 255], joint: ['#fbfbfb', 255], glass: ['#0b0f12', 90], frame: ['#08090a', 0], trim: ['#17181a', 0], mesh: ['#3b3e41', 0], hole: ['#050506', 0], lamp: ['#c9d2d8', 90], bulb: ['#f7fafc', 90], red: ['#8e0d10', 90], amber: ['#b4560c', 90], chrome: ['#b9bdc1', 90], crease: ['#383838', 255], badge: ['#1d4f9e', 90], plate: ['#f1f1ec', 0], blue: ['#123a92', 0] };

function picture(d, wide) {
  const f = frame(d), { L, W, H, axles } = f, k = wide / SPAN, sheets = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = c.height = wide; return c.getContext('2d', { willReadFrequently: true }); });
  sheets.forEach((c) => { c.lineJoin = c.lineCap = 'round'; });
  const both = (kind, run) => sheets.forEach((c, i) => { const [colour, what] = KINDS[kind], v = i ? `rgb(${what},${what},${what})` : colour; c.fillStyle = c.strokeStyle = v; run(c); });
  both('paint', (c) => c.fillRect(0, 0, wide, wide));
  const view = (put) => ({
    fill: (kind, points, round = 0) => both(kind, (c) => { c.beginPath(); points.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...put(...p))); c.closePath(); c.fill(); if (round) { c.lineWidth = round * 2 * k; c.stroke(); } }),
    stroke: (kind, points, thick) => both(kind, (c) => { c.beginPath(); points.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...put(...p))); c.lineWidth = thick * k; c.stroke(); }),
    text: (kind, at, say, high) => both(kind, (c) => { const [x, y] = put(...at); c.font = `700 ${high * k * 1.35}px Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(say, x, y); }),
    inside: (points, draw) => { sheets.forEach((c) => { c.save(); c.beginPath(); points.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...put(...p))); c.clip(); }); draw(); sheets.forEach((c) => c.restore()); },
  });
  const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], row = (n) => n * wide;
  const side = view((s, y) => [s * k, row(ROWS.side) + (1.75 - y) * k]), top = view((s, x) => [s * k, row(ROWS.top) + x * k]);
  const ends = [0, 1].map((i) => view((x, y) => [((i ? x : -x) + 1 + i * 2.1) * k, row(ROWS.end) + (1.75 - y) * k]));

  // side: the panes, in one dark band or each in its own frame
  const under = (s) => f.belt(s) + 0.022, over = (s) => Math.max(under(s) + 0.012, f.top(s) - 0.08), walk = (a, b, fn, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const s = mix(a, b, i / n); return [s * L, fn(s)]; });
  const pane = ([a, b, t], out) => [...walk(a - out / L, b + out / L, (s) => under(s) + 0.008 - out), ...walk(t + out / L, a - out / L, (s) => over(s) - 0.01 + out * 0.8)], last = d.panes.at(-1);
  if (d.post === 'frame') side.fill('frame', pane([d.panes[0][0] - 0.012, last[1], last[2]], 0.02), 0.006); else for (const p of d.panes) side.fill('frame', pane(p, 0.02), 0.005);
  for (const p of d.panes) side.fill('glass', pane(p, 0), 0.005);
  const sill = d.floor * H + 0.07;
  if (d.cladding) {
    side.fill('trim', box(0, 0, L, sill + d.cladding));
    for (const a of axles) side.fill('trim', Array.from({ length: 25 }, (_, i) => [a - Math.cos(i / 24 * Math.PI) * (f.arch + 0.055), d.wheel + Math.sin(i / 24 * Math.PI) * (f.arch + 0.055)]));
  }
  const clear = (s, y) => axles.every((a) => Math.hypot(s - a, y - d.wheel) > f.arch + 0.02 + (d.cladding ? 0.04 : 0));
  d.doors.forEach((s, i) => side.stroke('joint', Array.from({ length: 30 }, (_, j) => mix(sill, under(s), j / 29)).map((y) => [s * L + (i === 2 ? 0.05 * Math.sin(y * 3) : 0), y]).filter(([x, y]) => clear(x, y)), 0.006));
  side.stroke('joint', walk(d.doors[0], d.doors.at(-1), () => sill).filter(([x, y]) => clear(x, y)), 0.006);
  side.stroke('crease', walk(0.14, 0.9, (s) => f.belt(s) - 0.15), 0.014);
  d.doors.slice(1).forEach((s) => { const y = f.belt(s) - 0.1; side.fill('joint', box(s * L - 0.225, y - 0.017, s * L - 0.045, y + 0.02), 0.004); side.fill(d.handles, box(s * L - 0.22, y - 0.006, s * L - 0.05, y + 0.018), 0.004); });
  // lamps go round the corners
  for (const [at, way, lamp, kind] of [[0, 1, d.lamps, 'lamp'], [L, -1, d.tails, 'red']]) {
    const [, low, high] = lamp.shape, [far, y] = lamp.wrap, shape = [[at, low[1] * H], [at + way * far * 0.55, mix(low[1], y, 0.5) * H], [at + way * far, y * H], [at, high[1] * H]];
    side.fill('frame', shape, 0.008); side.fill(kind, shape);
  }

  // from above: the windscreen with its black edge, the joint of the bonnet, wipers
  const w0 = d.profile.cowl[0], w1 = d.profile.top[0], screen = (inset) => [[w0 * L + inset, 0], [w0 * L + inset, W * 0.4 - inset], [w1 * L - inset, W * 0.345 - inset], [w1 * L - inset + 0.02, 0]];
  top.fill('frame', screen(-0.012), 0.012); top.fill('glass', screen(0.035), 0.01);
  top.stroke('trim', [[w0 * L + 0.05, 0.06], [w0 * L + 0.075, W * 0.36]], 0.014);
  top.stroke('joint', [[0.045 * L, 0], [0.05 * L, W * 0.3], [0.1 * L, W * 0.38], [w0 * L - 0.02, W * 0.41]], 0.006); top.stroke('joint', [[w0 * L - 0.02, 0], [w0 * L - 0.02, W * 0.41]], 0.006);

  // nose and tail
  ends.forEach((e, back) => {
    const half = W / 2;
    if (back) {
      const y0 = (d.profile.glass[1] + 0.012) * H, y1 = (d.profile.end[1] - 0.035) * H;
      e.fill('frame', [[-half * 0.76, y0], [half * 0.76, y0], [half * 0.64, y1], [-half * 0.64, y1]], 0.02); e.fill('glass', [[-half * 0.73, y0 + 0.02], [half * 0.73, y0 + 0.02], [half * 0.61, y1 - 0.02], [-half * 0.61, y1 - 0.02]], 0.015);
      e.stroke('trim', [[-0.02, y0 + 0.02], [half * 0.42, y0 + 0.05]], 0.014); e.fill('red', box(-0.16, y1 + 0.014, 0.16, y1 + 0.03));
      const low = (d.plate[1] > 0.44 ? 0.4 : 0.455) * H;
      e.stroke('joint', [[-half * 0.7, y0], [-half * 0.72, low], [half * 0.72, low], [half * 0.7, y0]], 0.006);
      e.fill('trim', box(-half * 0.95, 0, half * 0.95, H * (0.2 + d.cladding)), 0.01);
      for (const q of [-1, 1]) e.fill('red', box(q * half * 0.74, H * 0.265, q * half * 0.9, H * 0.29));
    } else if (d.cladding) e.fill('trim', box(-half, 0, half, H * (0.16 + d.cladding / 2)), 0.01);
    for (const q of [-1, 1]) {
      const m = (points) => points.map(([x, y]) => [x * q * half, y * H]), [a, b, c, g] = (back ? d.tails : d.lamps).shape, at = (u, v) => [mix(mix(a[0], b[0], u), mix(g[0], c[0], u), v), mix(mix(a[1], b[1], u), mix(g[1], c[1], u), v)];
      if (back) {
        e.fill('frame', m([a, b, c, g]), 0.01); e.fill('red', m([a, b, c, g]), 0.003);
        e.fill('lamp', m([at(0.12, 0.2), at(0.6, 0.2), at(0.6, 0.42), at(0.15, 0.42)])); e.fill('amber', m([at(0.64, 0.2), at(0.9, 0.2), at(0.9, 0.42), at(0.64, 0.42)])); e.stroke('frame', m([at(0.03, 0.5), at(0.97, 0.5)]), 0.006);
      } else {
        e.fill('frame', m([a, b, c, g]), 0.012); e.fill('lamp', m([a, b, c, g]), 0.003);
        for (const [u, r] of [[0.3, 0.036], [0.68, 0.045]]) { const [x, y] = at(u, 0.52), ring = (r) => Array.from({ length: 20 }, (_, i) => [x * q * half + Math.cos(i / 10 * Math.PI) * r, y * H + Math.sin(i / 10 * Math.PI) * r]); e.fill('chrome', ring(r)); e.fill('trim', ring(r * 0.84)); e.fill('bulb', ring(r * 0.5)); }
      }
    }
  });
  const views = { face: [ends[0], W / 2], back: [ends[1], W / 2], side: [side, L] };
  for (const [name, kind, points, o = {}] of d.marks) {
    const [v, wide] = views[name];
    if (kind === 'text') { v.text('chrome', [points[0] * wide, points[1] * H], o.say, o.high || 0.05); continue; }
    if (kind === 'badge') {
      const [x, y, R] = [points[0] * wide, points[1] * H, o.r || 0.045], n = o.form === 'diamond' ? 4 : 24, form = (r) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI; return [x + Math.cos(a) * r * (o.form === 'diamond' ? 0.72 : o.form === 'oval' ? 1.5 : 1), y + Math.sin(a) * r * (o.form === 'oval' ? 0.65 : 1)]; });
      if (o.form === 'shield') { const g = (r) => [[x - r, y + r], [x + r, y + r], [x + r * 0.55, y - r], [x - r * 0.55, y - r]]; v.fill('chrome', g(R)); v.fill('trim', g(R * 0.45)); } else if (o.form === 'letter') { v.fill('trim', form(R)); v.text('chrome', [x, y], o.say, R * 1.9); } else { v.fill('chrome', form(R)); v.fill(o.form === 'oval' ? 'badge' : 'trim', form(R * (o.form === 'diamond' ? 0.45 : 0.8))); if (o.say) v.text('chrome', [x, y], o.say, R * 1.35); }
      continue;
    }
    // an outline that begins and ends in the middle is one piece over both sides
    const whole = name !== 'side' && !o.line && points[0][0] === 0 && points.at(-1)[0] === 0;
    for (const q of name === 'side' || whole ? [1] : [-1, 1]) {
      const p = [...points, ...(whole ? points.slice(1, -1).reverse().map(([x, y]) => [-x, y]) : [])].map(([x, y]) => [x * q * wide, y * H]);
      if (o.line) { v.stroke(kind, p, o.line); continue; }
      if (o.rim) v.fill(o.rim, p, 0.014);
      v.fill(kind, p, 0.003);
      const xs = p.map((c) => c[0]), ys = p.map((c) => c[1]), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], lines = [];
      for (let i = 1; i < (o.bars || 0); i++) lines.push([[x0, mix(y0, y1, i / o.bars)], [x1, mix(y0, y1, i / o.bars)]]);
      if (o.mesh) for (let x = Math.floor(x0 / 0.045) * 0.045 - 0.3; x < x1; x += 0.045) for (const w of [1, -1]) lines.push([[x + (w < 0 ? y1 - y0 : 0), y0], [x + (w > 0 ? y1 - y0 : 0), y1]]);
      v.inside(p, () => lines.forEach((l) => v.stroke(o.bars ? 'chrome' : 'mesh', l, o.bars ? 0.006 : 0.007)));
    }
  }
  ends.forEach((e, back) => { const y = d.plate[back] * H; e.fill('trim', box(-0.265, y - 0.06, 0.265, y + 0.06)); e.fill('plate', box(-0.26, y - 0.055, 0.26, y + 0.055)); e.fill('blue', box(back ? -0.26 : 0.22, y - 0.055, back ? -0.22 : 0.26, y + 0.055)); });
  // the signs of the plates, in a row at the foot of the picture
  both('plate', (c) => c.fillRect(0, row(GLYPHS.at), wide, wide));
  both('trim', (c) => { c.font = `700 ${row(GLYPHS.high) * 1.02}px "DIN Condensed", "Arial Narrow", Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; [...SIGNS].forEach((g, i) => c.fillText(g, (i + 0.5) / SIGNS.length * wide, row(GLYPHS.at + GLYPHS.high * 0.55), wide / SIGNS.length * 0.86)); });
  const [a, b] = sheets.map((c) => c.getImageData(0, 0, wide, wide).data);
  for (let i = 0; i < a.length; i += 4) a[i + 3] = b[i];
  const t = new THREE.DataTexture(new Uint8Array(a.buffer), wide, wide);
  Object.assign(t, { colorSpace: THREE.SRGBColorSpace, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true });
  return shedTexture(t);
}

/** Paint, glass and plastic in one; which of them, the picture says. The four views meet where the skin turns. */
function coat(d, map, code) {
  const f = frame(d), m = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { sheet: { value: map }, size: { value: new THREE.Vector3(f.L, f.W, SPAN) }, screen: { value: new THREE.Vector2(d.profile.cowl[0] * f.L, d.profile.top[0] * f.L) }, plates: { value: new THREE.Vector3(d.plate[0] * f.H, d.plate[1] * f.H, f.H * 0.52) }, own: { value: code || new THREE.Vector2() } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float dark; varying float vDark; varying vec3 vOn, vOut; flat varying vec2 vCode; uniform vec2 own;\n#ifdef USE_INSTANCING\nattribute vec2 code;\n#endif').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDark = dark; vOn = position; vOut = normal; vCode = own;\n#ifdef USE_INSTANCING\nvCode = code;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D sheet; uniform vec3 size; uniform vec2 screen; uniform vec3 plates; flat varying vec2 vCode; varying float vDark; varying vec3 vOn, vOut;
      vec4 look; float glass, dull;
      vec3 around(vec3 r) { return r.y < 0. ? mix(vec3(.30, .28, .25), vec3(.12, .11, .10), min(1., -r.y * 2.)) : mix(mix(vec3(.42, .37, .31), vec3(.80, .86, .92), smoothstep(.10, .34, r.y)), vec3(.30, .47, .76), smoothstep(.3, 1., r.y)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 n = normalize(vOut), a = abs(n); float s = vOn.z + size.x * .5, up = (1.75 - vOn.y) / size.z;
        vec2 u = vec2(s / size.z, up);
        bool pane = s > screen.x - .03 && s < screen.y + .03 && n.y > .3 && a.x < .62;
        float tip = s < size.x * .09 || s > size.x * .8 ? 2.6 : 1.;   // lamps and the rear pane lean far back
        bool low = tip > 2. && vOn.y < plates.z;   // ledges of the bumpers
        if (pane || (!low && a.y > a.z * tip && a.y > a.x)) u = vec2(s / size.z, ${ROWS.top} + abs(vOn.x) / size.z);
        else if (a.z > a.x * .8 || (low && a.y > a.x)) u = vec2(((n.z < 0. ? -vOn.x : vOn.x + 2.1) + 1.) / size.z, ${ROWS.end} + up);
        vec2 px = dFdx(vOn.xy) + dFdx(vOn.zz), py = dFdy(vOn.xy) + dFdy(vOn.zz);
        look = textureGrad(sheet, u, px / size.z, py / size.z);
        // the number of this very car
        if (a.z > a.x && (a.z > a.y || low)) {
          vec2 q = vec2(n.z < 0. ? -vOn.x : vOn.x, vOn.y - (n.z < 0. ? plates.x : plates.y)); float cell = (q.x + .205) / .062, i = floor(cell);
          if (i > 3.) { cell -= .35; i = floor(cell); }
          if (abs(q.y) < .042 && i >= 0. && i < 7. && cell < 7. && dot(px, px) < .0009) {
            float many = ${SIGNS.length}., v = i < 4. ? vCode.x : vCode.y, g = mod(floor(v / pow(many, i < 4. ? 3. - i : 6. - i) + .002), many);
            look = textureGrad(sheet, vec2((g + fract(cell)) / many, ${GLYPHS.at} + (.5 - q.y / .084) * ${GLYPHS.high}), px * vec2(16. / many, 0.) , vec2(0., py.x * .1 + px.y * .1));
          }
        }
        if (vDark > .75) look = vec4(.012, .012, .013, 0.); else if (vDark > .25) look = vec4(0., 0., 0., 1.);
        float paint = smoothstep(.62, .92, look.a); glass = smoothstep(.12, .33, look.a) * (1. - paint); dull = 1. - paint - glass;
        diffuseColor.rgb = mix(look.rgb, (1. - look.rgb) * diffuseColor.rgb, paint);
      }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(.32, .08, glass), .8, dull);')
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      { // clear lacquer and glass mirror the sky and the street
        vec3 v = normalize(vViewPosition), r = inverseTransformDirection(reflect(-v, normal), viewMatrix); float edge = pow(1. - saturate(dot(normal, v)), 5.);
        totalEmissiveRadiance += around(r) * (1. - dull) * mix(.045, .9, edge) * (1. + glass * 1.2);
      }`);
  };
  m.customProgramCacheKey = () => 'car';
  return m;
}

// ---------------------------------------------------------------- wheels
/** spokes: how many; pair: metres between the two of a pair; thick: width at the hub and at the edge; tone: how light; cover: a disc of plastic behind them. */
export const RIMS = {
  five: { spokes: 5, thick: [0.062, 0.085], tone: 0.42 }, twin: { spokes: 5, pair: 0.07, thick: [0.03, 0.036], tone: 0.42 }, ten: { spokes: 10, thick: [0.028, 0.046], tone: 0.46 },
  cover: { spokes: 7, thick: [0.055, 0.095], tone: 0.36, cover: true }, dark: { spokes: 5, pair: 0.065, thick: [0.03, 0.05], tone: 0.5, back: 0.03 },
};
/** One wheel about its own axle, its outside towards +x. */
export function wheel(r, name = 'five') {
  const o = RIMS[name], rim = r * 0.67, k = r / 0.31, parts = [], put = (g, shade) => { const h = g.index ? g.toNonIndexed() : g; h.deleteAttribute('uv'); h.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(h.attributes.position.count * 3).fill(shade), 3)); parts.push(h); };
  const turned = (points, n = 36) => new THREE.LatheGeometry(points.map(([a, x]) => new THREE.Vector2(a, x * k)), n).rotateZ(-Math.PI / 2);
  put(turned([[rim, -0.095], [r - 0.02 * k, -0.1], [r, -0.075], [r, 0.075], [r - 0.02 * k, 0.1], [rim + 0.01 * k, 0.095], [rim, 0.08]]), 0.018);
  put(turned([[rim, 0.085], [rim - 0.014 * k, 0.085], [rim - 0.03 * k, 0.03], [rim - 0.03 * k, -0.08]]), o.tone);
  put(o.cover ? turned([[0.001, 0.05], [rim - 0.02 * k, 0.045]]) : new THREE.CylinderGeometry(rim * 0.72, rim * 0.72, 0.02 * k, 28).rotateZ(Math.PI / 2).translate(-0.02 * k, 0, 0), o.cover ? 0.1 : o.back || 0.07);
  put(turned([[0.001, 0.075], [0.03 * k, 0.075], [0.055 * k, 0.062], [0.06 * k, 0.02]], 20), o.tone);
  for (let i = 0; i < o.spokes; i++) for (const q of o.pair ? [-0.5, 0.5] : [0]) {
    const g = new THREE.BoxGeometry(0.028 * k, rim - 0.05 * k, k).translate(0.052 * k, rim / 2 + 0.01 * k, 0), p = g.attributes.position;
    for (let j = 0; j < p.count; j++) { const far = p.getY(j) > rim * 0.5 ? 1 : 0; p.setZ(j, p.getZ(j) * o.thick[far] + q * (o.pair || 0) * k * (far ? 1.25 : 0.55)); p.setX(j, p.getX(j) + far * 0.012 * k); }
    g.computeVertexNormals(); put(g.rotateX(i / o.spokes * 2 * Math.PI), o.tone);
  }
  return mergeGeometries(parts);
}
export const wheelMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 });

/** All that is needed to draw one kind of car any number of times. `wide`: pixels of its picture. */
export function kind(entry, wide = phone ? 512 : 1024) {
  const d = describe(entry), f = frame(d), map = picture(d, wide);
  return { ...f, radius: d.wheel, rim: d.rim, body: skin(d), map, material: coat(d, map), alone: (code) => coat(d, map, code) };
}
