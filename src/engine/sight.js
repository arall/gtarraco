import * as THREE from 'three';
import { underPorch } from '../city/seu.js';
import { DrawList } from './drawlist.js';

/** Layers: what the rider sees now, what throws shadows, and everything (for the mirrors in the panes). */
export const SEEN = 0, SHADOW = 1, ALL = 2;
const RAYS = 4096, REACH = 220, CELL = 40, STEPS = 24, GROW = 1.23, FIRST = 2, SPARE = 0.4;
const MASK = RAYS - 1; // ray indices wrap at a power of two
const EDGE = Array.from({ length: STEPS }, (_, k) => FIRST * GROW ** k);
/** For every quarter of a metre the first ring that may be wide enough. */
const RING = Uint8Array.from({ length: Math.ceil(EDGE[STEPS - 1] * 4) + 2 }, (_, i) => Math.max(0, EDGE.findIndex((e) => e >= i / 4)));
/** Things up to so many metres wide lie in heaps of so many metres: a heap out of sight is passed over as one. */
const HEAPS = [[48, 32], [130, 128], [260, 256]];
/** For `update`, which comes every frame. */
const lens = new THREE.Matrix4(), way = new THREE.Vector3(), corner = new THREE.Vector3();
const ringOf = (r) => Array.from({ length: r.length / 2 }, (_, i) => [r[2 * i], r[2 * i + 1]]);

/**
 * What the houses hide. Round the eye run 4096 rays; for each is kept how high the walls reach that stand within every distance.
 * A thing is left out when all rays to it end at walls nearer than it is and higher than its top. Only the rays within the picture are followed.
 */
export class Sight {
  constructor(scene) {
    this.houses = []; this.cells = new Map(); this.things = new Map(); this.heaps = new Map(); this.eye = new THREE.Vector3(NaN, 0, 0); this.mark = 0; this.on = true;
    this.lens = new THREE.Matrix4(); this.view = new THREE.Frustum(); this.from = 0; this.to = RAYS;
    this.high = new Float32Array(RAYS * STEPS);
    this.drawn = new DrawList(scene, this.things, { seen: SEEN, shadow: SHADOW, nothing: 31 });   // 31: `nobody` of shade.js
    this.cos = Float64Array.from({ length: RAYS }, (_, i) => Math.cos((i + 0.5) / RAYS * 2 * Math.PI));
    this.sin = Float64Array.from({ length: RAYS }, (_, i) => Math.sin((i + 0.5) / RAYS * 2 * Math.PI));
  }

  /** The houses as they were built: only what is surely a closed wall counts. Call it when the heights are final. */
  wall(city, ground, relief, skip) {
    const specs = relief?.fronts.specs || {};
    city.buildings.forEach((b, k) => {
      if (b.gone || b.yard || skip.has(b.id)) return;
      const plan = ringOf(b.r[0]), next = (i) => plan[(i + 1) % plan.length], foot = (i) => ground.at((plan[i][0] + next(i)[0]) / 2, (plan[i][1] + next(i)[1]) / 2);
      if (relief && plan.some((p, i) => underPorch(b, b.f[0][i], p, next(i)))) return;
      if (city.passages.some((w) => w.some(([x, z]) => plan.some((p) => Math.hypot(p[0] - x, p[1] - z) < 25)))) return;
      const holes = [], edges = [], spec = plan.map((_, i) => specs[b.id[0] === 'c' ? `${b.id}_${i}` : `${k}_0_${i}`]);
      spec.forEach((s, i) => {
        const a = plan[i], e = next(i), l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, at = (x) => [e[0] + (a[0] - e[0]) * x / l, e[1] + (a[1] - e[1]) * x / l];
        for (const g of s?.sections.flatMap((c) => c.ground || []) || []) if (g.kind === 'passage' || (g.kind === 'porch' && (!(g.deep ?? 3) || [g.left, g.right, g.back].includes('open')))) for (const x of g.xs?.length ? g.xs : [g.x0]) holes.push([at(x - 0.5), at(x + g.x1 - g.x0 + 0.5)]);
      });
      const bodies = specs._houses?.[b.id]?.bodies;
      if (bodies?.length && spec.some(Boolean)) {
        for (const c of bodies) if (c.roof !== 'none' && plan[c.wall]) this.ring(edges, c.ring, () => foot(c.wall) + c.top - SPARE);
      } else this.ring(edges, plan, (i) => Math.min(b.least?.[i] ?? b.t, spec[i] ? foot(i) + Math.min(...spec[i].sections.map((s) => s.top)) : b.least?.[i] ?? relief?.walls.get(`${k},0,${i}`)?.top ?? b.t) - SPARE);
      const xs = plan.map((p) => p[0]), zs = plan.map((p) => p[1]), all = edges.flatMap(([ax, az, bx, bz]) => [[ax, az], [bx, bz]]), mx = (Math.min(...xs) + Math.max(...xs)) / 2, mz = (Math.min(...zs) + Math.max(...zs)) / 2;
      const house = { edges, holes, seen: 0, x: mx, z: mz, r: Math.max(0, ...all.map(([x, z]) => Math.hypot(x - mx, z - mz))) };
      this.houses.push(house);
      for (let i = Math.floor(Math.min(...xs) / CELL); i <= Math.floor(Math.max(...xs) / CELL); i++) for (let j = Math.floor(Math.min(...zs) / CELL); j <= Math.floor(Math.max(...zs) / CELL); j++) {
        const key = i * 4096 + j;
        if (!this.cells.has(key)) this.cells.set(key, []);
        this.cells.get(key).push(house);
      }
    });
  }

  ring(edges, ring, top) {
    const way = ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) > 0;
    ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; edges.push(way ? [...p, ...q, top(i)] : [...q, ...p, top(i)]); });
  }

  /** Everything under `root` is looked after from now on. */
  add(root) {
    this.drawn.open(root);
    root.traverse((m) => {
      if (!m.isMesh || !m.frustumCulled) return;
      const box = new THREE.Box3();
      if (m.isInstancedMesh) { m.computeBoundingBox(); box.copy(m.boundingBox); } else { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); box.copy(m.geometry.boundingBox); }
      box.applyMatrix4(m.matrixWorld);
      m.layers.mask = (1 << SEEN | 1 << ALL | (m.castShadow ? 1 << SHADOW : 0)) & (m.userData.only ?? 7);   // `only`: the layers a thing is made for
      box.at = -1; box.home = null; this.things.set(m, box); this.pile(m, box); this.drawn.stale(m);
      if (this.on && this.eye.x === this.eye.x) this.judge(m, box);
    });
  }

  /** What the panes mirror: neither small nor distant things, which nobody misses there and which would hold up the ride. */
  mirror(x, z) {
    for (const [m, { min, max }] of this.things) {
      const d = Math.hypot(Math.max(min.x - x, x - max.x, 0), Math.max(min.z - z, z - max.z, 0));
      if (m.userData.fine || !((m.userData.only ?? 7) & 1 << ALL) || d > 220 || (d > 25 && (max.y - min.y) / d < 0.045)) m.layers.mask &= ~(1 << ALL); else m.layers.mask |= 1 << ALL;
    }
  }

  /** Puts a thing into the heap about its middle; what is very large is a heap of its own. */
  pile(m, box) {
    this.leave(m);
    const { min, max } = box, wide = Math.max(max.x - min.x, max.z - min.z), size = HEAPS.find(([most]) => wide >= 0 && wide <= most)?.[1], key = size ? `${size},${Math.floor((min.x + max.x) / 2 / size)},${Math.floor((min.z + max.z) / 2 / size)}` : m;
    if (!this.heaps.has(key)) this.heaps.set(key, { box: new THREE.Box3(), own: new Map(), seen: true });
    const heap = this.heaps.get(key); heap.own.set(m, box); heap.box.union(box); heap.seen = true; m.userData.heap = key;
  }

  leave(m) { const heap = this.heaps.get(m.userData.heap); if (heap?.own.delete(m) && !heap.own.size) this.heaps.delete(m.userData.heap); }

  drop(root) { root.traverse((m) => { if (this.things.delete(m)) { this.leave(m); this.drawn.stale(m); } }); }

  /** Looks at everything, heap by heap. */
  judgeAll() {
    for (const heap of this.heaps.values()) {
      if (this.on && !(this.view.intersectsBox(heap.box) && this.sees(heap.box))) {
        if (heap.seen) for (const [m, box] of heap.own) { m.layers.mask &= ~(1 << SEEN); if (box.at >= 0) this.drawn.turn(m, box, false); }
        heap.seen = false;
      } else { heap.seen = true; for (const [m, box] of heap.own) this.judge(m, box); }
    }
  }

  /** Is anything of the box in sight? */
  sees({ min, max }) {
    const { x, y, z } = this.eye, x0 = min.x - SPARE - x, x1 = max.x + SPARE - x, z0 = min.z - SPARE - z, z1 = max.z + SPARE - z;
    const dx = Math.max(x0, -x1, 0), dz = Math.max(z0, -z1, 0), near = Math.hypot(dx, dz);
    if (near < FIRST) return true;
    let step = STEPS - 1;
    while (step >= 0 && EDGE[step] > near) step--;
    if (step < 0) return true;
    const up = max.y + SPARE - y, rise = up > 0 ? up / near : up / Math.hypot(Math.max(-x0, x1), Math.max(-z0, z1));
    // The corners about the middle; from outside a box spans less than half a turn.
    const middle = Math.atan2((z0 + z1) / 2, (x0 + x1) / 2);
    let from = 0, to = 0;
    for (let i = 0; i < 4; i++) {
      let a = Math.atan2(i & 1 ? z1 : z0, i & 2 ? x1 : x0) - middle;
      if (a > Math.PI) a -= 2 * Math.PI; else if (a < -Math.PI) a += 2 * Math.PI;
      if (a < from) from = a; if (a > to) to = a;
    }
    const k = RAYS / 2 / Math.PI, high = this.high;
    for (let i = Math.floor((middle + from) * k) - 1, end = Math.ceil((middle + to) * k) + 1; i <= end; i++) {
      if (high[(i & MASK) * STEPS + step] < rise) return true;
    }
    return false;
  }

  judge(m, box) {
    const seen = !m.userData.off && !!((m.userData.only ?? 7) & 1 << SEEN) && (!this.on || (this.view.intersectsBox(box) && this.sees(box)));
    if (seen) m.layers.mask |= 1 << SEEN; else m.layers.mask &= ~(1 << SEEN);
    if (seen !== box.at >= 0) this.drawn.turn(m, box, seen);
  }

  /** Looks again when the eye has moved or turned. */
  update(camera) {
    camera.updateMatrixWorld();
    lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (lens.equals(this.lens)) return;
    this.lens.copy(lens); this.view.setFromProjectionMatrix(lens);
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    // The turn of the four corners of the picture; looking steeply up or down it may be the whole circle.
    camera.getWorldDirection(way);
    const middle = Math.atan2(way.z, way.x), k = RAYS / 2 / Math.PI;
    let wide = 0;
    for (let i = 0; i < 4; i++) {
      const c = corner.set(i & 2 ? 1 : -1, i & 1 ? 1 : -1, 0.5).unproject(camera).sub(this.eye);
      wide = Math.max(wide, Math.abs(Math.atan2(c.z * way.x - c.x * way.z, c.x * way.x + c.z * way.z)));
    }
    if (wide < 1.4) { this.from = (Math.floor((middle - wide) * k) - 3 + RAYS) % RAYS; this.to = this.from + Math.ceil(2 * wide * k) + 6; } else { this.from = 0; this.to = RAYS; }
    this.look();
    this.judgeAll();
  }

  look() {
    const { high, cos, sin, cells } = this, { x, y, z } = this.eye, mark = ++this.mark, k = RAYS / 2 / Math.PI;
    // An unwatched ray can never show a box. Set that once for all the
    // boxes, including when the field of view crosses ray zero.
    const start = this.from, end = this.to, width = end - start;
    if (end < RAYS) {
      high.fill(Infinity, 0, start * STEPS);
      high.fill(-Infinity, start * STEPS, (end + 1) * STEPS);
      high.fill(Infinity, (end + 1) * STEPS);
    } else if (width >= MASK) high.fill(-Infinity);
    else {
      high.fill(-Infinity, 0, (end - RAYS + 1) * STEPS);
      high.fill(Infinity, (end - RAYS + 1) * STEPS, start * STEPS);
      high.fill(-Infinity, start * STEPS);
    }
    for (let i = Math.floor((x - REACH) / CELL); i <= Math.floor((x + REACH) / CELL); i++) for (let j = Math.floor((z - REACH) / CELL); j <= Math.floor((z + REACH) / CELL); j++) {
      const list = cells.get(i * 4096 + j);
      if (list) for (const h of list) {
        if (h.seen === mark) continue;
        h.seen = mark;
        // Houses that lie beside the picture hide nothing in it.
        const far = Math.hypot(h.x - x, h.z - z);
        if (far > h.r + EDGE[STEPS - 1]) continue;
        if (far > h.r + 0.1) { const middle = Math.atan2(h.z - z, h.x - x) * k, half = Math.asin(h.r / far) * k + 2, from = ((Math.floor(middle - half) - this.from) % RAYS + RAYS) % RAYS; if (from > this.to - this.from && from + 2 * half + 2 < RAYS) continue; }
        const gaps = h.holes.map(([a, b]) => this.span(a[0] - x, a[1] - z, b[0] - x, b[1] - z));
        for (const edge of h.edges) {
          const px = edge[0] - x, pz = edge[1] - z, qx = edge[2] - x, qz = edge[3] - z, turn = px * qz - pz * qx;
          if (turn >= -1e-6) continue;   // seen from behind
          let from = Math.atan2(qz, qx), to = Math.atan2(pz, px);
          if (to < from) to += 2 * Math.PI;
          const ex = qx - px, ez = qz - pz, up = edge[4] - y;
          rays: for (let r = Math.ceil(from * k - 0.5), end = Math.floor(to * k - 0.5); r <= end; r++) {
            if (((r - start) & MASK) > width) continue;
            const ray = r & MASK;
            const d = turn / (cos[ray] * ez - sin[ray] * ex);
            if (!(d > 0) || d > EDGE[STEPS - 1]) continue;
            for (let i = 0; i < gaps.length; i++) {
              const gap = gaps[i];
              if ((ray >= gap[0] && ray <= gap[1]) || ray + RAYS <= gap[1]) continue rays;
            }
            let step = RING[(d * 4) | 0]; while (EDGE[step] < d) step++;
            const at = ray * STEPS + step, rise = up / d;
            if (rise > high[at]) high[at] = rise;
          }
        }
      }
    }
    for (let r = this.from; r <= Math.min(this.to, this.from + RAYS - 1); r++) {
      for (let s = 1, at = (r % RAYS) * STEPS + 1; s < STEPS; s++, at++) if (high[at] < high[at - 1]) high[at] = high[at - 1];
    }
  }

  /** The rays between two points, from the first (0 to RAYS) to the last, which may lie past the turn. */
  span(ax, az, bx, bz) {
    let a = Math.atan2(az, ax), b = Math.atan2(bz, bx), d = b - a;
    if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI;
    if (d < 0) { a = b; d = -d; }
    const k = RAYS / 2 / Math.PI, from = (Math.floor(a * k) - 1 + RAYS) % RAYS;
    return [from, from + Math.ceil(d * k) + 3];
  }
}
const LOG = Math.log(GROW);
