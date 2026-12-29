import * as THREE from 'three';
import { Dispatch } from '../src/play/dispatch.js';
import { plate } from '../src/street/car.js';
import { $, Lines, Stage, fill } from './stage.js';
import { PLACES, town } from './town.js';
import { hearing } from './voices.js';

// traffic.html: how cars drive, and why. Lanes, lights, ways of the people, parked cars and houses are those of the town, the houses as mere blocks and the ground flat;
// the cars are moved by src/street/traffic.js as in the game. ?at=<place>&mood=<-1 to 1>&much=<0.2 to 1.6> say how it begins.
const ask = new URLSearchParams(location.search), actors = new THREE.Group(), stage = new Stage(actors, [0, 90, 70], [0, 0, 0]), { scene, orbit, camera } = stage; orbit.maxPolarAngle = 1.5; orbit.maxDistance = 420; camera.near = 1; camera.far = 3000; camera.updateProjectionMatrix();
const { blocks, cars, crowd, traffic, signals, houses } = await town(stage, actors);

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
function patrol(siren, at, after = false) {
  let u = at && patrols.find((p) => p.car.lane && !p.thief); if (!u) { u = { siren, halt: false, wants: false, crew: 2, wait: 0, thief: after }; if (after && thief) { u.goal = { lane: thief.lane, s: thief.s }; u.far = traffic.toward(thief.lane); } else aim(u, at); const c = traffic.summon({ name: patrols.length % 2 ? 'mossos_ateca' : 'gut_kuga', year: 2023, colour: new THREE.Color(0xffffff), code: plate(2023, traffic.dice(), traffic.dice()), chase: u, eager: 1, within: 395 }, blind); if (!c) { say('No hay sitio para que salga; prueba otra vez'); return; } u.car = c; patrols.push(u); u.force = c.name.split('_')[0]; if (after) { radio.tell('sent'); return; } chosen = c; say(siren ? 'Sale una patrulla con sirena' : 'Sale una patrulla sin sirena'); } else { aim(u, at); u.siren = siren; u.wait = 0; chosen = u.car; say('La patrulla va hacia ahí'); }
}
function aim(u, at) {
  if (!at) { const list = traffic.near.filter((q) => q.line.l > 30 && q.k !== 'service' && q.k !== 'round' && (!u.car?.lane || Math.hypot(q.p[0][0] - u.car.x, q.p[0][1] - u.car.z) > 90)), q = list[Math.floor(traffic.dice() * list.length)] ?? traffic.near[0]; at = { lane: q, s: q.line.l * 0.6 }; }
  u.goal = { lane: at.lane, s: at.s }; u.far = traffic.toward(at.lane); const c = u.car; if (c?.lane && !c.turn && !c.holds.size) { c.next = traffic.choose(c.lane, c); c.more = []; }
}
function shoot(x, z) { const n = traffic.scare(x, z), m = $('#people').checked ? crowd.scare(x, z) : 0; shots.push({ x, z, t: 0 }); say(n + m ? `Huyen ${n} coches y ${m} peatones` : 'No había nadie cerca'); }
/** Somebody who flees along the streets as fast as he can, and three patrol cars after him. He is no car of the traffic, as the player is none. */
let thief = null;
function flee() {
  const list = traffic.near.filter((q) => q.line.l > 40 && q.k !== 'service').sort((a, b) => Math.hypot(a.p[0][0] - focus.x, a.p[0][1] - focus.z) - Math.hypot(b.p[0][0] - focus.x, b.p[0][1] - focus.z)); if (thief) surrender(); const c = cars.raise(cars.stand({ ...cars.some(traffic.dice), ...list[0].line.at(2, {}), yaw: 0 })); cars.raised.delete(c); cars.loose.add(c.group);
  thief = { car: c, lane: list[0], turn: null, s: 2, v: 0, x: c.x, z: c.z, yaw: 0 }; for (let i = 0; i < 3; i++) patrol(true, null, true); chosen = null; say('Huye: tres patrullas detrás'); radio.tell('deed', 'steal');
}
function surrender() { if (!thief) return; thief.car.group.removeFromParent(); thief = null; for (const u of patrols) { u.hunt = null; u.thief = false; if (u.car.lane) aim(u); } }
function run(dt) {
  if (!thief) return; const t = thief, line = (t.turn ?? t.lane).line, want = t.turn ? Math.max(6, t.turn.v * 1.7) : 17, k = cars.kinds[t.car.name], hx = -Math.sin(t.yaw), hz = -Math.cos(t.yaw);
  let go = want; if (!t.turn && t.lane.line.l - t.s < 25) go = Math.min(go, 11); for (const c of [...traffic.all.filter((o) => o.lane), ...left]) { const f = (c.x - t.x) * hx + (c.z - t.z) * hz, a = Math.abs((c.x - t.x) * hz - (c.z - t.z) * hx); if (f > 0 && f < 16 && a < 1.7) go = Math.min(go, Math.max(0, (f - 5) * 1.4)); }
  t.v += Math.max(-8 * dt, Math.min(4 * dt, go - t.v)); t.s += t.v * dt; if (t.s > line.l) { t.s -= line.l; if (t.turn) { t.lane = t.turn.to; t.turn = null; } else { t.turn = traffic.choose(t.lane); if (!t.turn) { surrender(); return; } } }
  const l = (t.turn ?? t.lane).line, a = l.at(Math.min(t.s, l.l), {}), b = l.at(Math.min(l.l, t.s + 1.5), {}); if (Math.hypot(b.x - a.x, b.z - a.z) > 0.2) { const w = Math.atan2(a.x - b.x, a.z - b.z) - t.yaw; t.yaw += Math.atan2(Math.sin(w), Math.cos(w)) * Math.min(1, dt * 7); } Object.assign(t, a); Object.assign(t.car, { x: t.x, z: t.z, yaw: t.yaw }); cars.stand(t.car); t.car.group.position.set(t.x, 0, t.z); t.car.group.rotation.set(0, t.yaw, 0);
  if (!chosen) { const u = Math.min(1, dt * 4), dx = (t.x - orbit.target.x) * u, dz = (t.z - orbit.target.z) * u; orbit.target.x += dx; orbit.target.z += dz; camera.position.x += dx; camera.position.z += dz; }
  if ((t.plan = (t.plan ?? 0) - dt) < 0) { t.plan = 1; const far = traffic.toward(t.lane); for (const u of patrols) if (u.thief) { u.far = far; u.goal = { lane: t.lane, s: t.s }; } if (patrols.filter((u) => u.thief).length < 3) patrol(true, null, true); }
  const pack = patrols.filter((u) => u.thief && u.car.lane).sort((p, q) => Math.hypot(p.car.x - t.x, p.car.z - t.z) - Math.hypot(q.car.x - t.x, q.car.z - t.z)); pack.forEach((u, i) => { const d = Math.hypot(u.car.x - t.x, u.car.z - t.z); u.halt = u.wants = false; u.hunt = d < (u.hunt ? 210 : 150) ? { x: t.x, z: t.z, yaw: t.yaw, v: t.v, long: k.L / 2, wide: k.W / 2, ram: i === 0, cut: i === 1 } : null; });
}
/** The police as src/play/dispatch.js wants to see them, and who flees as the player. */
const law = { cars, agents: [], block: null, there: false, hidden: 0, seen: false, air: { on: false }, get stars() { return thief ? 2 : 0; }, get units() { return patrols.filter((u) => u.thief); } }, me = { mode: 'car', x: 0, z: 0, v: 0, low: false };
const dyes = Object.entries(cars.paints ?? {}).flatMap(([name, list]) => list.map((v) => [name, new THREE.Color(v)])), dyed = ({ colour: c }) => dyes.map(([name, d]) => [(c.r - d.r) ** 2 + (c.g - d.g) ** 2 + (c.b - d.b) ** 2, name]).sort((a, b) => a[0] - b[0])[0]?.[1];
const { sound, cries, radio: tells, listen } = hearing({ crowd, traffic }), radio = new Dispatch({ police: law, me, street: () => '', car: () => thief?.car ?? null, shape: (c) => cars.kinds[c.name]?.shape, colour: dyed, speaker: () => sound.radio, drawn: tells });
/** What is heard: from where the picture is turned to. */
function hear(dt, player) { if (thief) { Object.assign(me, { x: thief.x, z: thief.z, v: thief.v }); law.seen = law.units.some(({ car: c }) => Math.hypot(c.x - me.x, c.z - me.z) < 90 && blocks.free(c.x, c.z, me.x, me.z, 1.5) === 1); law.hidden = law.seen ? 0 : law.hidden + dt; } radio.update(dt, false); cries.update(dt, player); listen(focus, camera); }
function clean() { surrender(); for (const c of left.splice(0)) { const i = cars.all.indexOf(c); if (i >= 0) cars.all.splice(i, 1); cars.free(c); } for (const u of patrols.splice(0)) if (u.car.lane) traffic.gone(u.car); cars.eye.x = 1e9; for (const c of traffic.all) c.fear = 0; chosen = null; }
function go(key) { const [, x, z] = PLACES[key]; clean(); $('#place').value = key; orbit.target.set(x, 0, z); camera.position.set(x + 20, 75, z + 78); Object.assign(focus, { x, z }); chosen = null; tell(); }
const tell = () => { const { mood, much } = traffic; $('#moodSays').textContent = mood < -0.6 ? 'prudentes' : mood < -0.15 ? 'tranquilos' : mood < 0.2 ? 'variado' : mood < 0.65 ? 'con prisa' : 'agresivos'; $('#muchSays').textContent = `${Math.round(much * 100)} %`; history.replaceState(null, '', `?${new URLSearchParams({ at: $('#place').value, mood, much })}`); };

fill($('#place'), Object.entries(PLACES).map(([k, [n]]) => [k, n])); $('#place').onchange = () => go($('#place').value);
for (const [id, a, b, first] of [['mood', -1, 1, 0], ['much', 0.2, 1.6, 1]]) { const v = Math.min(b, Math.max(a, +(ask.get(id) ?? first) || 0)); traffic[id] = v; $(`#${id}`).value = v; $(`#${id}`).oninput = () => { const was = traffic[id]; traffic[id] = +$(`#${id}`).value; if (id === 'mood') for (const c of traffic.all) if (c.lane && !c.chase) { c.temper = Math.max(0, Math.min(1, c.temper + traffic.mood - was)); c.eager = 0.84 + c.temper * 0.28; } traffic.look(focus.x, focus.z); tell(); }; }
$('#patrol').onclick = () => patrol(true); $('#lone').onclick = () => patrol(false); $('#block').onclick = () => leave(busy()); $('#shot').onclick = () => shoot(orbit.target.x, orbit.target.z); $('#clean').onclick = clean; $('#flee').onclick = flee; $('#calm').onclick = () => { if (thief) radio.tell('caught'); surrender(); say('Persecución terminada'); };
$('#tall').onchange = (e) => { houses.scale.y = e.target.checked ? 1 : 0.06; stage.shade.stale = true; };
$('#people').onchange = (e) => { if (!e.target.checked) for (const o of [...crowd.all, ...crowd.sitting]) { crowd.part(o); o.walker.group.visible = false; o.seat = null; } };
for (const el of document.querySelectorAll('#panel input, #panel select, #panel button')) for (const event of ['change', 'click']) el.addEventListener(event, () => { if (el.tagName !== 'SELECT' || event === 'change') el.blur(); });
addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.repeat || e.target.tagName === 'SELECT') return; if (e.code === 'KeyL') $('#slow').click(); if (e.code === 'KeyH') $('#panel').hidden = !$('#panel').hidden; if (e.code === 'Escape') chosen = null; });
stage.onClick((ray) => {
  const at = new THREE.Vector3(); let best = null, most = 2.2; for (const c of traffic.all) if (c.lane) { const d = ray.distanceToPoint(at.set(c.x, 0.7, c.z)); if (d < most) { most = d; best = c; } } if (best) { chosen = best; return; }
  const t = -ray.origin.y / ray.direction.y; if (t < 0) return; const x = ray.origin.x + ray.direction.x * t, z = ray.origin.z + ray.direction.z * t, tool = $('#tool').value; if (tool === 'shot') shoot(x, z); else { const spot = nearest(x, z); if (tool === 'car') leave(spot); else if (spot) patrol(true, spot); else say('Ahí no hay carril'); }
});

// ---------------------------------------------------------------- what is shown
const lines = new Lines(scene, 60000), WHY = ['circula', 'semáforo', 'cede en un cruce', 'deja pasar a un peatón', 'algo delante', 'cede el paso a la sirena', 'frena antes del cruce', 'fuera del carril', 'te esquiva'], TONE = [0x58d68d, 0xff4d4d, 0xffd24a, 0xffffff, 0xffa53d, 0x4a86ff, 0x7fe3ff, 0x7fe3ff, 0xff5fd2], tone = (c) => (c.chase ? 0x7fe3ff : c.fear > 0 ? 0xc58cff : TONE[c.why ?? 0]), Y = 0.15, at = ([x, z]) => [x, Y, z];
let kept = null, lanes = [];
function show() {
  lines.begin(); if (kept !== traffic.near) { kept = traffic.near; lanes = kept.flatMap((q) => [[q.line.p.map(at), q.k === 'round' ? 0x8fb7c9 : 0x9aa4ad], ...q.turns.map((t) => [t.line.p.map(at), 0x6d767e])]); }
  if ($('#lines').checked) for (const [p, c] of lanes) lines.line(p, c);
  if ($('#plans').checked) for (const c of traffic.all) { if (!c.lane || c.free) continue; const p = [], far = c === chosen ? 45 : 8 + c.v * 1.6; for (let d = 0; d <= far; d += 1.5) { const o = traffic.ahead(c, d, {}); p.push([o.x, 0.3, o.z]); } lines.line(p, tone(c)); if (c.by?.lane) lines.line([[c.x, 1.7, c.z], [c.by.x, 1.7, c.by.z]], 0x8a4b2a); }
  if (chosen?.lane) { const n = 24; lines.line(Array.from({ length: n + 1 }, (_, i) => [chosen.x + 3 * Math.cos(i / n * 6.2832), 0.3, chosen.z + 3 * Math.sin(i / n * 6.2832)]), 0xffffff); }
  if (thief) lines.line(Array.from({ length: 25 }, (_, i) => [thief.x + 3 * Math.cos(i / 24 * 6.2832), 0.3, thief.z + 3 * Math.sin(i / 24 * 6.2832)]), 0xff4d4d);
  for (const u of patrols) if (u.goal && !u.thief) { const { x, z } = u.goal.lane.line.at(u.goal.s, {}); for (const [a, b] of [[1, 1], [1, -1]]) lines.line([[x - a * 2, 0.3, z - b * 2], [x + a * 2, 0.3, z + b * 2]], 0x7fe3ff); }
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
  run(dt); for (const u of patrols) { const c = u.car; if (!c.lane || u.thief) continue; const there = c.lane === u.goal.lane && !c.turn && Math.abs(c.s - u.goal.s) < 8; u.wants = c.lane === u.goal.lane; if (there && c.v < 1) { u.halt = true; if ((u.wait += dt) > 5) { u.halt = false; u.wait = 0; aim(u); } } }
  for (let i = patrols.length - 1; i >= 0; i--) if (!patrols[i].car.lane) patrols.splice(i, 1);
  for (const s of shots) s.t += dt; shots = shots.filter((s) => s.t < 1.2);
  const nobody = thief ? { x: thief.x, z: thief.z, y: 0, yaw: thief.yaw, v: thief.v, long: 2.05, wide: 0.89, strikes: true } : { x: focus.x, z: focus.z, y: 0, yaw: 0, v: 0, long: -9, wide: -9 }, stand = left.map((c) => ({ x: c.x, z: c.z, yaw: c.yaw, v: 0, long: cars.kinds[c.name].L / 2, wide: cars.kinds[c.name].W / 2 }));
  hear(dt, nobody); if ($('#people').checked) crowd.update(dt, nobody, blind);
  for (const u of patrols) u.car.fear = 0; traffic.update(dt, [nobody, ...stand], crowd.all.filter((o) => o.walker.group.visible), blind); cars.update(focus.x, focus.z); signals.update(traffic.time, camera); blink(); show();
  sayFor -= dt; if ((told -= dt) > 0) return; told = 0.2; const on = traffic.all.filter((c) => c.lane), n = (f) => on.filter(f).length;
  $('#state').textContent = sayFor > 0 ? said : `${on.length} coches, ${n((c) => c.v < 0.3)} parados (${n((c) => c.v < 0.3 && c.why === 1)} en semáforo)${n((c) => c.gives) ? ` · ${n((c) => c.gives)} ceden` : ''}${n((c) => c.fear > 0) ? ` · ${n((c) => c.fear > 0)} huyen` : ''} · retirados por atasco: ${count.removed}`;
  const c = chosen; $('#who').textContent = c?.lane ? `${cars.kinds[c.name].title ?? c.name}: ${(c.v * 3.6).toFixed(0)} km/h · ${c.chase ? (c.chase.halt ? 'ha llegado' : c.chase.siren ? 'con sirena' : 'sin sirena') : c.fear > 0 ? 'huye' : WHY[c.why ?? 0]}${c.path && !c.path.pull ? ' · rodea o cambia de carril' : ''}${c.gives ? c.gives.on ? ' · deja paso avanzando' : ' · se aparta' : ''} · carácter ${Math.round(c.temper * 100)} %` : 'Clic en un coche: seguirlo y ver qué piensa';
}
go(PLACES[ask.get('at')] ? ask.get('at') : 'imperial'); $('#wait').remove(); stage.run((dt) => { const n = $('#fast').checked ? 3 : 1; for (let i = 0; i < n; i++) step(dt); }, () => ($('#slow').checked ? 0.2 : 1));
window.playground = { cries, radio, sound, flee, get thief() { return thief; }, stage, traffic, cars, crowd, patrols, left, patrol, leave, busy, shoot, clean, go, step, get chosen() { return chosen; }, set chosen(c) { chosen = c; } };
