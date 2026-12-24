import { blob, block, limb, noise, person, slab, tube } from './figure.js';

/**
 * Roger de Llúria (Feliu Ferrer, 1889) and the child with the goose of the fountain. Read by eye in photographs from all sides (local/landmarks/balco):
 * right arm up with the baton, coif of mail, left hand on the hilt of the sword that stands before his left leg, the cloak thrown over his left arm.
 * Heights from the laser: the baton ends 3.25 m over the stone. Poses are for a man of 1.75 m; SCALE makes the statue.
 */
const SCALE = 1.6;
/** 0 in the hollow of a fold, 1 on its back: sharp below and round above, as cloth is. */
const ridge = (t) => Math.pow(Math.abs(Math.cos(t * Math.PI / 2)), 0.8);
const G = (group) => ({ group });

export function admiral() {
  const parts = person({
    pelvis: [0.02, 0.95, 0], waist: [0.015, 1.1, 0.01], chest: [0, 1.32, 0.0], neck: [-0.005, 1.49, 0.0], head: [0.0, 1.645, 0.03], look: [-0.2, -0.02, 1],
    rShoulder: [-0.185, 1.44, 0.0], rElbow: [-0.40, 1.36, 0.10], rWrist: [-0.345, 1.625, 0.2], rTip: [-0.335, 1.78, 0.225], rPalm: [1, 0, 0.35], rHand: 'fist',
    lShoulder: [0.185, 1.42, 0.0], lElbow: [0.30, 1.15, 0.0], lWrist: [0.205, 1.03, 0.2], lTip: [0.115, 0.985, 0.27], lPalm: [0, -1, 0.1], lHand: 'fist',
    rHip: [-0.075, 0.91, 0], rKnee: [-0.1, 0.5, 0.1], rAnkle: [-0.115, 0.075, 0.03], rToe: [-0.17, 0.03, 0.22], lHip: [0.11, 0.92, 0], lKnee: [0.15, 0.5, 0.02], lAnkle: [0.18, 0.075, -0.12], lToe: [0.27, 0.03, 0.05],
  }, { build: 1.02, head: 1.0, hair: 'bald' });
  const C = G('cloak');
  const tunic = [slab([0, 1.41, 0], [0.01, 1.12, 0.005], [1, 0, 0], [0.18, 0.132], [0.148, 0.12], 0.05, G('tunic')),
    slab([0.012, 1.085, 0.005], [0.014, 1.045, 0.005], [1, 0, 0], [0.16, 0.13], [0.163, 0.132], 0.006, G('belt')), slab([0.0, 1.08, 0.135], [0.03, 0.98, 0.16], [1, 0, 0], [0.024, 0.012], [0.032, 0.012], 0.01, G('belt'))];
  // the lion on his breast, walking
  const lion = tube([[-0.075, 1.29, 0.148], [-0.02, 1.265, 0.158], [0.04, 1.255, 0.155], [0.075, 1.225, 0.142]], [0.021, 0.018, 0.015, 0.02], [1, 0, 0], 0.012, G('lion')).concat(blob([-0.09, 1.32, 0.146], [0.03, 0.03, 0.016], undefined, 0.012, G('lion')),
    ...[[[-0.085, 1.29, 0.148], [-0.13, 1.265, 0.132]], [[-0.055, 1.27, 0.152], [-0.085, 1.21, 0.146]], [[0.07, 1.22, 0.142], [0.035, 1.18, 0.142]], [[0.08, 1.22, 0.138], [0.095, 1.165, 0.124]]].map(([a, b]) => limb(a, b, 0.0095, 0.008, 0.008, G('lion'))), tube([[0.08, 1.24, 0.138], [0.115, 1.27, 0.12], [0.1, 1.32, 0.13], [0.125, 1.35, 0.112]], [0.007, 0.007, 0.006, 0.011], [1, 0, 0], 0.006, G('lion')));
  const skirt = [slab([0.013, 1.03, 0.005], [0.02, 0.62, 0.015], [1, 0, 0], [0.155, 0.125], [0.205, 0.165], 0.03, G('skirt')), block([0.02, 0.45, 0.015], [0.34, 0.14, 0.34], 0.01, undefined, 0.012, { cut: true, ...G('skirt') })];
  const pleats = (x, y, z) => Math.min(1, Math.max(0, (1.02 - y) * 5)) * 0.024 * ridge(Math.atan2(x - 0.015, z) * 5.4 + 0.9 * noise(x * 5, y * 3, z * 5)) + 0.006 * (noise(x * 14, y * 5, z * 14) - 0.5);
  const greaves = [[-0.1, 0.5, 0.1, -0.115, 0.1, 0.03], [0.15, 0.5, 0.02, 0.18, 0.1, -0.12]].flatMap(([x, y, z, a, b, c]) => [limb([x, y - 0.07, z - 0.005], [a, b, c], 0.064, 0.045, 0.02, G('greave')), blob([x, y, z + 0.02], [0.062, 0.06, 0.055], undefined, 0.02, G('greave'))]);
  // iron cap with a band and a crest; under it the mail hangs beside the face on to the shoulders, and covers the left one
  const cap = [blob([0, 1.688, 0.002], [0.098, 0.105, 0.116], undefined, 0.02, G('cap')), block([0, 1.578, 0.08], [0.2, 0.104, 0.2], 0.004, undefined, 0.004, { cut: true, ...G('cap') })];
  const stamped = (x, y, z) => { const a = Math.atan2(x, z), h = (y - 1.683) / 0.1; return 0.005 * Math.exp(-((h / 0.09) ** 2)) + 0.006 * Math.exp(-((x / 0.008) ** 2)) * (h > 0.1 ? 1 : 0) + 0.0025 * Math.cos(a * 9) * Math.exp(-(((h - 0.38) / 0.2) ** 2)); };
  const mail = [...[-1, 1].flatMap((e) => [slab([e * 0.087, 1.675, -0.012], [e * 0.09, 1.55, 0.0], [0, 0, 1], [0.062, 0.017], [0.058, 0.018], 0.02, G('mail')), slab([e * 0.09, 1.55, 0.0], [e * 0.115, 1.465, 0.055], [0, 0, 1], [0.058, 0.018], [0.05, 0.02], 0.02, G('mail'))]), slab([0, 1.67, -0.085], [0, 1.47, -0.1], [1, 0, 0], [0.085, 0.024], [0.13, 0.034], 0.03, G('mail')),
    ...tube([[-0.15, 1.475, 0.02], [-0.1, 1.44, 0.105], [0, 1.418, 0.132], [0.1, 1.435, 0.108], [0.155, 1.475, 0.02]], [0.032, 0.03, 0.03, 0.03, 0.034], [0, 1, 0], 0.02, G('mail')), limb([0.17, 1.425, 0], [0.245, 1.27, 0.0], 0.082, 0.078, 0.02, G('sleeve'))];
  const rings = (x, y, z) => { const a = Math.atan2(x - (x > 0.17 ? 0.2 : 0), z); return 0.0022 * Math.sin(y * 260) * Math.sin(a * (x > 0.17 ? 24 : 34)) + 0.004 * (noise(x * 14, y * 12, z * 14) - 0.5); };
  // heavy brows, cheekbones and a hard jaw over the plain head
  const frown = [limb([-0.062, 1.672, 0.092], [-0.02, 1.664, 0.118], 0.0095, 0.0085, 0.008, G('head')), limb([0.03, 1.671, 0.103], [-0.012, 1.664, 0.119], 0.0095, 0.0085, 0.008, G('head')), blob([-0.012, 1.55, 0.098], [0.032, 0.021, 0.026], undefined, 0.02, G('head')), ...[-1, 1].map((e) => blob([e * 0.047 - 0.012, 1.588, 0.055], [0.022, 0.034, 0.038], undefined, 0.02, G('head'))), ...[-1, 1].map((e) => limb([e * 0.022 - 0.012, 1.618, 0.108], [e * 0.034 - 0.012, 1.588, 0.1], 0.005, 0.005, 0.006, G('head'))), limb([-0.005, 1.6, 0.03], [0, 1.46, 0.0], 0.06, 0.066, 0.03, G('head'))];
  parts.find((p) => p.name === 'head').shapes.push(...frown);
  // The cloak lies across the back from shoulder to shoulder; its left half is drawn up over the hip and hangs from the arm, the rest falls straight and sweeps to the right on the ground.
  const back = [slab([0.0, 1.455, -0.07], [0.0, 1.2, -0.125], [1, 0, 0], [0.205, 0.06], [0.215, 0.062], 0.05, C), slab([0.0, 1.2, -0.125], [0.0, 0.6, -0.165], [1, 0, 0], [0.215, 0.062], [0.215, 0.07], 0.06, C), slab([0.0, 0.6, -0.165], [-0.02, 0.05, -0.2], [1, 0, 0], [0.215, 0.07], [0.27, 0.1], 0.06, C), slab([0.1, 0.05, -0.2], [-0.2, 0.03, -0.23], [0, 0, 1], [0.1, 0.04], [0.07, 0.03], 0.05, C)];
  const side = [...tube([[0.06, 1.36, -0.14], [0.19, 1.22, -0.17], [0.31, 1.08, -0.13], [0.36, 1.0, -0.02], [0.31, 0.98, 0.075]], [0.06, 0.085, 0.1, 0.085, 0.04], [0, 1, 0.3], 0.05, C), slab([0.27, 1.05, -0.12], [0.29, 0.62, -0.1], [0.4, 0, 1], [0.12, 0.05], [0.13, 0.05], 0.05, C), slab([0.29, 0.62, -0.1], [0.27, 0.16, -0.12], [0.4, 0, 1], [0.13, 0.05], [0.15, 0.055], 0.05, C)];
  // from the raised arm the sleeve of the cloak bulges and hangs in a point
  const sleeve = [blob([-0.29, 1.35, 0.045], [0.09, 0.1, 0.085], [[1, 0.4, 0.3], [-0.3, 1, 0]], 0.05, C), blob([-0.35, 1.27, 0.07], [0.055, 0.08, 0.06], undefined, 0.04, C), slab([-0.255, 1.33, -0.03], [-0.25, 0.86, -0.1], [1, 0, 0.7], [0.11, 0.035], [0.075, 0.035], 0.05, C), slab([-0.25, 0.86, -0.1], [-0.215, 0.6, -0.14], [1, 0, 0.7], [0.075, 0.035], [0.035, 0.03], 0.04, C)];
  /** Folds with narrow backs and wide hollows; `t` counts them across, `w` lets each have a depth of its own. */
  const crease = (t, w) => { const f = t - Math.floor(t) - 0.5; return (0.35 + 0.65 * noise(Math.floor(t) * 7.3 + 0.5, w, 0.5)) * Math.exp(-((f / 0.2) ** 2)); };
  const cloth = (x, y, z) => {
    const w = 0.12 * noise(x * 4, y * 2, z * 4) + 0.03 * noise(x * 12, y * 5, z * 12), drop = 1.4 - y, sweep = x + 0.1 * drop * drop + w * 0.5, left = Math.min(1, Math.max(0, (x - 0.06 + (y - 1.0) * 0.12) * 9)), high = Math.min(1, Math.max(0, (y - 0.82) * 4));
    const fall = crease(sweep * 13, y * 1.3), slung = crease((x * 0.62 + (y - 1.15) + z * 0.5 + w * 0.6) * 11, x * 2), hang = crease((Math.atan2(x - 0.24, z + 0.1) * 1.5 + w * 3), y), arm = crease((y * 0.7 - x * 0.7 + w) * 12, z);
    const mixed = x < -0.2 && y > 1.12 ? arm : fall * (1 - left) + (slung * high + hang * (1 - high)) * left;
    return 0.036 * mixed + 0.006 * (noise(x * 22, y * 9, z * 22) - 0.5) - 0.008;
  };
  const sword = { name: 'sword', fine: 0.6, shapes: [slab([0.115, 0.97, 0.265], [0.085, 0.03, 0.235], [1, 0, 0.1], [0.034, 0.014], [0.02, 0.012], 0.005, G('s')), slab([0.02, 0.965, 0.255], [0.21, 0.98, 0.28], [0, 1, 0], [0.017, 0.013], [0.017, 0.013], 0.004, G('s')),
    limb([0.117, 0.98, 0.268], [0.122, 1.1, 0.275], 0.017, 0.015, 0.004, G('s')), blob([0.123, 1.115, 0.276], [0.034, 0.034, 0.02], undefined, 0.004, G('s'))] };
  const baton = { name: 'baton', fine: 0.6, shapes: [limb([-0.375, 1.5, 0.19], [-0.315, 1.985, 0.262], 0.0225, 0.0225, 0.004, G('b'))] };
  // a bollard with a coil of rope behind his right foot, all on a slab of bronze
  const foot = { name: 'foot', shapes: [block([0.02, -0.03, 0], [0.42, 0.045, 0.42], 0.012, undefined, 0.02, G('slab')), limb([-0.27, 0.0, -0.13], [-0.26, 0.24, -0.13], 0.095, 0.075, 0.02, G('post')), blob([-0.26, 0.26, -0.13], [0.105, 0.04, 0.105], undefined, 0.02, G('post')),
    ...[0, 1, 2].flatMap((k) => tube(Array.from({ length: 11 }, (_, i) => [-0.25 + Math.cos(i * 0.628) * (0.13 - k * 0.012), 0.035 + k * 0.05, -0.12 + Math.sin(i * 0.628) * (0.13 - k * 0.012)]), Array(11).fill(0.026), [0, 1, 0], 0.01, G('rope'), 1))] };
  const inner = parts.map((p) => (p.name === 'body' ? { ...p, fine: 1.25 } : p.name === 'head' ? { ...p, fine: 0.3 } : p));
  return grow([...inner, { name: 'dress', fine: 0.9, shapes: [...tunic, ...greaves], skin: (x, y, z) => 0.01 * (noise(x * 9, y * 11, z * 9) - 0.5) }, { name: 'lion', fine: 0.42, shapes: lion }, { name: 'skirt', fine: 0.7, shapes: skirt, skin: pleats }, { name: 'cap', fine: 0.36, shapes: cap, skin: stamped }, { name: 'mail', fine: 0.42, shapes: mail, skin: rings },
    { name: 'cloak', fine: 0.62, shapes: [...back, ...side, ...sleeve], skin: cloth }, sword, baton, foot], SCALE);
}

/** The same volumes larger, about the origin; skins follow. */
function grow(parts, k) {
  const s = (v) => ({ ...v, a: v.a.map((q) => q * k), l: v.l * k, k: v.k * k, ...(v.round ? { round: v.round.map((r) => r * k) } : v.box ? { box: v.box.map((r) => r * k), edge: v.edge * k } : { wa: v.wa * k, da: v.da * k, wb: v.wb * k, db: v.db * k }) });
  return parts.map((p) => ({ ...p, shapes: p.shapes.map(s), ...(p.skin ? { skin: (x, y, z) => p.skin(x / k, y / k, z / k) * k } : {}) }));
}

/** Marble child of about 0.9 m who holds a goose by its neck, beak up: the spout of the fountain. */
export function gooseboy() {
  const child = person({
    pelvis: [0, 0.72, 0], waist: [0, 0.88, 0.0], chest: [0, 1.06, 0.03], neck: [0, 1.22, 0.05], head: [0.02, 1.42, 0.08], look: [0.35, 0.05, 1], lShoulder: [0.145, 1.18, 0.03], rShoulder: [-0.145, 1.18, 0.03],
    lElbow: [0.27, 0.98, 0.15], lWrist: [0.07, 1.02, 0.3], rElbow: [-0.28, 0.9, 0.12], rWrist: [-0.12, 0.88, 0.3],
    lHip: [0.085, 0.69, 0], rHip: [-0.085, 0.69, 0], lKnee: [0.12, 0.38, 0.06], rKnee: [-0.17, 0.38, 0.0], lAnkle: [0.15, 0.075, -0.02], rAnkle: [-0.22, 0.075, -0.12],
  }, { build: 1.42, head: 1.5, hair: 'long', hands: 'none' });
  const paws = [blob([0.0, 1.04, 0.34], [0.07, 0.04, 0.045]), blob([-0.06, 0.87, 0.33], [0.07, 0.04, 0.045])], g = G('goose');
  const goose = [blob([0.1, 0.5, 0.3], [0.2, 0.3, 0.2], [[1, 0, 0], [0.25, 1, 0.1]], 0.05, g), blob([0.0, 0.42, 0.42], [0.12, 0.24, 0.07], [[1, 0, 0], [0.3, 1, 0]], 0.03, g), slab([0.17, 0.3, 0.24], [0.3, 0.03, 0.16], [1, 0, 0.6], [0.13, 0.05], [0.06, 0.02], 0.04, g),
    ...tube([[0.05, 0.75, 0.34], [0.0, 0.98, 0.42], [-0.02, 1.2, 0.43], [-0.04, 1.38, 0.4]], [0.1, 0.07, 0.055, 0.052], [1, 0, 0], 0.03, g), blob([-0.05, 1.42, 0.42], [0.062, 0.075, 0.07], undefined, 0.02, g),
    limb([-0.06, 1.46, 0.44], [-0.1, 1.62, 0.5], 0.03, 0.014, 0.01, g), limb([-0.03, 1.46, 0.46], [0.02, 1.6, 0.56], 0.026, 0.012, 0.01, g), limb([0.02, 0.24, 0.32], [0.0, 0.02, 0.34], 0.03, 0.026, 0.02, g)];
  return grow([...child, { name: 'paws', shapes: paws }, { name: 'goose', fine: 0.8, shapes: goose }, { name: 'base', shapes: [block([0, -0.05, 0.12], [0.42, 0.07, 0.42], 0.015)] }], 0.6);
}
