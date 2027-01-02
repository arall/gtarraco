/** What the houses give back of the sounds of the street: short and dense between near walls, a faint late answer across a wide one, nothing in the open. */
const WAYS = 8, FAR = 45, HIGH = 5, EVERY = 0.06, SLOW = 0.5;   // ways looked; metres; metres above the ground at which only houses count; seconds between two looks, of one way each; seconds to change

/** A made room: `first` and `last` seconds of its answer, `grain` how many of them come singly. The same numbers every time. */
function room(ctx, first, last, grain, seed) {
  const n = Math.ceil(last * ctx.sampleRate), b = ctx.createBuffer(2, n, ctx.sampleRate); let s = seed; const dice = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c), from = Math.floor(first * ctx.sampleRate); let low = 0;
    for (let i = from; i < n; i++) { const t = (i - from) / (n - from); low += (((dice() * 2 - 1) - low) * (0.55 - 0.4 * t)); d[i] = low * Math.exp(-5.5 * t) * 0.35; }
    for (let k = 0; k < grain; k++) { const t = (k + dice()) / grain, i = Math.floor(from + t * t * (n - from) * 0.5); d[Math.min(n - 1, i)] += (dice() < 0.5 ? -1 : 1) * 0.5 * Math.exp(-3 * t); }
  }
  return b;
}

export function createEcho(ctx, input, output) {
  const make = (...q) => { const c = ctx.createConvolver(), g = ctx.createGain(), cut = ctx.createBiquadFilter(); c.buffer = room(ctx, ...q); cut.type = 'highpass'; cut.frequency.value = 180; g.gain.value = 0; input.connect(cut).connect(c).connect(g).connect(output); return g; };
  const near = make(0.008, 0.55, 14, 911), wide = make(0.09, 0.9, 5, 417), free = new Float32Array(WAYS).fill(FAR); let turn = 0, next = 0;
  const update = ({ x, z }, blocks, y, { low = false, inside = false } = {}) => {
    const now = ctx.currentTime; if (now < next) return; next = now + EVERY;
    const a = turn * Math.PI / WAYS * 2; free[turn] = FAR * blocks.free(x, z, x + Math.sin(a) * FAR, z + Math.cos(a) * FAR, y + HIGH); turn = (turn + 1) % WAYS;
    const { narrow, open } = update.told = enclosed(free), k = inside ? 0.4 : 1;
    near.gain.setTargetAtTime(k * (low ? 0.8 : 0.62 * narrow), now, SLOW); wide.gain.setTargetAtTime(k * (low ? 0 : 0.3 * open), now, SLOW);
  };
  return update;
}

/** From the metres that are free each way: `narrow` 1 in a lane of 4 m, 0 from some 20 m on; `open` 1 where walls stand 15 to 40 m off on most sides. */
export function enclosed(free) {
  const half = free.length / 2, across = Array.from({ length: half }, (_, i) => free[i] + free[i + half]).sort((a, b) => a - b), wide = (across[0] + across[1]) / 2, walls = free.reduce((n, d) => n + (d < FAR - 1), 0) / free.length;
  const narrow = Math.min(1, Math.max(0, (20 - wide) / 15)) * Math.min(1, walls * 1.4); return { narrow, open: (1 - narrow) * Math.max(0, walls - 0.3) / 0.7 };
}
