import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const GREEN = 40, AMBER = 3, CLEAR = 2, HALF = GREEN + AMBER + CLEAR;   // seconds: rounds of 90 as in Carrer Torres Jordi (mobility plan of the town, 2012); the shares are guessed
const LEAVE = 6;                                                        // the green man blinks for so long, and the last light for people is out before the cars start
const TILE = 120, SEEN = 230;
const BODY = [212, 164, 96], BLACK = [26, 27, 28], STEEL = [150, 156, 158], FOOT = [74, 100, 124], PAINTED = [66, 98, 84], WHITE = [220, 222, 220];
const OFF = [[0.1, 0.03, 0.025], [0.1, 0.07, 0.02], [0.02, 0.08, 0.06]], ON = [[1.6, 0.12, 0.06], [1.6, 0.75, 0.08], [0.1, 1.45, 0.95]], DARK = [0.015, 0.015, 0.015];
/** Bars of a figure seven: x, y, wide, high; and which of them each number has. */
const BARS = [[0, 1, 1, 0], [1, 0.5, 0, 1], [1, -0.5, 0, 1], [0, -1, 1, 0], [-1, -0.5, 0, 1], [-1, 0.5, 0, 1], [0, 0, 1, 0]], DIGITS = ['012345', '12', '01346', '01236', '1256', '02356', '023456', '012', '0123456', '012356'];

/** Seconds into the round of a group of lights, seen from one of its two axes. */
const within = (time, g, axis) => (time + g * 17.3 + (axis ? HALF : 0)) % (2 * HALF);
/** The light for cars: 0 green, 1 amber, 2 red. */
export const phase = (time, g, axis) => { const t = within(time, g, axis); return t < GREEN ? 0 : t < GREEN + AMBER ? 1 : 2; };
// For an approaching bus, assume the driver can still stop on amber.
export function waitForGreen(time,g,axis) {
  const t=within(time,g,axis);
  return t<GREEN ? 0 : 2*HALF-t;
}
/** The light for people who cross in front of those cars: [0 green, 1 green that blinks, 2 red; seconds until it changes]. */
export const walkPhase = (time, g, axis) => {
  const t = within(time, g, axis), end = 2 * HALF - CLEAR;
  return t >= HALF && t < end ? [t < end - LEAVE ? 0 : 1, end - t] : [2, t < HALF ? HALF - t : 3 * HALF - t];
};

const paint = (g, c) => {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
  const k = new THREE.Color().setRGB(...c.map((v) => v / 255), THREE.SRGBColorSpace).toArray();
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => k).flat(), 3)); return g;
};
const box = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
const rod = (r, y0, y1, c, n = 10) => paint(new THREE.CylinderGeometry(r, r, y1 - y0, n).translate(0, (y0 + y1) / 2, 0), c);
const hood = (r, x, y, z, c) => paint(new THREE.CylinderGeometry(r, r, r * 1.5, 10, 1, true, Math.PI * 0.45, Math.PI * 1.1).rotateX(Math.PI / 2).translate(x, y, z + r * 0.75), c);
/** A person of flat pieces, 1 high. */
const man = () => mergeGeometries([new THREE.CircleGeometry(0.1, 10).translate(0, 0.38, 0), new THREE.PlaneGeometry(0.2, 0.38).translate(0, 0.08, 0), new THREE.PlaneGeometry(0.07, 0.36).translate(-0.16, 0.08, 0), new THREE.PlaneGeometry(0.07, 0.36).translate(0.16, 0.08, 0),
  new THREE.PlaneGeometry(0.085, 0.4).translate(-0.057, -0.3, 0), new THREE.PlaneGeometry(0.085, 0.4).translate(0.057, -0.3, 0)]);

/** The traffic lights of public/city/signals.json (scripts/city/signals_build.py). All follow the clock that the cars obey. */
export class Signals {
  constructor({ posts }, ground, blocks) {
    this.group = new THREE.Group(); this.tiles = []; this.time = 0; this.said = -1;
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), glow = new THREE.MeshBasicMaterial(), shapes = { disc: new THREE.CircleGeometry(1, 16), man: man(), bar: new THREE.PlaneGeometry(1, 1) }, tiles = new Map();
    for (const post of posts) {
      const [x, z] = post.p, key = `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;
      if (!tiles.has(key)) tiles.set(key, { solid: [], disc: [], man: [], bar: [], things: [] });
      const t = tiles.get(key), from = Object.fromEntries(['solid', 'disc', 'man', 'bar'].map((n) => [n, t[n].length])), y = ground.top(x, z) - 0.01;
      this.post(post, t, y);
      const thing = { kind: 'signal', x, y, z, turn: 0, r: 0.1, high: post.low + 0.8, weight: [80, 6, 1.8], arms: post.arms?.map((a) => a.p), from, to: Object.fromEntries(Object.keys(from).map((n) => [n, t[n].length])) }; t.things.push(thing);
      const top = ground.at(x, z) + 1.2; thing.lines = [blocks.add([x - 0.1, z - 0.1], [x + 0.1, z + 0.1], top), blocks.add([x - 0.1, z + 0.1], [x + 0.1, z - 0.1], top)]; for (const l of thing.lines) l.thing = thing;
    }
    for (const t of tiles.values()) {
      const solid = new THREE.Mesh(mergeGeometries(t.solid), material), meshes = [solid], lamps = [];
      solid.castShadow = solid.receiveShadow = true; solid.geometry.computeBoundingSphere();
      for (const kind of ['disc', 'man', 'bar']) {
        if (!t[kind].length) continue;
        const m = new THREE.InstancedMesh(shapes[kind], glow, t[kind].length); t[kind].forEach((l, i) => { m.setMatrixAt(i, l.at); m.setColorAt(i, new THREE.Color(...DARK)); });
        m.computeBoundingSphere(); meshes.push(m); lamps.push([m, t[kind]]);
      }
      const starts = [0]; for (const g of t.solid) starts.push(starts.at(-1) + g.attributes.position.count);
      for (const thing of t.things) thing.fell = () => {   // cut out of the mesh of its tile; its lamps go out
        const g = new THREE.BufferGeometry(), [a, b] = [starts[thing.from.solid], starts[thing.to.solid]], all = solid.geometry.attributes, gone = new THREE.Matrix4().makeScale(0, 0, 0);
        for (const n of ['position', 'normal', 'color']) g.setAttribute(n, new THREE.BufferAttribute(all[n].array.slice(a * 3, b * 3), 3));
        g.translate(-thing.x, -thing.y, -thing.z); all.position.array.fill(0, a * 3, b * 3); all.position.needsUpdate = true;
        for (const [m, list] of lamps) { const kind = ['disc', 'man', 'bar'].find((k) => t[k] === list); for (let i = thing.from[kind]; i < thing.to[kind]; i++) m.setMatrixAt(i, gone); m.instanceMatrix.needsUpdate = true; }
        for (const l of thing.lines) l.top = -Infinity;
        const o = new THREE.Group(); o.add(new THREE.Mesh(g, material)); return o;
      };
      this.group.add(...meshes); this.tiles.push({ meshes, lamps, ball: solid.geometry.boundingSphere });
    }
    this.show();
  }

  /** A single head for people or bicycles sits on top of its post; all others hang beside it. */
  post(post, out, y) {
    const [x, z] = post.p, tall = post.arms?.length, lone = !tall && /^(w|b)n?$/.test(post.k), c = post.green ? PAINTED : STEEL, base = new THREE.Matrix4().makeTranslation(x, y, z), turn = post.yaw;
    const put = (list) => out.solid.push(...list.map((g) => g.applyMatrix4(base)));
    put([rod(0.12, 0, 0.02, c), rod(tall ? 0.085 : 0.062, 0, 0.55, post.green ? c : FOOT), rod(tall ? 0.075 : 0.055, 0.55, tall ? 4.2 : lone ? post.low + 0.02 : post.low + 0.85, c)]);
    const cars = /c/.test(post.k), foot = /w/.test(post.k), bikes = /b/.test(post.k), clock = [post.g, post.axis];
    // As seen on most posts: the light for people hangs towards the road, the one for cars at the other side of the post.
    const walk = post.walk ?? turn - Math.PI / 2, side = Math.sin(walk - turn), cross = [post.g, post.cross ?? post.axis], both = cars && (foot || bikes), same = Math.cos(walk - turn) > 0.7, back = Math.cos(walk - turn) < -0.7;
    const hang = !both ? 0 : same ? 0.17 : back ? 0 : 0.24 * Math.sign(side);
    if (cars) { this.head(out, base, turn, both ? -hang : 0.24, post.low, { clock, board: /o/.test(post.k), ahead: back ? 0.14 : 0 }); this.head(out, base, turn, 0, 1.15, { clock, size: 0.42, ahead: 0.1 }); }
    if (foot) this.head(out, base, walk, hang, post.low - (cars ? 0.2 : 0), { clock: cross, walk: true, count: /n/.test(post.k), ahead: lone || (cars && !back) ? 0 : 0.14 });
    if (/a/.test(post.k)) this.head(out, base, post.lamp ?? (foot && !cars ? walk : turn), cars ? hang : 0, post.low + (foot ? (cars ? 0.35 : /n/.test(post.k) ? 0.83 : 0.56) : 0), { clock, amber: true, ahead: cars ? 0 : 0.14 });   // over the light for people, where there is one
    if (bikes) this.head(out, base, walk, foot || cars ? 0.26 : 0, post.low, { clock: cross, walk: true, plain: true, ahead: lone || foot || cars ? 0 : 0.14 });
    for (const a of post.arms || []) {
      const dx = a.p[0] - x, dz = a.p[1] - z, l = Math.hypot(dx, dz), h = a.low + 0.62, at = (f, v) => new THREE.Vector3(dx * f, v, dz * f), bend = Math.min(1.5, l * 0.4) / l;
      put([paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([at(0, 4.1), at(bend * 0.12, h - 0.75), at(bend * 0.45, h - 0.22), at(bend, h - 0.03), at(1, h)], false, 'centripetal'), 14, 0.05, 7), c)]);
      this.head(out, new THREE.Matrix4().makeTranslation(a.p[0], y, a.p[1]), a.yaw, 0, a.low, { clock: [post.g, a.axis], board: a.board, big: true, ahead: 0.14 });
    }
  }

  /** One row of lights with its foot at height y, `aside` metres to its own left as one looks at it. */
  head(out, base, yaw, aside, y, { clock, amber, walk, plain, count, board, big, size = 1, ahead = 0 }) {
    const at = base.clone().multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeTranslation(aside, y, ahead)).multiply(new THREE.Matrix4().makeScale(size, size, size)), solid = [];
    const lamp = (kind, what, px, py, pz, sx, sy = sx) => out[kind].push({ ...what, clock, at: at.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), new THREE.Quaternion(), new THREE.Vector3(sx, sy, 1))) });
    if (amber) { solid.push(box(0.27, 0.27, 0.17, 0, 0.135, 0, BODY), hood(0.112, 0, 0.135, 0.086, BODY)); lamp('disc', { amber }, 0, 0.135, 0.09, 0.1); }
    else if (walk) {
      const cells = count ? 3 : 2; solid.push(box(0.27, cells * 0.27, 0.17, 0, cells * 0.135, 0, BODY));
      for (let i = 0; i < cells; i++) {
        const cy = (cells - i - 0.5) * 0.27; solid.push(box(0.22, 0.22, 0.004, 0, cy, 0.087, BLACK), box(0.26, 0.012, 0.13, 0, cy + 0.128, 0.15, BODY));
        if (i === 2) for (const [n, dx] of [[10, -0.05], [1, 0.05]]) BARS.forEach(([u, v, w, h], b) => lamp('bar', { digit: n, bar: b }, dx + u * 0.029, cy + v * 0.055, 0.092, w ? 0.045 : 0.012, h ? 0.045 : 0.012));
        else if (plain) lamp('disc', { walk: i }, 0, cy, 0.092, 0.09);
        else lamp('man', { walk: i }, 0, cy, 0.092, 0.2);
      }
    } else {
      const r = [big ? 0.15 : 0.1, 0.1, 0.1], high = r.map((v) => v * 2 + 0.07), whole = high[0] + high[1] + high[2]; let top = whole;
      r.forEach((v, i) => { const cy = top - high[i] / 2; top -= high[i]; solid.push(box(v * 2 + 0.07, high[i] - 0.004, 0.17, 0, cy, 0, BODY), hood(v + 0.012, 0, cy, 0.086, BODY)); lamp('disc', { car: i }, 0, cy, 0.09, v); });
      if (board) solid.push(box(0.62, whole + 0.24, 0.012, 0, whole / 2, -0.03, WHITE), box(0.57, whole + 0.19, 0.016, 0, whole / 2, -0.029, BLACK));
    }
    out.solid.push(...solid.map((g) => g.applyMatrix4(at)));
  }

  /** Gives every lamp the colour of this moment. */
  show() {
    const blink = this.time % 1 < 0.5;
    for (const t of this.tiles) {
      if (!t.meshes[0].visible) { t.stale = true; continue; }
      t.stale = false;
      for (const [m, list] of t.lamps) {
        const colours = m.instanceColor.array;
        list.forEach((l, i) => {
          let c;
          if (l.amber) c = (blink ? ON : OFF)[1];
          else if (l.car !== undefined) { const p = 2 - phase(this.time, ...l.clock); c = (l.car === p ? ON : OFF)[l.car]; }
          else {
            const [p, left] = walkPhase(this.time, ...l.clock);
            if (l.digit) { const n = Math.min(99, Math.ceil(left)), d = Math.floor(n / l.digit) % 10; c = (l.digit === 1 || n > 9) && DIGITS[d].includes(l.bar) ? ON[p === 2 ? 0 : 2] : DARK; }
            else c = l.walk === 0 ? (p === 2 ? ON : OFF)[0] : (p === 0 || (p === 1 && blink) ? ON : OFF)[2];
          }
          colours.set(c, i * 3);
        });
        m.instanceColor.needsUpdate = true;
      }
    }
  }

  update(time, camera) {
    let late = false;
    for (const t of this.tiles) { const near = t.ball.center.distanceTo(camera.position) - t.ball.radius < SEEN; for (const m of t.meshes) m.visible = near; late ||= near && t.stale; }
    this.time = time; const now = Math.floor(time * 2);
    if (now !== this.said || late) { this.said = now; this.show(); }
  }
}

export const loadSignals = async () => (await fetch(`${import.meta.env.BASE_URL}city/signals.json`)).json();
