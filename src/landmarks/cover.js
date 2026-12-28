import * as THREE from 'three';

/** Ground of the pieces that scripts/landmarks/balco.py measures: a grid of heights drawn with as few triangles as it needs, and a picture of what covers it. */
export const KINDS = ['old', 'lawn', 'scrub', 'soil', 'ballast', 'asphalt', 'slabs', 'red', 'bike', 'rock', 'sand', 'concrete', 'terrace', 'pale'];

export async function loadKinds(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url);
  const image = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' }), c = document.createElement('canvas'); c.width = image.width; c.height = image.height;
  const k = c.getContext('2d', { willReadFrequently: true }); k.drawImage(image, 0, 0); const d = k.getImageData(0, 0, c.width, c.height).data;
  const t = new THREE.DataTexture(Uint8Array.from({ length: d.length / 4 }, (_, i) => d[i * 4]), c.width, c.height, THREE.RedFormat); t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}
/** Height at a spot of a grid { x0, z0, step, nx, nz }. */
export const reader = (s, h) => (x, z) => { const u = Math.min(Math.max((x - s.x0) / s.step, 0), s.nx - 1.001), v = Math.min(Math.max((z - s.z0) / s.step, 0), s.nz - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * s.nx + i; return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + s.nx] * (1 - a) + h[k + s.nx + 1] * a) * b; };

/** `level(i, j)` picks for a square which of `heights` it is drawn at, or null for none; `tile` metres go into one mesh. */
export function gridMesh(s, ground, heights, level, material, tile = 64) {
  const tiles = new Map(), r = ground.step / s.step, group = new THREE.Group(), leaves = [], used = new Set();
  const open = (x, z) => { const key = `${Math.floor(x / tile)},${Math.floor(z / tile)}`; if (!tiles.has(key)) tiles.set(key, { pos: [], nor: [], index: [], seen: new Map() }); return tiles.get(key); };
  const point = (t, i, j, l) => {
    const k = j * s.nx + i, key = k * 4 + l, h = heights[l];
    if (!t.seen.has(key)) { t.seen.set(key, t.pos.length / 3); const H = (a, b) => h[Math.min(Math.max(b, 0), s.nz - 1) * s.nx + Math.min(Math.max(a, 0), s.nx - 1)]; t.pos.push(s.x0 + i * s.step, h[k], s.z0 + j * s.step); const n = new THREE.Vector3(H(i - 1, j) - H(i + 1, j), 2 * s.step, H(i, j - 1) - H(i, j + 1)).normalize(); t.nor.push(n.x, n.y, n.z); }
    return t.seen.get(key);
  };
  const lay = (t, i, j, n) => {
    const l = level(i, j); let same = true, plain = true;
    if (n > 1) {
      for (let b = 0; b < n && same; b++) for (let a = 0; a < n && same; a++) same = level(i + a, j + b) === l;
      if (same && l === null) return;
      if (same) { const h = heights[l], at = (a, b) => h[(j + b) * s.nx + i + a]; for (let b = 0; b <= n && plain; b++) for (let a = 0; a <= n && plain; a++) { const u = a / n, v = b / n; plain = Math.abs(at(a, b) - (at(0, 0) * (1 - u) * (1 - v) + at(n, 0) * u * (1 - v) + at(0, n) * (1 - u) * v + at(n, n) * u * v)) < 0.012; } }
      if (!same || !plain) { const m = n / 2; for (const [a, b] of [[0, 0], [m, 0], [0, m], [m, m]]) lay(t, i + a, j + b, m); return; }
    }
    if (l === null) return;
    leaves.push([t, i, j, n, l]); for (const [a, b] of [[0, 0], [n, 0], [0, n], [n, n]]) used.add(((j + b) * s.nx + i + a) * 4 + l);
  };
  // Where a large square meets smaller ones their corners lie on its side: it is drawn as a fan through them, or hairlines of light open there
  const draw = ([t, i, j, n, l]) => {
    const rim = []; for (const [x, y, a, b] of [[0, 0, 0, 1], [0, n, 1, 0], [n, n, 0, -1], [n, 0, -1, 0]]) for (let k = 0; k < n; k++) { const u = i + x + a * k, v = j + y + b * k; if (!k || used.has((v * s.nx + u) * 4 + l)) rim.push([u, v]); }
    const P = rim.map(([u, v]) => point(t, u, v, l)); if (P.length === 4) { t.index.push(P[0], P[1], P[3], P[3], P[1], P[2]); return; }
    const m = point(t, i + n / 2, j + n / 2, l); P.forEach((p, k) => t.index.push(m, p, P[(k + 1) % P.length]));
  };
  for (const c of s.cells) { const x = ground.x0 + c % (ground.nx - 1) * ground.step, z = ground.z0 + Math.floor(c / (ground.nx - 1)) * ground.step; lay(open(x, z), Math.round((x - s.x0) / s.step), Math.round((z - s.z0) / s.step), r); }
  leaves.forEach(draw);
  for (const t of tiles.values()) { if (!t.index.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(t.nor, 3)); g.setIndex(t.index); const m = new THREE.Mesh(g, material); m.receiveShadow = true; group.add(m); }
  return group;
}

const COVER = /* glsl */`
  {
    vec2 wob = (vec2(noise2(vW.xz * 1.7), noise2(vW.xz * 1.7 + 40.)) - .5), g = (vW.xz - coverPlace.xy) / coverPlace.z - .0;
    #define KIND(o) floor(texelFetch(cover, ivec2(floor(g)) + o, 0).r * 255. + .5)
    float hard = KIND(ivec2(0)); if (hard < 3.5 || hard == 9. || hard == 10.) g += wob * 1.6;
    vec2 f = fract(g); vec4 k4 = vec4(KIND(ivec2(0)), KIND(ivec2(1, 0)), KIND(ivec2(0, 1)), KIND(ivec2(1))), w4 = vec4((1. - f.x) * (1. - f.y), f.x * (1. - f.y), (1. - f.x) * f.y, f.x * f.y);
    float kind = 0., most = -1.; for (int i = 0; i < 4; i++) { float w = dot(w4, vec4(equal(k4, vec4(k4[i])))); if (w > most) { most = w; kind = k4[i]; } }
    if (kind > .5) {
      vec2 p = vW.xz, tp = mat2(.8, .6, -.6, .8) * p; float near = 1. - smoothstep(25., 110., dist), fine = noise2(tp * 31.) * .5 + noise2(tp * 11.) * .5, big = fbm(p * .13 + 3.); fine = mix(.5, fine, near);
      vec3 d1 = mix(vec3(1.), scan(2., 1.7), near); relief = vec3(0., 0., 1.);
      if (kind < 1.5) { float dry = smoothstep(.5, .78, fbm(p * .27 + 70.)); col = mix(vec3(.075, .125, .030), vec3(.115, .165, .050), blot) * (.6 + .8 * fine); col = mix(col, vec3(.21, .185, .09), dry * .4); col = mix(col, vec3(.2, .15, .1) * d1, smoothstep(.7, .76, fbm(p * .5 + 20.)) * .7); relief = bump(2., .9) * vec3(.6, .6, 1.); }
      else if (kind < 2.5) { float grown = smoothstep(.36, .6, fbm(p * .42 + 12.)); col = mix(mix(vec3(.40, .315, .215), vec3(.33, .25, .175), big), mix(vec3(.13, .145, .065), vec3(.20, .19, .10), fine), grown * .85) * d1 * (.72 + .56 * fine); relief = bump(2., 1.7); }
      else if (kind < 3.5) { col = mix(vec3(.17, .125, .085), vec3(.115, .10, .06), blot) * d1 * (.7 + .6 * fine); col = mix(col, vec3(.075, .105, .035), smoothstep(.52, .66, fbm(p * .8 + 5.)) * .8); relief = bump(2., 1.7); }
      else if (kind < 4.5) { col = mix(vec3(.235, .205, .175), vec3(.175, .145, .122), big) * (.55 + .9 * fine) * mix(vec3(1.), vec3(1.12, .92, .78), smoothstep(.55, .75, fbm(p * .2 + 31.))); relief = bump(2., .8); }
      else if (kind < 5.5) { col = vec3(.150, .150, .152) * (.86 + .28 * blot) * mix(vec3(1.), scan(0., 3.1), near * .8); col *= 1. - .2 * smoothstep(.56, .58, fbm(p * .11 + 8.)); }
      else if (kind < 6.5) { vec2 t = tp / .6; col = mix(vec3(.40, .385, .36), vec3(.35, .34, .325), hash21(floor(t))) * (.88 + .22 * blot) * mix(1., mix(.7, 1., joint(t, 1.2)), near); }
      else if (kind < 7.5) { col = mix(vec3(.37, .185, .145), vec3(.32, .165, .135), blot) * (.9 + .2 * fine); }
      else if (kind < 8.5) { col = mix(vec3(.30, .085, .075), vec3(.27, .085, .075), blot) * (.92 + .16 * fine); }
      else if (kind < 9.5) { col = mix(vec3(.50, .44, .365), vec3(.36, .30, .24), smoothstep(.3, .7, fbm(p * .9))) * (.6 + .7 * fine); relief = bump(1., 1.9); }
      else if (kind < 10.5) { float tracks = .5 + .5 * sin((p.x * .55 + p.y * .835) * 9. + fbm(p * .3) * 9.); col = mix(vec3(.60, .49, .355), vec3(.53, .43, .315), big) * (.93 + .1 * fine - .05 * tracks * near); }
      else if (kind < 11.5) { col = mix(vec3(.40, .385, .355), vec3(.33, .315, .29), blot) * (.88 + .24 * fine); }
      else if (kind < 12.5) { vec2 t = (mat2(.862, .507, -.507, .862) * p) / .4; col = mix(vec3(.62, .575, .50), vec3(.56, .52, .455), hash21(floor(t))) * (.92 + .16 * blot) * mix(1., mix(.78, 1., joint(t, 1.2)), near); }
      else { col = mix(vec3(.47, .43, .37), vec3(.39, .35, .29), blot) * d1 * (.85 + .3 * fine); }
      vec3 face = cross(dFdx(vW), dFdy(vW)); face = dot(face, face) > 1e-30 ? normalize(face) : vec3(0., 1., 0.); float wall = 1. - smoothstep(.5, .72, abs(face.y));
      col = mix(col, mix(vec3(.40, .335, .26), vec3(.29, .24, .18), fbm(vec2(p.x - p.y, vW.y * 2.) * .8)) * (.7 + .6 * fine), wall * step(kind, 9.5));
      col = mix(col, vec3(.35, .275, .185), (1. - smoothstep(.0, .75, vW.y)) * step(9.5, kind) * step(kind, 10.5));
    }
  }
  diffuseColor.rgb = col;`;
/** The skin of the terrain with a cover of its own: what is 'old' in the picture stays as it was. */
export function coverMaterial(terrain, kinds, s) {
  const first = terrain.userData.material.onBeforeCompile, m = new THREE.MeshLambertMaterial(), place = new THREE.Vector3(s.x0, s.z0, s.px);
  m.onBeforeCompile = (q, r) => {
    first.call(m, q, r); q.uniforms.cover = { value: kinds }; q.uniforms.coverPlace = { value: place };
    q.fragmentShader = q.fragmentShader.replace('#include <map_pars_fragment>', 'uniform sampler2D cover; uniform vec3 coverPlace;\n#include <map_pars_fragment>').replace('diffuseColor.rgb = col;', COVER);
  };
  return m;
}
