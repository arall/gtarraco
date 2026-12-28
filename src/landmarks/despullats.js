import { person, limb, slab, blob, block, tube, noise, vec } from './figure.js';

/**
 * No longer in the game: scripts/landmarks/despullats_blender.py builds the statue now, from the joints found here.
 * "Els Despullats", the monument to the heroes of 1811 by Julio Antonio: a woman holds up a dying man, another sits at her feet with a broken sword.
 * The bronze in metres over the top of its stone (1.63 wide, 1.26 deep): x to the right of who reads the inscription, z towards him. The joints were
 * solved to some 3 cm from the panoramas and five photographs (local/landmarks/despullats/joints.py). Guessed: the right leg of the sitting man, what lies inside the group.
 */
const { add, mix } = vec;

/** The rock: a square block behind, broken and falling to the front. */
function rock() {
  const G = { group: 'rock' }, lump = (x, y, z, a, b, c, tilt = 0, k = 0.08) => blob([x, y, z], [a, b, c], [[1, tilt, 0], [-tilt, 1, 0.2]], k, G);
  return [block([0, 0.35, -0.29], [0.79, 0.35, 0.32], 0.07, undefined, 0.08, G), block([0, 0.05, 0.27], [0.79, 0.05, 0.34], 0.03, undefined, 0.08, G),
    lump(-0.55, 0.3, 0.2, 0.22, 0.26, 0.24, 0.25), lump(-0.47, 0.58, -0.02, 0.19, 0.28, 0.17, 0.1), lump(-0.62, 0.12, 0.38, 0.17, 0.11, 0.19, -0.2), lump(-0.3, 0.11, 0.42, 0.25, 0.09, 0.16),
    lump(0.08, 0.24, 0.08, 0.42, 0.3, 0.24), lump(0.6, 0.45, 0.1, 0.18, 0.13, 0.2, -0.3, 0.06), lump(0.57, 0.27, 0.2, 0.21, 0.16, 0.26, 0.2, 0.08), lump(0.42, 0.48, 0.0, 0.24, 0.22, 0.2), lump(0.52, 0.09, 0.42, 0.25, 0.09, 0.16), lump(0.05, 0.1, 0.42, 0.35, 0.08, 0.15), lump(-0.1, 0.13, 0.5, 0.05, 0.035, 0.05, 0, 0.02),
    lump(-0.42, 0.4, 0.12, 0.24, 0.36, 0.2, 0.15, 0.12), lump(-0.18, 0.35, 0.16, 0.22, 0.34, 0.18, 0, 0.12), lump(0.36, 0.72, -0.08, 0.2, 0.26, 0.17, -0.2, 0.12), lump(0.3, 0.5, 0.12, 0.26, 0.24, 0.16, -0.4, 0.12), lump(0.02, 0.8, -0.1, 0.24, 0.2, 0.14, 0, 0.12),
    lump(0.2, 0.74, -0.14, 0.24, 0.15, 0.18, -0.2), lump(-0.32, 0.72, -0.08, 0.25, 0.1, 0.18), lump(0.3, 0.6, 0.02, 0.2, 0.2, 0.14, -0.3)];
}

export function group() {
  // She stands on her right leg; bones a quarter longer than life.
  const s = 1.25, W = (p) => p.map((v) => v / s), at = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, /look|crown|Palm|Pole|Bend|Hand/.test(k) ? v : W(v)]));
  const woman = person(at({
    pelvis: [-0.16, 1.86, -0.27], waist: [-0.13, 2.04, -0.27], chest: [-0.1, 2.24, -0.29], neck: [-0.105, 2.47, -0.29], head: [-0.115, 2.735, -0.2], look: [-0.04, -0.06, 1], crown: [0, 1, 0.02],
    lShoulder: [0.135, 2.38, -0.3], lElbow: [0.31, 2.09, -0.29], lWrist: [0.16, 2.24, -0.04], lTip: [-0.01, 2.3, 0.1], lPalm: [-0.3, -0.8, -0.5], lHand: 'soft',
    rShoulder: [-0.335, 2.37, -0.31], rElbow: [-0.47, 2.0, -0.27], rWrist: [-0.555, 1.85, 0.06], rTip: [-0.47, 1.8, 0.31], rPalm: [0.9, 0, -0.3], rHand: 'soft',
    lHip: [-0.055, 1.81, -0.27], lKnee: [0.07, 1.28, -0.21], lAnkle: [0.19, 0.75, -0.33], lToe: [0.25, 0.71, -0.1], rHip: [-0.265, 1.83, -0.27], rKnee: [-0.25, 1.28, -0.25], rAnkle: [-0.22, 0.76, -0.34], rToe: [-0.26, 0.72, -0.11],
  }), { sex: 'woman', hair: 'fringe', face: 'fine', scale: s, build: 1.32, head: 1.13 });
  // He hangs in her right arm, his head fallen on his right shoulder, his left arm over hers with the hand down.
  const m = 1.3, M = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, /look|crown|Palm|Pole|Bend|Hand/.test(k) ? v : v.map((q) => q / m)]));
  const dying = person(M({
    pelvis: [-0.35, 1.42, 0.2], waist: [-0.28, 1.63, 0.17], chest: [-0.315, 1.9, 0.14], neck: [-0.385, 2.13, 0.12], head: [-0.59, 2.14, 0.21], look: [0.3, -0.72, 0.62], crown: [-0.9, 0.12, 0.3],
    lShoulder: [-0.135, 2.17, 0.09], lElbow: [0.24, 2.13, -0.02], lWrist: [0.51, 2.02, -0.08], lTip: [0.54, 1.8, -0.06], lPalm: [-0.9, 0, -0.4], lHand: 'soft', rShoulder: [-0.565, 1.95, 0.08], rElbow: [-0.64, 1.56, 0.02], rWrist: [-0.64, 1.23, 0.09], rTip: [-0.64, 1.0, 0.14], rPalm: [0.9, 0, -0.3], rHand: 'soft',
    lHip: [-0.23, 1.38, 0.2], lKnee: [-0.315, 0.84, 0.37], lAnkle: [-0.27, 0.32, 0.3], lToe: [-0.2, 0.18, 0.42], rHip: [-0.455, 1.36, 0.19], rKnee: [-0.46, 0.86, 0.27], rAnkle: [-0.24, 0.27, 0.36], rToe: [-0.2, 0.12, 0.54],
  }), { hair: 'bald', face: 'fine', crisp: 1, scale: m, build: 1.26, head: 1.12 });
  const sitting = person(M({
    pelvis: [0.12, 0.48, 0.12], waist: [0.1, 0.67, 0.17], chest: [0.08, 0.88, 0.24], neck: [0.05, 1.1, 0.28], head: [0.05, 1.31, 0.35], look: [0.6, -0.08, 0.8], crown: [-0.3, 1, 0.12],
    lShoulder: [0.29, 1.03, 0.22], lElbow: [0.45, 0.79, 0.26], lWrist: [0.52, 1.14, 0.19], lTip: [0.33, 1.12, 0.3], lPalm: [-0.1, -1, 0.1], lHand: 'fist', rShoulder: [-0.13, 0.97, 0.33], rElbow: [-0.14, 0.62, 0.36], rWrist: [0.12, 0.44, 0.48], rTip: [0.2, 0.25, 0.55], rPalm: [0.2, -0.4, -0.9], rHand: 'soft',
    lHip: [0.25, 0.45, 0.15], lKnee: [0.57, 0.74, 0.21], lAnkle: [0.27, 0.3, 0.4], lToe: [0.42, 0.18, 0.52], rHip: [0.0, 0.43, 0.17], rKnee: [-0.1, 0.36, 0.42], rAnkle: [0.03, 0.17, 0.36], rToe: [-0.03, 0.12, 0.5],
  }), { hair: 'short', face: 'fine', crisp: 0.7, scale: m, build: 1.2, head: 1.08 });
  // The cloth lies over her left forearm: a long fall to the rock, swags from her breast to the elbow, loops of its end round his wrist.
  const F = { group: 'cloth' }, along = (path, f) => { const q = f * (path.length - 1), i = Math.min(path.length - 2, Math.floor(q)); return mix(path[i], path[i + 1], q - i); };
  const hang = (top, foot, n, r, k = 0.018) => Array.from({ length: n }, (_, i) => { const f = i / (n - 1), a = along(top, f), b = along(foot, f), w = r * (i % 2 ? 0.72 : 1.2), o = (t) => { const p = mix(a, b, t), v = 0.018 * Math.sin(i * 2.3 + t * 5) * Math.min(1, t * 3); return [p[0] + v, p[1], p[2] + v * 0.6]; }; return tube([a, o(0.25), o(0.5), o(0.75), b], [w * 0.9, w, w * 0.95, w * 1.05, w * 1.2], [1, 0, 0], k, F, 2); }).flat();
  const loop = (a, b, deep, r, out = 0) => { const c = mix(a, b, 0.5), low = [c[0], c[1] - deep, c[2] + out]; return tube([a, [mix(a, low, 0.6)[0], a[1] + (low[1] - a[1]) * 0.75, mix(a, low, 0.6)[2]], low, [mix(b, low, 0.6)[0], b[1] + (low[1] - b[1]) * 0.75, mix(b, low, 0.6)[2]], b], [r * 0.8, r, r * 1.1, r, r * 0.8], [0, 1, 0], 0.012, F); };
  const cloth = [
    ...hang([[0.27, 2.14, -0.31], [0.4, 2.12, -0.24], [0.44, 2.13, -0.12], [0.38, 2.17, 0.0]], [[0.25, 0.74, -0.33], [0.41, 0.74, -0.27], [0.45, 0.76, -0.14], [0.37, 0.8, -0.02]], 13, 0.032),
    slab([0.36, 2.1, -0.16], [0.35, 0.76, -0.18], [0.45, 0, 1], [0.14, 0.05], [0.16, 0.06], 0.03, F), ...tube([[0.31, 2.13, -0.29], [0.24, 2.2, -0.16], [0.17, 2.27, -0.05]], [0.075, 0.072, 0.062], [0, 1, 0], 0.03, F), ...tube([[0.18, 2.2, -0.03], [0.33, 2.14, -0.03], [0.46, 2.08, -0.07]], [0.06, 0.066, 0.06], [0, 1, 0], 0.03, F),
    ...[0, 1, 2, 3, 4, 5, 6].flatMap((i) => loop([-0.03 + i * 0.012, 2.27 - i * 0.05, -0.12], [0.37, 2.17 - i * 0.022, -0.13], 0.03 + i * 0.024, 0.027 + (i % 2) * 0.006, 0.05)), slab([0.0, 2.1, -0.15], [0.33, 2.04, -0.17], [0, 1, 0], [0.13, 0.03], [0.1, 0.03], 0.03, F),
    ...[0, 1, 2, 3, 4].flatMap((i) => loop([0.4 + i * 0.008, 2.08 - i * 0.025, 0.02], [0.565 - i * 0.004, 2.0 - i * 0.03, -0.02], 0.05 + i * 0.035, 0.022, 0.035)), blob([0.48, 1.9, -0.02], [0.075, 0.16, 0.045], undefined, 0.02, F),
    // Between the dying man and her legs it comes down from his side to the rock, and behind him it closes the room between the legs.
    ...hang([[-0.4, 1.5, -0.2], [-0.53, 1.42, -0.12], [-0.58, 1.32, 0.02], [-0.55, 1.28, 0.13]], [[-0.45, 0.68, -0.26], [-0.62, 0.68, -0.18], [-0.66, 0.68, 0.0], [-0.6, 0.62, 0.17]], 10, 0.042, 0.03), slab([-0.48, 1.42, -0.02], [-0.52, 0.66, -0.02], [1, 0, 0.3], [0.08, 0.12], [0.13, 0.17], 0.03, F),
    ...[0, 1, 2, 3].flatMap((i) => loop([-0.49, 1.36 - i * 0.045, -0.2], [-0.6, 1.33 - i * 0.05, 0.14], 0.07 + i * 0.03, 0.026, 0)),
    ...hang([[-0.4, 1.75, -0.12], [-0.15, 1.75, -0.13], [0.0, 1.45, -0.14]], [[-0.42, 0.7, -0.16], [-0.12, 0.7, -0.16], [0.13, 0.7, -0.16]], 9, 0.042, 0.03), slab([-0.2, 1.72, -0.11], [-0.15, 0.68, -0.12], [1, 0, 0], [0.2, 0.05], [0.28, 0.08], 0.03, F),
  ];
  const sword = { name: 'sword', fine: 0.6, shapes: [slab([0.25, 0.222, 0.56], [0.72, 0.1, 0.52], [0.25, 0.7, 0.7], [0.036, 0.01], [0.012, 0.006], 0.004, { group: 's' }), limb([0.27, 0.215, 0.56], [0.12, 0.27, 0.56], 0.019, 0.019, 0.004, { group: 's' })] };
  const grain = (x, y, z) => (0.036 * (noise(x * 4.2, y * 7, z * 4.2) - 0.5) + 0.012 * (1 - 2 * Math.abs(2 * noise(x * 8 + y * 5, y * 13, z * 9) - 1))) * Math.min(1, Math.max(0.06, (z + 0.02) * 6)) * Math.min(1, Math.max(0, (y - 0.02) * 9));
  return [{ name: 'rock', shapes: rock(), skin: grain }, { name: 'cloth', fine: 0.75, shapes: cloth }, ...woman, ...dying, ...sitting, sword];
}
