/** People talking, no word to be made out: one stereo loop for the whole town, as loud as there are people near by. Fetched when it is first wanted; cut by scripts/street/sounds.py. */
const NEAR = 32, FEW = 1.5, MANY = 11, LOUD = 0.5, SLOW = 2.2, EVERY = 0.5;   // metres; people from whom on it is heard, and with whom it is loudest; seconds to change; seconds between two countings. Guessed
const PAD = 0.1;   // seconds of the loop once more at either end, as in sounds.py

/** How busy it is round x, z, 0 to 1. Who is nearer counts for more; who flees or lies there does not chat. */
export function busy(people, x, z) {
  let n = 0, fled = 0;
  for (const o of people) { if (!o.walker.group.visible) continue; const d = Math.hypot(o.x - x, o.z - z); if (d > NEAR) continue; const w = 1 - (d / NEAR) ** 2; if (o.dread || o.fallen) fled += w; else n += w; }
  const k = Math.min(1, Math.max(0, (n - FEW) / (MANY - FEW))); return Math.sqrt(k) * Math.max(0, 1 - fled / 2);
}

export function createMurmur(ctx, output, base) {
  const level = ctx.createGain(); level.gain.value = 0; level.connect(output);
  let asked = null, next = 0;
  const load = () => { asked ??= fetch(`${base}audio/murmur.mp3`).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b)).then((b) => {
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = PAD; s.loopEnd = b.duration - PAD; s.connect(level); s.start(0, PAD); }).catch((e) => console.warn('murmur', e.message)); };
  /** `talks`: somebody is heard over it. */
  return (people, { x, z }, { talks = false, inside = false } = {}) => {
    const now = ctx.currentTime; if (now < next) return; next = now + EVERY;
    const much = busy(people, x, z); if (much > 0) load();
    level.gain.setTargetAtTime(LOUD * much * (talks ? 0.5 : 1) * (inside ? 0.3 : 1), now, talks ? 0.3 : SLOW);
  };
}
