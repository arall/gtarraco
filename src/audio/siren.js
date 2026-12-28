/**
 * The siren of the police. The bars of their cars come from Federal Signal Vama, whose sheets give the tones: a wail from 600 to 1200 Hz twelve times a minute, and a yelp, the same
 * 180 times a minute. No recording of one in Tarragona is free to use, so the tones are made here; that they wail on the way and yelp when they are near is guessed.
 */
const LOW = 600, HIGH = 1200, WAIL = 60 / 12, YELP = 60 / 180, CLOSE = 28, LOUD = 0.13, HEARD = 260;

export function createSiren(ctx, output) {
  const all = ctx.createGain(), tone = ctx.createOscillator(), horn = ctx.createBiquadFilter(), ring = ctx.createBiquadFilter(), air = ctx.createBiquadFilter(), pan = ctx.createStereoPanner(); all.gain.value = 0;
  // a square wave out of a small horn, which has little below 500 Hz and is loudest about 1300
  tone.type = 'square'; horn.type = 'highpass'; horn.frequency.value = 520; ring.type = 'peaking'; ring.frequency.value = 1300; ring.Q.value = 0.9; ring.gain.value = 8; air.type = 'lowpass'; air.Q.value = 0.5;
  tone.connect(horn).connect(ring).connect(air).connect(all).connect(pan).connect(output); tone.start(); let near = false, phase = 0, last = 0;
  /** `at`: { x, z } of the nearest one, or null; `ear`: { x, z, rightX, rightZ }. */
  return (at, ear) => {
    const now = ctx.currentTime, dx = at ? at.x - ear.x : 0, dz = at ? at.z - ear.z : 0, d = Math.hypot(dx, dz), on = at && d < HEARD, dt = Math.min(0.1, now - last); last = now;
    all.gain.cancelScheduledValues(now); all.gain.setTargetAtTime(on ? LOUD * (1 - d / HEARD) / (1 + (d / 32) ** 2) : 0, now, 0.08); all.gain.setTargetAtTime(0, now + 0.4, 0.15);   // silent when the game stands still
    if (!on) return;
    near = d < CLOSE * (near ? 1.3 : 1); phase = (phase + dt / (near ? YELP : WAIL)) % 1; const up = 1 - Math.abs(phase * 2 - 1);
    tone.frequency.setTargetAtTime(LOW * (HIGH / LOW) ** up, now, 0.015); air.frequency.setTargetAtTime(5200 / (1 + d / 45), now, 0.1); pan.pan.setTargetAtTime(0.85 * (dx * ear.rightX + dz * ear.rightZ) / Math.hypot(d, 5), now, 0.08);
  };
}
