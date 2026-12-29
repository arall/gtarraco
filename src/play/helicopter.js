import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * The helicopter of the Mossos d'Esquadra, an Airbus H135, read from a picture of 2022 (Wikimedia Commons, H135 T3 Helionix OE-XFF, CC0). Measures from memory: rotor 10.4 m.
 * Forward is -z, the skids stand on y = 0. Its paint is one picture seen from the side, z along it, with a row for each side so that words are not mirrored.
 */
const LONG = 11, HIGH = 4, FROM = -3.6, SCALE = 2048 / LONG, NAVY = '#1b2858', WHITE = '#eceef0', RED = '#c9202a', GLASS = '#10161d';
const BODY = [[-3.32, 1.2, 0.04, 0.04], [-3.2, 1.22, 0.28, 0.26], [-2.9, 1.27, 0.52, 0.5], [-2.4, 1.36, 0.69, 0.7], [-1.8, 1.47, 0.77, 0.86], [-1, 1.52, 0.8, 0.94], [0.7, 1.52, 0.8, 0.94], [1.4, 1.62, 0.71, 0.82], [2, 1.78, 0.52, 0.6], [2.6, 1.94, 0.3, 0.36], [3.1, 2, 0.22, 0.25], [5.4, 2.1, 0.15, 0.17]];
const COWL = [[-1.15, 2.4, 0.1, 0.05], [-0.8, 2.45, 0.42, 0.25], [0, 2.5, 0.54, 0.4], [1.2, 2.45, 0.52, 0.4], [2, 2.32, 0.36, 0.3], [2.35, 2.25, 0.16, 0.14]];

function picture() {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 2048; c.height = Math.round(2 * HIGH * SCALE);
  for (const right of [0, 1]) {
    g.setTransform(SCALE, 0, 0, SCALE, 0, right * HIGH * SCALE); const at = (z, y) => [right ? LONG - z + FROM : z - FROM, HIGH - y], fill = (colour, points) => { g.fillStyle = colour; g.beginPath(); points.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...at(...p))); g.fill(); };
    const say = (words, z, y, high, colour, long) => { g.fillStyle = colour; g.font = `700 ${high * 1.38}px "Helvetica Neue", Arial, sans-serif`; g.textAlign = 'center'; g.save(); g.translate(...at(z, y)); g.scale(long / g.measureText(words).width, 1); g.fillText(words, 0, 0); g.restore(); };
    fill(WHITE, [[-3.6, 0], [7.4, 0], [7.4, 4], [-3.6, 4]]);
    fill(NAVY, [[-0.35, 0.72], [1.6, 0.72], [3, 1.7], [0.9, 1.52], [-0.65, 1.6]]); fill(RED, [[-0.5, 0.72], [-0.35, 0.72], [-0.65, 1.6], [-0.8, 1.6]]);
    fill(NAVY, [[1.5, 1.85], [2.95, 1.75], [2.95, 2.3], [1.9, 2.95], [1.25, 2.95]]); fill(RED, [[1.36, 1.85], [1.5, 1.85], [1.25, 2.95], [1.11, 2.95]]);
    for (let i = 0; i < 4; i++) { fill(RED, [[3.3 + i * 0.36, 1.97], [3.5 + i * 0.36, 1.97], [3.5 + i * 0.36, 2.17], [3.3 + i * 0.36, 2.17]]); fill(RED, [[-0.2 + i * 0.24, 0.84], [-0.06 + i * 0.24, 0.84], [-0.06 + i * 0.24, 0.98], [-0.2 + i * 0.24, 0.98]]); }
    fill(NAVY, [[4.5, 0], [7.4, 0], [7.4, 4], [4.5, 4]]);
    fill(GLASS, [[-3.4, 1.12], [-2.5, 1.0], [-1.95, 1.15], [-1.72, 1.65], [-1.6, 2.3], [-2.4, 2.4], [-3.4, 2]]); fill(WHITE, [[-2.44, 1], [-2.36, 1], [-1.98, 2.3], [-2.06, 2.3]]);
    fill(GLASS, [[-1.5, 1.42], [-0.75, 1.42], [-0.75, 2.05], [-1.4, 2.1]]); fill(GLASS, [[-0.5, 1.68], [0.45, 1.64], [0.45, 2.08], [-0.5, 2.08]]);
    say("mossos d'esquadra", 0.72, 1.16, 0.19, WHITE, 1.75); say('policia', 0.2, 2.5, 0.17, NAVY, 0.62);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** Gives a shape its place in the picture. */
function lay(g) {
  const flat = g.index ? g.toNonIndexed() : g, p = flat.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) { const right = p.getX(i) + p.getX(i + 1) + p.getX(i + 2) > 0; for (let j = i; j < i + 3; j++) { const u = (p.getZ(j) - FROM) / LONG, v = Math.min(HIGH - 0.02, Math.max(0.02, p.getY(j))) / HIGH; uv[2 * j] = right ? 1 - u : u; uv[2 * j + 1] = right ? v / 2 : 0.5 + v / 2; } }
  flat.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return flat;
}
function loft(stations, round = 28) {
  const p = [], index = [];
  for (const [z, y, w, h] of stations) for (let i = 0; i <= round; i++) { const a = i / round * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), e = 0.78; p.push(Math.sign(s) * Math.abs(s) ** e * w, y + Math.sign(c) * Math.abs(c) ** e * h, z); }
  for (let k = 0; k + 1 < stations.length; k++) for (let i = 0; i < round; i++) { const a = k * (round + 1) + i, b = a + 1, c = a + round + 1, d = c + 1; index.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}
const tube = (a, b, r) => { const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), l = d.length(); return new THREE.CylinderGeometry(r, r, l, 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(...a.map((v, i) => (v + b[i]) / 2)); };
const plain = (list) => mergeGeometries(list.map((g) => { const f = g.index ? g.toNonIndexed() : g; f.deleteAttribute('uv'); return f; }));

export function buildHelicopter() {
  const all = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.6 }), paint = new THREE.MeshStandardMaterial({ map: picture(), roughness: 0.3, side: THREE.DoubleSide });
  const duct = new THREE.Path(); duct.absarc(5.93, 2.06, 0.5, 0, 2 * Math.PI, true);
  const shape = new THREE.Shape([[5.25, 2.25], [5.85, 2.78], [6.4, 3.72], [6.98, 3.72], [6.68, 2.5], [6.62, 1.7], [6.2, 1.36], [5.6, 1.4], [5.25, 1.9]].map(([z, y]) => new THREE.Vector2(z, y))); shape.holes.push(duct);
  const tail = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, -0.1).rotateY(-Math.PI / 2);
  const planes = [new THREE.BoxGeometry(2.5, 0.05, 0.42).translate(0, 2.12, 4.75), ...[-1, 1].map((q) => new THREE.BoxGeometry(0.05, 0.62, 0.6).translate(q * 1.25, 2.2, 4.85))];
  const skin = new THREE.Mesh(mergeGeometries([loft(BODY), loft(COWL), tail, ...planes].map(lay)), paint);
  const skids = [-1, 1].flatMap((q) => [tube([q * 1.0, 0.05, -1.9], [q * 1.0, 0.05, 1.5], 0.05), tube([q * 1.0, 0.05, -1.9], [q * 1.0, 0.28, -2.35], 0.05), ...[-1.15, 0.85].map((z) => tube([q * 1.0, 0.05, z], [q * 0.45, 0.72, z], 0.045))]);
  const vanes = Array.from({ length: 10 }, (_, i) => new THREE.BoxGeometry(0.05, 0.46, 0.09).translate(0, 0.25, 0).rotateX(i * Math.PI / 5));
  const frame = new THREE.Mesh(plain([...skids, tube([0, 2.7, 0], [0, 3.32, 0], 0.09), new THREE.CylinderGeometry(0.24, 0.3, 0.16, 14).translate(0, 3.24, 0), new THREE.SphereGeometry(0.2, 14, 10).translate(0, 0.62, -2.2)]), dark);
  const rotor = new THREE.Group(), blades = new THREE.Mesh(plain(Array.from({ length: 4 }, (_, i) => new THREE.BoxGeometry(0.29, 0.03, 4.9).rotateZ(0.08).translate(0, 0, 2.75).rotateX(-0.025).rotateY(i * Math.PI / 2))), dark);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(5.2, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x20242a, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false })); rotor.position.y = 3.32; rotor.add(blades, disc);
  const fan = new THREE.Mesh(plain(vanes), dark); fan.position.set(0, 2.06, 5.93);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6).translate(0, 0.6, 0.7), new THREE.MeshBasicMaterial({ color: 0xff2010, toneMapped: false }));
  all.add(skin, frame, rotor, fan, lamp); all.traverse((m) => { m.castShadow = m !== disc && m !== lamp; });
  return Object.assign(all, { rotor, fan, lamp });
}

const HIGHER = 58, ROUND = 42, FAST = 42, SEES = 150, FAR = 420;   // metres over the ground, metres from him about whom it turns, m/s, metres it sees, where it comes from and goes to
export class Helicopter {
  constructor({ scene, ground, blocks }) { Object.assign(this, { scene, ground, blocks, model: null, on: false, x: 0, y: 0, z: 0, vx: 0, vz: 0, yaw: 0, turn: 0 }); }

  /** Can it see somebody there? The line falls from the machine to him, so only what stands close to him and high enough hides him. */
  sees({ x, y, z }) {
    if (!this.on || Math.hypot(this.x - x, this.z - z) > SEES) return false;
    for (let i = 0, n = 10; i < n; i++) { const at = (k) => [x + (this.x - x) * k, z + (this.z - z) * k]; if (this.blocks.free(...at(i / n), ...at((i + 1) / n), y + 1.3 + (this.y - y) * (i + 0.5) / n) < 1) return false; }
    return true;
  }

  /** `about`: who or what it turns about, or null when it is not wanted any more. */
  update(dt, about) {
    if (about && !this.on) {
      this.model ??= buildHelicopter(); this.scene.add(this.model); this.on = true;
      Object.assign(this, { x: about.x + FAR, z: about.z - FAR * 0.5, vx: 0, vz: 0, y: this.ground.at(about.x, about.z) + HIGHER + 40 });
    }
    if (!this.on) return;
    if (about) this.about = { x: about.x, z: about.z }; const o = this.about; this.turn += dt * 0.28;
    const to = about ? [o.x + Math.cos(this.turn) * ROUND, o.z + Math.sin(this.turn) * ROUND] : [this.x * 2 - o.x + 1, this.z * 2 - o.z], dx = to[0] - this.x, dz = to[1] - this.z, l = Math.hypot(dx, dz) || 1, v = Math.min(FAST, l * 0.7), ease = Math.min(1, dt * 0.9);
    this.vx += (dx / l * v - this.vx) * ease; this.vz += (dz / l * v - this.vz) * ease; this.x += this.vx * dt; this.z += this.vz * dt;
    const floor = this.ground.at(o.x, o.z); this.y += (floor + HIGHER + (about ? 0 : 50) - this.y) * Math.min(1, dt * 0.35);
    const fast = Math.hypot(this.vx, this.vz), want = fast > 1 ? Math.atan2(-this.vx, -this.vz) : this.yaw, off = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); this.yaw += off * Math.min(1, dt * 1.6);
    this.lean = { pitch: -Math.min(0.3, fast * 0.008), roll: Math.max(-0.35, Math.min(0.35, off * 0.9)) };
    if (!about && Math.hypot(this.x - o.x, this.z - o.z) > FAR) this.leave();
  }
  leave() { this.on = false; this.model?.removeFromParent(); }

  draw(time) {
    if (!this.on) return; const m = this.model, { pitch = 0, roll = 0 } = this.lean ?? {};
    m.position.set(this.x, this.y, this.z); m.rotation.set(pitch, this.yaw, roll, 'YXZ'); m.rotor.rotation.y = time * 41 % (2 * Math.PI); m.fan.rotation.x = time * 90 % (2 * Math.PI); m.lamp.visible = time % 1.2 < 0.12; m.updateMatrixWorld(true);
  }
}
