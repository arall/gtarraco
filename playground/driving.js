import * as THREE from 'three';
import { makeFurniture } from '../src/city/furniture.js';
import { makeSky } from '../src/city/ground.js';
import { Blocks } from '../src/engine/blocks.js';
import { Shade } from '../src/engine/shade.js';
import { SHADOW } from '../src/engine/sight.js';
import { setupCamera } from '../src/player/camera.js';
import { setupMoving } from '../src/player/moving.js';
import { setupPlacing } from '../src/player/placing.js';
import { playerState } from '../src/player/state.js';
import { Bike } from '../src/street/bike.js';
import { plate } from '../src/street/car.js';
import { tightReady } from '../src/engine/tighten.js';
import { Cars } from '../src/street/cars.js';
import { contacts } from '../src/street/contact.js';
import { Crowd } from '../src/street/crowd.js';
import { FEEL } from '../src/street/driving.js';
import { loadFolk, throng } from '../src/street/folk.js';
import { human } from '../src/street/human.js';
import { Signals } from '../src/street/signals.js';
import { Traffic } from '../src/street/traffic.js';
import { loadPeople } from '../src/street/walker.js';
import { hearing } from './voices.js';
import { ZONES, draw, ground, labels, parked, stops, things, walls, ways } from './course.js';

// driving.html: the cars of the game on a course of their own, for people to try them. All that moves is the code of the game; here it is only put together,
// as src/main.js does, without the town. ?car=<name of the catalogue>&zone=<number from 1>&speed=<km/h> say how it begins.
const $ = (s) => document.querySelector(s), ask = new URLSearchParams(location.search), base = import.meta.env.BASE_URL;
const PAINTS = { Blanco: 0xf2f2ee, Gris: 0x8d9196, Negro: 0x16181b, Rojo: 0xa01a1c, Azul: 0x27466f };

const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(68, 1, 0.08, 16000), sun = new THREE.Vector3(0.66, 0.5, 0.58).normalize(), light = new THREE.DirectionalLight(0xfff1de, 4);
scene.fog = new THREE.Fog(0xc6cdd0, 120, 6500); light.castShadow = true; light.shadow.mapSize.setScalar(2048); light.shadow.normalBias = 0.12; light.shadow.bias = -0.0004;
Object.assign(light.shadow.camera, { left: -85, right: 85, top: 85, bottom: -85, near: 10, far: 500 });
scene.add(light, light.target, new THREE.HemisphereLight(0xbccfe6, 0xb8a68c, 2.25), makeSky(sun));

const get = async (n) => (await fetch(`${base}cars/${n}.json`)).json();
const [catalogue, fleet, colours, service, wardrobe, walker, asphalt] = await Promise.all([get('catalogue'), get('fleet'), get('colours'), get('service'), loadPeople(false), human('player', { rhythm: 0.5 }, false), new THREE.TextureLoader().loadAsync(`${base}tex/asphalt_c.jpg`), loadFolk(renderer)]);
asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping; asphalt.anisotropy = 8; asphalt.colorSpace = THREE.SRGBColorSpace;

await tightReady;
const blocks = new Blocks(), { roads, walks, lights } = ways(), cars = new Cars(ground, blocks, { catalogue, fleet, colours, service, parking: [] });
const crowd = new Crowd(ground, blocks, wardrobe, walks), traffic = new Traffic(ground, cars, roads), bike = new Bike(); traffic.meet(crowd); crowd.traffic = traffic; bike.group.visible = false;
const actors = new THREE.Group(), mine = new THREE.Group(); mine.add(bike.group, walker.group); actors.add(mine, cars.loose, crowd.group, throng(), traffic.group); scene.add(actors, cars.group);
const fixed = [draw(asphalt), walls()], cast = (root) => root.traverse((o) => { if (o.castShadow) o.layers.enable(SHADOW); }); scene.add(...fixed); fixed.forEach(cast); scene.traverse((o) => { if (o.isLight) o.layers.enableAll(); });
const contact = contacts(scene, cars, traffic, crowd), shade = new Shade(renderer, scene, light, sun, actors); cars.changed = () => shade.soon();

// ---------------------------------------------------------------- the player: src/player/
const none = () => {}, last = { blow: 0, most: 0 };
const my = playerState({ scene, camera, renderer, ground, blocks, roads, cars, traffic, crowd, bike, walker, mine, shade, zone: null, trains: null, mapOnly: false, city: { roads: [], streets: [], buildings: [] }, under: { well: () => false }, reflectStreet: none }, true);
my.play = { skill: { wheel: 0, legs: 0 }, sprint: (on) => on, hurt: none, wrong: none, rammed: none, crash(speed) { last.blow = speed; last.most = Math.max(last.most, speed); } };
setupPlacing(my); setupMoving(my); setupCamera(my); my.third = true;
const { me, keys, look, down } = my, { sound, cries } = hearing({ crowd, traffic }); my.sound = sound;

// ---------------------------------------------------------------- the course, whole again whenever one wants
let props = [], signals, furniture;
function rebuild() {
  const { driving, knocks } = my;
  if (driving) { driving.remove(); for (const e of driving.loose.values()) driving.forget(e); driving.loose.clear(); for (const body of driving.walls.values()) driving.drop(body); driving.walls.clear(); }
  if (knocks) { for (const o of knocks.fallen.values()) o.removeFromParent(); knocks.fallen.clear(); }
  for (const c of [...cars.raised]) if (c !== my.car) cars.fold(c);
  for (const o of props) { o.removeFromParent(); o.traverse((m) => { m.geometry?.dispose(); if (m.isSprite) { m.material.map.dispose(); m.material.dispose(); } }); }
  cars.all.length = 0; blocks.cells.clear(); stops(blocks);
  parked.forEach(([x, z, yaw], i) => { const c = cars.stand({ name: ['renault_clio_4', 'seat_leon_3', 'dacia_sandero_2'][i % 3], year: 2016, colour: new THREE.Color(Object.values(PAINTS)[i % 5]), code: plate(2016, i / 9, i / 11), x, z, yaw }); cars.all.push(c); cars.stop(c); });
  furniture = makeFurniture(things, ground, blocks); signals = new Signals(lights, ground, blocks); furniture.userData.hang(); props = [furniture, signals.group, labels(blocks)]; props.forEach(cast); scene.add(...props);
  crowd.seats = furniture.userData.seats; cars.eye.x = 1e9; shade.stale = true;
}

let zone = Math.min(ZONES.length, Math.max(1, +ask.get('zone') || 1)) - 1, launch = 0;
/** To where a zone begins, in the car, and as fast as was chosen. */
function start(n = zone) {
  zone = n; if (me.mode === 'bike') { me.mode = 'foot'; bike.group.visible = false; } if (me.mode === 'foot') board(my.other ?? fresh());
  my.driving?.remove(); const { x, z, yaw } = ZONES[n]; my.put(x, z, yaw); me.y = ground.top(x, z); launch = +$('#speed').value / 3.6; last.blow = last.most = 0; Object.assign(timer, { from: null, brake: null }); show();
}
const fresh = () => { const name = $('#car').value, [from, to] = (catalogue[name] ?? service[name]).years, year = Math.min(2025, Math.round((from + to) / 2)); return cars.stand({ ...ZONES[zone], name, year, colour: new THREE.Color(service[name] ? 0xffffff : +$('#paint').value), code: plate(year, 0.4, 0.62), taken: true }); };
function board(c) { if (!cars.all.includes(c)) { cars.all.push(c); cars.stop(c); } my.car = cars.take(c); my.other = c; mine.add(c.group); me.mode = 'car'; }
/** Another car, in the same place. */
function swap() {
  const at = { x: me.x, z: me.z, yaw: me.yaw }, was = my.car ?? my.other; my.driving?.remove();
  if (was) { if (cars.all.includes(was)) { cars.all.splice(cars.all.indexOf(was), 1); cars.free(was); } const e = my.driving?.loose.get(was); if (e) { my.driving.forget(e); my.driving.loose.delete(was); } if (was.group) cars.fold(was); }
  my.car = null; board(fresh()); my.put(at.x, at.z, at.yaw);
}
/** Under way at once: body, wheels and engine get their speed when the physics have built the car. In first gear the engine would brake it out of its line. */
function hurl() {
  const d = my.driving; if (!launch || !d?.body || d.left.car !== my.car) return;
  d.bodies.SetLinearVelocity(d.body.GetID(), d.vec(-Math.sin(me.yaw) * launch, 0, -Math.cos(me.yaw) * launch)); for (let i = 0; i < 4; i++) d.vehicle.GetWheel(i).SetAngularVelocity(launch / my.car.kind.radius);
  const kmh = launch * 3.6; d.gears.Set(kmh < 35 ? 1 : kmh < 65 ? 2 : kmh < 100 ? 3 : 4, 1); d.engine.SetCurrentRPM(3500); launch = 0; timer.from = null;
}

// ---------------------------------------------------------------- the page
const fill = (select, list) => { for (const [value, text] of list) select.add(new Option(text, value)); };
fill($('#car'), Object.entries({ ...catalogue, ...service }).map(([n, c]) => [n, c.name]).sort((a, b) => a[1].localeCompare(b[1]))); $('#car').value = catalogue[ask.get('car')] || service[ask.get('car')] ? ask.get('car') : 'seat_ibiza_5';
fill($('#paint'), Object.entries(PAINTS).map(([n, c]) => [c, n])); $('#paint').value = PAINTS.Rojo;
fill($('#speed'), [0, 30, 50, 80, 120].map((v) => [v, v ? `Lanzado a ${v} km/h` : 'Desde parado'])); $('#speed').value = [30, 50, 80, 120].includes(+ask.get('speed')) ? ask.get('speed') : 0;
ZONES.forEach(({ name, note }, i) => { const b = document.createElement('button'); b.textContent = name; b.title = note; b.onclick = () => start(i); $('#zones').append(b); });
function show() {
  [...$('#zones').children].forEach((b, i) => b.classList.toggle('on', i === zone)); $('#note').textContent = ZONES[zone].note;
  history.replaceState(null, '', `?${new URLSearchParams({ car: $('#car').value, zone: zone + 1, ...(+$('#speed').value && { speed: $('#speed').value }) })}`);
}
$('#car').onchange = () => { swap(); show(); }; $('#paint').onchange = () => { if (my.car && !service[my.car.name]) cars.paint(my.car, +$('#paint').value); }; $('#speed').onchange = () => start();
$('#mend').onclick = mend; $('#whole').onclick = () => { rebuild(); start(); };
$('#people').onchange = (e) => { if (!e.target.checked) for (const o of [...crowd.all, ...crowd.sitting]) { crowd.part(o); o.walker.group.visible = false; o.seat = null; } };
$('#traffic').onchange = (e) => { if (!e.target.checked) { for (const c of traffic.all) if (c.lane) traffic.gone(c); traffic.draw(); } else traffic.fresh = true; };
for (const el of document.querySelectorAll('#panel select, #panel input, #panel button')) for (const event of ['change', 'click']) el.addEventListener(event, () => { if (el.tagName !== 'SELECT' || event === 'change') el.blur(); });
function mend() { const c = my.car ?? my.other; if (c?.skin) cars.mend(c); last.blow = last.most = 0; }

/** What src/street/driving.js knows as FEEL, to be moved while one drives: [name, what it is, least, most, step]. The page keeps it; the game does not. */
const KNOBS = [['power', 'Potencia', 0.4, 2.5, 0.05], ['brakes', 'Frenos', 0.4, 2, 0.05], ['grip', 'Agarre', 0.4, 1.4, 0.02], ['slide', 'Agarre con freno de mano', 0.1, 1, 0.05], ['nose', 'Peso delante', 0.4, 0.7, 0.01], ['tall', 'Altura del peso', 0.2, 0.5, 0.005], ['sag', 'Blandura del muelle', 0.04, 0.2, 0.01], ['damping', 'Amortiguador', 0.1, 1, 0.02], ['lock', 'Giro máximo', 0.3, 0.9, 0.02], ['hands', 'Rapidez del volante', 0.6, 5, 0.1]];
const GAME = { ...FEEL }, KEPT = 'gtarraco.playground.feel'; try { const kept = JSON.parse(localStorage.getItem(KEPT)) ?? {}; for (const [n, , a, b] of KNOBS) if (kept[n] >= a && kept[n] <= b) FEEL[n] = kept[n]; } catch { /* nothing kept */ }
/** The car is built anew where it is, as fast as it was. */
function feel(n, v) { FEEL[n] = v; try { localStorage.setItem(KEPT, JSON.stringify(FEEL)); } catch { /* not kept */ } if (my.driving?.body) { launch = Math.max(0, me.v); my.driving.remove(); } }
const knobs = KNOBS.map(([n, name, min, max, step]) => {
  const label = document.createElement('label'), says = document.createElement('b'), input = Object.assign(document.createElement('input'), { type: 'range', min, max, step, value: FEEL[n] }), tell = () => { says.textContent = `${FEEL[n]}${FEEL[n] === GAME[n] ? '' : ` (juego: ${GAME[n]})`}`; input.value = FEEL[n]; };
  input.dataset.feel = n; input.oninput = () => { feel(n, +input.value); tell(); }; label.append(`${name} `, says, input); $('#knobs').append(label); tell(); return tell;
});
$('#asGame').onclick = () => { for (const [n] of KNOBS) feel(n, GAME[n]); knobs.forEach((f) => f()); };
$('#copy').onclick = () => navigator.clipboard.writeText(JSON.stringify(FEEL)).then(() => { $('#copy').textContent = 'Copiado'; setTimeout(() => { $('#copy').textContent = 'Copiar'; }, 1200); }, () => {});

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.tagName === 'SELECT') return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.repeat) return; keys.add(e.code);
  if (e.code === 'KeyC') my.third = !my.third; if (e.code === 'KeyE') my.change(); if (e.code === 'KeyR') start(); if (e.code === 'KeyT') mend();
  if (e.code === 'KeyL') $('#slow').click(); if (e.code === 'KeyH') $('#panel').hidden = !$('#panel').hidden;
});
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
const view = $('#view'); view.onpointerdown = (e) => { look.held = true; view.setPointerCapture(e.pointerId); }; view.onpointerup = view.onpointercancel = () => { look.held = false; };
view.onpointermove = (e) => { if (look.held) { look.yaw -= e.movementX * 0.004; look.pitch = Math.max(-1.2, Math.min(1.2, look.pitch - e.movementY * 0.004)); } };
const size = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', size); size();

/** From standstill to 50 and 100, and how far it takes to stop. */
const timer = { from: null, brake: null, s50: null, s100: null, stop: null, time: 0 };
function measure(dt) {
  const v = Math.abs(me.v) * 3.6, t = timer; t.time += dt; if (me.mode !== 'car') return;
  if (v < 1) t.from = t.time; else if (t.from !== null) { if (v >= 50 && !(t.at50 > t.from)) { t.at50 = t.time; t.s50 = t.time - t.from; } if (v >= 100) { t.s100 = t.time - t.from; t.from = null; } if (down('KeyS', 'ArrowDown', 'Space')) t.from = null; }
  const brakes = down('KeyS', 'ArrowDown') && me.v > 0;
  if (brakes && !t.brake && v > 15) t.brake = { v, x: me.x, z: me.z }; else if (t.brake && v < 1) { t.stop = `${Math.hypot(me.x - t.brake.x, me.z - t.brake.z).toFixed(1)} m desde ${Math.round(t.brake.v)} km/h`; t.brake = null; } else if (t.brake && !brakes) t.brake = null;
}
let said = 0;
function tell(now) {
  if (now - said < 100) return; said = now; const d = my.driving, c = my.car, gear = d?.body ? d.gears.GetCurrentGear() : 0, h = c?.harm, s = (v) => (v == null ? '–' : `${v.toFixed(1)} s`);
  $('#kmh').textContent = Math.round(Math.abs(me.v) * 3.6);
  const rows = { Marcha: gear < 0 ? 'R' : gear || 'N', Motor: `${Math.round(d?.rpm ?? 0)} rpm`, Derrape: `${Math.abs((d?.slip ?? 0) * 180 / Math.PI).toFixed(0)}°`, 'Último golpe': last.blow ? `${(last.blow * 3.6).toFixed(0)} km/h (máx. ${(last.most * 3.6).toFixed(0)})` : '–', Estado: c ? `${Math.round(my.condition(c) * 100)} %` : '–', 'Potencia perdida': `${Math.round((h?.engine ?? 0) * 100)} %`, 'Ruedas dobladas': h ? h.bent.map((b) => Math.round(b * 100)).join(' · ') : '–', '0–50 / 0–100': `${s(timer.s50)} / ${s(timer.s100)}`, Frenada: timer.stop ?? '–' };
  $('#data').replaceChildren(...Object.entries(rows).flatMap(([k, v]) => [Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v })]));
}

const heading = new THREE.Vector3();
function frame(dt) {
  if (me.mode === 'car') hurl();
  ({ bike: my.ride, foot: my.walk, car: my.drive })[me.mode](dt); if (my.driving && me.mode !== 'car') my.driving.rest(dt); measure(dt);
  my.pose(dt); my.knocks?.update(dt, my.car, my.driving, camera);
  const player = { x: me.x, z: me.z, y: me.y, yaw: me.yaw, v: me.v, ...{ bike: { long: 0.9, wide: 0.35 }, foot: { long: 0.25, wide: 0.3 }, car: { long: (my.car?.kind.L ?? 4) / 2, wide: (my.car?.kind.W ?? 2) / 2, strikes: true } }[me.mode] };
  if ($('#people').checked) { cries.update(dt, player); crowd.update(dt, player, camera); }
  if ($('#traffic').checked) traffic.update(dt, [player, ...cars.all.filter((c) => c.left).map((c) => ({ x: c.x, z: c.z, yaw: c.yaw, v: 0, long: cars.kinds[c.name].L / 2, wide: cars.kinds[c.name].W / 2 }))], crowd.all.filter((o) => o.walker.group.visible), camera); else traffic.time += dt;
  cars.update(me.x, me.z); my.film(dt); contact(camera, my.car, bike, walker, cars.raised); furniture.userData.update(camera); signals.update(traffic.time, camera); camera.getWorldDirection(heading);
  sound(me, my.fly, heading, down('KeyW', 'ArrowUp'), down('KeyS', 'ArrowDown'), null, my.driving, traffic.all, blocks);
  scene.updateMatrixWorld(); shade.update(me, heading, false); renderer.render(scene, camera);
}

rebuild(); start(); $('#wait').remove();
let before = performance.now();
renderer.setAnimationLoop((now) => { const dt = Math.min(0.05, Math.max(0, (now - before) / 1000)) * ($('#slow').checked ? 0.2 : 1); before = now; frame(dt); tell(now); });
window.playground = { my, cries, sound, cars, crowd, traffic, blocks, ground, zones: ZONES, start, rebuild, swap, mend, last, timer, renderer };
