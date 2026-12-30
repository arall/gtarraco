import * as THREE from 'three';
import { Blocks } from '../src/engine/blocks.js';
import { tightReady } from '../src/engine/tighten.js';
import { Carjack } from '../src/play/carjack.js';
import { Extras } from '../src/play/extras.js';
import { dress, initial, makePlayer } from '../src/play/wardrobe.js';
import { plate } from '../src/street/car.js';
import { Cars } from '../src/street/cars.js';
import { Crowd } from '../src/street/crowd.js';
import { loadFolk, throng } from '../src/street/folk.js';
import { Traffic } from '../src/street/traffic.js';
import { loadPeople } from '../src/street/walker.js';
import { hearing } from './voices.js';
import { $, Stage, cast, fill, get } from './stage.js';

// carjack.html: a car of the traffic taken from its driver (src/play/carjack.js), again and again. ?car=&mood=&side=&t= stops at a moment, for pictures.
const TICK = 1 / 60, MOODS = { timid: 0.1, normal: 0.5, hot: 0.9 }, KERB = 3.2, ask = new URLSearchParams(location.search);
const ground = { at: (x) => (x > KERB || x < -KERB - 3.4 ? 0.12 : 0), top: (x) => (x > KERB || x < -KERB - 3.4 ? 0.12 : 0), inside: () => true }, blocks = new Blocks(), actors = new THREE.Group(), stage = new Stage(actors, [-5.6, 2.3, -4.2], [-0.9, 0.85, 0]);
const [catalogue, fleet, colours, service, wardrobe] = await Promise.all([...['catalogue', 'fleet', 'colours', 'service'].map((n) => get(`cars/${n}.json`)), loadPeople(false), loadFolk(stage.renderer)]); await tightReady;
const cars = new Cars(ground, blocks, { catalogue, fleet, colours, service, parking: [] }), lane = (a, b, p) => ({ a, b, p, next: [], v: 36, k: 'residential', i: 0, n: 1 });
const traffic = new Traffic(ground, cars, { lanes: [lane(0, 1, [[0, 90], [0, -90]]), lane(1, 0, [[-3.4, -90], [-3.4, 90]])] });
const nodes = [[4.6, -80], [4.6, 0], [4.6, 80], [-8.2, -80], [-8.2, 0], [-8.2, 80]], crowd = new Crowd(ground, blocks, wardrobe, { nodes, edges: [[0, 1, 1, 1], [1, 2, 1, 1], [3, 4, 1, 1], [4, 5, 1, 1]] }); for (const e of crowd.edges) e.zones = []; crowd.traffic = traffic;
const extras = new Extras(crowd), walker = makePlayer(), me = { mode: 'foot', x: 0, y: 0, z: 0, yaw: 0, v: 0, low: false }, { sound, cries, listen } = hearing({ crowd, traffic }); dress(walker, initial);
actors.add(cars.group, cars.loose, traffic.group, crowd.group, walker.group, throng()); cast(actors);
const slab = (x, w, h, ink) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, 180).translate(x, h - 0.1, 0), new THREE.MeshStandardMaterial({ color: ink, roughness: 0.95 })); m.receiveShadow = true; stage.scene.add(m); };
slab(-1.7, 9.9, 0, 0x6d7074); slab(KERB + 3, 6, 0.12, 0xa8a49a); slab(-KERB - 6.4, 6, 0.12, 0xa8a49a);

let car = null, time = 0, told = [], jack;
jack = new Carjack({ me, traffic, cars, crowd, extras, blocks, ground, walker, cries, heard: (...q) => sound.knock(...q), report: (o) => { told.push(`${time.toFixed(1)} s: aviso`); o.phones = false; }, fails: () => { told.push('se escapa'); },
  board(c) { cars.take(c); actors.attach(c.group); me.mode = 'car'; me.car = c; me.v = 0; } });

function begin() {
  if (jack.on) jack.stop(); for (const o of jack.people) extras.free(o); jack.people = []; if (me.car) { cars.fold(me.car); me.car = null; }
  for (const o of crowd.all) { crowd.leave(o); o.walker.group.visible = false; crowd.apart.delete(o.card.id); } for (const o of traffic.all) if (o.lane) traffic.gone(o); for (const c of [...cars.all]) { if (c.group) cars.fold(c); cars.free(c); } cars.all.length = 0;
  const name = $('#car').value, year = Math.min(2025, catalogue[name].years[0] + 1), d = traffic.dice; time = 0; told = []; me.mode = 'foot';
  car = { name, year, colour: new THREE.Color([0xa01a1c, 0x27466f, 0xf2f2ee, 0x8d9196][Math.floor(d() * 4)]), code: plate(year, d(), d()), chase: null, rush: 0, fear: 0, from: null, gives: null, temper: MOODS[$('#mood').value], lane: traffic.lanes[0], turn: null, before: null, s: 90, next: null, v: 0, eager: 1, rolled: 0, steer: 0, stuck: 0, waits: 0, yields: new Set(), holds: new Set(), by: null, dare: 0, past: new Set(), more: [], way: 0, path: null, front: null, calm: 0, free: null, dodges: 0, warned: 0, flashes: 0, behind: 0, alarm: 0, noside: 0, presses: 0, considered: false };
  traffic.pose(car, 1); traffic.all.push(car); traffic.look(0, 0); Object.assign(me, { left: { x: -2.6, z: 1.6 }, right: { x: 2.6, z: 0.4 }, back: { x: 0.3, z: 3.2 } }[$('#side').value], { y: 0, yaw: Math.PI / 2, v: 0 });
  jack.begin(car); jack.act.runs = false;
}
function step(dt) {
  if (!dt) return; time += dt; if (jack.on) jack.walk(dt, false);
  const c = me.car; if (c) { me.v = Math.min(11, me.v + 3 * dt); c.z -= me.v * dt; cars.stand(c); cars.pose(c); me.x = c.x; me.z = c.z; for (const { w, q } of c.wheels) w.rotation.x -= (q < 0 ? -1 : 1) * me.v * dt / c.kind.radius; if (c.z < -80) me.v = 0; }
  walker.group.visible = me.mode === 'foot'; if (walker.group.visible) { walker.group.position.set(me.x, me.y, me.z); walker.group.rotation.set(0, me.yaw, 0, 'YXZ'); walker.level = 0; walker.move(me.v, dt); jack.pose(dt); walker.group.updateMatrixWorld(true); }
  const player = { x: me.x, z: me.z, y: me.y, yaw: me.yaw, v: me.v, long: c ? c.kind.L / 2 : 0.25, wide: c ? c.kind.W / 2 : 0.3, strikes: !!c }; cries.update(dt, player); jack.update(dt, player, stage.camera);
  if (Math.hypot(crowd.at.x, crowd.at.z) > 1e6) crowd.look(0, 0); crowd.want = 5; crowd.update(dt, { ...player, x: 0, z: 0, long: -9, wide: -9, strikes: false, v: 0 }, stage.camera);
  traffic.time += dt; for (const o of traffic.all) if (o.lane) traffic.drive(o, dt, [], []); traffic.draw(); cars.update(0, 0);
}
/** From the beginning to a moment, at once. */
function seek(t) { begin(); while (time < t) step(TICK); $('#stop').checked = true; }

fill($('#car'), Object.entries(catalogue).filter(([n]) => cars.civil.has(n)).map(([n, c]) => [n, c.name])); for (const n of ['car', 'mood', 'side']) { if (ask.get(n)) $(`#${n}`).value = ask.get(n); $(`#${n}`).onchange = () => { $('#stop').checked = false; begin(); }; }
$('#again').onclick = () => { $('#stop').checked = false; begin(); }; $('#quit').onclick = () => jack.cancel(); $('#time').oninput = () => seek(+$('#time').value);
addEventListener('keydown', (e) => { if (e.repeat || e.target.matches('select')) return; const box = { KeyL: '#slow', Space: '#stop' }[e.code]; if (box) { e.preventDefault(); $(box).checked = !$(box).checked; } if (e.code === 'KeyR') $('#again').click(); if (e.code === 'KeyE') jack.cancel(); });
$('#wait').remove(); if (ask.has('t')) seek(+ask.get('t')); else begin();
const PHASES = { reach: 'va a la puerta', open: 'abre', pull: 'lo saca', enter: 'se sube' };
stage.run((dt) => { if (!$('#stop').checked) step(dt); listen(stage.orbit.target, stage.camera); $('#says').textContent = `${time.toFixed(1)} s`; if (document.activeElement !== $('#time')) $('#time').value = time; $('#note').textContent = [jack.act ? PHASES[jack.act.phase] : me.car ? 'se va' : 'nada', ...told].join(' · '); }, () => ($('#slow').checked ? 0.2 : 1));
window.jackpot = { jack, seek, step, stage, me, crowd, traffic, cars, sound };
