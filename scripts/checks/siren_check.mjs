// node scripts/checks/siren_check.mjs [OUTDIR]: renders the siren of every service at 30 and at 60 frames a second and measures it. Needs npm run dev (PORT, 5199) and Chrome (CHROME).
// The pitch must reach the tones of the sheets, not depend on the frames, and change of tone or of car must not click. With OUTDIR it leaves a WAV of each to listen to.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const out = process.argv[2]; if (out) mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
try {
  const page = await browser.newPage(); page.on('pageerror', (e) => console.log('error', e.message.slice(0, 300))); await page.goto(`http://localhost:${process.env.PORT || 5199}/playground/index.html`);
  const r = await page.evaluate(async () => {
    const { SIRENS, createSiren, serviceOf } = await import('/src/audio/siren.js'), RATE = 44100, ear = { x: 0, z: 0, rightX: 1, rightZ: 0 }, CARS = { gut: 'gut_kuga', mossos: 'mossos_ateca', sem: 'sem_sprinter' };
    /** `who(t)` gives the car at every frame. */
    const render = async (seconds, fps, who) => {
      const ctx = new OfflineAudioContext(1, RATE * seconds, RATE), siren = createSiren(ctx, ctx.destination); siren(who(0), ear);
      for (let n = 1; n < seconds * fps; n++) ctx.suspend(n / fps).then(() => { siren(who(n / fps), ear); ctx.resume(); }); return (await ctx.startRendering()).getChannelData(0);
    };
    /** Pitch every 5 ms, from the rising edges of the square wave. */
    const pitch = (d) => { const e = []; for (let i = 1; i < d.length; i++) if (d[i - 1] < 0 && d[i] >= 0 && (!e.length || i - e.at(-1) > RATE / 2400)) e.push(i - d[i] / (d[i] - d[i - 1])); const p = []; let k = 1; for (let t = 0.3; t < d.length / RATE - 0.05; t += 0.005) { while (k < e.length - 1 && e[k] < t * RATE) k++; p.push(RATE / (e[k] - e[k - 1])); } return p; };
    const at = (q, a) => [...q].sort((x, y) => x - y)[Math.floor(a * (q.length - 1))], rows = [], wavs = {};
    for (const [id, s] of Object.entries(SIRENS)) for (const tone of new Set([s.way, s.cross, 'two'])) {
      const t = s.tones[tone], secs = tone === 'wail' ? 11 : 5, car = { x: 0, z: -12, name: CARS[id], tone }, [a, b] = [await render(secs, 30, () => car), await render(secs, 60, () => car)], [p, q] = [pitch(a), pitch(b)];
      rows.push({ id, tone, low: at(q, 0.01), high: at(q, 0.99), want: [t.low, t.high], apart: at(p.map((v, i) => Math.abs(1200 * Math.log2(v / q[i]))), 0.95) }); wavs[`${id}_${tone}`] = [...b].map((v) => Math.round(v * 32767 * 3));
    }
    // on the way, a junction, and then another car is the nearest
    const one = { x: 0, z: -12, name: CARS.gut, stuck: 0 }, two = { x: 3, z: -12, name: CARS.sem, stuck: 0 }, ride = await render(12, 60, (t) => { one.stuck = t > 4 && t < 8 ? 9 : 0; return t < 10 ? one : two; });
    const steps = (d, a, b) => { let m = 0; for (let i = Math.floor(a * RATE); i < b * RATE; i++) m = Math.max(m, Math.abs(d[i] - d[i - 1])); return m; }, calm = steps(ride, 1, 3.9), change = Math.max(steps(ride, 3.95, 4.3), steps(ride, 7.95, 8.3), steps(ride, 9.95, 10.3)); wavs.ride = [...ride].map((v) => Math.round(v * 32767 * 3));
    return { rows, calm, change, wavs, of: ['gut_corolla', 'mossos_ateca', 'arro_sprinter', 'gei_suv', 'sem_sprinter'].map((n) => [n, serviceOf(n)]) };
  });
  for (const q of r.rows) console.log(q.id, q.tone, `${q.low.toFixed(0)} to ${q.high.toFixed(0)} Hz, sheet ${q.want.join(' to ')}; 30 and 60 frames ${q.apart.toFixed(1)} cents apart`);
  console.log('cars', r.of.map((q) => q.join(' ')).join(', ')); console.log(`biggest step of the wave: ${r.calm.toFixed(3)} on the way, ${r.change.toFixed(3)} where tone or car change`);
  if (out) for (const [n, d] of Object.entries(r.wavs)) { const b = Buffer.alloc(44 + d.length * 2); b.write('RIFF'); b.writeUInt32LE(36 + d.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(44100, 24); b.writeUInt32LE(88200, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(d.length * 2, 40); d.forEach((v, i) => b.writeInt16LE(Math.max(-32767, Math.min(32767, v)), 44 + i * 2)); writeFileSync(`${out}/${n}.wav`, b); }
  for (const q of r.rows) { assert.ok(Math.abs(1200 * Math.log2(q.low / q.want[0])) < 60 && Math.abs(1200 * Math.log2(q.high / q.want[1])) < 60, `${q.id} ${q.tone} misses its tones`); assert.ok(q.apart < 15, `${q.id} ${q.tone} depends on the frames`); }
  assert.ok(r.change < r.calm * 1.3, 'it clicks');
} finally { await browser.close(); }
