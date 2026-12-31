import * as THREE from 'three';
import { random } from './buildings.js';
import { phone } from '../engine/lean.js';
import { packed, packsPictures } from '../engine/pictures.js';

const WIDE = 4096, TALL = 4096, GAP = 6, SCALE = phone ? 0.5 : 1;
const SANS = 'Avenir, Helvetica, sans-serif', FAT = '"Arial Black", "Avenir Next", Impact, sans-serif', THIN = '"Avenir Next Condensed", "Arial Narrow", sans-serif', HAND = 'hand';

/** Letters as a spray can draws them: strokes in a box one wide and one tall, y downwards. */
const SPRAY = {
  A: [[0, 1, 0.25, 0.4, 0.5, 0, 0.7, 0.5, 1, 1], [0.1, 0.68, 0.9, 0.6]], B: [[0.1, 1, 0.1, 0.5, 0.15, 0, 0.8, 0.05, 0.7, 0.45, 0.2, 0.5, 0.95, 0.55, 0.8, 1, 0, 0.95]], C: [[0.95, 0.15, 0.4, -0.05, 0, 0.5, 0.35, 1.05, 1, 0.85]],
  E: [[0.95, 0.05, 0.1, 0.1, 0.15, 0.5, 0.75, 0.45, 0.15, 0.5, 0, 0.95, 1, 0.9]], G: [[0.95, 0.12, 0.3, -0.05, 0, 0.6, 0.4, 1.05, 0.9, 0.9, 0.95, 0.5, 0.5, 0.55]], H: [[0.1, 0, 0.05, 1], [0.05, 0.55, 0.95, 0.45], [0.95, 0, 0.9, 1.05]],
  I: [[0.5, 0, 0.42, 1]], K: [[0.15, 0, 0.05, 1.05], [1, -0.05, 0.12, 0.55, 1.05, 1.1]], L: [[0.2, 0, 0.05, 0.95, 1, 0.9]], M: [[0, 1.05, 0.15, 0, 0.5, 0.7, 0.9, -0.05, 1, 1]], N: [[0, 1, 0.12, 0, 0.8, 1, 1, -0.1]],
  O: [[0.5, 0, 0, 0.3, 0.1, 0.95, 0.8, 1, 1, 0.35, 0.5, 0, 0.35, 0.05]], P: [[0.1, 1.1, 0.15, 0, 0.95, 0.05, 0.85, 0.55, 0.15, 0.6]], R: [[0.05, 1.05, 0.15, 0, 0.95, 0.05, 0.8, 0.5, 0.2, 0.55, 0.6, 0.7, 1.1, 1.1]], S: [[1, 0.05, 0.2, 0, 0.1, 0.4, 0.95, 0.55, 0.85, 1.05, 0, 0.95]],
  T: [[0, 0.05, 1, 0], [0.5, 0, 0.42, 1.05]], U: [[0.05, 0, 0.05, 0.95, 0.85, 1, 0.95, 0]], W: [[0, 0, 0.2, 1, 0.5, 0.3, 0.75, 1, 1.05, -0.1]], Z: [[0.05, 0.05, 1, 0, 0, 0.95, 1.05, 0.95]], 0: [[0.5, 0, 0, 0.3, 0.2, 1, 0.9, 0.9, 0.9, 0.2, 0.5, 0], [0.15, 0.95, 0.9, 0.05]], 1: [[0.2, 0.25, 0.55, 0, 0.45, 1.05]], 3: [[0.1, 0.05, 0.95, 0.05, 0.45, 0.45, 1, 0.7, 0.6, 1.05, 0, 0.95]], 8: [[0.9, 0.1, 0.1, 0.1, 0.9, 0.8, 0.3, 1.05, 0.1, 0.75, 0.95, 0.15]],
  '.': [[0.4, 0.95, 0.5, 1]], ':': [[0.4, 0.3, 0.5, 0.35], [0.4, 0.7, 0.5, 0.75]], ')': [[0.2, 0, 0.8, 0.5, 0.2, 1]], '?': [[0.1, 0.2, 0.6, 0, 0.8, 0.35, 0.4, 0.7]],
};

/** Parts of the traffic signs. */
const BLUE = '#2c63ac', RED = '#bc2019', SNOW = '#f2f2ee', INK = '#1c1c1e';
const parking = (b, words, foot = 1, x = 0.5, y = 0.46) => { b.box(0, 0, 1, foot, '#e8ecec'); b.box(0.03, 0.03 * foot, 0.97, 0.97 * foot, BLUE); b.text('P', x, y * foot, 0.74 * foot, SNOW, { weight: 700 }); if (words) b.text(words, 0.7, 0.86 * foot, (words.length > 1 ? 0.12 : 0.24) * foot, SNOW, { weight: 700, wide: 0.46 }); };
const board = (b, words) => { b.box(0, 0.74, 1, 1, INK); b.box(0.015, 0.752, 0.985, 0.988, '#e6e4dc'); words.forEach((t, i) => b.text(t, 0.5, 0.87 + (i - (words.length - 1) / 2) * 0.075, words.length > 1 ? 0.07 : 0.15, INK, { weight: 700, wide: 0.88 })); };
const warning = (b, y0, y1) => { const d = y1 - y0; b.shape([[0.5, y0], [0.94, y1], [0.06, y1]], RED); b.shape([[0.5, y0 + d * 0.22], [0.8, y1 - d * 0.1], [0.2, y1 - d * 0.1]], SNOW); };
const arrow = (b, x, from, to, c, thick) => { const s = Math.sign(to - from); b.shape([[x - thick / 2, from], [x + thick / 2, from], [x + thick / 2, to - s * 0.18], [x - thick / 2, to - s * 0.18]], c); b.shape([[x - thick * 1.5, to - s * 0.2], [x + thick * 1.5, to - s * 0.2], [x, to]], c); };
const ban = (b) => { b.box(0, 0, 1, 1, RED); b.dot(0.5, 0.5, 0.38, 0.38, BLUE); b.line([[0.22, 0.22], [0.5, 0.5], [0.78, 0.78]], RED, 0.1); };
const person = (b, x, y, tall) => { const at = (u, v) => [x + u * tall * 0.67, y + v * tall]; b.dot(x, y - tall * 0.02, tall * 0.1, tall * 0.1, SNOW); b.line([at(0, 0.14), at(0, 0.3), at(0, 0.5)], SNOW, tall * 0.17); b.line([at(0, 0.5), at(-0.08, 0.75), at(-0.18, 1)], SNOW, tall * 0.09); b.line([at(0, 0.5), at(0.1, 0.75), at(0.16, 1)], SNOW, tall * 0.09); b.line([at(-0.24, 0.45), at(0, 0.16), at(0.24, 0.42)], SNOW, tall * 0.07); };
const blue = (b) => { b.box(0, 0, 1, 1, SNOW); b.dot(0.5, 0.5, 0.475, 0.475, BLUE); };
const ring = (b) => { b.box(0, 0, 1, 1, RED); b.dot(0.5, 0.5, 0.38, 0.38, SNOW); };
const sideways = (b, y, from, to, c, thick) => { const s = Math.sign(to - from); b.shape([[from, y - thick / 2], [from, y + thick / 2], [to - s * 0.18, y + thick / 2], [to - s * 0.18, y - thick / 2]], c); b.shape([[to - s * 0.2, y - thick * 1.5], [to - s * 0.2, y + thick * 1.5], [to, y]], c); };
/** Up from the foot and round to one side: s 1 to the right, -1 to the left. */
const bent = (b, s) => { b.line([[0.5 - s * 0.14, 0.78], [0.5 - s * 0.14, 0.42], [0.5 - s * 0.14, 0.38], [0.5 + s * 0.12, 0.38]], SNOW, 0.09); b.shape([[0.5 + s * 0.1, 0.22], [0.5 + s * 0.32, 0.38], [0.5 + s * 0.1, 0.54]], SNOW); };
const danger = (b) => { b.box(0, 0, 1, 1, RED); b.shape([[0.5, 0.2], [0.84, 0.86], [0.16, 0.86]], SNOW); };
const walker = (b, x, y, d) => { const at = (u, v) => [x + u * d, y + v * d]; b.dot(x, y - d * 0.05, d * 0.12, d * 0.12, INK); b.line([at(0, 0.1), at(0, 0.3), at(0, 0.5)], INK, d * 0.16); b.line([at(0, 0.5), at(-0.12, 0.75), at(-0.2, 1)], INK, d * 0.1); b.line([at(0, 0.5), at(0.1, 0.75), at(0.2, 1)], INK, d * 0.1); };
const eight = (e) => { const c = 0.293; return [[c, e], [1 - c, e], [1 - e, c], [1 - e, 1 - c], [1 - c, 1 - e], [c, 1 - e], [e, 1 - c], [e, c]]; };

/** Draws in shares of the sheet: x and y from 0 to 1, y downwards, sizes in shares of its height. */
class Brush {
  constructor(k, w, h, seed) { Object.assign(this, { k, w, h, rnd: random(seed) }); }
  box(x0, y0, x1, y1, c) { this.k.fillStyle = c; this.k.fillRect(x0 * this.w, y0 * this.h, (x1 - x0) * this.w, (y1 - y0) * this.h); }
  fade(x0, y0, x1, y1, ...c) { const g = this.k.createLinearGradient(0, y0 * this.h, 0, y1 * this.h); c.forEach((q, i) => g.addColorStop(i / (c.length - 1), q)); this.box(x0, y0, x1, y1, g); }
  dot(x, y, rx, ry, c, turn = 0) { const { k } = this; k.fillStyle = c; k.beginPath(); k.ellipse(x * this.w, y * this.h, rx * this.h, ry * this.h, turn, 0, 7); k.fill(); }
  shape(p, c) { const { k } = this; k.fillStyle = c; k.beginPath(); p.forEach(([x, y], i) => k[i ? 'lineTo' : 'moveTo'](x * this.w, y * this.h)); k.fill(); }
  line(p, c, thick, closed = false) {
    const { k, w, h } = this;
    k.strokeStyle = c; k.lineWidth = thick * h; k.lineCap = k.lineJoin = 'round'; k.beginPath(); k.moveTo(p[0][0] * w, p[0][1] * h);
    for (let i = 1; i < p.length - 1; i++) k.quadraticCurveTo(p[i][0] * w, p[i][1] * h, (p[i][0] + p[i + 1][0]) / 2 * w, (p[i][1] + p[i + 1][1]) / 2 * h);
    k.lineTo(p.at(-1)[0] * w, p.at(-1)[1] * h);
    if (closed) k.closePath();
    k.stroke();
  }
  /** Words with their middle at x, y; `wide` is the most they may take of the width. */
  text(words, x, y, size, c, o = {}) {
    if (o.font === HAND) { this.spray(words, x, y, size, c, o); return; }
    this.type(words, x, y, size, c, o);
  }
  /** A tag by hand: every letter a little off, joined with a soft edge like paint. */
  spray(words, x, y, size, c, { wide = 0.94, turn = 0, weight = 600 } = {}) {
    const { k, w, h, rnd } = this, list = [...words.toUpperCase()], tall = size * h * 0.72, step = Math.min(tall * 0.85, wide * w / list.length), thick = tall * (weight > 500 ? 0.13 : 0.08);
    k.save(); k.translate(x * w, y * h); k.rotate(turn); k.lineCap = k.lineJoin = 'round';
    for (const [t, a] of [[thick * 1.7, 0.25], [thick, 1]]) {
      k.strokeStyle = c; k.lineWidth = t; k.globalAlpha = a;
      list.forEach((q, i) => {
        const l = step * 0.98, x0 = (i - list.length / 2) * step, y0 = -tall / 2 + tall * 0.13 * Math.sin(i * 2.3 + size * 40), g = 1 + 0.16 * Math.sin(i * 1.7 + x * 9);
        for (const p of SPRAY[q] || []) {
          const P = Array.from({ length: p.length / 2 }, (_, j) => [x0 + p[j * 2] * l, y0 + p[j * 2 + 1] * tall * g]);
          k.beginPath(); k.moveTo(...P[0]);
          for (let j = 1; j < P.length - 1; j++) k.quadraticCurveTo(...P[j], (P[j][0] + P[j + 1][0]) / 2, (P[j][1] + P[j + 1][1]) / 2);
          k.lineTo(...P.at(-1)); k.stroke();
        }
      });
    }
    if (rnd() < 0.6) { k.beginPath(); k.moveTo(-list.length * step * 0.45, tall * 0.72); k.quadraticCurveTo(0, tall * 0.55, list.length * step * 0.5, tall * 0.66); k.stroke(); }
    k.restore();
  }
  /** Fat letters given as outlines, with rims from the widest to the narrowest. */
  slabs(list, fill, rims) {
    const { k, w, h } = this, trace = (p) => { k.beginPath(); p.forEach(([x, y], i) => k[i ? 'lineTo' : 'moveTo'](x * w, y * h)); k.closePath(); };
    k.lineJoin = 'round';
    for (const [c, t] of rims) for (const p of list) { trace(p); k.strokeStyle = c; k.lineWidth = t * h; k.stroke(); }
    for (const p of list) { trace(p); k.fillStyle = fill; k.fill(); }
  }
  type(words, x, y, size, c, { font = SANS, weight = 600, wide = 0.94, align = 'center', turn = 0, edge, thick = 0.2, stretch = 1, slant = 0 } = {}) {
    const { k, w, h } = this, px = size * h;
    k.save(); k.font = `${weight} ${px}px ${font}`; k.textAlign = align; k.textBaseline = 'middle'; k.lineJoin = 'round';
    k.translate(x * w, y * h); k.rotate(turn); k.transform(1, 0, slant, stretch, 0, 0);
    const fit = Math.min(1, wide * w / k.measureText(words).width); k.scale(fit, fit);
    if (edge) for (const [q, t] of Array.isArray(edge) ? edge : [[edge, thick]]) { k.strokeStyle = q; k.lineWidth = t * px; k.strokeText(words, 0, 0); }
    if (c) { k.fillStyle = c; k.fillText(words, 0, 0); }
    k.restore();
  }
  lines(list, x, y, step, size, c, o) { list.forEach((q, i) => this.text(q, x, y + i * step, size, c, o)); }
  /** Rows of small print. */
  print(x0, y0, x1, y1, n, c) { for (let i = 0; i < n; i++) { const y = y0 + (y1 - y0) * (i + 0.2) / n; this.box(x0, y, x0 + (x1 - x0) * (0.55 + 0.45 * this.rnd()), y + (y1 - y0) / n * 0.42, c); } }
  loops(x0, y0, x1, y1, c, thick, n = 9) { this.line(Array.from({ length: n * 2 }, (_, i) => [x0 + (x1 - x0) * (i / n / 2 + 0.12 * (this.rnd() - 0.5)), i % 2 ? y0 + (y1 - y0) * 0.35 * this.rnd() : y1 - (y1 - y0) * 0.35 * this.rnd()]), c, thick); }
  laths(tall, strong = 0.16) { const n = Math.round(this.h / tall); for (let i = 0; i < n; i++) { this.box(0, i / n, 1, (i + 0.22) / n, `rgba(0,0,0,${strong})`); this.box(0, (i + 0.35) / n, 1, (i + 0.6) / n, `rgba(255,255,255,${strong * 0.5})`); } }
}

const hue = (r, low = 40, wide = 190) => `rgb(${[0, 1, 2].map(() => Math.round(low + wide * r())).join()})`;
const DULL = ['#b04a3e', '#c9a04c', '#3f6c98', '#d6d0c2', '#33393f', '#7f9a98', '#b07c50', '#6a5262', '#cfc7b6', '#5f7560', '#a8646c', '#dcd8cc'];
const COVERS = ['#c8322b', '#e2b22e', '#2d5f9e', '#e9e4d8', '#1f2a35', '#58a5a0', '#d9762c', '#7b3a68', '#efe9dc', '#3f7a45', '#d4486b', '#f2f0ea'];

/** A magazine or a book seen from the front. */
function cover(b, x0, y0, x1, y1) {
  const { rnd } = b, w = x1 - x0, h = y1 - y0, c = DULL[Math.floor(rnd() * DULL.length)], ink = rnd() < 0.6 ? '#ece6da' : '#2c2a28', spot = DULL[Math.floor(rnd() * DULL.length)];
  b.fade(x0, y0, x1, y1, c, rnd() < 0.5 ? c : spot);
  if (rnd() < 0.6) b.box(x0 + w * 0.12, y0 + h * 0.34, x0 + w * (0.6 + 0.3 * rnd()), y1 - h * (0.08 + 0.2 * rnd()), spot);
  else b.dot(x0 + w * 0.5, y0 + h * 0.66, w * b.w / b.h * 0.26, h * 0.24, spot);
  b.box(x0 + w * 0.08, y0 + h * 0.07, x0 + w * (0.55 + 0.4 * rnd()), y0 + h * 0.19, ink); b.box(x0 + w * 0.08, y0 + h * 0.24, x0 + w * (0.3 + 0.4 * rnd()), y0 + h * 0.28, ink);
}

/** Shelves full of covers behind glass; `rows` boards, pale at the back. */
function shelves(b, { rows = 6, top = 0.12, wide = 0.1, back = '#b9beb6', board = '#d8d9d2', full = 1 } = {}) {
  b.box(0, 0, 1, 1, back);
  for (let r = 0; r < rows; r++) {
    const y1 = top + (1 - top) * (r + 1) / rows, tall = (1 - top) / rows;
    b.box(0, y1 - tall * 0.62, 1, y1 - tall * 0.12, 'rgba(30,34,36,.4)');
    for (let x = 0.03; x < 0.94;) { const w = wide * (0.7 + 0.6 * b.rnd()); if (b.rnd() < full) cover(b, x, y1 - tall * (0.7 + 0.2 * b.rnd()), Math.min(0.97, x + w), y1 - tall * 0.12); x += w * 1.02; }
    b.box(0, y1 - tall * 0.12, 1, y1 - tall * 0.03, board);
  }
}

/** A big piece in fat letters with an outline, on whatever is there. */
const piece = (b, words, x, y, size, fill, edges, o = {}) => b.text(words, x, y, size, fill, { font: FAT, weight: 900, edge: edges, ...o });

function ovo(ground, shape) {
  return (b) => {
    b.fade(0, 0, 1, 1, ...ground); shape(b);
    b.text('CIRQUE DU SOLEIL', 0.5, 0.115, 0.034, '#f3efe6', { weight: 500, wide: 0.82 });
    // The three letters, with the feelers of an insect on the V
    const T = 0.0115, c = '#f7f4ec';
    for (const x of [0.25, 0.75]) { b.k.strokeStyle = c; b.k.lineWidth = T * b.h; b.k.beginPath(); b.k.ellipse(x * b.w, 0.262 * b.h, 0.15 * b.w, 0.036 * b.h, 0, 0, 7); b.k.stroke(); }
    b.line([[0.1, 0.152], [0.3, 0.17], [0.4, 0.22], [0.5, 0.3]], c, T); b.line([[0.9, 0.152], [0.7, 0.17], [0.6, 0.22], [0.5, 0.3]], c, T);
    b.text('18–21 DIC', 0.5, 0.715, 0.05, c, { wide: 0.76 }); b.text('TARRAGONA', 0.5, 0.762, 0.05, c, { wide: 0.88 }); b.text('TARRACO ARENA', 0.5, 0.805, 0.03, c, { weight: 500, wide: 0.7 });
    b.text('CIRQUEDUSOLEIL.COM', 0.5, 0.905, 0.016, c, { wide: 0.6 });
    b.box(0.13, 0.925, 0.87, 0.95, c); b.text('TICKETS.TARRACOARENA.COM', 0.5, 0.938, 0.016, '#26282a', { wide: 0.66 });
  };
}
const figure = (skin, x, y, s) => (b) => { b.dot(x, y, 0.05 * s, 0.062 * s, skin, 0.5); b.dot(x + 0.03, y - 0.09 * s, 0.027 * s, 0.032 * s, skin); b.line([[x, y], [x - 0.3 * s, y + 0.05 * s], [x - 0.22 * s, y + 0.15 * s]], skin, 0.026 * s); b.line([[x, y], [x + 0.32 * s, y + 0.01], [x + 0.3 * s, y - 0.12 * s]], skin, 0.024 * s); };

const fascia = (b, left) => {
  b.box(0, 0, 1, 1, '#22383a'); b.dot(0.02, 0.6, 0.9, 0.9, '#1b2c2e'); b.box(0.55, 0, 1, 1, '#1e4648');
  const words = (x, list) => b.lines(list, x, 0.24, 0.27, 0.2, '#b9c2bd', { align: 'left', weight: 600, wide: 0.1 });
  b.text('roslena', left ? 0.2 : 0.34, 0.5, 0.86, '#d9d5cc', { font: 'Futura, "Avenir Next", sans-serif', weight: 700, wide: 0.34 });
  words(0.8, ['PREMSA', 'PRENSA', 'PRENTSA']); words(0.905, ['PRESS', 'PRESSE', 'ПРЕССА']);
};

/** A sheet of a poster panel: a ground, and a black foot with the mark of the town. */
const foot = (b) => { b.box(0, 0.955, 1, 1, '#17181a'); b.text('Tarragona', 0.17, 0.978, 0.022, '#e8e6e0', { wide: 0.24 }); for (let i = 0; i < 6; i++) b.box(0.66 + i * 0.05, 0.968, 0.695 + i * 0.05, 0.988, '#d9d7d2'); };
const back = (tone, draw) => (b) => { b.box(0, 0, 1, 1, tone); for (let i = 0; i < 60; i++) { const x = b.rnd(); b.box(x, 0, x + 0.01, 1, `rgba(${b.rnd() < 0.5 ? '0,0,0' : '255,255,255'},.035)`); } draw?.(b); };
const flower = (b, x, y, r, c, n = 14) => { for (let i = 0; i < n; i++) { const a = b.rnd() * 7, d = Math.sqrt(b.rnd()) * r; b.dot(x + Math.cos(a) * d * b.h / b.w, y + Math.sin(a) * d, r * 0.34, r * 0.3, c[i % c.length], a); } };
const leaf = (b, x, y, len, turn, c, wide = 0.22) => { const { k, w, h } = b; k.save(); k.translate(x * w, y * h); k.rotate(turn); k.fillStyle = c; k.beginPath(); k.moveTo(0, 0); k.quadraticCurveTo(len * h * 0.5, -len * h * wide, len * h, 0); k.quadraticCurveTo(len * h * 0.5, len * h * wide, 0, 0); k.fill(); k.restore(); };
/** The town from the air: houses under a pale sky, the sea at the back. */
const skyline = (b, y) => {
  b.fade(0, 0, 1, y, '#7f9cc0', '#c9d3dc'); b.box(0.35, y - 0.045, 1, y + 0.02, '#4f7fae'); b.fade(0, y, 1, 1, '#a98d70', '#5c5748', '#4a4c3c');
  for (let i = 0; i < 520; i++) { const q = b.rnd(), v = y + (1 - y) * q ** 1.5, s = 0.012 + 0.05 * (v - y), x = b.rnd(); b.box(x, v - s * (0.5 + b.rnd()), x + s * b.h / b.w, v, ['#d8b48a', '#c98f5c', '#e3d5bf', '#8d7a66', '#4c5a3c', '#5d6a45', '#b9a58c'][Math.floor(b.rnd() * 7)]); }
};

// name: metres wide and tall, pixels a metre, what is painted on it
const SHEETS = {
  white: [0.1, 0.1, 160, (b) => b.box(0, 0, 1, 1, '#fff')],
  // ------------------------------------------------ the newspaper kiosk
  ovo_green: [0.56, 2.2, 260, ovo(['#2c3b2c', '#4a5a30', '#1c211d', '#17191a'], (b) => { leaf(b, 0.05, 0.36, 0.2, 0.5, '#6f8a3c'); b.dot(0.75, 0.46, 0.05, 0.085, '#d8326e', 0.4); b.dot(0.76, 0.46, 0.016, 0.03, '#f3d04a', 0.4); figure('#d9552a', 0.42, 0.5, 1)(b); })],
  ovo_orange: [0.52, 2.2, 260, ovo(['#3c4a26', '#d99a35', '#e8a63c', '#e0503f', '#d8413c'], (b) => { b.dot(0.2, 0.42, 0.13, 0.1, '#efb84e'); figure('#8a4a1e', 0.55, 0.45, 1.1)(b); b.line([[0.3, 0.68], [0.45, 0.56], [0.6, 0.48]], '#6d7a2c', 0.02); })],
  ovo_red: [0.52, 2.2, 260, ovo(['#e0525c', '#d7343c', '#c22a2c', '#6e1a1c', '#4a1416'], (b) => { b.dot(0.3, 0.56, 0.16, 0.09, '#b01f24'); figure('#d8c4c0', 0.5, 0.48, 1)(b); })],
  ovo_violet: [0.52, 2.2, 260, ovo(['#3a3596', '#4a3fa8', '#33307c', '#262457'], (b) => { b.dot(0.4, 0.55, 0.16, 0.12, '#5a4cc0'); figure('#b9c0e0', 0.56, 0.48, 0.95)(b); })],
  fascia_w: [4.45, 0.3, 230, (b) => fascia(b, true)],
  fascia_s: [4.2, 0.3, 230, (b) => fascia(b, false)],
  door: [0.84, 2.4, 260, (b) => {
    b.box(0, 0, 1, 1, '#2c3a38'); b.box(0.02, 0.01, 0.98, 0.99, '#34423f');
    const w = 'rgba(222,222,216,.82)', dim = 'rgba(190,192,188,.55)', o = { font: HAND, weight: 700 };
    b.text('S', 0.5, 0.2, 0.17, w, { ...o, slant: -0.3 }); b.text('Glow', 0.78, 0.17, 0.05, '#5d9fc0', { ...o, turn: 0.5 }); b.loops(0.08, 0.2, 0.45, 0.28, dim, 0.008, 5);
    b.text('GICKO', 0.52, 0.36, 0.15, w, { ...o, turn: -0.06, wide: 0.86 }); b.text('etc…', 0.5, 0.49, 0.12, dim, { ...o, wide: 0.7 });
    b.text('SIGAR', 0.52, 0.7, 0.16, dim, { ...o, turn: -0.1, wide: 0.86 }); b.text('SAINT', 0.5, 0.885, 0.1, '#ecebe4', { ...o, wide: 0.72 });
    b.box(0.72, 0.045, 0.92, 0.1, '#cfc8bb'); b.box(0.74, 0.053, 0.9, 0.066, '#b8483a');
  }],
  cases: [4.4, 2.2, 230, (b) => { shelves(b, { rows: 6, top: 0.14, wide: 0.038, back: '#9da7a2', board: '#c3c8c2' }); b.fade(0, 0, 1, 1, 'rgba(190,205,200,.35)', 'rgba(150,170,165,.08)', 'rgba(60,70,70,.15)'); }],
  leaf: [0.76, 2.2, 230, (b) => { shelves(b, { rows: 4, top: 0.26, wide: 0.42, back: '#8d9490', board: '#5d6462' }); b.box(0.05, 0.03, 0.95, 0.2, '#aab0a8'); }],
  zk: [3, 2.4, 260, (b) => {
    b.box(0, 0, 1, 1, '#33403e'); for (let i = 0; i < 26; i++) b.dot(b.rnd(), b.rnd(), 0.05 + 0.1 * b.rnd(), 0.05 + 0.08 * b.rnd(), 'rgba(80,92,92,.1)');
    b.text('KRAK 33', 0.5, 0.065, 0.055, 'rgba(180,186,184,.5)', { font: THIN, wide: 0.4 });
    for (const [x, y] of [[0.08, 0.36], [0.13, 0.43], [0.09, 0.52], [0.14, 0.78], [0.08, 0.86], [0.42, 0.14], [0.5, 0.1], [0.92, 0.3]]) { b.dot(x, y, 0.036, 0.036, '#4f9cae'); b.dot(x + 0.008, y - 0.012, 0.012, 0.012, '#bfe0e4'); }
    const Z = [[0.235, 0.27], [0.5, 0.235], [0.53, 0.4], [0.43, 0.52], [0.4, 0.58], [0.43, 0.57], [0.435, 0.51], [0.47, 0.51], [0.475, 0.6], [0.51, 0.6], [0.505, 0.75], [0.44, 0.8], [0.42, 0.72], [0.37, 0.82], [0.13, 0.79], [0.17, 0.64], [0.33, 0.46], [0.36, 0.4], [0.24, 0.44]];
    const Q = [[0.52, 0.24], [0.64, 0.22], [0.635, 0.4], [0.7, 0.22], [0.82, 0.27], [0.79, 0.4], [0.735, 0.49], [0.83, 0.56], [0.84, 0.7], [0.89, 0.73], [0.74, 0.8], [0.72, 0.66], [0.65, 0.6], [0.65, 0.77], [0.53, 0.8], [0.55, 0.5]];
    b.slabs([Z, Q], '#86b9c4', [['#c9bd98', 0.085], ['#15191b', 0.05]]); b.k.lineWidth = 0.012 * b.h; b.line([[0.27, 0.31], [0.38, 0.29], [0.47, 0.29]], '#cfe2e2', 0.012); b.line([[0.56, 0.28], [0.57, 0.4], [0.585, 0.5]], '#cfe2e2', 0.012);
    b.k.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 26; i++) b.dot(0.24 + 0.5 * b.rnd(), 0.34 + 0.4 * b.rnd(), 0.014, 0.014, 'rgba(70,150,175,.6)'); b.k.globalCompositeOperation = 'source-over';
    b.text('RIP', 0.9, 0.12, 0.13, '#d6d8d2', { font: HAND, turn: -0.06, wide: 0.17 }); b.text('CNB', 0.09, 0.16, 0.1, '#c9cdc8', { font: HAND, turn: -0.4, wide: 0.15 }); b.text('ER', 0.78, 0.19, 0.12, '#cfd6cf', { font: HAND, turn: -0.3, edge: '#6b8f98', thick: 0.12 });
    b.loops(0.02, 0.6, 0.14, 0.72, '#5f8f88', 0.008, 4); b.loops(0.03, 0.56, 0.13, 0.63, '#cfd4cc', 0.006, 4);
  }],
  locker: [1.29, 2, 240, (b) => {
    b.box(0, 0, 1, 1, '#1f2526'); b.box(0.02, 0.02, 0.98, 0.98, '#262d2e'); b.box(0.12, 0.06, 0.4, 0.16, '#3a4142');
    b.dot(0.55, 0.42, 0.27, 0.32, '#15181a', 0.2); b.dot(0.55, 0.42, 0.25, 0.295, '#d5d8d6', 0.2);
    for (let i = 0; i < 24; i++) b.box(0.25, 0.16 + i * 0.022, 0.85, 0.165 + i * 0.022, 'rgba(120,130,135,.35)');
    b.slabs([[[0.36, 0.2], [0.72, 0.2], [0.72, 0.3], [0.6, 0.31], [0.6, 0.44], [0.47, 0.44], [0.47, 0.31], [0.36, 0.32]], [[0.42, 0.44], [0.74, 0.43], [0.76, 0.5], [0.54, 0.52], [0.54, 0.57], [0.77, 0.56], [0.72, 0.65], [0.44, 0.64]]], '#dfe2e0', [['#1b1e20', 0.05]]); b.text('MA', 0.56, 0.7, 0.1, '#17191b', { font: HAND, turn: -0.2, wide: 0.4 });
    b.text('130', 0.3, 0.88, 0.12, '#dfe2df', { font: HAND, wide: 0.3 }); b.box(0.55, 0.78, 0.95, 0.96, 'rgba(150,80,60,.45)');
  }],
  locker_side: [0.5, 2, 200, (b) => { b.box(0, 0, 1, 1, '#1d2324'); b.loops(0.1, 0.3, 0.9, 0.4, '#4a93a8', 0.01, 4); b.loops(0.1, 0.42, 0.8, 0.48, '#4a93a8', 0.008, 4); }],
  inside: [3.9, 2.2, 230, (b) => {   // the shop seen from the walk, left is the wall of books
    b.box(0, 0, 1, 1, '#2a2422');
    for (let r = 0; r < 7; r++) { const y = 0.16 + r * 0.115; for (let x = 0.01; x < 0.33;) { const w = 0.006 + 0.008 * b.rnd(); b.box(x, y - 0.075 - 0.015 * b.rnd(), x + w * 0.85, y + 0.012, DULL[Math.floor(b.rnd() * 12)]); x += w; } b.box(0, y + 0.012, 0.34, y + 0.026, '#4a3f36'); }
    for (let i = 0; i < 230; i++) { const x = 0.37 + 0.6 * b.rnd(), y = 0.1 + 0.62 * b.rnd(); cover(b, x, y, x + 0.016 + 0.02 * b.rnd(), y + 0.04 + 0.03 * b.rnd()); }
    b.box(0.3, 0.0, 1, 0.08, '#17393c'); b.text('papereria · alimentació', 0.66, 0.042, 0.05, '#c9d2cc', { wide: 0.5 });
    b.fade(0, 0, 1, 1, 'rgba(20,16,14,.15)', 'rgba(20,16,14,.35)', 'rgba(16,14,13,.8)');
  }],
  rack: [0.8, 1.6, 230, (b) => { b.box(0, 0, 1, 1, '#9da3a0'); for (let r = 0; r < 7; r++) for (let c = 0; c < 4; c++) cover(b, 0.03 + c * 0.24, 0.15 + r * 0.12, 0.25 + c * 0.24, 0.255 + r * 0.12); b.box(0, 0, 1, 0.13, '#17393c'); b.text('roslena', 0.5, 0.065, 0.08, '#d9d5cc', { font: 'Futura, sans-serif', wide: 0.7 }); }],
  counter: [1.3, 0.8, 200, (b) => { b.box(0, 0, 1, 1, '#d9cfae'); b.box(0.04, 0.12, 0.96, 0.16, '#a89f80'); b.box(0.04, 0.6, 0.96, 0.63, '#a89f80'); b.box(0.42, 0.7, 0.58, 0.75, '#2c2a26'); }],
  papers: [1.3, 0.7, 200, (b) => { b.box(0, 0, 1, 1, '#c9c0a0'); for (let i = 0; i < 6; i++) { const x = 0.03 + (i % 3) * 0.32, y = 0.06 + Math.floor(i / 3) * 0.47; b.box(x, y, x + 0.29, y + 0.42, '#ece9e0'); b.box(x + 0.02, y + 0.04, x + 0.2, y + 0.1, '#35332f'); b.box(x + 0.03, y + 0.15, x + 0.16, y + 0.32, hue(b.rnd, 80, 120)); b.print(x + 0.18, y + 0.14, x + 0.28, y + 0.38, 6, '#8d8a84'); } }],

  // ------------------------------------------------ the kiosk of the florist
  bouquets: [4.1, 1.35, 230, (b) => {
    b.box(0, 0, 1, 1, '#e9e8e2');
    for (const [x, c] of [[0.13, ['#e8a9ae', '#d98a94', '#f0d3d0']], [0.375, ['#c98a90', '#e6b8b8', '#b9707c']], [0.625, ['#e9dfc0', '#dfe3cf', '#c5cfae', '#efe4d6']], [0.875, ['#d995a5', '#eec6c6', '#c87088']]]) { for (let i = 0; i < 7; i++) leaf(b, x, 0.42, 0.2, i * 0.9, '#8ea47c', 0.12); flower(b, x, 0.4, x === 0.625 ? 0.17 : 0.12, c, 26); }
    for (const x of [0.25, 0.5, 0.75]) b.box(x - 0.006, 0, x + 0.006, 1, '#b5b4ae');
  }],
  florist: [4.2, 0.42, 230, (b) => { b.box(0, 0, 1, 1, '#a5a49e'); b.box(0, 0.86, 1, 1, '#c9c8c2'); b.text('FLORES  CARRIÓ  FLORES', 0.5, 0.45, 0.62, '#d3d1c8', { font: FAT, weight: 700, wide: 0.92, edge: '#8f8e88', thick: 0.06 }); }],
  buckets: [1, 0.5, 200, (b) => { b.box(0, 0, 1, 1, '#2a2e2a'); for (const x of [0.25, 0.68]) { flower(b, x, 0.28, 0.17, ['#4c6a3a', '#6d8a4a', '#d8d2c4']); b.shape([[x - 0.12, 0.4], [x + 0.12, 0.4], [x + 0.09, 0.95], [x - 0.09, 0.95]], '#8d918c'); } }],
  rose: [0.74, 1.35, 260, (b) => {
    const g = '#d9b25a'; b.box(0, 0, 1, 1, '#1d2230'); b.text('FLORS', 0.5, 0.075, 0.07, g, { font: 'Georgia, serif', wide: 0.5 }); b.box(0.12, 0.13, 0.88, 0.25, g); b.text('Carrió', 0.5, 0.19, 0.12, '#1d2230', { font: 'Georgia, serif', weight: 700, wide: 0.66 });
    for (let i = 0; i < 5; i++) b.dot(0.5 + 0.12 * Math.cos(i * 1.26), 0.46 + 0.07 * Math.sin(i * 1.26), 0.075, 0.07, g); for (const r of [0.09, 0.06, 0.03]) b.line(Array.from({ length: 14 }, (_, i) => [0.5 + r * 1.7 * Math.cos(i / 2), 0.45 + r * Math.sin(i / 2)]), '#1d2230', 0.007);
    b.line([[0.5, 0.56], [0.52, 0.75], [0.48, 0.96]], g, 0.014); leaf(b, 0.51, 0.76, 0.17, -0.7, g); leaf(b, 0.5, 0.82, 0.17, 3.7, g);
  }],
  service: [0.74, 0.6, 230, (b) => { b.box(0, 0, 1, 1, '#1d2230'); b.lines(['· Servicio a domicilio', '· Eventos florales', '· Condolencias', '· Tu floral personalizado'], 0.5, 0.2, 0.2, 0.11, '#d9b25a', { font: 'Georgia, serif', wide: 0.84 }); }],
  plants_a: [0.88, 1.3, 230, (b) => { b.fade(0, 0, 1, 1, '#59605a', '#3a3f3a'); b.box(0, 0.5, 1, 0.52, '#b9bab4'); for (const [x, y] of [[0.2, 0.5], [0.55, 0.5], [0.82, 0.5], [0.25, 0.97], [0.6, 0.97], [0.85, 0.97]]) { for (let i = 0; i < 8; i++) leaf(b, x, y - 0.1, 0.13 + 0.1 * b.rnd(), -0.4 - 2.4 * b.rnd(), ['#4f7a3c', '#6c9a4a', '#39592f', '#c8452f'][i % 4], 0.14); b.box(x - 0.08, y - 0.12, x + 0.08, y, ['#d9dccf', '#a8c95a', '#c9583a', '#8f9a98'][Math.floor(b.rnd() * 4)]); } }],
  plants_b: [0.88, 1.3, 230, (b) => { b.fade(0, 0, 1, 1, '#6a645c', '#4a4038'); for (let i = 0; i < 16; i++) leaf(b, b.rnd(), 0.5, 0.3, -0.6 - 2 * b.rnd(), ['#4f7a3c', '#2f4a2c', '#b8402f'][i % 3], 0.12); b.box(0.28, 0.3, 0.72, 0.62, '#dcd9c8'); b.fade(0, 0.66, 1, 1, '#c22418', '#8e1610'); for (const [x, y] of [[0.3, 0.84], [0.75, 0.88]]) for (const r of [0.14, 0.1, 0.06, 0.03]) b.dot(x + r * 0.3, y, r * 1.5, r, r === 0.1 || r === 0.03 ? '#7e120e' : '#e0402c', 0.3); }],

  // ------------------------------------------------ the green kiosk, shut
  dena: [2.75, 2.2, 220, (b) => {
    b.box(0, 0, 1, 1, '#1f5744'); b.loops(0.2, 0.08, 0.8, 0.2, '#a89a34', 0.022, 5);
    piece(b, 'DENA', 0.5, 0.41, 0.5, '#8f7cb4', [['#eceae6', 0.34], ['#17151b', 0.25]], { wide: 0.8, slant: -0.08 });
    for (let i = 0; i < 13; i++) b.dot(0.16 + 0.68 * b.rnd(), 0.28 + 0.26 * b.rnd(), 0.018, 0.026, '#b8424a'); b.text('BEUO', 0.27, 0.75, 0.18, '#7db3ae', { font: HAND, weight: 400, wide: 0.36 }); b.text('ARC', 0.7, 0.72, 0.1, '#9a3a3c', { font: HAND, weight: 400 }); b.laths(16);
  }],
  silver: [2.55, 2.2, 220, (b) => {
    b.box(0, 0, 1, 1, '#1f5744'); for (let i = 0; i < 30; i++) b.dot(0.05 + 0.9 * b.rnd(), 0.05 + 0.2 * b.rnd(), 0.05, 0.035, '#a8332c'); b.box(0.03, 0.22, 0.97, 0.78, '#b4b8b6'); b.dot(0.06, 0.82, 0.05, 0.12, '#b83a30');
    piece(b, 'YHIDE', 0.5, 0.5, 0.56, '#c8cbc9', [['#17191a', 0.2]], { font: THIN, wide: 0.9, slant: -0.1 }); b.box(0, 0.86, 1, 0.93, 'rgba(120,175,175,.6)'); b.laths(16);
  }],
  bubbles: [2.75, 2.2, 220, (b) => {
    b.box(0, 0, 1, 1, '#a9afae'); for (let i = 0; i < 24; i++) b.dot(b.rnd(), b.rnd(), 0.07, 0.05, 'rgba(84,140,190,.55)'); b.box(0, 0, 0.05, 1, '#2f6f9c'); b.loops(0.2, 0.02, 0.8, 0.17, '#3a3e40', 0.02, 7);
    piece(b, 'NOPE', 0.52, 0.52, 0.52, '#b9bfbe', [['#34393b', 0.13]], { font: '"Arial Rounded MT Bold", "Arial Black", sans-serif', wide: 0.84 }); b.dot(0.14, 0.62, 0.09, 0.08, '#9fb04a'); b.laths(16);
  }],
  tags: [2.55, 2.2, 160, (b) => { b.box(0, 0, 1, 1, '#1f5744'); b.loops(0.15, 0.3, 0.85, 0.6, '#c9ccc4', 0.03, 6); b.laths(16); }],

  // ------------------------------------------------ the tourist office
  legion: [3.95, 2.35, 190, (b) => {
    b.box(0, 0, 1, 1, '#c5d8d4'); b.box(0.005, 0.24, 0.55, 0.9, '#5d4a34');
    for (let i = 0; i < 150; i++) leaf(b, 0.55 * b.rnd(), 0.24 + 0.24 * b.rnd(), 0.08, b.rnd() * 7, ['#6d6a44', '#8a8458', '#4a4a30'][i % 3]);
    for (let i = 0; i < 60; i++) { const x = 0.22 + 0.3 * b.rnd(), y = 0.45 + 0.35 * b.rnd(); b.dot(x, y, 0.035, 0.045, ['#8a3a28', '#6d4a30', '#b98a60', '#3d3026'][i % 4]); }
    b.dot(0.12, 0.55, 0.11, 0.17, '#a8744e'); b.dot(0.11, 0.43, 0.15, 0.1, '#a8925c'); b.box(0.035, 0.44, 0.2, 0.47, '#6d5a34'); b.dot(0.06, 0.6, 0.06, 0.12, '#8d7a4c'); b.dot(0.12, 0.86, 0.2, 0.13, '#8a2f22');
    b.box(0.56, 0.3, 0.995, 0.88, '#6a4438'); for (let i = 0; i < 900; i++) { const y = 0.5 + 0.38 * b.rnd(); b.dot(0.56 + 0.43 * b.rnd(), y, 0.008, 0.009, ['#a8443a', '#d8c0a8', '#5a3a34', '#8a6a5a'][i % 4]); }
    for (let i = 0; i < 9; i++) b.box(0.775 - 0.014 * (i > 5 ? 1.4 : 1), 0.3 + i * 0.03, 0.775 + 0.014 * (i > 5 ? 1.4 : 1), 0.33 + i * 0.03, i % 2 ? '#b9433a' : '#d9b9a0'); b.dot(0.69, 0.27, 0.14, 0.1, '#c5d8d4');
    b.box(0, 0.88, 1, 1, '#b5cfca'); b.box(0.552, 0, 0.556, 1, '#8fa09c'); b.text('TARRAGONA', 0.3, 0.17, 0.16, '#6a4a3a', { font: FAT, weight: 900, wide: 0.44 }); b.text('Història Viva', 0.63, 0.31, 0.11, '#eef2ee', { font: THIN, weight: 800, wide: 0.27 }); b.text('Tarragona', 0.14, 0.94, 0.045, '#4a5a58', { wide: 0.2 }); b.text('Tarragonaturisme', 0.85, 0.94, 0.035, '#4a5a58', { wide: 0.2 });
  }],
  blue: [0.75, 2.4, 160, (b) => { b.fade(0, 0, 1, 1, '#6aa6d0', '#1f6aac', '#1a5f9e'); b.text('PATRONAT MUNICIPAL DE TURISME DE TARRAGONA', 0.72, 0.5, 0.055, 'rgba(20,60,110,.3)', { turn: -Math.PI / 2, wide: 3 }); }],
  town: [3.55, 2.45, 200, (b) => { skyline(b, 0.4); b.dot(0.36, 0.84, 0.15, 0.05, '#9a9080'); b.dot(0.36, 0.84, 0.06, 0.02, '#6a6a50'); b.box(0, 0, 1, 0.115, '#e9ebe8'); b.text('Tarragona', 0.15, 0.045, 0.055, '#2a2c30', { wide: 0.2 }); b.text('Història Viva', 0.13, 0.088, 0.028, '#5a5c60', { wide: 0.2 }); b.text('tarragonaturisme.cat', 0.7, 0.06, 0.04, '#3a3c40', { wide: 0.26 }); b.line([[0.02, 0.07], [0.045, 0.045], [0.07, 0.03]], '#d98a3a', 0.02); }],
  castle: [1, 2.1, 200, (b) => { skyline(b, 0.34); b.box(0.15, 0.62, 0.8, 0.98, '#b9824e'); b.box(0.5, 0.5, 0.85, 0.98, '#c9955c'); b.box(0.55, 0.44, 0.62, 0.52, '#b9824e'); for (let i = 0; i < 40; i++) b.box(0.15 + 0.6 * b.rnd(), 0.64 + 0.32 * b.rnd(), 0.2 + 0.6 * b.rnd(), 0.65 + 0.32 * b.rnd(), 'rgba(110,70,40,.12)'); b.box(0.16, 0.4, 0.42, 0.47, '#e8e8e0'); b.box(0.47, 0.4, 0.7, 0.47, '#e8e8e0'); }],
  shore: [3.8, 2.4, 170, (b) => { b.fade(0, 0, 1, 1, '#3f86b8', '#8fb4b4', '#7d7c4a', '#4a4a30', '#2c2e28'); for (let i = 0; i < 90; i++) b.dot(b.rnd(), 0.3 + 0.35 * b.rnd() ** 2, 0.05, 0.04, ['#7f8a3c', '#a8a050', '#5d6a30'][i % 3]); b.dot(0.62, 0.62, 0.5, 0.07, '#5aa0b8'); for (let i = 0; i < 12; i++) b.dot(b.rnd(), 0.8 + 0.2 * b.rnd(), 0.2, 0.08, i % 3 ? '#23251f' : '#b9a24a'); }],
  mast: [0.3, 3.55, 230, (b) => { b.box(0, 0, 1, 1, '#2f6fa8'); b.text('PATRONAT MUNICIPAL DE TURISME DE TARRAGONA', 0.5, 0.5, 0.05, '#cfe0ec', { turn: -Math.PI / 2, wide: 11 }); }],

  // ------------------------------------------------ cabinets and signs
  ...Object.fromEntries(Object.entries({
    // from the left: arrow, signs, words; `right` when the arrow stands at the right end
    renfe: [['↑', '#e8a336'], ['train'], ['RENFE']], forum: [['→', '#d8584a'], ['arch'], ['fòrum romà'], true], andreas: [['→', '#e8a336'], ['bed'], ['ANDREAS ***', 'APARTMENTS'], true],
    lauria: [['←', '#e8a336'], ['bed'], ['***HOTEL', 'LAURIA']], balco: [['←', '#e8a336', '#f6f1e2'], ['P'], ['Balcó', 'del Mediterrani']], express: [['↑', '#f2ecda'], ['H', 'bed'], ['Catalunya Express', '★★']],
  }).map(([name, [[arrow, ground, ink = '#1d1d1f'], signs, words, right]]) => [`way_${name}`, [1.72, 0.28, 250, (b) => {
    b.box(0, 0, 1, 1, '#2a2927'); b.box(0.007, 0.045, 0.993, 0.955, '#f2ecda');
    const W = 0.115, at = (i) => (right ? 0.98 - W * (i + 1) - 0.006 * i : 0.02 + (W + 0.006) * i), art = {
      train: (x) => { b.box(x + 0.035, 0.26, x + 0.08, 0.66, '#1d1d1f'); b.box(x + 0.042, 0.33, x + 0.073, 0.47, '#f2ecda'); b.line([[x + 0.03, 0.8], [x + 0.045, 0.7]], '#1d1d1f', 0.04); b.line([[x + 0.085, 0.8], [x + 0.07, 0.7]], '#1d1d1f', 0.04); },
      bed: (x) => { b.box(x + 0.02, 0.3, x + 0.027, 0.74, '#1d1d1f'); b.box(x + 0.02, 0.56, x + 0.097, 0.65, '#1d1d1f'); b.box(x + 0.09, 0.48, x + 0.097, 0.74, '#1d1d1f'); b.box(x + 0.034, 0.44, x + 0.085, 0.54, '#1d1d1f'); },
      arch: (x) => { b.box(x + 0.025, 0.32, x + 0.092, 0.72, '#1d1d1f'); b.dot(x + 0.058, 0.56, 0.12, 0.13, '#f2ecda'); b.box(x + 0.041, 0.56, x + 0.076, 0.72, '#f2ecda'); },
    };
    b.box(at(0), 0.13, at(0) + W, 0.87, ground); b.text(arrow, at(0) + W / 2, 0.5, 0.78, ink, { weight: 900, wide: 0.1 });
    signs.forEach((q, i) => { const x = at(i + 1); if (art[q]) { b.box(x, 0.13, x + W, 0.87, '#55524c'); b.box(x + 0.003, 0.15, x + W - 0.003, 0.85, '#f2ecda'); art[q](x); } else { b.box(x, 0.13, x + W, 0.87, '#2c4f9c'); b.text(q, x + W / 2, 0.52, 0.76, '#f6f4ec', { weight: 700, wide: 0.1 }); } });
    const x = right ? 0.035 : name === 'express' ? 0.67 : 0.965, align = right ? 'left' : name === 'express' ? 'center' : 'right', two = words.length > 1;
    words.forEach((q, i) => b.text(q, x, two ? 0.3 + i * 0.41 : 0.5, two ? 0.38 : 0.5, '#1d1d1f', { align, weight: 700, wide: name === 'express' ? 0.55 : 0.6 }));
  }]])),
  jungle: [2.35, 1.3, 200, (b) => {
    b.box(0, 0, 1, 1, '#25302c'); const g = ['#2c7a44', '#1f5a34', '#3f9a58', '#17442a'];
    for (let i = 0; i < 46; i++) { const x = b.rnd(), y = b.rnd(), a = b.rnd() * 7; leaf(b, x, y, 0.22 + 0.25 * b.rnd(), a, g[i % 4], 0.13); }
    for (let i = 0; i < 6; i++) { const x = 0.08 + 0.17 * i, y = 0.2 + 0.6 * b.rnd(); for (let j = 0; j < 7; j++) leaf(b, x, y, 0.11, j * 0.9, '#d8482c', 0.2); b.dot(x, y, 0.018, 0.018, '#e8b84a'); }
  }],
  painted: [1.6, 2, 200, (b) => {
    b.box(0, 0, 1, 1, '#e4dfd2'); b.fade(0, 0, 1, 0.12, '#3f8fc0', '#4a9acb'); for (const x of [0.25, 0.75]) { b.dot(x, 0.34, 0.15, 0.2, '#d8662c'); b.dot(x, 0.35, 0.125, 0.17, '#e9e4d6'); b.box(x - 0.09, 0.36, x + 0.09, 0.62, '#3f8fc0'); b.box(x - 0.07, 0.4, x + 0.07, 0.58, '#7cc0dc'); b.dot(x, 0.24, 0.035, 0.035, '#3f8fc0'); }
    b.dot(0.5, 0.44, 0.05, 0.07, '#5aaccf'); b.box(0.62, 0.64, 0.92, 0.72, '#b8352c'); for (let i = 0; i < 5; i++) b.box(0.62 + i * 0.06, 0.64, 0.65 + i * 0.06, 0.68, '#23456a'); b.box(0, 0.8, 1, 0.85, '#4a9acb'); b.line([[0, 0.92], [0.2, 0.88], [0.4, 0.94], [0.6, 0.88], [0.8, 0.94], [1, 0.9]], '#e0a83c', 0.018); b.box(0.496, 0, 0.504, 1, '#8d8a80');
  }],
  louvre: [1.05, 0.95, 160, (b) => { b.box(0, 0, 1, 1, '#4a9dc0'); b.box(0.1, 0.12, 0.9, 0.86, '#3a86a8'); for (let i = 0; i < 13; i++) b.box(0.13, 0.15 + i * 0.053, 0.87, 0.175 + i * 0.053, '#1f5470'); }],
  arches: [1.45, 0.95, 160, (b) => { b.fade(0, 0, 1, 1, '#4a9dc0', '#8cc4d8', '#e4dcc4'); b.line([[0, 0.7], [0.15, 0.25], [0.35, 0.3], [0.5, 0.75], [0.7, 0.75], [1, 0.72]], '#e0952c', 0.09); for (let i = 0; i < 4; i++) { b.box(0.1 + i * 0.22, 0.6, 0.14 + i * 0.22, 0.95, '#e8b03c'); b.box(0.15 + i * 0.22, 0.78, 0.27 + i * 0.22, 0.86, '#c8402c'); } }],

  // ------------------------------------------------ panels on posts
  concert: [1.7, 2.5, 210, (b) => { b.box(0, 0, 1, 1, '#e8e2d2'); b.text('CONCERT', 0.5, 0.075, 0.09, '#4a4038', { font: 'Didot, Georgia, serif', weight: 400, wide: 0.84 }); for (let i = 0; i < 4; i++) for (const x of [0.28, 0.62]) { b.box(x, 0.3 + i * 0.13, x + 0.14, 0.38 + i * 0.13, i === 1 ? '#a8443a' : '#6a4a34'); b.print(x + 0.16, 0.3 + i * 0.13, x + 0.3, 0.38 + i * 0.13, 4, '#8d8274'); } b.print(0.06, 0.3, 0.24, 0.78, 14, '#a89a86'); b.box(0.8, 0.84, 0.92, 0.92, '#57504a'); foot(b); }],
  palmera: [1.7, 2.5, 210, (b) => { b.fade(0, 0, 1, 1, '#2a1f3c', '#3a2348', '#1c1828'); b.dot(0.12, 0.07, 0.035, 0.035, '#58b48a'); b.lines(['SOTA LA', 'PALMERA', '2025'], 0.06, 0.15, 0.075, 0.085, '#f0ece4', { align: 'left', weight: 800, wide: 0.6 }); b.dot(0.66, 0.42, 0.09, 0.15, '#e0843a'); b.dot(0.68, 0.24, 0.05, 0.06, '#e8a868'); b.dot(0.6, 0.68, 0.17, 0.2, '#3a7a8c'); b.line([[0.45, 0.6], [0.6, 0.4], [0.85, 0.2]], '#d8502c', 0.035); for (let i = 0; i < 22; i++) b.dot(0.4 + 0.5 * b.rnd(), 0.4 + 0.45 * b.rnd(), 0.025, 0.04, ['#d8a04a', '#3f8f9c', '#c8482c'][i % 3]); b.print(0.06, 0.42, 0.34, 0.74, 9, '#c9a860'); foot(b); }],
  cinema: [1.7, 2.5, 210, (b) => { b.fade(0, 0, 1, 1, '#5aa8a8', '#8cc4bc', '#4a9aa0'); b.text('CINESTRELLES', 0.45, 0.075, 0.065, '#d88a3a', { font: FAT, wide: 0.62, turn: -0.05 }); b.box(0.1, 0.12, 0.76, 0.18, '#e0b64a'); b.text('NITS DE CINEMA', 0.43, 0.15, 0.05, '#2a3a40', { font: FAT, wide: 0.6 }); b.dot(0.72, 0.075, 0.05, 0.05, '#3a4a50'); for (let i = 0; i < 6; i++) { const x = 0.08 + (i % 3) * 0.29, y = 0.29 + Math.floor(i / 3) * 0.29; b.box(x, y, x + 0.25, y + 0.26, '#e8d078'); b.box(x + 0.015, y + 0.01, x + 0.235, y + 0.19, ['#d8a04a', '#c8605a', '#e0a83c', '#a8482c', '#c83a30', '#d8862c'][i]); b.dot(x + 0.125, y + 0.12, 0.05, 0.055, ['#4a7a9c', '#7a4a8c', '#3a3a30', '#e0b050', '#2a2a28', '#3a4a6a'][i]); } for (const x of [0.12, 0.3, 0.55, 0.72, 0.92]) { b.dot(x, 0.93, 0.055, 0.05, '#1c2a2e'); b.dot(x, 0.88, 0.025, 0.03, '#1c2a2e'); } foot(b); }],
  estiu: [1.7, 2.5, 210, (b) => { b.fade(0, 0, 1, 1, '#4fb8cc', '#78ccd8', '#3aa4c0'); for (let i = 0; i < 30; i++) b.dot(b.rnd(), 0.9 * b.rnd(), 0.05, 0.03, 'rgba(30,110,150,.25)', b.rnd() * 3); for (const x of [0.4, 0.62]) { b.dot(x, 0.24, 0.07, 0.1, '#1d2a34'); b.dot(x, 0.15, 0.035, 0.045, '#3a3230'); } const o = { font: FAT, weight: 900, wide: 0.84, stretch: 1.15 }; b.text('ESTIU', 0.5, 0.4, 0.13, '#16222c', o); b.text('JOVE', 0.5, 0.53, 0.13, '#16222c', o); b.text('2025 · 2025', 0.5, 0.625, 0.055, '#16222c', { ...o, stretch: 1 }); b.text('JULIOL AGOST SETEMBRE', 0.5, 0.675, 0.035, '#16222c', { weight: 800, wide: 0.82 }); b.print(0.26, 0.74, 0.74, 0.86, 5, '#e4f0f0'); foot(b); }],
  covers: [1.7, 2.5, 210, (b) => { b.fade(0, 0, 1, 1, '#e8c0b8', '#eee8e0', '#c8d4e4', '#ece9e4'); b.lines(['ABRIL', 'MAIG'], 0.5, 0.045, 0.29, 0.055, '#c8b0a8', { weight: 800 }); b.text('I MÉS ENDAVANT…', 0.5, 0.58, 0.05, '#5a6a8a', { weight: 800, wide: 0.8 }); for (const y of [0.13, 0.43, 0.65, 0.76]) for (let i = 0; i < 5; i++) cover(b, 0.05 + i * 0.185, y, 0.2 + i * 0.185, y + 0.075); b.print(0.06, 0.87, 0.9, 0.93, 3, '#8a8a90'); foot(b); }],
  mart: [1.7, 2.5, 210, (b) => { b.box(0, 0, 1, 1, '#d8663c'); b.box(0, 0, 0.6, 0.2, '#3f86b4'); b.dot(0.74, 0.1, 0.11, 0.1, '#e05a34'); b.box(0, 0.4, 1, 0.56, '#4f9a5c'); b.box(0.33, 0.4, 1, 0.58, '#e0a43c'); b.box(0, 0.74, 1, 0.96, '#5a9ab8'); b.lines(['FESTIVAL', 'CAMP', 'DE MART'], 0.06, 0.05, 0.05, 0.055, '#f4efe4', { align: 'left', weight: 800, wide: 0.5 }); for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) { const x = 0.05 + c * 0.235, y = 0.23 + r * 0.13; b.box(x, y, x + 0.19, y + 0.062, hue(b.rnd, 40, 130)); b.print(x, y + 0.07, x + 0.18, y + 0.1, 2, '#f0e8d8'); } b.box(0.4, 0.88, 0.52, 0.94, '#ece8de'); foot(b); }],
  teta: [1.7, 2.5, 210, (b) => { b.fade(0, 0, 1, 1, '#9a78b8', '#8a68b0', '#7a5aa8'); b.dot(0.15, 0.1, 0.055, 0.055, '#2c2438'); b.dot(0.15, 0.1, 0.046, 0.046, '#9a78b8'); b.dot(0.15, 0.1, 0.012, 0.012, '#2c2438'); b.text('Teta', 0.33, 0.08, 0.05, '#2c2438', { wide: 0.2 }); b.box(0.8, 0.06, 0.93, 0.15, '#d8cce4'); const o = { weight: 800, wide: 0.34 }; for (const [x, y, n] of [[0.18, 0.38, 'CLARA PEYA'], [0.5, 0.34, 'ZAHARA'], [0.82, 0.38, 'GURETA'], [0.18, 0.67, 'ROSERONA'], [0.5, 0.63, 'ROSARIO'], [0.82, 0.67, 'ELENA GARCIA']]) { const s = x === 0.5 ? 1.2 : 0.9; b.dot(x, y, 0.045 * s, 0.05 * s, '#4a3a5c'); b.dot(x, y - 0.045 * s, 0.026 * s, 0.032 * s, '#b89a9c'); b.text(n, x, y + 0.07, x === 0.5 ? 0.045 : 0.026, '#f2ecf4', o); } b.text('tetafest.com', 0.2, 0.89, 0.028, '#f2ecf4', o); b.text('TARRAGONA', 0.78, 0.875, 0.03, '#f2ecf4', o); foot(b); }],
  kesse: [1.7, 2.5, 210, (b) => { b.box(0, 0, 1, 1, '#e4e8e4'); const g = '#4a8a80'; b.line([[0.04, 0.02], [0.04, 0.3], [0.04, 0.3], [0.36, 0.5], [0.36, 0.5], [0.62, 0.34], [0.62, 0.34], [0.6, 0.18]], g, 0.018); b.line([[0.02, 0.6], [0.36, 0.8], [0.7, 0.96]], g, 0.014); b.dot(0.56, 0.1, 0.075, 0.075, '#1c2426'); b.lines(['ESPAI', 'JOVE', 'KESSE'], 0.56, 0.07, 0.03, 0.035, '#eef0ec', { weight: 800, wide: 0.2 }); b.lines(['ZONA', 'CULTURA', 'KESSE'], 0.12, 0.22, 0.05, 0.05, '#3a5a5c', { align: 'left', weight: 500, wide: 0.4 }); b.box(0.12, 0.36, 0.4, 0.4, g); for (const [y, c] of [[0.04, '#7a5a4a'], [0.2, '#a8483a'], [0.34, '#c9b8a4']]) b.box(0.7, y, 1, y + 0.13, c); b.box(0, 0.52, 0.32, 0.66, '#8a3a2c'); b.dot(0.16, 0.78, 0.07, 0.09, '#8a5a6c'); b.print(0.38, 0.54, 0.64, 0.9, 13, '#6a7a7c'); b.print(0.7, 0.54, 0.95, 0.9, 13, '#6a7a7c'); foot(b); }],
  back_plain: [1.7, 2.5, 90, back('#97917f')],
  back_pale: [1.7, 2.5, 130, back('#d8d0bc', (b) => { b.text('WARLONG HOTOMAN', 0.36, 0.72, 0.05, '#2c2a2a', { font: HAND, wide: 0.5 }); b.text('TAKO', 0.8, 0.7, 0.05, '#2c2a2a', { font: HAND, wide: 0.3 }); b.loops(0.2, 0.55, 0.8, 0.62, '#d89a86', 0.005, 8); })],
  back_esp: [1.7, 2.5, 160, back('#93836f', (b) => { b.box(0.12, 0.54, 0.38, 0.6, '#2b2927'); b.text('ESP', 0.25, 0.68, 0.075, '#2b2927', { font: HAND, wide: 0.3 }); for (let i = 0; i < 4; i++) b.line([[0.5 + i * 0.06, 0.56], [0.5 + i * 0.06, 0.65], [0.5 + i * 0.06, 0.74]], '#2b2927', 0.008); b.text('★', 0.6, 0.53, 0.05, '#2b2927'); b.text('RIZU', 0.68, 0.42, 0.05, '#2b2927', { font: HAND, wide: 0.3 }); b.loops(0.3, 0.8, 0.8, 0.88, '#b86a6a', 0.006, 6); })],
  back_orko: [1.7, 2.5, 160, back('#93836f', (b) => { b.text('ORKO', 0.42, 0.5, 0.14, '#232221', { font: HAND, wide: 0.72, turn: -0.08 }); b.text('0813', 0.22, 0.75, 0.05, '#2b2927', { font: HAND }); b.text('SICIL:)', 0.45, 0.87, 0.12, '#2b2927', { font: HAND, weight: 400, wide: 0.6 }); })],
  back_musk: [1.7, 2.5, 160, back('#d9d2bd', (b) => { b.text('KOSMIK', 0.48, 0.13, 0.13, '#b03a34', { font: FAT, wide: 0.72, turn: -0.06 }); b.loops(0.2, 0.25, 0.7, 0.33, '#2c2a2a', 0.006, 7); b.text('BONO', 0.42, 0.48, 0.12, '#d05a50', { font: HAND, wide: 0.55, turn: 0.2 }); b.text('MUSKO', 0.5, 0.78, 0.13, '#1f1e1e', { font: HAND, wide: 0.6, turn: -0.08 }); })],
  back_sir: [1.7, 2.5, 160, back('#93816c', (b) => { b.dot(0.38, 0.42, 0.045, 0.04, 'rgba(30,28,26,.6)'); b.text('S?R.', 0.45, 0.58, 0.13, '#1f1e1e', { font: HAND, wide: 0.7 }); b.text('CHICUI', 0.48, 0.71, 0.1, '#6a4a7a', { font: HAND, weight: 400, wide: 0.6 }); b.text('ORKO', 0.45, 0.85, 0.13, '#1f1e1e', { font: HAND, wide: 0.62 }); })],
  back_etcs: [1.7, 2.5, 130, back('#8f8a7e', (b) => { b.loops(0.25, 0.6, 0.75, 0.7, '#2b2a29', 0.012, 5); b.text('ETCS', 0.5, 0.84, 0.07, '#2b2a29', { font: HAND, wide: 0.45 }); })],

  // ------------------------------------------------ lit cases and the totem
  mcdonalds: [1.1, 1.85, 230, (b) => { b.box(0, 0, 1, 1, '#26302a'); b.box(0.46, 0.16, 0.54, 0.38, '#e8e0c4'); b.shape([[0.5, 0.09], [0.39, 0.2], [0.61, 0.2]], '#e8e0c4'); b.text('Rambla Nova, 92', 0.5, 0.45, 0.05, '#ece8dc', { weight: 700, wide: 0.6 }); const c = '#e8932c'; for (const x of [0.32, 0.68]) { const { k } = b; k.strokeStyle = c; k.lineWidth = 0.062 * b.h; k.beginPath(); k.ellipse(x * b.w, 1.02 * b.h, 0.18 * b.w, 0.38 * b.h, 0, Math.PI, 0); k.stroke(); } }],
  fashion: [1.1, 1.85, 160, (b) => { b.box(0, 0, 1, 1, '#ecebe8'); b.dot(0.5, 0.34, 0.03, 0.05, '#c8a088'); b.dot(0.5, 0.47, 0.055, 0.07, '#1c1c20'); b.dot(0.52, 0.66, 0.07, 0.13, '#d8d2d0'); b.line([[0.45, 0.42], [0.3, 0.35], [0.36, 0.25]], '#c8a088', 0.014); }],
  night: [1.1, 1.85, 160, (b) => { b.fade(0, 0, 1, 1, '#4a3a34', '#2a2220', '#3a302c'); b.lines(['CONCERTS', 'JARDINS DE LA', 'POESIA'], 0.5, 0.08, 0.06, 0.055, '#c9b8a4', { weight: 500 }); for (let i = 0; i < 14; i++) b.dot(0.1 + 0.8 * b.rnd(), 0.36, 0.03, 0.04, '#8a6a54'); b.print(0.1, 0.5, 0.9, 0.9, 12, '#a89a8c'); }],
  reus: [1.1, 1.85, 230, (b) => { b.fade(0, 0, 1, 1, '#4f9ab8', '#a8c0a4', '#d8b060', '#8ab0b0', '#5aa0b8'); b.text("A l'Estiu, TOT", 0.5, 0.13, 0.1, '#f4f0e0', { font: 'Didot, Georgia, serif', weight: 400, wide: 0.8 }); b.text('A REUS', 0.5, 0.25, 0.13, '#f4f0e0', { font: 'Didot, Georgia, serif', weight: 600, wide: 0.7 }); b.dot(0.5, 0.55, 0.2, 0.2, '#a87a48'); b.box(0.12, 0.55, 0.88, 0.76, '#a87a48'); b.dot(0.5, 0.56, 0.14, 0.14, '#5a4030'); b.box(0.24, 0.56, 0.76, 0.76, '#5a4030'); b.box(0.4, 0.5, 0.6, 0.76, '#2f5a4a'); b.dot(0.5, 0.52, 0.05, 0.06, '#d8c088'); b.print(0.3, 0.84, 0.7, 0.92, 3, '#f0ecd8'); }],
  tea: [1.1, 1.85, 230, (b) => { b.fade(0, 0, 1, 1, '#4c8a34', '#7ab048', '#3f7a2c'); for (let i = 0; i < 20; i++) leaf(b, b.rnd(), b.rnd(), 0.2, b.rnd() * 7, 'rgba(160,210,90,.25)'); b.lines(['El teu', 'gaudir de', 'l’estiu'], 0.5, 0.1, 0.08, 0.08, '#eef4e4', { weight: 700, wide: 0.7 }); b.dot(0.32, 0.66, 0.1, 0.16, '#c8402c'); b.box(0.34, 0.5, 0.74, 0.84, '#2c4a34'); b.box(0.34, 0.48, 0.74, 0.52, '#c9ccc8'); b.box(0.34, 0.56, 0.74, 0.62, '#d8b83c'); b.text('fuze', 0.54, 0.67, 0.09, '#e8ecdc', { weight: 800, wide: 0.34 }); b.text('tea', 0.54, 0.74, 0.08, '#e8ecdc', { weight: 800, wide: 0.3 }); }],
  beach: [1.1, 1.85, 230, (b) => { b.box(0, 0, 1, 1, '#2f86b8'); b.shape([[0.3, 1], [0.9, 0.55], [1, 0.55], [1, 1]], '#d8924a'); b.dot(0.3, 0.28, 0.13, 0.16, '#a8783a'); b.dot(0.3, 0.28, 0.1, 0.125, '#4a90b0'); b.box(0.2, 0.36, 0.3, 0.5, '#e8b83c'); b.lines(['Y SI', 'ME QUEDO', 'AQUÍ?'], 0.62, 0.44, 0.08, 0.085, '#f2efe4', { font: FAT, wide: 0.6, turn: -0.08 }); b.lines(['YA', 'ES VERANO'], 0.72, 0.76, 0.05, 0.05, '#f2efe4', { weight: 800, wide: 0.4 }); b.box(0, 0.94, 1, 1, '#dfe4e4'); }],
  fair: [1.1, 1.85, 200, (b) => { b.fade(0, 0, 1, 1, '#4a9ec4', '#8cc8dc', '#5aa8c8'); for (const y of [0.3, 0.72]) { for (const [r, c] of [[0.24, '#d8502c'], [0.19, '#e8b83c'], [0.14, '#7cc0d8']]) { b.dot(0.5, y, r, r * 0.8, c); } b.box(0, y, 1, y + 0.2, '#5aa8c8'); for (const x of [0.36, 0.6]) { b.dot(x, y + 0.08, 0.06, 0.09, '#e4d4bc'); b.dot(x, y - 0.03, 0.035, 0.04, '#d8a888'); } } b.box(0.72, 0.88, 0.94, 0.95, '#ece8dc'); }],
  totem: [0.7, 2.75, 200, (b) => { b.box(0, 0, 1, 1, '#24272a'); b.text('TGN CULTURA', 0.5, 0.12, 0.04, '#c9ccc8', { wide: 0.7 }); b.box(0.1, 0.26, 0.9, 0.95, '#d8553c'); b.lines(['FESTIVAL', 'CAMP', 'DE MART'], 0.16, 0.3, 0.036, 0.04, '#f4efe4', { align: 'left', weight: 800, wide: 0.6 }); b.box(0.1, 0.52, 0.9, 0.64, '#3f8a5c'); b.box(0.1, 0.64, 0.9, 0.74, '#e0a03c'); for (let i = 0; i < 4; i++) { b.box(0.16, 0.42 + i * 0.12, 0.5, 0.5 + i * 0.12, hue(b.rnd, 40, 110)); b.print(0.54, 0.42 + i * 0.12, 0.86, 0.5 + i * 0.12, 4, '#f0e8d8'); } }],
  // ------------------------------------------------ east of s 215
  orko: [2.75, 2.2, 200, (b) => { b.box(0, 0, 1, 1, '#a9aca8'); b.box(0, 0.86, 1, 1, '#2f6a4c'); piece(b, 'ORKO', 0.5, 0.55, 0.42, '#b9bfc0', [['#c8743c', 0.3], ['#3f86a8', 0.2], ['#c4cacc', 0.06]], { font: '"Arial Rounded MT Bold", "Arial Black", sans-serif', wide: 0.8 }); b.text('ASTRA', 0.62, 0.22, 0.1, '#4a4c4c', { font: HAND, weight: 400, wide: 0.4 }); b.laths(16); }],
  doors: [2.75, 2.2, 130, (b) => { b.box(0, 0, 1, 1, '#3f6a50'); b.box(0.04, 0.04, 0.47, 0.96, '#dcd9d0'); b.box(0.53, 0.04, 0.96, 0.96, '#c9bfae'); b.text('TOTEM', 0.25, 0.4, 0.07, '#8a8880', { wide: 0.3 }); for (const [x, y] of [[0.66, 0.4], [0.82, 0.38], [0.66, 0.76], [0.84, 0.75]]) { b.dot(x, y, 0.1, 0.12, '#4a3a34'); b.dot(x, y + 0.02, 0.055, 0.075, '#b8988a'); } }],
  lot_board: [3.2, 0.33, 220, (b) => { b.box(0, 0, 1, 1, '#e6e4de'); b.text('Loterías y', 0.32, 0.5, 0.5, '#4a4c58', { weight: 700, wide: 0.22 }); b.box(0.45, 0.15, 0.51, 0.85, '#2c4aa0'); b.box(0.463, 0.3, 0.497, 0.85, '#d8b23c'); b.text('Apuestas del Estado', 0.7, 0.5, 0.5, '#4a4c58', { weight: 700, wide: 0.34 }); }],
  lot_man: [2.26, 2.14, 200, (b) => { b.box(0, 0, 1, 1, '#d8d0bc'); b.box(0, 0, 0.12, 0.6, '#c8a040'); b.shape([[0.42, 0], [0.68, 0], [0.68, 0.6], [0.48, 1], [0.4, 1]], '#8c8878'); for (let i = 0; i < 6; i++) b.line([[0.68, 0.08 + i * 0.13], [0.76, 0.04 + i * 0.13], [0.84, 0.12 + i * 0.13], [1, 0.07 + i * 0.13]], i % 2 ? '#d8a43c' : '#b83428', 0.075);
    b.shape([[0.02, 1], [0.04, 0.62], [0.16, 0.5], [0.34, 0.54], [0.46, 0.7], [0.5, 1]], '#2c3644'); b.dot(0.25, 0.34, 0.12, 0.16, '#2a323e'); b.dot(0.29, 0.35, 0.07, 0.12, '#58677a'); b.dot(0.25, 0.2, 0.17, 0.075, '#1c222c'); b.box(0.24, 0.2, 0.46, 0.235, '#1c222c'); b.line([[0.12, 0.95], [0.2, 0.75], [0.3, 0.7]], '#6a7a8c', 0.02); b.box(0.82, 0.6, 0.9, 0.7, '#3a3c40'); }],
  lot_tower: [2.26, 2.14, 200, (b) => { b.box(0, 0, 1, 1, '#d4cdb8'); b.shape([[0.35, 0], [1, 0], [1, 0.45], [0.7, 0.3], [0.5, 0.12]], '#a8946c'); for (const [x, y, c] of [[0.2, 0.12, '#c8402c'], [0.12, 0.22, '#3a6ab0'], [0.26, 0.26, '#d8a43c'], [0.16, 0.36, '#c8402c'], [0.28, 0.42, '#3a6ab0'], [0.1, 0.48, '#d8a43c']]) b.shape([[x - 0.09, y + 0.08], [x, y - 0.1], [x + 0.1, y + 0.09]], c); b.box(0, 0.7, 1, 1, '#2c3238'); for (let i = 0; i < 26; i++) { const x = b.rnd(); b.box(x, 0.62 + 0.1 * b.rnd(), x + 0.05, 0.8, '#2c3238'); b.box(x, 0.8 + 0.16 * b.rnd(), x + 0.05, 0.84 + 0.12 * b.rnd(), '#b8b4a4'); } b.box(0.42, 0.42, 0.5, 0.7, '#2c3238'); b.shape([[0.42, 0.42], [0.46, 0.33], [0.5, 0.42]], '#2c3238'); b.laths(17, 0.12); }],
  lot_bird: [2.26, 2.14, 150, (b) => { b.box(0, 0, 1, 1, '#dcdcd6'); b.line([[0.12, 0.9], [0.2, 0.3], [0.5, 0.12], [0.8, 0.3], [0.62, 0.6], [0.4, 0.5]], '#3a3c40', 0.03); b.line([[0.3, 0.95], [0.4, 0.6], [0.7, 0.7], [0.85, 0.95]], '#4a4c50', 0.02); b.laths(17, 0.12); }],
  lot_shut: [2.26, 2.14, 150, (b) => { b.box(0, 0, 1, 1, '#c9cbc4'); b.box(0.86, 0.1, 1, 1, '#d8a878'); piece(b, 'YES', 0.44, 0.6, 0.42, '#c4c84a', [['#5a6a4a', 0.12]], { font: HAND, wide: 0.7 }); b.loops(0.05, 0.2, 0.8, 0.4, '#8a9a5a', 0.02, 7); b.laths(17, 0.14); }],
  lift_glass: [2.36, 2.1, 170, (b) => { b.fade(0, 0, 1, 1, '#9fb8b2', '#7f9a96', '#8fa6a0'); b.box(0.495, 0, 0.505, 1, '#7a8c88'); b.dot(0.2, 0.32, 0.085, 0.085, '#2c5f98'); b.text('P', 0.2, 0.325, 0.11, '#e4ecec', { weight: 800 }); b.lines(['PARKING BALCÓ', 'DEL MEDITERRANI'], 0.31, 0.29, 0.09, 0.08, '#2c5080', { align: 'left', weight: 700, wide: 0.62 }); b.text('PAVAPARK', 0.31, 0.46, 0.04, '#2c5080', { align: 'left', wide: 0.3 }); }],
  lift_park: [2.4, 2.05, 190, (b) => { b.box(0, 0, 1, 1, '#ece8de'); b.text('YOUR SHOPPING CENTER', 0.5, 0.14, 0.13, '#3a4a50', { font: THIN, slant: -0.15, wide: 0.88 }); b.box(0.05, 0.26, 0.5, 0.74, '#dfe6de'); b.line([[0.08, 0.6], [0.25, 0.4], [0.48, 0.5]], '#fafaf6', 0.03); b.line([[0.15, 0.3], [0.25, 0.5], [0.3, 0.72]], '#fafaf6', 0.03); b.box(0.12, 0.56, 0.3, 0.68, '#6fb8a8'); b.dot(0.4, 0.42, 0.03, 0.04, '#d8544a'); b.text('Just 10 minutes away!', 0.72, 0.3, 0.065, '#3a4a50', { wide: 0.4 }); for (let i = 0; i < 40; i++) b.box(0.64 + 0.02 * Math.floor(b.rnd() * 7), 0.42 + 0.025 * Math.floor(b.rnd() * 8), 0.66 + 0.02 * Math.floor(b.rnd() * 7), 0.44 + 0.025 * Math.floor(b.rnd() * 8), '#2a2c2e'); b.dot(0.98, 0.62, 0.17, 0.2, '#e08a5a'); b.box(0, 0.8, 1, 1, '#3f9a92'); b.text('Parc Central', 0.75, 0.9, 0.1, '#f2f4ee', { wide: 0.36 }); }],
  lift_central: [2.4, 2.05, 170, (b) => { b.box(0, 0, 1, 1, '#f0ece2'); b.text('PARC CENTRAL', 0.52, 0.16, 0.14, '#e07a5a', { font: THIN, weight: 700, wide: 0.7 }); b.text('is Fun!', 0.52, 0.3, 0.12, '#2c3a40', { font: THIN, slant: -0.3, wide: 0.4 }); b.dot(0.08, 0.6, 0.15, 0.24, '#e0a040'); for (const [x, c] of [[0.35, '#d8b83c'], [0.5, '#e4e0d8'], [0.62, '#c87a5a']]) { b.dot(x, 0.66, 0.1, 0.14, c); b.dot(x, 0.48, 0.05, 0.06, '#8a5a44'); } for (let i = 0; i < 7; i++) leaf(b, 0.95, 0.8, 0.35, -2.9 + i * 0.22, '#4f8a6a', 0.08); b.box(0, 0.8, 1, 1, '#3f9a92'); for (let i = 0; i < 9; i++) b.dot(0.08 + i * 0.105, 0.9, 0.035, 0.03, '#dcebe6'); }],
  steps: [5.1, 1.2, 60, (b) => { b.box(0, 0, 1, 1, '#15140f'); for (let i = 0; i < 17; i++) { const v = i / 17; b.box(v, 0, v + 0.045, 1, `rgb(${[150, 138, 120].map((c) => Math.round(c * v ** 1.5)).join()})`); } }],
  rampway: [19, 3.9, 26, (b) => { b.box(0, 0, 1, 1, '#4c4c4c'); const g = b.k.createLinearGradient(0, 0, b.w, 0); g.addColorStop(0, 'rgba(10,10,10,0)'); g.addColorStop(0.55, 'rgba(10,10,10,.45)'); g.addColorStop(1, 'rgba(8,8,8,1)'); b.box(0, 0, 1, 1, g); b.box(0.05, 0.47, 0.5, 0.52, 'rgba(210,200,150,.4)'); }],
  dancers: [3.3, 1.1, 150, (b) => { b.box(0, 0, 1, 1, '#a89c84'); for (let i = 0; i < 500; i++) b.dot(b.rnd(), b.rnd(), 0.02, 0.02, b.rnd() < 0.5 ? '#988c74' : '#b4a890'); for (let i = 0; i < 6; i++) { const x = 0.08 + i / 6, c = '#c2b69c'; b.shape([[x - 0.045, 0.3], [x + 0.03, 0.28], [x + 0.045, 0.98], [x - 0.06, 0.98]], '#8c806a'); b.dot(x, 0.16, 0.06, 0.075, c); b.shape([[x - 0.03, 0.26], [x + 0.03, 0.26], [x + (i % 2 ? 0.05 : 0.025), 0.68], [x - (i % 2 ? 0.05 : 0.025), 0.68]], c); b.line([[x - 0.01, 0.65], [x - 0.02, 0.8], [x - 0.035, 0.96]], c, 0.055); b.line([[x + 0.01, 0.65], [x + 0.03, 0.8], [x + 0.02, 0.96]], c, 0.055); b.line([[x + 0.025, 0.3], [x + 0.06, 0.36], [x + 0.083, 0.14]], c, 0.045); b.line([[x - 0.025, 0.3], [x - 0.06, 0.36], [x - 0.083, 0.14]], c, 0.045); } }],
  neres: [1.7, 2.5, 190, (b) => { b.fade(0, 0, 1, 1, '#c83a2c', '#d8432e', '#dc5a34'); b.text('ESTIUNERES', 0.5, 0.07, 0.09, '#e8a088', { font: FAT, wide: 0.9 }); b.print(0.08, 0.2, 0.8, 0.4, 7, '#f0d0c0'); b.dot(0.5, 0.47, 0.3, 0.05, '#7a5a8c'); b.print(0.08, 0.44, 0.7, 0.66, 8, '#f0d0c0'); piece(b, '2025', 0.5, 0.84, 0.24, '#f0c878', [['#e8743c', 0.12]], { wide: 0.92 }); b.text('ESTIU', 0.5, 0.84, 0.06, '#7a5a8c', { font: FAT, wide: 0.4 }); }],
  castells: [1.7, 2.5, 190, (b) => { b.box(0, 0, 1, 1, '#e6e6e4'); for (let i = 0; i < 40; i++) { const y = b.rnd(); b.dot(0.45 + 0.2 * (b.rnd() - 0.5) * (0.4 + y), y, 0.05, 0.06, ['#d8a8b0', '#c87a88', '#b8c0d0', '#e0b090', '#a85a50'][Math.floor(b.rnd() * 5)]); } const o = { font: THIN, weight: 700, turn: -Math.PI / 2, wide: 1.3 }; b.text('TARRAGONA', 0.15, 0.5, 0.13, '#2a2a2c', o); b.text('CIUTAT DE', 0.72, 0.5, 0.1, '#2a2a2c', o); b.text('CASTELLS', 0.88, 0.5, 0.13, '#2a2a2c', o); }],
  lifeblue: [1.7, 2.5, 170, (b) => { b.fade(0, 0, 1, 1, '#3f9ad8', '#4aa4dc', '#2f7cc0'); b.text('ESTIUNERES', 0.55, 0.12, 0.08, '#6ab8e4', { font: FAT, wide: 0.8 }); b.print(0.1, 0.2, 0.85, 0.3, 4, '#e4f0f4'); b.shape([[0, 0.95], [0.3, 0.66], [0.5, 0.78], [0.72, 0.62], [1, 0.9], [1, 1], [0, 1]], '#1f4f94'); b.line([[0.02, 0.92], [0.3, 0.64], [0.5, 0.76], [0.72, 0.6], [0.98, 0.86]], '#eef2f0', 0.03); b.dot(0.78, 0.72, 0.09, 0.09, '#e08a3c'); b.dot(0.12, 0.1, 0.05, 0.05, '#d85a4a'); }],
  carrefour: [1.1, 1.85, 220, (b) => { b.box(0, 0, 1, 1, '#f0ece6'); b.box(0, 0, 1, 0.31, '#d8402c'); b.text('A 1 minut', 0.3, 0.1, 0.05, '#f6efe8', { wide: 0.4 }); b.text('→', 0.72, 0.18, 0.18, '#f6efe8', { weight: 900 }); b.shape([[0.2, 0.52], [0.42, 0.4], [0.36, 0.52], [0.42, 0.64]], '#d8402c'); b.shape([[0.8, 0.52], [0.5, 0.4], [0.58, 0.52], [0.5, 0.64]], '#d8402c'); b.text('Carrefour', 0.5, 0.71, 0.09, '#d8402c', { weight: 700, wide: 0.8 }); b.text('market', 0.5, 0.78, 0.08, '#d8402c', { weight: 600, wide: 0.5 }); b.text('TARRAGONA', 0.5, 0.91, 0.045, '#d86a5a', { wide: 0.6 }); }],
  flurry: [1.1, 1.85, 200, (b) => { b.fade(0, 0, 1, 1, '#2f6ea8', '#4a8cc4'); b.text('McFlurry', 0.5, 0.27, 0.12, '#f2efe4', { weight: 800, wide: 0.84 }); b.text('PISTATXO', 0.4, 0.36, 0.04, '#c8d860', { weight: 700 }); b.shape([[0.28, 0.62], [0.72, 0.62], [0.66, 0.9], [0.34, 0.9]], '#e8dcc0'); for (let i = 0; i < 16; i++) b.dot(0.3 + 0.4 * b.rnd(), 0.52 + 0.1 * b.rnd(), 0.05, 0.045, ['#e8d8a8', '#c8a868', '#a8b860'][i % 3]); }],
  jazz: [1.1, 1.85, 200, (b) => { b.box(0, 0, 1, 1, '#26282a'); b.lines(['FESTIVAL DEL', 'JARDÍ DE JAUJA'], 0.5, 0.1, 0.07, 0.065, '#e8e4da', { weight: 800, wide: 0.86 }); b.box(0.08, 0.24, 0.92, 0.56, '#a8463a'); b.dot(0.5, 0.42, 0.12, 0.12, '#5a2c28'); for (const x of [0.1, 0.4, 0.7]) b.box(x, 0.6, x + 0.22, 0.68, '#d8d4c8'); b.print(0.1, 0.74, 0.9, 0.93, 6, '#a8a69e'); }],
  kfc: [1.1, 1.85, 200, (b) => { b.fade(0, 0, 1, 1, '#6a4a34', '#8a6040', '#5a3a28'); b.text('KFC', 0.45, 0.1, 0.16, '#efe8da', { font: FAT, slant: -0.2, wide: 0.7 }); b.text('ZINGONA', 0.5, 0.36, 0.15, '#d8803c', { font: FAT, edge: '#3a241a', thick: 0.12, wide: 0.88 }); b.dot(0.5, 0.62, 0.24, 0.09, '#d8a048'); b.box(0.12, 0.62, 0.88, 0.7, '#a8402c'); b.dot(0.5, 0.75, 0.24, 0.06, '#c88a3c'); }],
  // ------------------------------------------------ west of s -200: the kiosk of the shops' vouchers, and the painted cabin of the car park
  ...Object.fromEntries(Object.entries({ bons_red: (b) => { b.dot(0.5, 0.36, 0.215, 0.215, '#c8483f'); b.lines(['BONS', 'COMERÇ', 'TGN'], 0.5, 0.29, 0.085, 0.085, '#26337c', { font: FAT, wide: 0.5 }); b.text('COMERÇ', 0.5, 0.375, 0.085, '#e9e4da', { font: FAT, wide: 0.5 }); b.line([[0.27, 0.2], [0.36, 0.13], [0.5, 0.12]], '#e2b33c', 0.014); },
    bons_gold: (b) => { b.dot(0.5, 0.36, 0.2, 0.2, '#e0b04a'); b.lines(['SUMA\'T', 'AL NOSTRE', 'COMERÇ'], 0.5, 0.31, 0.055, 0.052, '#f0e6cc', { weight: 800, wide: 0.42 }); b.lines(['FINS A 50 € DE DESCOMPTE', 'EN LES TEVES COMPRES!'], 0.5, 0.66, 0.05, 0.045, '#dfe0ea', { weight: 800, wide: 0.8 }); b.line([[0.36, 0.8], [0.42, 0.77], [0.48, 0.81], [0.54, 0.77], [0.6, 0.81], [0.66, 0.78]], '#e2b33c', 0.014); },
  }).map(([name, draw]) => [name, [2, 2.2, 170, (b) => { b.box(0, 0, 1, 1, '#2a3f9a'); b.dot(0.04, 0.02, 0.17, 0.1, '#c8483f'); b.dot(0.02, 0.97, 0.15, 0.1, '#c8483f'); b.dot(0.97, 0.9, 0.07, 0.07, '#e2b33c'); draw(b); b.line([[0.78, 0.05], [0.83, 0.03], [0.88, 0.07], [0.94, 0.05]], '#dfe0ea', 0.012); for (let i = 1; i < 26; i++) b.box(0, i / 26, 1, i / 26 + 0.006, 'rgba(12,18,60,.45)'); }]])),
  tel_band: [3, 0.22, 200, (b) => { b.box(0, 0, 1, 1, '#eceae6'); b.box(0.42, 0, 0.58, 1, '#2c3a80'); b.box(0, 0, 0.05, 1, '#2c3a80'); b.box(0.95, 0, 1, 1, '#2c3a80'); b.text('P', 0.5, 0.52, 0.8, '#f0f0ee', { weight: 800 }); for (const x of [0.25, 0.75]) b.text('telpark', x, 0.5, 0.7, '#d8794c', { weight: 600, wide: 0.16 }); for (const [x, d] of [[0.09, 1], [0.13, 1], [0.38, -1], [0.62, 1], [0.87, -1], [0.91, -1]]) b.shape([[x, 0.1], [x + 0.012 * d, 0.1], [x + 0.03 * d, 0.5], [x + 0.012 * d, 0.9], [x, 0.9], [x + 0.018 * d, 0.5]], '#d8694c'); }],
  // three children of the castells in green shirts and helmets, orange sashes
  tel_canalla: [2.25, 3.2, 150, (b) => {
    b.box(0, 0, 1, 1, '#cfc9ac'); b.shape([[0.3, 0], [0.62, 0], [1, 0.45], [1, 0.75]], '#6d7466'); b.shape([[0.62, 0], [1, 0], [1, 0.42]], '#d9b566'); b.shape([[0, 0.55], [0.3, 0.4], [0.75, 1], [0, 1]], '#dcb968'); b.box(0.29, 0.15, 0.47, 0.28, '#9a9a8e'); for (let i = 0; i < 6; i++) b.box(0.3, 0.16 + i * 0.02, 0.46, 0.17 + i * 0.02, '#4c4e4a');
    for (const [x, y, k] of [[0.72, 0.3, 1.05], [0.8, 0.52, 0.95], [0.2, 0.46, 1.1]]) { b.dot(x, y + 0.24 * k, 0.17 * k, 0.17 * k, '#1f7468'); b.dot(x - 0.06, y + 0.36 * k, 0.13 * k, 0.1 * k, '#d8562c'); b.line([[x - 0.12, y + 0.18 * k], [x - 0.2, y + 0.28 * k], [x - 0.02, y + 0.36 * k]], '#c99474', 0.035); b.dot(x - 0.01, y + 0.06 * k, 0.062 * k, 0.075 * k, '#cf9a7a'); b.dot(x, y - 0.01, 0.085 * k, 0.07 * k, '#1c7a6c'); b.dot(x + 0.03, y - 0.03, 0.03, 0.02, '#3f9a88'); }
  }],
  tel_pillar: [2.05, 3.2, 130, (b) => {
    b.fade(0, 0, 1, 1, '#3f86c4', '#6fa8d4', '#b8cfdc'); for (let i = 0; i < 90; i++) { const y = 0.05 + 0.85 * b.rnd(); b.dot(b.rnd(), y, 0.03 + 0.04 * b.rnd(), 0.02 + 0.02 * b.rnd(), b.rnd() < 0.6 ? 'rgba(240,242,242,.55)' : 'rgba(170,190,205,.5)'); }
    for (const [y, k] of [[0.27, 0.8], [0.5, 0.9], [0.74, 1.05]]) { b.dot(0.52, y + 0.12 * k, 0.065 * k, 0.05 * k, '#e6e2d8'); b.dot(0.52, y + 0.06 * k, 0.075 * k, 0.06 * k, '#2c4a80'); b.box(0.42, y + 0.085 * k, 0.62, y + 0.11 * k, '#23252c'); b.dot(0.52, y, 0.032 * k, 0.034 * k, '#4a3226'); b.line([[0.44, y + 0.04], [0.4, y - 0.02], [0.46, y - 0.04]], '#2c4a80', 0.022); b.line([[0.6, y + 0.04], [0.64, y - 0.02], [0.58, y - 0.04]], '#2c4a80', 0.022); }
    b.shape([[0, 0.9], [0.2, 1], [0, 1]], '#c98a5c'); b.shape([[1, 0.88], [0.8, 1], [1, 1]], '#b87a50');
  }],
  tel_seu: [2.05, 3.2, 130, (b) => {
    b.fade(0, 0, 1, 1, '#7fc0dc', '#cfe2e0', '#e2d2b0'); b.shape([[0.42, 0.52], [0.42, 0.2], [0.5, 0.13], [0.72, 0.09], [0.92, 0.13], [0.96, 0.2], [0.96, 0.52]], '#e4d2a8'); b.dot(0.7, 0.24, 0.045, 0.045, '#b89a70'); b.shape([[0.58, 0.52], [0.58, 0.4], [0.7, 0.3], [0.82, 0.4], [0.82, 0.52]], '#a8845c'); b.shape([[0, 0.15], [0.3, 0.3], [0.3, 0.62], [0, 0.7]], '#d8bf92');
    for (let i = 0; i < 420; i++) b.dot(b.rnd(), 0.56 + 0.36 * b.rnd(), 0.012, 0.01, ['#c84a3c', '#3c6aa0', '#e8d8b0', '#7a4a3a', '#d8a83c', '#4a7a5a'][Math.floor(b.rnd() * 6)]); for (const [y, n] of [[0.24, 1], [0.36, 2], [0.5, 2], [0.64, 3]]) for (let i = 0; i < n; i++) { const x = 0.45 + (i - (n - 1) / 2) * 0.11; b.dot(x, y + 0.06, 0.03, 0.045, '#c05a6a'); b.dot(x, y + 0.11, 0.025, 0.03, '#ece6da'); b.dot(x, y, 0.014, 0.016, '#6a4634'); }
  }],
  // on the lamps
  ...Object.fromEntries(Object.entries({ sign_p: '', sign_p_motos: 'MOTOS', sign_p_privada: 'Privada', sign_p_left: '←', sign_p_both: '↔' }).map(([name, words]) => [name, [0.62, 0.62, 170, (b) => {
    b.box(0, 0, 1, 1, '#e8ecec'); b.box(0.03, 0.03, 0.97, 0.97, '#2c63ac'); b.text('P', words ? 0.4 : 0.5, words ? 0.42 : 0.5, words ? 0.72 : 0.84, '#f4f4f0', { weight: 700 }); if (words) b.text(words, 0.68, 0.84, words.length > 1 ? 0.16 : 0.28, '#f4f4f0', { weight: 700, wide: 0.5 });
  }]])),
  sign_taxi: [0.72, 0.66, 170, (b) => { b.box(0, 0, 1, 1, '#d8dcdc'); b.box(0.02, 0.03, 0.98, 0.97, '#28509a'); b.text('TAXI', 0.5, 0.4, 0.42, '#f2f2ee', { weight: 700, wide: 0.84 }); b.text('22 14 14', 0.55, 0.7, 0.18, '#f2f2ee', { weight: 700, wide: 0.7 }); b.text('→', 0.55, 0.88, 0.16, '#f2f2ee', { weight: 800 }); }],
  sign_walk: [0.6, 0.6, 170, (b) => { b.box(0, 0, 1, 1, '#2c5fa4'); b.shape([[0.5, 0.07], [0.95, 0.88], [0.05, 0.88]], '#f2f2ee'); const c = '#1c1c1e'; b.dot(0.52, 0.33, 0.045, 0.045, c); b.shape([[0.47, 0.39], [0.57, 0.39], [0.56, 0.6], [0.47, 0.6]], c); b.line([[0.5, 0.58], [0.44, 0.7], [0.37, 0.8]], c, 0.05); b.line([[0.53, 0.58], [0.6, 0.68], [0.65, 0.8]], c, 0.05); b.line([[0.49, 0.42], [0.4, 0.48], [0.38, 0.57]], c, 0.035); b.line([[0.55, 0.42], [0.63, 0.48], [0.67, 0.55]], c, 0.035); for (let i = 0; i < 4; i++) b.box(0.24 + i * 0.15, 0.82, 0.32 + i * 0.15, 0.86, c); }],
  sign_motos: [0.62, 0.5, 170, (b) => { b.box(0, 0, 1, 1, '#2c63ac'); b.text('MOTOS', 0.5, 0.4, 0.34, '#f4f4f0', { weight: 800, wide: 0.86 }); b.text('←  →', 0.5, 0.78, 0.26, '#f4f4f0', { weight: 800 }); }],
  sign_tow: [0.62, 0.86, 170, (b) => { b.box(0, 0, 1, 1, '#e2c02c'); b.dot(0.5, 0.29, 0.25, 0.25, RED); b.dot(0.5, 0.29, 0.2, 0.2, '#f0eee6'); b.box(0.34, 0.22, 0.56, 0.31, '#2a2a2c'); b.box(0.57, 0.25, 0.66, 0.31, '#2a2a2c'); b.lines(['Camions', 'i', 'Autocars'], 0.5, 0.66, 0.12, 0.12, '#2a2a2c', { weight: 700, wide: 0.8 }); }],
  sign_hotel: [0.58, 0.84, 170, (b) => { b.box(0, 0, 1, 0.74, '#dcd4bc'); b.text('→', 0.5, 0.11, 0.16, '#3a342c', { weight: 800 }); b.text('ONLY - SOLO', 0.5, 0.25, 0.09, '#3a342c', { wide: 0.74 }); b.text('HOTEL', 0.5, 0.41, 0.2, '#3a342c', { weight: 700, wide: 0.84 }); b.text('MAX 15 min', 0.5, 0.61, 0.11, '#3a342c', { weight: 700, wide: 0.76 }); b.box(0, 0.77, 1, 1, '#dcd4bc'); b.text('AUTORITZACIÓ', 0.62, 0.84, 0.07, '#3a342c', { weight: 700, wide: 0.6 }); b.box(0.06, 0.85, 0.28, 0.92, '#3a342c'); }],
  ...Object.fromEntries(Object.entries({
    closed: (b) => { b.box(0, 0, 1, 1, '#f2f0ea'); b.dot(0.5, 0.5, 0.475, 0.475, RED); b.box(0.14, 0.41, 0.86, 0.59, '#f2f0ea'); }, noright: (b) => { b.line([[0.42, 0.74], [0.42, 0.42], [0.42, 0.42], [0.66, 0.42]], '#1c1c1e', 0.09); b.shape([[0.6, 0.28], [0.78, 0.42], [0.6, 0.56]], '#1c1c1e'); b.line([[0.24, 0.24], [0.5, 0.5], [0.76, 0.76]], RED, 0.07); },
    noleft: (b) => { b.line([[0.58, 0.74], [0.58, 0.42], [0.58, 0.42], [0.34, 0.42]], '#1c1c1e', 0.09); b.shape([[0.4, 0.28], [0.22, 0.42], [0.4, 0.56]], '#1c1c1e'); b.line([[0.24, 0.76], [0.5, 0.5], [0.76, 0.24]], RED, 0.07); },
    nopark: (b) => { b.dot(0.5, 0.5, 0.36, 0.36, '#2c4f94'); b.line([[0.24, 0.24], [0.5, 0.5], [0.76, 0.76]], RED, 0.09); },
  }).map(([name, draw]) => [`sign_${name}`, [0.62, 0.62, 170, (b) => { b.box(0, 0, 1, 1, RED); b.dot(0.5, 0.5, 0.37, 0.37, '#f2f0ea'); draw(b); }]])),
  // in the streets around: scripts/city/signs_build.py
  ...Object.fromEntries(Object.entries({
    p_load: ['', ['CÀRREGA I DESCÀRREGA', 'de 8 a 13 i de 16 a 20 h']], p_motos_online: ['EN LÍNIA', ['Motos']], p_permit: ['PRIVADA', ['AUTORITZACIÓ']], p_bus: ['↔', ['BUS discrecional', 'màxim 15 minuts']], p_cambra: ['→', ['CAMBRA', 'DE COMERÇ']], p_market: ['→', ['PÀRQUING', 'MERCAT']], p_reserved: ['→', ['RESERVAT', 'GUÀRDIA URBANA I', 'SERVEIS MUNICIPALS']],
  }).map(([name, [words, plate]]) => [`sign_${name}`, [0.62, 0.86, 170, (b) => { parking(b, words, 0.72); board(b, plate); }]])),
  sign_p_bike: [0.62, 0.62, 170, (b) => { parking(b, '', 1, 0.36, 0.42); for (const x of [0.52, 0.72]) { b.dot(x, 0.8, 0.075, 0.075, SNOW); b.dot(x, 0.8, 0.05, 0.05, BLUE); } b.line([[0.52, 0.8], [0.58, 0.68], [0.68, 0.68], [0.72, 0.8]], SNOW, 0.025); b.line([[0.58, 0.68], [0.62, 0.8], [0.68, 0.68]], SNOW, 0.025); b.line([[0.86, 0.6], [0.88, 0.86], [0.95, 0.86]], SNOW, 0.03); }],
  sign_kiss: [0.52, 0.74, 200, (b) => { b.box(0, 0, 1, 0.76, INK); b.box(0.025, 0.018, 0.975, 0.742, '#dc9a34'); b.text('PETÓ I ADEU', 0.5, 0.09, 0.1, INK, { weight: 800, wide: 0.84 }); b.box(0.2, 0.17, 0.8, 0.59, '#1d6a5c'); b.shape([[0.3, 0.49], [0.3, 0.4], [0.38, 0.38], [0.44, 0.29], [0.64, 0.29], [0.7, 0.38], [0.74, 0.4], [0.74, 0.49]], SNOW); for (const x of [0.4, 0.64]) b.dot(x, 0.49, 0.04, 0.04, SNOW); b.text('(Màx. 3 minuts)', 0.5, 0.67, 0.08, INK, { weight: 700, wide: 0.84 }); b.box(0, 0.79, 1, 1, '#d8d6d0'); b.dot(0.13, 0.895, 0.07, 0.07, RED); b.dot(0.13, 0.895, 0.05, 0.05, BLUE); for (const y of [0.84, 0.88, 0.92, 0.96]) b.box(0.28, y - 0.008, 0.92, y + 0.006, '#77756f'); }],
  sign_meter: [0.36, 0.52, 200, (b) => { b.box(0, 0, 1, 1, '#eceeea'); b.box(0.04, 0.03, 0.96, 0.4, '#2468a8'); b.dot(0.36, 0.21, 0.12, 0.09, SNOW, -0.5); b.box(0.62, 0.12, 0.88, 0.16, SNOW); b.box(0.62, 0.22, 0.88, 0.26, SNOW); b.box(0.04, 0.42, 0.96, 0.62, '#e6cc3a'); for (const y of [0.47, 0.53, 0.68, 0.74, 0.8]) b.box(0.12, y, 0.88, y + 0.022, '#4a4a48'); b.dot(0.25, 0.91, 0.04, 0.04, RED); b.box(0.5, 0.88, 0.8, 0.94, '#4a4a48'); }],
  sign_school: [0.6, 0.9, 170, (b) => { b.box(0, 0, 1, 1, INK); b.box(0.02, 0.014, 0.98, 0.986, '#eee9b0'); b.lines(['ZONA', 'ESCOLAR'], 0.5, 0.17, 0.12, 0.13, INK, { weight: 700, wide: 0.8 }); warning(b, 0.36, 0.92); for (const [x, y] of [[0.42, 0.66], [0.58, 0.63]]) { b.dot(x, y, 0.02, 0.02, INK); b.line([[x, y + 0.03], [x, y + 0.1], [x - 0.05, y + 0.18]], INK, 0.025); b.line([[x, y + 0.1], [x + 0.03, y + 0.14], [x + 0.05, y + 0.18]], INK, 0.022); b.line([[x - 0.06, y + 0.08], [x, y + 0.04], [x + 0.06, y + 0.07]], INK, 0.018); } }],
  sign_hump: [0.56, 0.92, 170, (b) => { b.box(0, 0, 1, 1, INK); b.box(0.02, 0.014, 0.98, 0.986, '#e8982c'); warning(b, 0.04, 0.48); b.box(0.32, 0.38, 0.68, 0.4, INK); b.dot(0.5, 0.385, 0.06, 0.05, INK); b.dot(0.5, 0.72, 0.23, 0.23, RED); b.dot(0.5, 0.72, 0.175, 0.175, SNOW); b.text('30', 0.5, 0.72, 0.22, INK, { weight: 800 }); }],
  sign_residential: [0.84, 0.56, 170, (b) => { b.box(0, 0, 1, 1, SNOW); b.box(0.015, 0.02, 0.985, 0.98, '#2468b8'); b.shape([[0.66, 0.34], [0.78, 0.14], [0.92, 0.34]], SNOW); b.box(0.7, 0.34, 0.88, 0.58, SNOW); b.box(0.76, 0.42, 0.82, 0.58, '#2468b8'); b.box(0.36, 0.22, 0.58, 0.31, SNOW); b.box(0.41, 0.14, 0.54, 0.22, SNOW); for (const x of [0.41, 0.53]) b.dot(x, 0.32, 0.04, 0.04, SNOW); person(b, 0.19, 0.3, 0.6); person(b, 0.5, 0.55, 0.34); b.line([[0.6, 0.55], [0.76, 0.72], [0.93, 0.88]], SNOW, 0.035); }],
  sign_lanes: [0.62, 0.62, 170, (b) => { b.box(0, 0, 1, 1, SNOW); b.box(0.03, 0.03, 0.97, 0.97, BLUE); arrow(b, 0.34, 0.14, 0.86, RED, 0.08); arrow(b, 0.66, 0.86, 0.12, SNOW, 0.09); }],
  ...Object.fromEntries(Object.entries({
    blank: [''], // Unreadable supplementary plate.
    truck: ['3,5 t'], except: ['EXCEPTE', 'AUTORITZATS'], vehicles: ['VEHICLES', 'AUTORITZATS'], emergency: ['SERVEIS', "D'EMERGÈNCIES"], parking: ['EXCEPTE PÀRQUING'], theatre: ['VEHICLES AUTORITZATS', 'TEATRE TARRAGONA I', 'SUBDELEGACIÓ DE DEFENSA'], security: ['ZONA DE', 'SEGURETAT'],
    '24h': ['24 h.'], square: ['A TOTA', 'LA PLAÇA'], load: ['8-13 h i 16-19 h', 'Excepte càrrega', 'i descàrrega'], social: ['EXCEPTE', 'SERVEIS SOCIALS'], transport: ['RESERVAT EXCEPTE', 'TRANSPORT PÚBLIC'], sunday: ['Diumenge de 6-16 h.'], load_8_12: ['Càrrega i descàrrega', '08-12 HS'],
    load_parking: ['EXCEPTE PÀRQUING I', 'CÀRREGA I DESCÀRREGA', 'DE 6 H A 11 H'], load_6_11: ['Excepte càrrega i', 'descàrrega de 6h a 11h'], rubbish: ['EXCEPTE CAMIÓ', 'RECOLLIDA DE BROSSA'], '60m': ['60 m'], hotel: ['PARKING', 'PERSONAL HOTEL'], territorial: ['RESERVAT', 'SERVEI TERRITORIAL'], load_9_11: ['Excepte', 'càrrega i descàrrega', '9.30 - 11.30 h'],
  }).map(([name, words]) => [`sign_t_${name}`, [0.62, 0.24, 170, (b) => { b.box(0, 0, 1, 1, INK); b.box(0.015, 0.04, 0.985, 0.96, '#e6e4dc'); const n = words.length; b.lines(words, 0.5, 0.5 - (n - 1) * 0.42 / n, 0.84 / n, [0, 0.5, 0.36, 0.25][n], INK, { weight: 700, wide: 0.9 }); }]])),
  sign_novehicles: [0.62, 0.62, 170, ring], sign_novehicles_motos: [0.62, 0.62, 170, (b) => { ring(b); b.lines(['EXCEPTE', 'MOTOS'], 0.5, 0.45, 0.12, 0.11, INK, { weight: 700, wide: 0.5 }); }],
  sign_notrucks: [0.62, 0.62, 170, (b) => { ring(b); b.box(0.26, 0.38, 0.56, 0.58, INK); b.box(0.59, 0.44, 0.73, 0.58, INK); for (const x of [0.34, 0.48, 0.66]) b.dot(x, 0.61, 0.04, 0.04, INK); }],
  sign_left: [0.62, 0.62, 170, (b) => { blue(b); sideways(b, 0.5, 0.84, 0.14, SNOW, 0.1); }], sign_right: [0.62, 0.62, 170, (b) => { blue(b); sideways(b, 0.5, 0.16, 0.86, SNOW, 0.1); }],
  sign_leftturn: [0.62, 0.62, 170, (b) => { blue(b); bent(b, -1); }], sign_rightturn: [0.62, 0.62, 170, (b) => { blue(b); bent(b, 1); }],
  sign_leftright: [0.62, 0.62, 170, (b) => { blue(b); b.box(0.455, 0.42, 0.545, 0.82, SNOW); sideways(b, 0.42, 0.5, 0.14, SNOW, 0.09); sideways(b, 0.42, 0.5, 0.86, SNOW, 0.09); }],
  sign_keepright: [0.62, 0.62, 170, (b) => { blue(b); b.shape([[0.24, 0.31], [0.31, 0.24], [0.63, 0.56], [0.56, 0.63]], SNOW); b.shape([[0.76, 0.76], [0.74, 0.44], [0.44, 0.74]], SNOW); }],
  sign_round: [0.62, 0.62, 170, (b) => { blue(b); for (let i = 0; i < 3; i++) { const at = (a, r) => { const q = i * 2.094 - a; return [0.5 + Math.cos(q) * r, 0.5 + Math.sin(q) * r]; }; b.line([at(0, 0.27), at(0.4, 0.28), at(0.8, 0.28), at(1.2, 0.27)], SNOW, 0.09); b.shape([at(1.15, 0.13), at(1.15, 0.41), at(1.75, 0.27)], SNOW); } }],
  sign_twoway: [0.7, 0.62, 170, (b) => { danger(b); arrow(b, 0.44, 0.44, 0.8, INK, 0.045); arrow(b, 0.56, 0.8, 0.44, INK, 0.045); }],
  sign_warnwalk: [0.7, 0.62, 170, (b) => { danger(b); walker(b, 0.5, 0.42, 0.33); for (const x of [0.28, 0.4, 0.52, 0.64]) b.box(x, 0.77, x + 0.07, 0.83, INK); }],
  sign_warnhump: [0.7, 0.62, 170, (b) => { danger(b); b.box(0.27, 0.74, 0.73, 0.78, INK); b.shape([[0.36, 0.75], [0.44, 0.63], [0.56, 0.63], [0.64, 0.75]], INK); }],
  sign_deadend: [0.62, 0.62, 170, (b) => { b.box(0, 0, 1, 1, SNOW); b.box(0.03, 0.03, 0.97, 0.97, BLUE); b.box(0.43, 0.36, 0.57, 0.86, SNOW); b.box(0.24, 0.2, 0.76, 0.36, SNOW); b.box(0.27, 0.22, 0.73, 0.34, RED); }],
  sign_p_wheel: [0.62, 0.62, 170, (b) => { parking(b, '', 1, 0.42, 0.4); b.dot(0.7, 0.62, 0.03, 0.03, SNOW); b.line([[0.7, 0.67], [0.7, 0.76], [0.8, 0.76], [0.84, 0.86]], SNOW, 0.035); b.line([[0.66, 0.74], [0.64, 0.88], [0.77, 0.86]], SNOW, 0.025); b.text('→', 0.34, 0.86, 0.16, SNOW, { weight: 800 }); }],
  sign_p_saavedra: [0.56, 0.92, 170, (b) => { b.box(0, 0, 1, 1, SNOW); b.box(0.025, 0.015, 0.975, 0.985, BLUE); b.text('P', 0.5, 0.36, 0.52, SNOW, { weight: 700 }); b.text('SAAVEDRA', 0.5, 0.67, 0.08, SNOW, { weight: 700, wide: 0.7 }); sideways(b, 0.83, 0.18, 0.82, SNOW, 0.06); }],
  sign_p_hours: [0.56, 0.9, 170, (b) => { b.box(0, 0, 1, 1, INK); b.box(0.02, 0.012, 0.98, 0.988, SNOW); b.dot(0.27, 0.2, 0.12, 0.12, RED); b.dot(0.27, 0.2, 0.09, 0.09, BLUE); b.line([[0.14, 0.12], [0.27, 0.2], [0.4, 0.28]], RED, 0.025); b.text('P', 0.72, 0.2, 0.32, INK, { weight: 800 }); for (const x of [0.08, 0.54]) for (let y = 0.42; y < 0.84; y += 0.06) b.box(x, y, x + 0.36, y + 0.022, '#77756f'); }],
  sign_zone10: [0.56, 0.92, 170, (b) => { b.box(0, 0, 1, 1, INK); b.box(0.02, 0.012, 0.98, 0.988, SNOW); b.lines(['Zona de prioritat', 'per a vianants'], 0.5, 0.1, 0.075, 0.07, INK, { weight: 700, wide: 0.86 }); b.box(0.08, 0.26, 0.92, 0.6, BLUE); person(b, 0.26, 0.34, 0.2); for (const x of [0.52, 0.78]) { b.dot(x, 0.49, 0.06, 0.06, SNOW); b.dot(x, 0.49, 0.042, 0.042, BLUE); } b.line([[0.52, 0.49], [0.6, 0.38], [0.72, 0.38], [0.78, 0.49]], SNOW, 0.018); b.dot(0.28, 0.8, 0.125, 0.125, RED); b.dot(0.28, 0.8, 0.095, 0.095, SNOW); b.text('10', 0.28, 0.8, 0.11, INK, { weight: 800 }); b.dot(0.72, 0.8, 0.125, 0.125, RED); b.dot(0.72, 0.8, 0.095, 0.095, BLUE); b.line([[0.58, 0.72], [0.72, 0.8], [0.86, 0.88]], RED, 0.025); }],
  sign_school_speed: [0.6, 1.15, 170, (b) => { b.box(0, 0, 1, 1, INK); b.box(0.02, 0.012, 0.98, 0.988, '#dfe23a'); warning(b, 0.05, 0.47); walker(b, 0.42, 0.27, 0.15); walker(b, 0.58, 0.27, 0.15); b.text('VOSTÈ VA A', 0.5, 0.56, 0.08, INK, { weight: 700, wide: 0.84 }); b.box(0.1, 0.63, 0.9, 0.94, INK); b.text('km/h', 0.76, 0.86, 0.06, SNOW, { wide: 0.2 }); }],
  sign_stop: [0.62, 0.62, 170, (b) => { b.box(0, 0, 1, 1, SNOW); b.shape(eight(0.035), RED); b.text('STOP', 0.5, 0.5, 0.36, SNOW, { weight: 800, wide: 0.8 }); }],
  sign_give: [0.7, 0.62, 170, (b) => { b.box(0, 0, 1, 1, RED); b.shape([[0.17, 0.12], [0.83, 0.12], [0.5, 0.78]], SNOW); }],
  sign_ahead: [0.62, 0.62, 170, (b) => { b.box(0, 0, 1, 1, SNOW); b.dot(0.5, 0.5, 0.475, 0.475, BLUE); arrow(b, 0.5, 0.84, 0.13, SNOW, 0.1); }],
  sign_oncoming: [0.62, 0.62, 170, (b) => { b.box(0, 0, 1, 1, RED); b.dot(0.5, 0.5, 0.39, 0.39, SNOW); arrow(b, 0.38, 0.24, 0.78, INK, 0.08); arrow(b, 0.62, 0.76, 0.22, RED, 0.08); }],
  sign_nostop: [0.62, 0.62, 170, (b) => { ban(b); b.line([[0.78, 0.22], [0.5, 0.5], [0.22, 0.78]], RED, 0.1); }],
  sign_nopark_load: [0.62, 0.62, 170, (b) => { ban(b); b.box(0.4, 0.39, 0.6, 0.61, SNOW); b.text('P', 0.5, 0.5, 0.2, INK, { weight: 800 }); b.text('Càrrega i descàrrega', 0.5, 0.25, 0.08, SNOW, { wide: 0.5 }); b.text('8-13 i 16-19 h', 0.5, 0.74, 0.08, SNOW, { wide: 0.46 }); b.text('↔', 0.5, 0.91, 0.14, SNOW, { weight: 800 }); }],
  sign_nopark_wheel: [0.62, 0.62, 170, (b) => { ban(b); b.box(0.39, 0.38, 0.61, 0.62, SNOW); b.dot(0.48, 0.43, 0.02, 0.02, INK); b.line([[0.48, 0.46], [0.48, 0.52], [0.55, 0.52], [0.57, 0.58]], INK, 0.022); b.line([[0.45, 0.5], [0.44, 0.59], [0.53, 0.58]], INK, 0.016); b.text('RESERVAT', 0.5, 0.26, 0.1, SNOW, { weight: 700, wide: 0.5 }); b.text('↔', 0.5, 0.91, 0.14, SNOW, { weight: 800 }); }],
};

let again = null, ready = null;
/** The first picture waits for it. */
export const sheetsReady = () => ready;
/** The card was lost and is back: the picture, which is not kept, is painted anew. */
export const renewSheets = () => again?.();

/** The drawing packed for the card, a quarter of the memory. `sheetsReady` tells when it is there. */
function packedMap(canvas, paint) {
  const map = new THREE.CompressedTexture([], canvas.width, canvas.height, THREE.RGBA_BPTC_Format); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter;
  const send = async () => { const image = await createImageBitmap(canvas, { imageOrientation: 'flipY' }); canvas.width = canvas.height = 1; map.mipmaps = await packed(image, true); map.needsUpdate = true; map.onUpdate = () => { map.onUpdate = null; map.mipmaps = []; }; };
  ready = send(); again = () => { map.dispose(); paint(); send().catch((e) => console.error('sheets', e.message)); };
  return map;
}

/** All of them painted into one picture. `at(name, u0, u1)` gives the part of it that a sheet takes: [left, foot, right, top]. */
export function paintSheets() {
  const canvas = document.createElement('canvas'), spots = {}, k = canvas.getContext('2d'), list = Object.entries(SHEETS).map(([name, [w, h, fine, draw]]) => ({ name, draw, w: Math.round(w * fine), h: Math.round(h * fine) })).sort((a, b) => b.h - a.h || (a.name < b.name ? -1 : 1));
  const at = (name, u0 = 0, u1 = 1) => { const [a, b, c, d] = spots[name] || [0, 0, 0, 0]; return [a + (c - a) * u0, b, a + (c - a) * u1, d]; };
  const paint = () => {
    canvas.width = WIDE * SCALE; canvas.height = TALL * SCALE; k.scale(SCALE, SCALE);
    let x = GAP, y = GAP, row = 0;
    list.forEach(({ name, draw, w, h }) => {
      if (x + w + GAP > WIDE) { x = GAP; y += row + GAP * 2; row = 0; }
      if (y + h + GAP > TALL) { console.error('no room for the sheet', name); return; }
      row = Math.max(row, h);
      k.save(); k.translate(x, y); k.beginPath(); k.rect(0, 0, w, h); k.clip();
      draw(new Brush(k, w, h, [...name].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 99991, 7)));
      k.restore();
      spots[name] = [(x + 1) / WIDE, 1 - (y + h - 1) / TALL, (x + w - 1) / WIDE, 1 - (y + 1) / TALL];
      x += w + GAP * 2;
    });
  };
  paint();
  if (packsPictures()) return { map: packedMap(canvas, paint), at };
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const send = () => { map.needsUpdate = true; map.onUpdate = () => { map.onUpdate = null; canvas.width = canvas.height = 1; }; };   // once it is on the card the drawing is not needed
  send(); again = () => { paint(); send(); };
  return { map, at };
}
