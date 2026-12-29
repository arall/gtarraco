import * as THREE from 'three';
import { Blocks } from '../src/engine/blocks.js';
import { tightReady } from '../src/engine/tighten.js';
import { plate } from '../src/street/car.js';
import { Cars } from '../src/street/cars.js';
import { Crowd } from '../src/street/crowd.js';
import { loadFolk, throng } from '../src/street/folk.js';
import { Signals } from '../src/street/signals.js';
import { Traffic } from '../src/street/traffic.js';
import { loadPeople } from '../src/street/walker.js';
import { $, Lines, Stage, cast, fill, get } from './stage.js';

// traffic.html: how cars drive, and why. Lanes, lights, ways of the people, parked cars and houses are those of the town, the houses as mere blocks and the ground flat;
// the cars are moved by src/street/traffic.js as in the game. ?at=<place>&mood=<-1 to 1>&much=<0.2 to 1.6> say how it begins.
const PLACES = { rambla: ['Rambla Nova', -204, 56], imperial: ['Plaça Imperial Tàrraco', -515, -151], corsini: ['Plaça Corsini', -120, 30], cajal: ['Ramón y Cajal', -750, 50], prat: ['Prat de la Riba', -900, -300], port: ['Glorieta del Port', -20, 452] };
const ask = new URLSearchParams(location.search), ground = { at: () => 0, top: () => 0, inside: () => true }, blocks = new Blocks(), actors = new THREE.Group(), stage = new Stage(actors, [0, 90, 70], [0, 0, 0]), { scene, orbit, camera } = stage; orbit.maxPolarAngle = 1.5; orbit.maxDistance = 420; camera.far = 3000; camera.updateProjectionMatrix();
const [catalogue, fleet, colours, service, parking, roads, walks, city, lights, wardrobe] = await Promise.all([...['catalogue', 'fleet', 'colours', 'service', 'parking', 'roads'].map((n) => get(`cars/${n}.json`)), get('people/walks.json'), get('city/city.json'), get('city/signals.json'), loadPeople(false), loadFolk(stage.renderer)]);
await tightReady;

// ---------------------------------------------------------------- the town: ground, lanes as asphalt, houses as blocks
const mesh = (g, colour, y = 0) => { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: colour, roughness: 0.95 })); m.position.y = y; m.receiveShadow = true; return m; };
scene.add(mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), 0xb3ac9f, -0.06));
/** One ribbon for all lines, so many metres wide. */
const ribbon = (list, wide, colour, y) => { const p = [], up = []; for (const l of list) for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / n * wide / 2, z = (b[0] - a[0]) / n * wide / 2, ex = (b[0] - a[0]) / n * wide * 0.25, ez = (b[1] - a[1]) / n * wide * 0.25, q = [[a[0] - ex + x, a[1] - ez + z], [b[0] + ex + x, b[1] + ez + z], [b[0] + ex - x, b[1] + ez - z], [a[0] - ex - x, a[1] - ez - z]]; for (const j of [0, 1, 2, 0, 2, 3]) { p.push(q[j][0], 0, q[j][1]); up.push(0, 1, 0); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(up, 3)); const m = mesh(g, colour, y); m.material.side = THREE.DoubleSide; return m; };
const ways = roads.lanes.flatMap((q) => [q.p, ...q.next.map((t) => t[1])]); scene.add(ribbon(ways, 4.6, 0x5a5d61, -0.03)); scene.add(ribbon(roads.lanes.filter((q) => q.stop).map((q) => { const l = q.p, n = l.length, [a, b] = [l[n - 2], l[n - 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let left = l.slice(1).reduce((s, v, i) => s + Math.hypot(v[0] - l[i][0], v[1] - l[i][1]), 0) - q.stop[0]; const x = b[0] - (b[0] - a[0]) / d * left, z = b[1] - (b[1] - a[1]) / d * left, u = -(b[1] - a[1]) / d * 1.4, v = (b[0] - a[0]) / d * 1.4; return [[x - u, z - v], [x + u, z + v]]; }), 0.4, 0xe9e9e4, -0.02));
const houses = new THREE.Group(); scene.add(houses); houses.scale.y = 0.06;   // low, or they hide the streets
{ // houses, in tiles so that only those in sight are drawn
  const tiles = new Map(), wall = new THREE.MeshStandardMaterial({ color: 0xd8cdb9, roughness: 0.9 }); let i = 0;
  for (const b of city.buildings) { const r = b.r[0]; if (r.length < 6) continue; const key = `${Math.floor(r[0] / 220)},${Math.floor(r[1] / 220)}`, h = Math.max(3, b.t - b.b), s = new THREE.Shape(Array.from({ length: r.length / 2 }, (_, j) => new THREE.Vector2(r[j * 2], -r[j * 2 + 1]))), g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2); if (!tiles.has(key)) tiles.set(key, []); tiles.get(key).push(g); for (let j = 0; j < r.length; j += 2) { const k = (j + 2) % r.length; blocks.add([r[j], r[j + 1]], [r[k], r[k + 1]], h); } if (++i % 400 === 0) await new Promise((q) => setTimeout(q)); }
  for (const list of tiles.values()) for (const g of [merge(list)]) { const m = new THREE.Mesh(g, wall); m.castShadow = m.receiveShadow = true; houses.add(cast(m)); }
}
function merge(list) { const n = list.reduce((s, g) => s + g.attributes.position.count, 0), out = new THREE.BufferGeometry(); for (const name of ['position', 'normal']) { const a = new Float32Array(n * 3); let at = 0; for (const g of list) { a.set(g.attributes[name].array, at); at += g.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(a, 3)); } out.computeBoundingSphere(); return out; }

const cars = new Cars(ground, blocks, { catalogue, fleet, colours, service, parking }), crowd = new Crowd(ground, blocks, wardrobe, walks), traffic = new Traffic(ground, cars, roads), signals = new Signals(lights, ground, blocks); traffic.meet(crowd); crowd.traffic = traffic;
actors.add(cars.loose, crowd.group, throng(), traffic.group); scene.add(cars.group, cast(signals.group));
const lamps = [0, 1].map(() => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.45, 0.13, 0.3), new THREE.MeshBasicMaterial({ toneMapped: false }), 12); m.frustumCulled = false; scene.add(m); return m; });

// ---------------------------------------------------------------- what one does
const focus = { x: 0, z: 0 }, left = [], patrols = []; let chosen = null, said = '', sayFor = 0, shots = [];
const say = (t) => { said = t; sayFor = 4; };
const nearest = (x, z, most = 12) => { let best = null; for (const q of traffic.near) { const b = q.line.beside(x, z), p = q.line.at(b.s, {}), d = Math.hypot(p.x - x, p.z - z); if (d < most) { most = d; best = { lane: q, s: b.s, x: p.x, z: p.z }; } } return best; };
function leave(at) {
  if (!at) { say('Ahí no hay carril'); return; } const p = at.lane.line.at(Math.min(at.s + 1, at.lane.line.l), {}), q = at.lane.line.at(Math.max(0, at.s - 1), {}), some = cars.some(traffic.dice), c = cars.stand({ ...some, x: at.x, z: at.z, yaw: Math.atan2(q.x - p.x, q.z - p.z), left: true, edges: [] });
  cars.all.push(c); cars.stop(c); cars.eye.x = 1e9; left.push(c); say('Coche parado en el carril');
}
/** Somewhere ahead of the middle of the picture, where cars go. */
const busy = () => { const list = traffic.near.filter((q) => q.line.l > 45 && q.k !== 'service' && Math.hypot(q.line.at(q.line.l * 0.6, {}).x - focus.x, q.line.at(q.line.l * 0.6, {}).z - focus.z) < 90).sort((a, b) => b.rank - a.rank), q = list[left.length % Math.max(1, Math.min(6, list.length))]; return q && { lane: q, s: q.line.l * 0.6, ...q.line.at(q.line.l * 0.6, {}) }; };
/** A patrol car that goes from place to place, or to one that was clicked, and stands there a while. */
function patrol(siren, at) {
  let u = at && patrols.find((p) => p.car.lane); if (!u) { u = { siren, halt: false, wants: false, crew: 2, wait: 0 }; aim(u, at); const c = traffic.summon({ name: patrols.length % 2 ? 'mossos_ateca' : 'gut_kuga', year: 2023, colour: new THREE.Color(0xffffff), code: plate(2023, traffic.dice(), traffic.dice()), chase: u, eager: 1, within: 395 }, blind); if (!c) { say('No hay sitio para que salga; prueba otra vez'); return; } u.car = c; patrols.push(u); chosen = c; say(siren ? 'Sale una patrulla con sirena' : 'Sale una patrulla sin sirena'); } else { aim(u, at); u.siren = siren; u.wait = 0; chosen = u.car; say('La patrulla va hacia ahí'); }
}
function aim(u, at) {
  if (!at) { const list = traffic.near.filter((q) => q.line.l > 30 && q.k !== 'service' && q.k !== 'round' && (!u.car?.lane || Math.hypot(q.p[0][0] - u.car.x, q.p[0][1] - u.car.z) > 90)), q = list[Math.floor(traffic.dice() * list.length)] ?? traffic.near[0]; at = { lane: q, s: q.line.l * 0.6 }; }
  u.goal = { lane: at.lane, s: at.s }; u.far = traffic.toward(at.lane); const c = u.car; if (c?.lane && !c.turn && !c.holds.size) { c.next = traffic.choose(c.lane, c); c.more = []; }
}
function shoot(x, z) { const n = traffic.scare(x, z); shots.push({ x, z, t: 0 }); say(n ? `${n} coches huyen` : 'No había nadie cerca'); }
function clean() { for (const c of left.splice(0)) { const i = cars.all.indexOf(c); if (i >= 0) cars.all.splice(i, 1); cars.free(c); } for (const u of patrols.splice(0)) if (u.car.lane) traffic.gone(u.car); cars.eye.x = 1e9; for (const c of traffic.all) c.fear = 0; chosen = null; }
function go(key) { const [, x, z] = PLACES[key]; clean(); $('#place').value = key; orbit.target.set(x, 0, z); camera.position.set(x + 20, 75, z + 78); Object.assign(focus, { x, z }); chosen = null; tell(); }
const tell = () => { const { mood, much } = traffic; $('#moodSays').textContent = mood < -0.6 ? 'prudentes' : mood < -0.15 ? 'tranquilos' : mood < 0.2 ? 'variado' : mood < 0.65 ? 'con prisa' : 'agresivos'; $('#muchSays').textContent = `${Math.round(much * 100)} %`; history.replaceState(null, '', `?${new URLSearchParams({ at: $('#place').value, mood, much })}`); };

fill($('#place'), Object.entries(PLACES).map(([k, [n]]) => [k, n])); $('#place').onchange = () => go($('#place').value);
for (const [id, a, b, first] of [['mood', -1, 1, 0], ['much', 0.2, 1.6, 1]]) { const v = Math.min(b, Math.max(a, +(ask.get(id) ?? first) || 0)); traffic[id] = v; $(`#${id}`).value = v; $(`#${id}`).oninput = () => { const was = traffic[id]; traffic[id] = +$(`#${id}`).value; if (id === 'mood') for (const c of traffic.all) if (c.lane && !c.chase) { c.temper = Math.max(0, Math.min(1, c.temper + traffic.mood - was)); c.eager = 0.84 + c.temper * 0.28; } traffic.look(focus.x, focus.z); tell(); }; }
$('#patrol').onclick = () => patrol(true); $('#lone').onclick = () => patrol(false); $('#block').onclick = () => leave(busy()); $('#shot').onclick = () => shoot(orbit.target.x, orbit.target.z); $('#clean').onclick = clean;
$('#tall').onchange = (e) => { houses.scale.y = e.target.checked ? 1 : 0.06; stage.shade.stale = true; };
$('#people').onchange = (e) => { if (!e.target.checked) for (const o of [...crowd.all, ...crowd.sitting]) { crowd.part(o); o.walker.group.visible = false; o.seat = null; } };
for (const el of document.querySelectorAll('#panel input, #panel select, #panel button')) for (const event of ['change', 'click']) el.addEventListener(event, () => { if (el.tagName !== 'SELECT' || event === 'change') el.blur(); });
addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.repeat || e.target.tagName === 'SELECT') return; if (e.code === 'KeyL') $('#slow').click(); if (e.code === 'KeyH') $('#panel').hidden = !$('#panel').hidden; if (e.code === 'Escape') chosen = null; });
stage.onClick((ray) => {
  const at = new THREE.Vector3(); let best = null, most = 2.2; for (const c of traffic.all) if (c.lane) { const d = ray.distanceToPoint(at.set(c.x, 0.7, c.z)); if (d < most) { most = d; best = c; } } if (best) { chosen = best; return; }
  const t = -ray.origin.y / ray.direction.y; if (t < 0) return; const x = ray.origin.x + ray.direction.x * t, z = ray.origin.z + ray.direction.z * t, tool = $('#tool').value; if (tool === 'shot') shoot(x, z); else { const spot = nearest(x, z); if (tool === 'car') leave(spot); else if (spot) patrol(true, spot); else say('Ahí no hay carril'); }
});

// ---------------------------------------------------------------- what is shown
const lines = new Lines(scene, 60000), WHY = ['circula', 'semáforo', 'cede en un cruce', 'deja pasar a un peatón', 'algo delante', 'cede el paso a la sirena', 'frena antes del cruce'], TONE = [0x58d68d, 0xff4d4d, 0xffd24a, 0xffffff, 0xffa53d, 0x4a86ff, 0x7fe3ff], tone = (c) => (c.chase ? 0x7fe3ff : c.fear > 0 ? 0xc58cff : TONE[c.why ?? 0]), Y = 0.15, at = ([x, z]) => [x, Y, z];
let kept = null, lanes = [];
function show() {
  lines.begin(); if (kept !== traffic.near) { kept = traffic.near; lanes = kept.flatMap((q) => [[q.line.p.map(at), q.k === 'round' ? 0x8fb7c9 : 0x9aa4ad], ...q.turns.map((t) => [t.line.p.map(at), 0x6d767e])]); }
  if ($('#lines').checked) for (const [p, c] of lanes) lines.line(p, c);
  if ($('#plans').checked) for (const c of traffic.all) { if (!c.lane) continue; const p = [], far = c === chosen ? 45 : 8 + c.v * 1.6; for (let d = 0; d <= far; d += 1.5) { const o = traffic.ahead(c, d, {}); p.push([o.x, 0.3, o.z]); } lines.line(p, tone(c)); if (c.by?.lane) lines.line([[c.x, 1.7, c.z], [c.by.x, 1.7, c.by.z]], 0x8a4b2a); }
  if (chosen?.lane) { const n = 24; lines.line(Array.from({ length: n + 1 }, (_, i) => [chosen.x + 3 * Math.cos(i / n * 6.2832), 0.3, chosen.z + 3 * Math.sin(i / n * 6.2832)]), 0xffffff); }
  for (const u of patrols) if (u.goal) { const { x, z } = u.goal.lane.line.at(u.goal.s, {}); for (const [a, b] of [[1, 1], [1, -1]]) lines.line([[x - a * 2, 0.3, z - b * 2], [x + a * 2, 0.3, z + b * 2]], 0x7fe3ff); }
  for (const s of shots) { const n = 40, r = s.t * 60; lines.line(Array.from({ length: n + 1 }, (_, i) => [s.x + r * Math.cos(i / n * 6.2832), 0.3, s.z + r * Math.sin(i / n * 6.2832)]), 0xc58cff); }
  lines.end();
}
const m4 = new THREE.Matrix4(), up = new THREE.Matrix4();
function blink() { const on = Math.floor(traffic.time * 5) % 2; lamps.forEach((l, i) => { l.count = 0; for (const { car: c } of patrols) if (c.lane && traffic.wails(c)) { const k = cars.kinds[c.name]; l.setMatrixAt(l.count++, cars.place(c, m4).multiply(up.makeTranslation(i ? 0.32 : -0.32, k.top(k.bar) + 0.11, (k.bar - 0.5) * k.L))); } l.instanceMatrix.needsUpdate = true; l.visible = l.count > 0; l.material.color.setRGB(0.02, on === i ? 0.35 : 0.03, on === i ? 1.8 : 0.16); }); }
/** The game lets cars appear only where nobody looks; from up here all is seen, so this eye stands in the middle and looks up. */
const blind = new THREE.PerspectiveCamera(); blind.rotation.x = Math.PI / 2;
let told = 0, count = { removed: 0 }; { const gone = traffic.gone; traffic.gone = function (c) { if (c.stuck > 25 && !c.chase) count.removed++; if (c === chosen) chosen = null; return gone.call(this, c); }; }
function step(dt) {
  if (chosen?.lane) { const dx = chosen.x - orbit.target.x, dz = chosen.z - orbit.target.z, k = Math.min(1, dt * 6); orbit.target.x += dx * k; orbit.target.z += dz * k; camera.position.x += dx * k; camera.position.z += dz * k; }
  Object.assign(focus, { x: orbit.target.x, z: orbit.target.z }); blind.position.set(focus.x, 60, focus.z); blind.updateMatrixWorld();
  for (const u of patrols) { const c = u.car; if (!c.lane) continue; const there = c.lane === u.goal.lane && !c.turn && Math.abs(c.s - u.goal.s) < 8; u.wants = c.lane === u.goal.lane; if (there && c.v < 1) { u.halt = true; if ((u.wait += dt) > 5) { u.halt = false; u.wait = 0; aim(u); } } }
  for (let i = patrols.length - 1; i >= 0; i--) if (!patrols[i].car.lane) patrols.splice(i, 1);
  for (const s of shots) s.t += dt; shots = shots.filter((s) => s.t < 1.2);
  const nobody = { x: focus.x, z: focus.z, y: 0, yaw: 0, v: 0, long: -9, wide: -9 }, stand = left.map((c) => ({ x: c.x, z: c.z, yaw: c.yaw, v: 0, long: cars.kinds[c.name].L / 2, wide: cars.kinds[c.name].W / 2 }));
  if ($('#people').checked) crowd.update(dt, nobody, blind);
  for (const u of patrols) u.car.fear = 0; traffic.update(dt, [nobody, ...stand], crowd.all.filter((o) => o.walker.group.visible), blind); cars.update(focus.x, focus.z); signals.update(traffic.time, camera); blink(); show();
  sayFor -= dt; if ((told -= dt) > 0) return; told = 0.2; const on = traffic.all.filter((c) => c.lane), n = (f) => on.filter(f).length;
  $('#state').textContent = sayFor > 0 ? said : `${on.length} coches, ${n((c) => c.v < 0.3)} parados (${n((c) => c.v < 0.3 && c.why === 1)} en semáforo)${n((c) => c.gives) ? ` · ${n((c) => c.gives)} ceden` : ''}${n((c) => c.fear > 0) ? ` · ${n((c) => c.fear > 0)} huyen` : ''} · retirados por atasco: ${count.removed}`;
  const c = chosen; $('#who').textContent = c?.lane ? `${cars.kinds[c.name].title ?? c.name}: ${(c.v * 3.6).toFixed(0)} km/h · ${c.chase ? (c.chase.halt ? 'ha llegado' : c.chase.siren ? 'con sirena' : 'sin sirena') : c.fear > 0 ? 'huye' : WHY[c.why ?? 0]}${c.path && !c.path.pull ? ' · rodea o cambia de carril' : ''}${c.gives ? c.gives.on ? ' · deja paso avanzando' : ' · se aparta' : ''} · carácter ${Math.round(c.temper * 100)} %` : 'Clic en un coche: seguirlo y ver qué piensa';
}
go(PLACES[ask.get('at')] ? ask.get('at') : 'imperial'); $('#wait').remove(); stage.run((dt) => { const n = $('#fast').checked ? 3 : 1; for (let i = 0; i < n; i++) step(dt); }, () => ($('#slow').checked ? 0.2 : 1));
window.playground = { stage, traffic, cars, crowd, patrols, left, patrol, leave, busy, shoot, clean, go, step, get chosen() { return chosen; }, set chosen(c) { chosen = c; } };
