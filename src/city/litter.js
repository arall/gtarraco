import * as THREE from 'three';
import { random } from './buildings.js';

/**
 * Fallen leaves beneath the trees, most of them along the kerb, and now and then a bit of paper. Invented, not surveyed; sparse, for the town is swept.
 * Worked out cell by cell from a seed, when one first comes near, and drawn round the player only.
 */
const CELL = 14, SEEN = 21, MOST = 2600, STEP = 3, UP = 0.012;   // metres; leaves at once; metres one goes before they are shared out anew; over the ground, clear of the flicker of two sheets
/** Long and wide in metres, leaves a square metre of crown, tones. `needle`: pairs of needles. By the species of src/city/trees.js; `any` for trees of which only the place is known. */
const LEAVES = {
  tipuana: { l: 0.045, w: 0.018, n: 1.5, t: [[172, 150, 62], [138, 132, 58], [150, 116, 54]] }, elm: { l: 0.06, w: 0.034, n: 0.8, t: [[164, 136, 58], [128, 106, 54], [110, 118, 56]] }, kurrajong: { l: 0.07, w: 0.03, n: 0.5, t: [[170, 132, 62], [126, 98, 54]] },
  orange: { l: 0.075, w: 0.034, n: 0.5, t: [[92, 104, 46], [150, 132, 52]] }, orchid: { l: 0.08, w: 0.07, n: 0.5, t: [[146, 128, 66], [116, 110, 56]] }, pine: { l: 0.1, w: 0.004, n: 2.2, t: [[138, 96, 58], [116, 80, 50]] }, cypress: { l: 0.05, w: 0.008, n: 0.8, t: [[120, 88, 56]] },
  olive: { l: 0.05, w: 0.011, n: 0.9, t: [[112, 112, 78], [136, 120, 76]] }, carob: { l: 0.05, w: 0.034, n: 0.6, t: [[112, 78, 46], [92, 84, 46]] }, great: { l: 0.11, w: 0.055, n: 0.4, t: [[140, 104, 58], [108, 84, 48]] }, magnolia: { l: 0.14, w: 0.06, n: 0.5, t: [[146, 100, 56], [118, 80, 48]] },
  pagoda: { l: 0.04, w: 0.018, n: 1.4, t: [[170, 152, 66], [132, 124, 58]] }, pepper: { l: 0.045, w: 0.007, n: 1.5, t: [[134, 124, 66]] }, tamarisk: { l: 0.04, w: 0.005, n: 1, t: [[132, 104, 62]] }, jacaranda: { l: 0.03, w: 0.009, n: 1.3, t: [[168, 148, 66]] }, any: { l: 0.06, w: 0.034, n: 0.6, t: [[152, 124, 58], [120, 98, 52], [112, 112, 56]] },
};
const ROAD = ['carriageway', 'crossing'];
const PAPER = [[214, 210, 200], [226, 224, 218], [196, 176, 150], [188, 60, 54], [72, 110, 160]];

/** A leaf 1 long and 1 wide, its rib a little low and its ends up: four triangles. */
function leaf() {
  const p = [[-0.5, 0.05, 0], [-0.12, 0.09, 0.5], [0.5, 0.1, 0], [-0.12, 0.09, -0.5], [0.02, 0, 0]], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.flatMap(() => [0, 1, 0]), 3)); g.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4]); return g;
}

export class Litter {
  constructor(trees, ground, blocks) {
    this.ground = ground; this.blocks = blocks; this.cells = new Map(); this.by = new Map(); this.at = { x: NaN, z: 0 };
    for (const t of trees) { if (t[3] === 1 || t[2] < 2.5) continue; const q = t[4], r = Math.min(7, (q?.w ?? t[2] * 0.55) / 2 + 0.8), kind = LEAVES[q?.k] ?? (q?.k ? null : LEAVES.any); if (!kind) continue;   // palms drop none
      for (let i = Math.floor((t[0] - r) / CELL); i <= Math.floor((t[0] + r) / CELL); i++) for (let j = Math.floor((t[1] - r) / CELL); j <= Math.floor((t[1] + r) / CELL); j++) { const k = `${i},${j}`; if (!this.by.has(k)) this.by.set(k, []); this.by.get(k).push([t[0], t[1], r, kind]); } }
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed *= 1. - smoothstep(${SEEN - 5}., ${SEEN}., distance(instanceMatrix[3].xyz, cameraPosition));`); };
    this.mesh = new THREE.InstancedMesh(leaf(), m, MOST); this.mesh.name = 'litter'; this.mesh.setColorAt(0, new THREE.Color()); this.mesh.count = 0; this.mesh.visible = this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
  }

  /** Where a thing comes to lie: swept and blown off the middle of the road, and off the pavement to the foot of the kerb. Null where nothing stays. */
  lies(x, z, rnd) {
    const { kinds } = this.ground, k = kinds?.kind(x, z); if (k === 'house' || k === 'other') return null;
    if (k === 'carriageway' || k === 'crossing') {
      for (let d = 0.15; d < 2.6; d += 0.3) for (let i = 0; i < 8; i++) { const s = Math.sin(i * Math.PI / 4), c = Math.cos(i * Math.PI / 4); if (!ROAD.includes(kinds.kind(x + s * d, z + c * d))) { const e = Math.max(0, d - 0.3 - 0.3 * rnd() ** 2); return [x + s * e, z + c * e, 1]; } }
      return rnd() < 0.08 ? [x, z, 0] : null;
    }
    return rnd() < (k === 'green' ? 0.5 : 0.28) ? [x, z, 0] : null;
  }

  cell(i, j) {
    const key = `${i},${j}`; let out = this.cells.get(key); if (out) return out; out = []; this.cells.set(key, out);
    const rnd = random((i * 7919 + j * 104729) & 0x7fffffff), { ground } = this, m = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), c = new THREE.Color();
    const put = (x, z, l, w, tone, k) => {
      const at = this.lies(x, z, rnd); if (!at || Math.floor(at[0] / CELL) !== i || Math.floor(at[1] / CELL) !== j) return; const y = ground.top(at[0], at[1]), e = 0.06, a = ground.top(at[0] + e, at[1]), b = ground.top(at[0], at[1] + e), dx = (a - y) / e, dz = (b - y) / e; if (Math.abs(dx) > 0.35 || Math.abs(dz) > 0.35 || this.blocks.push({ x: at[0], z: at[1] }, 0.05, y)) return;   // on the very edge of a kerb it would hang in the air
      const turn = rnd() * 6.283; Y.set(-dx + (rnd() - 0.5) * 0.2, 1, -dz + (rnd() - 0.5) * 0.2).normalize(); X.set(Math.cos(turn), 0, Math.sin(turn)).addScaledVector(Y, -(Math.cos(turn) * Y.x + Math.sin(turn) * Y.z)).normalize(); Z.crossVectors(X, Y);
      m.makeBasis(X.multiplyScalar(l), Y.multiplyScalar(l * (0.6 + 0.9 * rnd())), Z.multiplyScalar(w)).setPosition(at[0], y + UP + 0.004 * rnd() + (ground.kinds?.kind(at[0], at[1]) === 'green' ? 0.025 : 0), at[1])   // on the blades of a lawn
       ; c.setRGB(...tone.map((v) => Math.min(255, v * k) / 255), THREE.SRGBColorSpace); out.push([...m.elements, c.r, c.g, c.b]);
    };
    for (const [x, z, r, { l, w, n, t }] of this.by.get(key) ?? []) {
      const swept = 0.6 + 2.2 * rnd() ** 2, heaps = Array.from({ length: 5 }, () => { const a = rnd() * 6.283, d = r * 1.1 * Math.sqrt(rnd()); return [x + Math.sin(a) * d, z + Math.cos(a) * d, 0.25 + 0.5 * rnd()]; });   // the wind leaves them in drifts
      for (let q = Math.round(Math.PI * r * r * n * swept); q > 0; q--) {
        const a = rnd() * 6.283, h = rnd() < 0.6 ? heaps[Math.floor(rnd() * 5)] : null, d = h ? h[2] * rnd() : r * 1.15 * Math.sqrt(rnd()), k = 1 + 0.45 * rnd(), size = 1 + 0.6 * rnd(); put((h ? h[0] : x) + Math.sin(a) * d, (h ? h[1] : z) + Math.cos(a) * d, l * size, w * size, t[Math.floor(rnd() * t.length)], k);
      }
    }
    if (rnd() < 0.3) for (let q = 0; q < 8; q++) { const x = (i + rnd()) * CELL, z = (j + rnd()) * CELL, k = ground.kinds?.kind(x, z); if (k !== 'carriageway') continue; const had = out.length; put(x, z, 0.05 + 0.07 * rnd(), 0.035 + 0.04 * rnd(), PAPER[Math.floor(rnd() * rnd() * PAPER.length)], 0.9); if (out.length > had) break; }
    return out;
  }

  update({ x, y, z }, feet) {
    const low = y - feet < 14; this.mesh.visible = low && this.mesh.count > 0; if (!low) return;
    // One cell a frame, the nearest first: a cell takes about a millisecond
    let next = null, best = Infinity; for (let i = Math.floor((x - SEEN) / CELL); i <= Math.floor((x + SEEN) / CELL); i++) for (let j = Math.floor((z - SEEN) / CELL); j <= Math.floor((z + SEEN) / CELL); j++) { if (this.cells.has(`${i},${j}`)) continue; const d = Math.hypot((i + 0.5) * CELL - x, (j + 0.5) * CELL - z); if (d < best) { best = d; next = [i, j]; } }
    if (next) { this.cell(...next); this.fresh = true; return; }
    if (!this.fresh && Math.hypot(x - this.at.x, z - this.at.z) < STEP) return; this.fresh = false; this.at = { x, z };
    const a = this.mesh.instanceMatrix.array, c = this.mesh.instanceColor.array; let n = 0;
    const near = []; for (let i = Math.floor((x - SEEN) / CELL); i <= Math.floor((x + SEEN) / CELL); i++) for (let j = Math.floor((z - SEEN) / CELL); j <= Math.floor((z + SEEN) / CELL); j++) for (const q of this.cell(i, j)) { const d = Math.hypot(q[12] - x, q[14] - z); if (d < SEEN + STEP) near.push([d, q]); }
    if (near.length > MOST) near.sort((p, q) => p[0] - q[0]);
    for (const [, q] of near) { if (n >= MOST) break; for (let i = 0; i < 16; i++) a[16 * n + i] = q[i]; for (let i = 0; i < 3; i++) c[3 * n + i] = q[16 + i]; n++; }
    this.mesh.count = n; this.mesh.visible = n > 0; for (const b of [this.mesh.instanceMatrix, this.mesh.instanceColor]) { b.clearUpdateRanges(); b.addUpdateRange(0, b.itemSize * n); b.needsUpdate = true; }
    if (this.cells.size > 400) for (const k of [...this.cells.keys()].slice(0, 200)) this.cells.delete(k);   // the oldest
  }
}
