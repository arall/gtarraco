import * as THREE from 'three';
import { random } from '../src/city/buildings.js';
import { Blocks } from '../src/engine/blocks.js';
import { plate } from '../src/street/car.js';
import { tightReady } from '../src/engine/tighten.js';
import { Cars } from '../src/street/cars.js';
import { Crowd } from '../src/street/crowd.js';
import { Person, loadFolk, throng } from '../src/street/folk.js';
import { loadDriving } from '../src/street/jolt.js';
import { Ragdoll, rise } from '../src/street/ragdoll.js';
import { loadPeople, someone } from '../src/street/walker.js';
import { $, Stage, cast, fill, get } from './stage.js';

// ragdoll.html: people who fall by the physics (src/street/ragdoll.js), beside how they fall in the game today (`lie` of src/street/crowd.js).
const TICK = 1 / 120, STAIRS = { x: 8, half: 2, tread: 0.5, rise: 0.17, n: 12, flat: 4 }, WALL = -7;
const high = (x, z) => { const { half, tread, rise: up, n, flat } = STAIRS, d = -z; return Math.abs(x - STAIRS.x) < half && d > 0 && d < n * tread + flat ? up * Math.min(n, Math.ceil(d / tread)) : 0; };
const ground = { at: high, top: high, inside: () => true }, blocks = new Blocks(), actors = new THREE.Group(), stage = new Stage(actors, [3.6, 2.2, 5.2], [0, 0.7, 0]);

const [catalogue, fleet, colours, service, wardrobe] = await Promise.all([...['catalogue', 'fleet', 'colours', 'service'].map((n) => get(`cars/${n}.json`)), loadPeople(false), loadFolk(stage.renderer)]);
await tightReady;
const cars = new Cars(ground, blocks, { catalogue, fleet, colours, service, parking: [] }), crowd = new Crowd(ground, blocks, wardrobe, { nodes: [], edges: [] }); actors.add(cars.loose, crowd.group, throng());
{ // the floor as the physics feel it, and the wall
  const N = 120, S = 0.25, g = new THREE.PlaneGeometry(N * S * 2, N * S * 2, N * 2, N * 2).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, high(p.getX(i), p.getZ(i))); g.computeVertexNormals();
  const floor = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x8d8b86, roughness: 0.95, flatShading: true })), wall = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.5, 6).translate(WALL, 1.25, 0), new THREE.MeshStandardMaterial({ color: 0xb9b2a4 }));
  const grid = new THREE.GridHelper(60, 60, 0x55585c, 0x787b7e); grid.position.y = 0.01; floor.receiveShadow = floor.castShadow = wall.castShadow = wall.receiveShadow = true; stage.scene.add(cast(floor), cast(wall), grid); blocks.add([WALL, -3], [WALL, 3], 2.5);
}
const driving = await loadDriving({ ground, blocks, stand: (c) => cars.stand(c), stays: () => true, passing: () => [], kind: (c) => cars.kinds[c.name], dented: (c, p, way, speed) => cars.dent(c, p, way, speed) });

// ---------------------------------------------------------------- who falls
const dice = random(612), one = () => { const walker = new Person(someone(wardrobe, dice)); crowd.group.add(walker.group); return { walker, x: 0, y: 0, z: 0, yaw: 0, v: 0, fallen: 0, doll: null, up: null }; };
const people = Array.from({ length: 8 }, one), today = one(), value = (id) => +$(id).value; let car = null, me = null, owed = 0, busy = null, braking = false;
const place = (o, x, z, yaw, y = ground.top(x, z)) => { o.doll?.end(); Object.assign(o, { x, y, z, yaw, v: 0, fallen: 0, doll: null, up: null }); const { group } = o.walker; group.visible = true; group.position.set(x, y, z); group.rotation.set(0, yaw, 0, 'YXZ'); o.walker.detail(false, true, 3); o.walker.pace = 0; o.walker.move(0, 0.1); group.updateMatrixWorld(true); };
const fall = (o, v = [0, 0, 0]) => { if (o.doll) return; o.up = null; driving.around(o.x, o.z, 0); o.doll = new Ragdoll(driving, o.walker, { v, stiff: value('#stiff') }); };
/** How the game does it now, with the numbers of `struck` in src/street/crowd.js. */
const asNow = (speed, way) => { if ($('#today').checked) Object.assign(today, { fallen: 9, time: 0, v: Math.min(7, speed * 0.45), way }); };

function clear() {
  busy = null; braking = false; driving.remove(); if (car) { cars.fold(car); car = null; }
  for (const o of [...people, today]) { o.doll?.end(); Object.assign(o, { doll: null, up: null, fallen: 0 }); o.walker.group.visible = false; }
}
/** So many people, side by side, looking to the camera. */
function line(x, z, yaw, y) { const n = value('#many'); for (let i = 0; i < n; i++) { const side = (i - (n - 1) / 2) * 0.8; place(people[i], x + side * Math.cos(yaw), z - side * Math.sin(yaw), yaw, y); } if ($('#today').checked) place(today, x + (n / 2 + 1) * Math.cos(yaw), z - (n / 2 + 1) * Math.sin(yaw), yaw, y === undefined ? undefined : 0); return people.slice(0, n); }
const after = (seconds, f) => { busy = { t: seconds, f }; };

function runOver(kmh) {
  const who = line(0, 0, Math.PI / 2), name = $('#car').value, year = Math.min(2025, catalogue[name].years[0] + 1), z = 7 + kmh / 3.6 * 0.6; who.forEach((o, i) => place(o, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.5, -0.6 * i, Math.PI / 2)); if ($('#today').checked) place(today, 3.2, 0, Math.PI / 2);
  car = cars.raise(cars.stand({ name, year, colour: new THREE.Color(0xa01a1c), code: plate(year, 0.4, 0.6), x: 0, z, yaw: 0 })); me = { x: 0, z, yaw: 0, v: 0, steer: 0, rolled: 0 }; const v = kmh / 3.6;
  driving.update(me, car, { want: 0 }, TICK); driving.bodies.SetLinearVelocity(driving.body.GetID(), driving.vec(0, 0, -v)); for (let i = 0; i < 4; i++) driving.vehicle.GetWheel(i).SetAngularVelocity(v / car.kind.radius); driving.gears.Set(kmh < 35 ? 1 : kmh < 65 ? 2 : 3, 1); driving.engine.SetCurrentRPM(3000);
}
const push = (o, x, z) => { fall(o); for (const [n, k] of [['chest', 0.6], ['head', 0.1], ['pelvis', 0.3]]) o.doll.hit(n, [x * k, 0, z * k]); };
const SCENES = {
  'Se desploma': () => { const who = line(0, 0, Math.PI); after(0.4, () => { who.forEach((o) => fall(o)); asNow(0, 0); }); },
  'Empujón de frente': () => { const who = line(0, 0, Math.PI); after(0.4, () => { who.forEach((o) => push(o, 0, -value('#blow'))); asNow(5, 0); }); },
  'Empujón por la espalda': () => { const who = line(0, 0, Math.PI); after(0.4, () => { who.forEach((o) => push(o, 0, value('#blow'))); asNow(5, Math.PI); }); },
  'Contra el muro': () => { const who = line(WALL + 2.2, 0, Math.PI / 2); after(0.4, () => { who.forEach((o) => fall(o, [-6, 1, 0])); asNow(12, Math.PI / 2); }); },
  'Por la escalera': () => { const { x, tread, n } = STAIRS, who = line(x, -n * tread - 0.5, Math.PI); after(0.4, () => { who.forEach((o) => push(o, 0, value('#blow') * 1.4)); asNow(7, Math.PI); }); },
  'Desde 4 metros': () => { const who = line(0, 0, Math.PI, 4); who.forEach((o) => fall(o)); },
  'Corriendo, tropieza': () => { const who = line(0, 4, 0); who.forEach((o) => { for (let i = 0; i < 40; i++) o.walker.move(5, 1 / 60); o.walker.group.updateMatrixWorld(true); fall(o, [0, 0, -5]); }); asNow(11, 0); },
  'Atropello a 30': () => runOver(30), 'Atropello a 50': () => runOver(50), 'Atropello a 80': () => runOver(80),
};
let scene = 'Empujón de frente';
function play(name = scene) { scene = name; clear(); const stairs = name.includes('escalera'), wall = name.includes('muro'); stage.orbit.target.x = stairs ? STAIRS.x : wall ? WALL + 2 : 0; for (const b of $('#zones').children) b.classList.toggle('on', b.textContent === name); SCENES[name](); }

// ---------------------------------------------------------------- the page
for (const name of Object.keys(SCENES)) { const b = document.createElement('button'); b.textContent = name; b.onclick = () => { b.blur(); play(name); }; $('#zones').append(b); }
fill($('#car'), Object.entries(catalogue).map(([n, c]) => [n, c.name]).sort((a, b) => a[1].localeCompare(b[1]))); $('#car').value = 'seat_ibiza_5'; $('#car').onchange = () => play();
for (const [id, unit] of [['stiff', 'Nm'], ['blow', 'kg·m/s'], ['many', '']]) { const show = () => { $(`#${id}Says`).textContent = `${$(`#${id}`).value} ${unit}`; }; $(`#${id}`).oninput = show; show(); } $('#many').onchange = $('#stiff').onchange = $('#today').onchange = () => play();
const getUp = () => { for (const o of people) if (o.doll) { o.doll.end(); o.doll = null; o.up = rise(o.walker, ground); } }; $('#up').onclick = getUp;
addEventListener('keydown', (e) => { if (e.target.tagName === 'SELECT' || e.metaKey || e.ctrlKey) return; if (e.code === 'KeyR') play(); if (e.code === 'KeyL') $('#slow').click(); if (e.code === 'KeyE') getUp(); if (e.code === 'KeyH') $('#panel').hidden = !$('#panel').hidden; });
/** A click pushes who is under it, away from the eye. */
stage.onClick((ray) => {
  let best = null; for (const o of people) { if (!o.walker.group.visible) continue; if (!o.doll) { const c = o.walker.group.position.clone(); c.y += 0.95; if (ray.distanceToPoint(c) < 0.6) fall(o); } const n = o.doll?.nearest(ray, 0.25); if (n) best = [o, n]; }
  if (best) { const [o, { name, at }] = best, k = value('#blow'); o.doll.hit(name, [ray.direction.x * k, ray.direction.y * k + k * 0.15, ray.direction.z * k], at); }
});

function step(dt) {
  if (busy && (busy.t -= dt) < 0) { const { f } = busy; busy = null; f(); }
  if (car) {
    // He becomes a doll just before the car is there, not when it is in him already
    const nose = car.z - car.kind.L / 2, soon = 0.25 + Math.abs(me.v) * 0.03; for (const o of people) if (o.walker.group.visible && !o.doll && !o.up && Math.abs(o.x - car.x) < car.kind.W / 2 + 0.25 && nose - o.z < soon && nose > o.z - 1) { fall(o); if (!braking) { braking = true; asNow(Math.abs(me.v), 0); } }
    driving.update(me, car, { want: 0, back: braking && me.v > 0.4 && $('#brake').checked }, dt); cars.pose(car);
    car.wheels.forEach(({ hub, w, q }, i) => { const s = car.sprung?.[i]; hub.position.y = car.kind.radius + Math.min(0.06, s?.up ?? 0); w.rotation.set((q < 0 ? 1 : -1) * (s?.turned ?? 0), q < 0 ? Math.PI : 0, 0, 'YXZ'); });
  } else { owed += dt; for (; owed >= TICK; owed -= TICK) { driving.world.Step(TICK, 1); driving.settle(); } }
  for (const o of people) {
    if (o.doll) { o.doll.update(dt); if ($('#self').checked && o.doll.calm > 1.5) { o.doll.end(); o.doll = null; o.up = rise(o.walker, ground); } } else if (o.up) { if (o.up(dt)) { const { x, y, z } = o.walker.group.position; Object.assign(o, { x, y, z, up: null }); } } else if (o.walker.group.visible) o.walker.move(0, dt);
  }
  if (today.walker.group.visible) if (today.fallen) crowd.lie(today, dt); else today.walker.move(0, dt);
  crowd.group.updateMatrixWorld(true); Person.write();
  const lying = people.filter((o) => o.doll); $('#state').textContent = lying.length ? `${lying.length} en el suelo o cayendo · cadera a ${(lying[0].doll.speed * 3.6).toFixed(0)} km/h · ${lying[0].doll.calm > 0 ? 'quieto' : 'en movimiento'}` : 'De pie';
}
$('#wait').remove(); play(); stage.run(step, () => ($('#slow').checked ? 0.2 : 1));
window.playground = { stage, people, today, driving, play, step, scenes: Object.keys(SCENES), get car() { return car; } };
