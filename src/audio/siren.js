/**
 * The sirens. The tones are those of the sheets of the makers (docs/police.md says which, and what is guessed); no recording of one in Tarragona is free to use, so they are made here.
 * A tone swings between `low` and `high` Hz, `turns` times a minute: `wail` slowly, `yelp` fast, `two` jumps from one to the other. The swing is an oscillator too: it runs on the clock
 * of the sound, the same at any number of frames, and goes on from where it was when the tone changes.
 */
const VAMA = { wail: { low: 600, high: 1200, turns: 12 }, yelp: { low: 600, high: 1200, turns: 180 }, two: { low: 450, high: 600, turns: 60 } };
const AS320 = { wail: { low: 725, high: 1556, turns: 17 }, yelp: { low: 725, high: 1556, turns: 177 }, two: { low: 450, high: 600, turns: 60 } };
/** Which tone on the way and which at a junction. */
export const SIRENS = { gut: { tones: VAMA, way: 'wail', cross: 'yelp' }, mossos: { tones: AS320, way: 'wail', cross: 'yelp' }, sem: { tones: AS320, way: 'wail', cross: 'two' } };
export const serviceOf = (name = '') => (name.startsWith('sem') ? 'sem' : /^(mossos|arro|gei)_/.test(name) ? 'mossos' : 'gut');

const LOUD = 0.13, HEARD = 65, CROSS = 30, KEEPS = 1.6;   // gain beside one; metres it is heard; metres before a junction where the crew changes the tone; seconds it stays at least

/** Is this car at a junction, or held up? There the crew presses the horn, which changes the tone. */
export const atCrossing = (c) => !!(c.turn || (c.lane?.line && c.lane.line.l - c.s < CROSS) || c.stuck > 1);

function createVoice(ctx, output) {
  const all = ctx.createGain(), tone = ctx.createOscillator(), swing = ctx.createOscillator(), depth = ctx.createGain(), jump = ctx.createWaveShaper(), steps = ctx.createGain(), horn = ctx.createBiquadFilter(), ring = ctx.createBiquadFilter(), air = ctx.createBiquadFilter(), pan = ctx.createStereoPanner(); all.gain.value = 0;
  // a square wave out of a small horn, which has little below 500 Hz and is loudest about 1300
  tone.type = 'square'; horn.type = 'highpass'; horn.frequency.value = 520; ring.type = 'peaking'; ring.frequency.value = 1300; ring.Q.value = 0.9; ring.gain.value = 8; air.type = 'lowpass'; air.Q.value = 0.5;
  tone.connect(horn).connect(ring).connect(air).connect(all).connect(pan).connect(output);
  // the swing moves the pitch in cents, so that up and down sound alike; through `jump` it has two levels only
  swing.type = 'triangle'; jump.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.max(-1, Math.min(1, (i - 512) / 12)));
  depth.gain.value = steps.gain.value = 0; swing.connect(depth).connect(tone.detune); swing.connect(jump).connect(steps).connect(tone.detune);
  swing.start(); tone.start(); let kind = null, on = false;
  return {
    get silent() { return !on; },
    play(t) {
      if (t === kind) return; const now = ctx.currentTime, cents = 600 * Math.log2(t.high / t.low), two = t.turns < 100 && t.high < 700, first = !kind; kind = t;
      const to = (p, v) => { if (first) p.setValueAtTime(v, now); else { p.cancelScheduledValues(now); p.setTargetAtTime(v, now, 0.008); } };
      swing.frequency.setValueAtTime(t.turns / 60, now); to(tone.frequency, Math.sqrt(t.low * t.high)); to(depth.gain, two ? 0 : cents); to(steps.gain, two ? cents : 0);
    },
    hear(at, ear) {
      const now = ctx.currentTime, dx = at ? at.x - ear.x : 0, dz = at ? at.z - ear.z : 0, d = Math.hypot(dx, dz); on = !!at && d < HEARD;
      all.gain.cancelScheduledValues(now); all.gain.setTargetAtTime(on ? LOUD * (1 - d / HEARD) / (1 + (d / 32) ** 2) : 0, now, 0.08); all.gain.setTargetAtTime(0, now + 0.4, 0.15);   // silent when the game stands still
      if (on) { air.frequency.setTargetAtTime(5200 / (1 + d / 45), now, 0.1); pan.pan.setTargetAtTime(0.85 * (dx * ear.rightX + dz * ear.rightZ) / Math.hypot(d, 5), now, 0.08); }
    },
  };
}

export function createSiren(ctx, output) {
  const voices = [createVoice(ctx, output), createVoice(ctx, output)]; let now = 0, who = null, cross = false, since = -9;
  /** `at`: the nearest car with its siren on, or null; `ear`: { x, z, rightX, rightZ }. `at.tone` fixes the tone. When another car is the nearest, one voice goes and the other comes. */
  return (at, ear) => {
    const t = ctx.currentTime; if (at && at !== who) { if (who) now = 1 - now; who = at; since = -9; }
    if (at) {
      const { tones, way, cross: other } = SIRENS[serviceOf(at.name)], want = atCrossing(at); if (want !== cross && t - since > KEEPS) { cross = want; since = t; }
      voices[now].play(tones[at.tone ?? (cross ? other : way)]);
    }
    voices[now].hear(at, ear); voices[1 - now].hear(null, ear);
  };
}
