import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { makeSky } from '../src/city/ground.js';
import { Shade } from '../src/engine/shade.js';
import { SHADOW } from '../src/engine/sight.js';

/** What the pages with people share: the light and shadows of the game, a camera that goes round, clicks on the ground, lines to show what somebody thinks. */
export const $ = (s) => document.querySelector(s);
export const get = async (n) => (await fetch(`${import.meta.env.BASE_URL}${n}`)).json();
export const fill = (select, list) => { for (const [value, text] of list) select.add(new Option(text, value)); };
export const cast = (root) => { root.traverse((o) => { if (o.castShadow) o.layers.enable(SHADOW); }); return root; };

export class Stage {
  /** `actors`: the group of all that moves; `eye` and `aim`: where the camera begins. */
  constructor(actors, eye, aim) {
    const renderer = this.renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' }), scene = this.scene = new THREE.Scene(), camera = this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 16000), sun = new THREE.Vector3(0.66, 0.5, 0.58).normalize(), light = new THREE.DirectionalLight(0xfff1de, 4);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    light.castShadow = true; light.shadow.mapSize.setScalar(2048); light.shadow.normalBias = 0.05; light.shadow.bias = -0.0004; Object.assign(light.shadow.camera, { left: -85, right: 85, top: 85, bottom: -85, near: 10, far: 500 });
    scene.add(light, light.target, new THREE.HemisphereLight(0xbccfe6, 0xb8a68c, 2.25), makeSky(sun), actors); scene.traverse((o) => { if (o.isLight) o.layers.enableAll(); });
    this.actors = actors; this.shade = new Shade(renderer, scene, light, sun, actors); this.stamp = 0; this.orbit = new OrbitControls(camera, renderer.domElement); this.orbit.target.set(...aim); camera.position.set(...eye); this.orbit.update();
    const size = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', size); size();
  }

  /** `f(ray, event)` when somebody clicks without having dragged. */
  onClick(f) {
    const view = this.renderer.domElement, ray = new THREE.Raycaster(); let from = null;
    view.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; });
    view.addEventListener('pointerup', (e) => { if (!from || Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 5) return; ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), this.camera); f(ray.ray, e); });
  }

  render() { const { x, y, z } = this.orbit.target; this.orbit.update(); this.scene.updateMatrixWorld(); this.shade.update({ x, y, z, stamp: this.stamp++ }, { x: 0, z: 0 }, false); this.renderer.render(this.scene, this.camera); }

  /** `f(dt)` for every picture; `slow()` gives how fast time goes. */
  run(f, slow = () => 1) { let before = performance.now(); this.renderer.setAnimationLoop((now) => { const dt = Math.min(0.05, Math.max(0, (now - before) / 1000)) * slow(); before = now; f(dt); this.render(); }); }
}

/** Lines that are drawn anew in every picture: `line(points, colour)`, points [x, y, z]. */
export class Lines {
  constructor(scene, most = 30000) {
    const g = this.g = new THREE.BufferGeometry(); for (const n of ['position', 'color']) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(most * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.most = most; this.n = 0; this.c = new THREE.Color(); this.mesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, toneMapped: false })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  line(points, colour) { const { position, color } = this.g.attributes; this.c.set(colour); for (let i = 1; i < points.length && this.n + 2 <= this.most; i++) for (const p of [points[i - 1], points[i]]) { position.setXYZ(this.n, ...p); color.setXYZ(this.n++, this.c.r, this.c.g, this.c.b); } }
  end() { for (const a of Object.values(this.g.attributes)) a.needsUpdate = true; this.g.setDrawRange(0, this.n); }
}
