import * as THREE from 'three';
import { shapes, buildSection, opening, shade, skin } from './core.js';
import { floorOf } from './floors.js';

// Words that came later: porches, columns, slanting members, gables, domes, patches and paintings. Every one has a cheap version for the distance.
const { PI, sin, cos, abs, min, max, hypot, round, ceil } = Math, TAU = PI * 2;
const mix = (a, b, t) => a + (b - a) * t, lim = (v, a, b) => min(b, max(a, v)), low = (s) => String(s || '').toLowerCase(), has = (s, ...w) => w.some((k) => s.includes(k));
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const STONE = { m: 'concrete', t: [196, 184, 162] };
/** Single stones: the walling skins would draw joints on them. */
const block = (s) => ({ ...s, lin: undefined, m: { ashlar: 'concrete', rusticated: 'concrete', travertine: 'concrete', granite: 'concrete', masonry_old: 'stucco_rough', ashlar_rough: 'stucco_rough' }[s.m] || s.m });

// ------------------------------------------------ shapes
/** The front turned to run from p to q, [x, o] each: x = 0 at p, its outside on the left of that way. */
export function between(f, p, q, from = 0) {
  const g = Object.create(f), a = f.world(p[0], 0, p[1]), l = hypot(q[0] - p[0], q[1] - p[1]) || 1, x = (q[0] - p[0]) / l, o = (q[1] - p[1]) / l;
  g.X = [f.X[0] * x + f.O[0] * o, f.X[1] * x + f.O[1] * o]; g.O = [-f.X[0] * o + f.O[0] * x, -f.X[1] * o + f.O[1] * x];
  g.left = [a[0] - g.X[0] * from, a[2] - g.X[1] * from]; g.len = l + from;
  return g;
}

/** Turned work round an upright axis at x, o; rows [[radius, h], ...] from the foot up. Two rows at one height make an edge. `from`, `to`: part of the turn. */
export function lathe(f, rows, x, o, s, n = 12, from = 0, to = TAU) {
  const N = (i, j) => { const [a, b] = [rows[i], rows[j]], l = hypot(b[1] - a[1], b[0] - a[0]) || 1; return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; };
  for (let i = 0; i + 1 < rows.length; i++) {
    const [r0, h0] = rows[i], [r1, h1] = rows[i + 1], own = N(i, i + 1);
    if (hypot(r1 - r0, h1 - h0) < 1e-5) continue;
    const soft = (j, k) => { if (j < 0 || k >= rows.length) return own; const m = N(j, k), d = m[0] * own[0] + m[1] * own[1]; if (d < 0.75) return own; const v = [m[0] + own[0], m[1] + own[1]], l = hypot(...v); return [v[0] / l, v[1] / l]; }, u = soft(i - 1, i), v = soft(i + 1, i + 2);
    for (let k = 0; k < n; k++) {
      const a = from + (to - from) * k / n, b = from + (to - from) * (k + 1) / n, P = (r, h, t) => [x + sin(t) * r, h, o + cos(t) * r], M = (m, t) => [sin(t) * m[0], m[1], cos(t) * m[0]];
      if (r0 > 1e-4) f.tri(P(r0, h0, a), P(r0, h0, b), P(r1, h1, b), s, [M(u, a), M(u, b), M(v, b)]);
      if (r1 > 1e-4) f.tri(P(r0, h0, a), P(r1, h1, b), P(r1, h1, a), s, [M(u, a), M(v, b), M(v, a)]);
    }
  }
}

/** A block whose foot is wider than its head: half widths a0 (x) and b0 (o) at h0, a1 and b1 at h1. */
function taper(f, x, o, h0, h1, a0, b0, a1, b1, s, top = false) {
  const F = [[-1, 1], [1, 1], [1, -1], [-1, -1]], N = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]], P = ([u, v], up) => [x + u * (up ? a1 : a0), up ? h1 : h0, o + v * (up ? b1 : b0)];
  F.forEach((p, i) => { const q = F[(i + 1) % 4]; f.quad(P(p, 0), P(q, 0), P(q, 1), P(p, 1), s, N[i]); });
  if (top) f.quad(...F.map((p) => P(p, 1)), s, [0, 1, 0]);
}

/**
 * A column about x, o from h0 to h1. how: {style: round | square | octagonal | battered, w, foot (width below of a battered one),
 * base: false for none, capital: plain | moulded | leaves | scrolls | none, skin}. `deep`: half its measure across, for square ones.
 */
export function column(f, x, o, h0, h1, how, s, deep = 0) {
  const style = low(how.style) || 'square', w = how.w || 0.4, r = w / 2, H = h1 - h0, cap = low(how.capital ?? (style === 'battered' ? 'none' : 'plain')), base = how.base !== false && style !== 'battered', round_ = has(style, 'round'), d = round_ || has(style, 'octa') ? r : deep || r;
  if (H < 0.05) return;
  if (!f.fine) { taper(f, x, o, h0, h1, (how.foot || w) / 2 * (round_ ? 0.88 : 1), (how.foot ? how.foot / w : 1) * d, r * (round_ ? 0.88 : 1), d, s); return; }
  if (has(style, 'batter')) { taper(f, x, o, h0, h1, (how.foot || w * 1.4) / 2, d + ((how.foot || w * 1.4) - w) / 2, r, d, s); return; }
  const single = block(s), b = base ? min(w * 0.42, H * 0.12) : 0, k = cap === 'none' ? 0 : min(w * (has(cap, 'leaves', 'scroll') ? 0.95 : 0.5), H * 0.24), a = h0 + b, e = h1 - k, flare = has(cap, 'leaves', 'scroll') ? 1.35 : 1.28;
  if (round_ || has(style, 'octa')) {
    const n = has(style, 'octa') ? 8 : w > 0.3 ? 16 : 10, turn = n === 8 ? PI / 8 : 0;
    lathe(f, [[r, a], [r * 1.0, a + (e - a) * 0.35], [r * (how.taper ?? 0.9), e]], x, o, has(style, 'octa') ? s : single, n, turn, turn + TAU);
    if (b) { f.box(x - r * 1.28, x + r * 1.28, h0, h0 + b * 0.34, o - r * 1.28, o + r * 1.28, single, 'b'); lathe(f, [[r * 1.24, h0 + b * 0.34], [r * 1.3, h0 + b * 0.46], [r * 1.22, h0 + b * 0.6], [r * 1.06, h0 + b * 0.68], [r * 1.06, h0 + b * 0.76], [r * 1.14, h0 + b * 0.88], [r, a]], x, o, single, n); }
    if (k) {
      const q = r * (how.taper ?? 0.9), top = h1 - k * 0.24, rows = has(cap, 'leaves', 'scroll') ? [[q * 1.1, e], [q * 1.12, e + k * 0.06], [q, e + k * 0.1], [q * 1.02, e + k * 0.45], [q * 1.2, top]] : [[q * 1.12, e], [q * 1.12, e + k * 0.14], [q, e + k * 0.16], [q, e + k * 0.36], [q * 1.1, e + k * 0.42], [r * flare, top]];
      lathe(f, rows, x, o, single, n); f.box(x - r * flare * 1.06, x + r * flare * 1.06, top, h1, o - r * flare * 1.06, o + r * flare * 1.06, single);
      if (has(cap, 'leaves')) for (const [m, up, off] of [[8, 0.45, 0], [8, 0.78, 0.5]]) for (let i = 0; i < m; i++) {   // two rows whose tips curl outward
        const t = TAU * (i + off) / m, v = PI / m * 0.8, P = (u, h, z) => [x + sin(t + u) * z, e + k * 0.1 + (top - e) * h, o + cos(t + u) * z], u = [sin(t), 0.2, cos(t)], y = up * 0.82;
        f.tri(P(-v, 0, q * 1.04), P(0, 0, q * 1.14), P(0, y, q * 1.24), single, u); f.tri(P(v, 0, q * 1.04), P(0, 0, q * 1.14), P(0, y, q * 1.24), single, u);
        f.tri(P(-v, 0, q * 1.04), P(-v, y * 0.8, q * 1.1), P(0, y, q * 1.24), single, u); f.tri(P(v, 0, q * 1.04), P(v, y * 0.8, q * 1.1), P(0, y, q * 1.24), single, u);
        f.quad(P(-v * 0.8, y * 0.86, q * 1.14), P(v * 0.8, y * 0.86, q * 1.14), P(v * 0.4, y * 0.8, q * 1.5), P(-v * 0.4, y * 0.8, q * 1.5), single, [sin(t), 1, cos(t)]);
      }
      if (has(cap, 'scroll', 'leaves')) for (const p of [-1, 1]) for (const z of has(cap, 'scroll') ? [1] : [1, -1]) {   // rolls at the corners
        const c = [x + p * r * flare * 0.95, top - k * 0.13, o + z * r * flare * 0.95], R = k * (has(cap, 'scroll') ? 0.24 : 0.13), at = (i, y, g) => [c[0] + cos(TAU * i / 10) * R * g, c[1] + sin(TAU * i / 10) * R * g, y];
        for (let i = 0; i < 10; i++) { f.tri([c[0], c[1], c[2] + z * 0.02], at(i, c[2], 1), at(i + 1, c[2], 1), single, [0, 0, z]); f.quad(at(i, c[2], 1), at(i + 1, c[2], 1), at(i + 1, o, 1), at(i, o, 1), single, [cos(TAU * (i + 0.5) / 10), sin(TAU * (i + 0.5) / 10), 0]); }
      }
    }
    return;
  }
  f.quad([x - r, a, o - d], [x + r, a, o - d], [x + r, e, o - d], [x - r, e, o - d], s, [0, 0, -1]); f.box(x - r, x + r, a, e, o - d, o + d, s, 'tb');
  const ring = (h, t, out) => { f.box(x - r - out, x + r + out, h, h + t, o - d - out, o + d + out, single); f.quad([x - r - out, h, o - d - out], [x + r + out, h, o - d - out], [x + r + out, h + t, o - d - out], [x - r - out, h + t, o - d - out], single, [0, 0, -1]); };
  if (b) { ring(h0, b * 0.62, w * 0.09); ring(h0 + b * 0.62, b * 0.38, w * 0.05); }
  if (k) { ring(e, k * 0.18, w * 0.05); f.box(x - r, x + r, e + k * 0.18, h1 - k * 0.55, o - d, o + d, single, 'tb'); ring(h1 - k * 0.55, k * 0.22, w * 0.07); ring(h1 - k * 0.33, k * 0.33, w * 0.14); }
}

// ------------------------------------------------ porches
const springOf = (g) => { const l = opening(g, 14); return l.length > 4 ? l[1][1] : g.h1; };
/** Several openings of one porch may be written with `xs`: they are not several porches. */
export const gathered = (list = []) => list.map((g) => (g.kind !== 'porch' || !g.xs?.length ? g : { ...g, xs: undefined, openings: g.xs.map((x) => ({ x0: x, x1: x + g.x1 - g.x0 })) }));

/** A porch stands among the things of the ground floor as its openings, so that the wall is cut and mouldings stop; the first one carries the whole. */
export function split(c) {
  c.ground = c.ground.flatMap((g) => {
    if (g.kind !== 'porch') return [g];
    const { openings, sign, ...rest } = g, thick = g.thick ?? 0.5, at = (openings?.length ? openings : [{}]).map((q) => ({ ...rest, h0: g.h0, h1: g.h1, x0: g.x0, x1: g.x1, ...q, depth: thick, jamb: [true, true] })).sort((p, q) => p.x0 - q.x0), out = [...at], own = ['round', 'octa', 'batter'].some((k) => low(g.piers?.style).includes(k)) || g.piers?.w;
    at.forEach((a, i) => {
      const b = at[i + 1];
      if (!b || !own || b.x0 - a.x1 > 1.6) return;
      a.jamb[1] = b.jamb[0] = false;
      out.push({ kind: 'porch', gap: true, x0: a.x1, x1: b.x0, h0: max(a.h0, b.h0), h1: min(springOf(a), springOf(b)), depth: thick, jamb: [false, false] });
    });
    at[0].porch = { ...g, thick, at }; if (sign) at[0].sign = sign;
    return out;
  });
}

const FLOOR = { m: 'granite', t: [150, 142, 130] };
/** The room behind the openings: floor, ceiling, walls with whatever stands on them, columns. */
export function porch(f, c, g) {
  const p = g.porch, T = p.thick, face = c.outAt((g.x0 + g.x1) / 2, g.h1 - 0.05), at = p.at, F = p.level ?? min(...at.map((q) => q.h0)), high = max(...at.map((q) => q.h1)), deep = p.deep ?? 3;
  const [X0, X1] = p.inner || [max(c.x0 + 0.05, at[0].x0 - 0.35), min(c.x1 - 0.05, at.at(-1).x1 + 0.35)], stone = skin(p.wall, 'stucco_smooth', c.skinAt((X0 + X1) / 2, high + 0.03).t), roof = p.ceiling || {}, vault = low(roof.style).includes('vault'), H = roof.h ?? high + (vault ? 0.3 : 0.12), S = vault ? H - min((X1 - X0) / 2, H - F - 1) : H;
  const back = face - T, plan = (p.plan || [[X0, -T], [X0, -T - deep], [X1, -T - deep], [X1, -T]]).map(([x, o]) => [x, face + o]), sides = plan.slice(1).map((q, i) => [plan[i], q]), long = sides.map(([a, b]) => hypot(a[0] - b[0], a[1] - b[1])), rear = sides.length < 3 ? long.indexOf(max(...long)) : long.slice(1, -1).indexOf(max(...long.slice(1, -1))) + 1;
  const sum = (v) => v[0] * f.O[0] + v[2] * f.O[1], zero = sum(f.world(0, 0, back)), far = max(0.5, back - min(...plan.map((q) => q[1])));
  // Under the house it is darker, the more so the further in.
  const q = Object.create(f), dimmed = new Map(), bright = p.light ?? 0.62;
  q.tri = function (a, b, d, s, n) {
    if (s.t[0] > 255) { f.tri.call(this, a, b, d, s, n); return; }
    const z = [a, b, d].map((k) => sum(this.world(...k))), in0 = round(lim((zero - (min(...z) + max(...z)) / 2) / far, 0, 1) * 3); let m = dimmed.get(s);
    if (!m) dimmed.set(s, m = []);
    f.tri.call(this, a, b, d, m[in0] ??= shade(s, mix(min(1, bright + 0.28), bright, in0 / 3)), n);
  };
  const flat = (line, h, s, up) => { const v = line.map((k) => new THREE.Vector2(...k)); for (const t of THREE.ShapeUtils.triangulateShape(v, [])) q.tri(...t.map((i) => [line[i][0], h, line[i][1]]), s, [0, up, 0]); };
  const tile = skin(p.floor, FLOOR.m, FLOOR.t);
  // A floor level with the street begins at the paving, wherever that is, and comes to its own height at the back.
  const o1 = back - deep, { joins, height: floorAt } = floorOf({ g: p, at, F, T, X0, X1, deep, face }, f.street);
  if (deep || p.plan) {
    if (f.fine && !p.plan && p.floor?.checker) {
      const { size, t } = p.floor.checker, alternate = { ...tile, t };
      const step = max(0.1, size || 0.3), n = Math.ceil((X1 - X0) / step), m = Math.ceil(deep / step);
      const point = (i, j) => {
        const x = min(X1, X0 + i * step), o = max(o1, back - j * step);
        return [x, floorAt(x, o), o];
      };
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        q.quad(point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1), (i + j) % 2 ? alternate : tile, [0, 1, 0]);
      }
    } else if (!joins) flat(plan, F, tile, 1);
    else if (p.plan) { const v = plan.map((k) => new THREE.Vector2(...k)); for (const t of THREE.ShapeUtils.triangulateShape(v, [])) q.tri(...t.map((i) => [plan[i][0], floorAt(...plan[i]), plan[i][1]]), tile, [0, 1, 0]); }
    else { const n = f.fine ? 8 : 4, m = f.fine ? 6 : 3, P = (i, j) => { const x = mix(X0, X1, i / n), o = mix(back, o1, j / m); return [x, floorAt(x, o), o]; }; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) q.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), tile, [0, 1, 0]); }
    if (!vault) flat(plan, H, skin(roof.skin, 'stucco_smooth', stone.t), -1);
    else { const m = (X0 + X1) / 2, r = (X1 - X0) / 2, n = f.fine ? 14 : 6, o1 = back - deep, s = skin(roof.skin, 'stucco_smooth', stone.t), P = (i, o) => [m - cos(PI * i / n) * r, S + sin(PI * i / n) * (H - S), o], N = (i) => [cos(PI * i / n), -sin(PI * i / n), 0]; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const u = mix(back, o1, j / 3), v = mix(back, o1, (j + 1) / 3); q.tri(P(i, u), P(i + 1, u), P(i + 1, v), s, [N(i), N(i + 1), N(i + 1)]); q.tri(P(i, u), P(i + 1, v), P(i, v), s, [N(i), N(i + 1), N(i)]); } }
    if (low(roof.style).includes('beam')) {
      const wood = skin(roof.beams, 'wood_old', [96, 72, 52]), size = roof.size || 0.16, pitch = roof.pitch || 0.6, over = low(roof.style).includes('across'), o0 = min(...plan.map((k) => k[1])), n = f.fine ? max(1, round((over ? back - o0 : X1 - X0) / pitch)) : 2;
      for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; if (over) { const o = mix(o0, back, t); q.box(X0, X1, H - size * 1.25, H, o - size / 2, o + size / 2, wood, 't'); q.quad([X0, H - size * 1.25, o - size / 2], [X1, H - size * 1.25, o - size / 2], [X1, H, o - size / 2], [X0, H, o - size / 2], wood, [0, 0, -1]); } else { const x = mix(X0, X1, t); q.box(x - size / 2, x + size / 2, H - size * 1.25, H, o0, back, wood, 'tf'); } }
    }
    sides.forEach(([a, b], i) => {
      const what = i === rear ? p.back : i ? i === sides.length - 1 ? p.right : null : p.left;
      if (what === 'open') return;
      const from = i === rear ? a[0] : 0, k = between(q, a, b, from), name = `${i}`;
      buildSection(k, { skin: stone, low: F - 0.4, ...(typeof what === 'object' ? what : {}), x0: from, x1: k.len, top: i === rear ? H : S }, `porch ${name}`);
    });
    if ([p.left, p.right, p.back].includes('open')) {   // one sees the wall of the arches from behind
      const k = between(q, [X1, back], [X0, back]), at2 = c.ground.filter((o) => o.kind === 'porch' && o.x0 > X0 - 0.01 && o.x1 < X1 + 0.01).map((o) => ({ kind: 'hole', gap: true, bare: true, x0: X1 - o.x1, x1: X1 - o.x0, h0: o.h0, h1: o.h1, head: o.gap ? 'flat' : o.head, rise: o.rise }));
      buildSection(k, { skin: stone, low: F - 0.4, x0: 0, x1: k.len, top: S, ground: at2 }, 'porch wall');
    }
  }
  if (!deep && !p.plan && f.fine) {   // the room is written on another wall: only the back of this one, for who looks out of it
    const k = between(q, [X1, back], [X0, back]); buildSection(k, { skin: stone, low: F - 0.4, x0: 0, x1: k.len, top: H, ground: c.ground.filter((o) => o.kind === 'porch' && o.x0 > X0 - 0.01 && o.x1 < X1 + 0.01).map((o) => ({ kind: 'hole', gap: true, bare: true, x0: X1 - o.x1, x1: X1 - o.x0, h0: o.h0, h1: o.h1, head: o.gap ? 'flat' : o.head, rise: o.rise })) }, 'porch wall');
  }
  const wall = c.skinAt((g.x0 + g.x1) / 2, F - 0.05);
  for (const o of c.ground) if (o.kind === 'porch' && o.x0 >= at[0].x0 - 0.01 && o.x1 <= at.at(-1).x1 + 0.01) {
    const n = joins ? 4 : 1; for (let i = 0; i < n; i++) { const a = mix(o.x0, o.x1, i / n), b = mix(o.x0, o.x1, (i + 1) / n), A = floorAt(a, back), B = floorAt(b, back); f.quad([a, A, face + 0.01], [b, B, face + 0.01], [b, B, back], [a, A, back], shade(tile, 0.92), [0, 1, 0]); if (!deep) f.quad([a, A - 0.006, back], [b, B - 0.006, back], [b, B - 0.006, back - 0.15], [a, A - 0.006, back - 0.15], shade(tile, 0.8), [0, 1, 0]); if (F > -0.4) f.quad([a, -0.6, face + 0.01], [b, -0.6, face + 0.01], [b, B, face + 0.01], [a, A, face + 0.01], p.floor ? tile : wall, [0, 0, 1]); }
    if (!o.gap) continue;
    f.quad([o.x0, o.h1, face], [o.x1, o.h1, face], [o.x1, o.h1, back], [o.x0, o.h1, back], c.skinAt(o.x0, o.h1 + 0.02), [0, -1, 0]);
    const how = { w: (o.x1 - o.x0) * 0.86, ...p.piers }; column(f, (o.x0 + o.x1) / 2, face - T / 2, floorAt((o.x0 + o.x1) / 2, back), o.h1, how, skin(how.skin, 'ashlar', STONE.t), min(T, how.d || T) / 2);
  }
  for (const x of p.piers?.at || []) column(f, x, face - (p.piers.o ?? T / 2), floorAt(x, back), springOf(g), { w: 0.4, ...p.piers }, skin(p.piers.skin, 'ashlar', STONE.t), (p.piers.d || p.piers.w || 0.4) / 2);
}

// ------------------------------------------------ storeys that stand out
/** Upper storeys on an outline of their own: every side of `plan` is a wall with sections, closed below, and above where `roof` says so. */
export function upper(f, u, name) {
  const { plan, h0, roof } = u, ring = [...plan, ...(u.back || [])], shape = THREE.ShapeUtils.triangulateShape(ring.map((p) => new THREE.Vector2(...p)), []);
  const lid = (h, s, up) => { for (const t of shape) f.tri(...t.map((i) => [ring[i][0], h, ring[i][1]]), s, [0, up, 0]); };
  lid(h0, skin(u.under, 'stucco_smooth'), -1);
  if (roof) lid(roof.h, skin(roof.skin, 'tile_ceramic', [168, 94, 72]), 1);
  if (roof?.coping) coping(f, plan, roof.h, roof.coping, skin(roof.coping.skin || roof.skin));
  plan.slice(1).forEach((q, i) => {
    const g = between(f, plan[i], q);
    for (const raw of u.sides[i] || []) {
      const c = { low: h0, x0: 0, x1: g.len, ...raw }; buildSection(g, c, `${name} upper ${i}`);
      if (!roof || c.top - roof.h < 0.05) continue;   // a parapet has an inner side
      const s = skin(c.skin, 'stucco_smooth'), t = 0.15, x1 = min(c.x1, g.len);
      g.quad([c.x0, roof.h, -t], [x1, roof.h, -t], [x1, c.top, -t], [c.x0, c.top, -t], s, [0, 0, -1]); g.quad([c.x0, c.top, -t], [x1, c.top, -t], [x1, c.top, 0], [c.x0, c.top, 0], s, [0, 1, 0]);
    }
  });
}

// Offset the open street edge. Adjacent faces share a mitre, even at a reentrant corner.
function coping(f, plan, h, { out, thick }, s) {
  const normals = plan.slice(1).map(([x, z], i) => {
    const dx = x - plan[i][0], dz = z - plan[i][1], len = hypot(dx, dz) || 1;
    return [-dz / len, dx / len];
  });
  const edge = plan.map(([x, z], i) => {
    const a = normals[i - 1] || normals[i], b = normals[i] || a;
    const k = out / max(0.125, 1 + a[0] * b[0] + a[1] * b[1]);
    return [x + k * (a[0] + b[0]), z + k * (a[1] + b[1])];
  });
  const top = ([x, z]) => [x, h, z], bottom = ([x, z]) => [x, h - thick, z];
  const face = (a, b) => f.quad(bottom(a), bottom(b), top(b), top(a), s, [a[1] - b[1], 0, b[0] - a[0]]);
  face(plan[0], edge[0]);
  for (let i = 1; i < plan.length; i++) {
    const a = plan[i - 1], b = plan[i], p = edge[i - 1], q = edge[i];
    face(p, q);
    f.quad(top(a), top(b), top(q), top(p), s, [0, 1, 0]);
    f.quad(bottom(a), bottom(b), bottom(q), bottom(p), s, [0, -1, 0]);
  }
  face(edge.at(-1), plan.at(-1));
}

// ------------------------------------------------ slanting members
/** A straight member between two points [x, h, out]. shape: round | square | H (its web upright); `w` its breadth, `d` its depth. */
export function member(f, a, b, w, s, shape = 'square', d = w) {
  const t = b.map((v, i) => v - a[i]), l = hypot(...t);
  if (l < 1e-3) return;
  const n = t.map((v) => v / l), cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  let u = cross(abs(n[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0], n); const ul = hypot(...u); u = u.map((v) => v / ul); const v = cross(n, u), at = (p, i, j) => p.map((c, k) => c + u[k] * i + v[k] * j);
  if (shape === 'round') {
    const m = !f.fine ? 3 : w < 0.07 ? 5 : w < 0.16 ? 7 : 10, N = (i) => { const q = TAU * i / m; return u.map((c, k) => c * cos(q) + v[k] * sin(q)); }, P = (p, i) => at(p, cos(TAU * i / m) * w / 2, sin(TAU * i / m) * w / 2);
    for (let i = 0; i < m; i++) { f.tri(P(a, i), P(a, i + 1), P(b, i + 1), s, [N(i), N(i + 1), N(i + 1)]); f.tri(P(a, i), P(b, i + 1), P(b, i), s, [N(i), N(i + 1), N(i)]); }
    if (f.fine && w > 0.07) for (const [p, k] of [[a, -1], [b, 1]]) for (let i = 1; i + 1 < m; i++) f.tri(P(p, 0), P(p, i), P(p, i + 1), s, n.map((c) => c * k));
    return;
  }
  const slab = (i0, i1, j0, j1) => { const C = [[i0, j0], [i1, j0], [i1, j1], [i0, j1]], H = [v.map((c) => -c), u, v, u.map((c) => -c)]; C.forEach((p, i) => { const q = C[(i + 1) % 4]; f.quad(at(a, ...p), at(a, ...q), at(b, ...q), at(b, ...p), s, H[i]); }); if (f.fine) for (const [p, k] of [[a, -1], [b, 1]]) f.quad(...C.map((q) => at(p, ...q)), s, n.map((c) => c * k)); };
  if (shape === 'H' && f.fine) { const e = max(0.008, d * 0.09); slab(-w / 2, w / 2, d / 2 - e, d / 2); slab(-w / 2, w / 2, -d / 2, -d / 2 + e); slab(-e / 2, e / 2, -d / 2 + e, d / 2 - e); } else slab(-w / 2, w / 2, -d / 2, d / 2);
}
const shapeOf = (e, d) => { const st = low(e.style); return has(st, 'round', 'tube', 'pipe') ? 'round' : /\bh\b|\bi\b|beam|girder/.test(st) ? 'H' : has(st, 'square', 'flat', 'timber') ? 'square' : d; };
const STEEL = { m: 'metal_painted', t: [150, 150, 148] };

/** `line`: points [x, h, out], one member after the other. */
export function bar(f, e, o) {
  const s = skin(e.skin, 'metal_painted', STEEL.t), w = e.w || 0.08, shape = shapeOf(e, 'square'), P = e.line.map(([x, h, q = 0]) => [x, h, o + q]);
  if (!f.fine && w < 0.05) return;
  for (let i = 0; i + 1 < P.length; i++) member(f, P[i], P[i + 1], w, s, shape, e.d || w);
  if (f.fine && has(low(e.style), 'plate')) for (const p of [P[0], P.at(-1)]) f.box(p[0] - w, p[0] + w, p[1] - w, p[1] + w, max(o, p[2] - 0.02), p[2] + 0.012, s, '');
}

/** Tubes, boards and braces before the wall, from `from` to `out`. */
export function scaffold(f, e, o) {
  const s = skin(e.skin, 'metal_painted', STEEL.t), st = low(e.style), { x0, x1, h0, h1 } = e, z0 = o + (e.from ?? 0.25), z1 = o + max((e.from ?? 0.25) + 0.3, e.out ?? 1.1), n = max(1, round((x1 - x0) / (e.bay || 2.5))), d = (x1 - x0) / n, lift = e.lift || 2, m = max(1, round((h1 - h0) / lift)), y = (h1 - h0) / m, r = 0.05, wood = skin(e.boards, 'wood_old', [176, 150, 112]), shape = shapeOf(e, 'round');
  for (let i = 0; i <= n; i++) for (const z of f.fine ? [z0, z1] : [z1]) { member(f, [x0 + i * d, h0, z], [x0 + i * d, h1 + (has(st, 'open top') ? 0 : 0.9), z], f.fine ? r : r * 1.5, s, shape); if (f.fine && h0 < 0.3) f.box(x0 + i * d - 0.08, x0 + i * d + 0.08, h0 - 0.02, h0 + 0.012, z - 0.08, z + 0.08, s, 'b'); }
  for (let j = 1; j <= m; j++) {
    const h = h0 + j * y;
    if (!has(st, 'no boards')) { f.box(x0, x1, h - 0.05, h, z0, z1, wood, ''); if (f.fine) f.box(x0, x1, h, h + 0.15, z1 - 0.02, z1 + 0.005, wood, 'b'); }
    if (!f.fine) { if (j < m || !has(st, 'open top')) member(f, [x0, h + 1, z1], [x1, h + 1, z1], r * 1.4, s, 'square'); continue; }
    for (const [k, z] of [[-0.075, z0], [-0.075, z1], [0.5, z1], [1, z1]]) if (k < 0 || h + k < h1 + 1.01 && !(j === m && has(st, 'open top'))) member(f, [x0, h + k, z], [x1, h + k, z], r * 0.9, s, shape);
    for (let i = 0; i <= n; i++) member(f, [x0 + i * d, h - 0.075, z0 - 0.1], [x0 + i * d, h - 0.075, z1 + 0.05], r * 0.9, s, shape);
  }
  if (!has(st, 'no braces')) for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) if (!f.fine ? (i + j) % 2 === 0 : has(st, 'crossed') || (i + j) % 2 === 0) { const a = [x0 + i * d, h0 + j * y, z1 + 0.04], b = [x0 + (i + 1) * d, h0 + (j + 1) * y, z1 + 0.04]; member(f, a, b, r * 0.85, s, f.fine ? shape : 'square'); if (has(st, 'crossed') && f.fine) member(f, [b[0], a[1], z1 + 0.05], [a[0], b[1], z1 + 0.05], r * 0.85, s, shape); }
  if (f.fine) for (let j = 1; j < m; j += 2) for (let i = 0; i <= n; i += 2) member(f, [x0 + i * d, h0 + j * y + 0.3, o], [x0 + i * d, h0 + j * y + 0.3, z0], r * 0.8, s, shape);   // ties to the wall
}

/** A shoring tower: four posts, belts and slanting braces on all sides; "raking": legs that lean out to the street. */
export function tower(f, e, o) {
  const s = skin(e.skin, 'metal_painted', [170, 74, 56]), st = low(e.style), { x0, x1, h0, h1 } = e, w = e.w || 0.2, t = e.thin || w * 0.55, z0 = o + (e.from ?? 0.3) + w / 2, z1 = o + max((e.from ?? 0.3) + 0.4, e.out ?? 1.8) - w / 2, a = x0 + w / 2, b = x1 - w / 2, m = max(1, round((h1 - h0) / (e.lift || (x1 - x0) * 1.5))), y = (h1 - h0) / m, post = shapeOf(e, 'round');
  const lean = has(st, 'raking') ? e.rake ?? 1.5 : 0, front = (h) => z1 + lean * (1 - (h - h0) / (h1 - h0));
  for (const x of [a, b]) { member(f, [x, h0, z0], [x, h1, z0], w, s, post); member(f, [x, h0, front(h0)], [x, h1, front(h1)], w, s, post); }
  for (let j = 0; j <= m; j++) {
    const h = min(h1 - t / 2, h0 + j * y + t / 2), z = front(h);
    member(f, [a, h, z], [b, h, z], t, s, 'square'); if (!f.fine) continue;
    member(f, [a, h, z0], [b, h, z0], t, s, 'square'); for (const x of [a, b]) { member(f, [x, h, z0], [x, h, z], t, s, 'square'); if (j && j < m && post === 'round') for (const [q, c] of [[z0, 0], [z, 0]]) f.box(x - w * 0.8, x + w * 0.8, h - 0.02, h + 0.02, q - w * 0.8 + c, q + w * 0.8, s, ''); }
  }
  for (let j = 0; j < m; j++) {
    const p = h0 + j * y + t, q = h0 + (j + 1) * y - t, way = j % 2, [u, v] = way ? [b, a] : [a, b];
    member(f, [u, p, front(p)], [v, q, front(q)], t, s, 'square'); if (!f.fine) continue;
    if (has(st, 'crossed')) member(f, [v, p, front(p) - t], [u, q, front(q) - t], t, s, 'square');
    member(f, [v, p, z0], [u, q, z0], t * 0.7, s, 'square'); for (const x of [a, b]) member(f, [x, p, way ? z0 : front(p)], [x, q, way ? front(q) : z0], t * 0.8, s, 'square');
  }
}

// ------------------------------------------------ gables and domes
/** A curve through given points, rounded (Catmull-Rom) but for the corners marked by a third number 1. */
function smooth(P, n) {
  const out = [P[0].slice(0, 2)];
  for (let i = 0; i + 1 < P.length; i++) {
    const [b, c] = [P[i], P[i + 1]], a = b[2] || !P[i - 1] ? b : P[i - 1], d = c[2] || !P[i + 2] ? c : P[i + 2];
    for (let k = 1; k <= n; k++) { const t = k / n; out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); }
  }
  return out;
}
/** Outlines of gables in a box of 1 by 1; a third number 1 marks a corner. */
const GABLES = {
  round: range(17, (i) => [0.5 - cos(PI * i / 16) / 2, sin(PI * i / 16)]),
  segment: range(13, (i) => { const u = i / 6 - 1; return [i / 12, 1 - u * u]; }),
  ogee: [[0, 0, 1], [0.16, 0.05], [0.3, 0.2], [0.4, 0.48], [0.46, 0.8], [0.5, 1, 1], [0.54, 0.8], [0.6, 0.48], [0.7, 0.2], [0.84, 0.05], [1, 0, 1]],
  bell: [[0, 0, 1], [0.1, 0.03], [0.2, 0.16], [0.26, 0.42, 1], [0.26, 0.55, 1], [0.34, 0.86], [0.5, 1], [0.66, 0.86], [0.74, 0.55, 1], [0.74, 0.42, 1], [0.8, 0.16], [0.9, 0.03], [1, 0, 1]],
  shouldered: [[0, 0, 1], [0, 0.45, 1], [0.16, 0.45, 1], [0.24, 0.8], [0.5, 1], [0.76, 0.8], [0.84, 0.45, 1], [1, 0.45, 1], [1, 0, 1]],
  stepped: [[0, 0], [0, 0.34], [0.17, 0.34], [0.17, 0.67], [0.34, 0.67], [0.34, 1], [0.66, 1], [0.66, 0.67], [0.83, 0.67], [0.83, 0.34], [1, 0.34], [1, 0]],
  pointed: [[0, 0], [0.5, 1], [1, 0]],
};
/** Wall over the top of a section up to a line of points, with a coping that follows it. */
export function gable(f, c, t, s) {
  const st = low(t.style), name = Object.keys(GABLES).find((k) => st.includes(k)), given = t.points?.length > 1, foot = t.h0, hard = given ? has(st, 'straight', 'stepped', 'pointed') : ['stepped', 'pointed'].includes(name || 'round');
  const raw = given ? t.points : GABLES[name || 'round'].map(([x, h, k]) => [mix(t.x0, t.x1, x), mix(t.h0, t.h1, h), k]), line = (hard || !given && ['round', 'segment'].includes(name || 'round') ? raw.map((p) => p.slice(0, 2)) : smooth(raw, f.fine ? 4 : 2)).filter((p, i, l) => !i || hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) > 0.004).map(([x, h]) => [x, max(h, foot)]);
  if (line.length < 2) return;
  const o = c.outAt((t.x0 + t.x1) / 2, min(foot, c.top) - 0.05) + (t.out ?? 0) + 0.003, thick = t.thick ?? 0.3, body = [...line]; if (body.at(-1)[1] > foot + 0.004) body.push([body.at(-1)[0], foot]); if (body[0][1] > foot + 0.004) body.unshift([body[0][0], foot]);
  if (body.length > 2) { const holes = (t.holes || []).map((q) => opening({ head: 'circle', ...q }, 12)); f.plate([...body].reverse(), o, s, thick, holes); const g = Object.create(f); for (const r of THREE.ShapeUtils.triangulateShape(body.map((p) => new THREE.Vector2(...p)), [])) g.tri(...r.map((i) => [...body[i], o - thick]), shade(s, 0.9), [0, 0, -1]); }
  const q = t.coping === null || t.coping === false ? null : { h: 0.12, out: 0.08, ...t.coping }; if (!q) return;
  const k = q.skin ? skin(q.skin, 'stucco_smooth') : shade(s, 1.06), N = line.map((p, i) => { const e = (a, b) => { const l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }, a = i ? e(line[i - 1], p) : null, b = i + 1 < line.length ? e(p, line[i + 1]) : null, u = a || b, v = b || a, m = 1 / max(0.35, 1 + u[0] * v[0] + u[1] * v[1]); return [(u[0] + v[0]) * m, (u[1] + v[1]) * m]; });
  const rows = f.fine ? [[0, o - thick - q.out * 0.6], [q.h, o - thick - q.out * 0.6], [q.h, o + q.out * 0.8], [q.h * 0.86, o + q.out], [q.h * 0.5, o + q.out], [q.h * 0.4, o + q.out * 0.6], [0, o + q.out * 0.25], [0, o]] : [[q.h, o - thick], [q.h, o + q.out], [0, o + q.out]], at = (i, [d, z]) => [line[i][0] + N[i][0] * d, line[i][1] + N[i][1] * d, z];
  for (let i = 0; i + 1 < line.length; i++) for (let j = 0; j + 1 < rows.length; j++) { const [a, b] = [rows[j], rows[j + 1]], u = N[i], dd = b[0] - a[0], dz = b[1] - a[1]; f.quad(at(i, a), at(i + 1, a), at(i + 1, b), at(i, b), k, [u[0] * dz, u[1] * dz, -dd]); }
  if (f.fine) for (const i of [0, line.length - 1]) { const h = [i ? N[i][1] : -N[i][1], i ? -N[i][0] : N[i][0], 0]; for (let j = 1; j + 1 < rows.length; j++) f.tri(at(i, rows[0]), at(i, rows[j]), at(i, rows[j + 1]), k, h); }
  if (t.finial) { const i = line.reduce((m, p, j) => (p[1] > line[m][1] + 1e-4 ? j : m), 0), top = line.filter((p) => p[1] > line[i][1] - 0.01), x = (top[0][0] + top.at(-1)[0]) / 2; finial(f, x, line[i][1] + q.h, o - thick / 2, t.finial.h || 0.6, t.finial.style, skin(t.finial.skin, 'stucco_smooth', k.t)); }
}
/** What stands on top: ball | spike | urn | leaf. */
function finial(f, x, h, o, H, style, s) {
  const st = low(style) || 'ball', n = f.fine ? 10 : 5, R = (rows) => lathe(f, rows.map(([r, y]) => [r * H, h + y * H]), x, o, s, n);
  if (has(st, 'spike')) R([[0.1, 0], [0.1, 0.06], [0.05, 0.12], [0.12, 0.26], [0.05, 0.4], [0.03, 0.5], [0, 1]]);
  else if (has(st, 'urn')) R([[0.2, 0], [0.2, 0.08], [0.09, 0.16], [0.09, 0.22], [0.26, 0.5], [0.24, 0.6], [0.3, 0.68], [0.12, 0.78], [0.06, 0.88], [0, 1]]);
  else if (has(st, 'leaf')) { R([[0.12, 0], [0.12, 0.1], [0.06, 0.2], [0.16, 0.45], [0.1, 0.7], [0, 0.8]]); if (f.fine) for (let i = 0; i < 6; i++) for (const [y, l, r] of [[0.2, 0.42, 0.3], [0.42, 0.55, 0.2]]) { const a = TAU * (i + y) / 6, u = [sin(a), cos(a)], P = (d, v, w) => [x + (u[0] * d + u[1] * w) * H, h + v * H, o + (u[1] * d - u[0] * w) * H]; for (const k of [-1, 1]) { f.tri(P(0.05, y, 0), P(r * 0.7, y + l * 0.6, k * 0.12), P(r * 0.75, y + l * 0.7, 0), s, [u[0], 0.3, u[1]]); f.tri(P(r * 0.7, y + l * 0.6, k * 0.12), P(r * 0.75, y + l * 0.7, 0), P(r * 1.25, y + l, 0), s, [u[0], 0.6, u[1]]); } } }
  else R([[0.2, 0], [0.2, 0.1], [0.09, 0.18], [0.09, 0.26], ...range(6, (i) => [0.37 * sin(PI * (0.08 + 0.92 * i / 5)), 0.63 - 0.37 * cos(PI * (0.08 + 0.92 * i / 5))])]);
}
const DOMES = { round: (t) => [cos(t * PI / 2), sin(t * PI / 2)], pointed: (t) => [cos(t * PI / 2) ** 0.8 * (1 - 0.12 * t), t], onion: (t) => [t < 0.35 ? 0.86 + 0.18 * sin(PI * t / 0.35 * 0.5) : 1.04 * cos((t - 0.35) / 0.65 * PI / 2) ** 1.6, t], cone: (t) => [1 - t, t], bell: (t) => [1 - 0.72 * t ** 0.7 - 0.28 * t ** 6, t] };
/** A dome or turret about an upright axis at x, `out` from the wall (less than 0: behind it). */
export function dome(f, e, o) {
  const st = low(e.style), s = skin(e.skin, 'tile_ceramic', [70, 110, 160]), x = e.x ?? (e.x0 + e.x1) / 2, z = o + (e.out ?? 0), r = e.r ?? (e.x1 - e.x0) / 2, sides = has(st, 'eight', 'octagon') ? 8 : has(st, 'square') ? 4 : has(st, 'six') ? 6 : 0, n = sides || (f.fine ? 24 : 10), turn = sides ? PI / sides : 0, k = sides ? 1 / cos(PI / sides) : 1, d = e.drum, foot = d ? e.h0 + d.h : e.h0, shape = DOMES[Object.keys(DOMES).find((q) => st.includes(q)) || 'round'], stone = skin(d?.skin || e.rim?.skin, 'stucco_smooth', [220, 206, 178]), full = (rows, w = s) => {
    if (!sides) { lathe(f, rows, x, z, w, n); return; }
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < sides; j++) { const [a, b] = [j, j + 1].map((q) => turn + TAU * q / sides), P = ([q, h], t) => [x + sin(t) * q * k, h, z + cos(t) * q * k], m = (a + b) / 2, dr = rows[i][0] - rows[i + 1][0], dh = rows[i + 1][1] - rows[i][1]; if (hypot(dr, dh) > 1e-5) f.quad(P(rows[i], a), P(rows[i], b), P(rows[i + 1], b), P(rows[i + 1], a), w, [sin(m) * dh, dr, cos(m) * dh]); }
  };
  if (d) {
    full([[r, e.h0], [r, foot]], stone);
    if (d.windows) for (let i = 0; i < d.windows; i++) { const a = TAU * i / d.windows, g = between(f, [x + sin(a - 0.5) * 0, z], [x + cos(a), z - sin(a)]), w = min(0.45 * r, PI * r / d.windows * 0.55), q = { x0: -w / 2, x1: w / 2, h0: e.h0 + d.h * 0.18, h1: foot - d.h * 0.14, head: d.head || 'round' }, y = r * (sides ? 1 : cos(asinOf(w / 2 / r))) + 0.012; g.plate(opening(q, f.fine ? 10 : 4), y, { m: 'plain', t: [38, 40, 44] }); if (f.fine) g.plate([...opening({ ...q, x0: q.x0 - 0.07, x1: q.x1 + 0.07, h1: q.h1 + 0.07 }, 10), ...opening(q, 10).reverse()], y + 0.03, shade(stone, 1.06), 0.05); }
  }
  const c = e.rim === null ? 0 : e.rim?.out ?? min(0.16, r * 0.12); if (c) full([[r, foot - c * 1.1], [r + c * 0.4, foot - c * 0.7], [r + c, foot - c * 0.45], [r + c, foot], [r * 0.9, foot + c * 0.15]], stone);
  const lan = e.lantern ? { h: (e.h1 - foot) * 0.3, r: r * 0.2, ...(e.lantern === true ? {} : e.lantern) } : null, tip = e.finial === null ? 0 : e.finial?.h ?? (e.h1 - foot) * 0.16, top = e.h1 - tip - (lan ? lan.h : 0), m = f.fine ? 10 : 5, H = top - foot, stop = lan ? lan.r * 0.95 / r : 0.02;
  const rows = []; for (let i = 0; i <= m; i++) { const [q, h] = shape(i / m); if (q < stop) { rows.push([stop * r, foot + H * h]); break; } rows.push([q * r, foot + H * h]); } full(rows);
  if (f.fine && has(st, 'ribs', 'ribbed')) { const w = skin(e.ribs, 'stucco_smooth', [222, 210, 186]), many = sides || 8; for (let j = 0; j < many; j++) { const a = turn + TAU * j / many; for (let i = 0; i + 1 < rows.length; i++) member(f, ...[rows[i], rows[i + 1]].map(([q, h]) => [x + sin(a) * q * k, h, z + cos(a) * q * k]), r * 0.05 + 0.02, w, 'square'); } }
  let at = foot + H; const cap = skin(e.finial?.skin, 'stucco_smooth', stone.t);
  if (lan) { const w = skin(lan.skin, 'stucco_smooth', stone.t), y = lan.h, R = lan.r; at = top; full([[R * 1.25, at - 0.03], [R * 1.25, at + y * 0.08], [R, at + y * 0.1]], w); lathe(f, [[R * 0.7, at], [R * 0.7, at + y * 0.68]], x, z, { m: 'plain', t: [44, 48, 54] }, 8); for (let j = 0; j < 8; j++) { const a = TAU * j / 8; member(f, [x + sin(a) * R * 0.92, at + y * 0.08, z + cos(a) * R * 0.92], [x + sin(a) * R * 0.92, at + y * 0.66, z + cos(a) * R * 0.92], R * 0.24, w, 'square'); } lathe(f, [[R * 0.9, at + y * 0.62], [R * 1.25, at + y * 0.66], [R * 1.25, at + y * 0.72]], x, z, w, 12); lathe(f, range(6, (i) => [R * 1.12 * cos(PI / 2 * i / 5), at + y * 0.72 + y * 0.28 * sin(PI / 2 * i / 5)]), x, z, s, 12); at += y; }
  if (tip) finial(f, x, at - 0.02, z, tip, e.finial?.style || 'spike', cap);
}
const asinOf = (v) => Math.asin(lim(v, -1, 1));

// ------------------------------------------------ columns, voussoirs, glazing
/** A column or half column standing on the wall: `out` is where its axis stands. */
function columnTrim(f, c, t) {
  const w = t.x1 - t.x0, s = skin(t.skin, 'stucco_smooth', c.skinAt((t.x0 + t.x1) / 2, (t.h0 + t.h1) / 2).t), o = c.outAt((t.x0 + t.x1) / 2, (t.h0 + t.h1) / 2);
  column(f, (t.x0 + t.x1) / 2, o + (t.out ?? w * 0.2), t.h0, t.h1, { style: 'round', capital: 'moulded', ...t, w }, s, w / 2);
}
/** Wedge stones over an opening x0..x1: a flat arch from h0 (its head) to h1, or a ring `w` wide round a curved head whose crown is h1. */
function voussoirs(f, c, t, s) {
  const W = t.x1 - t.x0, m = (t.x0 + t.x1) / 2, o = c.outAt(m, t.h1), out = t.out ?? 0.03, curved = t.head && t.head !== 'flat', n = max(3, round(t.n || W / 0.3)) | 1, key = t.key ?? 0.05, single = block(s), e = 0.005;
  if (!f.fine) { if (!curved) f.quad([t.x0, t.h0, o + 0.02], [t.x1, t.h0, o + 0.02], [t.x1, t.h1, o + 0.02], [t.x0, t.h1, o + 0.02], single, [0, 0, 1]); else { const a = opening({ ...t }, 6).slice(1, -1), w = t.w || 0.3, b = opening({ ...t, x0: t.x0 - w, x1: t.x1 + w, h1: t.h1 + w, rise: t.rise && t.rise + w * 0.6 }, 6).slice(1, -1); f.plate([...b, ...a.reverse()], o + 0.02, single); } return; }
  const stone = (P, i, up) => { const d = f.dice(t.x0, i, 31), x = P.reduce((q, p) => q + p[0], 0) / P.length, h = P.reduce((q, p) => q + p[1], 0) / P.length, z = o + out + (up ? 0.02 : -d * 0.008); f.plate(P.map((p) => { const l = hypot(p[0] - x, p[1] - h) || 1; return [mix(p[0], x, e / l), mix(p[1], h, e / l)]; }), z, shade(single, 0.93 + d * 0.13), z - o); };
  if (!curved) {
    const T = t.h1 - t.h0, lean = t.lean ?? T * 0.45, X = (i, up) => mix(t.x0, t.x1, i / n) + (up ? (2 * i / n - 1) * lean : 0);
    for (let i = 0; i < n; i++) { const k = i === (n - 1) / 2 ? key : 0; stone([[X(i), t.h0 - k * 0.4], [X(i + 1), t.h0 - k * 0.4], [X(i + 1, 1), t.h1 + k], [X(i, 1), t.h1 + k]], i, k); }
    return;
  }
  const w = t.w || 0.3, L = opening(t, n * 3).slice(1, -1), A = [0]; L.slice(1).forEach((p, i) => A.push(A[i] + hypot(p[0] - L[i][0], p[1] - L[i][1])));
  const at = (d) => { let i = 0; while (i + 2 < L.length && A[i + 1] < d) i++; const u = (d - A[i]) / (A[i + 1] - A[i] || 1), q = L[max(0, i - 1)], r = L[min(L.length - 1, i + 2)], l = hypot(r[0] - q[0], r[1] - q[1]); return { p: [mix(L[i][0], L[i + 1][0], u), mix(L[i][1], L[i + 1][1], u)], v: [(r[1] - q[1]) / l, (q[0] - r[0]) / l] }; };
  for (let i = 0; i < n; i++) { const k = i === (n - 1) / 2 ? key : 0, S_ = [0, 0.5, 1].map((u) => at(A.at(-1) * (i + u) / n)); stone([...S_.map((q) => q.p), ...S_.map((q) => [q.p[0] + q.v[0] * (w + k), q.p[1] + q.v[1] * (w + k)]).reverse()], i, k); }
}
/** Between which heights a shape stands over x, and between which x at height h. */
const cross = (line, k, v) => { const q = line.flatMap((p, i) => { const r = line[(i + 1) % line.length], a = p[k] - v, b = r[k] - v; return a * b > 0 || a === b ? [] : [mix(p[1 - k], r[1 - k], a / (a - b))]; }); return q.length ? [min(...q), max(...q)] : null; };
/** A flat bar in the plane of the wall. */
const stripe = (f, a, b, w, o, s) => { const l = hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / l * w / 2, h = (b[0] - a[0]) / l * w / 2; f.quad([a[0] + x, a[1] + h, o], [b[0] + x, b[1] + h, o], [b[0] - x, b[1] - h, o], [a[0] - x, a[1] - h, o], s, [0, 0, 1]); };
/** Small panes in lead within an outline. how: {cols, rows, style: squares | lozenges, colours: [[r,g,b], ...], share, lead: Skin, border} */
export function leaded(f, line, o, how, id = 0) {
  const X = line.map((p) => p[0]), H = line.map((p) => p[1]), [x0, x1, h0, h1] = [min(...X), max(...X), min(...H), max(...H)], W = x1 - x0, T = h1 - h0, n = how.cols || max(2, round(W / 0.16)), m = how.rows || max(2, round(T / (W / n) / 1.25)), dx = W / n, dh = T / m, lead = skin(how.lead, 'metal_painted', [48, 48, 50]), loz = has(low(how.style), 'lozenge', 'diamond'), tones = how.colours || [], share = how.share ?? (tones.length ? 0.5 : 0);
  const v = line.map((p) => new THREE.Vector2(...p)), inside = (x, h) => { let odd = false; line.forEach((a, i) => { const b = line[(i + 1) % line.length]; if ((a[1] > h) !== (b[1] > h) && x < (b[0] - a[0]) * (h - a[1]) / (b[1] - a[1]) + a[0]) odd = !odd; }); return odd; };
  if (!f.fine) { if (share > 0.3) { const t = tones.reduce((a, q) => a.map((k, i) => k + q[i] / tones.length), [0, 0, 0]); f.plate(line, o, { m: 'plain', t }); } return; }
  const pane = (P, i, j) => { if (!tones.length || f.dice(id, i, j) > share && !(how.border && (i <= 0 || j <= 0 || i >= n - 1 || j >= m - 1))) return; if (!P.every(([x, h]) => inside(mix(x, (x0 + x1) / 2, 0.01), mix(h, (h0 + h1) / 2, 0.01)))) return; f.plate(P, o, { m: 'panel', t: tones[Math.floor(f.dice(id, i, j + 50) * tones.length) % tones.length] }); };
  if (loz) {
    for (let j = -1; j <= m * 2; j++) for (let i = 0; i <= n; i++) { const x = x0 + (i + (j % 2 ? 0.5 : 0)) * dx, h = h0 + j * dh / 2; pane([[x, h - dh / 2], [x + dx / 2, h], [x, h + dh / 2], [x - dx / 2, h]], i, j); }
    const k = dh / dx; for (const way of [1, -1]) for (let i = -ceil(m); i <= n + m; i++) {   // every line is cut to the outline
      const xa = x0 + (i + 0.5) * dx, at = [], f0 = (x) => h0 + way * k * (x - xa); line.forEach((a, q) => { const b = line[(q + 1) % line.length], u = a[1] - f0(a[0]), w = b[1] - f0(b[0]); if (u * w <= 0 && u !== w) at.push(mix(a[0], b[0], u / (u - w))); }); if (at.length > 1) { const a = min(...at), b = max(...at); if (b - a > 0.01) stripe(f, [a, f0(a)], [b, f0(b)], 0.009, o + 0.003, lead); }
    }
    return;
  }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) pane([[x0 + i * dx, h0 + j * dh], [x0 + (i + 1) * dx, h0 + j * dh], [x0 + (i + 1) * dx, h0 + (j + 1) * dh], [x0 + i * dx, h0 + (j + 1) * dh]], i, j);
  for (let i = 1; i < n; i++) { const q = cross(line, 0, x0 + i * dx + 1e-5); if (q) stripe(f, [x0 + i * dx, q[0]], [x0 + i * dx, q[1]], 0.009, o + 0.003, lead); }
  for (let j = 1; j < m; j++) { const q = cross(line, 1, h0 + j * dh + 1e-5); if (q) stripe(f, [q[0], h0 + j * dh], [q[1], h0 + j * dh], 0.009, o + 0.003, lead); }
}
/** Iron rays from the middle of the foot, tied by half rings. */
export function fanGrille(f, { x0, x1, h0, h1, rings = 3, rays = 9 }, o, s) {
  const m = (x0 + x1) / 2, A = (x1 - x0) / 2, H = h1 - h0, P = (t, k) => [m + cos(t) * A * k, h0 + sin(t) * H * k], N = f.fine ? 16 : 8, w = f.fine ? 0.018 : 0.03;
  for (let j = 1; j <= (f.fine ? rings : 1); j++) { const k = f.fine ? mix(0.22, 1, (j - 1) / max(1, rings - 1)) : 1; for (let i = 0; i < N; i++) stripe(f, P(PI * i / N, k * 0.985), P(PI * (i + 1) / N, k * 0.985), w, o, s); }
  for (let i = 0; i <= rays; i++) stripe(f, P(PI * i / rays, 0.22), P(PI * i / rays, 0.985), w * 0.8, o + 0.004, s);
  if (f.fine) for (let i = 0; i < rays; i++) { const t = PI * (i + 0.5) / rays, c = P(t, 0.82), r = min(A, H) * PI / rays * 0.26; for (let j = 0; j < 8; j++) stripe(f, [c[0] + cos(TAU * j / 8) * r, c[1] + sin(TAU * j / 8) * r], [c[0] + cos(TAU * (j + 1) / 8) * r, c[1] + sin(TAU * (j + 1) / 8) * r], 0.011, o + 0.003, s); }
}
/** One frame that fills an arch, a door in it, the same panes over all of it. */
export function glazing(f, c, g, D, kind, seed) {
  const s = skin(g.skin, 'wood_painted', [70, 56, 46]), o = D + 0.002, w = g.bar || 0.045, W = g.x1 - g.x0, q = g.grid || {}, n = q.cols || max(2, round(W / 0.55)), foot = g.h0 + (g.h0 < 0.35 ? 0.03 : 0), tall = g.h1 - foot, m = q.rows || max(2, round(tall / 0.6)), low_ = foot + (g.panel || 0), line = opening({ ...g, h0: foot }, 14), door = g.door, room = [g.x0 - 0.6, g.x1 + 0.6, 0, max(2.9, g.h1 + 0.15)], beam = g.transom ? foot + g.transom : 0;
  f.glass(g.x0, g.x1, foot, g.h1, o + 0.012, kind, seed, room);
  const inner = opening({ ...g, x0: g.x0 + w * 1.4, x1: g.x1 - w * 1.4, h0: foot, h1: g.h1 - w * 1.4 }, 14); f.plate([...line, ...inner.reverse()], o + 0.07, s, 0.07);
  const upright = (x, h0, b, z) => { const v = cross(line, 0, x + 1e-5); if (v) f.box(x - b / 2, x + b / 2, h0, v[1] - w * 0.5, o, o + z, s, 'tb'); }, level = (h, b, z, a = -1e9, e = 1e9) => { const v = cross(line, 1, h); if (v) f.box(max(a, v[0]), min(e, v[1]), h - b / 2, h + b / 2, o, o + z, s, 'lr'); };
  if (g.leaded) leaded(f, opening({ ...g, h0: low_ }, 14), o + 0.016, g.leaded, g.x0); else { for (let i = 1; i < n; i++) upright(g.x0 + W * i / n, low_, w * 0.62, 0.035); for (let j = 1; j < m; j++) { const h = low_ + (g.h1 - low_) * j / m; level(h, w * 0.62, 0.034); } }
  if (g.panel) { f.box(g.x0, g.x1, foot, low_, o, o + 0.04, s, 'lrb'); level(low_, w * 1.3, 0.06); const k = max(1, round(W / 0.8)); for (let i = 0; i < k; i++) { const a = g.x0 + W * (i + 0.12) / k, b = g.x0 + W * (i + 0.88) / k; f.box(a, b, foot + 0.12, low_ - 0.1, o + 0.04, o + 0.055, s); } }
  if (beam) level(beam, w * 1.5, 0.065);
  if (door) { const h1 = foot + (door.h1 ?? 2.1); for (const x of [door.x0, door.x1]) f.box(x - w * 0.6, x + w * 0.6, foot, h1, o, o + 0.068, s, 'b'); f.box(door.x0, door.x1, h1 - w * 0.6, h1 + w * 0.6, o, o + 0.066, s, 'lr'); if (door.x1 - door.x0 > 1.3) f.box((door.x0 + door.x1) / 2 - w * 0.6, (door.x0 + door.x1) / 2 + w * 0.6, foot, h1, o, o + 0.066, s, 'tb'); const x = door.x1 - door.x0 > 1.3 ? (door.x0 + door.x1) / 2 + 0.07 : door.x1 - 0.08; member(f, [x, foot + 0.95, o + 0.1], [x, foot + 1.35, o + 0.1], 0.022, { m: 'metal_brushed', t: [176, 160, 120] }, 'round'); }
  if (g.h0 < 0.35) f.box(g.x0, g.x1, g.h0 - 0.05, foot, D - 0.02, 0.02, { m: 'concrete', t: [186, 176, 158] }, 'lr');
}

// ------------------------------------------------ patches, paintings, lamps
/** Plaster come off in an irregular shape: what is under it, a crumbling edge that thins out over the wall, and the shadow its thickness throws at the top. */
function patch(f, e, o) {
  const { x0, x1, h0, h1 } = e, m = (x0 + x1) / 2, h = (h0 + h1) / 2, n = f.fine ? max(12, min(34, round((x1 - x0 + h1 - h0) * 7))) : 8, s = skin(e.skin, 'rubble', [196, 180, 152]), D = (i, k) => f.dice(x0 + h0, i % n, k);
  let L = e.points ? e.points.map((p) => p.slice(0, 2)) : range(n, (i) => { const a = TAU * i / n, r = 0.72 + 0.28 * D(i, 1) - (D(i, 2) < 0.16 ? 0.2 : 0), q = (v) => Math.sign(v) * abs(v) ** 0.7; return [m + q(cos(a)) * (x1 - x0) / 2 * r, h + q(sin(a)) * (h1 - h0) / 2 * r]; }); const z = o + 0.004;
  if (THREE.ShapeUtils.area(L.map((p) => new THREE.Vector2(...p))) < 0) L.reverse();
  if (f.fine && !f.mid && !(e.points?.length < 8)) for (let k = 0; k < 2; k++) L = L.flatMap((p, i) => { const q = L[(i + 1) % L.length], l = hypot(q[0] - p[0], q[1] - p[1]), d = (f.dice(x0 + h0, i, 3 + k) - 0.5) * min(0.035, l * 0.22); return l < 0.09 || L.length > 150 ? [p] : [p, [(p[0] + q[0]) / 2 + (q[1] - p[1]) / l * d, (p[1] + q[1]) / 2 - (q[0] - p[0]) / l * d]]; });
  f.plate(L, z, s); if (!f.fine) return;
  const N = L.length, out = L.map((p, i) => { const a = L[(i + N - 1) % N], b = L[(i + 1) % N], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; }), wide = L.map((_, i) => 0.012 + 0.04 * f.dice(x0 + h0, i, 7) ** 2), dust = shade(s, 0.93), dark = { m: 'plain', t: s.t.map((v) => v * 0.3) }, away = (i, d) => [L[i][0] + out[i][0] * d, L[i][1] + out[i][1] * d];
  const band = (i, j, d0, d1, at, k, a) => { const P = [away(i, d0[0]), away(j, d0[1]), away(j, d1[1]), away(i, d1[0])]; f.mesh(P.map((p) => [...p, at]), P, k, a.map((v) => [1, v, 2])); };
  L.forEach((p, i) => {
    const j = (i + 1) % N, up = [i, j].map((k) => max(0, out[k][1]));
    band(i, j, [-0.004, -0.004], [wide[i], wide[j]], z + 0.0005, dust, [1, 1, 0, 0]);
    if (up[0] + up[1] > 0.1) band(i, j, [0.002, 0.002], [-0.03 * up[0] - 0.001, -0.03 * up[1] - 0.001], z + 0.001, dark, [0.62 * up[0], 0.62 * up[1], 0, 0]);
  });
}
/** A picture of a few flat coloured shapes, on a wall, a shutter or a cloth. Places are shares of its box, 0 to 1. */
function painting(f, e, o, c, write) {
  const { x0, x1, h0, h1 } = e, W = x1 - x0, H = h1 - h0, step = f.fine ? 0.0025 : 0.012, X = (u) => x0 + W * lim(u, 0, 1), Y = (v) => h0 + H * lim(v, 0, 1), z = o + (e.out ?? 0) + 0.004, m = e.ribbed ? 'shutter_metal' : e.cloth || e.out > 0.1 ? 'fabric' : 'stucco_smooth';
  if (e.skin) { f.quad([x0, h0, z], [x1, h0, z], [x1, h1, z], [x0, h1, z], skin(e.skin), [0, 0, 1]); if (e.out > 0.1) f.quad([x0, h0, z - 0.01], [x1, h0, z - 0.01], [x1, h1, z - 0.01], [x0, h1, z - 0.01], shade(skin(e.skin), 0.7), [0, 0, -1]); }
  let list = [], from = 0; const paint = () => { if (list.length) shapes(f, list, z + step * (1 + from * 0.6), step * 0.6, e.ribbed); list = []; };
  (e.shapes || []).forEach((q, i) => {
    const s = { m, t: q.t || [120, 120, 120] }, k = z + step * (1 + i * 0.6);
    if (q.text) { paint(); from = i + 1; if (f.fine || H * (q.box?.[3] - q.box?.[2] || 1) > 0.5) write(f, q, X(q.box?.[0] ?? 0), X(q.box?.[1] ?? 1), Y(q.box?.[2] ?? 0), Y(q.box?.[3] ?? 1), k); return; }
    const n = f.fine ? 20 : 8; let P = q.points ? q.points : q.circle ? range(n, (j) => [q.circle[0] + cos(TAU * j / n) * q.circle[2], q.circle[1] + sin(TAU * j / n) * (q.circle[3] ?? q.circle[2] * W / H)]) : q.box ? [[q.box[0], q.box[2]], [q.box[1], q.box[2]], [q.box[1], q.box[3]], [q.box[0], q.box[3]]] : [];
    if (P.length < 3) return; if (q.curve && f.fine) P = smooth([...P, P[0]], 4).slice(0, -1);
    list.push({ pts: P.map(([u, v]) => [X(u), Y(v)]), s });
  });
  paint();
}
/** A forged arm with flat white dishes, as along Carrer Major. */
export function discLamp(f, e, o, s, out) {
  const { x0, x1, h0, h1 } = e, m = (x0 + x1) / 2, t = h1 - h0, n = e.lamps || 3, r = e.r || min(0.32, out * 0.22), white = { m: 'panel', t: [238, 238, 234] }, glow = { m: 'panel', t: [252, 250, 240] }, top = (k) => h0 + t * (0.3 + 0.55 * sin(k * PI / 2));
  const arm = range(f.fine ? 9 : 4, (i, N = f.fine ? 8 : 3) => [m, top(i / N), o + out * 0.94 * i / N]); for (let i = 0; i + 1 < arm.length; i++) member(f, arm[i], arm[i + 1], 0.036, s, 'round');
  if (f.fine) {
    f.box(m - 0.05, m + 0.05, h0, h0 + t * 0.75, o, o + 0.02, s); member(f, [m, h0 + t * 0.04, o + 0.02], [m, top(0.5) - 0.02, o + out * 0.47], 0.024, s, 'round');
    for (const [c, h, q, way] of [[0.16, 0.42, 0.17, 1], [0.36, 0.62, 0.13, -1], [0.62, 0.7, 0.1, 1]]) { let last = null; for (let i = 0; i <= 14; i++) { const a = way * TAU * 1.25 * i / 14, k = q * t * (1 - i / 18), p = [m, h0 + t * h + sin(a) * k, o + out * c + cos(a) * k]; if (last) member(f, last, p, 0.016, s, 'square', 0.02); last = p; } }
  }
  for (let i = 0; i < n; i++) {   // each on its own short stem, facing the street and the ground
    const k = n > 1 ? mix(0.42, 1, i / (n - 1)) : 1, z = o + out * k * 0.94, side = n > 2 ? [-1, 1, 0][i % 3] * r * 0.85 : 0, x = m + side, h = top(k) - r * 0.55 - (i === n - 1 ? 0 : r * 0.25), tilt = 0.55, C = [x, h, z], N = f.fine ? 18 : 8, u = [0, sin(tilt), cos(tilt)], v = [0, -cos(tilt), sin(tilt)], at = (a, q, d) => [C[0] + cos(a) * q, C[1] + u[1] * sin(a) * q + v[1] * d, C[2] + u[2] * sin(a) * q + v[2] * d];
    if (f.fine) member(f, [m, top(k), z], [x, h + 0.03, z], 0.02, s, 'round');
    for (let j = 0; j < N; j++) { const a = TAU * j / N, b = TAU * (j + 1) / N; f.tri(at(a, r * 0.86, 0.035), at(b, r * 0.86, 0.035), at(0, 0, 0.035), glow, v); f.tri(at(a, r, 0), at(b, r, 0), at(0, 0, -0.06), white, v.map((q) => -q)); if (f.fine) f.quad(at(a, r * 0.86, 0.035), at(b, r * 0.86, 0.035), at(b, r, 0), at(a, r, 0), white, v); }
  }
}
/** A cloth hanging from a pole that stands out from the wall; its faces look along the street. */
function poleBanner(f, e, o, c, write) {
  const x = e.x ?? (e.x0 + e.x1) / 2, a = o + (e.from ?? 0.12), b = o + (e.out ?? 0.9), { h0, h1 } = e, s = skin(e.skin, 'fabric', [180, 40, 44]), steel = skin(e.pole, 'metal_painted', [60, 60, 62]), n = f.fine ? 6 : 1, m = f.fine ? 8 : 1, point = has(low(e.style), 'pointed') ? (b - a) * 0.4 : has(low(e.style), 'swallow') ? -(b - a) * 0.35 : 0;
  member(f, [x, h1 + 0.02, o], [x, h1 + 0.02, b + 0.06], 0.03, steel, 'round'); if (has(low(e.style), 'two poles')) member(f, [x, h0, o], [x, h0, b + 0.06], 0.03, steel, 'round');
  const P = (i, j) => { const u = i / n, v = j / m, free = has(low(e.style), 'two poles') ? sin(PI * v) : v, low_ = point > 0 ? point * abs(2 * u - 1) : -point * (1 - abs(2 * u - 1)); return [x + (f.fine ? 0.035 * free * sin(u * 7 + e.h0 * 3) : 0), h1 - (h1 - h0 - low_) * v, mix(a, b, u)]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) f.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), s, [1, 0, 0]);
  if (e.text) for (const k of [-1, 1]) write.side(f, e, x + k * 0.045, k, a + (b - a) * 0.08, b - (b - a) * 0.08, h0 + (h1 - h0) * 0.12 + abs(point), h1 - (h1 - h0) * 0.06);
}
/** A quarter of a ball of cloth over an opening, on ribs. */
export function domeAwning(f, e, o, s) {
  const { x0, x1, h1 } = e, out = e.out ?? 1, m = (x0 + x1) / 2, A = (x1 - x0) / 2, fall = min(0.24, (h1 - e.h0) * 0.25), h0 = e.h0 + fall, H = h1 - h0, n = f.fine ? 14 : 6, k = f.fine ? 6 : 3, P = (i, j) => { const a = PI * i / n, b = PI / 2 * j / k; return [m - cos(a) * cos(b) * A, h0 + sin(b) * H, o + sin(a) * cos(b) * out]; }, N = (p) => { const v = [(p[0] - m) / A ** 2, (p[1] - h0) / H ** 2, (p[2] - o) / out ** 2], l = hypot(...v) || 1; return v.map((q) => q / l); }, stripes = has(low(e.style), 'striped'), pale = { m: s.m, t: [232, 226, 210] };
  for (let i = 0; i < n; i++) { const c = stripes && i % 2 ? pale : s; for (let j = 0; j < k; j++) { const Q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], M = Q.map(N); f.tri(Q[0], Q[1], Q[2], c, [M[0], M[1], M[2]]); if (j < k - 1) f.tri(Q[0], Q[2], Q[3], c, [M[0], M[2], M[3]]); } const [a, b] = [P(i, 0), P(i + 1, 0)], u = [(a[0] + b[0]) / 2 - m, 0, (a[2] + b[2]) / 2 - o]; f.quad([a[0], e.h0, a[2]], [b[0], e.h0, b[2]], b, a, c, u); if (f.fine) for (let j = 0; j < k && i % 2 === 0 && i; j++) member(f, P(i, j), P(i, j + 1), 0.014, shade(s, 0.75), 'square'); }
}

// ------------------------------------------------ turned work, stalls
/** Turned work standing free round an upright axis: rows [[radius, h], ...] from the foot up. `stripes`: bands of colour wound round a drum. */
function turned(f, e, o) {
  const x = e.x ?? (e.x0 + e.x1) / 2, z = o + (e.out ?? 0), rows = e.rows || [], wide = max(0, ...rows.map((r) => r[0])), s = skin(e.skin, 'metal_painted', [60, 60, 62]), q = e.stripes;
  if (!f.fine && wide < 0.15) return;
  const n = f.fine ? (f.mid ? 7 : wide > 0.15 ? 14 : 10) : 6; if (rows.length > 1) lathe(f, rows, x, z, s, n);
  if (!q) return;
  const C = q.colours, many = C.length * max(1, round(q.repeat || 2)), m = f.mid ? 4 : 8, way = TAU * (q.turns ?? 0.75), P = (j, i) => { const a = TAU * j / many + way * i / m; return [[x + sin(a) * q.r, mix(q.h0, q.h1, i / m), z + cos(a) * q.r], [sin(a), 0, cos(a)]]; };
  for (let j = 0; j < many; j++) { const k = { m: q.m || 'panel', t: C[j % C.length] }; for (let i = 0; i < m; i++) { const [a, b, c, d] = [P(j, i), P(j + 1, i), P(j + 1, i + 1), P(j, i + 1)]; f.tri(a[0], b[0], c[0], k, [a[1], b[1], c[1]]); f.tri(a[0], c[0], d[0], k, [a[1], c[1], d[1]]); } }
}
/** Crates of fruit in rows that rise towards the back, on a table with a cloth before it and plastic crates below. */
function fruitStall(f, e, o) {
  const { x0, x1, h0, h1 } = e, W = x1 - x0, z1 = o + (e.out ?? 0.6), deep = e.deep ?? 0.9, rows = e.rows || max(1, round(deep / 0.36)), d = deep / rows, rise = (e.rise ?? 0.4) / rows, top = h1 - 0.13, n = max(1, round(W / (e.crate || 0.4))), w = W / n, goods = e.goods || [[206, 92, 50], [92, 120, 48], [222, 158, 50], [168, 44, 40]];
  const wood = skin(e.wood, 'wood_painted', [206, 180, 134]), cloth = skin(e.cloth, 'fabric', [222, 220, 210]), box = skin(e.boxes, 'panel', [38, 70, 156]), fall = min(e.fall ?? 0.24, top - h0), dark = { m: 'plain', t: [30, 28, 26] };
  const bend = f.fine && !f.mid ? max(2, round(W / 0.14)) : 1, Z = (i) => z1 + (bend > 1 ? (i % 2 ? 0.012 : 0) : 0);
  for (let i = 0; i < bend; i++) f.quad([x0 + W * i / bend, top - fall, Z(i) + 0.006], [x0 + W * (i + 1) / bend, top - fall, Z(i + 1) + 0.006], [x0 + W * (i + 1) / bend, top, z1], [x0 + W * i / bend, top, z1], cloth, [0, 0, 1]);
  for (const [x, k] of [[x0, -1], [x1, 1]]) f.quad([x, top - fall, z1 - deep], [x, top - fall, z1], [x, top, z1], [x, top, z1 - deep], cloth, [k, 0, 0]);
  f.quad([x0, top, z1 - deep], [x1, top, z1 - deep], [x1, top, z1], [x0, top, z1], dark, [0, 1, 0]);
  for (const [x, k] of [[x0 + 0.04, -1], [x1 - 0.04, 1]]) f.quad([x, h0, z1 - deep], [x, h0, z1 - 0.16], [x, top, z1 - 0.16], [x, top, z1 - deep], dark, [k, 0, 0]);   // stock in the dark under the table
  if (top - fall - h0 > 0.1) {   // the crates below stand a little back
    const H = min(0.32, top - fall - h0 + 0.05), z = z1 - 0.1; f.quad([x0 + 0.02, h0, z - 0.06], [x1 - 0.02, h0, z - 0.06], [x1 - 0.02, top - fall + 0.05, z - 0.06], [x0 + 0.02, top - fall + 0.05, z - 0.06], dark, [0, 0, 1]);
    for (let i = 0; i < n; i++) { const a = x0 + (i + 0.04) * w, b = x0 + (i + 0.96) * w; f.box(a, b, h0, h0 + H, z - 0.3, z, box, 'b'); if (f.fine && !f.mid) for (let j = 1; j < 5; j++) f.quad([a + 0.03, h0 + H * j / 5 - 0.008, z + 0.002], [b - 0.03, h0 + H * j / 5 - 0.008, z + 0.002], [b - 0.03, h0 + H * j / 5 + 0.008, z + 0.002], [a + 0.03, h0 + H * j / 5 + 0.008, z + 0.002], shade(box, 0.4), [0, 0, 1]); }
    if (f.fine) for (const x of [x0 + 0.03, x1 - 0.03]) f.box(x - 0.02, x + 0.02, h0, top, z1 - deep + 0.02, z1 - deep + 0.06, wood, 'tb');
  }
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
    const a = x0 + i * w + 0.008, b = a + w - 0.016, q = z1 - r * d, y = top + r * rise, H = 0.1, u = [y + H * 0.6, y + H * 0.6 + rise], t = goods[(i + r * 2 + Math.floor(f.dice(x0, r, i) * goods.length)) % goods.length], s = { m: 'plain', t };
    f.box(a, b, r ? y - rise : y, y + H, q - 0.012, q, wood, 'b'); if (f.fine) for (const [x, k] of [[a, -1], [b, 1]]) f.quad([x, top, q], [x, top, q - d], [x, y + H + rise, q - d], [x, y + H, q], wood, [k, 0, 0]);
    f.quad([a, u[0], q - 0.012], [b, u[0], q - 0.012], [b, u[1], q - d], [a, u[1], q - d], f.fine && !f.mid ? shade(s, 0.5) : s, [0, 1, 0.5]);
    if (!f.fine || f.mid) continue;
    const R = 0.034 + 0.022 * f.dice(x0, r, i, 4), nx = max(2, Math.floor((b - a) / (R * 2.1))), nz = max(2, Math.floor((d - 0.02) / (R * 2.1)));   // fruit: six-sided caps, for only their tops show
    for (let j = 0; j < nx; j++) for (let k = 0; k < nz; k++) { const v = (k + 0.5) / nz, g = f.dice(a, j, k), cx = a + (b - a) * (j + 0.5) / nx + (g - 0.5) * R * 0.5, cz = q - 0.012 - (d - 0.012) * v, ch = mix(u[0], u[1], v) + (g - 0.3) * R * 0.5; lathe(f, [[R, ch], [R * 0.8, ch + R * 0.62], [0, ch + R]], cx, cz, shade(s, 0.82 + 0.36 * g), 6); }
    if (!r && f.dice(x0, i, 8) < 0.75) { const m = mix(a, b, 0.3 + 0.4 * f.dice(x0, i, 9)); f.quad([m - 0.05, y + 0.02, q + 0.004], [m + 0.05, y + 0.02, q + 0.004], [m + 0.05, y + 0.09, q + 0.004], [m - 0.05, y + 0.09, q + 0.004], { m: 'panel', t: [236, 234, 226] }, [0, 0, 1]); }
  }
  if (f.fine) (e.hang || []).forEach(([x, a, b, z = 0], i) => { f.box(x - 0.004, x + 0.004, a, b, o + z - 0.004, o + z + 0.004, dark, 'tb'); const m = max(1, round((b - a) / (f.mid ? 0.24 : 0.13))); for (let j = 0; j < m; j++) { const h = mix(a, b, (j + 0.5) / m), R = 0.05 + 0.02 * f.dice(x, j, 1); lathe(f, [[0, h - R], [R * 0.72, h - R * 0.7], [R, h], [R * 0.72, h + R * 0.7], [0, h + R]], x + (f.dice(x, j, 2) - 0.5) * 0.04, o + z, { m: 'plain', t: goods[(i + j) % goods.length] }, f.mid ? 4 : 7); } });
}

/** What this file adds to the lists of the other parts. */
export const MORE_EXTRAS = { bar, turned, fruit_stall: fruitStall, scaffold, tower, dome, patch, painting, banner: poleBanner, fan_grille: (f, e, o) => fanGrille(f, e, o + (e.out ?? 0.02), skin(e.skin, 'metal_painted', [34, 34, 36])) };
export const MORE_TRIMS = { gable, column: columnTrim, voussoirs };
