/**
 * The horns of the cars. `horn` in public/cars/catalogue.json and service.json says which one a model has; all cars of a model sound alike. They are worked out here:
 * one or two discs or trumpets, each a saw through a small horn. All guessed: by size and make, not measured on the cars.
 */
const LOUD = 0.2, HEARD = 110, MOST = 4;      // of a horn some metres away; metres it is heard; horns at once
/** hz: of each disc; wave; ring: Hz where the horn is loudest, and how many dB; top: Hz above which little is left; level: to make all about as loud. */
export const HORNS = {
  beep: { name: 'Pito sencillo', hz: [440], wave: 'square', ring: [2300, 9], top: 5200, level: 0.72 },
  small: { name: 'Utilitario', hz: [415, 520], wave: 'sawtooth', ring: [2100, 7], top: 4600, level: 1 },
  french: { name: 'Francés', hz: [392, 494], wave: 'sawtooth', ring: [1500, 8], top: 3800, level: 1 },
  compact: { name: 'Compacto', hz: [370, 466], wave: 'sawtooth', ring: [1900, 7], top: 4400, level: 1 },
  german: { name: 'Alemán', hz: [335, 420], wave: 'sawtooth', ring: [1300, 7], top: 3600, level: 1 },
  asian: { name: 'Japonés', hz: [480, 570], wave: 'square', ring: [2600, 8], top: 5600, level: 0.6 },
  deep: { name: 'Todocamino', hz: [311, 392], wave: 'sawtooth', ring: [1100, 8], top: 3200, level: 1.05 },
  patrol: { name: 'Patrulla', hz: [349, 440, 523], wave: 'sawtooth', ring: [1700, 7], top: 4600, level: 0.85 },
  van: { name: 'Furgón', hz: [233, 294], wave: 'sawtooth', ring: [800, 9], top: 2600, level: 1.1 },
};

export function createHorn(ctx, output) {
  const on = new Set();
  /** `at`: { x, z }, `ear`: { x, z, rightX, rightZ }, `horn` of HORNS, `long` in seconds, `times` it is pressed; `open`: no house between. */
  return (at, ear, { horn = 'compact', long = 0.5, times = 1, open = true } = {}) => {
    const dx = at.x - ear.x, dz = at.z - ear.z, d = Math.hypot(dx, dz); if (d > HEARD || on.size >= MOST) return false;
    const { hz, wave, ring, top, level: own } = HORNS[horn] ?? HORNS.compact, now = ctx.currentTime + 0.01, level = ctx.createGain(), low = ctx.createBiquadFilter(), body = ctx.createBiquadFilter(), thin = ctx.createBiquadFilter(), pan = ctx.createStereoPanner(), loud = LOUD * own * (open ? 1 : 0.45) * (1 - d / HEARD) / (1 + (d / 16) ** 1.3), end = now + times * (long + 0.09);
    thin.type = 'highpass'; thin.frequency.value = hz[0] * 0.8; low.type = 'lowpass'; low.frequency.value = (open ? top : 900) / (1 + d / 70); body.type = 'peaking'; body.frequency.value = ring[0]; body.Q.value = 0.8; body.gain.value = ring[1]; pan.pan.value = 0.85 * (dx * ear.rightX + dz * ear.rightZ) / Math.hypot(d, 4); level.gain.value = 0;
    for (let i = 0; i < times; i++) { const t = now + i * (long + 0.09); level.gain.setValueAtTime(0, t); level.gain.linearRampToValueAtTime(loud, t + 0.018); level.gain.setValueAtTime(loud, t + long - 0.03); level.gain.linearRampToValueAtTime(0, t + long); }
    // a disc needs a moment to come up to its pitch
    const voices = hz.map((f) => { const o = ctx.createOscillator(); o.type = wave; o.frequency.setValueAtTime(f * 0.97, now); o.frequency.linearRampToValueAtTime(f, now + 0.05); o.connect(thin); o.start(now); o.stop(end); return o; });
    thin.connect(body).connect(low).connect(level).connect(pan).connect(output); on.add(level); voices[0].onended = () => { on.delete(level); pan.disconnect(); }; return true;
  };
}
