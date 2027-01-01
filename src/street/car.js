import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tighten } from '../engine/tighten.js';
import { lighter } from '../engine/lighter.js';
import { phone, shedTexture } from '../engine/lean.js';
import { releasePaint } from '../engine/car_paint.js';
import { PAINTS, READ, inks, letters, onGlass, patches } from './livery.js';
import { GATE, gateUniforms } from './door.js';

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
 *   livery    police colours (livery.js) or a model's own draw, details and words (working.js); the base colour must be white
 *   equipment extra parts of the skin, in place of the usual light bar; bar: has emergency lights, barAt: where along it
 *   span      metres its picture is wide, for what is longer than a car; head: share of the height at which side windows end; blind: wire before the panes, two small ones in the rear doors; guard: a ram bar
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
  van: { ...HATCH, span: 7.1, floor: 0.12, wheel: 0.345, nose: 0.88, tail: 0.965, lean: 0.2, rim: 'dark', mirrors: 'trim', handles: 'trim', post: 'paint', head: 0.8,
    belt: [[0, 0.38], [0.15, 0.47], [0.9, 0.49]], panes: [[0.19, 0.335, 0.335], [0.385, 0.575, 0.575], [0.605, 0.775, 0.775]], doors: [0.185, 0.355, 0.59],
    profile: { nose: 0.41, cowl: [0.145, 0.5], top: [0.3, 0.945], peak: 0.5, end: [0.965, 0.965], glass: [0.988, 0.6] } },
};
/** The outline from the side: short straight pieces for the panes, soft ones between. */
function outline({ nose, cowl: [c, cy], top: [t, ty], peak, end: [e, ey], glass: [g, gy] }) {
  return [[0, nose - 0.2], [0.004, nose - 0.15], [0.014, nose - 0.08], [0.04, nose], [c * 0.5, nose + (cy - nose) * 0.6], [c, cy], [c + (t - c) / 3, cy + (ty - cy) * 0.4], [c + (t - c) * 0.68, cy + (ty - cy) * 0.75], [t, ty],
    [peak, 1], [peak + (e - peak) * 0.55, 1 - (1 - ey) * 0.35], [e, ey], [e + (g - e) / 2, (ey + gy) / 2 + 0.012], [g, gy], [g + (1 - g) * 0.45, gy - 0.07], [g + (1 - g) * 0.85, gy - 0.12], [1, gy - 0.16]];
}
// Original die sections, estimated by eye. Hood crown, door hollow, rear haunch
// and hatch lip in mm, then the inward slope of the side glass.
const dies = {
  'SEAT Ibiza (6L)': [9,12,16,45,.37], 'SEAT Ibiza (6J)': [17,24,24,75,.39], 'SEAT Ibiza (KJ)': [21,27,19,88,.31],
  'SEAT León (1P)': [13,26,22,72,.41], 'SEAT León (5F)': [22,30,17,101,.35], 'SEAT Arona': [19,26,21,106,.29],
  'Dacia Sandero II': [12,12,10,42,.27], 'Dacia Sandero III': [20,18,24,80,.32],
  'Renault Clio III': [11,14,17,55,.33], 'Renault Clio IV': [15,32,31,96,.43], 'Renault Mégane II': [10,17,24,31,.31],
  'Volkswagen Golf V': [8,12,11,61,.32], 'Volkswagen Golf VII': [16,21,14,80,.29], 'Volkswagen Polo V': [14,19,12,66,.31],
  'Ford Focus II': [12,15,12,72,.31], 'Ford Fiesta VI': [21,23,19,94,.42], 'Opel Corsa E': [16,22,21,84,.37], 'Opel Astra H': [13,17,13,64,.33],
  'Peugeot 206': [11,15,22,32,.41], 'Peugeot 207': [18,19,24,52,.39], 'Peugeot 307': [10,14,15,47,.33],
  'Citroën C3 I': [6,8,16,25,.42], 'Citroën Xsara Picasso': [6,10,8,0,.29], 'Citroën C4 I': [9,14,21,35,.4],
  'Nissan Qashqai (J11)': [24,22,22,117,.35], 'Toyota Yaris (XP130)': [16,18,14,65,.32], 'Toyota C-HR': [22,35,33,145,.48],
  'Toyota Yaris Cross': [20,27,27,111,.34], 'Kia Sportage (QL)': [25,21,23,120,.34], 'Hyundai Tucson (TL)': [21,26,25,118,.33], 'MG ZS': [17,18,20,104,.3],
  'SEAT Ateca · Mossos d\'Esquadra': [22,24,24,92,.34], 'Mercedes-Benz Sprinter · ARRO': [0,7,4,0,.2],
  'Toyota Corolla · Guàrdia Urbana': [18,24,22,70,.36], 'Ford Kuga · Guàrdia Urbana': [22,24,22,95,.35],
};
export const describe = (entry) => {
  const body = BODIES[entry.body], d = { ...body, ...entry.look, size: entry.size, die: entry.look?.die ?? dies[entry.name] ?? [14,18,16,65,body.lean] };
  // Estimated rolling radius, including the sidewall; short city cars run smaller tyres.
  d.wheel = entry.look?.wheel ?? clamp(entry.size[1] * .18, .294, .328) + (entry.body === 'suv' ? .027 : 0);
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

/** The light bar: a dark foot, a clear middle, blue ends. `BAR`: metres of it, and where along the roof it stands. */
export const BAR = { wide: 1.14, long: 0.3, high: 0.1, at: 0.5 };
function lightBar(f) {
  const y = f.top(f.bar) + 0.05, box = (w, h, l, x, up, shade) => { const g = new THREE.BoxGeometry(w, h, l).translate(x, y + up, (f.bar - 0.5) * f.L); g.deleteAttribute('uv'); g.setAttribute('dark', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(shade), 1)); return g; }, end = BAR.wide * 0.27;
  return [box(BAR.wide * 0.96, 0.035, BAR.long * 0.9, 0, 0, 1), box(0.04, 0.07, 0.1, -0.42, -0.04, 1), box(0.04, 0.07, 0.1, 0.42, -0.04, 1), box(BAR.wide - 2 * end, BAR.high * 0.85, BAR.long * 0.92, 0, 0.06, 2), ...[-1, 1].map((q) => box(end, BAR.high, BAR.long, q * (BAR.wide - end) / 2, 0.062, 4))];
}

/** Measures of a car that the skin, the picture and whoever drives it share; metres. */
export function frame(d) {
  const [L, W, H, base] = d.size, roof = line(d.roof), belt = line(d.belt), first = (L - base) * d.front;
  return { L, W, H, base, bar: d.barAt ?? BAR.at, axles: [first, first + base], arch: d.wheel + 0.036, track: W / 2 - 0.112, top: (s) => roof(s) * H, belt: (s) => belt(s) * H };
}

function skin(d) {
  const f = frame(d), { L, W, H, axles, arch } = f, floor = d.floor * H - .036, at = new Set();
  const [crown, hollow, haunch, lip, slope] = d.die;
  const sections = 42, arc = 18;
  for (let i = 0; i <= sections; i++) at.add(i / sections * L);
  for (const [s] of d.roof) at.add(s * L);
  for (const a of axles) for (let k = 0; k <= arc; k++) at.add(a - Math.cos(k / arc * Math.PI) * arch);
  const stations = [...at].sort((a, b) => a - b).filter((s, i, all) => !i || s - all[i - 1] > 0.003 || s === L);
  const half = (s) => {
    const n = clamp(s / .49), t = clamp((L - s) / .44);
    return W / 2 * mix(d.nose, .99, Math.sqrt(1 - (1 - n) ** 2)) * mix(d.tail, 1, Math.sqrt(1 - (1 - t) ** 2));
  };
  const under = [], shell = [];
  for (const s of stations) {
    const w = half(s), T = f.top(s / L), low = floor + 0.05 * (soft(0.35, 0, s) + soft(0.4, 0, L - s)), B = Math.min(f.belt(s / L), T - 0.03), g = T - B, high = clamp((g - 0.03) / 0.3);
    const a = axles.find((c) => Math.abs(s - c) <= arch+.00001), lift = a === undefined ? 0 : d.wheel + Math.sqrt(Math.max(0,arch * arch - (s - a) ** 2));
    const ends = .17 * (1-soft(0,.64,s)), back = .12 * (1-soft(0,.56,L-s));
    // Sweep the corners into the flanks, bow the screen, and tuck in the rocker panels.
    const bow = .085 * soft(.14,.26,s/L) * soft(.53,.38,s/L);
    const P = (x, y) => [x * w, y, s - L / 2 + (ends - back + bow * soft(B-.09,T,y)) * x * x];
    const up = (y) => Math.max(y, Math.min(lift, B - 0.05)), edge = 0.965 - (d.lean + slope - .36) * g / w - 0.1 * soft(0.72, 1, s / L);   // the cabin draws in towards the tail
    under.push([P(0, low), P(0.66, low), P(0.66, up(low)), P(0.93, up(low))]);
    const flare = (.023 + haunch*.0006*soft(.53,.73,s/L)) * Math.max(...axles.map(a => soft(arch + .29, .15, Math.abs(s - a))));
    const lower = (x, t) => {
      // Space the loops between arch and shoulder instead of collapsing
      // several quads onto the same vertex at the top of each wheel.
      const raised = mix(up(low), B, t), door = soft(axles[0]+arch-.13,axles[0]+arch+.39,s)*soft(axles[1]-arch+.16,axles[1]-arch-.5,s);
      const inset = door * hollow*.001 * soft(.14,.36,t)*soft(.77,.37,t);
      return P(x+flare*(1-.5*t)-inset, raised);
    };
    const hood = soft(.03,.12,s/L) * soft(.29,.215,s/L);
    shell.push([P(.93, up(low)), lower(.985,.045), lower(.99,.105), lower(.966,.18), lower(.978,.4), lower(.983,.64),
      lower(.986,.765), lower(1,.81), lower(.999,.84), P(.966 + flare*.4, B),
      P(mix(.94,.949,high), B + mix(g*.45,.022,high)), P(mix(.9,mix(.953,edge,.41),high), B + g*mix(.8,.48,high)),
      P(mix(.84,edge,high),T-mix(.006,.078,high)), P(mix(.75,edge-.024,high),T-mix(.001,.043,high)+hood*crown*.001),
      P(mix(.68,edge-.065,high),T-mix(0,.025,high)-hood*crown*.0004), P(mix(.57,edge-.16,high),T-.012*high), P(.31,T-.004*high), P(0,T+.003)]);
  }
  const strip = (rows) => {
    const n = rows[0].length, p = [], index = [], full = rows.map((r) => [...r.map(([x, y, z]) => [-x, y, z]), ...r.slice(0, -1).reverse()]);
    const m = full[0].length;
    for (const r of full) for (const v of r) p.push(...v);
    for (let i = 0; i + 1 < full.length; i++) for (let j = 0; j + 1 < m; j++) { const a = i * m + j, b = a + 1, c = a + m, e = c + 1; index.push(a, c, b, b, c, e); }
    return { p, index, m, n, rows: full.length };
  };
  const body = strip(shell);
  // the ends of nose and tail, bent like the sections beside them
  for (const [i, way] of [[0, 1], [stations.length - 1, -1]]) {
    const ring = shell[i], w = half(stations[i]), z = stations[i] - L / 2, bulge = way > 0 ? 0.17 : -0.12, from = body.p.length / 3, n = 15;
    for (const [x, y] of ring) for (let j = 0; j < n; j++) {
      const t = j / (n - 1) * 2 - 1, u = t * x;
      const recess = .04 * soft(.34,.26,y/H) + .018 * soft(.23,.16,y/H);
      body.p.push(u, y, z + bulge * (u / w) ** 2 + way * (1-t*t) * recess);
    }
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
    // The arch and roof stations are unevenly spaced. Differentiate along the
    // two section curves so the diagonal of each quad leaves no stripe in glass.
    if (!shade) {
      const { m, rows } = body, pos = g.attributes.position;
      const across = new THREE.Vector3(), along = new THREE.Vector3(), tmp = new THREE.Vector3();
      const span = (v, i, j) => v.fromBufferAttribute(pos,j).sub(tmp.fromBufferAttribute(pos,i));
      for (let row=1; row<rows-1; row++) for (let col=1; col<m-1; col++) {
        const i = row*m+col;
        if (pos.getY(i)<.72) continue;
        span(across,i-1,i+1);
        span(along,i-m,i+m).cross(across).normalize();
        g.attributes.normal.setXYZ(i,along.x,along.y,along.z);
      }
    }
    g.setAttribute('dark', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3).fill(shade), 1));
    return g;
  };
  const bar = d.equipment ? d.equipment(f) : d.bar ? lightBar(f) : [];
  // mirrors
  const s = d.panes[0][0] + 0.025, y = f.belt(s) + 0.078, mirrors = [-1, 1].flatMap((q) => {
    const part = (x, h, z, a, b, c, shade) => {
      const g = new THREE.SphereGeometry(1, 12, 6).scale(a, b, c).rotateY(-q * 0.24).translate(q * (W / 2 + x), y + h, (s - 0.5) * L + z);
      g.deleteAttribute('uv'); g.setAttribute('dark', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(shade), 1)); return g;
    };
    return [part(-0.02, -0.035, -0.025, 0.135, 0.03, 0.043, 1), part(0.082, 0, 0, 0.115, 0.069, 0.064, 1),
      part(0.082, 0.014, -0.012, 0.116, 0.063, 0.062, d.mirrors === 'paint' ? (d.livery ? 0.6 : 0.5) : 1), part(0.069, 0, 0.056, 0.097, 0.052, 0.014, 2)];
  });
  // Rolled roof extension, with a dark underside and a centre stop strip.
  const trim = (g, shade) => {
    g.deleteAttribute('uv');
    g.setAttribute('dark', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(shade),1));
    mirrors.push(g);
  };
  if (lip) {
    const [end, height] = d.profile.end, y = H*height, z = (end-.5)*L, reach = lip*.001;
    for (const [dy,shade] of [[-.028,1],[-.009,.5]]) {
      const g = new THREE.SphereGeometry(1,24,8).scale(.34*W,.026,reach+.055);
      const pos = g.attributes.position;
      for (let i=0;i<pos.count;i++) {
        const x = pos.getX(i)/(.34*W);
        pos.setY(i,pos.getY(i)-.065*x*x);
        pos.setZ(i,pos.getZ(i)-.055*x*x);
      }
      g.computeVertexNormals(); trim(g.translate(0,y+dy,z),shade);
    }
    trim(new THREE.BoxGeometry(.37,.017,.024).translate(0,y-.029,z+reach+.046),3);
  }
  if (d.guard) {
    const tube = (w, h, l, x, y, z) => trim(new THREE.BoxGeometry(w, h, l).translate(x, y, z - L / 2), 1);
    for (const y of [0.42, 0.98]) tube(1.42, 0.05, 0.05, 0, y, -0.16);
    for (const x of [-0.68, -0.34, 0, 0.34, 0.68]) tube(0.045, 0.6, 0.045, x, 0.7, -0.16);
    for (const q of [-1, 1]) { tube(0.05, 0.05, 0.4, q * 0.5, 0.45, 0.03); tube(0.34, 0.045, 0.045, q * 0.82, 0.5, -0.06); tube(0.34, 0.045, 0.045, q * 0.82, 0.86, -0.06); tube(0.045, 0.4, 0.045, q * 0.97, 0.68, 0); }
  }
  for (const q of [-1,1]) for (const door of d.doors.slice(1)) {
    const x = door*L-.138, y = f.belt(door)-.097;
    const swell = Math.max(...axles.map(a=>soft(arch+.29,.15,Math.abs(x-a))));
    trim(new THREE.SphereGeometry(1,12,6).scale(.026,.017,.094).translate(q*(half(x)+.013*swell),y,x-L/2),d.handles==='paint'?.5:1);
  }
  return mergeGeometries([make(body, 0), make(dark, 1), ...mirrors, ...bar]);
}

// ---------------------------------------------------------------- the picture
export const SPAN = 4.7;   // metres that the picture is wide, unless a body says more
const ROWS = { side: 0, top: 0.375, end: 0.585 };
export const GLYPHS = { at: 0.96, high: 0.04 }, SIGNS = '0123456789BCDFGHJKLMNPRSTVWXYZA';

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
const KINDS = { paint: ['#000000', 255], joint: ['#fbfbfb', 255], glass: ['#0b0f12', 90], frame: ['#08090a', 0], trim: ['#17181a', 0], mesh: ['#3b3e41', 0], wired: ['#31363c', 90], hole: ['#050506', 0], lamp: ['#c9d2d8', 90], bulb: ['#f7fafc', 90], red: ['#8e0d10', 90], amber: ['#b4560c', 90], chrome: ['#b9bdc1', 90], crease: ['#383838', 255], badge: ['#1d4f9e', 90], plate: ['#f1f1ec', 0], blue: ['#123a92', 0] };

Object.assign(KINDS, PAINTS, { ruby: ['#ff3124',90], lens: ['#536779',90] });
function pixels(d, wide) {
  const f = frame(d), { L, W, H, axles } = f, span = d.span ?? SPAN, u = span / SPAN, k = wide / span, sheets = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = c.height = wide; return c.getContext('2d', { willReadFrequently: true }); });
  sheets.forEach((c) => { c.lineJoin = c.lineCap = 'round'; });
  const both = (kind, run) => sheets.forEach((c, i) => { const [colour, what] = d.paints?.[kind] ?? KINDS[kind], v = i ? `rgb(${what},${what},${what})` : colour; c.fillStyle = c.strokeStyle = v; run(c); });
  both('paint', (c) => c.fillRect(0, 0, wide, wide));
  const view = (put) => ({
    fill: (kind, points, round = 0) => both(kind, (c) => { c.beginPath(); points.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...put(...p))); c.closePath(); c.fill(); if (round) { c.lineWidth = round * 2 * k; c.stroke(); } }),
    stroke: (kind, points, thick) => both(kind, (c) => { c.beginPath(); points.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...put(...p))); c.lineWidth = thick * k; c.stroke(); }),
    text: (kind, at, say, high) => both(kind, (c) => { const [x, y] = put(...at); c.font = `700 ${high * k * 1.35}px Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(say, x, y); }),
    inside: (points, draw) => { sheets.forEach((c) => { c.save(); c.beginPath(); points.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...put(...p))); c.clip(); }); draw(); sheets.forEach((c) => c.restore()); },
  });
  const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], row = (n) => n * wide;
  const side = view((s, y) => [s * k, row(ROWS.side) + (1.75 * u - y) * k]), top = view((s, x) => [s * k, row(ROWS.top) + x * k]);
  const ends = [0, 1].map((i) => view((x, y) => [((i ? x : -x) + (1 + i * 2.1) * u) * k, row(ROWS.end) + (1.75 * u - y) * k]));

  if (d.livery?.draw) d.livery.draw(f, { side, top, ends });
  else if (d.livery) patches(d, f, { side, top, ends });

  // side: the panes, in one dark band or each in its own frame
  const under = (s) => f.belt(s) + 0.022, over = (s) => Math.max(under(s) + 0.012, Math.min(f.top(s) - 0.08, (d.head ?? 2) * H)), walk = (a, b, fn, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const s = mix(a, b, i / n); return [s * L, fn(s)]; });
  const pane = ([a, b, t], out) => {
    const lift = b > .78 ? .065 : 0, right = b + out/L, left = a - out/L;
    return [...walk(left, right, s => under(s) + .008 - out + lift * soft(Math.max(left, right-.095),right,s)),
      ...walk(t + out/L, left, s => over(s) - .01 + out*.8 - .025 * soft(t-.045,t,s))];
  }, last = d.panes.at(-1);
  if (d.post === 'frame') side.fill('frame', pane([d.panes[0][0] - 0.012, last[1], last[2]], 0.02), 0.006); else for (const p of d.panes) side.fill('frame', pane(p, 0.02), 0.005);
  const pale = d.blind ? 'wired' : 'glass', wire = (v, x0, x1, y0, y1) => { for (let x = x0 - (y1 - y0); x < x1; x += 0.05) for (const w of [0, 1]) v.stroke('frame', [[x + (w ? y1 - y0 : 0), y0], [x + (w ? 0 : y1 - y0), y1]], 0.007); };
  for (const p of d.panes) { side.fill(pale, pane(p, 0), 0.005); if (d.blind) side.inside(pane(p, 0), () => wire(side, p[0] * L, p[1] * L, 0.4 * H, H)); }
  const kick = last[1] > .78 ? .065 : 0;
  if (!d.blind) side.stroke('chrome', walk(d.panes[0][0],last[1],s=>under(s)-.013+kick*soft(last[1]-.095,last[1],s)), .011);
  if (!d.blind) side.stroke('frame', walk(d.panes[0][0],last[1],s=>under(s)-.022+kick*soft(last[1]-.095,last[1],s)), .006);
  const sill = d.floor * H + 0.07;
  if (d.cladding) {
    side.fill('trim', box(0, 0, L, sill + d.cladding));
    for (const a of axles) side.fill('trim', Array.from({ length: 25 }, (_, i) => [a - Math.cos(i / 24 * Math.PI) * (f.arch + 0.055), d.wheel + Math.sin(i / 24 * Math.PI) * (f.arch + 0.055)]));
  }
  const clear = (s, y) => axles.every((a) => Math.hypot(s - a, y - d.wheel) > f.arch + 0.02 + (d.cladding ? 0.04 : 0));
  d.doors.forEach((s, i) => side.stroke('joint', Array.from({ length: 30 }, (_, j) => mix(sill, under(s), j / 29)).map((y) => [s * L + (i === 2 ? 0.05 * Math.sin(y * 3) : 0), y]).filter(([x, y]) => clear(x, y)), 0.006));
  side.stroke('joint', walk(d.doors[0], d.doors.at(-1), () => sill).filter(([x, y]) => clear(x, y)), 0.006);
  if (!d.livery) side.stroke('crease', walk(0.14, 0.9, (s) => f.belt(s) - 0.15), 0.014);
  const oval = (x,y,w,h) => Array.from({length:24},(_,i)=>[x+w*Math.cos(i*Math.PI/12),y+h*Math.sin(i*Math.PI/12)]);
  d.doors.slice(1).forEach(s => {
    const y = f.belt(s)-.097, x = s*L-.138;
    if (!d.livery) side.fill('crease',oval(x,y,.103,.043)); side.fill('joint',oval(x,y-.005,.078,.027));
    side.stroke(d.handles,[[x-.081,y],[x+.081,y]],.029);
    side.stroke('chrome',[[x-.078,y+.01],[x+.079,y+.01]],.007);
    side.stroke('joint',[[x+.048,y-.012],[x+.048,y+.013]],.005);
  });
  // lamps go round the corners
  for (const [at, way, lamp, kind] of [[0, 1, d.lamps, 'lamp'], [L, -1, d.tails, 'red']]) {
    const [, low, high] = lamp.shape, [far, y] = lamp.wrap, shape = [[at, low[1]*H], [at+way*far*.52, low[1]*H], [at+way*far,y*H], [at+way*far*.69,high[1]*H], [at, high[1]*H]];
    side.fill('frame', shape, 0.008); side.fill(kind, shape);
    side.stroke(way > 0 ? 'mesh' : 'amber', [shape[0], shape[1], shape[2]], 0.018);
    side.stroke(way > 0 ? 'bulb' : 'red', [shape[0], shape[1], shape[2]], .008);
  }

  // from above: the windscreen with its black edge, the joint of the bonnet, wipers
  const w0 = d.profile.cowl[0], w1 = d.screenEnd ?? d.profile.top[0], screen = inset => [[w0*L+inset,0],[w0*L+inset+.025,W*.23],[w0*L+inset+.09,W*.39-inset],[w1*L-inset-.04,W*.342-inset],[w1*L-inset,W*.305-inset],[w1*L-inset+.035,0]];
  top.fill('frame', screen(-0.012), 0.012); top.fill(pale, screen(0.035), 0.01); if (d.blind) top.inside(screen(0.035), () => wire(top, w0 * L, w1 * L, 0, W / 2));
  top.stroke('trim', [[w0*L+.06,.02],[w0*L+.09,W*.23],[w0*L+.14,W*.35]],.018);
  top.stroke('frame', [[w0*L+.018,W*.35],[w0*L+.09,W*.2]],.022);
  top.fill('frame',box(w1*L-.14,0,w1*L,.056),.018);
  top.stroke('crease',[[w1*L+.06,W*.327],[d.profile.end[0]*L,W*.302]],.014);
  top.stroke('joint', [[0.045 * L, 0], [0.05 * L, W * 0.3], [0.1 * L, W * 0.38], [w0 * L - 0.02, W * 0.41]], 0.006); top.stroke('joint', [[w0 * L - 0.02, 0], [w0 * L - 0.02, W * 0.41]], 0.006);

  // nose and tail
  ends.forEach((e, back) => {
    const half = W / 2;
    if (back && d.rearDoors) d.rearDoors(f, e);
    else if (back) {
      const y0 = (d.profile.glass[1] + 0.012) * H, y1 = (d.profile.end[1] - 0.035) * H;
      if (d.blind) { for (const q of [-1, 1]) { const at = box(q * half * 0.2, y0 + 0.06, q * half * 0.68, y0 + 0.6); e.fill('frame', at, 0.04); e.fill('wired', at, 0.01); } e.stroke('joint', [[0, 0.2 * H], [0, y1]], 0.01); }
      else { e.fill('frame', [[-half * 0.76, y0], [half * 0.76, y0], [half * 0.64, y1], [-half * 0.64, y1]], 0.02); e.fill('glass', [[-half * 0.73, y0 + 0.02], [half * 0.73, y0 + 0.02], [half * 0.61, y1 - 0.02], [-half * 0.61, y1 - 0.02]], 0.015); }
      if (!d.blind) e.stroke('trim', [[-0.02, y0 + 0.02], [half * 0.42, y0 + 0.05]], 0.014); e.fill('red', box(-0.16, y1 + 0.014, 0.16, y1 + 0.03));
      const low = (d.plate[1] > 0.44 ? 0.4 : 0.455) * H;
      e.stroke('joint', [[-half * 0.7, y0], [-half * 0.72, low], [half * 0.72, low], [half * 0.7, y0]], 0.006);
      e.fill('trim', box(-half * 0.95, 0, half * 0.95, H * (0.2 + d.cladding)), 0.01);
      for (const q of [-1, 1]) e.fill('red', box(q * half * 0.74, H * 0.265, q * half * 0.9, H * 0.29));
    } else if (d.cladding) e.fill('trim', box(-half, 0, half, H * (0.16 + d.cladding / 2)), 0.01);
    for (const q of [-1, 1]) {
      const m = (points) => points.map(([x, y]) => [x * q * half, y * H]), [a, b, c, g] = (back ? d.tails : d.lamps).shape, at = (u, v) => [mix(mix(a[0], b[0], u), mix(g[0], c[0], u), v), mix(mix(a[1], b[1], u), mix(g[1], c[1], u), v)];
      if (back) {
        e.fill('frame', m([a, b, c, g]), 0.01); e.fill('red', m([a, b, c, g]), 0.003);
        for(let j=0;j<14;j++) {
          const u = .09+.06*j;
          e.stroke('ruby',m([at(u,.54),at(u,.89)]),.009);
        }
        e.stroke('ruby',m([at(.07,.74),at(.68,.75),at(.94,.65)]),.024);
        e.fill('lamp', m([at(0.12, 0.2), at(0.6, 0.2), at(0.6, 0.42), at(0.15, 0.42)])); e.fill('amber', m([at(0.64, 0.2), at(0.9, 0.2), at(0.9, 0.42), at(0.64, 0.42)])); e.stroke('frame', m([at(0.03, 0.5), at(0.97, 0.5)]), 0.006);
      } else {
        e.fill('frame', m([a, b, c, g]), 0.012); e.fill('mesh', m([a, b, c, g]), 0.003);
        e.stroke('bulb', m([at(0.08, 0.54), at(0.13, 0.16), at(0.94, 0.12)]), 0.013);
        e.stroke('amber', m([at(0.88, 0.35), at(0.9, 0.8)]), 0.018);
        e.inside(m([a,b,c,g]),()=>{
          for (const [u,r] of [[.33,.047],[.66,.054]]) {
            const [x,y] = at(u,.55), ring = (scale,dy=0) => oval(x*q*half,y*H+dy,r*scale,r*scale*.9);
            e.fill('hole',ring(1.13)); e.fill('chrome',ring(.95)); e.fill('trim',ring(.79,.006));
            e.fill('lens',ring(.57)); e.fill('hole',ring(.36)); e.fill('bulb',ring(.17,.008));
          }
          e.stroke('bulb',m([at(.04,.77),at(.2,.88),at(.96,.93)]),.012);
        });
      }
    }
  });
  if (d.livery) onGlass(d, f, ends[1]);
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
  d.livery?.details?.(f, { side, top, ends });
  ends.forEach((e, back) => { const y = d.plate[back] * H; e.fill('trim', box(-0.265, y - 0.06, 0.265, y + 0.06)); e.fill('plate', box(-0.26, y - 0.055, 0.26, y + 0.055)); e.fill('blue', box(back ? -0.26 : 0.22, y - 0.055, back ? -0.22 : 0.26, y + 0.055)); });
  // the signs of the plates, in a row at the foot of the picture
  both('plate', (c) => c.fillRect(0, row(GLYPHS.at), wide, wide));
  both('trim', (c) => { c.font = `700 ${row(GLYPHS.high) * 1.02}px "DIN Condensed", "Arial Narrow", Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; [...SIGNS].forEach((g, i) => c.fillText(g, (i + 0.5) / SIGNS.length * wide, row(GLYPHS.at + GLYPHS.high * 0.55), wide / SIGNS.length * 0.86)); });
  const [a, b] = sheets.map((c) => c.getImageData(0, 0, wide, wide).data);
  for (let i = 0; i < a.length; i += 4) a[i + 3] = b[i];
  return new Uint8Array(a.buffer);
}

function picture(d, wide) {
  const t = new THREE.DataTexture(pixels(d, wide), wide, wide);
  Object.assign(t, { colorSpace: THREE.SRGBColorSpace, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true });
  if (!phone) releasePaint(t, () => pixels(d, wide));
  return shedTexture(t);
}

/** Smooth noise, 0 to 1, for scraped paint. */
export const GRAIN = `float grain(vec3 p) { vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        #define G(a,b,c) fract(sin(dot(i+vec3(a,b,c),vec3(127.1,311.7,74.7)))*43758.5453)
        return mix(mix(mix(G(0,0,0),G(1,0,0),f.x),mix(G(0,1,0),G(1,1,0),f.x),f.y),mix(mix(G(0,0,1),G(1,0,1),f.x),mix(G(0,1,1),G(1,1,1),f.x),f.y),f.z); }`;
/** What a shiny thing mirrors where the street has no picture of its own: ground, houses, sky. */
export const AROUND = 'vec3 around(vec3 r) { return r.y < 0. ? mix(vec3(.30, .28, .25), vec3(.12, .11, .10), min(1., -r.y * 2.)) : mix(mix(vec3(.42, .37, .31), vec3(.80, .86, .92), smoothstep(.10, .34, r.y)), vec3(.30, .47, .76), smoothstep(.3, 1., r.y)); }';
/** Paint, glass and plastic in one; which of them, the picture says. The four views meet where the skin turns. */
function coat(d, map, code, reflection = { value: null }, words = null) {
  const f = frame(d), m = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0 });
  m.userData.cityReflection = reflection; m.userData.door = gateUniforms();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.userData.door); s.uniforms.cityReflection = reflection; if (words) Object.assign(s.uniforms, { words: { value: words }, ink: { value: inks(d.livery) } });
    s.uniforms.arch = { value: new THREE.Vector4(...f.axles, d.wheel, f.arch) };
    Object.assign(s.uniforms, { sheet: { value: map }, size: { value: new THREE.Vector3(f.L, f.W, d.span ?? SPAN) }, screen: { value: new THREE.Vector2(d.profile.cowl[0] * f.L, d.profile.top[0] * f.L) }, plates: { value: new THREE.Vector3(d.plate[0] * f.H, d.plate[1] * f.H, f.H * 0.52) }, own: { value: code || new THREE.Vector2() } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float dark; varying float vDark; varying vec3 vOn, vOut; flat varying vec2 vCode; uniform vec2 own;\n#ifdef DENTED\nattribute vec3 rest, out3; attribute float hurt; varying float vHurt;\n#endif\n#ifdef USE_INSTANCING\nattribute vec2 code;\n#endif').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDark = dark; vOn = position; vOut = normal; vCode = own;\n#ifdef USE_INSTANCING\nvCode = code;\n#endif\n#ifdef DENTED\nvOn = rest; vOut = out3; vHurt = hurt;\n#endif');
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRay;').replace('#include <project_vertex>', `#include <project_vertex>
      mat4 carView = modelViewMatrix;
      #ifdef USE_INSTANCING
        carView *= instanceMatrix;
      #endif
      vRay = mvPosition.xyz * mat3(carView);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRay;
      uniform samplerCube cityReflection;
      uniform vec4 arch;${words ? ' uniform sampler2D words; uniform vec3 ink[4];' : ''}
      uniform sampler2D sheet; uniform vec3 size; uniform vec2 screen; uniform vec3 plates; flat varying vec2 vCode; varying float vDark; varying vec3 vOn, vOut;
      vec4 look; float glass, dull;
      #ifdef DENTED
      varying float vHurt; ${GATE}
      ${GRAIN}
      #endif
      // Two rows seen through tinted panes. Project onto the seat backs from the eye,
      // keeping parallax without sorting transparent instances or drawing another mesh.
      float cushion(vec2 p, vec2 halfSize) {
        vec2 q = abs(p) - halfSize + .045;
        return 1. - smoothstep(.04, .052, length(max(q, 0.)));
      }
      vec3 cabin(vec3 p, vec3 ray) {
        float h = plates.z / .52;
        vec3 col = vec3(.039,.065,.076) * smoothstep(.64,.84,p.y/h);
        for(int i=0;i<2;i++) {
          float z = (i==0 ? .035 : .235) * size.x;
          float t = (z-p.z)/(abs(ray.z)<.001 ? .001 : ray.z);
          vec2 uv = p.xy + ray.xy*t;
          uv.x = abs(uv.x)-size.y*.224;
          uv.y -= h*(i==0 ? .83 : .79);
          float seat = max(cushion(uv,vec2(.116,.088)),cushion(uv+vec2(0.,.36),vec2(.21-.1*uv.y,.24)));
          seat=max(seat,step(abs(abs(uv.x)-.064),.006)*step(abs(uv.y+.105),.03));
          if(t>0. && t<size.x) col = mix(col,vec3(.005,.008,.013)+.018*smoothstep(.04,.115,abs(uv.x))+.025*smoothstep(.045,.09,uv.y),seat);
        }
        float dash = (-.11*size.x-p.z)/ray.z;
        vec2 wheel = p.xy + ray.xy*dash + vec2(size.y*.225,-h*.632);
        if(dash>0. && dash<size.x && (abs(length(wheel)-.177)<.018 || length(wheel)<.064 || (abs(wheel.y)<.018 && abs(wheel.x)<.17))) col=vec3(.004);
        float mirror = (-.18*size.x-p.z)/ray.z;
        vec2 mount = p.xy + ray.xy*mirror - vec2(0.,h*.869);
        if(mirror>0. && mirror<size.x) col=mix(col,vec3(.006),max(cushion(mount,vec2(.123,.045)),step(abs(mount.x),.012)*step(.0,mount.y)*step(mount.y,.08)));
        return col;
      }
      ${AROUND}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      #ifdef DENTED
      if (gate.w > .5 && gated(vOn) == (gate.w < 1.5)) discard;
      #endif
      {
        vec3 n = normalize(vOut), a = abs(n); float s = vOn.z + size.x * .5, up = 1.75 / ${SPAN} - vOn.y / size.z;
        vec2 u = vec2(s / size.z, up);
        bool pane = s > screen.x - .03 && s < screen.y + .03 && n.y > .3 && a.x < .62;
        float tip = s < size.x * .09 || s > size.x * .8 ? 2.6 : 1.;   // lamps and the rear pane lean far back
        bool low = tip > 2. && vOn.y < plates.z;   // ledges of the bumpers
        if (pane || (!low && a.y > a.z * tip && a.y > a.x)) u = vec2(s / size.z, ${ROWS.top} + abs(vOn.x) / size.z);
        else if (a.z > a.x * .8 || (low && a.y > a.x)) u = vec2((n.z < 0. ? -vOn.x : vOn.x) / size.z + (n.z < 0. ? 1. : 3.1) / ${SPAN}, ${ROWS.end} + up);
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
        if (vDark > 3.5) look = vec4(.012,.07,.42,.35); else if (vDark > 2.5) look = vec4(.51,.005,.008,.35); else if (vDark > 1.5) look = vec4(.22,.31,.38,.35); else if (vDark > .75) look = vec4(.009, .01, .012, 0.); else if (vDark > .25) look = vec4(0., 0., 0., 1.);
        ${d.trimShader ?? ''}
        float paint = smoothstep(.62, .92, look.a); glass = smoothstep(.12, .33, look.a) * (1. - paint); dull = 1. - paint - glass;
        diffuseColor.rgb = mix(look.rgb, (1. - look.rgb) * diffuseColor.rgb, paint);${words ? READ : ''}
        #ifdef DENTED
        { // paint scraped to the metal, panes crazed white, lamps out
          float worn = smoothstep(.3, .75, vHurt * (.45 + .9 * grain(vOn * vec3(9., 26., 9.)))) , star = step(.5, fract(grain(vOn * 34.) * 5.));
          vec3 bare = paint > .5 ? mix(vec3(.05), vec3(.19, .19, .2), star) : dot(look.rgb, vec3(1.)) > .3 ? vec3(.03) : mix(vec3(.12, .15, .16), vec3(.42, .47, .48), star);
          diffuseColor.rgb = mix(diffuseColor.rgb, bare, worn * mix(.9, .7, paint)); float lost = glass * worn * .85; glass -= lost; dull += lost;
        }
        #endif
        float distanceToAxle = min(abs(s-arch.x),abs(s-arch.y));
        float well = length(vec2(distanceToAxle,max(0.,vOn.y-arch.z)))-arch.w;
        diffuseColor.rgb *= mix(.5,1.,smoothstep(.15,.55,vOn.y)) * mix(.35,1.,smoothstep(-.01,.024,well));
      }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(.235, .11, glass), .8, dull);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = .19 * (1.-glass-dull);')
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      { // clear lacquer and glass mirror the sky and the street
        vec3 v = normalize(vViewPosition), r = inverseTransformDirection(reflect(-v, normal), viewMatrix); float edge = pow(1. - saturate(dot(normal, v)), 5.);
        float pane = glass * (1.-smoothstep(.006,.026,look.g)) * step(plates.z*1.14,vOn.y) * (1.-step(.04,look.r));
        if(pane>.05 && vViewPosition.z<36.) {
          totalEmissiveRadiance += cabin(vOn,normalize(vRay))*pane*(1.-smoothstep(24.,36.,vViewPosition.z));
        }
        vec3 city = textureCube(cityReflection, r).rgb;
        vec3 probe = mix(around(r), city, .86 * step(.0001,dot(city,city)));
        float red = smoothstep(.06,.14,look.r-look.g)*glass;
        totalEmissiveRadiance += probe * (1. - dull) * mix(.052, .65, edge) * (1. + glass * .25) * (1.-.7*red);
        totalEmissiveRadiance += look.rgb*red*.33;
      }`);
  };
  m.customProgramCacheKey = () => (words ? 'car with words' : 'car') + (d.trimShader ?? '');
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
  const o = RIMS[name], rim = r * (o.cover ? .625 : .697), k = r / 0.31, parts = [], put = (g, shade) => { const h = g.index ? g.toNonIndexed() : g; h.deleteAttribute('uv'); h.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(h.attributes.position.count * 3).fill(shade), 3)); parts.push(h); };
  const turned = (points, n = 30) => new THREE.LatheGeometry(points.map(([a, x]) => new THREE.Vector2(a, x * k)), n).rotateZ(-Math.PI / 2);
  put(turned([[rim,-.095],[r-.02*k,-.1],[r,-.075],[r,.075],[r-.015*k,.095],[r-.044*k,.103],[rim+.01*k,.099],[rim,.088]]), .014);
  put(turned([[rim,.09],[rim-.006*k,.094],[rim-.012*k,.092]]),.55);
  put(turned([[rim-.012*k,.092],[rim-.019*k,.063],[rim-.019*k,-.08]]),.047);
  put(o.cover ? turned([[rim - 0.02 * k, 0.045], [0.001, 0.05]]) : new THREE.CylinderGeometry(rim * 0.72, rim * 0.72, 0.02 * k, 28).rotateZ(Math.PI / 2).translate(-0.02 * k, 0, 0), o.cover ? 0.1 : o.back || 0.07);
  put(turned([[0.06 * k, 0.02], [0.055 * k, 0.074], [0.03 * k, 0.085], [0.001, 0.085]], 20), o.tone);
  put(turned([[0.026 * k, 0.086], [0.001, 0.086]], 12), 0.028);
  for (let i = 0; i < 5; i++) put(new THREE.CircleGeometry(.008 * k, 6).rotateY(Math.PI / 2).translate(.084 * k, .041 * k, 0).rotateX(i * Math.PI * .4), .024);
  for (let i = 0; i < o.spokes; i++) for (const q of o.pair ? [-0.5, 0.5] : [0]) {
    const g = new THREE.BoxGeometry(0.028 * k, rim - 0.05 * k, k).translate(0.052 * k, rim / 2 + 0.01 * k, 0), p = g.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const far = p.getY(j) > rim*.5 ? 1 : 0, outer = p.getX(j)>.052*k;
      p.setZ(j,p.getZ(j)*o.thick[far]*(outer ? .72 : 1.04)+q*(o.pair||0)*k*(far?1.38:.48)+far*.017*k);
      p.setX(j,p.getX(j)+far*.018*k);
    }
    g.computeVertexNormals(); put(g.rotateX(i / o.spokes * 2 * Math.PI), o.tone);
  }
  return tight(mergeGeometries(parts));
}
export function wheelMaterial() {
  const material = new THREE.MeshStandardMaterial({ vertexColors:true });
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wheelPoint;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nwheelPoint = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wheelPoint;')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float alloy = step(.12,diffuseColor.r);
        roughnessFactor = mix(.76,.27,alloy);
        if(diffuseColor.r < .02 && vViewPosition.z < 15.) {
          float phase = atan(wheelPoint.y,wheelPoint.z)*42.;
          float x = wheelPoint.x / length(wheelPoint.yz);
          float tread = step(.82,sin(phase+abs(x)*16.)) + step(.86,cos(x*48.));
          diffuseColor.rgb *= 1.-.45*tread*(1.-smoothstep(.21,.29,abs(x)));
        }`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = alloy*.53;');
  };
  return material;
}

/** Both front wheels turn about the same point on the extended rear axle. */
export function steeringHub(k, q) {
  const hub = new THREE.Group();
  hub.updateMatrix = function () {
    const t = Math.tan(this.rotation.y);
    this.matrix.makeRotationY(Math.atan2(t, 1 + q * k.track * t / k.base)).setPosition(this.position);
    this.matrixWorldNeedsUpdate = true;
  };
  return hub;
}

const tight = (g) => { tighten(g); return g; };
/** Metres to which the near and the light version of a car are seen, by the rule of docs/game_ready.md, and how much further it keeps one that it wears. */
export const LEVELS = { to: [15, 39], back: 2 };
/** Near, light and far bodies: some 3 mm, 2 cm and 5 cm from the full one, which is for cars with a skin of their own: driven, dented, with an open door. */
const bodies = (body, d) => { const views = viewsOf(body, d); return [[4000, 0.01, 0.05, 0.1], [1350, 0.06, 0.2, 0.1], [1200, 0.1, 0.2, 0.1]].map(([n, error, turn, keep]) => lighter(body, n, error, [['normal', turn], ['dark', 1], [views, keep]])); };
/** From which of the views of the picture `coat` takes each point: side, top or ends. A lighter skin whose normals take another one there shows roof where a window was. */
function viewsOf({ attributes: { position: p, normal: n } }, d) {
  const { L, H } = frame(d), from = d.profile.cowl[0] * L - 0.03, to = d.profile.top[0] * L + 0.03, out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i)), s = p.getZ(i) + L / 2, pane = s > from && s < to && n.getY(i) > 0.3 && x < 0.62, tip = s < L * 0.09 || s > L * 0.8 ? 2.6 : 1, low = tip > 2 && p.getY(i) < H * 0.52;
    out[i * 3 + (pane || (!low && y > z * tip && y > x) ? 1 : z > x * 0.8 || (low && y > x) ? 2 : 0)] = 1;
  }
  return new THREE.BufferAttribute(out, 3);
}
/** A wheel in full and for the same three distances. */
export const wheels = (name) => { const full = wheel(1, name); return [full, ...[[780, 0.02, 0.06], [220, 0.1, 0.05], [90, 0.3, 0.02]].map(([n, error, turn]) => lighter(full, n, error, [['normal', turn], ['color', 0.3]]))]; };
/** The full body of a kind of car and its levels. */
export function shapes(entry) { const d = describe(entry), body = tight(skin(d)); return [body, ...bodies(body, d)]; }
/** The same as plain lists, for a worker (cars_worker.js); the levels share the points of the body. */
export const packShapes = ([body, ...levels]) => ({ points: Object.entries(body.attributes).map(([name, a]) => [name, a.array, a.itemSize]), lists: [body, ...levels].map((g) => g.index.array) });
export function openShapes({ points, lists }) {
  const own = points.map(([name, list, size]) => [name, new THREE.BufferAttribute(list, size)]);
  return lists.map((list) => { const g = new THREE.BufferGeometry(); for (const [name, a] of own) g.setAttribute(name, a); g.setIndex(new THREE.BufferAttribute(list, 1)); return g; });
}
/** Wait for `tightReady` and `lighterReady` before. All that is needed to draw one kind of car any number of times. `wide`: pixels of its picture; `made`: its shapes, if somebody has them. */
/** Where the indicator sits at one end: on the skin, in the outer part of the lamp: [x, y, z] of the right side. */
function corner(p, { shape, wrap: [, high] }, end, { W, H, L }) {
  const x = W / 2 * (shape[0][0] * 0.4 + shape[1][0] * 0.6), y = (high + shape[1][1]) / 2 * H; let z = end * L / 2, least = Infinity;
  for (let i = 0; i < p.count; i++) if (p.getZ(i) * end > L * 0.3 && p.getZ(i) * end <= L / 2 + 0.01) {   // not on a bull bar
      const d = Math.hypot(p.getX(i) - x, p.getY(i) - y) - p.getZ(i) * end * 0.15; if (d < least) { least = d; z = p.getZ(i); } }
  return [x, y, z + end * 0.02];
}
export function kind(entry, wide = phone ? 512 : 1024, made = shapes(entry)) {
  const d = describe(entry), f = frame(d), map = picture(d, wide);
  const [body, ...levels] = made;
  const words = d.livery ? letters(d, f) : null; if (words && !phone) releasePaint(words, () => letters(d, f).image.data);
  const material = coat(d, map, undefined, undefined, words);
  const corners = { front: corner(levels[0].attributes.position, d.lamps, -1, f), rear: corner(levels[0].attributes.position, d.tails, 1, f) };
  return { ...f, corners, doors: d.doors, sill: d.floor * f.H + 0.07, lit: !!d.bar, radius: d.wheel, rim: d.rim, body, levels, map, material, alone: (code) => coat(d, map, code, material.userData.cityReflection, words) };
}
