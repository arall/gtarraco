import * as THREE from 'three';
import { phone, shedTexture } from '../engine/lean.js';

/**
 * How the cars of the Guàrdia Urbana of Tarragona are painted, read from the annex "Imatge externa" of the contract that ordered it (2025/249-G626) and from photographs of the
 * Ford Kuga of 2023 and the Toyota Corolla of 2025. `patches` go into the picture of the car (car.js), which is the same on both sides; words must not be mirrored and have a sheet of their own.
 */
const BLUE = '#17389f', YELLOW = '#dcec00', RED = '#b5222b', SILVER = '#c3c7cc';
const BLOCKS = [0.17, 0.45, 0.714, 0.96], WHITE = 0.51;   // where blue and yellow change, as shares of the way between the axles behind the front one; top of the white band, share of the height
export const LAYERS = { left: 0, right: 1.4, top: 2.8, foot: 0.12, high: 4.7 };   // metres on the sheet of words

/** What the picture must hold so that a white car shows this colour there: paint is taken away from it. */
const c = new THREE.Color(), taken = (colour) => { c.set(colour); return `#${c.setRGB(1 - c.r, 1 - c.g, 1 - c.b).getHexString()}`; };
export const PAINTS = { gutBlue: [taken(BLUE), 255], gutYellow: [taken(YELLOW), 255], gutRed: [taken(RED), 255], gutSilver: [taken(SILVER), 255] };

/** `side`, `top`, `ends`: views of the picture, in metres. */
export function patches({ profile }, { L, W, H, base, axles }, { side, top, ends }) {
  const [a, b] = axles, box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], white = WHITE * H, lean = (s, y) => s + 0.09 - 0.42 * (y - white);
  side.fill('gutBlue', box(0, white, L, 2)); const at = BLOCKS.map((k) => a + k * base), block = (s0, s1) => side.fill('gutYellow', [[lean(s0, white), white], [lean(s1, white), white], [lean(s1, H), H], [lean(s0, H), H]]);
  block(at[0], at[1]); block(at[2], at[3]);
  side.fill('gutYellow', [[0, 0], [a - 0.42, 0], [a - 0.36, 0.3 * H], [0.3, white + 0.02], [0, white + 0.06]]); side.fill('gutYellow', [[b + 0.42, 0], [L, 0], [L, white + 0.03], [b + 0.62, white - 0.02], [b + 0.45, 0.33 * H]]);
  const from = a + 0.52, step = (base - 1.04) / 13; for (let i = 0; i < 7; i++) side.fill('gutBlue', box(from + 2 * i * step, 0.13 * H, from + (2 * i + 1) * step, 0.215 * H));
  const screen = profile.cowl[0] * L; top.fill('gutBlue', box(0.1, -0.012, screen + 0.3, W / 2)); for (const x of [0.17, 0.52]) top.fill('gutSilver', box(0.2 + x * 0.12, x - 0.085, 0.33 + x * 0.12, x + 0.085));
  const [nose, tail] = ends, half = W / 2, y0 = 0.36 * H, y1 = 0.565 * H; nose.fill('gutYellow', box(-half, 0, half, 1.74)); tail.fill('gutYellow', box(-half, 0, half, y0 + 0.02)); tail.fill('gutBlue', box(-half, y1, half, 1.74)); tail.fill('gutYellow', box(-half, y0, half, y1));
  // red stripes that rise towards the middle, each half by itself
  for (const q of [-1, 1]) tail.inside(box(0, y0, q * half * 0.8, y1), () => { for (let k = 0; k < 6; k++) { const x = k * 0.3 - 0.04, rise = y1 - y0; tail.fill('gutRed', [[q * (x + rise), y0], [q * (x + rise + 0.15), y0], [q * (x + 0.15), y1], [q * x, y1]]); } });
}
/** On the rear pane, over the glass. */
export function onGlass({ profile }, { W, H }, tail) { const y = (profile.end[1] - 0.085) * H; tail.text('chrome', [-W * 0.23, y], 'Policia', 0.07); tail.text('chrome', [W * 0.24, y], '092', 0.06); }

/** Words and marks: red is how much white there is, green blue, blue black. */
export function letters({ livery }, { L, W, H, base, axles }) {
  const wide = phone ? 1024 : 2048, k = wide / LAYERS.high, sheet = document.createElement('canvas'), g = sheet.getContext('2d', { willReadFrequently: true }), INK = { white: '#f00', blue: '#0f0', black: '#00f' }; sheet.width = sheet.height = wide;
  g.fillStyle = '#000'; g.fillRect(0, 0, wide, wide); const [a] = axles, width = (say) => g.measureText(say).width;
  const say = (ink, words, x, y, high, long, align = 'left', weight = 600) => { g.fillStyle = INK[ink]; g.font = `${weight} ${high * 1.38}px "Helvetica Neue", Arial, sans-serif`; g.textAlign = align; g.textBaseline = 'alphabetic'; g.save(); g.translate(x, y); if (long) g.scale(long / width(words), 1); g.fillText(words, 0, 0); g.restore(); };
  /** The mark of the town: waves in a round. */
  const waves = (ink, x, y, r) => { g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.strokeStyle = INK[ink]; g.lineWidth = r * 0.27; for (let i = -2; i <= 2; i++) { g.beginPath(); for (let j = -10; j <= 10; j++) g.lineTo(x + j * r / 10, y + i * r * 0.42 + Math.sin(j * 0.75 + i * 0.9) * r * 0.13); g.stroke(); } g.restore(); };
  for (const [row, turned] of [[LAYERS.left, false], [LAYERS.right, true]]) {
    // in metres from the left as one stands before that side; `at` puts a stretch that begins at s and is so long
    g.setTransform(k, 0, 0, k, 0, row * k); const y = (h) => LAYERS.foot + 1.4 - h, at = (s, long) => (turned ? L - s - long : s), up = (h) => y(h * H);
    say('blue', 'Guàrdia Urbana', at(a + 0.62, 1.55), up(0.335), 0.145, 1.55); say('blue', 'Ajuntament de Tarragona', at(a + 0.62, 1.55), up(0.285), 0.045, 0.6);
    const f = at(a - 0.27, 0.56); waves('white', f + 0.065, up(0.575), 0.062); say('white', 'Policia', f + 0.15, up(0.575) + 0.04, 0.08, 0.38);
    const r = at(axles[0] + base * 1.02, 0.34); say('white', 'TARRAGONA', r, up(0.545), 0.042, 0.32); g.fillStyle = INK.white; g.beginPath(); g.arc(r + 0.17, up(0.62), 0.062, 0, 7); g.fill(); say('blue', livery.phone, r + 0.17, up(0.62) + 0.02, 0.042, 0, 'center', 700);
  }
  // From above the sheet has the car lying on its side: along it the way to the tail, down it the way to the right.
  const lie = (s, x, way) => g.setTransform(0, way * k, way * k, 0, s * k, (LAYERS.top + W / 2 + x) * k);
  lie(0.66, 0, -1); waves('white', -0.33, 0, 0.1); say('white', 'Policia', -0.17, 0.055, 0.12, 0.56);   // read from before the car
  lie(0.72 * L, 0, 1); say('black', livery.number, 0, 0.12, 0.26, 0.9, 'center', 700);                // and from behind it
  for (const s of [0.46, 0.56, 0.66, 0.76, 0.86]) { lie(s * L, -W * 0.31, 1); g.fillStyle = INK.blue; g.fillRect(-0.06, 0, 0.12, 0.2); }
  const t = new THREE.DataTexture(new Uint8Array(g.getImageData(0, 0, wide, wide).data.buffer), wide, wide);
  Object.assign(t, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true }); return shedTexture(t);
}
/** For the shader of the car: puts the words on the paint. `inks` are its three colours, and that of the mirrors. */
export const inks = () => [new THREE.Color('#f2f3f1'), new THREE.Color(BLUE), new THREE.Color('#101216'), new THREE.Color(YELLOW)];
export const READ = `
  { vec2 q = vec2(-1.), dx = vec2(0.), dy = vec2(0.); float along = vOn.z + size.x * .5;
    if (a.x > a.y && a.x > a.z * .8) q = vec2(vOut.x < 0. ? along : size.x - along, ${1.4 + LAYERS.foot} - vOn.y + (vOut.x < 0. ? 0. : ${LAYERS.right})); else if (a.y > a.z) q = vec2(along, ${LAYERS.top} + size.y * .5 + vOn.x);
    if (a.x > a.y ? vOn.y > ${LAYERS.foot + 0.02} && vOn.y < 1.4 : true) { vec3 say = textureGrad(words, q / ${LAYERS.high}, px / ${LAYERS.high}, py / ${LAYERS.high}).rgb * step(0., q.x) * paint; diffuseColor.rgb = mix(mix(mix(diffuseColor.rgb, ink[0], say.r), ink[1], say.g), ink[2], say.b); }
    if (vDark > .55 && vDark < .7) diffuseColor.rgb = ink[3]; }`;   // mirrors
