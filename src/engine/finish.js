import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CardTimer, FrameBudget } from './frame_budget.js';
import { drawTown } from './drawlist.js';

/** Shade where things meet, from the depth of the picture, and a warm afternoon over it all. */
const Finish = {
  uniforms: { tDiffuse: { value: null }, depth: { value: null }, near: { value: 0.1 }, far: { value: 1000 }, size: { value: new THREE.Vector2() }, lens: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse, depth; uniform float near, far, lens; uniform vec2 size;
    float away(vec2 p) { float d = texture2D(depth, p).x; return near * far / (far - d * (far - near)); }
    #ifdef TEMPORAL
    uniform sampler2D history;
    uniform mat4 reproject;
    uniform bool valid;
    uniform vec2 jitter;
    uniform float phase;
    #endif
    vec3 grade(vec3 c) {
      float l = dot(c, vec3(.3, .59, .11));
      c = mix(vec3(l), c, 1.06);
      c *= mix(vec3(.97, .99, 1.03), vec3(1.02, 1., .97), smoothstep(.02, .55, l));
      return c * (1. - .22 * pow(length(vUv - .5) * 1.35, 3.));
    }
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float z = away(vUv), sum = 0.;
      float shade = 1.;
      if (z < 90. && z > .9) {
        float spin = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584)))) * 6.283;
        // One over the distance runs straight across any flat surface, so the surface itself throws no shade.
        vec2 px = 2. / size; float w = 1. / z;
        float r1 = 1. / away(vUv + vec2(px.x, 0.)) - w, l1 = w - 1. / away(vUv - vec2(px.x, 0.)), u1 = 1. / away(vUv + vec2(0., px.y)) - w, d1 = w - 1. / away(vUv - vec2(0., px.y));
        vec2 slope = vec2(abs(r1) < abs(l1) ? r1 : l1, abs(u1) < abs(d1) ? u1 : d1) / 2.;
        float reach = clamp(.55 * lens * size.y / z, 3., 70.);
        #ifdef TEMPORAL
          const int taps = 6;
          spin += phase;
        #else
          const int taps = 12;
        #endif
        // Rotate the sampling direction by the golden angle without per-tap trigonometry.
        vec2 direction = vec2(cos(spin), sin(spin));
        for (int i = 0; i < taps; i++) {
          vec2 o = direction * (reach * sqrt((float(i) + .5) / float(taps)));
          direction = mat2(-.73737,.67549,-.67549,-.73737) * direction;
          float gap = 1. / max(w + dot(slope, o), 1e-4) - away(vUv + o / size) - .025 - z * .004;
          sum += step(0., gap) * (1.-smoothstep(.1, 1.3, gap));
        }
        shade = 1. - .55 * (sum / float(taps)) * (1. - smoothstep(50., 90., z));
      }
      c = grade(c * shade);
      #ifdef TEMPORAL
      if (valid) {
        vec4 old = reproject * vec4((vUv-jitter)*2.-1.,texture2D(depth,vUv).x*2.-1.,1.);
        // The kept picture has no jitter of its own: it is read at the place of this pixel, not at that of the jittered point.
        vec2 p = old.xy / max(old.w,.001)*.5+.5+jitter;
        old.w *= z;   // the point went in divided by its distance
        vec4 last = texture2D(history,p);
        // Filter colour, but never average depths across a silhouette. The jitter moves edges by a pixel: the depths beside this one count too.
        float nearest = old.w, farthest = old.w, slack = max(.04,.015*old.w);
        for(int i=0;i<4;i++) {
          float d = away(vUv+(i<2 ? vec2(1,0) : vec2(0,1))*(i%2==0?1.:-1.)/size)*old.w/z;
          nearest = min(nearest,d); farthest = max(farthest,d);
        }
        float previousZ = texelFetch(history, ivec2(clamp(p*size,vec2(0.),size-1.)),0).a;
        if (old.w>0. && previousZ>nearest-slack && previousZ<farthest+slack && all(lessThan(abs(p-.5),vec2(.5)))) {
          vec3 lo=c, hi=c, neighbours=vec3(0.);
          for(int i=0;i<4;i++) {
            vec2 dir = i<2 ? vec2(1,0) : vec2(0,1);
            vec3 s=grade(texture2D(tDiffuse,vUv+dir*(i%2==0?1.:-1.)/size).rgb * shade);
            neighbours += s;
            lo=min(lo,s); hi=max(hi,s);
          }
          // Keep the jitter from washing out fine details on signs, brick and fabric.
          vec3 detail = c - neighbours*.25;
          c = clamp(c + .18*detail, lo, hi);
          float travel = length((p-vUv)*size);
          vec3 margin = .035*c;
          vec3 clipped = clamp(last.rgb,lo-margin,hi+margin);
          float change = length(clipped-c)/(.12+length(c));
          float weight = mix(.9,.45,smoothstep(2.,40.,travel));
          c=mix(c,clipped,weight*(1.-.65*smoothstep(.35,1.3,change)*smoothstep(.5,4.,travel)));
        }
      }
      gl_FragColor=vec4(c,z);
      #else
      gl_FragColor = vec4(c, 1.);
      #endif
    }`,
};

export class Finisher {
  /** `most`: pixels drawn for each of the screen's at the most; with it the picture gets smaller while the card cannot keep up: frame_budget.js. */
  constructor(renderer, scene, camera, temporal = false, most = 0) {
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: temporal ? 0 : 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) });
    this.quality = 1;   // chosen by the player
    this.most = most || Infinity;
    if (most) {
      const timer = new CardTimer(renderer.getContext());
      if (timer.ext) this.timer = timer;
      this.budget = new FrameBudget(!!timer.ext);
    }
    this.scene = scene; this.camera = camera; this.renderer = renderer; this.target = target;
    this.middle = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.pass = new ShaderPass(Finish);
    this.out = new OutputPass();
    this.out.renderToScreen = true;
    if (temporal) {
      this.history = this.middle.clone();
      this.previous = new THREE.Matrix4();
      this.lastPosition = new THREE.Vector3();
      this.lastRotation = new THREE.Quaternion();
      this.pass.material.defines.TEMPORAL = 1;
      this.pass.uniforms.phase = { value: 0 };
      Object.assign(this.pass.uniforms, { history: { value: null }, valid: { value: false }, jitter: { value: new THREE.Vector2() }, reproject: { value: new THREE.Matrix4() } });
    }
  }

  resize(w, h) {
    this.w = w; this.h = h;
    this.budget?.reset(true);
    this.fit();
  }

  /** New targets of the size that is wanted now. Part of larger ones would do without, but then telephones clear and resolve all of it. */
  fit() {
    const { w, h } = this, k = this.renderer.getPixelRatio();
    const ratio = Math.min(k, this.most) * (this.budget?.scale ?? 1) * this.quality;
    const x = Math.max(1,Math.floor(w * ratio)), y = Math.max(1,Math.floor(h * ratio));
    this.target.setSize(x,y);
    this.middle.setSize(x,y);
    this.history?.setSize(x,y);
    this.pass.uniforms.size.value.set(x,y);
    this.frame = 0;
  }

  /** The card is asked about whole pictures, shadows included. */
  ask() {
    const { timer, budget } = this;
    budget.held = timer.taken;
    if (budget.held) { timer.drop(); return; }
    timer.answers(budget.changes, (gpu, sent) => budget.heard(gpu, sent));
    if (budget.timed) timer.begin(budget.changes);
  }

  /** `fresh`: nothing kept from earlier pictures may be used, for something in the scene was changed by hand. */
  render(fresh = true) {
    const back = this.renderer.getRenderTarget();
    try { this.picture(fresh); } catch (error) {
      this.frame = 0; this.renderer.setRenderTarget(back); throw error;
    } finally { this.timer?.end(); }
  }

  picture(fresh) {
    const { renderer, target, camera, pass } = this;
    if (this.timer && !fresh) this.ask();
    this.before?.(fresh);
    const u = pass.uniforms;
    const projection = camera.projectionMatrix, m = projection.elements, x = m[8], y = m[9];
    const now = performance.now(), dt = now - this.last;
    this.last = now;
    if (!this.history && this.budget && !fresh && this.budget.sample(dt)) this.fit();
    if (this.history) {
      if (fresh || dt > 150 || camera.position.distanceToSquared(this.lastPosition) > 25 || Math.abs(camera.quaternion.dot(this.lastRotation)) < .98) this.frame = 0;
      this.lastPosition.copy(camera.position);
      this.lastRotation.copy(camera.quaternion);
      if (!this.frame) this.budget?.reset();
      if (this.frame > 8 && this.budget?.sample(dt)) this.fit();
      const j = u.jitter.value, i = this.frame % 4;
      u.phase.value = (this.frame % 8) * 2.399963;
      j.set([-.375,.125,.375,-.125][i],[-.125,-.375,.125,.375][i]).divide(u.size.value);
      if (fresh) j.set(0,0);
      m[8] -= 2*j.x; m[9] -= 2*j.y;
      camera.projectionMatrixInverse.copy(projection).invert();
    }
    try {
      renderer.setRenderTarget(target);
      drawTown(renderer, this.scene, camera);
    } finally {
      if (this.history) { m[8] = x; m[9] = y; camera.projectionMatrixInverse.copy(projection).invert(); }
    }
    this.seen = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
    renderer.setRenderTarget(null);
    if (this.history) {
      u.reproject.value.copy(this.previous).multiply(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
      this.previous.multiplyMatrices(projection,camera.matrixWorldInverse);
      u.history.value = this.history.texture;
      u.valid.value = this.frame > 0;
      this.frame = fresh ? 0 : this.frame + 1;
    }
    u.depth.value = target.depthTexture; u.near.value = camera.near; u.far.value = camera.far; u.lens.value = 0.5 / Math.tan(camera.fov * Math.PI / 360);
    this.pass.render(renderer, this.middle, target);
    this.out.render(renderer, null, this.middle);
    if (this.history) [this.history,this.middle] = [this.middle,this.history];
  }
}
