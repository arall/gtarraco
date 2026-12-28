/** A helicopter: noise that four blades chop at 395 turns a minute, and the whine of its turbines. Made here, by ear; no recording. */
const BEATS = 395 / 60 * 4, HEARD = 420, LOUD = 0.5;

export function createRotor(ctx, output, noise) {
  const all = ctx.createGain(), pan = ctx.createStereoPanner(), air = ctx.createBiquadFilter(), wash = ctx.createBufferSource(), low = ctx.createBiquadFilter(), chop = ctx.createGain(), beat = ctx.createOscillator(), deep = ctx.createGain(), whine = ctx.createOscillator(), thin = ctx.createGain();
  all.gain.value = 0; air.type = 'lowpass'; wash.buffer = noise; wash.loop = true; low.type = 'lowpass'; low.frequency.value = 420; chop.gain.value = 0.45; beat.type = 'sawtooth'; beat.frequency.value = BEATS; deep.gain.value = 0.42; whine.type = 'triangle'; whine.frequency.value = 1480; thin.gain.value = 0.012;
  beat.connect(deep).connect(chop.gain); wash.connect(low).connect(chop).connect(air); whine.connect(thin).connect(air); air.connect(all).connect(pan).connect(output); for (const s of [beat, wash, whine]) s.start();
  /** `at`: { x, z, up } or null, `up` metres over the ear. */
  return (at, ear) => {
    const now = ctx.currentTime, dx = at ? at.x - ear.x : 0, dz = at ? at.z - ear.z : 0, d = at ? Math.hypot(dx, dz, at.up) : HEARD, near = Math.max(0, 1 - d / HEARD);
    all.gain.cancelScheduledValues(now); all.gain.setTargetAtTime(LOUD * near / (1 + (d / 90) ** 2), now, 0.1); all.gain.setTargetAtTime(0, now + 0.4, 0.15);   // silent when the game stands still
    if (near) { air.frequency.setTargetAtTime(400 + 3200 / (1 + d / 80), now, 0.1); pan.pan.setTargetAtTime(0.8 * (dx * ear.rightX + dz * ear.rightZ) / Math.max(d, 5), now, 0.1); }
  };
}
