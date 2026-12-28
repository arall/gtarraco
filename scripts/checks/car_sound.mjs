// Drives the car of src/street/driving.js in node and has Chrome work out how that sounds with src/audio/car.js: a WAV to listen to, and its measures.
// usage: node scripts/checks/car_sound.mjs OUT.wav        needs npm run dev; PORT (5199) picks the server
import { writeFileSync } from 'node:fs';
import start from 'jolt-physics/wasm-compat';
import puppeteer from 'puppeteer-core';
import { Blocks } from '../../src/engine/blocks.js';
import { Driving } from '../../src/street/driving.js';

const kind = { L: 4.2, W: 1.78, H: 1.45, base: 2.6, axles: [0.85, 3.45], track: 0.778, radius: 0.31 }, flat = () => 0, RATE = 44100;
const me = { x: 0, z: 0, yaw: 0, v: 0, steer: 0, rolled: 0 }, car = { kind }, d = new Driving(await start(), { ground: { top: flat, at: flat }, blocks: new Blocks(), stand: (c) => { c.y = c.pitch = c.roll = 0; }, stays: () => true, passing: () => [], kind: () => kind });
const street = [];   // seconds, then { x, z, v } of cars that drive by somebody at 0, 0
const steps = [], says = [], part = (name, seconds, keys = {}) => { says.push([name, steps.length / 30, steps.length / 30 + seconds]); for (let i = 0; i < seconds * 30; i++) { d.update(me, car, { want: 0, ...keys }, 1 / 30); steps.push({ rpm: d.rpm, load: d.load, speed: d.speed, skid: d.skid }); } };
part('doors, key, idles', 5); part('full throttle', 9, { gas: true }); part('bend', 2, { gas: true, want: 1 }); part('rolls on', 2); part('hand brake, slides', 1.2, { want: 1, hand: true }); part('throttle', 2, { gas: true }); part('brakes', 3, { back: true }); part('stands', 1.5); const knocks = steps.length / 30;
// as src/street/knocks.js tells it: [sound, strength, seconds after the blow]
const FALLS = { 'street lamp': [['soft', 0.5, 0], ['strike', 0.8, 0], ['land', 0.4, 1.1], ['glass', 0.2, 1.13], ['land', 0.2, 1.6]], 'traffic light': [['soft', 0.5, 0], ['strike', 0.8, 0], ['crack', 0.5, 0], ['land', 0.4, 1], ['crack', 0.33, 1.02], ['glass', 0.08, 1.03], ['land', 0.2, 1.5]] };
['soft', 'soft', 'hard', 'hard', 'post', 'bin'].forEach((n) => part(n, 1.8)); for (const n of ['street lamp', 'traffic light', 'street lamp', 'traffic light']) part(n, 4);
const passes = steps.length / 30; part('drives by at 50', 8); part('waits, drives off', 9); part('by, behind a house', 8);
for (let i = 0; i < 25 * 30; i++) { const t = i / 30; if (t < 8) street.push({ x: 4, z: 55 - 13.9 * t, v: 13.9 }); else if (t < 17) { const s = Math.max(0, t - 10), v = Math.min(13, 1.9 * s), z = v < 13 ? 0.95 * s * s : 44.5 + 13 * (s - 6.84); street.push({ x: 3, z: 6 - z, v }); } else street.push({ x: 12, z: 55 - 13.9 * (t - 17), v: 13.9, hid: true }); }

const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
try {
  const page = await browser.newPage(); page.on('pageerror', (e) => console.log('error', e.message)); await page.goto(`http://localhost:${process.env.PORT || 5199}/audio/CREDITS.txt`);
  const raw = await page.evaluate(async (steps, says, knocks, RATE, FALLS, passes, street) => {
    const { blows, createCar } = await import('/src/audio/car.js'), { createTraffic } = await import('/src/audio/traffic.js'), ctx = new OfflineAudioContext(1, Math.ceil(steps.length / 30 * RATE), RATE), noise = ctx.createBuffer(1, RATE * 3, RATE), n = noise.getChannelData(0); let s = 7231;
    const dice = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; for (let i = 0; i < n.length; i++) n[i] = dice() * 2 - 1;
    const beats = blows(ctx, dice), others = createTraffic(ctx, ctx.destination, noise, beats), one = { name: 'a', lane: true }, car = createCar(ctx, ctx.destination, noise, dice, '/', beats); await car.load(); car.update(steps[0]); car.knock('open', 0.3); car.knock('shut', 0.45, 0, 0.62);
    for (let i = 1; i < steps.length; i++) ctx.suspend(i / 30).then(() => { const o = street[i - Math.round(passes * 30)]; if (o) others({ x: 0, z: 0, up: 0, rightX: 1, rightZ: 0 }, [Object.assign(one, o)], () => !o.hid); car.update(i / 30 < knocks ? steps[i] : null); const k = says.find(([, a]) => Math.abs(a - i / 30) < 0.01 && a >= knocks - 0.01 && a < passes - 0.01); if (k) for (const [n, s, w] of FALLS[k[0]] ?? [[k[0], k[0] === 'soft' ? 0.4 : 0.9, 0]]) car.knock(n, s, 0, w); ctx.resume(); });
    const out = (await ctx.startRendering()).getChannelData(0), small = new Int16Array(out.length); for (let i = 0; i < out.length; i++) small[i] = Math.max(-1, Math.min(1, out[i])) * 32767;
    let text = ''; const bytes = new Uint8Array(small.buffer); for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(text);
  }, steps, says, knocks, RATE, FALLS, passes, street);
  const data = Buffer.from(raw, 'base64'), head = Buffer.alloc(44); head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(RATE, 24); head.writeUInt32LE(RATE * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
  writeFileSync(process.argv[2], Buffer.concat([head, data]));
  const x = new Int16Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.length));
  for (const [name, a, b] of says) { let sum = 0, peak = 0; const y = x.subarray(a * RATE, b * RATE); for (const v of y) { sum += v * v; peak = Math.max(peak, Math.abs(v)); } const own = steps.slice(Math.round(a * 30), Math.round(b * 30)), most = (k) => Math.max(...own.map((s) => s[k])); console.log(`${a.toFixed(1).padStart(5)} s  ${name.padEnd(20)} ${(20 * Math.log10(Math.sqrt(sum / y.length) / 32768 + 1e-9)).toFixed(0)} dB, peak ${(peak / 32768).toFixed(2)}${a < knocks ? `; ${Math.min(...own.map((s) => s.rpm)).toFixed(0)} to ${most('rpm').toFixed(0)} rpm, skid ${most('skid').toFixed(2)}` : ''}`); }
} finally { await browser.close(); }
process.exit(0);
