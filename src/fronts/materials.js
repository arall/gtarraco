import * as THREE from 'three';
import { NOISE } from '../city/ground.js';
import { stack } from '../city/surfaces.js';
import { MATERIALS, STONES, TURNED } from './core.js';
import { WIND, wind } from '../city/wind.js';

const SCANS = ['fine', 'rough', 'old', 'stone', 'rock', 'travertine', 'marble', 'granite', 'concrete', 'wood', 'oldwood', 'rust', 'metal', 'fabric'];
const PLAIN = 0, BLOCKS = 1, ROLLER = 2, LOUVRE = 3, LATH = 4, ROOF = 5, RUBBLE = 6;

// skin: scan, metres it spans, strength of its colour and of its bumps | roughness, metalness, weather, large soft variation
// cut:  form, width, height, joint (metres) | shift of every other row (1: any, 2: uneven courses), depth, bevel, unevenness of the edges (metres)
//       | difference between blocks, tilt of each, lightness of the joint, its greyness
const LOOKS = {
  stucco_smooth: ['fine', 1.6, 1.6, 1, 0.9, 0, 0.7, 0.16],
  stucco_rough: ['rough', 1.3, 1.5, 2.4, 0.96, 0, 0.9, 0.18],
  stucco_old: ['old', 2.2, 1.3, 1.9, 0.94, 0, 2.2, 0.5],
  ashlar: ['stone', 1.5, 1.1, 3, 0.86, 0, 1.4, 0.26, BLOCKS, 0.6, 0.3, 0.006, 0.5, 0.004, 0.006, 0.002, 0.26, 0.012, 0.5, 0.2],
  ashlar_rough: ['rock', 1.1, 1.7, 2.2, 0.95, 0, 1.7, 0.3, BLOCKS, 0.46, 0.27, 0.02, 0.42, 0.035, 0.06, 0.03, 0.56, 0.2, 0.48, 0.3],
  masonry_old: ['rock', 1.2, 1.5, 1.8, 0.95, 0, 1.1, 0.2, BLOCKS, 0.5, 0.31, 0.016, 2, 0.006, 0.02, 0.019, 0.8, 0.07, 1.02, 0.22],
  rubble: ['rock', 0.8, 1.9, 2.4, 0.95, 0, 0.9, 0.14, RUBBLE, 0.23, 0.185, 0.02, 0, 0.03, 0.035, 0.016, 0.5, 0.35, 0.74, 0.4],
  rusticated: ['stone', 1.5, 1.1, 3.5, 0.88, 0, 1.4, 0.24, BLOCKS, 0.72, 0.36, 0.022, 0.5, 0.03, 0.026, 0.001, 0.14, 0.01, 0.45, 0.1],
  travertine: ['travertine', 1.1, 1.3, 4, 0.55, 0, 0.6, 0.16, BLOCKS, 0.8, 0.5, 0.004, 0.5, 0.003, 0.002, 0, 0.13, 0.006, 0.4, 0.2],
  marble: ['marble', 1.6, 0.75, 1, 0.16, 0, 0.1, 0.05, BLOCKS, 0.9, 0.6, 0.003, 0, 0.002, 0.002, 0, 0.07, 0.005, 0.5, 0.2],
  granite: ['granite', 0.7, 0.75, 8, 0.72, 0, 0.45, 0.1, BLOCKS, 0.8, 0.5, 0.005, 0.5, 0.003, 0.003, 0, 0.1, 0.006, 0.45, 0.2],
  granite_polished: ['granite', 0.7, 0.9, 0, 0.1, 0, 0.05, 0.04, BLOCKS, 0.9, 0.6, 0.003, 0, 0.002, 0.002, 0, 0.06, 0.005, 0.6, 0.2],
  brick_red: ['stone', 0.7, 1.3, 7, 0.9, 0, 0.8, 0.14, BLOCKS, 0.25, 0.065, 0.01, 0.5, 0.005, 0.004, 0.003, 0.5, 0.03, 1.25, 0.75],
  brick_brown: ['stone', 0.7, 1.3, 7, 0.88, 0, 0.7, 0.14, BLOCKS, 0.25, 0.065, 0.01, 0.5, 0.005, 0.004, 0.003, 0.5, 0.03, 1.25, 0.7],
  brick_yellow: ['stone', 0.7, 1.2, 7, 0.9, 0, 0.7, 0.14, BLOCKS, 0.25, 0.065, 0.01, 0.5, 0.005, 0.004, 0.003, 0.45, 0.03, 0.66, 0.55],
  brick_thin: ['stone', 0.7, 1, 6, 0.85, 0, 0.6, 0.12, BLOCKS, 0.28, 0.056, 0.01, 0.5, 0.005, 0.003, 0.002, 0.85, 0.025, 0.55, 0.3],
  concrete: ['concrete', 3.1, 0.55, 0.5, 0.9, 0, 1.3, 0.2],
  concrete_board: ['concrete', 2.2, 1.5, 0.7, 0.9, 0, 1.2, 0.2, BLOCKS, 2.4, 0.13, 0.003, 1, 0.003, 0.004, 0.002, 0.2, 0.012, 0.65, 0.1],
  tile_ceramic: ['fine', 1.1, 0.8, 0.5, 0.12, 0, 0.12, 0.05, BLOCKS, 0.15, 0.15, 0.003, 0, 0.0016, 0.003, 0, 0.1, 0.02, 0.6, 0.7],
  tile_variegated: ['fine', 1.1, 0.8, 0.5, 0.12, 0, 0.12, 0.05, BLOCKS, 0.30, 0.15, 0.003, 0, 0.0016, 0.003, 0, 1.15, 0.02, 0.6, 0.7],
  tile_floral: ['fine', 0.9, 1, 0.5, 0.78, 0, 0.3, 0.1, PLAIN],
  tile_mosaic: ['fine', 0.9, 1, 0.5, 0.2, 0, 0.3, 0.1, BLOCKS, 0.025, 0.025, 0.0022, 0, 0.001, 0.0015, 0, 0.42, 0.05, 0.85, 0.7],
  panel: ['fine', 2, 0.5, 0.12, 0.36, 0.05, 0.12, 0.05],
  wood_varnished: ['wood', 0.8, 0.85, 1.5, 0.27, 0, 0, 0.12],
  wood_painted: ['oldwood', 0.9, 0.12, 0.22, 0.5, 0, 0.25, 0.1],
  wood_old: ['oldwood', 0.8, 0.95, 0.85, 0.9, 0, 0.5, 0.3],
  metal_painted: ['fine', 0.7, 0.4, 0.25, 0.4, 0, 0, 0.05],
  metal_brushed: ['metal', 0.5, 1.6, 1.2, 0.34, 0.65, 0, 0.05],
  metal_rust: ['rust', 1, 0.75, 1.6, 0.9, 0.05, 0.3, 0.3],
  slats_roller: ['fine', 0.9, 0.5, 0.2, 0.46, 0, 0.18, 0.06, ROLLER, 3, 0.05, 0.005],
  slats_wood: ['oldwood', 0.9, 0.3, 0.2, 0.6, 0, 0.3, 0.12, LOUVRE, 3, 0.045, 0.006],
  shutter_metal: ['metal', 0.8, 0.8, 0.5, 0.46, 0.06, 0.3, 0.1, LATH, 6, 0.08, 0.008],
  fabric: ['fabric', 0.42, 1, 0.8, 0.96, 0, 0, 0.12],
  roof_tile: ['old', 1.1, 1.2, 1.4, 0.93, 0, 0.3, 0.3, ROOF, 0.21, 0.36, 0.01, 0, 0, 0, 0, 0.5],
  plain: ['fine', 1.6, 0.4, 0.2, 0.75, 0, 0, 0.04],
};
const is = (...names) => `(${names.map((n) => `kind == ${MATERIALS.indexOf(n)}`).join(' || ')})`;
const row = (from) => ({ value: MATERIALS.map((n) => { const l = LOOKS[n] || LOOKS.plain; return new THREE.Vector4(...[0, 1, 2, 3].map((i) => (from + i ? l[from + i] ?? 0 : SCANS.indexOf(l[0])))); }) });

// Faces are wound either way; their normals are always right.
const TRUE_NORMAL = 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;';

/** What a street mirrors: pale sky, a row of houses twelve metres away, the paving. `spot` is along the wall and up from the street,
 *  `r` a direction to the right, up and out, `blur` how much it spreads over a metre. */
const STREET = /* glsl */`
  vec3 street(vec2 spot, vec3 r, float blur) {
    float t = 12. / max(r.z, .06), w = blur * t + .02;
    vec2 q = spot + r.xy * t;
    vec3 sky = mix(vec3(.86, .92, .97), vec3(.36, .55, .84), smoothstep(.0, .95, r.y));
    float n = floor(q.x / 8.5), own = hash21(vec2(n, 5.3)), top = 11. + 8. * hash21(vec2(n, 2.7)), few = 1. - smoothstep(.4, 2.2, w);
    top = mix(15., top, 1. - smoothstep(2., 9., w));
    vec3 house = mix(vec3(.40, .33, .25), mix(vec3(.46, .34, .22), vec3(.40, .38, .36), own), few);
    vec2 pane = vec2(abs(fract(q.x / 2.83) - .5) * 2.83, abs(fract(q.y / 3.2) - .55) * 3.2);
    float dark = (1. - smoothstep(.5 - w, .5 + w, pane.x)) * (1. - smoothstep(.95 - w, .95 + w, pane.y));
    house *= 1. - .62 * mix(.21, dark, few);
    house *= 1. - .3 * few * (1. - smoothstep(.08, .1 + w, abs(fract(q.y / 3.2) - .02) * 3.2));
    vec3 c = mix(house, sky, smoothstep(top - w, top + w, q.y));
    return mix(vec3(.23, .21, .19), c, smoothstep(-.3 - w, .3 + w, q.y));
  }`;

const LINES = /* glsl */`
  /** Share of a stretch f around x that is covered by lines of width w on the whole numbers: exact, so it fades to the mean far away. */
  float lines(float x, float w, float f) {
    f = max(f, 1e-4); float a = x + (w - f) * .5, b = a + f;
    return mix((floor(b) * w + min(fract(b), w) - floor(a) * w - min(fract(a), w)) / f, w, smoothstep(.35, .8, f));
  }`;

/** The paint that is seen as `tint` in full sun: the ACES curve of three.js backwards, less the gloss, over the light of a sunny wall. */
const SEEN = /* glsl */`
  vec3 seen(vec3 tint) {
    vec3 y = clamp(mat3(.64304, .05927, .00596, .31119, .93144, .06393, .04578, .00929, .93012) * tint, 1e-4, .9);
    vec3 a = 1. - .983729 * y, b = .0245786 - .432951 * y, c = -.000090537 - .238081 * y, v = (sqrt(b * b - 4. * a * c) - b) / (2. * a);
    v = mat3(1.76474, -.14703, -.03634, -.67578, 1.16025, -.16244, -.08896, -.01322, 1.19877) * v / 1.75;
    return clamp((v - .012) / vec3(1.5, 1.4, 1.24), tint * .12, vec3(.95));
  }`;

const SURFACE = /* glsl */`
  precision highp sampler2DArray;
  uniform sampler2DArray detail, bumps;
  uniform vec4 skins[${MATERIALS.length}], wears[${MATERIALS.length}], cuts[${MATERIALS.length}], edges[${MATERIALS.length}], blocks[${MATERIALS.length}];
  varying vec2 vAt, vDrip; varying float vUp; flat varying vec3 vTint; flat varying float vLayer;
  vec4 cut, edge; float craggy = 0.;
  float soft(vec2 p) { return (noise2(p) * 4. + noise2(p * 2.07 + 17.) * 2. + noise2(p * 4.3 + 31.)) / 7.; }

  float shift(float r) { return edge.x > .9 ? hash21(vec2(r, 3.7)) : edge.x * mod(r, 2.); }

  /** Place in the pattern of blocks: whole numbers are the joints. */
  vec2 lay(vec2 p) {
    vec2 u = p / cut.yz;
    u.x += shift(floor(u.y));
    return u;
  }

  /** Stones of all sizes, each cell with its own weight: xy points to the nearest joint, z is how far it is (metres); \`cell\` names the stone. */
  vec3 stones(vec2 p, out vec2 cell) {
    vec2 u = p / cut.yz, i = floor(u), a = vec2(9.), b = vec2(9.); float da = 1e3, db = 1e3;
    for (int k = 0; k < 9; k++) {
      vec2 c = i + vec2(k % 3 - 1, k / 3 - 1), q = (c + .08 + .84 * vec2(hash21(c + 5.3), hash21(c + 41.9)) - u) * cut.yz;
      float d = dot(q, q) - .24 * cut.y * cut.z * hash21(c + 77.7);
      if (d < da) { db = da; b = a; da = d; a = q; cell = c; } else if (d < db) { db = d; b = q; }
    }
    vec2 n = b - a; float l = length(n) + 1e-5;
    return vec3(n / l, (db - da) / (2. * l));
  }

  /** Broken stones, wider than high, in rows that are hardly rows: every row is shifted by itself, so that nothing stands in columns. */
  vec3 broken(vec2 p, float squat, out vec2 cell) {
    p.y += .05 * (noise2(p * vec2(1.3, .9) + 11.) - .5);
    vec2 size = cut.yz * vec2(1., 1. / squat), u = p / size, a = vec2(9.), b = vec2(9.); float r0 = floor(u.y), da = 1e3, db = 1e3;
    for (int j = -2; j < 3; j++) {
      float r = r0 + float(j), s = hash21(vec2(r, 13.7)) * 7., wide = .75 + .6 * hash21(vec2(r, 29.1)), i = floor(u.x / wide + s);
      for (int k = -1; k < 2; k++) {
        vec2 c = vec2(i + float(k), r), h = vec2(hash21(c + 5.3), hash21(c + 41.9)), q = (vec2((c.x + .1 + .8 * h.x - s) * wide, r + .12 + .76 * h.y) - u) * size * vec2(1., squat);
        float d = dot(q, q) - .30 * size.x * size.x * wide * hash21(c + 77.7);
        if (d < da) { db = da; b = a; da = d; a = q; cell = c; } else if (d < db) { db = d; b = q; }
      }
    }
    vec2 n = b - a; float l = length(n) + 1e-5; n /= l;
    float to = (db - da) / (2. * l), k = length(n * vec2(1., squat));   // back from the stretched picture to metres on the wall
    return vec3(normalize(n * vec2(1., squat)), to / k);
  }

  /** Old masonry: bands that wander, each cut every few metres into two to four courses of its own, with stones long and short, some mended
   *  with small ones or with brick (\`mend\` .5, 1). As \`stones\`: the way to the nearest joint, and how far it is. */
  vec3 courses(vec2 p, out vec2 cell, out float mend) {
    p += vec2(.12, .20) * (vec2(noise2(p * vec2(.9, 1.3) + 5.), noise2(p * vec2(.55, .8) + 23.)) - .5);
    float v = p.y / .92, b = floor(v), h = p.x / 2.3 + 7. * hash21(vec2(b, 3.7)), k = floor(h); v -= b; h -= k;
    vec2 id = vec2(k, b), many, size, q;
    many.y = 2. + floor(2.99 * hash21(id + 11.3)); float a = (hash21(id + 19.1) - .5) * 1.1;
    q.y = (v + a * v * (1. - v)) * many.y; size.y = .92 / (many.y * (1. + a * (1. - 2. * v)));
    float r = floor(q.y);
    many.x = 3. + floor(3.99 * hash21(id + r * 3.1 + 31.7)); a = (hash21(id + r * 5.3 + 43.1) - .5) * 1.5;
    q.x = (h + a * h * (1. - h)) * many.x; size.x = 2.3 / (many.x * (1. + a * (1. - 2. * h)));
    cell = floor(q) + id * vec2(17., 13.); q = fract(q); mend = 0.;
    float odd = hash21(cell + 61.7);
    if (odd < .085) {
      mend = odd < .022 ? 1. : .5;
      vec2 part = max(floor(vec2(2.3, .92) / many / (mend > .7 ? vec2(.24, .062) : vec2(.19, .15))), 1.);
      q *= part; size /= part; q.x += mend > .7 ? .5 * mod(floor(q.y), 2.) : 0.; cell += floor(q) * vec2(.31, .23) + .1; q = fract(q);
    }
    vec2 way = sign(q - .5); q = (.5 - abs(q - .5)) * size;
    float worn = min(.015 + .06 * hash21(cell + 5.9), .3 * min(size.x, size.y));
    return vec3(q.x < q.y ? vec2(way.x, 0.) : vec2(0., way.y), worn - length(max(worn - q, 0.)) + max(min(q.x, q.y) - worn, 0.));
  }

  /** The colour of a stone as a share of the mean: grey brown, honey or pink, light or dark. */
  vec3 quarry(vec3 own) {
    vec3 c = mix(vec3(.93, .98, 1.12), vec3(1.10, 1., .78), smoothstep(.15, .75, own.y));
    return mix(c, vec3(1.07, .95, .91), smoothstep(.80, .88, own.z)) * (.68 + .60 * own.x);
  }

  /** What the kiln made of a brick, as a share of the mean of all: buff, orange or brown, a few nearly black. */
  vec3 burnt(vec2 cell) {
    float which = hash21(cell + 7.1), tone = hash21(cell + 31.7);
    vec3 c = mix(vec3(1.18, 1.36, 1.42), vec3(1.10, .84, .68), smoothstep(.30, .52, which));
    c = mix(c, vec3(.68, .62, .60), smoothstep(.74, .82, which));
    return c * (.86 + .28 * tone) * (tone > .94 ? .55 : 1.02);
  }

  /** Tone and hue, about 0, of patches of \`size\` bricks, as the mean over the stretch f around u. */
  vec2 patches(vec2 u, vec2 f, vec2 size) {
    u /= size; f /= size; vec2 low = u - f * .5; float r0 = floor(low.y), up = clamp((r0 + 1. - low.y) / f.y, 0., 1.);
    vec2 a = low.x + vec2(hash21(vec2(r0, size.y)), hash21(vec2(r0 + 1., size.y))), i = floor(a), k = clamp((i + 1. - a) / f.x, 0., 1.);
    vec2 c00 = vec2(i.x, r0) + size * 7., c01 = vec2(i.y, r0 + 1.) + size * 7., e = vec2(1., 0.);
    vec2 t0 = mix(vec2(hash21(c00 + e), hash21(c00 + e + 47.)), vec2(hash21(c00), hash21(c00 + 47.)), k.x);
    vec2 t1 = mix(vec2(hash21(c01 + e), hash21(c01 + e + 47.)), vec2(hash21(c01), hash21(c01 + 47.)), k.y);
    return mix(t1, t0, up) - .5;
  }

  /** Height in metres of the drawn relief. */
  float relief(vec2 p) {
    vec2 u = p / cut.yz; int form = int(cut.x);
    if (form == ${BLOCKS}) {
      u = lay(p);
      vec2 q = (.5 - abs(fract(u) - .5)) * cut.yz - cut.w * .5;
      float high = edge.y * smoothstep(0., edge.z, min(q.x, q.y));
      if (craggy > 0.) high += craggy * edge.y * (1.1 * noise2(p * 9.) + .6 * noise2(p * 23. + 5.)) * smoothstep(0., .03, min(q.x, q.y));   // rock-faced
      return high;
    }
    float y = fract(u.y);
    if (form == ${ROLLER}) return .024 * y * (1. - y) + .003 * smoothstep(0., .1, min(y, 1. - y));
    if (form == ${LOUVRE}) return .024 * (1. - y);
    if (form == ${LATH}) return .013 * smoothstep(0., .3, y) * (1. - smoothstep(.62, .98, y));
    return .055 * abs(sin(3.14159 * u.x)) + .02 * (1. - y);
  }`;

const PAINT = /* glsl */`
  float mark = floor((vLayer + .01) / ${STONES}.), layer = vLayer - mark * ${STONES}., squat = 1.;   // mark: size and shape of the stones of rubble
  bool turn = layer > ${TURNED - 1}.5;
  float given = fract(layer + .01) - .01;   // a skin's own wear, 0 to 1, comes as .05 + .9 * wear
  int kind = int(layer + .01) - (turn ? ${TURNED} : 0), form = int(cuts[kind].x);
  vec4 look = skins[kind], wear = wears[kind], block = blocks[kind];
  cut = cuts[kind]; edge = edges[kind];
  if (mark > .5) {
    float size = mod(mark - 1., 3.), shape = floor((mark - 1.) / 3.);
    cut.yz *= size < .5 ? .66 : size < 1.5 ? 1. : 1.5;
    if (shape > .5) { squat = shape < 1.5 ? 2.1 : 1.35; cut.yz *= shape < 1.5 ? vec2(1.02, 1.) : vec2(1.); cut.w = shape < 1.5 ? .025 : .019; edge.y = shape < 1.5 ? .010 : .016; edge.z = .012; edge.w = .009; }   // broken stones, nearly flush in their mortar; rough ones stand out of it
  }
  bool upright = abs(vUp) < .7;
  vec2 p = vAt, px = fwidth(vAt) + 1e-5, whose = vTint.xy * 40. + vTint.z * 13.;
  vec2 dx = dFdx(vAt) / look.y, dy = dFdy(vAt) / look.y;
  float pixel = max(px.x, px.y), gap = 0., fine = 1., rough = wear.x;
  vec3 paint = vTint, own = vec3(.5), stone = vec3(0.); vec2 lean = vec2(0.), cell = vec2(0.);
  float grey = dot(vTint, vec3(.2126, .7152, .0722));

  bool old = edge.x > 1.5; float lime = 0., lost = 0., mend = 0.;
  if (old) {
    if (pixel < .02) p += (vec2(noise2(p * 27.), noise2(p * 27. + 9.)) - .5) * edge.w * 1.6;
    stone = courses(p, cell, mend);
    fine = 1. - smoothstep(.07, .22, pixel);
    own = vec3(hash21(cell + 7.1), hash21(cell + 31.7), hash21(cell + 53.3));
    // The mortar is smeared over the edges in one place and washed out in another.
    float state = noise2(p * 1.5 + whose + 150.) * .7 + noise2(p * 4.1 + 60.) * .3;
    lost = 1. - smoothstep(.36, .46, state);
    lime = cut.w * (.28 + 1.5 * smoothstep(.50, .70, state)) + (noise2(p * 15.) - .5) * .016 * smoothstep(.4, .6, state);
    gap = mix(.10, 1. - smoothstep(-.5, .5, (stone.z - lime) / max(pixel * 1.4, .005)), 1. - smoothstep(.04, .13, pixel));
    vec3 joint = mix(vTint, vec3(1.04, 1., .92) * grey, block.w) * block.z * (1. - .55 * lost);
    vec3 tone = mend > .7 ? vec3(1.02, .72, .56) * (.7 + .5 * own.x) : quarry(own);
    vec3 body = vTint * mix(vec3(1.), tone, block.x * fine * smoothstep(0., 1.3, stone.z / pixel));   // at its edge a stone gives way to the mean
    if (own.z < .2) {   // eaten away by the salt
      float pit = smoothstep(.50, .78, noise2(p * vec2(21., 27.) + own.xy * 30.)) * smoothstep(0., .05, stone.z - lime) * (1. - smoothstep(.004, .013, pixel));
      body *= 1. - .42 * pit;
    }
    paint = mix(body, joint, gap);
    lean = (own.yz - .5) * block.y * fine * (1. - gap);
  } else if (form == ${BLOCKS}) {
    if (edge.w > 0. && pixel < .02) p += (vec2(noise2(p * 34.), noise2(p * 34. + 9.)) - .5) * edge.w;
    vec2 u = lay(p), f = px / cut.yz, j = cut.w / cut.yz;
    bool brick = cut.z < .1 && cut.y > .2;
    cell = floor(u);
    fine = 1. - smoothstep(.12, .48, max(f.x, f.y));
    own = mix(own, vec3(hash21(cell + 7.1), hash21(cell + 31.7), hash21(cell + 53.3)), fine);
    float gx = mix(lines(u.x, j.x, f.x), j.x, edge.x > 0. ? smoothstep(.15, .55, f.y) : 0.), gy = mix(lines(u.y, j.y, f.y), j.y, smoothstep(.25, .6, f.y));
    gap = gx + gy - gx * gy;
    float share = j.x + j.y - j.x * j.y;
    vec3 joint = mix(vTint, vec3(1.04, 1., .92) * grey, block.w) * block.z;
    vec3 body = max((vTint - share * joint) / (1. - share), vTint * .55);
    if (brick) {
      // Keep the bed joints readable when a course spans two or three pixels.
      // Compensate for the footprint filter around the mean, then fade before aliasing.
      float courses = smoothstep(.17, .38, f.y) * (1. - smoothstep(.43, .65, f.y));
      gap = clamp(gap + (gy - j.y) * courses * 1.45 * (1. - gx), 0., 1.);
      // The mean of the bricks a pixel covers, across and up; before courses run together into streaks it gives way to an even grain.
      vec2 low = u - f * .5, part = clamp((floor(low) + 1. - low) / f, 0., 1.); float r0 = floor(low.y), r1 = r0 + 1.;
      float x0 = low.x - shift(cell.y), a0 = x0 + shift(r0), a1 = x0 + shift(r1);
      vec2 over = clamp((floor(vec2(a0, a1)) + 1. - vec2(a0, a1)) / f.x, 0., 1.);
      vec3 mixed = mix(mix(burnt(vec2(floor(a1) + 1., r1)), burnt(vec2(floor(a1), r1)), over.y), mix(burnt(vec2(floor(a0) + 1., r0)), burnt(vec2(floor(a0), r0)), over.x), part.y);
      float lod = max(log2(pixel / .012), 0.), k = .03 * exp2(floor(lod)), seen1 = 1. - smoothstep(.38, .80, f.y);
      float dust = mix(noise2(p / k), noise2(p / k * .5 + 9.), fract(lod)) - .5, batch = noise2(p * .8 + whose) - .5;   // as wide as it is high
      body *= mix(vec3(1.), mixed, block.x * seen1) * (1. + dust * .3 * (1. - seen1) + batch * .08);
      if (seen1 < 1.) {   // from single bricks to patches of 2 by 3, and on to 4 by 6
        vec2 patch1 = patches(p / cut.yz, f, vec2(2., 3.)) * (1. - smoothstep(.9, 1.8, f.y)) + patches(p / cut.yz, f, vec2(4., 6.)) * .4 * smoothstep(.5, 1.2, f.y) * (1. - smoothstep(2., 4., f.y));
        body *= 1. + (1. - seen1) * block.x * (patch1.x * .5 + patch1.y * vec3(.18, -.18 * .5, -.18));
        // The courses go on as a faint banding while one is wider than a pixel.
        float low1 = u.y - f.y * .5 + .15, high1 = low1 + f.y, bed = (floor(high1) * .3 + min(fract(high1), .3) - floor(low1) * .3 - min(fract(low1), .3)) / f.y - .3;
        body *= 1. - 1.3 * block.x * bed * (1. - seen1) * (1. - smoothstep(.55, .83, f.y));
      }
    } else {
      body *= 1. + (own.x - .5) * block.x * vec3(1., 1.06, 1.1);
      if (edge.w > .02) body *= mix(vec3(1.), quarry(vec3(.5, own.yz)), .5 * fine);   // rock-faced stone from more than one bed
      else body *= 1. + (own.y - .5) * block.x * .3 * vec3(1., 0., -1.2);
    }
    paint = mix(body, joint, gap);
    lean = (own.yz - .5) * block.y * fine;
    if (cut.y > 2.) paint *= 1. + (noise2(p * vec2(3., 160.) + own.x * 9.) - .5) * .22 * (1. - smoothstep(.002, .006, px.y));   // grain left by the boards
  } else if (form == ${RUBBLE}) {
    if (pixel < .02) p += (vec2(noise2(p * 21.), noise2(p * 21. + 9.)) - .5) * edge.w * 2.;
    if (squat > 1.1) stone = broken(p, squat, cell); else stone = stones(p, cell);
    fine = 1. - smoothstep(.10, .40, pixel * squat / cut.z);
    own = mix(own, vec3(hash21(cell + 7.1), hash21(cell + 31.7), hash21(cell + 53.3)), fine);
    float half_ = cut.w * (.35 + .5 * noise2(p * 3.));   // the lime is wide here and thin there
    gap = mix(.13, 1. - smoothstep(-.5, .5, (stone.z - half_) / max(pixel * 1.5, .006)), 1. - smoothstep(.15, .5, pixel * squat / cut.z));
    vec3 joint = mix(vTint, vec3(1.05, 1., .90) * grey, block.w) * block.z;
    vec3 body = vTint * 1.24 * (1. + (own.x - .5) * block.x);
    body = mix(body, mix(vec3(dot(body, vec3(.2126, .7152, .0722))), body * vec3(1.04, .99, .91), step(.66, own.y)), .7 * abs(own.y - .55) * 1.8);   // most are grey, some ochre
    body *= 1. + (noise2(p * 13. + own.xy * 30.) - .5) * .5 * fine;   // broken faces, not sawn ones
    if (squat > 1.1) { joint = mix(vTint, vec3(1.05, 1., .90) * grey, .18) * (squat > 1.7 ? .84 : .66) * (1. - .22 * clamp(given, 0., 1.)); body = vTint * mix(vec3(1.), quarry(own), .75 * fine) * (1. + (noise2(p * 13. + own.xy * 30.) - .5) * .35 * fine); }
    paint = mix(body, joint, gap);
    lean = (own.yz - .5) * block.y * fine * (squat > 1.1 ? .5 : 1.);
  } else if (form > ${BLOCKS}) {
    float v = p.y / cut.z, f = px.y / cut.z, y = fract(v), n = floor(v);
    fine = 1. - smoothstep(.14, .38, f);   // gone before a slat is finer than two or three pixels
    own.x = mix(.5, hash21(vec2(n, 4.1)), fine);
    paint *= 1. + (own.x - .5) * .07;
    if (form == ${ROLLER}) paint *= (1. - .62 * mix(.13, lines(v, .13, f), fine)) / (1. - .62 * .13);
    if (form == ${LOUVRE}) paint *= mix(1., (1. - .72 * smoothstep(.5, .95, y)) / .8, fine);
    if (form == ${LATH}) paint *= (1. - .42 * mix(.16, lines(v, .16, f), fine)) / (1. - .42 * .16);
    if (form == ${ROOF}) {
      float k = p.x / cut.y, g = px.x / cut.y, near = 1. - smoothstep(.2, .7, max(f, g)), one = hash21(vec2(floor(k), n) + 11.);
      paint *= 1. + (one - .5) * block.x * near * vec3(.8, 1., 1.1);
      paint *= mix(1., (.35 + .65 * smoothstep(0., .6, abs(sin(3.14159 * k)))) / .84, 1. - smoothstep(.2, .7, g));
      paint *= (1. - .5 * lines(v, .07, f)) / .965;
      own.x = one;
    }
  }

  // The scan. Every block is cut from its own place; elsewhere two places melt into each other, so that no tile repeats.
  vec2 s = p, off = vec2(0.), off2 = vec2(0.); float melt = 0.;
  bool turned = form == ${LOUVRE} || turn && form <= ${BLOCKS};   // on slats and laths the grain always lies
  if (turned) { s = p.yx; dx = dx.yx; dy = dy.yx; }
  s /= look.y;
  if (form == ${RUBBLE} || form == ${BLOCKS} && cut.y > .2 && cut.y < 2.) off = floor(vec2(hash21(cell + 71.), own.y) * 64.) / 64.;
  else if (form != ${BLOCKS} || cut.y > 2.) {
    float l = noise2(vAt * vec2(1.1, .8) / look.y + whose) * 6., i = floor(l);
    off = sin(vec2(3., 7.) * i + whose); off2 = sin(vec2(3., 7.) * (i + 1.) + whose); melt = smoothstep(.25, .75, l - i);
  }
  vec3 scan = textureGrad(detail, vec3(s + off, look.x), dx, dy).rgb, bump = textureGrad(bumps, vec3(s + off, look.x), dx, dy).rgb;
  if (melt > 0.) {
    scan = mix(scan, textureGrad(detail, vec3(s + off2, look.x), dx, dy).rgb, melt);
    bump = mix(bump, textureGrad(bumps, vec3(s + off2, look.x), dx, dy).rgb, melt);
  }
  vec3 grain = scan * 2. - 1.;
  if (form == ${BLOCKS} && cut.z < .1) grain *= .15 + .85 * fine;   // small bricks, each from another place, would glitter from afar
  if (kind == ${MATERIALS.indexOf('marble')}) grain *= mix(-3.2, 1., smoothstep(.02, .11, grey));   // dark marble has light veins
  paint *= max(1. + grain * look.z * (1. - .6 * gap), .04);
  if (kind == ${MATERIALS.indexOf('tile_floral')}) {
    vec2 q = abs(fract(vAt / .29) - .5);
    vec2 fold = vec2(max(q.x, q.y), min(q.x, q.y));
    float petal = length(fold - vec2(.19, 0.)) - .105;
    float border = abs(max(fold.x, .707107 * (fold.x + fold.y)) - .39) - .029;
    float ink = min(border, min(petal, length(q) - .056));
    float aa = clamp(.5 * pixel / .29, .001, .12);
    float mask = mix(1. - smoothstep(-aa, aa, ink), .30, smoothstep(.022, .063, pixel));
    paint *= 1. + .65 * (.30 - mask);
  }
  rough += (bump.z - .5) * .7;
  vec2 slope = (bump.xy * 2. - 1.) * look.w;
  if (form == ${RUBBLE} || old) slope *= 1. - .75 * smoothstep(.003, .014, pixel);   // broken faces glitter before the stones are small
  if (turned) slope = slope.yx;
  if (kind == ${MATERIALS.indexOf('travertine')}) {   // its small lying holes
    float pit = smoothstep(.66, .9, noise2((turned ? p.yx : p) * vec2(75., 310.) + own.x * 40.)) * smoothstep(.4, .75, noise2((turned ? p.yx : p) * vec2(3., 11.) + own.y * 20.)) * (1. - smoothstep(.0012, .004, pixel));
    paint *= 1. - .55 * pit; rough += .3 * pit;
  }
  if (kind == ${MATERIALS.indexOf('concrete')}) {   // cloudy, with the pores of the casting
    vec2 g = vAt * 26., i = floor(g), at0 = vec2(hash21(i), hash21(i + 9.)) * .6 + .2; float size = hash21(i + 21.);
    float pore = step(.86, size) * (1. - smoothstep(.05, .16, length(fract(g) - at0) / (size * 6. - 4.6))) * (1. - smoothstep(.002, .008, pixel));
    paint *= (1. - .5 * pore) * (1. + (soft(vAt * vec2(1.7, 1.2) + whose + 60.) - .5) * .28 + (noise2(vAt * 210.) - .5) * .14 * (1. - smoothstep(.001, .004, pixel)));
  }
  float render = 0.;
  if (old) {
    // Remains of render: thin, ragged, longest in the joints, and the stone shows through.
    float r = soft(p * 1.1 + whose + 200.) + (soft(p * 7.) - .5) * .34 + (noise2(p * 37.) - .5) * .10 * (1. - smoothstep(.008, .03, pixel)) + .07 * (1. - smoothstep(0., .07, stone.z));
    render = smoothstep(.70, .84, r) * .62;
    paint = mix(paint, mix(vTint, vec3(1.03, 1., .95) * grey, .4) * (.92 + .3 * (scan.g - .5) + .2 * (noise2(p * 5.) - .5)), render);
    gap *= 1. - render;
    // Broad soft stains that heed neither stone nor course: dark veils, ochre runs, damp at the foot.
    float dirt = min(given > .02 ? (given - .05) / .9 * 1.8 : .8, 1.4), veil = soft(vAt * vec2(.55, .42) + whose + 260.), run = noise2(vec2(vAt.x * 1.7, vAt.y * .33) + whose + 330.) * .65 + noise2(vec2(vAt.x * 5.3, vAt.y * .7) + whose) * .35;
    paint *= mix(vec3(1.), vec3(.60, .57, .55), smoothstep(.46, .78, veil) * dirt * .75) * (1. + .17 * dirt * (1. - smoothstep(.22, .5, veil)));
    paint *= mix(vec3(1.), vec3(1.08, .88, .60), smoothstep(.52, .74, run) * dirt * .55);
    if (upright) {
      float damp = 1. - smoothstep(.25, .5 + 2.2 * noise2(vec2(vAt.x * .8, 7.) + whose), vAt.y + (veil - .5) * .8);
      paint = mix(paint, vec3(dot(paint, vec3(.3, .6, .1))) * vec3(.78, .77, .74), damp * dirt * .45);
    }
    // The black crust of centuries, on walls said to be very dirty: thickest under ledges, stone by stone, ragged at the rim.
    float crust = smoothstep(.68, 1., (given - .05) / .9);
    if (crust > 0.) {
      float under = vDrip.y > 0. ? vDrip.y * exp(-max(vDrip.x, 0.) * .8) * .16 : 0.;
      float c = soft(vAt * vec2(.42, .5) + whose + 300.) + under + (own.z - .5) * .30 * fine + (soft(vAt * vec2(7., 5.) + 3. * bump.xy) - .5) * .34;
      crust = smoothstep(.67 - .20 * crust, .80 - .20 * crust, c) * (1. - render) * (1. - .6 * gap);   // the joints stay paler
      paint = mix(paint, vec3(.020, .019, .018) + paint * .08, crust * .94);
    }
  }
  rough = mix(rough, .92, gap);
  if (cut.x > 0.) {
    craggy = edge.w > .02 ? 1. - smoothstep(.012, .045, pixel) : 0.;
    vec2 e = max(px * .5, vec2(.0006)), hx = vec2(e.x, 0.), hy = vec2(0., e.y);
    vec2 rise2;
    if (form == ${RUBBLE}) {   // rounded off towards the joint
      float in0 = clamp((stone.z - cut.w * .3) / edge.z, 0., 1.);
      rise2 = -stone.xy * edge.y / edge.z * 1.6 * (1. - in0) * smoothstep(-.5, 1., (stone.z - cut.w * .3) / max(pixel, .004)) * (1. - smoothstep(.008, .03, pixel));
      paint *= mix(.93, .81 + .20 * smoothstep(0., .9, in0), fine * (1. - .6 * smoothstep(.006, .02, pixel)));
    } else if (old) {   // the edge is worn round where the mortar is gone
      float in0 = clamp((stone.z - lime) / edge.z, 0., 1.), near = 1. - smoothstep(.004, .018, pixel);
      rise2 = -stone.xy * (edge.y + .014 * lost) / edge.z * 1.5 * (1. - in0) * smoothstep(-.5, 1., (stone.z - lime) / max(pixel, .004)) * near;
      paint *= 1. - (.06 + .26 * lost) * (1. - in0) * mix(.35, 1., near);
    } else rise2 = vec2(relief(p + hx) - relief(p - hx), relief(p + hy) - relief(p - hy)) / (2. * e);
    if (render > 0.) { rise2 *= 1. - render * .85; lean *= 1. - render; }
    if (edge.w > .02) paint *= mix(mix(.88, .62 + .30 * relief(p) / edge.y, craggy), 1., render);   // light does not reach into the hollows
    if (form == ${LOUVRE}) slope.y += .17 * (1. - fine);   // from afar the slats still look up
    slope = slope * (1. - .5 * gap) - clamp(rise2, -1.6, 1.6) * (form > ${BLOCKS} && form < ${ROOF} ? vec2(fine) : 1. - smoothstep(vec2(.12), vec2(.4), px / cut.yz)) + lean;
  }

  // Large soft variation; old walls are also washed in streaks and splashed at the foot.
  float blot = soft(vAt * .6 + whose), worn = given > .02 ? clamp((given - .05) / .9, 0., 1.) * 2.6 : wear.z;
  paint *= 1. + (blot - .5) * 1.6 * wear.w;
  if (worn > 0.) {
    float cloud = soft(vAt * 2.3 + whose + 40.);
    paint = mix(paint, vec3(grey) * 1.12, clamp((cloud - .35) * .3 * worn, 0., .35));   // faded
    if (upright) {
      float streak = soft(vec2(vAt.x * 5.5, vAt.y * .35) + whose + 80.) * .65 + noise2(vec2(vAt.x * 21., vAt.y * .8) + whose) * .35;
      streak = smoothstep(.46, .82, streak) * smoothstep(.28, .7, soft(vAt * vec2(.45, .22) + whose + 5.));
      bool poured = kind == ${MATERIALS.indexOf('concrete')} || kind == ${MATERIALS.indexOf('concrete_board')};   // rain leaves concrete grey, in wide soft runs
      if (poured) streak = streak * .35 + .5 * smoothstep(.45, .85, soft(vec2(vAt.x * 1.9, vAt.y * .16) + whose + 80.));
      // Where the ledges are known (99, 0 says there is none here; 0, 0 that nobody told) chance has less to say.
      bool wall = kind <= ${MATERIALS.indexOf('concrete_board')} || ${is('rubble', 'masonry_old')}, told = wall && (vDrip.y > 0. || vDrip.x > 50.);
      float chance = told ? .45 : 1.;
      streak *= chance;
      paint *= mix(vec3(1.), poured ? vec3(.60, .62, .64) : vec3(.52, .49, .45), min(streak * worn * .55, .8));
      // Soot settles in broad veils where the rain does not reach.
      float soot = smoothstep(.45, .8, soft(vAt * vec2(.8, .33) + whose + 120.)) * max(worn - .8, 0.) * chance;
      paint *= mix(vec3(1.), vec3(.55, .52, .49), min(soot * .5, .6)) * (1. + .05 * worn);
      if (wall && vDrip.y > 0. && vDrip.x > -.02) {
        float below = max(vDrip.x, 0.), much = vDrip.y * min(worn, 2.6);
        // Right under the ledge it stays dry and black, with a ragged lower edge.
        float deep = .10 + .30 * soft(vec2(vAt.x * 2.6, 3.) + whose), dry = 1. - smoothstep(deep * .35, deep * 1.25, below + (cloud - .5) * .12);
        paint *= mix(vec3(1.), vec3(.42, .40, .38), min(dry * much * .36, .72));
        // Below it the water runs down, each run as long as it likes.
        float wander = vAt.x + .02 * noise2(vec2(vAt.x * 3., vAt.y * 1.3) + whose);
        float thick = noise2(vec2(wander * 7., 1.) + whose), thin = noise2(vec2(wander * 29., 5.) + whose), far = 1. + 2. * noise2(vec2(wander * 4.3, 9.) + whose);
        float seen1 = 1. - smoothstep(.01, .035, px.x), run = smoothstep(.42, .95, thick * .62 + mix(.5, thin, seen1) * .38);
        run *= smoothstep(.0, .25, below) * (1. - smoothstep(far * .25, far, below)) * (.7 + .6 * cloud);
        paint *= mix(vec3(1.), poured ? vec3(.50, .51, .52) : vec3(.46, .43, .39), min(run * much * .62, .75));
        if (poured) {   // lime washed out of the concrete
          float lime = smoothstep(.80, .93, noise2(vec2(wander * 17., 13.) + whose)) * smoothstep(.05, .3, below) * (1. - smoothstep(far * .3, far * .8, below)) * seen1;
          paint = mix(paint, vec3(grey * 1.25 + .06), min(lime * much * .4, .5));
        }
        rough += (dry + run) * .05;
      }
      float foot = max(vAt.y, 0.), splash = exp(-foot / (.10 + .5 * cloud * cloud)) * .55 + exp(-foot / 1.1) * .16 * blot;
      paint = mix(paint, paint * vec3(.42, .38, .33) + vec3(.008, .007, .005), clamp(splash * min(worn, 1.3), 0., .8));
      rough += streak * .1;
    } else if (vUp > .7) paint *= 1. - .13 * min(worn, 1.);   // dust lies on ledges
    else paint *= 1. - .16 * min(worn, 2.) * (.5 + cloud);   // and soot hangs under them
  }
  // The sun of the game is warm and joints and hollows take light away: these are brought back to their tint.
  if (old) paint *= vec3(1.15, 1.17, 1.13);
  bool blind = ${is('slats_roller', 'slats_wood', 'shutter_metal', 'fabric', 'wood_painted')};
  bool baked = ${is('brick_red', 'brick_brown', 'brick_yellow', 'brick_thin')};
  if (${is('rubble')}) paint *= squat > 1.1 ? vec3(1.12, 1.10, 1.06) : vec3(1.21, 1.21, 1.18);
  paint *= 1. + .5 * wear.y;   // a metal shows only what it mirrors, and the street is darker than the light on it
  diffuseColor.rgb = paint;`;

/** All of MATERIALS in one. `at` is metres along the surface and above the pavement, `tint` its mean colour, `layer` its place in the list. */
function solidMaterial(detail, bumps) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { time: wind.time, detail: { value: detail }, bumps: { value: bumps }, skins: row(0), wears: row(4), cuts: row(8), edges: row(12), blocks: row(16) });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 at; attribute vec3 tint; attribute float layer; attribute vec2 drip; varying vec2 vAt, vDrip; varying float vUp; flat varying vec3 vTint; flat varying float vLayer;' + SEEN + WIND)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvAt = at; vDrip = drip; vTint = seen(tint); vLayer = layer; vUp = normal.y; vec3 blown = vec3(0.);
      if (drip.y < 0.) {   // cloth: Front.cloth in core.js
        vec3 p = (modelMatrix * vec4(position, 1.)).xyz; float loose = -drip.y * (1. - smoothstep(38., 56., distance(p, cameraPosition))), g = gust(p.xz), f = flap(p.xz, dot(p, vec3(4.1, 3.3, 4.1))), how = floor(drip.x / 10.), a = drip.x - 10. * how; vec2 way = vec2(cos(a), sin(a));
        if (how == 1.) blown.y = loose * (g - .3 + .4 * f);
        else blown.xz = way * loose * (how == 0. ? max(0., g + .35 * f) : (dot(way, BLOWS) < 0. ? -1. : 1.) * (g + .35 * f));
        transformed += blown;
      }`).replace('#include <worldpos_vertex>', 'transformed -= blown;   // its shadow is drawn still: let it look for it there\n#include <worldpos_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}${STREET}${LINES}${SURFACE}`)
      .replace('#include <map_fragment>', PAINT)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rough, .05, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = wear.y * (1. - gap);')
      .replace('#include <normal_fragment_begin>', `${TRUE_NORMAL}
        vec3 side = normalize(cross(viewMatrix[1].xyz, normal) + 1e-4 * viewMatrix[0].xyz), rise = cross(normal, side);
        {
          // On the cheeks of an opening \`at\` may run the other way.
          float along = dot(-vViewPosition, side), way = dFdx(along) * dFdx(vAt.x) + dFdy(along) * dFdy(vAt.x) < 0. ? -1. : 1.;
          // Slats that are modelled one by one are lit from afar as the flat blind they make up.
          if (form >= ${ROLLER} && form <= ${LATH} && upright) normal = normalize(normal - viewMatrix[1].xyz * dot(normal, viewMatrix[1].xyz) * (1. - fine));
          normal = normalize(side * slope.x * way + rise * slope.y + normal);
        }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * .22 * (1. - metalnessFactor);')
      // Bricks in shade are lit by the warm street more than by the sky.
      // Brown and orange blinds, shutters and cloths likewise: blue light on them would come out pink.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        if (baked) reflectedLight.indirectDiffuse *= vec3(1.10, 1., .80);
        else if (blind) reflectedLight.indirectDiffuse *= mix(vec3(1.), vec3(.93, 1.06, .74), smoothstep(.25, .75, (vTint.r - vTint.b) / max(vTint.r, .001)) * smoothstep(-.02, .22, (vTint.g - vTint.b) / max(vTint.r, .001)));`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        #ifndef USE_ENVMAP
        {
          vec3 r = reflect(-geometryViewDir, normal);
          radiance += street(vAt, vec3(dot(r, side), dot(r, viewMatrix[1].xyz), dot(r, nonPerturbedNormal)), roughnessFactor * roughnessFactor * 1.4 + .004);
        }
        #endif`);
  };
  return m;
}

/** Kinds of shop by the fraction of the seed: a seed from shopSeed('bar', 0.3) shows a bar. */
export const SHOPS = ['food', 'clothes', 'bar', 'office', 'chemist', 'dark', 'bright'];
export const shopSeed = (inside, dice = 0.5) => Math.floor(dice * 50) + (Math.max(0, SHOPS.indexOf(inside)) + 0.1 + 0.8 * ((dice * 50) % 1)) / SHOPS.length;

const ROOM = /* glsl */`
  varying vec4 vCell; flat varying vec2 vSort; varying vec3 vRay; varying vec2 vSpot;
  float dice(float n) { return hash21(vec2(vSort.x * 1.37 + 2.1, n)); }
  float box(vec2 p, vec2 c, vec2 size, float w) { vec2 d = size - abs(p - c); d = clamp(d / w + .5, 0., 1.); return d.x * d.y; }
  float disc(vec2 p, vec2 c, float r, float w) { return clamp((r - length(p - c)) / w + .5, 0., 1.); }

  /** Boards every \`tall\` metres with things of all sizes on them; from afar only their mean. */
  vec3 shelves(vec2 p, float tall, float wide, vec3 wood, float lively, float w) {
    vec2 g = vec2(p.x / wide, p.y / tall); float r = floor(g.y); g.x += dice(r) * 9.;
    float i = floor(g.x), a = hash21(vec2(i, r) + 3.), b = hash21(vec2(floor(g.x / 5.), r) + 9.), near = 1. - smoothstep(.25, .8, w / wide);
    vec3 thing = mix(vec3(.5, .46, .4), vec3(.22) + .55 * vec3(b, hash21(vec2(b, 2.)) * .85, hash21(vec2(b, 5.)) * .75), lively) * (.6 + .6 * a);
    // Packets, jars and bottles: every five alike.
    float high = .16 + .26 * b, slim = b < .4 ? .46 : .36; vec2 e = fract(g);
    float full = box(e, vec2(.5, .09 + high), vec2(slim, high), w / wide);
    if (fract(b * 7.) < .45) full *= 1. - step(.09 + high * 1.35, e.y) * step(.13, abs(e.x - .5));   // a neck
    else thing = mix(thing, vec3(.62, .58, .5), box(e, vec2(.5, .09 + high * .9), vec2(slim, high * .3), w / wide) * .7);   // a label
    full *= step(.1, a);
    vec3 c = mix(wood * .3, thing, full);
    c = mix(mix(wood * .3, vec3(.5, .46, .4), .52), c, near);
    return mix(c, wood, lines(g.y, .09, w / tall));
  }

  /** What is behind the pane, as light. */
  vec3 room() {
    float px = length(fwidth(vCell.xy)), eye = length(vRay);
    vec3 d = vRay / eye; d.z = min(d.z, -.03);
    vec2 size = vCell.zw; bool shop = vSort.y > .5; float day = 1.;
    if (vSort.y > 1.5) {   // a curtain drawn right behind the pane
      vec2 p = vCell.xy + d.xy / -d.z * .08; float near = 1. - smoothstep(.02, .07, px);
      float fold = .5 + .5 * sin(p.x * 44. + 2.6 * sin(p.x * 7. + vSort.x * 6.) + .25 * sin(p.y * 2.));
      return mix(vec3(.25, .22, .18), vec3(.32, .315, .295), dice(3.)) * mix(.62, .32 + .6 * fold, near);
    }
    float type = floor(fract(vSort.x) * ${SHOPS.length}.), deep = shop ? 5. : 3.2 + 1.4 * dice(8.);
    vec3 p = vec3(vCell.xy, 0.), t = (vec3(d.x > 0. ? size.x : 0., d.y > 0. ? size.y : 0., -deep) - p) / (abs(d) + 1e-4) * sign(d);
    float r = min(t.x, min(t.y, t.z)), w = px * (eye + r) / eye + .001;
    vec3 q = p + d * r, c;
    bool back = r == t.z, flat_ = r == t.y; vec2 on = back ? q.xy : vec2(-q.z, q.y);

    if (!shop) {
      vec3 wall = mix(mix(vec3(.66, .60, .50), vec3(.56, .60, .60), dice(7.)), vec3(.70, .56, .44), step(.75, dice(9.)));
      c = wall;
      if (flat_) c = d.y > 0. ? vec3(.74) : mix(vec3(.34, .22, .13), vec3(.42, .36, .30), step(.6, dice(4.))) * (1. - .25 * lines(q.x / .14, .06, w / .14));
      else {
        c *= 1. - .35 * box(on, vec2(on.x, .04), vec2(1., .05), w);
        if (back) {
          float door = size.x * (dice(1.) < .5 ? .24 : .76), art = size.x - door;
          c = mix(c, vec3(.62, .58, .52), box(on, vec2(door, 1.04), vec2(.50, 1.08), w));
          c = mix(c, dice(2.) < .5 ? vec3(.07, .06, .05) : vec3(.42, .29, .18), box(on, vec2(door, 1.02), vec2(.41, 1.02), w));
          vec2 frame = vec2(.24 + .24 * dice(5.), .2 + .16 * dice(6.));
          c = mix(c, vec3(.12, .09, .06), box(on, vec2(art, 1.62), frame + .03, w));
          vec3 scene = mix(vec3(.62, .55, .45), vec3(dice(11.), .4, .45), smoothstep(-.1, .1, on.y - 1.6 + .1 * sin(on.x * 9.)));
          c = mix(c, scene * .7, box(on, vec2(art, 1.62), frame, w));
        } else if (dice(d.x > 0. ? 21. : 22.) < .6) {   // a bookcase or a wardrobe along the side
          float in0 = box(on, vec2(deep * .62, 1.0), vec2(.75, 1.02), w);
          c = mix(c, dice(23.) < .5 ? shelves(on, .34, .05, vec3(.34, .23, .14), .55, w) : vec3(.40, .29, .19) * (1. - .5 * lines(on.x / .5, .02, w / .5)), in0);
        }
      }
      // Furniture stands between: seen as flat shapes, each at its own depth.
      float z = deep - .75, k = z / -d.z;
      if (k < r) {
        vec2 a = p.xy + d.xy * k; float m = size.x * (.35 + .3 * dice(12.)), v = px * (eye + k) / eye + .001;
        vec3 cloth = mix(vec3(.42, .38, .33), vec3(.2, .27, .33), dice(13.)) * (.7 + .5 * dice(14.));
        if (dice(15.) < .5) {   // sofa
          c = mix(c, cloth, max(box(a, vec2(m, .42), vec2(.95, .42), v), box(a, vec2(m, .32), vec2(1.1, .32), v)));
          c = mix(c, cloth * 1.5, box(a, vec2(m - .5, .62), vec2(.2, .16), v) + box(a, vec2(m + .55, .62), vec2(.18, .15), v));
        } else {   // table with chairs
          c = mix(c, vec3(.36, .24, .14), box(a, vec2(m, .73), vec2(.75, .025), v) + box(a, vec2(m - .66, .36), vec2(.03, .36), v) + box(a, vec2(m + .66, .36), vec2(.03, .36), v));
          c = mix(c, cloth * .8, box(a, vec2(m - .3, .7), vec2(.2, .25), v) + box(a, vec2(m + .35, .7), vec2(.2, .25), v));
        }
      }
      float lit = step(.84, dice(16.));
      day = mix(.02, .17, 1. / (1. + dot(q - p, q - p) * .10)) * (flat_ && d.y < 0. ? 1.5 * exp(q.z * .4) + .4 : 1.);
      vec3 light = vec3(.92, .97, 1.) * day + vec3(1., .72, .42) * lit * .22;
      c *= light;
      k = deep * .5 / -d.z;
      if (k < r) {   // the lamp
        vec2 a = p.xy + d.xy * k; float v = px * (eye + k) / eye + .001, m = size.x * .5; vec2 at0 = vec2(m, size.y - .72);
        c = mix(c, vec3(.03), box(a, vec2(m, size.y - .3), vec2(.006, .32), v));
        c = mix(c, mix(vec3(.13, .12, .11), vec3(1.5, 1.1, .62), lit), dice(17.) < .5 ? disc(a, at0, .17, v) : box(a, at0, vec2(.2, .11), v));
      }
      // Sheer curtains hang at the sides; the pane is taken to end .9 m from the walls of the room.
      vec2 a = p.xy + d.xy / -d.z * .10; float in1 = min(a.x, size.x - a.x) - .9, wide = (size.x - 1.8) * (.10 + .32 * dice(18.));
      if (dice(19.) < .72) {
        float near = 1. - smoothstep(.015, .05, px), fold = mix(.5, .5 + .5 * sin(a.x * 62. + 2. * sin(a.x * 11. + vSort.x)), near);
        float veil = (1. - smoothstep(wide - .02, wide + .02 + px, in1 + .015 * sin(a.y * 3.)));
        c = mix(c, vec3(.20, .20, .19) * (.45 + .55 * fold), veil * (.62 + .25 * fold));
      }
      return c;
    }

    // Shops: 0 food, 1 clothes, 2 bar, 3 office, 4 chemist, 5 dark, 6 bright.
    bool food = type < .5, clothes = type == 1., bar = type == 2., office = type == 3., chemist = type == 4., dim = type == 5.;
    vec3 wall = bar ? mix(vec3(.42, .26, .15), vec3(.30, .34, .30), dice(1.)) : food ? vec3(.62, .56, .46) : dim ? vec3(.3) : vec3(.74, .73, .70);
    float power = bar ? .80 : dim ? .05 : chemist ? .95 : office ? .80 : .85;
    vec3 lamp = bar || food ? vec3(1., .80, .56) : clothes ? vec3(1., .90, .76) : vec3(.95, .98, 1.);
    c = wall; float glow = 0.;
    if (flat_) {
      vec2 g = q.xz / vec2(1.1, 1.25);
      if (d.y > 0.) {
        c = bar ? vec3(.25, .2, .16) : vec3(.6);
        vec2 e = (fract(g) - .5) * vec2(1.1, 1.25);
        glow = office || chemist ? box(e, vec2(0.), vec2(.3, .3), w) * .9 : disc(e, vec2(0.), .065, w) * 2.6;
      } else {
        c = bar || clothes ? vec3(.38, .26, .16) * (1. - .3 * lines(q.x / .16, .05, w / .16)) : vec3(.50, .48, .45) * (1. - .25 * max(lines(q.x / .6, .02, w / .6), lines(q.z / .6, .02, w / .6)));
        vec2 e = (fract(g) - .5) * vec2(1.1, 1.25);
        glow = exp(-dot(e, e) * 9.) * .16;   // pools of light
      }
    } else {
      float upto = box(on, vec2(on.x, 1.15), vec2(1., 1.1), w);
      if (food) c = mix(c, shelves(on, .38, .11, vec3(.58, .47, .34), .85, w), upto);
      if (chemist) c = mix(c, shelves(on, .30, .08, vec3(.85, .87, .86), .45, w) * 1.1 + .08, upto);
      if (clothes) {   // clothes on two rails, a shelf above
        float i = floor(on.x / .07), h = hash21(vec2(i, floor(on.y / 1.05)) + 3.), g = hash21(vec2(floor(i / 6.), 4.)), near = 1. - smoothstep(.02, .06, w);
        vec3 coat = mix(vec3(.10, .11, .14), mix(vec3(.72, .66, .58), vec3(g, .3, .28), step(.7, g)), step(.35, g)) * (.65 + .6 * h);
        float hang = fract(on.y / 1.05) * 1.05, on0 = clamp((hang - .22 - .16 * g) / w + .5, 0., 1.) * clamp((.93 - hang) / w + .5, 0., 1.);
        c = mix(c, mix(vec3(.36, .33, .31), coat, near), on0 * step(on.y, 2.1) * step(.18, fract(on.x / 1.7)));
        c = mix(c, vec3(.1), box(vec2(0., hang), vec2(0., .95), vec2(1., .012), w) * step(on.y, 2.1));
      }
      if (bar && back) {
        c = mix(c, shelves(on, .40, .085, vec3(.30, .18, .10), .5, w) * 1.25, box(on, vec2(size.x * .5, 1.75), vec2(size.x * .34, .6), w));
        c = mix(c, vec3(.12, .13, .14), box(on, vec2(size.x * .5, 2.5), vec2(size.x * .34, .13), w));
      }
      if (office && back) c = mix(c, vec3(.22, .36, .50), box(on, vec2(size.x * .62, 1.6), vec2(.75, .42), w));
      if (type == 6.) c = mix(c, shelves(on, .55, .24, vec3(.8), .6, w), upto * step(.45, fract(on.x / 2.6 + dice(2.))));
      glow = exp(-abs(on.y - 2.35) * 2.2) * .14;
    }
    c *= lamp * (power * (.55 + .45 / (1. + dot(q, q) * .05)) + glow * (dim ? .1 : 1.)) + vec3(.10) / (1. + .5 * dot(q - p, q - p));
    if (flat_ && d.y > 0. && !dim) c += lamp * glow * 2.;
    // Racks, counters and tables, from the back to the front.
    for (int i = 0; i < 2 && !dim; i++) {
      float z = i == 0 ? 3.4 : 1.7, k = z / -d.z;
      if (k > r) continue;
      vec2 a = p.xy + d.xy * k; float v = px * (eye + k) / eye + .001, m = size.x * (.2 + .6 * dice(30. + float(i))), half_ = min(size.x * .32, 1.3), in0; vec3 o;
      if (food || chemist || type == 6.) {
        float high = i == 0 ? .72 : .52;
        in0 = box(a, vec2(m, high), vec2(half_, high), v);
        o = shelves(a, .36, food ? .12 : .10, chemist ? vec3(.8) : vec3(.55, .5, .45), food ? .9 : .5, v);
      } else if (clothes) {
        in0 = box(a, vec2(m, 1.38), vec2(.6, .014), v) + box(a, vec2(m - .58, .69), vec2(.012, .69), v) + box(a, vec2(m + .58, .69), vec2(.012, .69), v);
        o = vec3(.12);
        float j = floor(a.x / .06), h = hash21(vec2(j, 8.)), g = hash21(vec2(floor(j / 4.), 6.)), wear = box(a, vec2(m, .95), vec2(.52, .40 - .08 * g), v);
        o = mix(o, mix(vec3(.13, .14, .18), vec3(.72, .62 - .3 * g, .5 - .25 * g), step(.45, g)) * (.6 + .6 * h), wear); in0 = max(in0, wear);
      } else if (bar) {
        if (i == 0) { in0 = box(a, vec2(size.x * .5, .54), vec2(size.x * .4, .54), v); o = mix(vec3(.26, .15, .08) * (1. - .3 * lines(a.x / .5, .03, v / .5)), vec3(.6, .57, .52), box(a, vec2(a.x, 1.06), vec2(1., .025), v)); }
        else { float b = abs(a.x - m); in0 = max(box(a, vec2(m, .73), vec2(.34, .018), v), max(box(a, vec2(m, .36), vec2(.025, .36), v), box(vec2(b, a.y), vec2(.62, .45), vec2(.17, .022), v) + box(vec2(b, a.y), vec2(.77, .62), vec2(.018, .28), v) + box(vec2(b, a.y), vec2(.62, .22), vec2(.14, .22), v) * .25)); o = vec3(.20, .13, .08); }
      } else {
        in0 = max(box(a, vec2(m, .72), vec2(.8, .02), v), box(a, vec2(m, .42), vec2(.76, .28), v)); o = vec3(.62, .60, .56);
        float screen = box(a, vec2(m + .2, 1.0), vec2(.27, .17), v); o = mix(o, vec3(.05, .06, .07), screen); in0 = max(in0, screen);
      }
      c = mix(c, o * lamp * power * (i == 0 ? .75 : .8) + o * .05, min(in0, 1.));
    }
    return c * (dim ? .45 : bar || office ? .46 : .58);
  }`;

/** Panes with a room behind them. `cell` is the place in the room and its size, `sort` a seed and a kind: 0 home, 1 shop, 2 curtain. */
function glassMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.03, ior: 1.75, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 cell; attribute vec2 sort; attribute vec3 face; varying vec4 vCell; flat varying vec2 vSort; varying vec3 vRay; varying vec2 vSpot;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vCell = cell; vSort = sort;
      vec3 ray = position - cameraPosition, along = cross(vec3(0., 1., 0.), face);
      vRay = vec3(dot(ray, along), ray.y, dot(ray, face));
      vSpot = vec2(dot(position, along), clamp(ray.y + 1.7, .5, 25.));   // the street lies about 1.7 m under the eye`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}${STREET}${LINES}${ROOM}`)
      .replace('#include <normal_fragment_begin>', TRUE_NORMAL)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += room();')
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        #ifndef USE_ENVMAP
        {
          // No pane hangs quite straight, and old glass is wavy.
          vec3 r = normalize(vRay); r.z = abs(r.z);
          r.xy += (vec2(dice(41.), dice(42.)) - .5) * .05 + (vec2(noise2(vSpot * 1.9), noise2(vSpot * 1.9 + 7.)) - .5) * .035;
          radiance += street(vSpot, normalize(r), .004 + length(fwidth(vRay.xy)) / length(vRay));
        }
        #endif`);
  };
  return m;
}

/** Panes one sees through: hardly there face on, a mirror of the street at a slant. */
function clearMaterial() {
  const m = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.04, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 at; attribute vec3 tint; varying vec2 vAt; varying vec3 vPane;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = at; vPane = tint;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vAt; varying vec3 vPane; ${NOISE}${STREET}`)
      .replace('#include <map_fragment>', `vec3 eye = normalize(vViewPosition), facing = normalize(vNormal);
      if (dot(facing, eye) < 0.) facing = -facing;
      float mirror = .08 + .92 * pow(1. - dot(facing, eye), 5.), veil = .07;
      diffuseColor = vec4(vPane * .35 * veil / (veil + mirror), veil + mirror);`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = facing; vec3 nonPerturbedNormal = normal;')
      .replace('#include <emissivemap_fragment>', `
      vec3 up = viewMatrix[1].xyz, side = normalize(cross(up, normal) + 1e-4 * viewMatrix[0].xyz), r = reflect(-eye, normal);
      totalEmissiveRadiance += street(vAt, vec3(dot(r, side), dot(r, up), dot(r, normal)), .01) * mirror / (veil + mirror);`);
  };
  return m;
}

const IVY = `
  vec3 ivyLeaf(vec2 uv, float count, float cover) {
    vec2 grid = uv * count, cell = floor(grid);
    float best = -1., tone = 0., vein = 0.;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 id = cell + vec2(float(i), float(j));
      float own = hash21(id + 17.3);
      vec2 centre = (id + .25 + .5 * vec2(own, hash21(id + 43.1))) / count;
      if (length((centre - .5) * vec2(1., .9)) > .47 || hash21(id + 71.9) > cover) continue;
      vec2 p = (uv - centre) * count;
      float a = (hash21(id + 31.7) - .5) * 1.8, c = cos(a), s = sin(a);
      p = mat2(c, -s, s, c) * p; p.x *= 1.1; p.y *= .86;
      float angle = atan(p.x, -p.y), radius = .36 + .14 * cos(angle * 3.) + .035 * cos(angle * 5.);
      float shape = radius - length(p);
      if (shape > best) { best = shape; tone = own; vein = (1. - smoothstep(.008, .025, abs(p.x))) * .09; }
    }
    return vec3(best, tone, vein);
  }`;

/** Netting and wire mesh; weave.z of 3 holds cut-out ivy sprays instead of threads. */
function netMaterial() {
  const m = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, roughness: 0.95, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 at; attribute vec3 tint, weave; varying vec2 vAt; varying vec3 vTint; varying vec3 vWeave;' + SEEN)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = at; vTint = seen(tint); vWeave = weave;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vAt; varying vec3 vTint, vWeave; ${NOISE}${LINES}${IVY}`)
      .replace('#include <map_fragment>', `vec2 on = (vWeave.z > .5 ? vec2(vAt.x + vAt.y, vAt.x - vAt.y) * .70711 : vAt) / vWeave.x, wide = fwidth(on);
      diffuseColor = vec4(vTint, 1. - (1. - lines(on.x, vWeave.y, wide.x)) * (1. - lines(on.y, vWeave.y, wide.y)));
      if (vWeave.z > 3.5) {
        // vAt counts cells of vWeave.x by vWeave.y metres. Coverage is exact, or fades to its mean where a cell is a few pixels.
        vec2 f = fwidth(vAt), size = vWeave.xy; float a;
        if (vWeave.z < 4.5) {
          float s = fract(vAt.x) * .31, fy = f.y + .31 * f.x, w = .022 / size.y, bars = lines(vAt.x, .014 / size.x, f.x);
          float tongs = max(max(lines(vAt.y - .19 - s, w, fy), lines(vAt.y - .5 - s, w, fy)), max(lines(vAt.y - .5 + s, w, fy), lines(vAt.y - .81 + s, w, fy)));
          a = 1. - (1. - bars) * (1. - tongs); a = mix(a, .11 + 3.5 * w, smoothstep(.2, .5, max(f.x, f.y)));
        } else if (vWeave.z < 5.5) {
          a = 0.; for (int k = -1; k < 2; k++) {
            float r = floor(vAt.y) + float(k), x = abs(fract(vAt.x + .5 * mod(r, 2.)) - .5), y = x < .3 ? x : .3 + (x - .3) * 3.5, slope = (x < .3 ? 1. : 3.5) * size.y / size.x;
            a = max(a, clamp((.0075 - abs(vAt.y - r - y) * size.y / sqrt(1. + slope * slope)) / max(max(f.x * size.x, f.y * size.y), 1e-4) + .5, 0., 1.) * step(0., 1.));
          }
          a = mix(a, .17 * .1 / size.x + .06, smoothstep(.18, .42, max(f.x, f.y)));
        } else {
          float r = floor(vAt.y), y = vAt.y - r, x = abs(fract(vAt.x - .5 * mod(r, 2.)) - .5);
          float hole = clamp((x - .13) / max(f.x, 1e-4) + .5, 0., 1.) * clamp((.4 - y) / max(f.y, 1e-4) + .5, 0., 1.) * clamp(y / max(f.y, 1e-4) + .5, 0., 1.);
          a = 1. - mix(hole, .296, smoothstep(.3, .7, max(f.x, f.y))); diffuseColor.rgb *= 1. - .45 * smoothstep(.09, .0, y - .4) * step(.4, y) * (1. - smoothstep(.1, .4, f.y));
        }
        diffuseColor.a = a;
      } else if (vWeave.z > 2.5) {
        vec3 leaf = ivyLeaf(vAt, vWeave.x, vWeave.y); if (leaf.x < 0.) discard;
        vec3 tint = leaf.y > .95 ? vec3(1.48, 1.21, .66) : leaf.y > .6 ? vec3(1.13, 1.12, .94) : vec3(.76, .86, .8);
        diffuseColor = vec4(vTint * (tint + leaf.z), 1.);
      } else if (vWeave.z > 1.5) { float crumb = noise2(vAt * 34.) * .6 + noise2(vAt * 90.) * .4, near = 1. - smoothstep(.004, .02, max(wide.x, wide.y)); diffuseColor.a = mix(vWeave.y, smoothstep(crumb - .22, crumb + .22, vWeave.y * 1.44 - .22), near); }   // no net: a crumbling edge that thins out`)
      .replace('#include <normal_fragment_begin>', TRUE_NORMAL)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * .22;');
  };
  return m;
}

/** Its shadow: the threads are finer than a texel, so as many texels are left out as light comes through. */
function netShadowMaterial() {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 at; attribute vec3 weave; varying vec2 vAt; varying vec3 vWeave; flat varying float vThread;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = at; vWeave = weave; vThread = weave.z > 3.5 ? (weave.z < 5.5 ? .22 : .7) : weave.z > 1.5 ? 0. : 1. - (1. - weave.y) * (1. - weave.y);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vAt; varying vec3 vWeave; flat varying float vThread; const int SIEVE[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);' + NOISE + IVY)
      .replace('#include <map_fragment>', 'if (vWeave.z > 2.5 && vWeave.z < 3.5) { if (ivyLeaf(vAt, vWeave.x, vWeave.y).x < 0.) discard; } else { ivec2 texel = ivec2(gl_FragCoord.xy) & 3; if ((float(SIEVE[texel.y * 4 + texel.x]) + .5) / 16. > vThread) discard; }');
  };
  return m;
}

export async function createMaterials() {
  const names = SCANS.map((n) => `fronts/${n}`), [detail, bumps] = await Promise.all([stack(names, 'c'), stack(names, 'n')]);
  return { solid: solidMaterial(detail, bumps), glass: glassMaterial(), clear: clearMaterial(), net: netMaterial(), netShadow: netShadowMaterial() };
}
