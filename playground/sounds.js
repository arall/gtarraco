import { random } from '../src/city/buildings.js';
import { createBike } from '../src/audio/bike.js';
import { blows, createCar } from '../src/audio/car.js';
import { createCity } from '../src/audio/city.js';
import { HORNS, createHorn } from '../src/audio/horn.js';
import { createSiren } from '../src/audio/siren.js';
import { createTraffic } from '../src/audio/traffic.js';

// sounds.html: every sound of the game by itself, made by the code of src/audio/ as src/audio/index.js puts it together.
const $ = (s) => document.querySelector(s), base = import.meta.env.BASE_URL, value = (id) => +$(`#${id}`).value, on = (id) => $(`#${id}`).checked;
const KNOCKS = { soft: 'Golpe flojo', hard: 'Golpe fuerte', strike: 'Contra una farola', land: 'Farola que cae', glass: 'Cristal', crack: 'Plástico roto', post: 'Bolardo', bin: 'Papelera', open: 'Abrir puerta', shut: 'Cerrar puerta' };
/** Where one stands to hear a part of the town; the places are those of src/audio/city.js. */
const PLACES = { 'En ningún sitio': [5000, 5000], 'Campana de la catedral': [310, -240], 'Pájaros del parque': [-753, -300], 'Árboles de la Rambla': [-204, 60], 'Terrazas de la Font': [5, -92], 'Font del Centenari': [-429, -86], 'Mar y gaviotas': [265, 450], Puerto: [-450, 960], 'Tren que pasa': [-89, 560], 'Tren que llega': [-89, 552] };
const FILES = ['birds', 'capona', 'train', 'arrival', ...['skid', 'start', 'soft_1', 'soft_2', 'hard_1', 'hard_2', 'strike_1', 'strike_2', 'land_1', 'land_2', 'glass', 'crack', 'post', 'bin', 'open', 'shut_1', 'shut_2'].map((n) => `car/${n}`)].map((n) => `audio/${n}.mp3`);
const VOICES = await fetch(`${base}missions/index.json`).then((r) => r.json()).then((l) => Promise.all((Array.isArray(l) ? l : l.missions).map(async (m) => { const id = m.id ?? m, { scenes } = await (await fetch(`${base}missions/${id}/mission.json`)).json(); return Object.keys(scenes).map((s) => `missions/${id}/${s}`); }))).then((l) => l.flat());

let ctx, master, meter, city, bike, car, traffic, siren, horn, bytes;
function begin() {
  if (ctx) { ctx.resume(); return; }
  ctx = new AudioContext(); master = ctx.createGain(); meter = ctx.createAnalyser(); meter.fftSize = 2048; bytes = new Uint8Array(meter.frequencyBinCount); master.connect(meter).connect(ctx.destination); master.gain.value = value('volume') / 100;
  // the same noise and the same dice as in the game
  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), data = noise.getChannelData(0), dice = random(7231), chance = random(4127); for (let i = 0; i < data.length; i++) data[i] = dice() * 2 - 1; const beats = blows(ctx, chance);
  city = createCity(ctx, master, noise); bike = createBike(ctx, master, noise); car = createCar(ctx, master, noise, chance, base, beats); traffic = createTraffic(ctx, master, noise, beats); siren = createSiren(ctx, master); horn = createHorn(ctx, master); car.load(); $('#begin').hidden = true;
}
addEventListener('pointerdown', begin); addEventListener('keydown', begin);

const button = (to, text, f) => { const b = document.createElement('button'); b.textContent = text; b.onclick = () => { begin(); f(b); }; $(to).append(b); return b; };
for (const [kind, name] of Object.entries(KNOCKS)) button('#knocks', name, () => car.load().then(() => { car.knock(kind, value('strength') / 100 / (1 + (value('away') / 18) ** 2), value('side') / 100 * 0.8); }));
const MODELS = Object.values(Object.assign({}, ...await Promise.all(['catalogue', 'service'].map(async (n) => (await fetch(`${base}cars/${n}.json`)).json()))));
for (const [id, { name }] of Object.entries(HORNS)) button('#horns', name, () => { horn({ x: 0, z: -value('hornAway') }, { x: 0, z: 0, ...ear }, { horn: id, long: value('hornLong') / 100 }); $('#hornOf').textContent = `${name}: ${MODELS.filter((m) => m.horn === id).map((m) => m.name).join(', ')}`; });
let place = 'En ningún sitio', since = 0; for (const name of Object.keys(PLACES)) button('#places', name, (b) => { place = name; since = performance.now(); for (const o of $('#places').children) o.classList.toggle('on', o === b); });
/** One at a time, by the player of the browser: how the file itself sounds. */
let playing = null; const listen = (src, b, loud = 1) => { const same = playing?.b === b; if (playing) { playing.a.pause(); playing.b.classList.remove('on'); playing = null; } if (same) return; const a = new Audio(base + src); a.volume = Math.min(1, value('volume') / 100 * loud); a.onended = () => { b.classList.remove('on'); playing = null; }; b.classList.add('on'); playing = { a, b }; a.play(); };
for (const f of FILES) button('#files', f.replace('audio/', '').replace('.mp3', ''), (b) => listen(f, b));
for (const v of VOICES) button('#voices', v.replace('missions/', ''), (b) => listen(`${v}.mp3`, b, 1.6));

for (const i of document.querySelectorAll('input[type=range]')) { const s = document.createElement('span'), show = () => { s.textContent = `${i.value} ${i.dataset.unit ?? ''}`; }; i.after(s); i.addEventListener('input', show); show(); }
$('#volume').addEventListener('input', () => { if (master) master.gain.setTargetAtTime(value('volume') / 100, ctx.currentTime, 0.02); if (playing) playing.a.volume = Math.min(1, value('volume') / 100); });
/** The engine through its gears as src/street/driving.js has them: from a stand to 120 km/h and back. */
let ride = null; $('#ride').onclick = () => { begin(); ride = ride === null ? 0 : null; $('#ride').classList.toggle('on', ride !== null); };
const GEARS = [3.4, 1.95, 1.32, 0.97, 0.76], ROUND = 0.31;
function driven(dt) {
  if (ride === null) return on('carOn') ? { rpm: value('rpm'), load: value('load') / 100, speed: value('speed') / 3.6, skid: value('skid') / 100, dead: on('dead') } : null;
  ride += dt; const up = ride < 16, v = up ? 33 * (1 - Math.exp(-ride / 7)) : Math.max(0, 29.7 - (ride - 16) * 6), rounds = (g) => v / ROUND * 3.9 * GEARS[g] * 60 / (2 * Math.PI); let g = 0; while (g < 4 && rounds(g) > 5200) g++; if (ride > 24) { ride = null; $('#ride').classList.remove('on'); }
  return { rpm: Math.max(900, rounds(g)), load: up ? 1 : 0, speed: v, skid: !up && ride < 18 ? 0.7 : 0, dead: false };
}

/** A car that drives past, 60 m to each side; the ear stands beside the road and looks across it. */
const other = { name: 'seat_ibiza_5', code: { x: 1, y: 2 }, x: -60, y: 0, z: 0, v: 0, lane: null }, ear = { rightX: 1, rightZ: 0, up: 0, inside: false }; let before = performance.now();
const canvas = $('#picture'), k = canvas.getContext('2d');
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (now - before) / 1000); before = now; if (!ctx || ctx.state !== 'running') return;
  const state = driven(dt); car.update(state);
  bike({ x: 0, z: 0, speed: value('bikeSpeed') / 3.6, pedaling: on('pedal'), braking: on('brake'), riding: on('bikeOn') });
  Object.assign(patrol, { name: $('#sirenWho').value, tone: $('#sirenTone').value || undefined, stuck: on('sirenCross') ? 9 : 0, x: value('sirenSide') / 100 * value('sirenAway'), z: -Math.sqrt(1 - (value('sirenSide') / 100) ** 2) * value('sirenAway') });
  siren(on('sirenOn') ? patrol : null, { x: 0, z: 0, ...ear });
  other.v = value('passSpeed') / 3.6; other.lane = on('passOn') ? {} : null; other.x += other.v * dt; if (other.x > 60) other.x = -60; other.z = -value('passAway'); traffic({ x: 0, z: 0, ...ear, inside: on('inside') }, [other], () => !on('wall'));
  const [x, z] = PLACES[place], t = (now - since) / 1000; city({ x, z, ...ear, trains: place === 'Tren que pasa' ? { near: { x: -89 + (t % 30 - 15) * 9, z: 552, v: 9 } } : place === 'Tren que llega' ? { near: null, stopping: true } : { near: null } });
  // how loud and how high it is
  const { width: w, height: h } = canvas; meter.getByteFrequencyData(bytes); k.fillStyle = '#191d21'; k.fillRect(0, 0, w, h); k.fillStyle = '#e5734a'; for (let i = 0; i < 96; i++) { const from = Math.floor(2 ** (i / 96 * 9.4)), v = bytes[Math.min(bytes.length - 1, from)] / 255; k.fillRect(i * w / 96, h - v * h, w / 96 - 1, v * h); }
  meter.getByteTimeDomainData(bytes); let most = 0; for (const v of bytes) most = Math.max(most, Math.abs(v - 128) / 128); $('#peak').textContent = `Pico ${most ? (20 * Math.log10(most)).toFixed(0) : '−∞'} dB${most > 0.98 ? ' · satura' : ''}`; if (state && ride !== null) $('#said').textContent = `${Math.round(state.speed * 3.6)} km/h · ${Math.round(state.rpm)} rpm`; else $('#said').textContent = '';
  heard = most;
}
const patrol = {}; let heard = 0; requestAnimationFrame(frame);
window.playground = { begin, get heard() { return heard; }, get ctx() { return ctx; }, voices: VOICES };
