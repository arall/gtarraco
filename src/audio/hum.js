/** The hum of the air conditioners that stand described on the fronts: only the nearest two are heard, from where they are. */
const HEARD = 15, LOUD = 0.05, VOICES = 2, EVERY = 0.25, CELL = 32;   // metres; seconds between two looks; metres of a cell

/** Where they are: [x, y, z] of each one in `hums` of the index of the fronts (scripts/houses/bundle_fronts.py). */
export function coolers(fronts) {
  return fronts.flatMap(({ spec, left, right, foot }) => {
    if (!spec?.hums) return [];
    const l = Math.hypot(right[0] - left[0], right[1] - left[1]) || 1, X = [(right[0] - left[0]) / l, (right[1] - left[1]) / l];
    return spec.hums.map(([x, h]) => [left[0] + X[0] * x, foot + h, left[1] + X[1] * x]);
  });
}

export function createHum(ctx, output, noise, list) {
  const cells = new Map(); for (const c of list) { const k = `${Math.floor(c[0] / CELL)},${Math.floor(c[2] / CELL)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(c); }
  const made = Array.from({ length: VOICES }, (_, i) => {
    const g = ctx.createGain(), pan = ctx.createStereoPanner(), s = ctx.createBufferSource(), band = ctx.createBiquadFilter(), o = ctx.createOscillator(), low = ctx.createGain(); g.gain.value = 0; s.buffer = noise; s.loop = true; band.type = 'lowpass'; band.frequency.value = 620; o.type = 'triangle'; o.frequency.value = 99 + 3 * i; low.gain.value = 0.25;
    s.connect(band).connect(g); o.connect(low).connect(g); g.connect(pan).connect(output); s.start(0, 0.9 * i); o.start(); return { g, pan, of: null };
  });
  let next = 0;
  return ({ x, z, rightX, rightZ }, y) => {
    const now = ctx.currentTime; if (now < next) return; next = now + EVERY;
    const near = []; for (let i = Math.floor((x - HEARD) / CELL); i <= Math.floor((x + HEARD) / CELL); i++) for (let j = Math.floor((z - HEARD) / CELL); j <= Math.floor((z + HEARD) / CELL); j++) for (const c of cells.get(`${i},${j}`) ?? []) { const d = Math.hypot(c[0] - x, c[1] - y - 1.6, c[2] - z); if (d < HEARD) near.push([d, c]); }
    near.sort((a, b) => a[0] - b[0]); near.length = Math.min(near.length, VOICES);
    for (const v of made) if (v.of && !near.some(([, c]) => c === v.of)) v.of = null;
    for (const [, c] of near) if (!made.some((v) => v.of === c)) { const v = made.find((q) => !q.of); if (v) v.of = c; }
    for (const v of made) { const c = v.of, d = c ? Math.hypot(c[0] - x, c[1] - y - 1.6, c[2] - z) : HEARD; v.g.gain.setTargetAtTime(LOUD * (1 - d / HEARD) ** 2, now, 0.35); if (c) v.pan.pan.setTargetAtTime(0.7 * ((c[0] - x) * rightX + (c[2] - z) * rightZ) / Math.hypot(d, 3), now, 0.2); }
  };
}
