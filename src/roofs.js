import * as THREE from 'three';
import { measured, shapeOf } from './packed.js';

/** Tiled roofs on the houses that would have one: the plan shrinks upward to its ridges, with eaves over the wall. Broad ones are flatter. */
const TILE = 50, PITCH = 0.34, EAVES = 0.45, MOST = 3, LEAST = 0.2;

export function inset(ring, d) {
  const n = ring.length;
  return ring.map((p, i) => {
    const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n];
    let ux = p[0] - a[0], uz = p[1] - a[1], vx = b[0] - p[0], vz = b[1] - p[1];
    const lu = Math.hypot(ux, uz) || 1, lv = Math.hypot(vx, vz) || 1;
    ux /= lu; uz /= lu; vx /= lv; vz /= lv;
    const nx = -uz - vz, nz = ux + vx, k = Math.max(0.35, (nx * nx + nz * nz) / 2);
    return [p[0] + nx / k * d, p[1] + nz / k * d];
  });
}

/** The ring with every edge moved outward by its own distance. */
export function spread(ring, out) {
  const n = ring.length, line = ring.map((p, i) => {
    const q = ring[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    return { p: [p[0] + u[1] * out[i], p[1] - u[0] * out[i]], u };
  });
  return ring.map((p, i) => {
    const a = line[(i + n - 1) % n], b = line[i], den = a.u[0] * b.u[1] - a.u[1] * b.u[0];
    if (Math.abs(den) < 0.2) return b.p;
    const t = ((b.p[0] - a.p[0]) * b.u[1] - (b.p[1] - a.p[1]) * b.u[0]) / den;
    return [a.p[0] + a.u[0] * t, a.p[1] + a.u[1] * t];
  });
}

export const area = (r) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;

export function simple(ring) {
  for (let i = 0; i < ring.length; i++) for (let j = i + 2; j < ring.length; j++) {
    if (i === 0 && j === ring.length - 1) continue;
    const [a, b, c, d] = [ring[i], ring[i + 1], ring[j], ring[(j + 1) % ring.length]], s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    if (s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0) return false;
  }
  return true;
}

/**
 * The slopes of a hipped roof over any simple plan, all equally steep: its walls move inward together until they meet (a straight skeleton).
 * Returns {deep, bands: [{e, a, b, c, d, t0, t1}]}: the stretch of edge e between distances t0 and t1 from the wall; null when it does not come out.
 */
function slopes(ring) {
  const n = ring.length, edges = ring.map((p, i) => { const q = ring[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; return { u, n: [-u[1], u[0]] }; });
  const bands = [], todo = [{ t: 0, loop: ring.map((p, e) => ({ p, e })) }];
  let deep = 0;
  for (let turn = 0; todo.length && turn < 200; turn++) {
    let { t, loop } = todo.pop();
    // Edges that have shrunk to nothing go, and so do spikes between two edges that have met.
    for (let i = 0; i < loop.length && loop.length > 2;) {
      const m = loop.length, v = loop[i], next = loop[(i + 1) % m], prev = loop[(i + m - 1) % m];
      if (Math.hypot(next.p[0] - v.p[0], next.p[1] - v.p[1]) < 1e-3) { next.p = v.p; loop.splice(i, 1); i = 0; continue; }
      const a = edges[prev.e], b = edges[v.e];
      if (a.u[0] * b.u[0] + a.u[1] * b.u[1] < -0.99999) {
        if (Math.hypot(prev.p[0] - v.p[0], prev.p[1] - v.p[1]) < Math.hypot(next.p[0] - v.p[0], next.p[1] - v.p[1])) prev.e = v.e;
        loop.splice(i, 1); i = 0; continue;
      }
      i++;
    }
    const m = loop.length;
    if (m < 3 || area(loop.map((v) => v.p)) < 1e-3) continue;
    const go = loop.map((v, i) => {
      const a = edges[loop[(i + m - 1) % m].e].n, b = edges[v.e].n, den = a[0] * b[1] - a[1] * b[0];
      return Math.abs(den) < 1e-4 ? b : [(b[1] - a[1]) / den, (a[0] - b[0]) / den];
    });
    let step = Infinity, split = null;
    loop.forEach((v, i) => {
      const j = (i + 1) % m, { u } = edges[v.e], close = -((go[j][0] - go[i][0]) * u[0] + (go[j][1] - go[i][1]) * u[1]), l = (loop[j].p[0] - v.p[0]) * u[0] + (loop[j].p[1] - v.p[1]) * u[1];
      if (close > 1e-9 && l / close < step) { step = Math.max(0, l / close); split = null; }
    });
    loop.forEach((v, i) => {
      const a = edges[loop[(i + m - 1) % m].e].u, b = edges[v.e].u;
      if (a[0] * b[1] - a[1] * b[0] > -1e-4) return;
      loop.forEach((w, j) => {
        const k = (j + 1) % m;
        if (j === i || k === i) return;
        const { u, n: q } = edges[w.e], gain = 1 - go[i][0] * q[0] - go[i][1] * q[1], far = (v.p[0] - w.p[0]) * q[0] + (v.p[1] - w.p[1]) * q[1];
        if (gain < 1e-6 || far < -1e-6 || far / gain >= step - 1e-7) return;
        const s = Math.max(0, far / gain), at = (x) => (loop[x].p[0] + go[x][0] * s) * u[0] + (loop[x].p[1] + go[x][1] * s) * u[1], here = at(i);
        if (here > at(j) - 1e-6 && here < at(k) + 1e-6) { step = s; split = [i, j]; }
      });
    });
    if (!Number.isFinite(step)) return null;
    const moved = loop.map((v, i) => ({ e: v.e, p: [v.p[0] + go[i][0] * step, v.p[1] + go[i][1] * step] }));
    if (step > 1e-6) loop.forEach((v, i) => { const j = (i + 1) % m; bands.push({ e: v.e, a: v.p, b: loop[j].p, c: moved[j].p, d: moved[i].p, t0: t, t1: t + step }); });
    t += step; deep = Math.max(deep, t);
    if (!split) { todo.push({ t, loop: moved }); continue; }
    const [i, j] = split, from = (x, y) => { const out = []; for (let q = (x + 1) % m; ; q = (q + 1) % m) { out.push({ ...moved[q] }); if (q === y) return out; } };
    todo.push({ t, loop: [{ ...moved[i] }, ...from(i, j)] }, { t, loop: [{ p: moved[i].p, e: moved[j].e }, ...from(j, (i + m - 1) % m)] });
  }
  const covered = bands.reduce((s, q) => s + area([q.a, q.b, q.c, q.d]), 0), whole = area(ring);
  return !todo.length && Math.abs(covered - whole) < whole * 0.01 ? { deep, bands } : null;
}

/** Where x, z lies on the tiles of a measured slope: along its eaves, and up. */
const tilesOn = ({ lay: { g, long, low } }, x, z) => [z * g[0] - x * g[1], Math.max(-4, (x * g[0] + z * g[1]) * long - low)];

/** The colour of a roof that nobody saw. */
const claySome = (tone) => { const k = (tone * 7.3) % 1; return [0.38 + 0.08 * k, 0.21 + 0.08 * k, 0.135 + 0.07 * k]; };

export class Roofs {
  constructor() { this.pos = []; this.nor = []; this.at = []; this.tone = []; this.tint = []; }

  /**
   * Returns false when the plan is too odd for a pitched roof. `eaves`: how far it stands out over each edge, where that is known.
   * `own`: edges where the front has eaves of its own, which must be seen from below. `least`: the smallest plan, in square metres. `tint`: the colour of its tiles, where it was seen.
   */
  add(ring, top, tone, eaves, own, least = 22, tint = claySome(tone)) {
    let r = [];
    for (let i = 0; i < ring.length; i += 2) r.push([ring[i], ring[i + 1]]);
    let over = r.map((_, i) => eaves?.[i] ?? EAVES), bare = r.map((_, i) => !!own?.[i]);
    const long = r.map((p, i) => { const q = r[(i + 1) % r.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.35; });
    r = r.filter((_, i) => long[i]); over = over.filter((_, i) => long[i]); bare = bare.filter((_, i) => long[i]);
    if (r.length < 3 || r.length > 14) return false;
    if (area(r) < 0) { r.reverse(); [over, bare] = [over, bare].map((v) => v.map((_, i) => v[(2 * v.length - 2 - i) % v.length])); }
    const size = area(r), around = r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + Math.hypot(p[0] - q[0], p[1] - q[1]); }, 0);
    if (size < least || size > (eaves ? 700 : 420)) return false;
    if (!simple(r)) return false;
    // Where walls meet all at once the sum may fail: then with corners a millimetre or so aside.
    const roof = slopes(r) || slopes(r.map(([x, z], i) => [x + Math.sin(i * 7.3 + 1) * 2e-3, z + Math.sin(i * 4.1 + 2) * 2e-3])) || slopes(r.map(([x, z], i) => [x + Math.sin(i * 3.7) * 0.02, z + Math.sin(i * 5.9 + 1) * 0.02]));
    if (!roof || roof.deep < 0.8) return false;
    const pitch = Math.max(LEAST, Math.min(PITCH, MOST / roof.deep)), k = Math.hypot(1, pitch), n = r.length;
    const lower = eaves ? spread(r, over) : inset(r, -EAVES), low = over.map((d) => top - d * pitch + 0.12), high = (t) => top + t * pitch + 0.12;
    const put = (c, nor, at) => { for (const i of c.length > 3 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) { this.pos.push(...c[i]); this.nor.push(...nor); this.at.push(...at[i]); this.tone.push(tone); this.tint.push(...tint); } };
    const face = r.map((a, i) => { const b = r[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return { u, nor: [u[1] * pitch / k, 1 / k, -u[0] * pitch / k], s: (p) => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1] }; });
    for (const { e, a, b, c, d, t0, t1 } of roof.bands) {
      const { s, nor } = face[e], h0 = (t0 + over[e]) * k, h1 = (t1 + over[e]) * k, y0 = high(t0), y1 = high(t1), wide = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-3;
      const c4 = [[a, y0, h0], [b, y0, h0], ...(wide(c, d) ? [[c, y1, h1]] : []), [d, y1, h1]];
      put(c4.map(([p, y]) => [p[0], y, p[1]]), nor, c4.map(([p, , h]) => [s(p), h]));
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = lower[i], b = lower[j], { u: [ux, uz], nor, s } = face[i], y0 = low[i], y1 = high(0), h = over[i] * k;
      if (Math.abs(over[i]) > 0.005) put([[a[0], y0, a[1]], [b[0], y0, b[1]], [r[j][0], y1, r[j][1]], [r[i][0], y1, r[i][1]]], nor, [[s(a), 0], [s(b), 0], [s(r[j]), h], [s(r[i]), h]]);
      if (bare[i]) continue;
      put([[a[0], y0 - 0.1, a[1]], [b[0], y0 - 0.1, b[1]], [b[0], y0, b[1]], [a[0], y0, a[1]]], [uz, 0, -ux], [[s(a), -9], [s(b), -9], [s(b), -9], [s(a), -9]]);
      put([[a[0], y0 - 0.1, a[1]], [b[0], y0 - 0.1, b[1]], [r[j][0], y0 - 0.1, r[j][1]], [r[i][0], y0 - 0.1, r[i][1]]], [0, -1, 0], [[0, -9], [0, -9], [0, -9], [0, -9]]);
    }
    return true;
  }

  /** One slope as it was measured: `f` its plane y = p0 + p1 x + p2 z, `rings` its corners [x, y, z], holes after the outline. */
  face(f, rings, tone, tint = claySome(tone)) {
    const all = rings.flat(), n = Math.hypot(1, f.p[1], f.p[2]);
    for (const t of THREE.ShapeUtils.triangulateShape(rings[0].map((p) => new THREE.Vector2(p[0], p[2])), rings.slice(1).map((r) => r.map((p) => new THREE.Vector2(p[0], p[2]))))) this.corner(t.map((i) => all[i]), [-f.p[1] / n, 1 / n, -f.p[2] / n], t.map((i) => tilesOn(f, all[i][0], all[i][2])), tone, tint);
  }

  corner(points, nor, at, tone, tint) { points.forEach((p, i) => { this.pos.push(...p); this.nor.push(...nor); this.at.push(...at[i]); this.tone.push(tone); this.tint.push(...tint); }); }

  /** The row of tiles in mortar where two slopes meet at the top, from a to b, both [x, y, z]. */
  ridge(a, b, tone, tint) {
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
    if (l < 0.4) return;
    const n = [(b[2] - a[2]) / l, -(b[0] - a[0]) / l], at = (p, s, up) => [p[0] + n[0] * s, p[1] + up, p[2] + n[1] * s];
    for (const s of [1, -1]) {
      const q = [at(a, 0.13 * s, -0.03), at(b, 0.13 * s, -0.03), at(b, 0, 0.09), at(a, 0, 0.09)], u = [[0, -20], [l, -20], [l, -20], [0, -20]], nor = [n[0] * 0.55 * s, 0.835, n[1] * 0.55 * s];
      for (const t of s > 0 ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]) this.corner(t.map((i) => q[i]), nor, t.map((i) => u[i]), tone, tint);
    }
  }

  /** What stands out over a wall: q its four corners [x, z], the two outer ones first, y their heights, n the way out. */
  eave(f, q, y, n, tone, thick, tint = claySome(tone)) {
    const k = Math.hypot(1, f.p[1], f.p[2]), dark = [0, 1, 2, 3].map(() => [0, -9]), put = (list, nor, at) => { for (const t of [[0, 1, 2], [0, 2, 3]]) this.corner(t.map((i) => list[i]), nor, t.map((i) => at[i]), tone, tint); };
    const up = q.map((p, i) => [p[0], y[i], p[1]]), low = up.map(([a, b, c]) => [a, b - thick, c]);
    put(up, [-f.p[1] / k, 1 / k, -f.p[2] / k], q.map((p) => tilesOn(f, ...p)));
    put(low, [0, -1, 0], dark);
    put([low[0], low[1], up[1], up[0]], [n[0], 0, n[1]], dark);
  }

  /** Plain arrays by tiles, whole triangles each, so that what the houses hide is not drawn. */
  pack() {
    const { pos, nor, at, tone, tint } = this, tiles = new Map();
    for (let i = 0; i < tone.length; i += 3) {
      const x = (pos[3 * i] + pos[3 * i + 3] + pos[3 * i + 6]) / 3, z = (pos[3 * i + 2] + pos[3 * i + 5] + pos[3 * i + 8]) / 3, key = `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;
      if (!tiles.has(key)) tiles.set(key, []);
      tiles.get(key).push(i);
    }
    this.pos = this.nor = this.at = this.tone = this.tint = null;
    return [...tiles.values()].map((own) => measured(Object.fromEntries([['position', pos, 3], ['normal', nor, 3], ['at', at, 2], ['tone', tone, 1], ['tint', tint, 3]].map(([k, a, n]) => {
      const to = new Float32Array(own.length * 3 * n);
      own.forEach((i, j) => { for (let q = 0; q < 3 * n; q++) to[j * 3 * n + q] = a[i * n + q]; });
      return [k, [to, n]];
    }))));
  }

  static raise(tiles) {
    const group = new THREE.Group(), m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 at; attribute float tone; attribute vec3 tint; varying vec2 vAt; varying float vTone; varying vec3 vTint;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = at; vTone = tone; vTint = tint;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vAt; varying float vTone; varying vec3 vTint;
        float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }`)
        .replace('#include <map_fragment>', `
        // Curved Arab tiles: channels up the slope, a step at every course.
        vec2 q = vAt / vec2(.21, .36); vec2 cell = floor(q);
        float close = 1. - smoothstep(.12, .6, max(fwidth(q.x), fwidth(q.y))), some = h21(cell + vTone * 17.);
        // Its own colour; here and there mended with newer tiles, or greyer with moss.
        vec2 bed = q / vec2(9., 5.), f = fract(bed); f = f * f * (3. - 2. * f); vec2 b = floor(bed) + floor(vTone * 37.);
        float worn = mix(mix(h21(b), h21(b + vec2(1, 0)), f.x), mix(h21(b + vec2(0, 1)), h21(b + 1.), f.x), f.y);
        vec3 clay = vTint * mix(vec3(1.2, 1.12, 1.05), vec3(.76, .84, .86), worn);
        // From afar the single tiles run together, but not the streaks of rain down the slope.
        vec2 run = q / vec2(1., 14.) + 7.; float thin = 1. - smoothstep(.3, 1.4, fwidth(run.x));
        clay *= 1. + (h21(floor(run) + floor(vTone * 91.)) - .5) * .34 * thin;
        clay *= mix(vec3(1.), vec3(.74, .72, .7) + some * vec3(.52, .56, .6), close);
        float ridge = abs(fract(q.x) - .5) * 2.;
        clay *= mix(1., mix(.42, 1.12, smoothstep(0., .75, 1. - ridge)) * mix(.7, 1., smoothstep(0., .18, fract(q.y))) / .834, close);
        diffuseColor.rgb = vAt.y < -15. ? vTint * mix(1.08, .8 + .3 * smoothstep(0., .12, fract(vAt.x / .42)), 1. - smoothstep(.04, .2, fwidth(vAt.x))) : vAt.y < -5. ? vec3(.33, .25, .18) : clay;`)
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    };
    for (const t of tiles) {
      const mesh = new THREE.Mesh(shapeOf(t), m);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}
