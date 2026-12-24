import { person, slab, limb, blob, bend, move, vec } from './figure.js';

/**
 * The monument to the Castellers (Francesc Anglès, 1999): a tower of four men a floor, four floors on the crowd, two bent over them, one crouching and the child
 * with its hand up; three musicians and a man who calls stand apart. Measured in seven panoramas to some 5 cm: axis, floors, width of the crowd, places of the four.
 * Read by eye in photographs (local/landmarks/castellers): the poses. Guessed: who stands how in the crowd, and what is hidden in it.
 */
const { add, mix, sub, unit } = vec, TAU = Math.PI * 2;
export const AXIS = [-540.95, -167.0];
/** Height of the shoulders each floor stands on, over the foot of the monument (29.55 m above the sea). */
export const FLOOR = [1.72, 3.18, 4.63, 6.09, 7.54], SIDE = 0.47;

/** Poses, each a figure on the ground looking towards +z (the middle of the tower): baked once, stood in many places. */
export function poses() {
  const C = { dress: 'casteller', hair: 'kerchief' }, out = {}, lean = (k) => ({ waist: [0, 1.07, 0.03 * k], chest: [0, 1.27, 0.1 * k], neck: [0, 1.43, 0.17 * k], lShoulder: [0.175, 1.38, 0.13 * k], rShoulder: [-0.175, 1.38, 0.13 * k] });
  // the crowd: chest against the one before, arms on the neighbours, close and upright
  const crowd = (k, j, o = {}) => person({ ...lean(k), head: [0, 1.57, 0.25 * k], look: [0, -0.45, 1], crown: [0, 1, 0.4], lAnkle: [0.12, 0.075, 0.02], rAnkle: [-0.12, 0.075, -0.07], ...j }, { ...C, ...o });
  out.push0 = crowd(0.8, { lWrist: [0.47, 1.36, 0.36], lElbow: [0.42, 1.25, 0.14], rWrist: [-0.47, 1.36, 0.36], rElbow: [-0.42, 1.25, 0.14], lPalm: [0, -1, 0.2], rPalm: [0, -1, 0.2] });
  out.push1 = crowd(0.7, { look: [0.8, -0.3, 0.7], lWrist: [0.5, 1.12, 0.05], lElbow: [0.38, 1.17, -0.1], rWrist: [-0.3, 1.45, 0.52], lAnkle: [0.16, 0.075, -0.1], rAnkle: [-0.09, 0.075, 0.03] });
  out.push2 = crowd(0.9, { look: [-0.7, -0.35, 0.8], lWrist: [0.2, 1.5, 0.62], rWrist: [-0.52, 1.05, 0.12], rElbow: [-0.41, 1.15, -0.08], lAnkle: [0.1, 0.075, -0.13], rAnkle: [-0.17, 0.075, 0.0] });
  out.push3 = crowd(0.4, { look: [0.15, 0.25, 1], crown: [0, 1, -0.2], lWrist: [0.34, 1.78, 0.42], lTip: [0.35, 1.93, 0.48], rWrist: [-0.47, 1.33, 0.3], rElbow: [-0.41, 1.22, 0.08] });
  out.push4 = crowd(0.8, { look: [0.3, -0.8, 0.7], lWrist: [0.36, 1.42, 0.5], rWrist: [-0.36, 1.42, 0.5], lAnkle: [0.08, 0.075, 0.02], rAnkle: [-0.14, 0.075, -0.12] }, { hair: 'tail', sex: 'woman' });
  out.push5 = crowd(0.9, { look: [-0.2, 0.55, 1], crown: [0, 1, -0.45], lWrist: [0.2, 1.86, 0.4], lElbow: [0.31, 1.62, 0.2], lTip: [0.17, 2.02, 0.45], rWrist: [-0.2, 1.8, 0.45], rElbow: [-0.33, 1.58, 0.2], rTip: [-0.17, 1.96, 0.5], lAnkle: [0.13, 0.075, 0.06], rAnkle: [-0.12, 0.075, -0.16] });
  out.push6 = crowd(0.7, { look: [1, 0.05, 0.35], lWrist: [0.55, 1.4, 0.16], lElbow: [0.42, 1.24, 0.03], rWrist: [-0.5, 1.42, 0.2], rElbow: [-0.41, 1.28, 0.03], lPalm: [0, -1, 0], rPalm: [0, -1, 0], lAnkle: [0.17, 0.075, -0.02], rAnkle: [-0.16, 0.075, 0.03] }, { hair: 'short' });
  out.push7 = crowd(1.05, { look: [-0.9, -0.2, 0.5], pelvis: [0.03, 0.92, -0.02], lWrist: [0.12, 1.42, 0.46], lElbow: [0.34, 1.24, 0.24], rWrist: [-0.24, 0.98, 0.2], rElbow: [-0.42, 1.12, -0.02], rTip: [-0.12, 0.96, 0.28], lAnkle: [0.09, 0.075, -0.17], rAnkle: [-0.2, 0.075, 0.04], }, { build: 1.1, hair: 'short' });
  // further in only heads, shoulders and arms are seen
  const inner = (j, o) => person({ ...lean(1.5), head: [0, 1.56, 0.34], look: [0, -0.7, 1], crown: [0, 0.8, 0.7], ...j }, { ...C, without: ['legs'], ...o }).map((p) => ({ ...p, shapes: p.shapes.filter((s) => s.a[1] > 1.1) }));
  out.in0 = inner({ lWrist: [0.32, 1.52, 0.6], rWrist: [-0.35, 1.47, 0.52] }); out.in1 = inner({ look: [0.9, -0.3, 0.6], lWrist: [0.12, 1.72, 0.72], rWrist: [-0.4, 1.4, 0.5] });
  out.in2 = inner({ look: [-0.8, 0.2, 0.7], crown: [0, 1, 0], lWrist: [0.36, 1.66, 0.6], rWrist: [-0.1, 1.78, 0.68] }, { hair: 'short' });
  // those next to the tower hold the legs of its first floor
  out.hold = inner({ head: [0, 1.52, 0.2], look: [0, 0.1, 1], crown: [0, 1, -0.1], lWrist: [0.13, 2.0, 0.56], lTip: [0.1, 2.15, 0.6], lPalm: [-1, 0, 0.3], rWrist: [-0.12, 2.08, 0.53], rTip: [-0.09, 2.22, 0.58], rPalm: [1, 0, 0.3] });
  // the tower: feet on the shoulders of the man below, arms over those of the two beside
  const at = (t, y, r) => [Math.sin(t) * r, y, SIDE - Math.cos(t) * r];
  const tower = (j, o) => person({ waist: [0, 1.06, 0.02], chest: [0, 1.27, 0.04], neck: [0, 1.42, 0.07], head: [0, 1.555, 0.11], look: [0, -0.6, 1], crown: [0, 1, 0.45], lShoulder: [0.172, 1.375, 0.05], rShoulder: [-0.172, 1.375, 0.05],
    lWrist: at(1.12, 1.4, 0.43), lElbow: [0.36, 1.26, 0.11], lTip: at(1.45, 1.43, 0.46), lPalm: [0, -1, 0], rWrist: at(-1.12, 1.42, 0.45), rElbow: [-0.36, 1.27, 0.1], rTip: at(-1.45, 1.44, 0.48), rPalm: [0, -1, 0],
    lAnkle: [0.135, 0.075, -0.01], rAnkle: [-0.135, 0.075, -0.01], lToe: [0.15, 0.0, 0.16], rToe: [-0.15, 0.0, 0.16], ...j }, { ...C, ...o });
  out.up0 = tower({}); out.up1 = tower({ look: [0.7, -0.5, 0.8], lBend: [0.35, 0, 1], lHip: [0.095, 0.9, -0.02], rAnkle: [-0.13, 0.075, 0.02] }); out.up3 = tower({ look: [0.2, 0.5, 1], crown: [0, 1, -0.3], rBend: [-0.3, 0, 1], rHip: [-0.1, 0.9, 0.02], lAnkle: [0.12, 0.075, -0.03] }, { hair: 'short', build: 0.96 }); out.up2 = tower({ look: [-0.75, -0.2, 0.7], pelvis: [0.02, 0.93, -0.03], rHip: [-0.075, 0.9, -0.03], lHip: [0.11, 0.9, -0.03], rBend: [-0.4, 0, 1] });
  // the lowest floor stands wide on the men in the crowd
  out.low = tower({ lAnkle: [0.21, 0.075, -0.13], rAnkle: [-0.21, 0.075, -0.13], lToe: [0.25, 0, 0.04], rToe: [-0.25, 0, 0.04] }, { build: 1.12 });
  return out;
}

/** The three at the top, as one piece: x and z about the axis, y over the foot of the monument. The two bent ones face each other along x. */
export function crown() {
  const f = FLOOR[4], C = { dress: 'casteller', hair: 'kerchief' }, parts = [];
  // each has a foot on two shoulders, z apart, and lies with his chest over the middle; k is his size
  for (const q of [1, -1]) {
    const k = 0.9, P = (x, y, z) => [(z * 1) / k, y / k, (x) / k];   // own frame: looks along +z, that is from the side to the middle
    parts.push(...person({
      pelvis: P(-0.47, 0.8, 0), waist: P(-0.36, 0.93, 0), chest: P(-0.2, 1.05, 0), neck: P(-0.06, 1.12, 0), head: P(0.08, 1.1, q * 0.11), look: [0, -1, 0.5], crown: [0, 0.35, 1], lShoulder: P(-0.1, 1.11, 0.15), rShoulder: P(-0.1, 1.11, -0.15),
      lHip: P(-0.47, 0.78, 0.085), rHip: P(-0.47, 0.78, -0.085), lKnee: P(-0.5, 0.42, 0.22), rKnee: P(-0.5, 0.42, -0.22), lAnkle: P(-0.36, 0.07, 0.3), rAnkle: P(-0.36, 0.07, -0.3), lToe: P(-0.2, 0.01, 0.3), rToe: P(-0.2, 0.01, -0.3),
      lWrist: P(0.28, 1.1, 0.2), rWrist: P(0.28, 1.1, -0.2), lElbow: P(0.08, 1.06, 0.29), rElbow: P(0.08, 1.06, -0.29), lTip: P(0.42, 1.08, 0.15), rTip: P(0.42, 1.08, -0.15), lPalm: [0, -1, 0], rPalm: [0, -1, 0],
    }, { ...C, scale: k, turn: q * Math.PI / 2, at: [0, f, 0] }));
  }
  // the one who crouches between them
  const y = f + 1.12, S = (p) => p.map((v) => v / 0.72);
  parts.push(...person({ pelvis: S([0, 0.17, -0.12]), waist: S([0, 0.27, -0.12]), chest: S([0, 0.4, -0.05]), neck: S([0, 0.49, 0.03]), head: S([0, 0.55, 0.12]), look: [0.4, -0.3, 1], crown: [0, 1, 0.4], lShoulder: S([0.11, 0.46, 0.0]), rShoulder: S([-0.11, 0.46, 0.0]), lWrist: S([0.17, 0.16, 0.16]), rWrist: S([-0.17, 0.16, 0.16]),
    lHip: S([0.07, 0.16, -0.12]), rHip: S([-0.07, 0.16, -0.12]), lKnee: S([0.17, 0.27, 0.13]), rKnee: S([-0.17, 0.27, 0.13]), lAnkle: S([0.17, 0.03, -0.02]), rAnkle: S([-0.17, 0.03, -0.02]) }, { ...C, scale: 0.72, at: [0, y - 0.02, 0.02], turn: 2.8 }));
  // the child astride his back, right hand up
  const e = 0.7, E = (p) => p.map((v) => v / e);
  parts.push(...person({ pelvis: E([0, 0.56, 0]), waist: E([0, 0.67, 0.01]), chest: E([0.01, 0.8, 0.03]), neck: E([0, 0.91, 0.05]), head: E([0.02, 1.02, 0.08]), look: [-0.1, 0, 1], rShoulder: E([-0.13, 0.88, 0.04]), lShoulder: E([0.12, 0.85, 0.04]), rElbow: E([-0.25, 1.0, 0.06]), rWrist: E([-0.22, 1.18, 0.07]), rTip: E([-0.21, 1.31, 0.08]), rPalm: [0, 0, 1], lWrist: E([0.1, 0.56, 0.16]),
    lHip: E([0.06, 0.54, 0]), rHip: E([-0.06, 0.54, 0]), lKnee: E([0.15, 0.3, 0.06]), rKnee: E([-0.15, 0.3, 0.06]), lAnkle: E([0.22, 0.05, 0]), rAnkle: E([-0.22, 0.05, 0]) }, { ...C, scale: e, at: [0, f + 1.13, -0.02], turn: Math.PI }));
  return parts;
}

/** Those apart: their places [x, z] and where they look. */
export const APART = [['flute', -542.34, -170.97], ['girl', -541.54, -171.18], ['drum', -540.88, -171.21], ['caller', -538.56, -163.19]];
export function apart() {
  const C = { dress: 'casteller', hair: 'kerchief' }, up = { look: [0, 0.35, 1], crown: [0, 1, -0.3] };
  const pipe = (from, to) => ({ name: 'pipe', fine: 0.6, shapes: [limb(from, mix(from, to, 0.2), 0.007, 0.012, 0.004), limb(mix(from, to, 0.18), mix(from, to, 0.7), 0.0155, 0.018, 0.004), limb(mix(from, to, 0.68), to, 0.022, 0.042, 0.004), { ...limb(mix(from, to, 0.92), add(to, sub(to, from), 0.12), 0.02, 0.034, 0.003), cut: true }] });
  const flute = (o) => [...person({ ...up, lWrist: [0.07, 1.6, 0.4], lElbow: [0.29, 1.32, 0.23], lTip: [0.0, 1.7, 0.46], lPalm: [-0.7, 0.2, 0.5], rWrist: [-0.07, 1.575, 0.27], rElbow: [-0.3, 1.3, 0.16], rTip: [-0.02, 1.69, 0.32], rPalm: [0.8, 0, 0.4], lHand: 'soft', rHand: 'soft' }, { ...C, ...o }), ...move([pipe([0, 1.61, 0.12], [0, 1.72, 0.62])], { scale: o.scale || 1 })];
  // the drum hangs at the left hip, its skin leaning to the front
  const c = [0.1, 0.83, 0.3], t = unit([0.05, 1, -0.38]), end = (k) => add(c, t, k), drum = { name: 'drum', fine: 0.8, shapes: [
    slab(end(-0.12), end(0.12), [1, 0, 0], [0.168, 0.168], [0.168, 0.168], 0.004), ...[0.14, -0.14].map((k) => ({ ...slab(end(k - 0.012), end(k + 0.012), [1, 0, 0], [0.183, 0.183], [0.183, 0.183], 0.004) })),
    ...Array.from({ length: 10 }, (_, i) => { const s = slab(end(-0.12), end(0.12), [1, 0, 0], [0.17, 0.17], [0.17, 0.17]), a = i / 10 * TAU, b = (i + 0.5) / 10 * TAU, p = (k, w) => add(add(end(k), s.s, Math.cos(w) * 0.176), s.n, Math.sin(w) * 0.176); return [limb(p(-0.13, a), p(0.13, b), 0.007, 0.007, 0.004), limb(p(0.13, b), p(-0.13, a + TAU / 10), 0.007, 0.007, 0.004)]; }).flat()] };
  // a drum is flat at both ends
  for (const s of drum.shapes.slice(0, 3)) s.flat = true;
  const stick = (a, b) => limb(a, b, 0.008, 0.01, 0.003), sticks = { name: 'sticks', fine: 0.5, shapes: [stick([-0.13, 1.05, 0.27], [0.13, 1.02, 0.42]), stick([0.33, 1.08, 0.33], [0.1, 1.01, 0.3])] };
  return {
    flute: flute({ beard: false }), girl: flute({ hair: 'tail', sex: 'woman', scale: 0.9 }),
    drum: [...person({ ...up, look: [0, 0.2, 1], rWrist: [-0.13, 1.06, 0.26], rElbow: [-0.31, 1.13, 0.02], rTip: [-0.02, 1.0, 0.33], rPalm: [0.2, -1, 0], lWrist: [0.32, 1.09, 0.32], lElbow: [0.31, 1.14, 0.02], lTip: [0.22, 1.02, 0.42], lPalm: [-0.4, -1, 0], lHand: 'fist', rHand: 'fist' }, C), drum, sticks],
    caller: person({ look: [0, 0.42, 1], crown: [0, 1, -0.38], lWrist: [0.12, 1.56, 0.21], lElbow: [0.36, 1.3, 0.13], lTip: [0.09, 1.71, 0.19], lPalm: [-1, 0, 0.2], rWrist: [-0.3, 0.9, 0.12], rTip: [-0.33, 0.74, 0.17], lAnkle: [0.13, 0.075, 0.08], rAnkle: [-0.12, 0.075, -0.14] }, C),
  };
}
