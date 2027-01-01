import * as THREE from 'three';
import { Blocks } from '../src/engine/blocks.js';
import { Person, loadFolk, throng } from '../src/street/folk.js';
import { Paces, Stride } from '../src/street/stride.js';
import { loadDriving } from '../src/street/jolt.js';
import { Falls } from '../src/street/ragdoll.js';
import { Bike } from '../src/street/bike.js';
import { Mount } from '../src/street/mount.js';
import { Tumbles, reels } from '../src/street/tumble.js';
import { loadPeople, someone } from '../src/street/walker.js';
import { random } from '../src/city/buildings.js';
import { dress, initial, makePlayer } from '../src/play/wardrobe.js';
import { reports } from './report.js';
import { $, Stage, cast } from './stage.js';

// stride.html: how the player walks, runs, jumps and crouches (src/street/stride.js), on a flat floor, kerbs, stairs, a slope and a low wall. `stride.play(name)` and `stride.step(dt)` serve pictures.
/** The lanes, each `to` metres of x wide from the one before: a list of [z, height] from near to far, straight between them. Both the floor he treads on and the one that is drawn come from here. */
const STEPS = 10, RISE = 0.16, TREAD = 0.34, TOP = STEPS * RISE, FAR = -20;
const kerbs = Array.from({ length: 6 }, (_, i) => { const z = -1.7 - 3.4 * i; return [[z, 0], [z, 0.14], [z - 1.7, 0.14], [z - 1.7, 0]]; }).flat();
const stairs = Array.from({ length: STEPS }, (_, i) => [[-i * TREAD, i * RISE], [-i * TREAD, (i + 1) * RISE]]).flat();
const LANES = [{ from: 4, to: 7, line: kerbs }, { from: 7, to: 10, line: [...stairs, [FAR, TOP], [FAR - 10, 0]] }, { from: 10, to: 14, line: [[0, 0], [-10, 1.5], [FAR, 1.5], [FAR - 10, 0]] }];
function high(x, z) {
  const line = LANES.find((l) => x >= l.from && x < l.to)?.line; if (!line || z >= line[0][0]) return 0;
  for (let i = 1; i < line.length; i++) { const [a, h] = line[i - 1], [b, k] = line[i]; if (z > b) return h + (k - h) * (a - z) / (a - b); } return 0;
}
const actors = new THREE.Group(), stage = new Stage(actors, [3.2, 1.5, 0], [0, 0.9, 0]), blocks = new Blocks(); await loadFolk(stage.renderer);
const man = makePlayer(), old = makePlayer(); for (const p of [man, old]) { dress(p, { ...initial, low: 'shorts' }); actors.add(p.group); } actors.add(throng());
{
  const grey = new THREE.MeshStandardMaterial({ color: 0x9a9791, roughness: 0.95, side: THREE.DoubleSide }), at = [], show = (m) => { m.receiveShadow = m.castShadow = true; stage.scene.add(cast(m)); }, quad = (a, b, c, d) => at.push(...a, ...b, ...c, ...a, ...c, ...d);
  show(new THREE.Mesh(new THREE.PlaneGeometry(120, 120).rotateX(-Math.PI / 2), grey));
  for (const { from, to, line } of LANES) for (let i = 1; i < line.length; i++) { const [a, h] = line[i - 1], [b, k] = line[i]; if (!h && !k) continue; quad([from, h, a], [to, h, a], [to, k, b], [from, k, b]); if (a !== b) for (const x of [from, to]) quad([x, 0, a], [x, h, a], [x, k, b], [x, 0, b]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.computeVertexNormals(); show(new THREE.Mesh(g, grey));
  const lines = new THREE.GridHelper(120, 120, 0x55585c, 0x787b7e); lines.position.y = 0.004; stage.scene.add(lines);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(3, 0.5, 0.2).translate(-4, 0.25, -5), new THREE.MeshStandardMaterial({ color: 0xb9a184 })); wall.castShadow = wall.receiveShadow = true; stage.scene.add(cast(wall)); for (const z of [-4.9, -5.1]) blocks.add([-5.5, z], [-2.5, z], 0.5);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 4, 16).translate(-8, 2, -5), new THREE.MeshStandardMaterial({ color: 0x39444a })); post.castShadow = post.receiveShadow = true; stage.scene.add(cast(post)); blocks.add([-8.1, -5.1], [-7.9, -4.9], 4); blocks.add([-8.1, -4.9], [-7.9, -5.1], 4);
}
for (const x of [4, 7, 10, 14]) for (let z = FAR - 10; z < 0; z += TREAD) { const a = high(x - 0.01, z), b = high(x + 0.01, z); if (Math.abs(a - b) > 0.3) blocks.add([x, z], [x, z + TREAD], Math.max(a, b)); }   // the sides of stairs and slope
const stride = new Stride(man, high), paces = new Paces(), me = { x: 0, y: 0, z: 0, yaw: 0, v: 0, rolled: 0, pedal: 0 }, was = { x: 0, y: 0, z: 0, yaw: 0, v: 0 }, keys = new Set(); let script = null, scene = null, strike = 0, clock = 0, low = false, tail = { x: 0, z: 0 };
/** Somebody who stands in the way, and the physics for who falls. */
const dice = random(77), wardrobe = await loadPeople(false), other = { walker: new Person(someone(wardrobe, dice)), x: -12, y: 0, z: -5, yaw: Math.PI, v: 0, fallen: 0 }; actors.add(other.walker.group);
const floor = { top: high, at: high, inside: () => true }, driving = await loadDriving({ ground: floor, blocks, stand() {}, stays: () => true, passing: () => [], kind: () => null }), crowd = { all: [other], part() {}, falls: new Falls(driving, floor) };
const tumbles = new Tumbles({ me, look: { yaw: 0 }, walker: man, stride, paces, ground: floor, crowd, driving: () => driving });
const bike = new Bike(), BIKE = [-16, -2, 0.5], mount = new Mount({ me, look: { yaw: 0 }, walker: man, bike, stride, ground: floor, blocks, floor: high }); bike.group.position.set(BIKE[0], 0, BIKE[1]); bike.group.rotation.set(0, BIKE[2], 0, 'YXZ'); actors.add(bike.group); cast(bike.group); let mode = 'foot';
const put = (x, z, yaw = 0) => { Object.assign(me, { x, z, yaw, v: 0, y: high(x, z) }); Object.assign(was, me); was.x -= 1.1; low = false; strike = 0; mode = 'foot'; mount.stop(); tumbles.stop(); crowd.falls.free(other); Object.assign(other, { x: -12, y: 0, z: -5, yaw: Math.PI, fallen: 0, lies: false, up: null, reel: null }); other.walker.group.rotation.set(0, Math.PI, 0); stride.drop(); tail = { x, z }; stage.orbit.target.set(x, me.y + 0.9, z); stage.camera.position.set(x + 3.2, me.y + 1.5, z); };
// [seconds, m/s, direction, 'j' jumps as it begins, 'c' crouches]
const WALK = 1.55, RUN = 5.2, SCENES = {
  'Andar y parar': [[0, 3], [[0.6, 0], [3, WALK, 0], [1.6, 0]]], 'Correr y parar': [[0, 8], [[0.6, 0], [2.4, RUN, 0], [1.6, 0]]],
  Giros: [[0, 2], [[0.5, 0], [1.2, WALK, 0], [1.2, WALK, 1.57], [1.2, WALK, 3.14], [1.2, WALK, 1.2], [1.2, 0]]], 'Media vuelta corriendo': [[0, 5], [[0.5, 0], [1.6, RUN, 0], [1.6, RUN, 3.1], [1.4, 0]]],
  'Toques cortos': [[0, 1], [[0.5, 0], [0.12, WALK, 0], [0.5, 0], [0.2, WALK, 1.5], [0.5, 0], [0.3, WALK, 3], [1, 0]]],
  'Saltar parado': [[0, 0], [[0.6, 0], [1.6, 0, 0, 'j']]], 'Saltar andando': [[0, 2], [[0.6, 0], [1.4, WALK, 0], [1.6, WALK, 0, 'j'], [1, 0]]], 'Saltar corriendo': [[0, 7], [[0.5, 0], [1.3, RUN, 0], [1.5, RUN, 0, 'j'], [1.2, 0]]],
  Agacharse: [[0, 1], [[0.6, 0], [1, 0, 0, 'c'], [2.4, 1, 0, 'c'], [0.8, 0, 0, 'c'], [1, 0]]], Bordillos: [[5.5, 1], [[0.4, 0], [6, WALK, 0], [1, 0]]], Escalera: [[8.5, 1], [[0.4, 0], [3.6, WALK, 0], [1, 0], [3, WALK, 3.14], [1, 0]]],
  'Escalera corriendo': [[8.5, 5], [[0.4, 0], [2.3, RUN, 0], [1, 0]]], Cuesta: [[12, 1], [[0.4, 0], [5, WALK, 0], [1.2, 0]]], 'Saltar el muro': [[-4, 0.5], [[0.5, 0], [0.8, RUN, 0], [1, RUN, 0, 'j'], [1, 0]]], Quieto: [[0, 0], [[10, 0]]],
  'Contra una farola': [[-8, 3], [[0.5, 0], [1.8, RUN, 0], [4, 0]]], 'Tropezar con el muro': [[-4, 3], [[0.5, 0], [1.8, RUN, 0], [4, 0]]], 'Chocar con alguien': [[-12, 3], [[0.5, 0], [1.9, RUN, 0], [8, 0]]], 'Rozar a alguien': [[-12.42, 3], [[0.5, 0], [2.2, RUN, 0], [3, 0]]], 'Subir a la bici': [[-17.3, -1.2], [[0.5, 0], [3.2, 0, 0, 'm'], [1.6, 0, 0, 'm'], [1, 0]]], 'Subir por el otro lado': [[-14.7, -2], [[0.5, 0], [4, 0, 0, 'm'], [1.6, 0, 0, 'm'], [1, 0]]], Atropello: [[0, 0], [[0.6, 0], [0.1, 0, 0, 'x'], [5, 0]]],
};
const play = (name) => { const [[x, z], parts] = SCENES[name]; put(x, z); scene = name; script = { parts, at: 0, t: 0, fresh: true }; };
for (const name of Object.keys(SCENES)) { const b = document.createElement('button'); b.textContent = name; b.onclick = () => { b.blur(); play(name); }; $('#zones').append(b); }

/** E: on the bike when he is near it, and off it. */
function mounts() { if (mount.on || tumbles.on) return; if (mode === 'bike') { if (mount.leave()) mode = 'foot'; } else if (Math.hypot(me.x - BIKE[0], me.z - BIKE[1]) < 2.5) mount.begin(); }

function step(dt) {
  clock += dt; let v = 0, yaw = me.yaw;
  if (script) {
    const part = script.parts[script.at]; if (!part) script = null; else { [, v, yaw = me.yaw] = part; if (script.fresh) { if (part[3] === 'j') stride.jump(); if (part[3] === 'x') strike = 7; if (part[3] === 'm') mounts(); low = part[3] === 'c'; script.fresh = false; } script.t += dt; if (script.t >= part[0]) { script.t = 0; script.at++; script.fresh = true; } }
  } else {
    const on = keys.has('KeyW') - keys.has('KeyS'), side = keys.has('KeyD') - keys.has('KeyA'), { camera, orbit } = stage, to = Math.atan2(camera.position.x - orbit.target.x, camera.position.z - orbit.target.z); if (on || side) { yaw = to - Math.atan2(side, on); v = keys.has('ShiftLeft') ? RUN : low ? 1 : WALK; if (v === RUN) low = false; }
  }
  stride.crouch(low); const from = { x: me.x, z: me.z };
  if (mount.on) mode = mount.walk(dt, v > 0) ?? mode; else if (mode === 'foot' && !tumbles.on) {
    const p = paces.go(me, v * tumbles.holds, yaw, dt, stride.grip), hit = strike ? { x: 1, z: 0, into: strike } : blocks.push(p, 0.28, me.y + stride.clears), { vx, vz } = paces; strike = 0;
    paces.went(me, p.x, p.z, p.yaw, hit); me.y += (high(me.x, me.z) - me.y) * Math.min(1, dt * 18); if (!tumbles.bump(hit, vx, vz)) tumbles.meets(vx, vz);
  }
  driving.rest(dt); tumbles.update(dt); if (mode === 'bike') { bike.pose(0, me.pedal, 0, 0); bike.group.updateMatrixWorld(true); man.ride(bike, { pedal: me.pedal, steer: 0, v: 0 }, dt); } else if (mount.close) mount.pose(dt); else if (!tumbles.on) { man.group.position.set(me.x, me.y, me.z); man.group.rotation.set(0, me.yaw, 0); stride.update(dt, { ...me, goal: v, rest: paces.rests(me, v, stride.grip), vx: (me.x - from.x) / dt, vz: (me.z - from.z) / dt }); tumbles.pose(); }
  if (other.fallen) crowd.falls.move(other, dt); else { other.walker.group.position.set(other.x, other.y, other.z); other.walker.move(0, dt); if (other.reel) { reels(other.walker, other.reel.t += dt, other.reel); if (other.reel.t > 1) other.reel = null; } }
  // as the game had it before
  old.group.visible = $('#before').checked; was.v += (v - was.v) * Math.min(1, dt * 8); if (!v && was.v < 0.05) was.v = 0; if (v) was.yaw += Math.atan2(Math.sin(yaw - was.yaw), Math.cos(yaw - was.yaw)) * Math.min(1, dt * 10); was.x -= Math.sin(was.yaw) * was.v * dt; was.z -= Math.cos(was.yaw) * was.v * dt; was.y += (high(was.x, was.z) - was.y) * Math.min(1, dt * 18); old.group.position.set(was.x, was.y, was.z); old.group.rotation.set(0, was.yaw, 0); old.move(was.v, dt);
  for (const q of [man, old, other.walker]) { q.detail(false, true, 3); q.level = 0; }
  const dx = me.x - tail.x, dz = me.z - tail.z, { orbit, camera } = stage; tail = { x: me.x, z: me.z }; for (const o of [orbit.target, camera.position]) { o.x += dx; o.z += dz; } const h = me.y + 0.9 - orbit.target.y; orbit.target.y += h; camera.position.y += h;
  actors.updateMatrixWorld(true); Person.write(); $('#state').textContent = `${(me.v * 3.6).toFixed(1)} km/h${stride.airborne ? ' · en el aire' : ''}${low ? ' · agachado' : ''}${tumbles.on ? ' · en el suelo' : tumbles.reel ? ' · se tambalea' : ''}`;
}
addEventListener('keydown', (e) => { if (e.repeat) return; keys.add(e.code); if (/^(Space|Key[WASDQ]|Shift)/.test(e.code) && script) script = null; if (e.code === 'Space') { e.preventDefault(); low = false; stride.jump(); } if (e.code === 'KeyQ') low = !low; if (e.code === 'KeyE') mounts(); if (e.code === 'KeyL') $('#slow').click(); });
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
/** What a report says of him: where he is, how his feet stand over the ground. */
const round = (v) => Math.round(v * 1000) / 1000, state = () => ({ x: round(me.x), y: round(me.y), z: round(me.z), yaw: round(me.yaw), v: round(me.v), scene: script ? scene : null, low, airborne: stride.airborne, down: tumbles.on, reels: !!tumbles.reel, slow: $('#slow').checked, feet: ['lFoot', 'rFoot'].map((n, i) => { const e = man.bones[n].matrixWorld.elements; return { up: round(e[13] - man.leg[2] - high(e[12], e[14])), x: round(e[12]), z: round(e[14]), swings: stride.motion?.legs[i].swinging }; }) });
put(0, 0); step(1 / 60); $('#wait').remove(); const report = reports(stage, 'stride', state);
window.stride = { high, play, step: (dt) => { step(dt); stage.render(); }, stage, me, motion: () => stride.motion, scenes: Object.keys(SCENES), man, old, hold() { stage.renderer.setAnimationLoop(null); } };
if (!new URLSearchParams(location.search).has('still')) stage.run((dt) => { if (dt > 0 && !report.open) step(dt); }, () => ($('#slow').checked ? 0.25 : 1));
