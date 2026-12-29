import * as THREE from 'three';
import { ask, canWait, compiled } from '../engine/shaders.js';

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
        m.onBeforeCompile(s, r); s.uniforms.share = slot.share; s.uniforms.leaving = { value: way === 'gone' ? 1 : 0 };
        // At the end of the shader: what comes before needs its neighbours to be drawn too.
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float share, leaving;')
          .replace('#include <dithering_fragment>', `#include <dithering_fragment>\nif ((fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) < share) == (leaving > .5)) discard;`);
      };
      c.customProgramCacheKey = () => `fade${m.customProgramCacheKey()}`;   // one shader for both ways: it takes seconds to compile
      slot[way].set(m, c);
    }
    if (c.envMap !== m.envMap) { c.envMap = m.envMap; c.needsUpdate = true; }
    return c;
  }

  /** All copies of a material that were made so far. */
  *copies(m) { for (const slot of [...this.free, ...[...this.on].map((f) => f.slot)]) for (const way of ['come', 'gone']) if (slot[way].has(m)) yield slot[way].get(m); }

  /** Lets the meshes `come` take the place of `gone`, then calls `done`. Returns the change, or null if it was made at once. */
  start(come, gone, done) {
    if (!this.time || !this.free.length || ![...come, ...gone].every((m) => this.ready(m.material))) { done(); return null; }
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

  /** Can this material change without holding up the ride? */
  ready(m) { return !this.renderer || (this.first.has(m) && compiled(this.renderer, this.first.get(m))); }

  /** Has the card compile what `materials` need, plain and while they change. Until it is done, fronts change at once. Again when their mirror has come. */
  prepare(renderer, scene, camera, materials) {
    if (!canWait(renderer)) return;
    this.renderer = renderer; this.first ??= new Map(); this.lead ??= { share: { value: 0 }, come: new Map(), gone: new Map() };
    for (const m of materials) this.first.set(m, this.copy(this.lead, m, 'come'));
    const g = new THREE.BufferGeometry();
    for (const [k, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(3 * size), size));
    ask(renderer, scene, camera, [...this.first].flat().map((m) => { const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; return mesh; }));
  }
}

export const meshes = (root) => { const list = []; root.traverse((m) => { if (m.isMesh) list.push(m); }); return list; };
