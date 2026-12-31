import * as THREE from 'three';

export class Ground {
  constructor(grid, buffer) {
    Object.assign(this, grid);
    const raw = new Int16Array(buffer);
    this.h = new Float32Array(raw.length);
    for (let i = 0; i < raw.length; i++) this.h[i] = raw[i] / 100;
  }

  /** Puts a finer piece in place of whole cells: `h` is a grid of `step` metres from x0, z0, `cells` the numbers of the old ones it covers. */
  patch({ x0, z0, step, nx, nz, h, cells }) {
    this.fine = { x0, z0, step, nx, nz, h };
    this.holes = new Uint8Array((this.nx - 1) * (this.nz - 1));
    for (const c of cells) this.holes[c] = 1;
    this.fineAt = this.holes.slice();   // others add holes of their own, with heights of their own
  }

  /** The raised pavements, from a picture with a millimetre a shade and a pixel a metre. */
  raise(image) {
    const c = document.createElement('canvas');
    c.width = image.width; c.height = image.height;
    const k = c.getContext('2d', { willReadFrequently: true });
    k.drawImage(image, 0, 0);
    const d = k.getImageData(0, 0, c.width, c.height).data;
    this.steps = { w: c.width, h: c.height, d: Uint8Array.from({ length: d.length / 4 }, (_, i) => d[i * 4]) };
  }

  /** Where feet and wheels stand: the ground and the pavement on it. */
  top(x, z) {
    const { w, h, d } = this.steps, fx = Math.min(Math.max(x - this.x0 - 0.5, 0), w - 1.01), fz = Math.min(Math.max(z - this.z0 - 0.5, 0), h - 1.01);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * w + i;
    return this.at(x, z) + ((d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + w] * (1 - u) + d[k + w + 1] * u) * v) / 1000;
  }

  /** Houses are described in metres above the terrain as it was then (public/city/ground_houses.bin, never changed again). Where a street
   * got its true level later, they stay where they were measured: while `plain` is set, `at` gives that older height. */
  houses(buffer) {
    const raw = new Int16Array(buffer);
    if (raw.some((v, i) => Math.abs(v / 100 - this.h[i]) > 0.004)) this.earlier = Float32Array.from(raw, (v, i) => v / 100 - this.h[i]);
  }

  /** Height on the very triangles that are drawn. */
  at(x, z) {
    if (this.plain && this.earlier) return this.now(x, z) + this.now(x, z, this.earlier);
    return this.now(x, z);
  }

  now(x, z, h = this.h) {
    const fx = Math.min(Math.max((x - this.x0) / this.step, 0), this.nx - 1.001);
    const fz = Math.min(Math.max((z - this.z0) / this.step, 0), this.nz - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * this.nx + i;
    if (h === this.h && this.fineAt?.[k - j]) {
      const f = this.fine, gx = Math.min(Math.max((x - f.x0) / f.step, 0), f.nx - 1.001), gz = Math.min(Math.max((z - f.z0) / f.step, 0), f.nz - 1.001);
      const a = Math.floor(gx), e = Math.floor(gz), p = gx - a, q = gz - e, n = e * f.nx + a;
      return (f.h[n] * (1 - p) + f.h[n + 1] * p) * (1 - q) + (f.h[n + f.nx] * (1 - p) + f.h[n + f.nx + 1] * p) * q;
    }
    const b = h[k + 1], c = h[k + this.nx];
    if (u + v < 1) return h[k] * (1 - u - v) + b * u + c * v;
    const d = h[k + this.nx + 1];
    return d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }

  /** Remembers where road or pavement lies, a bit a metre, from the picture of streets: `rgba`, `wide` points a row. */
  pave(rgba, wide) { const n = rgba.length / 4, bits = new Uint8Array(Math.ceil(n / 8)); for (let i = 0; i < n; i++) if (Math.max(rgba[i * 4], rgba[i * 4 + 1]) > 127 && rgba[i * 4 + 2] < 128) bits[i >> 3] |= 1 << (i & 7); this.paved = { bits, wide }; }

  /** Beds of a surveyed street: `rings` of points on what the picture has as pavement. */
  soften(rings) {
    const { bits, wide } = this.paved ?? {}; if (!bits) return;
    const zs = rings[0].map((p) => p[1]);
    for (let j = Math.max(0, Math.floor(Math.min(...zs) - this.z0)); j <= Math.max(...zs) - this.z0; j++) {
      const z = this.z0 + j + 0.5, cross = []; for (const r of rings) r.forEach((a, i) => { const b = r[(i + 1) % r.length]; if (a[1] > z !== b[1] > z) cross.push((b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]); });
      cross.sort((a, b) => a - b); for (let c = 0; c + 1 < cross.length; c += 2) for (let i = Math.ceil(cross[c] - this.x0 - 0.5); i + 0.5 < cross[c + 1] - this.x0; i++) if (i >= 0 && i < wide) { const n = j * wide + i; bits[n >> 3] &= ~(1 << (n & 7)); }
    }
  }

  /** Asphalt, slabs or tiles, not earth, grass or sand. */
  hard(x, z) { const { bits, wide } = this.paved ?? {}, i = Math.floor(z - this.z0) * wide + Math.floor(x - this.x0); return !!bits && (bits[i >> 3] >> (i & 7) & 1) === 1; }

  inside(x, z, pad = 0) {
    return x > this.x0 + pad && z > this.z0 + pad
      && x < this.x0 + (this.nx - 1) * this.step - pad && z < this.z0 + (this.nz - 1) * this.step - pad;
  }
}

export const NOISE = /* glsl */`
float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise2(p); p = p * 2.03 + 17.; a *= .5; } return s; }
`;

/** Where the ground at `q` lies in a picture; a packed one is a little larger than what it shows (src/engine/pictures.js). */
const share = ({ userData: { part } }) => (part?.some((k) => k < 1) ? `q * vec2(${part.map((k) => k.toFixed(8))})` : 'q');

export function makeTerrain(ground, orto, mask, scans, bumps, yards) {
  const { nx, nz, step, x0, z0 } = ground;
  const group = new THREE.Group();
    const width = (nx - 1) * step, depth = (nz - 1) * step;
  const material = new THREE.MeshLambertMaterial();
  material.onBeforeCompile = (s) => {
    s.uniforms.orto = { value: orto };
    s.uniforms.mask = { value: mask };
    s.uniforms.yards = { value: yards };
    s.uniforms.scans = { value: scans };
    s.uniforms.bumps = { value: bumps };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray;
      varying vec3 vW; uniform sampler2D orto, mask, yards; uniform sampler2DArray scans, bumps; ${NOISE}
      vec3 relief = vec3(0.);
      vec3 scan(float layer, float metres) { return texture(scans, vec3(vW.xz / metres, layer)).rgb * 2.; }
      vec3 bump(float layer, float metres) { return texture(bumps, vec3(vW.xz / metres, layer)).xyz * 2. - 1.; }
      float joint(vec2 p, float w) { vec2 g = abs(fract(p - .5) - .5) / fwidth(p); return clamp(min(g.x, g.y) / w, 0., 1.); }`)
      .replace('#include <map_fragment>', `
      vec2 q = (vW.xz - vec2(${x0.toFixed(1)}, ${z0.toFixed(1)})) / vec2(${width.toFixed(1)}, ${depth.toFixed(1)});
      vec3 photo = texture2D(orto, ${share(orto)}).rgb;
      vec3 m = texture2D(mask, ${share(mask)}).rgb;
      float dist = length(vW - cameraPosition), close = 1. - smoothstep(15., 70., dist);
      float grain = noise2(vW.xz * 38.) * .5 + noise2(vW.xz * 9.) * .5, blot = fbm(vW.xz * .35);
      float patchy = fbm(vW.xz * .09 + 31.);
      vec3 asphalt = vec3(.125, .125, .128) * (.82 + .4 * blot) * scan(0., 3.1);
      // Trenches dug and closed again, and the dark of old oil.
      asphalt *= mix(1., .72, smoothstep(.56, .575, patchy) * (1. - smoothstep(.63, .645, patchy)));
      asphalt *= 1. - .3 * smoothstep(.62, .8, fbm(vW.xz * .7 + 9.));
      bool old = vW.x > -60. && vW.x < 480. && vW.z > -470. && vW.z < min(40., -140. + (vW.x + 130.) * .5);
      vec3 stone;
      if (old) {
        // Stone slabs in courses, each cut from its own block.
        vec2 slab = vec2(vW.x * .87 + vW.z * .5, vW.z * .87 - vW.x * .5) / vec2(.62, .4);
        slab.x += hash21(vec2(floor(slab.y), 3.)) ;
        float own = hash21(floor(slab)), near = 1. - smoothstep(12., 45., dist);
        stone = mix(vec3(.35, .295, .235), vec3(.30, .27, .235), own) * (.9 + .2 * blot) * (1. + (own - .5) * .2 * near);
        stone *= mix(1., mix(.55, 1., joint(slab, 1.3)), near) * scan(1., 1.9);
      } else {
        // Hydraulic tiles of twenty centimetres, four studs each.
        vec2 tile = vW.xz / .2, stud = abs(fract(tile * 2.) - .5);
        float near = 1. - smoothstep(6., 22., dist), some = hash21(floor(tile)), row = hash21(floor(tile / 2.) + 7.);
        stone = mix(vec3(.335, .315, .285), vec3(.285, .27, .25), blot) * (1. + (some - .5) * .14 * near + (row - .5) * .06);
        stone *= mix(1., mix(.74, 1.02, smoothstep(.5, .4, max(stud.x, stud.y))), near * .75);
        stone *= mix(1., mix(.62, 1., joint(tile, 1.4)), near);
        stone *= mix(vec3(1.), scan(0., 2.2), .35);
      }
      // Trodden dirt, and the round marks of chewing gum.
      stone *= 1. - .22 * smoothstep(.5, .8, fbm(vW.xz * .22 + 5.));
      vec2 gum = fract(vW.xz * 1.7) - .5 - (vec2(hash21(floor(vW.xz * 1.7)), hash21(floor(vW.xz * 1.7) + 3.)) - .5) * .7;
      stone *= 1. - .3 * close * step(.62, hash21(floor(vW.xz * 1.7) + 11.)) * (1. - smoothstep(.025, .04, length(gum)));
      // Blades finer than a pixel would draw rings: each size of noise gives way to its mean as it gets too small to be seen.
      float px = max(length(dFdx(vW.xz)), length(dFdy(vW.xz)));
      float blade = mix(noise2(vW.xz * 60.), .5, smoothstep(.004, .012, px)) * .5 + mix(noise2(vW.xz * 21. + 7.), .5, smoothstep(.012, .035, px)) * .5;
      float tuft = mix(noise2(vW.xz * 3.1 + 3.), .5, smoothstep(.09, .24, px));
      vec3 grass = mix(vec3(.104, .142, .052), vec3(.135, .165, .068), .3 + .4 * blot) * (.55 + .9 * blade) * (.86 + .28 * tuft);
      grass = mix(grass, vec3(.175, .17, .085) * (.7 + .6 * blade), smoothstep(.62, .85, fbm(vW.xz * .16 + 50.)) * .35);
      vec3 dirt = scan(2., 1.7);
      vec3 land = photo * vec3(.66, .64, .6) * mix(vec3(1.), dirt, .75 * (1. - smoothstep(40., 130., dist)));
      // Courts, back yards and car parks: quiet floors instead of the smears of the photograph (scripts/ground/yards.py).
      vec3 yard = texture2D(yards, ${share(yards)}).rgb; float some = yard.r + yard.g + yard.b;
      if (some > .02) {
        vec2 lie = vec2(vW.x * .87 + vW.z * .5, vW.z * .87 - vW.x * .5);
        float own = smoothstep(.42, .58, noise2(vW.xz * .045 + 70.)), seen = 1. - smoothstep(.04, .25, px), flag = hash21(floor(lie / .4));
        vec3 terracotta = vec3(.30, .20, .15) * (1. + (flag - .5) * .22 * seen) * mix(1., mix(.66, 1., joint(lie / .4, 1.2)), seen * .8);
        vec3 concrete = vec3(.27, .26, .24) * mix(1., mix(.7, 1., joint(lie / 3.2, 1.2)), .7 * (1. - smoothstep(.2, .9, px)));
        vec3 hard = mix(concrete, terracotta, own) * (.82 + .36 * blot) * mix(vec3(1.), scan(0., 2.2), .4);
        vec3 earth = mix(vec3(.21, .165, .115) * (.8 + .4 * blot) * dirt, grass, smoothstep(.38, .62, fbm(vW.xz * .28 + 12.)) * smoothstep(.7, .95, yard.g));
        vec3 quiet = (hard * yard.r + earth * yard.g + asphalt * 1.12 * yard.b) / some;
        land = mix(land, quiet, smoothstep(.25, .6, some));
      }
      float ragged = (noise2(vW.xz * 5.) - .5) * .5;
      float road = smoothstep(.42, .58, m.r), walk = smoothstep(.42, .58, m.g), lawn = smoothstep(.4, .6, m.b + ragged * step(.02, m.b));
      if (vW.x > 258. && vW.x < 306. && vW.z > -258. && vW.z < -204.) { walk = 1.; lawn = 0.; }
      vec3 col = mix(land, mix(grass, photo * vec3(.72, .66, .62), .2), lawn);
      col = mix(col, stone, walk);
      col = mix(col, asphalt, road);
      // Dust and leaves gather in the gutter.
      col *= 1. - .28 * smoothstep(.5, .62, m.r) * (1. - smoothstep(.75, .98, m.r));
      relief = mix(bump(2., 1.7), vec3(0., 0., 1.), max(lawn, .3));
      relief = mix(relief, old ? bump(1., 1.9) * vec3(.7, .7, 1.) : vec3(0., 0., 1.), walk);
      relief = mix(relief, bump(0., 3.1), road) * vec3(close, close, 1.);
      float wet = 1. - smoothstep(-.1, .55, vW.y);
      col = mix(col, vec3(.33, .26, .17), wet);
      diffuseColor.rgb = col;`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      normal = normalize(normal + (viewMatrix * vec4(relief.x, 0., -relief.y, 0.)).xyz * .8);`);
  };

  group.userData.material = material;
  const cells = 50;
  for (let cj = 0; cj < nz - 1; cj += cells) for (let ci = 0; ci < nx - 1; ci += cells) {
    const w = Math.min(cells, nx - 1 - ci), d = Math.min(cells, nz - 1 - cj);
    const pos = [], nor = [], index = [];
    for (let j = 0; j <= d; j++) for (let i = 0; i <= w; i++) {
      const gi = ci + i, gj = cj + j;
      const H = (a, b) => ground.h[Math.min(Math.max(b, 0), nz - 1) * nx + Math.min(Math.max(a, 0), nx - 1)];
      pos.push(x0 + gi * step, H(gi, gj), z0 + gj * step);
      const n = new THREE.Vector3(H(gi - 1, gj) - H(gi + 1, gj), 2 * step, H(gi, gj - 1) - H(gi, gj + 1)).normalize();
      nor.push(n.x, n.y, n.z);
      if (i < w && j < d && !ground.holes?.[gj * (nx - 1) + gi]) {
        const a = j * (w + 1) + i, b = a + 1, c = a + w + 1;
        index.push(a, c, b, b, c, c + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(index);
    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

export function makeFar(far, buffer, photo, ground) {
  const raw = new Int16Array(buffer), n = far.n;
  const g = new THREE.PlaneGeometry(far.half * 2, far.half * 2, n - 1, n - 1).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < raw.length; i++) p.setY(i, raw[i] / 10 - 1.5);
  g.translate(far.x, 0, far.z);
  g.computeVertexNormals();
  const m = new THREE.MeshLambertMaterial({ map: photo });
  const x1 = ground.x0 + (ground.nx - 1) * ground.step, z1 = ground.z0 + (ground.nz - 1) * ground.step;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <map_fragment>', `if (vW.x > ${ground.x0.toFixed(1)} && vW.x < ${x1.toFixed(1)} && vW.z > ${ground.z0.toFixed(1)} && vW.z < ${z1.toFixed(1)}) discard;
      #include <map_fragment>`);
  };
  const mesh = new THREE.Mesh(g, m); mesh.name = 'far ground';
  return mesh;
}

export function makeSea(ground, sun) {
  const { nx, nz, step, x0, z0 } = ground;
  const half = new Uint16Array(ground.h.length);
  for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(ground.h[i]);
  const bed = new THREE.DataTexture(half, nx, nz, THREE.RedFormat, THREE.HalfFloatType);
  bed.minFilter = bed.magFilter = THREE.LinearFilter;
  bed.needsUpdate = true;
  const material = new THREE.ShaderMaterial({
    transparent: true, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), time: { value: 0 }, sun: { value: sun }, bed: { value: bed } },
    vertexShader: `varying vec3 vW; #include <fog_pars_vertex>
      void main() { vW = (modelMatrix * vec4(position, 1.)).xyz; vec4 mvPosition = viewMatrix * vec4(vW, 1.);
        gl_Position = projectionMatrix * mvPosition; #include <fog_vertex>
      }`.replace(/#include/g, '\n#include').replace(/>\s/g, '>\n'),
    fragmentShader: `varying vec3 vW; uniform float time; uniform vec3 sun; uniform sampler2D bed;
      #include <common>
      #include <fog_pars_fragment>
      ${NOISE}
      float wave(vec2 p) { return fbm(p * .16 + time * vec2(.09, -.13)) + .45 * fbm(p * .55 - time * vec2(.21, .16)); }
      void main() {
        vec2 p = vW.xz; float d = length(vW - cameraPosition), e = .25 + d * .004;
        float h = wave(p); vec3 n = normalize(vec3(h - wave(p + vec2(e, 0)), e * (1.1 + d * .004), h - wave(p + vec2(0, e))));
        vec3 v = normalize(cameraPosition - vW);
        float fres = .03 + .97 * pow(1. - max(dot(n, v), 0.), 5.);
        vec2 q = (p - vec2(${x0.toFixed(1)}, ${z0.toFixed(1)})) / vec2(${((nx - 1) * step).toFixed(1)}, ${((nz - 1) * step).toFixed(1)});
        bool near = all(greaterThan(q, vec2(0))) && all(lessThan(q, vec2(1)));
        float deep = near ? max(-texture2D(bed, q).r, 0.) : 40.;
        vec3 water = mix(vec3(.05, .33, .34), vec3(.008, .075, .15), 1. - exp(-deep * .13));
        vec3 r = reflect(-v, n); vec3 sky = mix(vec3(.55, .68, .78), vec3(.12, .28, .55), clamp(r.y * 1.6, 0., 1.));
        vec3 col = mix(water, sky, min(fres, .7)) + vec3(1., .92, .75) * pow(max(dot(r, sun), 0.), 260.) * 2.5;
        float foam = near ? smoothstep(.62, .75, fbm(p * .5 + time * .1) + .35 * sin(deep * 3.5 + time * .9) - deep * .28) : 0.;
        col = mix(col, vec3(.85), foam);
        gl_FragColor = vec4(col, near ? clamp(.25 + deep * .55 + foam, 0., 1.) : 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000).rotateX(-Math.PI / 2), material);
  mesh.renderOrder = 1; mesh.name = 'sea';
  mesh.onBeforeRender = () => { material.uniforms.time.value = performance.now() / 1000; };
  return mesh;
}

export function makeSky(sun) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { sun: { value: sun }, time: { value: 0 } },
    vertexShader: `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`,
    fragmentShader: `varying vec3 vD; uniform vec3 sun; uniform float time;
      #include <common>
      ${NOISE}
      void main() {
        vec3 d = normalize(vD); float up = max(d.y, 0.), s = max(dot(d, sun), 0.);
        vec3 col = mix(vec3(.60, .71, .79), vec3(.10, .27, .58), pow(up, .55));
        col += vec3(1., .75, .45) * (pow(s, 8.) * .12 + pow(s, 900.) * 9.);
        vec2 p = d.xz / (up + .12) * 1.4 + time * .003;
        float c = smoothstep(.5, .85, fbm(p) + .12 * fbm(p * 4.)) * smoothstep(.02, .22, up);
        col = mix(col, vec3(.95, .94, .93), c * .75);
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1; mesh.name = 'sky';
  mesh.onBeforeRender = () => { material.uniforms.time.value = performance.now() / 1000; };
  return mesh;
}

/** Kerbstones along the streets, with the pavement sloping back to the ground behind them. `gone`: where they would never be seen (hidden.js). */
export function makeKerbs(street, ground, skin, gone) {
  const tiles = new Map(), group = new THREE.Group();
  const stone = new THREE.MeshLambertMaterial({ vertexColors: true });
  for (const k of street.kerbs) {
    const n = k.length, closed = Math.hypot(k[0][0] - k[n - 1][0], k[0][1] - k[n - 1][1]) < 0.3;
    const rows = k.map(([x, z, h], i) => {
      const p = k[i ? i - 1 : closed ? n - 2 : 0], q = k[i < n - 1 ? i + 1 : closed ? 1 : n - 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const nx = -(q[1] - p[1]) / l, nz = (q[0] - p[0]) / l, at = (o, lift) => [x + nx * o, ground.at(x + nx * o, z + nz * o) + lift, z + nz * o];
      return [at(-0.02, -0.12), at(0, h - 0.015), at(0.02, h), at(0.17, h), at(street.ramp, -0.015)];
    });
    for (let i = 0; i + 1 < n; i++) {
      // Only the stone: the slope wears the skin of the terrain, and comes back with it where the paving ends in the distance
      const lost = gone?.holds([rows[i][0], rows[i + 1][0], rows[i + 1][3], rows[i][3]].map(([x, , z]) => [x, z]));
      const key = `${Math.floor(k[i][0] / 150)},${Math.floor(k[i][1] / 150)}`;
      if (!tiles.has(key)) tiles.set(key, { stone: [], tone: [], slope: [] });
      const t = tiles.get(key), [a, b] = [rows[i], rows[i + 1]], tone = 0.36 + ((i * 7919) % 13) / 13 * 0.07;
      for (let r = 0; r < 4; r++) {
        if (lost && r < 3) continue;
        const out = r < 3 ? t.stone : t.slope;
        out.push(...a[r], ...b[r + 1], ...b[r], ...a[r], ...a[r + 1], ...b[r + 1]);
        if (r < 3) for (let j = 0; j < 6; j++) t.tone.push(tone, tone * 0.97, tone * 0.92);
      }
    }
  }
  for (const t of tiles.values()) for (const [pos, material] of [[t.stone, stone], [t.slope, skin]]) {
    if (!pos.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (material === stone) g.setAttribute('color', new THREE.Float32BufferAttribute(t.tone, 3));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

const LINES = 200;

/** Dashed centre lines and crossings, laid on the ground, by tiles. */
export function makeLines(city, ground, street, gone) {
  const group = new THREE.Group();
  const ribbon = (tiles, a, b, half, lift) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * half, nz = dx / l * half;
    const plan = [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]];
    if (gone?.holds(plan)) return;
    const key = `${Math.floor((a[0] + b[0]) / 2 / LINES)},${Math.floor((a[1] + b[1]) / 2 / LINES)}`;
    if (!tiles.has(key)) tiles.set(key, []);
    const out = tiles.get(key), v = plan.map(([x, z]) => [x, ground.at(x, z) + lift, z]);
    out.push(...v[0], ...v[1], ...v[2], ...v[0], ...v[2], ...v[3]);
  };
  const walk = (pts, piece, gap, fn) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x1, z1] = pts[i], [x2, z2] = pts[i + 1], l = Math.hypot(x2 - x1, z2 - z1);
      for (let s = gap / 2; s + piece <= l + 0.01; s += piece + gap) {
        const at = (t) => [x1 + (x2 - x1) * t / l, z1 + (z2 - z1) * t / l];
        fn(at(s), at(s + piece), [(x2 - x1) / l, (z2 - z1) / l]);
      }
    }
  };
  const add = (tiles, color) => {
    const material = new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    for (const pos of tiles.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, material);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  };
  const paint = new Map();
  for (const r of city.roads) {
    if (!r.o && ['primary', 'secondary', 'tertiary', 'residential'].includes(r.k) && r.w >= 6) walk(r.p, 1.6, 2.6, (a, b) => ribbon(paint, a, b, 0.06, 0.03));
  }
  for (const [x, z, dx, dz, w] of street.crossings) {
    const n = Math.floor((w - 0.5) / 1);
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2), cx = x - dz * o, cz = z + dx * o;
      for (const [f, t] of [[-1.7, 0], [0, 1.7]]) ribbon(paint, [cx + dx * f, cz + dz * f], [cx + dx * t, cz + dz * t], 0.25, 0.025);
    }
  }
  add(paint, 0xcfccc2);
  return group;
}
