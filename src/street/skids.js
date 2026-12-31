import * as THREE from 'three';

const MOST = 480, LONG = 0.3, LIFE = 45, WIDE = 0.085, LAST = 60;   // stretches kept, metres of one, seconds it is seen, half its width, and how many of the oldest fade before their turn to be used again

/** How hard rear tyres rub, 0 to 1: under the hand brake or in a real slide. Bends, starts and the foot brake leave nothing. */
export function rubs({ slip = 0, hand = false, speed = 0 }) {
  const some = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
  return some(speed, 3, 6) * Math.max(hand ? 0.75 : 0, some(Math.abs(slip), 0.25, 0.55));
}

/** Marks that sliding tyres leave on hard ground: a ring of stretches, one draw, and only what is new goes to the card. */
export class Skids {
  constructor() {
    const g = new THREE.InstancedBufferGeometry(), list = (n) => new THREE.InstancedBufferAttribute(new Float32Array(MOST * n), n).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1, 0, 0, 1, 1, 0, 1, 1, 0, -1], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.parts = { from: list(4), to: list(4), aside: list(4), born: list(1) }; for (const [n, a] of Object.entries(this.parts)) g.setAttribute(n, a);
    g.instanceCount = 0; this.uniforms = { now: { value: 0 }, next: { value: -1 } }; this.next = this.count = 0; this.last = new Map(); this.newest = -1e9;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      // from, to: the ends and how dark they are; aside: which way the edge lies at each. The oldest thin out before they are used again.
      vertexShader: `attribute vec4 from, to, aside; attribute float born; uniform float now, next; varying float v, dark;
        void main() {
          vec4 at = mix(from, to, position.x); vec2 out_ = mix(aside.xy, aside.zw, position.x); at.xz += out_ * position.z; v = position.z;
          float order = next < 0. ? ${MOST}. : mod(float(gl_InstanceID) - next + ${MOST}., ${MOST}.); vec4 e = modelViewMatrix * vec4(at.xyz, 1.);
          dark = at.w * (1. - smoothstep(${(LIFE / 2).toFixed(1)}, ${LIFE.toFixed(1)}, now - born)) * smoothstep(0., ${LAST}., order + .5) * (1. - smoothstep(55., 80., -e.z)); gl_Position = projectionMatrix * e;
        }`,
      fragmentShader: 'varying float v, dark; void main() { gl_FragColor = vec4(.012, .011, .01, dark * (1. - smoothstep(.55, 1., abs(v)))); }' }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = 'skids'; this.mesh.renderOrder = 1;
  }

  /** A wheel at x, y, z, the point where it touches; `dark` 0: it rubs no more, and its mark ends there. */
  touch(wheel, x, y, z, dark) {
    const was = this.last.get(wheel); if (!(dark > 0.04)) { this.last.delete(wheel); return; }
    if (!was) { this.last.set(wheel, { x, y, z, dark: 0, side: null }); return; }
    const dx = x - was.x, dz = z - was.z, l = Math.hypot(dx, dz); if (l < LONG) return;
    if (l > 3) { this.last.set(wheel, { x, y, z, dark: 0, side: null }); return; }   // it was put somewhere else
    const side = [-dz / l * WIDE, dx / l * WIDE], { from, to, aside, born } = this.parts, i = this.next, strong = dark * 0.62;
    from.setXYZW(i, was.x, was.y, was.z, was.dark); to.setXYZW(i, x, y, z, strong); aside.setXYZW(i, ...(was.side ?? side), ...side); born.setX(i, this.uniforms.now.value);
    for (const a of Object.values(this.parts)) { a.addUpdateRange(i * a.itemSize, a.itemSize); a.needsUpdate = true; a.onUploadCallback = a.clearUpdateRanges; }
    this.last.set(wheel, { x, y, z, dark: strong, side }); this.newest = this.uniforms.now.value; this.next = (i + 1) % MOST; this.count = Math.min(MOST, this.count + 1);
    this.uniforms.next.value = this.count < MOST - LAST ? -1 : this.next; this.mesh.geometry.instanceCount = this.count;
  }

  update(dt) { this.uniforms.now.value += dt; this.mesh.visible = this.count > 0 && this.uniforms.now.value - this.newest < LIFE; if (this.count && !this.mesh.visible) { this.count = this.next = 0; this.mesh.geometry.instanceCount = 0; } }
}
