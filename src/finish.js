import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/** Shade where things meet, from the depth of the picture, and a warm afternoon over it all. */
const Finish = {
  uniforms: { tDiffuse: { value: null }, depth: { value: null }, near: { value: 0.1 }, far: { value: 1000 }, size: { value: new THREE.Vector2() }, lens: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse, depth; uniform float near, far, lens; uniform vec2 size;
    float away(vec2 p) { float d = texture2D(depth, p).x; return near * far / (far - d * (far - near)); }
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float z = away(vUv), sum = 0., n = 0.;
      if (z < 90. && z > .9) {
        float spin = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) * 6.283;
        // One over the distance runs straight across any flat surface, so the surface itself throws no shade.
        vec2 px = 2. / size; float w = 1. / z;
        float r1 = 1. / away(vUv + vec2(px.x, 0.)) - w, l1 = w - 1. / away(vUv - vec2(px.x, 0.)), u1 = 1. / away(vUv + vec2(0., px.y)) - w, d1 = w - 1. / away(vUv - vec2(0., px.y));
        vec2 slope = vec2(abs(r1) < abs(l1) ? r1 : l1, abs(u1) < abs(d1) ? u1 : d1) / 2.;
        float reach = clamp(.55 * lens * size.y / z, 3., 70.);
        for (int i = 0; i < 12; i++) {
          float a = spin + float(i) * 2.39996, r = reach * sqrt((float(i) + .5) / 12.);
          vec2 o = vec2(cos(a), sin(a)) * r;
          float gap = 1. / max(w + dot(slope, o), 1e-4) - away(vUv + o / size) - .025 - z * .004;
          sum += step(0., gap) * smoothstep(1.3, .1, gap); n += 1.;
        }
        c *= 1. - .55 * (sum / n) * (1. - smoothstep(50., 90., z));
      }
      float l = dot(c, vec3(.3, .59, .11));
      c = mix(vec3(l), c, 1.06);
      c *= mix(vec3(.97, .99, 1.03), vec3(1.02, 1., .97), smoothstep(.02, .55, l));
      c *= 1. - .22 * pow(length(vUv - .5) * 1.35, 3.);
      gl_FragColor = vec4(c, 1.);
    }`,
};

export class Finisher {
  constructor(renderer, scene, camera) {
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) });
    this.scene = scene; this.camera = camera; this.renderer = renderer; this.target = target;
    this.middle = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    this.pass = new ShaderPass(Finish);
    this.out = new OutputPass();
    this.out.renderToScreen = true;
  }

  resize(w, h) {
    const k = this.renderer.getPixelRatio();
    this.target.setSize(w * k, h * k);
    this.middle.setSize(w * k, h * k);
    this.pass.uniforms.size.value.set(w * k, h * k);
  }

  /** `fresh`: nothing kept from earlier pictures may be used, for something in the scene was changed by hand. */
  render(fresh = true) {
    const { renderer, target, camera, pass } = this;
    this.before?.(fresh);
    renderer.setRenderTarget(target);
    renderer.render(this.scene, camera);
    this.seen = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
    renderer.setRenderTarget(null);
    const u = pass.uniforms;
    u.depth.value = target.depthTexture; u.near.value = camera.near; u.far.value = camera.far; u.lens.value = 0.5 / Math.tan(camera.fov * Math.PI / 360);
    this.pass.render(renderer, this.middle, target);
    this.out.render(renderer, null, this.middle);
  }
}
