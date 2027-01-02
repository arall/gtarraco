import { random } from '../city/buildings.js';

/** The player's own footsteps. Hard ground and stone are recordings, cut by scripts/street/sounds.py; earth and sand are made of noise. */
const LOUD = 0.34, FILES = { hard: 6, stone: 5 };

/** What one treads on, of the few kinds that sound apart. `steps`: the ground under this foot lies higher or lower than under the last one. */
export function underfoot(kind, { old = false, beach = false, steps = false } = {}) {
  if (beach) return 'sand'; if (kind === 'green') return 'earth'; if (steps || (old && kind !== 'carriageway')) return 'stone'; return 'hard';
}

export function createSteps(ctx, output, noise, base) {
  const dice = random(5519), kept = {}; let asked = false, last = {};
  const load = () => { if (asked) return; asked = true; for (const [k, n] of Object.entries(FILES)) for (let i = 1; i <= n; i++) fetch(`${base}audio/steps/${k}_${i}.mp3`).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b)).then((b) => (kept[k] ??= []).push(b)).catch((e) => console.warn('step', k, i, e.message)); };
  function grains(at, loud, hz, long, out) {
    const s = ctx.createBufferSource(), band = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; band.type = 'bandpass'; band.frequency.value = hz * (0.9 + 0.2 * dice()); band.Q.value = 0.7;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + long); s.connect(band).connect(g).connect(out); s.start(at, dice() * 2.5, long); s.onended = () => g.disconnect();
  }
  /** `hard` 0 to 1: how hard he treads; `side` -1 left, 1 right. */
  function step(surface, hard, side) {
    const at = ctx.currentTime, pan = ctx.createStereoPanner(), loud = LOUD * (0.35 + 0.65 * hard) * (0.85 + 0.3 * dice()); pan.pan.value = 0.12 * side; pan.connect(output); setTimeout(() => pan.disconnect(), 900);
    if (surface === 'earth') { grains(at, loud * 0.55, 420, 0.13, pan); grains(at + 0.03, loud * 0.18, 2600, 0.11, pan); return; }
    if (surface === 'sand') { grains(at, loud * 0.4, 900, 0.2, pan); grains(at + 0.05, loud * 0.16, 3400, 0.2, pan); return; }
    const all = kept[surface]; if (!all?.length) return;
    let i = Math.floor(dice() * all.length); if (i === last[surface]) i = (i + 1) % all.length; last[surface] = i;   // never the same twice running
    const s = ctx.createBufferSource(), g = ctx.createGain(), dull = ctx.createBiquadFilter(); s.buffer = all[i]; s.playbackRate.value = 0.94 + 0.12 * dice(); g.gain.value = loud; dull.type = 'lowpass'; dull.frequency.value = 2600 + 5200 * hard; s.connect(dull).connect(g).connect(pan); s.start(at);
  }
  return { step, load };
}
