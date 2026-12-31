import * as THREE from 'three';
import { SHADOW } from './sight.js';
import { drawTown } from './drawlist.js';
import { turns } from './turns.js';

const STEP = 4, AHEAD = 55, LATE = 6;   // metres the rider goes before the shadows of the town are drawn again; metres they lie ahead; metres at which they no longer wait for other work

/** The shadows. The sun stands still, so those of the town are drawn once and kept until the rider has gone some metres; the bike is added every frame. */
export class Shade {
  constructor(renderer, scene, light, sun, bike) {
    Object.assign(this, { renderer, scene, light, sun, bike, stale: true });
    renderer.shadowMap.autoUpdate = false;
    light.layers.enableAll(); light.shadow.camera.layers.set(SHADOW);
    this.nobody = new THREE.PerspectiveCamera(); this.nobody.layers.set(31);
    this.nowhere = new THREE.WebGLRenderTarget(1, 1);
    const size = light.shadow.mapSize.x;
    this.kept = new THREE.WebGLRenderTarget(size, size, { depthTexture: new THREE.DepthTexture(size, size, THREE.UnsignedIntType) });
    renderer.initRenderTarget(this.kept);
    // The bike alone, without taking it out of its scene
    this.alone = new THREE.Scene(); this.alone.matrixWorldAutoUpdate = false; this.alone.children.push(bike);
    this.alone.overrideMaterial = new THREE.MeshDepthMaterial({ side: THREE.BackSide });
    bike.traverse((m) => m.layers.enable(SHADOW));
    this.want = new THREE.Vector3(); this.pose = '';
  }

  /** Something was put up: its shadows follow when nothing more has come for some frames. */
  soon() { this.due = 12; }

  /** The card was lost and is back: nothing that was drawn is there any more, so this redraw does not wait for its turn. */
  renew() { this.renderer.initRenderTarget(this.kept); this.stale = this.lost = true; }

  /** The shadows lie ahead of the rider, who stands at `at` and looks along `heading`. */
  update(at, heading, fresh) {
    const { renderer } = this, back = renderer.getRenderTarget(), clear = renderer.autoClear, pending = renderer.shadowMap.needsUpdate;
    try { this.paint(at, heading, fresh); } catch (error) {
      renderer.shadowMap.needsUpdate = pending;
      this.stale = true;
      throw error;
    } finally { renderer.autoClear = clear; renderer.setRenderTarget(back); }
  }

  paint(at, heading, fresh) {
    const { renderer, light, want, bike } = this, target = light.target.position;
    want.set(at.x + heading.x * AHEAD, at.y, at.z + heading.z * AHEAD);
    if (this.due && !--this.due) this.stale = true;
    const gone = Math.max(Math.abs(want.x - target.x), Math.abs(want.z - target.z)), town = fresh || this.lost || gone > LATE || ((this.stale || gone > STEP) && turns.ask('shade'));
    if (town) {
      this.stale = fresh; this.due = 0;   // what is changed by hand is mostly put back at once
      const texel = 170 / light.shadow.mapSize.x * 8;
      target.set(Math.round(want.x / texel) * texel, want.y, Math.round(want.z / texel) * texel);
      light.position.copy(target).addScaledVector(this.sun, 260);
      light.updateMatrixWorld(); light.target.updateMatrixWorld();
      const shown = bike.visible;
      bike.visible = false;
      renderer.shadowMap.needsUpdate = true;
      try {
        renderer.setRenderTarget(this.nowhere);
        drawTown(renderer, this.scene, this.nobody);
      } finally { bike.visible = shown; }
      renderer.copyTextureToTexture(light.shadow.map.depthTexture, this.kept.depthTexture); this.lost = false;
    }
    // The animation stamp already changes on every pose, including when only pedestrians move.
    const pose = bike.visible ? at.stamp : null;
    if (town || pose !== this.pose) {
      this.pose = pose;
      if (!town) renderer.copyTextureToTexture(this.kept.depthTexture, light.shadow.map.depthTexture);
      if (bike.visible) {
        renderer.autoClear = false;
        renderer.setRenderTarget(light.shadow.map);
        renderer.render(this.alone, light.shadow.camera);
      }
    }
  }
}
