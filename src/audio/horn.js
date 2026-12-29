/**
 * The horns of the cars. Two discs a third apart, as most cars have, worked out here: saws through a small horn. Every car has its own pitch.
 */
const LOUD = 0.2, HEARD = 110, MOST = 4;      // of a horn some metres away; metres it is heard; horns at once
const PITCH = [380, 450], THIRD = 1.24;       // Hz of the lower disc; the other one over it

export function createHorn(ctx, output) {
  const on = new Set();
  /** `at`: { x, z }, `ear`: { x, z, rightX, rightZ }, `own` 0 to 1: which horn it is; `long` in seconds, `times` it is pressed; `open`: no house between. */
  return (at, ear, { own = 0.5, long = 0.5, times = 1, open = true } = {}) => {
    const dx = at.x - ear.x, dz = at.z - ear.z, d = Math.hypot(dx, dz); if (d > HEARD || on.size >= MOST) return false;
    const now = ctx.currentTime + 0.01, level = ctx.createGain(), low = ctx.createBiquadFilter(), body = ctx.createBiquadFilter(), pan = ctx.createStereoPanner(), loud = LOUD * (open ? 1 : 0.45) * (1 - d / HEARD) / (1 + (d / 16) ** 1.3), end = now + times * (long + 0.09);
    low.type = 'lowpass'; low.frequency.value = (open ? 4200 : 900) / (1 + d / 70); body.type = 'peaking'; body.frequency.value = 1900; body.Q.value = 0.8; body.gain.value = 7; pan.pan.value = 0.85 * (dx * ear.rightX + dz * ear.rightZ) / Math.hypot(d, 4); level.gain.value = 0;
    for (let i = 0; i < times; i++) { const t = now + i * (long + 0.09); level.gain.setValueAtTime(0, t); level.gain.linearRampToValueAtTime(loud, t + 0.018); level.gain.setValueAtTime(loud, t + long - 0.03); level.gain.linearRampToValueAtTime(0, t + long); }
    const hz = PITCH[0] + (PITCH[1] - PITCH[0]) * own, voices = [hz, hz * THIRD].map((f) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(body); o.start(now); o.stop(end); return o; });
    body.connect(low).connect(level).connect(pan).connect(output); on.add(level); voices[0].onended = () => { on.delete(level); pan.disconnect(); }; return true;
  };
}
