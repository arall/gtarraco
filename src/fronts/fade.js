import * as THREE from 'three';

const TIME = 450, MOST = 8;   // ms a change takes, changes at once

/**
 * One version of a front gives way to another dot by dot: each point of the picture shows either the old or the new one, never both or none.
 * Only what is changing wears materials that leave out points, for these keep the card from skipping what is hidden.
 */
export class Fades {
  constructor() { this.time = TIME; this.free = Array.from({ length: MOST }, () => ({ share: { value: 0 }, come: new Map(), gone: new Map() })); this.on = new Set(); }

  /** The copy of a material that shows the points of what comes or of what goes. */
  copy(slot, m, way) {
    let c = slot[way].get(m);
    if (!c) {
      c = m.clone();
      c.onBeforeCompile = (s, r) => {
        m.onBeforeCompile(s, r); s.uniforms.share = slot.share;
        // At the end of the shader: what comes before needs its neighbours to be drawn too.
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float share;')
          .replace('#include <dithering_fragment>', `#include <dithering_fragment>\nif (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) ${way === 'come' ? '>=' : '<'} share) discard;`);
      };
      c.customProgramCacheKey = () => `${way}${m.customProgramCacheKey()}`;
      slot[way].set(m, c);
    }
    if (c.envMap !== m.envMap) { c.envMap = m.envMap; c.needsUpdate = true; }
    return c;
  }

  /** All copies of a material that were made so far. */
  *copies(m) { for (const slot of [...this.free, ...[...this.on].map((f) => f.slot)]) for (const way of ['come', 'gone']) if (slot[way].has(m)) yield slot[way].get(m); }

  /** Lets the meshes `come` take the place of `gone`, then calls `done`. Returns the change, or null if it was made at once. */
  start(come, gone, done) {
    if (!this.time || !this.free.length) { done(); return null; }
    const slot = this.free.pop(), fade = { slot, done, from: performance.now(), worn: [] };
    slot.share.value = 0;
    for (const [list, way] of [[come, 'come'], [gone, 'gone']]) for (const m of list) { fade.worn.push([m, m.material]); m.material = this.copy(slot, m.material, way); }
    this.on.add(fade);
    return fade;
  }

  end(fade) {
    if (!this.on.delete(fade)) return;
    for (const [m, material] of fade.worn) m.material = material;
    this.free.push(fade.slot); fade.done();
  }

  update() { const now = performance.now(); for (const f of this.on) { const t = (now - f.from) / this.time; if (t >= 1) this.end(f); else f.slot.share.value = t; } }

  /** Draws each material once in both ways, so that the first change does not hold up the ride. `root`: where meshes that wear them are found. */
  warm(renderer, scene, root) {
    for (const f of this.on) this.end(f);   // else copies would be made of copies
    const found = new Map(), slot = this.free.at(-1), own = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), was = renderer.getRenderTarget();
    if (!slot) return;
    root.traverse((m) => { if (m.isMesh && !found.has(m.material)) found.set(m.material, m.geometry); });
    camera.layers.enableAll(); own.fog = scene.fog; own.matrixWorldAutoUpdate = false;
    for (const [material, g] of found) for (const way of ['come', 'gone']) { const m = new THREE.Mesh(g, this.copy(slot, material, way)); m.frustumCulled = false; m.receiveShadow = true; own.children.push(m); }
    own.children.push(...scene.children.filter((m) => m.isLight));   // borrowed, not moved
    renderer.setRenderTarget(target); renderer.render(own, camera); renderer.setRenderTarget(was); target.dispose();
  }
}

export const meshes = (root) => { const list = []; root.traverse((m) => { if (m.isMesh) list.push(m); }); return list; };
