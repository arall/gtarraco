/** The siren of the police: two tones in turn, dulled with distance. */
const HIGH = 580, LOW = 435, TURN = 0.55, LOUD = 0.16, HEARD = 220;

export function createSiren(ctx, output) {
  const all = ctx.createGain(), tone = ctx.createOscillator(), body = ctx.createBiquadFilter(), pan = ctx.createStereoPanner(); all.gain.value = 0;
  tone.type = 'sawtooth'; body.type = 'lowpass'; body.Q.value = 0.7; tone.connect(body).connect(all).connect(pan).connect(output); tone.start();
  /** `at`: { x, z } of the nearest one, or null; `ear`: { x, z, rightX, rightZ }. */
  return (at, ear) => {
    const now = ctx.currentTime, dx = at ? at.x - ear.x : 0, dz = at ? at.z - ear.z : 0, d = Math.hypot(dx, dz), on = at && d < HEARD;
    all.gain.cancelScheduledValues(now); all.gain.setTargetAtTime(on ? LOUD * (1 - d / HEARD) / (1 + (d / 30) ** 2) : 0, now, 0.08); all.gain.setTargetAtTime(0, now + 0.4, 0.15);   // silent when the game stands still
    if (!on) return;
    tone.frequency.setTargetAtTime(Math.floor(now / TURN) % 2 ? HIGH : LOW, now, 0.012); body.frequency.setTargetAtTime(2600 / (1 + d / 50), now, 0.1); pan.pan.setTargetAtTime(0.85 * (dx * ear.rightX + dz * ear.rightZ) / Math.hypot(d, 5), now, 0.08);
  };
}
