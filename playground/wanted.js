import * as THREE from 'three';
import { Extras } from '../src/play/extras.js';
import { CALL, HOT, Police, RULES } from '../src/play/police.js';
import { human } from '../src/street/human.js';
import { sign } from '../src/ui/icons.js';
import { $, Lines, Stage, fill } from './stage.js';
import { PLACES, town } from './town.js';

// wanted.html: how one comes to be wanted and is forgotten again. The police, people and cars are those of the game (src/play/police.js); how one drives here is not.
// The sliders change the numbers of the police themselves, on this page only: to keep them, write them into police.js.
const actors = new THREE.Group(), stage = new Stage(actors, [0, 60, 50], [0, 0, 0]), { scene, orbit, camera } = stage; orbit.maxPolarAngle = 1.5; orbit.maxDistance = 420; orbit.enablePan = false; camera.near = 0.5; camera.far = 3000; camera.updateProjectionMatrix();
const [{ ground, blocks, cars, crowd, traffic, signals, houses }, walker] = await Promise.all([town(stage, actors), human('player', { rhythm: 0.5 }, false)]); actors.add(walker.group);

// ---------------------------------------------------------------- what happens, in words
let clock = 0, mine = null, crime = null; const log = [], NAMES = { steal: 'robo de coche', person: 'atropello', crash: 'choque', thing: 'daños', police: 'agente herido' };
const note = (text) => { log.unshift([clock, text]); log.length = Math.min(log.length, 14); $('#log').replaceChildren(...log.map(([s, words]) => { const e = document.createElement('li'), b = document.createElement('b'); b.textContent = `${s.toFixed(1)} s`; e.append(b, words); return e; })); };
const TOLD = { sent: 'Sale una patrulla', cool: 'Una estrella menos', clear: 'Se rinden: dejan la zona vigilada', block: 'Cortan una calle', stuck: 'La patrulla se atasca: siguen a pie' };
const me = { mode: 'foot', x: 0, z: 0, y: 0, yaw: 0, v: 0, low: false }, keys = new Set();
const police = new Police({ scene, me, ground, blocks, traffic, crowd, cars, extras: new Extras(crowd), car: () => mine, changed: () => {},
  caught: () => { if (!$('#arrests').checked) return; note('Te detienen'); police.clear(); }, tells: (what, kind) => { if (what === 'deed') note(`La policía lo sabe: ${NAMES[kind]}`); else if (TOLD[what]) note(TOLD[what]); } });
const looks = police.sees.bind(police); police.sees = (o) => ({ yes: true, no: false })[$('#eyes').value] ?? looks(o);
crowd.hit = (o) => wrong(police.agents.includes(o) ? 'police' : 'person', 1, o);

function wrong(kind, much = 1, victim = null) {
  const { call, owed, points } = police; crime = { x: me.x, z: me.z }; police.wrong(kind, much, victim);
  if (!call && police.call) note(`${NAMES[kind]}: ${police.call.who === victim ? 'llamará la víctima' : police.call.who.walker ? 'lo ve un peatón y llama' : 'lo ve un conductor y llama'}`.replace(/^./, (c) => c.toUpperCase())); else if (police.owed === owed && police.points === points) note(`Nadie ha visto: ${NAMES[kind]}`); else if (!police.call && police.points === points) note(`${NAMES[kind]}: poca cosa, nadie llama aún`);
}

// ---------------------------------------------------------------- what one does
const put = (x, z) => { const p = { x, z }; blocks.push(p, me.mode === 'car' ? 1.1 : 0.3, 0); Object.assign(me, p, { v: 0 }); };
function board() {
  if (mine) { const c = mine, side = mine.kind.W / 2 + 0.5; mine = null; cars.leave(Object.assign(c, { x: me.x, z: me.z, yaw: me.yaw })); me.mode = 'foot'; put(me.x - side * Math.cos(me.yaw), me.z + side * Math.sin(me.yaw)); note('Te bajas del coche'); return; }
  const c = cars.nearest(me.x, me.z, 4); if (!c) { note('No hay ningún coche al lado'); return; }
  mine = cars.take(c); Object.assign(me, { mode: 'car', x: c.x, z: c.z, yaw: c.yaw, v: 0 }); note(`Subes a un ${mine.kind.title ?? c.name}`); if (!c.taken) { c.taken = true; wrong('steal'); }
}
/** A parked car right beside him, for changing into. */
function fresh() {
  const side = 3.1, c = cars.stand({ ...cars.some(traffic.dice), x: me.x + side * Math.cos(me.yaw), z: me.z - side * Math.sin(me.yaw), yaw: me.yaw, left: true, edges: [] }); cars.all.push(c); cars.stop(c); cars.eye.x = 1e9; return c;
}
const people = () => crowd.all.filter((o) => o.walker.group.visible && !o.fallen).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z));
/** Somebody of the street stands a few metres off. */
function bring() { const o = people().find((q) => q !== police.call?.who); if (!o) { note('No hay peatones por aquí'); return null; } const p = { x: me.x - 5 * Math.sin(me.yaw + 0.6), z: me.z - 5 * Math.cos(me.yaw + 0.6) }; blocks.push(p, 0.3, 0); Object.assign(o, p); return o; }
const fell = (o) => crowd.struck(o, { x: o.x, z: o.z, y: o.y, yaw: me.yaw, v: 8, long: 2, wide: 0.9, strikes: true });
/** To a street some way off where none of them sees him. */
function away() {
  const spots = traffic.lanes.map((q) => q.line.at(q.line.l / 2, {})).map((p) => [Math.hypot(p.x - me.x, p.z - me.z), p]).filter(([d, p]) => d > 170 && d < 330 && police.eyes.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > 110)).sort((a, b) => a[0] - b[0]); if (!spots.length) { note('No hay sitio libre de policía'); return; }
  put(spots[0][1].x, spots[0][1].z); note(`Apareces a ${Math.round(spots[0][0])} m`);
}
function go(key) { const [, x, z] = PLACES[key]; if (mine) board(); police.clear(); $('#place').value = key; camera.position.set(x, 42, z + 38); orbit.target.set(x, 0, z); put(x, z); const c = cars.nearest(x, z, 60); if (c) put(c.x + 1.7 * Math.cos(c.yaw), c.z - 1.7 * Math.sin(c.yaw)); crime = null; log.length = 0; clock = 0; note('Empiezas junto a un coche aparcado'); history.replaceState(null, '', `?at=${key}`); }

const act = {
  steal() { if (mine) board(); let c = cars.nearest(me.x, me.z, 4); if (!c || c.taken) c = fresh(); board(); },
  strike() { const o = people().find((q) => q !== police.call?.who) && bring(); if (o) fell(o); }, crash: () => wrong('crash', 16), officer() { const a = police.agents.find((q) => !q.fallen); if (a) fell(a); else wrong('police'); },
  bring() { if (bring()) note('Hay alguien a tu lado'); }, silence() { const o = police.call?.who; if (!o?.walker || o.fallen) { note(police.call ? 'Llama alguien a quien no puedes tumbar' : 'Nadie está llamando'); return; } const { hit } = crowd; crowd.hit = null; fell(o); crowd.hit = hit; note('Tumbas al que llamaba'); },
  away, back() { const at = police.hot ?? police.last ?? crime; if (at) { put(at.x, at.z); note('Vuelves al sitio'); } }, other() { fresh(); note('Hay otro coche al lado: E para cambiar'); },
  paint() { if (!mine) { note('No llevas coche'); return; } cars.paint(mine, new THREE.Color().setHSL(traffic.dice(), 0.6, 0.45)); note('Pintas el coche'); },
  giveup() { if (police.stars) { police.tells('clear'); police.watch(); } }, clean() { go($('#place').value); },
};
for (const [id, f] of Object.entries(act)) $(`#${id}`).onclick = (e) => { f(); e.target.blur(); };

/** [words, unit, least, most, step, read, write] */
const SLIDERS = [
  ['Tarda en sacar el móvil', 's', 0, 10, 0.5, () => CALL.notice[1], (v) => { CALL.notice = [v / 2, v]; }], ['Habla con la policía', 's', 1, 25, 0.5, () => CALL.talk[1], (v) => { CALL.talk = [Math.round(v * 5.7) / 10, v]; }],
  ['La policía ve hasta', 'm', 20, 120, 5, () => RULES.SIGHT, (v) => { RULES.SIGHT = v; }], ['Te reconocen en otro coche', 'm', 0, 40, 1, () => RULES.CLOSE, (v) => { RULES.CLOSE = v; }], ['Escondido para perder una estrella', 's', 3, 60, 1, () => RULES.HIDE, (v) => { RULES.HIDE = v; }],
  ['Zona vigilada, radio base', 'm', 30, 250, 10, () => HOT.r[0], (v) => { HOT.r = [v, HOT.r[1]]; }], ['Zona vigilada, dura', 's', 5, 180, 5, () => HOT.lasts[0], (v) => { HOT.lasts = [v, HOT.lasts[1]]; }],
];
const first = structuredClone({ CALL, RULES, HOT }), range = (i, v) => (i === 0 ? `${v / 2}–${v}` : i === 1 ? `${CALL.talk[0]}–${v}` : v);
const slides = SLIDERS.map(([words, unit, min, max, step, read, write], i) => { const l = document.createElement('label'), b = document.createElement('b'), s = Object.assign(document.createElement('input'), { type: 'range', min, max, step }), show = () => { s.value = read(); b.textContent = `${range(i, read())} ${unit}`; }; s.oninput = () => { write(+s.value); show(); }; s.onchange = () => s.blur(); show(); l.append(words, b, s); $('#sliders').append(l); return show; });
$('#reset').onclick = () => { for (const [to, from] of [[CALL, first.CALL], [RULES, first.RULES], [HOT, first.HOT]]) Object.assign(to, structuredClone(from)); slides.forEach((f) => f()); };
$('#copy').onclick = async () => { const text = SLIDERS.map(([words, unit, , , , read], i) => `${words}: ${range(i, read())} ${unit}`).join('\n'); try { await navigator.clipboard.writeText(text); note('Copiado: pégalo en el chat'); } catch { note(text); } };

fill($('#place'), Object.entries(PLACES).map(([k, [n]]) => [k, n])); $('#place').onchange = () => go($('#place').value); $('#tall').onchange = (e) => { houses.scale.y = e.target.checked ? 1 : 0.06; stage.shade.stale = true; };
for (const e of document.querySelectorAll('#panel select, #panel input[type=checkbox]')) e.addEventListener('change', () => e.blur());
addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.target.tagName === 'SELECT') return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); keys.add(e.code); if (e.repeat) return; if (e.code === 'KeyE') { if (Math.abs(me.v) < 3) board(); } else if (e.code === 'KeyL') $('#slow').click(); else if (e.code === 'KeyH') $('#panel').hidden = !$('#panel').hidden; }); addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
stage.onClick((ray) => { const t = -ray.origin.y / ray.direction.y; if (t > 0) put(ray.origin.x + ray.direction.x * t, ray.origin.z + ray.direction.z * t); });

function move(dt) {
  const down = (...c) => c.some((k) => keys.has(k)), f = (down('KeyW', 'ArrowUp') ? 1 : 0) - (down('KeyS', 'ArrowDown') ? 1 : 0), s = (down('KeyD', 'ArrowRight') ? 1 : 0) - (down('KeyA', 'ArrowLeft') ? 1 : 0);
  if (mine) {
    const want = f > 0 ? 19 : f < 0 ? -5 : 0, pull = f ? (f * me.v < 0 ? 14 : 5) : 3; me.v += Math.max(-pull * dt, Math.min(pull * dt, want - me.v)); me.yaw -= s * dt * Math.min(1, Math.abs(me.v) / 5) * 1.5 * Math.sign(me.v) / (1 + Math.abs(me.v) * 0.035);
    const p = { x: me.x - Math.sin(me.yaw) * me.v * dt, z: me.z - Math.cos(me.yaw) * me.v * dt }, x = p.x, z = p.z; for (const q of [-1.1, 0, 1.1]) { const o = { x: p.x + Math.sin(me.yaw) * q, z: p.z + Math.cos(me.yaw) * q }, a = o.x, b = o.z; blocks.push(o, 0.85, 0); traffic.push(o, 0.85); p.x += o.x - a; p.z += o.z - b; }
    if (Math.hypot(p.x - x, p.z - z) > 0.02) { const hard = Math.abs(me.v); if (hard > 5) wrong('crash', hard); me.v *= hard > 5 ? 0.25 : 0.9; }
    Object.assign(me, p); Object.assign(mine, { x: me.x, y: 0, z: me.z, yaw: me.yaw }); cars.pose(mine);
  } else {
    const go = f || s; me.v += ((go ? (down('ShiftLeft', 'ShiftRight') ? 5.2 : 1.55) : 0) - me.v) * Math.min(1, dt * 8); if (go) me.yaw = Math.atan2(camera.position.x - orbit.target.x, camera.position.z - orbit.target.z) - Math.atan2(s, f); else if (me.v < 0.05) me.v = 0;
    const p = { x: me.x - Math.sin(me.yaw) * me.v * dt, z: me.z - Math.cos(me.yaw) * me.v * dt }; blocks.push(p, 0.28, 0); traffic.push(p, 0.28); Object.assign(me, p); walker.group.position.set(me.x, 0, me.z); walker.group.rotation.y = me.yaw; walker.move(me.v, dt);
  }
  walker.group.visible = !mine; const dx = me.x - orbit.target.x, dz = me.z - orbit.target.z; orbit.target.x += dx; orbit.target.z += dz; camera.position.x += dx; camera.position.z += dz;
}

// ---------------------------------------------------------------- what is shown
const lines = new Lines(scene), ring = (x, z, r, colour, y = 0.25) => lines.line(Array.from({ length: 65 }, (_, i) => [x + r * Math.cos(i / 32 * Math.PI), y, z + r * Math.sin(i / 32 * Math.PI)]), colour);
function show() {
  lines.begin(); ring(me.x, me.z, mine ? 3 : 1, 0x58d68d); const { hot, last, call } = police;
  if (hot) ring(hot.x, hot.z, hot.r, 0xff3347); else if (police.stars && last && !police.seen) ring(last.x, last.z, 75, 0xffa53d);
  if (call) { const { who, at } = call; lines.line([[who.x, 1.7, who.z], [at.x, 0.3, at.z]], 0xffd24a); ring(who.x, who.z, 1.2, 0xffd24a); ring(who.x, who.z, 1.5, 0xffd24a); }
  for (const o of police.eyes) { ring(o.x, o.z, 2.6, 0x4a86ff); if (!$('#sight').checked) continue; const d = Math.hypot(o.x - me.x, o.z - me.z); if (d < RULES.SIGHT) lines.line([[o.x, 1.4, o.z], [me.x, 1.2, me.z]], !police.sees(o) ? 0x7a838b : police.seen || police.matches(d) ? 0xff4d4d : 0xffffff); }
  lines.end();
}
function meters() {
  const { stars, hot, call, known, heat } = police, n = stars || hot?.stars || 0, look = hot ? 'hot' : !police.eyed ? 'told' : police.seen ? '' : 'lost'; $('#stars').className = look; $('#stars').replaceChildren(...[1, 2, 3, 4, 5].map((i) => { const e = sign('star'); e.classList.toggle('lit', i <= n); return e; }));
  const hide = (RULES.HIDE + 2 * stars), [text, part] = call && !stars ? [call.left > call.talk ? 'Alguien lo ha visto y saca el móvil' : 'Está llamando a la policía', 1 - call.left / (call.all ??= call.left)] : hot ? [police.within ? 'Se han rendido, pero sigues en la zona vigilada' : 'Se han rendido. Estás fuera de la zona vigilada', hot.left / (HOT.lasts[0] + HOT.lasts[1] * hot.stars)] : !stars ? ['Nadie te busca', 0] : police.seen ? ['Te están viendo', 1] : [!police.eyed ? 'Tienen el aviso, aún no te han visto' : police.there ? 'Te han perdido y registran la zona' : 'Te han perdido y van al último sitio', police.hidden / hide];
  $('#says').textContent = text; $('#bar i').style.width = `${Math.min(1, Math.max(0, part)) * 100}%`;
  const yes = (v) => (v == null ? 'no lo saben' : v ? 'sí' : 'sí, pero ya no lo llevas'), rows = { 'Saben tu coche': yes(heat?.look), 'Saben cómo eres': known?.person ? 'sí' : 'no', 'Te reconocerían de lejos': !known ? '—' : police.matches(60) ? 'sí' : 'no', 'Puntos': `${police.points.toFixed(1)}${police.owed ? ` (+${police.owed.toFixed(1)} si llaman)` : ''}`, 'Patrullas · agentes': `${police.units.length} · ${police.agents.length}`, 'Llegará el aviso en': call ? `${Math.max(0, call.left).toFixed(1)} s` : '—', 'Pierdes estrella en': stars && !police.seen ? `${Math.max(0, hide - police.hidden).toFixed(0)} s o más` : '—', 'Dejan la zona en': hot ? `${hot.left.toFixed(0)} s` : '—', 'Velocidad': `${Math.abs(me.v * 3.6).toFixed(0)} km/h` };
  $('#data').replaceChildren(...Object.entries(rows).flatMap(([k, v]) => ['dt', 'dd'].map((e, i) => Object.assign(document.createElement(e), { textContent: i ? v : k }))));
}
/** The game lets cars and people appear only where nobody looks; from up here all is seen, so this eye looks at the sky. */
const blind = new THREE.PerspectiveCamera(); blind.rotation.x = Math.PI / 2;
let told = 0, before = {};
function step(dt) {
  if (dt <= 0) return; clock += dt; move(dt); blind.position.set(me.x, 60, me.z); blind.updateMatrixWorld();
  const player = { x: me.x, z: me.z, y: 0, yaw: me.yaw, v: me.v, long: mine ? mine.kind.L / 2 : 0.25, wide: mine ? mine.kind.W / 2 : 0.3, strikes: !!mine };
  police.update(dt, player, blind, false); crowd.update(dt, player, blind); traffic.update(dt, [player], [...crowd.all.filter((o) => o.walker.group.visible), ...police.agents], blind); police.draw(traffic.time); cars.update(me.x, me.z); signals.update(traffic.time, camera);
  const now = { seen: police.seen, hot: !!police.hot, call: police.call }; if (now.seen && !before.seen) note(before.hot ? 'Te reconocen en la zona vigilada: vuelven las estrellas' : 'Te ven'); if (!now.seen && before.seen && police.stars) note('Te pierden de vista'); if (before.hot && !now.hot && !now.seen) note('Dejan de vigilar la zona: todo olvidado'); before = now; show();
  if ((told -= dt) < 0) { told = 0.1; meters(); }
}
const ask = new URLSearchParams(location.search).get('at'); go(PLACES[ask] ? ask : 'rambla'); $('#wait').remove(); stage.run((dt) => { const n = $('#fast').checked ? 3 : 1; for (let i = 0; i < n; i++) step(dt); }, () => ($('#slow').checked ? 0.2 : 1));
window.playground = { stage, me, police, crowd, traffic, cars, act, step, log, get car() { return mine; } };
