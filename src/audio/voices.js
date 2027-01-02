/** What people shout in the street, each from where he stands: several at once, not through a radio. The recordings are in public/street/; who shouts what is src/play/cries.js. */
const LOUD = 0.8, HEARD = 60, MOST = 4, LATE = 0.8;   // of a voice a metre away; metres it is heard; voices at once; seconds after which a cry that was still loading comes too late

/** `street`: where voices of the street go, which the houses echo; `output`: the telephone. */
export function createVoices(ctx, output, base, street = output) {
  const kept = new Map(), now = new Set(); let ear = null;
  const load = (file) => { let b = kept.get(file); if (!b) { b = fetch(`${base}street/${file}`).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.arrayBuffer(); }).then((bytes) => ctx.decodeAudioData(bytes)); b.catch(() => kept.delete(file)); kept.set(file, b); } return b; };
  const place = (v, slow) => { const dx = v.at.x - ear.x, dz = v.at.z - ear.z, d = Math.hypot(dx, dz), t = ctx.currentTime; v.gain.gain.setTargetAtTime(LOUD * v.loud * Math.max(0, 1 - d / HEARD) / (1 + (d / 14) ** 2), t, slow); v.pan.pan.setTargetAtTime(0.8 * (dx * ear.rightX + dz * ear.rightZ) / Math.hypot(d, 4), t, slow); };

  /** A telephone: a narrow band in the middle of the head. */
  const line = ctx.createBiquadFilter(), thin = ctx.createBiquadFilter(), piece = ctx.createGain(); line.type = 'highpass'; line.frequency.value = 420; thin.type = 'lowpass'; thin.frequency.value = 3100; piece.gain.value = 0.9; line.connect(thin).connect(piece).connect(output);

  /** `far`: over the telephone. `at` { x, z } moves on with who shouts; `rate` makes one voice into several; `begun(seconds)` when it is heard. False when nobody would hear it. */
  function say({ file, at, rate = 1, loud = 1, begun, far = false }) {
    if (!ear || now.size >= MOST || Math.hypot(at.x - ear.x, at.z - ear.z) > HEARD) return false;
    const v = { at, loud, gain: ctx.createGain(), pan: ctx.createStereoPanner() }, asked = ctx.currentTime; v.gain.gain.value = 0; v.gain.connect(v.pan).connect(far ? line : street); now.add(v);
    const over = () => { now.delete(v); v.pan.disconnect(); };
    load(file).then((b) => { if (ctx.currentTime - asked > LATE) { over(); return; } const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; s.connect(v.gain); s.onended = over; place(v, 0.005); s.start(); begun?.(b.duration / rate); }).catch((e) => { console.warn('no voice', file, e); over(); });
    return true;
  }
  /** Where the ear is: { x, z, rightX, rightZ }. */
  function move(to) { ear = to; for (const v of now) place(v, 0.06); }
  return { say, move, load, get busy() { return now.size > 0; } };
}
