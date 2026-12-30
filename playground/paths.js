import * as THREE from 'three';
import { NavMeshQuery, getNavMeshPositionsAndIndices, init } from '@recast-navigation/core';
import { generateSoloNavMesh } from '@recast-navigation/generators';
import { Blocks } from '../src/engine/blocks.js';
import { Dispatch } from '../src/play/dispatch.js';
import { Extras } from '../src/play/extras.js';
import { Police } from '../src/play/police.js';
import { plate } from '../src/street/car.js';
import { tightReady } from '../src/engine/tighten.js';
import { Cars } from '../src/street/cars.js';
import { Crowd } from '../src/street/crowd.js';
import { loadFolk, throng } from '../src/street/folk.js';
import { human } from '../src/street/human.js';
import { Traffic } from '../src/street/traffic.js';
import { Routines, walkFrom } from '../src/street/routines.js';
import { loadPeople } from '../src/street/walker.js';
import { $, Lines, Stage, cast, get } from './stage.js';
import { hearing } from './voices.js';

// paths.html: where people of the street and the police go, and why. Both are those of the game; the little quarter is made up. The police find their way by
// src/street/ways.js; to compare, they can also run straight on as they once did, or follow a navigation mesh (Recast), which the game does not have.
const W = 42, H = 30, R = 6, LANE = 1.7, WALK = 5.2, KERB = 3.6;   // half sizes of the ring road, radius of its corners; metres from its middle line
const ground = { at: () => 0, top: () => 0, inside: (x, z) => Math.abs(x) < 70 && Math.abs(z) < 58 };
/** Walls inside the ring: [name, points, height]. */
const WALLS = [
  ['Callejón sin salida', [[-26, -14], [-26, -4], [-14, -4], [-14, -14]], 3], ['Patio con una puerta', [[-28, 6], [-12, 6], [-12, 18], [-19, 18]], 3], ['', [[-21.2, 18], [-28, 18], [-28, 6]], 3],
  ['Muro largo', [[-2, -18], [-2, 12]], 3], ['Pasillo estrecho', [[8, -16], [22, -16]], 3], ['', [[8, -14.9], [22, -14.9]], 3], ['Casa', [[10, -8], [24, -8], [24, 0], [10, 0], [10, -8]], 6], ['Valla baja', [[8, 6], [26, 6]], 0.9],
];
const PARKED = [[10, 14, Math.PI / 2], [15.2, 14, Math.PI / 2], [20.4, 14, Math.PI / 2]];
/** For trying them one after the other: where the police begin, where he stands. */
const TESTS = { 'Campo abierto': [[30, 20], [2, 20]], 'Callejón sin salida': [[-20, 2], [-20, -10]], 'Patio con una puerta': [[-20, 0], [-16, 10]], 'Muro largo': [[4, -3], [-8, -3]], 'Alrededor de la casa': [[17, 3], [17, -11]], 'Pasillo estrecho': [[27, -15.4], [15, -15.4]], 'Coches aparcados': [[15, 19], [15, 10]], 'Valla baja': [[17, 10], [17, 3]] };

const actors = new THREE.Group(), stage = new Stage(actors, [0, 62, 52], [0, 0, 2]), blocks = new Blocks(), { scene } = stage;
const [catalogue, fleet, colours, service, wardrobe, walker] = await Promise.all([...['catalogue', 'fleet', 'colours', 'service'].map((n) => get(`cars/${n}.json`)), loadPeople(false), human('player', { rhythm: 0.5 }, false), loadFolk(stage.renderer), init()]);

// ---------------------------------------------------------------- lanes and pavements
const C = [[W - R, -H + R], [-W + R, -H + R], [-W + R, H - R], [W - R, H - R]], D = [[1, 0], [0, -1], [-1, 0], [0, 1]], on = (i, k, r) => [C[i][0] + D[k][0] * r, C[i][1] + D[k][1] * r];
const arc = (i, r, n = 8) => Array.from({ length: n + 1 }, (_, j) => { const a = j / n * Math.PI / 2, p = D[i], q = D[(i + 1) % 4]; return [C[i][0] + (p[0] * Math.cos(a) + q[0] * Math.sin(a)) * r, C[i][1] + (p[1] * Math.cos(a) + q[1] * Math.sin(a)) * r]; });
const lane = (a, b, p, to, turn, curve) => ({ k: 'residential', v: 30, a, b, i: 0, n: 1, p, next: [[to, curve, turn]] }), out = R + LANE, back = R - LANE;
const roads = { groups: [], lanes: [...D.map((_, i) => lane(i, (i + 1) % 4, [on((i + 3) % 4, i, out), on(i, i, out)], (i + 1) % 4, Math.PI / 2, arc(i, out))), ...D.map((_, i) => lane(10 + (i + 1) % 4, 10 + i, [on(i, i, back), on((i + 3) % 4, i, back)], 4 + (i + 3) % 4, -Math.PI / 2, arc((i + 3) % 4, back).reverse()))] };
const nodes = [], edges = [], node = (x, z) => nodes.push([x, z]) - 1, loop = (list) => { list.forEach((n, i) => edges.push([n, list[(i + 1) % list.length], 9, 1])); return list; };
const crossings = [[0, -1], [0, 1], [-1, 0], [1, 0]], ends = crossings.map(() => []);
const paint = crossings.map(([x,z]) => [x*W,z*H,-z,x,2*KERB]);
const trial = new URLSearchParams(location.search).get('crossing');
const demo = ['zebra','shortcut'].includes(trial);
const commute = ['routine','detour','parked'].includes(trial);
for (const side of [WALK, -WALK]) {
  const w = W + side, h = H + side, mid = crossings.map(([x, z], i) => { const n = node(x * w, z * h); ends[i].push(n); return n; }), q = [[1, -1], [-1, -1], [-1, 1], [1, 1]].map(([x, z]) => node(x * w, z * h)); loop([mid[3], q[0], mid[0], q[1], mid[2], q[2], mid[1], q[3]]);
}
for (const [a, b] of ends) edges.push([a, b, 14, 1.2]);
// Start ten metres west of the south crossing. A single approach at each
// end keeps the choice between the direct edge and the game's own detour.
let start, near, far, finish;
if (demo) {
  start=node(-10,H+WALK+3); near=node(-10,H+WALK);
  far=node(-10,H-WALK); finish=node(-10,H-WALK-3);
  edges.push([start,near,1,.3],[near,far,1,.3],[far,finish,1,.3]);
}
let home, stop, closed;
if (commute) {
  home=node(-10,21); stop=node(-10,39);
  const inside=node(-10,H-WALK), outside=node(-10,H+WALK);
  const westIn=node(-21,H-WALK), westOut=node(-21,H+WALK);
  paint.push([-21,H,-1,0,2*KERB]);
  for (const [a,b] of [[home,inside],[outside,stop],[inside,ends[1][1]],[outside,ends[1][0]],
    [inside,westIn],[westIn,westOut],[westOut,outside]]) edges.push([a,b,1,.3]);
}
{ const [a, b, c] = [node(-7, -20), node(-7, 21), node(3, 21)], d = node(3, -20); edges.push([ends[0][1], a, 9, 1], [a, b, 9, 1.5], [b, ends[1][1], 9, 1], [d, c, 9, 1.5], [d, ends[0][1], 9, 1], [c, ends[1][1], 9, 1]); }

await tightReady;
const cars = new Cars(ground, blocks, { catalogue, fleet, colours, service, parking: [] }), crowd = new Crowd(ground, blocks, wardrobe, { nodes, edges }), traffic = new Traffic(ground, cars, roads), extras = new Extras(crowd);
PARKED.forEach(([x, z, yaw], i) => { const c = cars.stand({ name: ['seat_ibiza_5', 'renault_clio_4', 'seat_leon_3'][i], year: 2016, colour: new THREE.Color([0xf2f2ee, 0x27466f, 0x8d9196][i]), code: plate(2016, i / 5, i / 7), x, z, yaw }); cars.all.push(c); cars.stop(c); });
for (const [, p, top] of WALLS) p.slice(1).forEach((b, i) => blocks.add(p[i], b, top));
traffic.meet(crowd,paint); crowd.traffic = traffic;
actors.add(walker.group, cars.loose, crowd.group, throng(), traffic.group); scene.add(cars.group);

// ---------------------------------------------------------------- what is drawn
{
  const flat = (shape, y, colour) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(shape, 12).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: colour, roughness: 0.95, side: THREE.DoubleSide })); m.position.y = y; m.receiveShadow = true; scene.add(m); };
  const round = (d) => { const w = W + d, h = H + d, r = R + d, s = new THREE.Shape(); s.moveTo(w, h - r); s.absarc(w - r, h - r, r, 0, Math.PI / 2); s.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI); s.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5); s.absarc(w - r, -h + r, r, Math.PI * 1.5, Math.PI * 2); return s; };
  const all = new THREE.Shape([[-70, -58], [70, -58], [70, 58], [-70, 58]].map((p) => new THREE.Vector2(...p))); flat(all, -0.04, 0xb8b0a2); flat(round(KERB), -0.03, 0x5b5d60); flat(round(-KERB), -0.02, 0xb8b0a2);
  const wall = new THREE.MeshStandardMaterial({ color: 0xd9cdb8, roughness: 0.9 });
  for (const [, p, top] of WALLS) p.slice(1).forEach((b, i) => { const a = p[i], m = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.15, top, 0.15), wall); m.position.set((a[0] + b[0]) / 2, top / 2, (a[1] + b[1]) / 2); m.rotation.y = Math.atan2(a[1] - b[1], b[0] - a[0]); m.castShadow = m.receiveShadow = true; scene.add(cast(m)); });
  for (const [x,z,dx,dz] of paint) for (let i=-3;i<=3;i++) {
    const m=new THREE.Mesh(new THREE.PlaneGeometry(dz ? .5 : 2.6,dx ? .5 : 2.6).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({color:0xe6e6e0}));
    m.position.set(x-dz*i,0,z+dx*i); scene.add(m);
  }
}
const lines = new Lines(scene), trails = new Map(), mark = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.65, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3fb950, depthTest: false, transparent: true, toneMapped: false })); mark.renderOrder = 9; scene.add(mark);

// ---------------------------------------------------------------- the navigation mesh: floor, walls and parked cars as boxes
const mesh = (() => {
  const pos = [], idx = [], solid = (x, z, turn, w, h, d) => { const o = pos.length / 3, c = Math.cos(turn), s = Math.sin(turn); for (const [u, v, t] of [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1], [-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]]) { const a = u * w / 2, b = t * d / 2; pos.push(x + a * c + b * s, v * h, z - a * s + b * c); } for (const f of [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) idx.push(o + f[0], o + f[1], o + f[2], o + f[0], o + f[2], o + f[3]); };
  pos.push(-60, 0, -48, 60, 0, -48, 60, 0, 48, -60, 0, 48); idx.push(0, 2, 1, 0, 3, 2);
  for (const [, p, top] of WALLS) p.slice(1).forEach((b, i) => { const a = p[i]; solid((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(a[1] - b[1], b[0] - a[0]), Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.1, top, 0.1); });
  for (const c of cars.all) solid(c.x, c.z, c.yaw, cars.kinds[c.name].W, 1.4, cars.kinds[c.name].L);
  const cs = 0.12, t = performance.now(), { success, navMesh, error } = generateSoloNavMesh(pos, idx, { cs, ch: 0.1, walkableRadius: Math.ceil(0.3 / cs), walkableHeight: 18, walkableClimb: 3, walkableSlopeAngle: 45 }); if (!success) { console.error('no navigation mesh', error); return null; }
  const q = new NavMeshQuery(navMesh), [p, i] = getNavMeshPositionsAndIndices(navMesh), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(Array.from(i));
  const shown = new THREE.Group(); shown.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x4aa3ff, transparent: true, opacity: 0.22, depthWrite: false })), new THREE.LineSegments(new THREE.WireframeGeometry(g), new THREE.LineBasicMaterial({ color: 0x2b6cb0 }))); shown.position.y = 0.03; shown.visible = false; scene.add(shown);
  return { q, shown, ms: performance.now() - t };
})();
/** The next corner on the way; the way itself is looked for four times a second. Where nothing is between, straight on: over large open pieces the mesh knows only roughly what is short. */
function guide(a, to) {
  const now = clock; if (!a.path || now > a.again || Math.hypot(a.goal.x - to.x, a.goal.z - to.z) > 1.5) { const t = performance.now(), open = blocks.free(a.x, a.z, to.x, to.z, 0.5) === 1 && [-1, 1].every((q) => { const l = Math.hypot(to.x - a.x, to.z - a.z) || 1, x = -(to.z - a.z) / l * 0.3 * q, z = (to.x - a.x) / l * 0.3 * q; return blocks.free(a.x + x, a.z + z, to.x + x, to.z + z, 0.5) === 1; }), r = open ? { success: true, path: [to] } : mesh.q.computePath({ x: a.x, y: 0, z: a.z }, { x: to.x, y: 0, z: to.z }); asked = performance.now() - t; Object.assign(a, { path: r.success ? r.path.map((p) => ({ x: p.x, z: p.z })) : null, goal: { x: to.x, z: to.z }, again: now + 0.25 }); if (!a.path?.length) return null; }
  while (a.path.length > 1 && Math.hypot(a.path[0].x - a.x, a.path[0].z - a.z) < 0.45) a.path.shift(); return a.path[0];
}

// ---------------------------------------------------------------- the player and the police
const me = { mode: 'foot', x: 6, z: 20, y: 0, yaw: 0, v: 0, low: false }, keys = new Set(), POINTS = [0, 1, 2.4, 4.2, 6.5, 9.5]; let clock = 0, asked = 0, race = null, said = '';
const police = new Police({ scene, me, ground, blocks, traffic, crowd, cars, extras, caught: () => { said = 'Te han cogido'; radio.tell('caught'); }, changed: () => {}, tells: (...q) => radio.tell(...q) }), looks = police.sees.bind(police), own = police.guide.bind(police); police.sees = (o) => $('#seen').checked || looks(o);
const { sound, cries, radio: tells, listen } = hearing({ crowd, traffic, agents: () => police.agents }), radio = new Dispatch({ police, me, street: () => '', car: () => null, shape: () => null, colour: () => null, speaker: () => sound.radio, drawn: tells });
const agent = (x, z) => { police.alight({ x, z, yaw: 0 }, null); const a = police.agents.at(-1); if (a) Object.assign(a, { x, z }); return a; };
function wanted() { const n = +$('#stars').value; if (!n) { police.clear(); return; } police.points = Math.max(1.01, POINTS[n] + 0.01); police.last = { x: me.x, z: me.z }; police.hidden = 0; }
const reset = () => { police.clear(); trails.clear(); said = ''; race = null; };

/** All tests, by both ways of finding the way. `now` as fast as it can, else for the eye. */
const results = {}, BY = { none: 'Antes', now: 'Juego', nav: 'Recast' };
function begin(name, by) { reset(); const [from, to] = TESTS[name]; Object.assign(me, { x: to[0], z: to[1], v: 0 }); $('#nav').value = by; police.points = 1.01; police.last = { x: me.x, z: me.z }; const a = agent(...from); race = { name, by, a, t: 0, run: 0, x: a.x, z: a.z }; stage.orbit.target.set((from[0] + to[0]) / 2, 0, (from[1] + to[1]) / 2); }
function judge(dt) {
  if (!race) return; const { a } = race; race.t += dt; race.run += Math.hypot(a.x - race.x, a.z - race.z); race.x = a.x; race.z = a.z; const there = Math.hypot(a.x - me.x, a.z - me.z) < 1.2 && blocks.free(a.x, a.z, me.x, me.z, 0.5) === 1, lost = !police.agents.includes(a); if (!there && !lost && race.t < 25) return;
  (results[race.name] ??= {})[race.by] = there ? `${race.t.toFixed(1)} s, ${race.run.toFixed(0)} m` : 'no llega'; table(); const { all } = race, was = race; race = null; if (all) queue(all); else said = `${BY[was.by]}: ${results[was.name][was.by]}`;
}
function queue(list) { const next = list.shift(); if (!next) { said = 'Pruebas terminadas'; reset(); return; } begin(...next); race.all = list; }
const table = () => { $('#results').replaceChildren(...Object.entries({ Prueba: BY, ...results }).map(([n, r]) => { const tr = document.createElement('tr'); for (const v of [n, ...Object.keys(BY).map((k) => r[k] ?? '–')]) tr.append(Object.assign(document.createElement('td'), { textContent: v, className: v === 'no llega' ? 'bad' : '' })); return tr; })); };
const everything = () => Object.keys(TESTS).flatMap((n) => [[n, 'none'], [n, 'now'], ...(mesh ? [[n, 'nav']] : [])]);

for (const n of Object.keys(TESTS)) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { b.blur(); begin(n, $('#nav').value); }; $('#zones').append(b); }
$('#all').onclick = () => queue(everything()); $('#stars').onchange = () => { reset(); wanted(); }; $('#agent').onclick = () => { if (!police.stars) { police.points = 1.01; police.last = { x: me.x, z: me.z }; } agent(me.x + 14, me.z + 4); }; $('#none').onclick = () => { $('#stars').value = 0; reset(); };
$('#mesh').onchange = (e) => { if (mesh) mesh.shown.visible = e.target.checked; }; $('#people').onchange = (e) => { if (!e.target.checked) for (const o of crowd.all) { crowd.part(o); o.walker.group.visible = false; } }; $('#traffic').onchange = (e) => { if (!e.target.checked) { for (const c of traffic.all) if (c.lane) traffic.gone(c); traffic.draw(); } else traffic.fresh = true; };
for (const el of document.querySelectorAll('#panel input, #panel select, #panel button')) el.addEventListener('change', () => el.blur());
addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.target.tagName === 'SELECT') return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); keys.add(e.code); if (e.code === 'KeyL' && !e.repeat) $('#slow').click(); if (e.code === 'KeyH' && !e.repeat) $('#panel').hidden = !$('#panel').hidden; }); addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
stage.onClick((ray) => { const t = -ray.origin.y / ray.direction.y; if (t > 0) { const x = ray.origin.x + ray.direction.x * t, z = ray.origin.z + ray.direction.z * t; if (ground.inside(x, z)) Object.assign(me, { x, z, v: 0 }); said = ''; } });

function walk(dt) {
  const down = (...c) => c.some((k) => keys.has(k)), f = (down('KeyW', 'ArrowUp') ? 1 : 0) - (down('KeyS', 'ArrowDown') ? 1 : 0), s = (down('KeyD', 'ArrowRight') ? 1 : 0) - (down('KeyA', 'ArrowLeft') ? 1 : 0), go = f || s, { camera, orbit } = stage;
  me.v += ((go ? (down('ShiftLeft', 'ShiftRight') ? 5.2 : 1.55) : 0) - me.v) * Math.min(1, dt * 8); if (go) { said = ''; const eye = Math.atan2(camera.position.x - orbit.target.x, camera.position.z - orbit.target.z); me.yaw = eye - Math.atan2(s, f); } else if (me.v < 0.05) me.v = 0;
  const p = { x: me.x - Math.sin(me.yaw) * me.v * dt, z: me.z - Math.cos(me.yaw) * me.v * dt }; blocks.push(p, 0.28, 0); traffic.push(p, 0.28); if (ground.inside(p.x, p.z)) Object.assign(me, p); walker.group.position.set(me.x, 0, me.z); walker.group.rotation.y = me.yaw; walker.move(me.v, dt); mark.position.set(me.x, 0.05, me.z);
}

const Y = 0.12, at = ([x, z]) => [x, Y, z], pt = (o) => [o.x, Y, o.z];
function show(dt) {
  lines.begin();
  if (commute && $('#plans').checked) {
    const path=[home];
    for (const e of route) path.push(e.a+e.b-path.at(-1));
    lines.line(path.map(i=>at(nodes[i])),0x38d6b1);
    if (closed) for (const d of [-1,1]) lines.line([[-1.4,Y,H-d*2],[1.4,Y,H+d*2]],0xff493f);
  }
  if (demo && $('#plans').checked && $('#people').checked) {
    lines.line([start,near,...route.map(e=>e.b),finish].map(i=>at(nodes[i])),trial==='zebra'?0x38d6b1:0xff9851);
  }
  if ($('#ways').checked) { for (const q of traffic.lanes) { lines.line(q.line.p.map(at), 0x9aa4ad); for (const t of q.turns) lines.line(t.line.p.map(at), 0x9aa4ad); } for (const e of crowd.edges) { lines.line([at(nodes[e.a]), at(nodes[e.b])], 0x2f7d4f); for (const z of e.zones ?? []) { const [a, b] = [nodes[e.a], nodes[e.b]], p = (t) => at([a[0] + (b[0] - a[0]) * t / e.l, a[1] + (b[1] - a[1]) * t / e.l]); lines.line([p(z.t0), p(z.t1)], z.on ? 0xffffff : z.wait ? 0xff4d4d : 0xe3b23a); } } }
  if ($('#plans').checked) for (const o of crowd.all) if (o.walker.group.visible && !o.fallen) { const colour = o.stuck > 0.4 ? 0xff4d4d : o.held > 0 && o.v < 0.3 ? 0xffa53d : o.mate ? 0xc58cff : 0x6ee7a0; lines.line([pt(o), at(nodes[o.to]), ...(o.plan ? [at(nodes[o.plan[1]])] : [])], colour); }
  for (const a of police.agents) { const p = trails.get(a) ?? trails.set(a, []).get(a), l = p.at(-1); if (!l || Math.hypot(l[0] - a.x, l[2] - a.z) > 0.3) p.push(pt(a)); if (p.length > 400) p.shift(); lines.line(p, 0x4aa3ff); lines.line([pt(a), ...($('#nav').value === 'nav' && a.path ? a.path.map(pt) : $('#nav').value === 'now' && a.route ? a.route.path.map(pt) : police.last ? [pt(police.last)] : [])], a.stuck > 0.1 || a.aside > 0 ? 0xff4d4d : 0xffd24a); }
  for (const a of trails.keys()) if (!police.agents.includes(a)) trails.delete(a);
  if (police.last) { const { x, z } = police.last; lines.line([[x - 0.6, Y, z - 0.6], [x + 0.6, Y, z + 0.6]], 0xffd24a); lines.line([[x - 0.6, Y, z + 0.6], [x + 0.6, Y, z - 0.6]], 0xffd24a); }
  lines.end();
}

/** The game lets cars and people appear only where nobody looks; from up here all is seen. This eye stands where the real one does and looks away. */
const blind = new THREE.PerspectiveCamera();
for (const id of ['zebra','shortcut','routine','detour','parked']) {
  $('#'+id).onclick=()=>{ const url=new URL(location.href); url.searchParams.set('crossing',id); location.assign(url); };
}
let subject, route;
if (commute) {
  stage.orbit.target.set(-15,0,H); stage.camera.position.set(-15,23,H+13); stage.orbit.update();
  $('#'+trial).classList.add('on'); $('#ways').checked=false; $('#schedule').hidden=false;
  const agenda=crowd.routines=new Routines(crowd,{get minute(){return 480+clock/15;}});
  crowd.look(me.x,me.z); crowd.want=1;
  if (trial==='detour') closed=crowd.ways[ends[1][0]].find(e=>e.marked);
  route=walkFrom(crowd,home,n=>n===stop,100,closed);
  const who=crowd.meet(...nodes[home],.33), metres=route.reduce((s,e)=>s+e.l,0);
  who.look.pace=1.4;
  const arrival=480+(metres/who.look.pace-.01)/15;
  const r=agenda.add(who,home,stop,route,'commuter',{id:'stop'},arrival,arrival+10/15);
  r.minStay=10; r.stayVisible=true;
  if (trial==='parked') {
    const car=cars.all[0]; cars.free(car);
    Object.assign(car,{x:0,z:H,yaw:Math.PI/2,left:true}); cars.stand(car); cars.stop(car); cars.eye.x=1e9;
    $('#removeCar').hidden=false;
    $('#removeCar').onclick=()=>{
      cars.free(car); cars.all.splice(cars.all.indexOf(car),1); cars.eye.x=1e9;
      $('#removeCar').hidden=true;
    };
  }
  for (const [n,color] of [[home,0x268aff],[stop,0xffb443]]) {
    const [x,z]=nodes[n], marker=new THREE.Mesh(new THREE.RingGeometry(.7,1,32).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color}));
    marker.position.set(x,.03,z); scene.add(marker);
  }
}
if (demo) {
  stage.orbit.target.set(-9,0,H); stage.camera.position.set(-9,21,H+12); stage.orbit.update();
  $('#'+trial).classList.add('on');
  $('#crossing').hidden=false;
  $('#crossing').innerHTML='<span></span> · <a href="paths.html">Volver al barrio</a>';
  crowd.look(me.x,me.z); crowd.want=1;
  crowd.come(null,stage.camera,true); subject=crowd.all[0];
  Object.assign(subject,{e:crowd.ways[start][0],from:start,to:near,x:nodes[start][0],z:nodes[start][1],yaw:0,side:0,v:1.4,pace:1.4});
  // Replay two seeds that exercise the usual choice and the rare shortcut.
  crowd.seed=trial==='shortcut'?1:2;
  subject.plan=crowd.plan(subject);
  route=subject.plan[0].original?.detour ?? [subject.plan[0]];
  $('#crossing span').textContent=route.some(e=>e.marked)?'Va por las franjas':'Cruza por el atajo';
  $('#ways').checked=false;
}
let told = 0;
function step(dt) {
  clock += dt; walk(dt); blind.position.copy(stage.camera.position); blind.lookAt(blind.position.x * 2 - me.x, blind.position.y, blind.position.z * 2 - me.z); blind.updateMatrixWorld(); const player = { x: me.x, z: me.z, y: 0, yaw: me.yaw, v: me.v, long: 0.25, wide: 0.3 }; police.guide = { now: own, nav: mesh ? guide : own, none: (a, to) => to }[$('#nav').value];
  if (+$('#stars').value && !race && police.stars < +$('#stars').value) wanted(); if (race || !$('#cars').checked) police.wait = 1; police.update(dt, player, blind, false); judge(dt);
  cries.update(dt, player); radio.update(dt, false); listen(me, stage.camera);
  if ($('#people').checked) {
    crowd.update(dt, player, blind);
    if (commute) {
      const r=crowd.routines.list[0];
      if (trial==='parked' && r.blocked!==closed) {
        closed=r.blocked; route=walkFrom(crowd,home,n=>n===stop,100,closed) ?? route;
      }
      const activity={out:'Va a la parada',work:'Espera en la parada',return:'Vuelve a casa',home:r.completed?'En casa':'Sale de casa'};
      $('#schedule span').textContent=`Vecino ${r.who.id} · ${activity[r.activity]} · ${route.reduce((s,e)=>s+e.l,0).toFixed(0)} m por trayecto`;
    }
    if (demo && subject.to===finish && subject.z<nodes[finish][1]+.65) {
      $('#crossing span').textContent='Ha llegado';
      subject.v=0; subject.pause=2;
    }
  } else { crowd.group.updateMatrixWorld(true); crowd.all[0]?.walker.constructor.write(); if (!crowd.all.length && police.agents.length) police.agents[0].walker.constructor.write(); }
  if ($('#traffic').checked || police.units.length) {
    const still=cars.all.filter(c=>c.left).map(c=>({x:c.x,z:c.z,yaw:c.yaw,v:0,long:cars.kinds[c.name].L/2,wide:cars.kinds[c.name].W/2}));
    traffic.update(dt,[player,...still],[...crowd.all.filter(o=>o.walker.group.visible),...police.agents],blind);
  }
  police.draw(traffic.time); cars.update(0, 0); show(dt);
  if ((told -= dt) < 0) {
    told = .15;
    const n=crowd.all.filter(o=>o.walker.group.visible), first=n[0];
    const walkers=n.length===1 ? (first.held>0 && first.v<.3 ? 'El peatón espera' : first.zone ? 'El peatón cruza' : '1 peatón') :
      `${n.length} peatones, ${n.filter(o=>o.held>0 && o.v<.3).length} esperan, ${n.filter(o=>o.stuck>.4).length} atascados`;
    $('#state').textContent=race ? `${race.name}, ${BY[race.by].toLowerCase()}: ${race.t.toFixed(1)} s` : said || walkers + ` · ${police.agents.length} agentes${police.agents.length ? police.seen ? ', te ven' : ', te buscan' : ''}`;
    $('#cost').textContent=mesh ? `Malla: ${mesh.ms.toFixed(0)} ms en hacerse, ${asked.toFixed(2)} ms cada camino` : 'Sin malla';
  }
}
table(); $('#wait').remove(); stage.run(step, () => ($('#slow').checked ? 0.2 : $('#fast').checked ? 2 : 1));
window.playground = { cries, radio, sound, stage, me, police, crowd, traffic, step, mesh, results, queue, everything, get race() { return race; } };
