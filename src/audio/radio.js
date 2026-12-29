/**
 * The police radio, and what agents shout in the street. The recordings are clean (docs/radio.md); what makes a radio of them is added here: a narrow band, some
 * distortion, hiss and the tones of the button. A loudspeaker on a car gets an echo, an agent on foot nothing; both are heard from where they are.
 */
const LOUD = 0.3, SHOUT = 0.75, HISS = 0.012, KEPT = 48, HEARD = 70;   // of the radio, of a voice in the street a metre away, of the hiss; recordings kept in memory; metres a voice is heard

export function createRadio(ctx, output, noise, base) {
  const kept = new Map(), busy = { radio: false, street: false };
  const load = (file) => {
    let b = kept.get(file); kept.delete(file);
    b ??= fetch(`${base}radio/${file}`).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.arrayBuffer(); }).then((bytes) => ctx.decodeAudioData(bytes));
    b.catch(() => kept.delete(file)); kept.set(file, b); if (kept.size > KEPT) kept.delete(kept.keys().next().value); return b;
  };
  /** A small loudspeaker: its band in Hz, and how hard it is driven. */
  const horn = (low, high, drive, loud) => {
    const into = ctx.createGain(), hi = ctx.createBiquadFilter(), lo = ctx.createBiquadFilter(), dirt = ctx.createWaveShaper(), press = ctx.createDynamicsCompressor(), out = ctx.createGain();
    hi.type = 'highpass'; hi.frequency.value = low; hi.Q.value = 0.8; lo.type = 'lowpass'; lo.frequency.value = high; press.threshold.value = -26; press.ratio.value = 7; out.gain.value = loud;
    dirt.curve = Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i - 256) / 256 * drive) / Math.tanh(drive)); into.connect(hi).connect(dirt).connect(lo).connect(press).connect(out); return { into, out };
  };
  const set = horn(380, 2900, 2.2, LOUD); set.out.connect(output);
  const place = ctx.createGain(), pan = ctx.createStereoPanner(), speaker = horn(480, 4200, 3, LOUD * 1.6), late = ctx.createDelay(), less = ctx.createGain(); let from = null;
  place.gain.value = 0; late.delayTime.value = 0.09; less.gain.value = 0.3; speaker.out.connect(place); speaker.out.connect(late).connect(less).connect(place); place.connect(pan).connect(output);

  const tone = (hz, at, long) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.05, at + 0.004); g.gain.setValueAtTime(0.05, at + long - 0.006); g.gain.linearRampToValueAtTime(0, at + long); o.connect(g).connect(set.into); o.start(at); o.stop(at + long); };
  function hiss(at, end, blades) {
    const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = noise; n.loop = true;
    g.gain.setValueAtTime(HISS * 4, at); g.gain.linearRampToValueAtTime(HISS, at + 0.05); g.gain.setValueAtTime(HISS, end - 0.05); g.gain.linearRampToValueAtTime(HISS * 6, end - 0.02); g.gain.linearRampToValueAtTime(0, end);
    n.connect(g).connect(set.into); n.start(at); n.stop(end); if (!blades) return n;
    const m = ctx.createBufferSource(), chop = ctx.createGain(), beat = ctx.createOscillator(), deep = ctx.createGain(); m.buffer = noise; m.loop = true; beat.type = 'sawtooth'; beat.frequency.value = 26; chop.gain.value = deep.gain.value = 0.05;
    beat.connect(deep).connect(chop.gain); m.connect(chop).connect(set.into); for (const s of [m, beat]) { s.start(at); s.stop(end); } return n;
  }

  /** `who` of public/radio/lines.json, `parts` [[file, seconds of rest after it]]; `at` { x, z } moves on with whoever speaks in the street; `begun(true)` is called when it is heard, `begun(false)` when it cannot be. */
  function say({ who, parts, at, begun }) {
    const street = who === 'foot' || who === 'megaphone', line = street ? 'street' : 'radio'; busy[line] = true;
    return Promise.all(parts.map(([file]) => load(file))).then((sounds) => {
      let t = ctx.currentTime + 0.05, last; const begin = t, into = street ? (who === 'foot' ? place : speaker.into) : set.into; if (street) from = at;
      if (!street) { for (let k = 0; k < 3; k++) tone(1040, t + 0.03 + k * 0.055, 0.034); t += 0.24; }
      sounds.forEach((b, i) => { last = ctx.createBufferSource(); last.buffer = b; last.connect(into); last.start(t); t += b.duration + parts[i][1]; });
      if (!street) last = hiss(begin, t + 0.12, who === 'air');
      last.onended = () => { busy[line] = false; }; begun?.(true);
    }).catch((e) => { console.warn('no voice', parts, e); busy[line] = false; begun?.(false); });
  }
  /** Where the ear is: { x, z, rightX, rightZ }. */
  function move(ear) {
    if (!from) return; const dx = from.x - ear.x, dz = from.z - ear.z, d = Math.hypot(dx, dz), now = ctx.currentTime;
    place.gain.setTargetAtTime(SHOUT * Math.max(0, 1 - d / HEARD) / (1 + (d / 14) ** 2), now, 0.06); pan.pan.setTargetAtTime(0.8 * (dx * ear.rightX + dz * ear.rightZ) / Math.hypot(d, 4), now, 0.08);
  }
  return { say, move, busy: (line) => busy[line] };
}
