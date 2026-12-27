const REF = 1500, TURNS = 16;                    // rpm at which the buffer of the engine plays at its own speed, rounds of the crank in it
const LOOP = [0.12, 2.1];                        // seconds between which the skid is repeated: within the overlap that scripts/sounds.py adds
const KNOCKS = { soft: ['soft_1', 'soft_2'], hard: ['hard_1', 'hard_2'], lamp: ['lamp_1', 'lamp_2'], post: ['post'], bin: ['bin'], door: ['door'] };
const START = 0.55;                              // seconds the starter turns

/** The blows of four cylinders, two in every round of the crank, none quite like the other. */
function blows(ctx, dice) {
  const long = Math.round(ctx.sampleRate * 60 / REF * TURNS), buffer = ctx.createBuffer(1, long, ctx.sampleRate), d = buffer.getChannelData(0), each = long / TURNS / 2, own = [1, 0.86, 0.95, 0.8];
  for (let n = 0; n < TURNS * 2; n++) {
    const at = (n + (dice() - 0.5) * 0.035) * each, high = own[n % 4] * (0.92 + dice() * 0.16);
    for (let i = 0; i < each * 2.2; i++) {
      const t = i / each, k = (Math.floor(at) + i + long) % long;
      d[k] += high * (Math.exp(-t * 7) * Math.sin(t * Math.PI * 2.2) + 0.35 * Math.exp(-t * 16) * Math.sin(t * Math.PI * 9));
    }
  }
  const mean = d.reduce((s, v) => s + v, 0) / long; for (let i = 0; i < long; i++) d[i] -= mean;
  return buffer;
}

/**
 * The car that is driven. The engine is worked out from its rounds: a recording would jump between speeds. Skids and knocks are recordings
 * (scripts/sounds.py), fetched when somebody first gets in. `knock` plays one of KNOCKS.
 */
export function createCar(ctx, output, noise, dice, base) {
  const mix = ctx.createWaveShaper(), all = ctx.createGain(), sounds = {}, turn = {}; let asked = null, since = null, last = -1;
  mix.curve = Float32Array.from({ length: 2049 }, (_, i) => 0.5 * Math.tanh((i - 1024) / 512)); all.gain.value = 0; all.connect(mix).connect(output);
  const node = (type, hz, q, gain) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q; if (gain !== undefined) f.gain.value = gain; return f; };
  const loop = (buffer, offset = 0) => { const s = ctx.createBufferSource(); s.buffer = buffer; s.loop = true; s.start(0, offset); return s; };
  const set = (param, v, soft = 0.05) => param.setTargetAtTime(v, ctx.currentTime, soft);

  // Blows go through an exhaust, whose tones stay where they are while the rounds rise
  const engine = loop(blows(ctx, dice)), drive = ctx.createGain(), bent = ctx.createWaveShaper(), open = node('lowpass', 500, 0.5), motor = ctx.createGain();
  bent.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i - 512) / 200)); drive.gain.value = 0.5; motor.gain.value = 0;
  engine.connect(drive).connect(bent).connect(node('highpass', 38, 0.6)).connect(node('peaking', 95, 1.1, 7)).connect(node('peaking', 210, 1.6, 5)).connect(node('peaking', 640, 1.8, 4)).connect(open).connect(motor).connect(all);
  // the air it draws, stronger at every blow
  const air = loop(noise, 0.4), breath = node('bandpass', 700, 0.8), draw = ctx.createGain(), beat = ctx.createGain(); draw.gain.value = beat.gain.value = 0;
  air.connect(breath).connect(draw).connect(all); engine.connect(beat).connect(draw.gain);
  const band = (offset, hz, q) => { const f = node('bandpass', hz, q), g = ctx.createGain(); g.gain.value = 0; loop(noise, offset).connect(f).connect(g).connect(all); return { f, g }; };
  const road = band(1.1, 160, 0.6), wind = band(1.9, 500, 0.45), hiss = band(2.4, 2600, 0.7);
  let skid = null;

  function load() {
    asked ??= Promise.all(['skid', ...Object.values(KNOCKS).flat()].map(async (n) => {
      try { sounds[n] = await ctx.decodeAudioData(await (await fetch(`${base}audio/car/${n}.mp3`)).arrayBuffer()); } catch (error) { console.warn('no sound', n, error); }
    })).then(() => {
      if (!sounds.skid) return;
      const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = sounds.skid; s.loop = true; [s.loopStart, s.loopEnd] = LOOP; g.gain.value = 0; s.connect(g).connect(all); s.start(0, LOOP[0]); skid = { s, g };
    });
    return asked;
  }

  /** `strength` 0 to 1, `pan` -1 left to 1 right. */
  function knock(kind, strength = 1, pan = 0) {
    const list = KNOCKS[kind], n = turn[kind] = (turn[kind] ?? -1) + 1, buffer = sounds[list[n % list.length]]; if (!buffer) return;
    const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = buffer;
    s.playbackRate.value = (1.08 - 0.16 * strength) * (0.94 + 0.12 * dice()); g.gain.value = 1.9 * strength; p.pan.value = pan; s.connect(g).connect(p).connect(mix); s.start();
  }

  /** `state` null: nobody drives. Else { rpm, load 0 to 1, speed m/s, skid 0 to 1 }. */
  function update(state) {
    const now = ctx.currentTime;
    all.gain.cancelScheduledValues(now);
    if (!state) { since = null; set(all.gain, 0, 0.12); set(engine.playbackRate, 0.15, 0.15); return; }
    load();
    if (since === null) since = now;
    set(all.gain, 1, 0.04); all.gain.setTargetAtTime(0, now + 0.4, 0.15);   // it falls silent when the game stands still, as under the map
    const t = now - since, turns = t < START, flare = turns ? 0 : 900 * Math.exp(-(t - START) * 3.5), rpm = turns ? 270 + 50 * Math.sin(t * 34) : state.rpm + flare, { load: push, speed, skid: slides } = state, high = Math.min(1, Math.max(0, (rpm - 800) / 5200));
    set(engine.playbackRate, rpm / REF, last < 0 ? 0.001 : 0.035); last = rpm;
    set(drive.gain, 0.45 + 0.9 * push + 0.35 * high); set(open.frequency, 260 + 900 * high + 1500 * push * (0.35 + high)); set(motor.gain, turns ? 0.13 : 0.15 + 0.08 * push + 0.07 * high);
    set(breath.frequency, 420 + 1500 * high); set(draw.gain, turns ? 0.1 : 0.012 + 0.07 * push * (0.3 + high)); set(beat.gain, turns ? 0.16 : 0.03 + 0.05 * push);
    const v = Math.min(45, speed); set(road.f.frequency, 120 + 9 * v); set(road.g.gain, 0.34 * Math.min(1, v / 26)); set(wind.f.frequency, 330 + 14 * v); set(wind.g.gain, 0.2 * Math.min(1, (v / 38) ** 2));
    set(hiss.g.gain, 0.06 * slides);
    if (skid) { set(skid.g.gain, 0.5 * slides ** 1.3, slides > 0.05 ? 0.035 : 0.09); set(skid.s.playbackRate, 0.82 + 0.2 * slides + 0.004 * v, 0.08); }
  }
  return { update, knock, load };
}
