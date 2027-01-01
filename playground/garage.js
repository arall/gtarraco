import * as THREE from 'three';
import { HORNS, createHorn } from '../src/audio/horn.js';
import { Blocks } from '../src/engine/blocks.js';
import { tightReady } from '../src/engine/tighten.js';
import { plate } from '../src/street/car.js';
import { Cars } from '../src/street/cars.js';
import { working } from '../src/street/working.js';
import { loadDriving } from '../src/street/jolt.js';
import { $, Stage, fill, get } from './stage.js';

// garage.html: one car at a time with all that is known of its model, its horn, and all models side by side. ?car=<name of the catalogue> picks one.
const BODY = { hatch: 'Turismo', suv: 'Todocamino', mpv: 'Monovolumen', van: 'Furgón' }, PAINTS = { Blanco: 0xf2f2ee, Gris: 0x8d9196, Negro: 0x16181b, Rojo: 0xa01a1c, Azul: 0x27466f };
const ground = { at: () => 0, top: () => 0, inside: () => true }, blocks = new Blocks(), actors = new THREE.Group(), stage = new Stage(actors, [4.6, 1.9, -5.4], [0, 0.65, 0]), { scene, orbit } = stage; orbit.maxPolarAngle = 1.55; orbit.minDistance = 2.5; orbit.maxDistance = 25; orbit.autoRotateSpeed = 1.2;
const [catalogue, fleet, colours, service] = await Promise.all(['catalogue', 'fleet', 'colours', 'service'].map((n) => get(`cars/${n}.json`))); await tightReady;
Object.assign(service, working);
const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x77756f, roughness: 0.95 })); floor.receiveShadow = true; scene.add(floor);
const cars = new Cars(ground, blocks, { catalogue, fleet, colours, service, parking: [] }); actors.add(cars.loose);

// ---------------------------------------------------------------- what is known of each
const whole = Object.values(fleet.cars).reduce((s, c) => s + c.weight, 0), num = (v, n = 0) => v.toLocaleString('es', { minimumFractionDigits: n, maximumFractionDigits: n });
const MODELS = Object.fromEntries(Object.entries({ ...catalogue, ...service }).map(([id, c]) => { const k = cars.kinds[id], own = fleet.cars[id]; return [id, { id, name: c.name, body: BODY[c.body] ?? c.body, years: c.years, size: c.size, kg: k.kg, kw: k.kw, cv: k.kw * 1.3596, ratio: k.kg / (k.kw * 1.3596), horn: c.horn, registered: own?.registered ?? 0, share: own ? own.weight / whole : 0, radius: k.radius, lit: k.lit, triangles: k.body.index.count / 3, tested: null }]; }));
const COLUMNS = [['Modelo', (m) => m.name, (m) => m.name], ['Tipo', (m) => m.body, (m) => m.body], ['Largo', (m) => m.size[0], (m) => `${num(m.size[0], 2)} m`], ['Peso', (m) => m.kg, (m) => `${num(m.kg)} kg`], ['Potencia', (m) => m.cv, (m) => `${num(m.cv)} CV`], ['0–100', (m) => m.tested?.s100 ?? 1e9, (m) => (m.tested?.s100 ? `${num(m.tested.s100, 1)} s` : '–')], ['Punta', (m) => m.tested?.top ?? 0, (m) => (m.tested ? `${num(m.tested.top)} km/h` : '–')], ['Frenada', (m) => m.tested?.stop ?? 1e9, (m) => (m.tested?.stop ? `${num(m.tested.stop)} m` : '–')], ['En la calle', (m) => m.share, (m) => (m.share ? `${num(m.share * 100, 1)} %` : '–')], ['Claxon', (m) => HORNS[m.horn]?.name ?? '', (m) => HORNS[m.horn]?.name ?? '–']];

/** One car on an endless flat road, by the physics of the game: seconds to 100 km/h, the speed it gets to, metres to stop from 100. */
let driving = null, turn = Promise.resolve();
const test = (m) => (turn = turn.then(() => measure(m)));   // one after the other: they share one world
async function measure(m) {
  if (m.tested) return; driving ??= await loadDriving({ ground, blocks, stand: (c) => cars.stand(c), stays: () => true, passing: () => [], kind: (c) => cars.kinds[c.name] });
  const DT = 1 / 60, car = { name: m.id, kind: cars.kinds[m.id], x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 }, me = { x: 0, y: 0, z: 0, yaw: 0, v: 0, steer: 0, rolled: 0 }, out = { s100: null, top: 0, stop: null }, V = 100 / 3.6; let t = 0, from = null, since = 0;
  const run = (keys) => { driving.update(me, car, { gas: false, back: false, hand: false, want: 0, ...keys }, DT); t += DT; };
  for (let i = 0; i < 60; i++) run({}); t = 0;
  while (t < 90 && since < 4) { run({ gas: true }); const v = me.v * 3.6; if (out.s100 === null && me.v >= V) out.s100 = t; if (v > out.top + 0.3) { out.top = v; since = 0; } else since += DT; if (Math.round(t / DT) % 600 === 0) await new Promise((r) => setTimeout(r)); }
  if (out.s100 !== null) { for (let i = 0; i < 3600 && me.v > V; i++) run({}); from = me.z; for (let i = 0; i < 1200 && me.v > 0.3; i++) run({ back: true }); out.stop = Math.abs(me.z - from); }
  driving.remove(); m.tested = out;
}

// ---------------------------------------------------------------- the car that is shown
const ids = Object.keys(MODELS), ask = new URLSearchParams(location.search).get('car'); let shown = null, car = null, sorted = [4, -1];
function show(id) {
  shown = MODELS[id]; $('#car').value = id; history.replaceState(null, '', `?car=${id}`); if (car) cars.fold(car);
  const m = shown, fixed = !!service[id], year = Math.min(2025, Math.round((m.years[0] + Math.min(2025, m.years[1])) / 2)); $('#paint').disabled = fixed;
  car = cars.raise(cars.stand({ name: id, year, colour: new THREE.Color(fixed ? (id === 'gei_suv' ? 0x14171c : 0xffffff) : +$('#paint').value), code: plate(year, 0.4, 0.62), x: 0, z: 0, yaw: 0 })); steer(); tell(); test(m).then(() => { if (shown === m) tell(); });
}
function tell() {
  const m = shown, t = m.tested, wait = 'midiendo…', [L, W, H, base] = m.size, since = m.years[1] > 2025 ? `desde ${m.years[0]}` : m.years[0] === m.years[1] ? `${m.years[0]}` : `${m.years[0]}–${m.years[1]}`;
  $('#name').textContent = m.name;
  const rows = { Tipo: m.body, Años: since, 'Largo × ancho × alto': `${num(L, 2)} × ${num(W, 2)} × ${num(H, 2)} m`, 'Entre ejes': `${num(base, 2)} m`, Rueda: `${num(m.radius * 200)} cm`, Peso: `${num(m.kg)} kg`, Potencia: `${num(m.kw)} kW · ${num(m.cv)} CV`, 'Peso por CV': `${num(m.ratio, 1)} kg`, '0 a 100 km/h': t ? (t.s100 ? `${num(t.s100, 1)} s` : 'no llega') : wait, 'Velocidad punta': t ? `${num(t.top)} km/h` : wait, 'Frenada desde 100': t ? (t.stop ? `${num(t.stop, 1)} m` : '–') : wait, 'Matriculados aquí': m.registered ? num(m.registered) : '–', 'Se ve en la calle': m.share ? `${num(m.share * 100, 1)} % de los coches` : 'solo de servicio', 'Luces de emergencia': m.lit ? 'sí' : 'no', Triángulos: num(m.triangles), Claxon: HORNS[m.horn]?.name ?? '–' };
  $('#data').replaceChildren(...Object.entries(rows).flatMap(([k, v]) => [Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v })]));
  const same = Object.values(MODELS).filter((o) => o.horn === m.horn && o !== m).map((o) => o.name); $('#same').textContent = same.length ? `Mismo claxon: ${same.join(', ')}` : 'Ningún otro modelo lleva este claxon.'; table();
}
function table() {
  const box = $('#compare'), [by, way] = sorted, value = COLUMNS[by][1], keep = box.scrollTop, t = document.createElement('table'), head = t.createTHead().insertRow(), body = t.createTBody();
  COLUMNS.forEach(([n], i) => { const th = document.createElement('th'); th.textContent = n + (i === by ? (way > 0 ? ' ▲' : ' ▼') : ''); th.onclick = () => { sorted = [i, i === by ? -way : 1]; table(); }; head.append(th); });
  for (const m of Object.values(MODELS).sort((a, b) => { const [p, q] = [value(a), value(b)]; return (typeof p === 'string' ? p.localeCompare(q) : p - q) * way; })) { const tr = body.insertRow(); tr.classList.toggle('on', m === shown); tr.onclick = () => show(m.id); for (const [, , say] of COLUMNS) tr.insertCell().textContent = say(m); }
  box.replaceChildren(t); box.scrollTop = keep;
}
const steer = () => { for (const { hub, front } of car.wheels) if (front) hub.rotation.y = -$('#steer').value * Math.PI / 180; };
const step = (n) => show(ids[(ids.indexOf(shown.id) + n + ids.length) % ids.length]);

// ---------------------------------------------------------------- the horn
let ctx = null, master, horn;
function sound(how) { if (!ctx) { ctx = new AudioContext(); master = ctx.createGain(); master.connect(ctx.destination); horn = createHorn(ctx, master); } ctx.resume(); master.gain.value = $('#volume').value / 100; horn({ x: 0, z: -5 }, { x: 0, z: 0, rightX: 1, rightZ: 0 }, { horn: shown.horn, ...how }); }
$('#short').onclick = () => sound({ long: 0.14, times: 2 }); $('#long').onclick = () => sound({ long: 0.9 });

fill($('#car'), Object.values(MODELS).sort((a, b) => a.name.localeCompare(b.name)).map((m) => [m.id, m.name])); ids.sort((a, b) => MODELS[a].name.localeCompare(MODELS[b].name)); fill($('#paint'), Object.entries(PAINTS).map(([n, c]) => [c, n])); $('#paint').value = PAINTS.Rojo;
$('#car').onchange = (e) => { show(e.target.value); e.target.blur(); }; $('#paint').onchange = (e) => { cars.paint(car, +e.target.value); e.target.blur(); }; $('#steer').oninput = steer; $('#before').onclick = () => step(-1); $('#after').onclick = () => step(1); $('#table').onchange = (e) => { $('#compare').hidden = !e.target.checked; lift(); };
/** The car stands in the middle of what the table leaves free. */
function lift() { const { camera } = stage; if ($('#compare').hidden) camera.clearViewOffset(); else camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.17, innerWidth, innerHeight); }
addEventListener('resize', lift); lift();
addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || ['SELECT', 'INPUT'].includes(e.target.tagName)) return; if (e.code === 'ArrowRight') step(1); if (e.code === 'ArrowLeft') step(-1); if (e.code === 'KeyC' && !e.repeat) sound({ long: 0.6 }); });
show(MODELS[ask] ? ask : 'seat_ibiza_5'); $('#wait').remove(); stage.run(() => { orbit.autoRotate = $('#turn').checked; });
window.playground = { stage, MODELS, show, sound, cars, get shown() { return shown; }, get car() { return car; } };
// The others one after the other, so that all can be compared
let last = performance.now(); for (const id of ids) { await test(MODELS[id]); if (performance.now() - last > 400) { last = performance.now(); table(); } await new Promise((r) => setTimeout(r)); } tell();
