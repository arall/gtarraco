import * as THREE from 'three';
import { Ground, makeFar, makeKerbs, makeLines, makeSea, makeSky, makeTerrain } from './city/ground.js';
import { makeBuildings, makeWalls } from './city/buildings.js';
import { claustreWall } from './yards/claustre_wall.js';
import { latticeGate } from './yards/lattice_gate.js';
import { ruinFence } from './yards/ruin_fence.js';
import { schoolLotFence } from './yards/school_lot_fence.js';
import { stoneEnclosure } from './yards/stone_enclosure.js';
import { residenceRear } from './yards/residence_rear.js';
import { loadFacades } from './city/facades.js';
import { Relief } from './city/relief.js';
import { calmScans, fetchScans, houseMaterial, scansReady, stack } from './city/surfaces.js';
import { makeFurniture } from './city/furniture.js';
import { Finisher } from './engine/finish.js';
import { makeTrees } from './city/trees.js';
import { makePaving } from './city/paving.js';
import { marketCut, marketRamp } from './landmarks/market_ramp.js';
import pavingNames from './city/pavings.json';
import { makeMonuments, tidySquares } from './landmarks/monuments.js';
import { makeLandmarks } from './landmarks/index.js';
import { beginCathedral, levelSteps, makeCathedral } from './landmarks/cathedral.js';
import { makeFont } from './landmarks/font.js';
import { makeCoques } from './landmarks/coques.js';
import { makeAugust, prepareAugust } from './landmarks/august.js';
import { makeUnio } from './landmarks/unio.js';
import { loadPrim, makePrim, preparePrim } from './landmarks/prim.js';
import { makeSantJoan } from './landmarks/sant_joan.js';
import { circusHead, clearCircus, digCircus } from './landmarks/circus_head.js';
import { CATHEDRAL, porches } from './city/seu.js';
import { loadAmphitheatre, makeAmphitheatre, own, prepare } from './landmarks/amphitheatre.js';
import { createMaterials } from './fronts/materials.js';
import { porchFloors } from './fronts/floors.js';
import { loadBalco, makeBalco, ownThings, prepareBalco } from './landmarks/balco.js';
import { loadFerrers, makeFerrers, prepareFerrers } from './landmarks/ferrers.js';
import { loadPalmeres, makePalmeres, palmeresThings, preparePalmeres } from './landmarks/palmeres.js';
import { Blocks } from './engine/blocks.js';
import { loadRailway, makeRailway, prepareRailway } from './city/railway.js';
import { Bike } from './street/bike.js';
import { setupAudio } from './audio/index.js';
import { onLanguage, t as words } from './ui/i18n.js';
import { failed, loaded, loading } from './ui/progress.js';
import { note, streetView } from './ui/review.js';
import { ALL, Sight } from './engine/sight.js';
import { zoneOf } from './engine/zone.js';
import { Shade } from './engine/shade.js';
import { compileAhead } from './engine/shaders.js';
import { phone, shed } from './engine/lean.js';
import { loadCars } from './street/cars.js';
import { Crowd, loadWalks } from './street/crowd.js';
import { Traffic, loadRoads } from './street/traffic.js';
import { Trains, loadTimes } from './street/trains.js';
import { Timetable } from './street/timetable.js';
import { STATION, makeStation, stationWalks } from './landmarks/station.js';
import { BRIDGE } from './landmarks/seafront.js';
import { contacts } from './street/contact.js';
import { Signals, loadSignals } from './street/signals.js';
import { loadPeople } from './street/walker.js';
import { human } from './street/human.js';
import { folkStats, loadFolk, throng } from './street/folk.js';
import { setupPlay } from './play/index.js';
import { onOption, options } from './play/options.js';
import { lastPlace } from './play/state.js';

const PLACES = [
  { name: 'Balcó', x: 146, z: 288, to: [185, 330] },
  { name: 'Rambla Nova', x: -204, z: 56, to: [-104, 122.5] },
  { name: 'Plaça de la Font', x: 88, z: -58, to: [-20, -112] },
  { name: 'Catedral', key: 'cathedral', x: 279, z: -226, to: [292, -250] },
  { name: 'Amfiteatre', key: 'amphitheatre', x: 331, z: 160, to: [364, 218] },
  { name: 'Castellers', x: -515, z: -151, to: [-541, -166.6] },
  { name: 'Platja', key: 'beach', x: 330, z: 345, to: [400, 330] },
  { name: 'Carrer Major', x: 254, z: -196, to: [228, -154] },
];

const $ = (s) => document.querySelector(s);
const quick = location.hash.includes('skip') || new URLSearchParams(location.search).has('at');

const legacyAA = new URLSearchParams(location.search).get('aa') === 'msaa';
const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: legacyAA, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, phone ? 1.25 : 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc6cdd0, 120, 6500);
const camera = new THREE.PerspectiveCamera(68, 1, 0.08, 16000);
const sun = new THREE.Vector3(0.66, 0.5, 0.58).normalize();
const light = new THREE.DirectionalLight(0xfff1de, 4.0);
light.castShadow = true;
light.shadow.mapSize.setScalar(phone ? 1024 : 2048);
Object.assign(light.shadow.camera, { left: -85, right: 85, top: 85, bottom: -85, near: 10, far: 500 });
light.shadow.normalBias = 0.12;
light.shadow.bias = -0.0004;
scene.add(light, light.target, new THREE.HemisphereLight(0xbccfe6, 0xb8a68c, 2.25));

async function texture(url, limit) {
  const blob = await (await fetch(url)).blob();
  let image = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  if (image.width > limit) {
    const whole = image;
    image = await createImageBitmap(whole, { resizeWidth: limit, resizeHeight: Math.round(limit * whole.height / whole.width), resizeQuality: 'high' });
    whole.close();
  }
  const t = new THREE.Texture(image);
  t.flipY = false;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

const base = import.meta.env.BASE_URL + 'city/';
const file = (name, kind) => fetch(base + name).then((r) => { if (!r.ok) throw new Error(name); return r[kind](); });
const limit = Math.min(renderer.capabilities.maxTextureSize, phone ? 2048 : 8192);

await loading('files');
const mapOnly = import.meta.env.DEV && new URLSearchParams(location.search).has('maponly');
const cathedralBegun = beginCathedral();
const facades = loadFacades();
const SOIL = ['asphalt', 'plaster', 'earth'];
const [city, heights, houseHeights, farHeights, mask, orto, farPhoto, street, steps, soil, soilBumps, things, noTrees, yards,
  photos, arena, circusGround, balcoPlan, palmeresPlan, ferrersPlan, primPlan, surveys, [walls, wallsPlan],
  cathedralData, monumentData, wardrobe, walks, roads, lights, railwayPlan, times] = await Promise.all([
  facades.then(p => p?.city ?? file('city.json', 'json')), file('ground.bin', 'arrayBuffer'), file('ground_houses.bin', 'arrayBuffer'), file('far.bin', 'arrayBuffer'),
  texture(base + 'ground.webp', limit), texture(base + 'orto.jpg', limit), texture(base + 'far.jpg', limit),
  file('street.json', 'json'), file('step.webp', 'blob').then((b) => createImageBitmap(b, { colorSpaceConversion: 'none' })), stack(SOIL, 'c'), stack(SOIL, 'n'), file('furniture.json', 'json'), file('no_trees.json', 'json'), texture(base + 'yards_ground.webp', limit),
  facades, loadAmphitheatre(base), file('circus.json', 'json'), loadBalco(), loadPalmeres(), loadFerrers(), loadPrim(),
  Promise.all(pavingNames.map(n => file(`ground/${n}.json`, 'json'))),
  location.search.includes('nowalls') ? [] : import('./landmarks/walls.js').then(async m => [m, await m.loadWalls()]).catch(e => (console.error('no Roman walls', e), [])),
  // Start the large static downloads before geometry construction occupies the main thread.
  file('cathedral.bin','arrayBuffer'), file('monuments.bin','arrayBuffer'), mapOnly ? null : loadPeople(false), mapOnly ? null : loadWalks(), mapOnly ? null : loadRoads(), loadSignals(), loadRailway(), loadTimes(),
]).catch((e) => { failed('failed'); throw e; });
fetchScans();
// ?at= builds only what is near one spot: src/engine/zone.js
const zone = zoneOf(city, PLACES), START = zone?.place ?? lastPlace() ?? PLACES[1];
if (zone) for (const b of city.buildings) { const [xs, zs] = [0, 1].map((k) => b.r[0].filter((_, i) => i % 2 === k)); if (!zone.meets(Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs))) b.gone = 1; }
/** A landmark that fills the box x0, x1, z0, z1; an empty group when it is out of the zone. */
const only = async (box, make) => { if (!zone || zone.meets(...box)) return make(); const none = new THREE.Group(); Object.assign(none.userData, { update: () => false, warm() {}, seats: [] }); return none; };
orto.colorSpace = farPhoto.colorSpace = THREE.SRGBColorSpace;
// Bitmaps keep their first row on top: meshes with v pointing up need it turned over.
const turned = (t) => { const c = t.clone(); c.repeat.y = -1; c.offset.y = 1; c.needsUpdate = true; return c; };
const roofPhoto = turned(orto);

await loading('ground');
const ground = new Ground(city.grid, heights);
ground.houses(houseHeights);
ground.raise(steps);
prepare(arena, city, ground);
// The survey took scaffolding, awnings and balcony plants for trees: scripts/city/false_trees.py lists them.
const gone = new Set(noTrees.map(String));
city.trees = city.trees.filter(([x, z]) => Math.hypot(x - 284, z + 238) > 17 && !gone.has(`${x},${z}`));
// Run 0154: the palm stands in the planted corner, clear of both service doors.
const cornerPalm = city.trees.find(([x,z]) => x === -672.5 && z === -298.5);
if (cornerPalm) cornerPalm.splice(0, 4, -674.2, -297.5, 6.7, 1);
const blocks = new Blocks();
clearCircus(city, ground, circusGround, photos, things);
prepareBalco(balcoPlan, city, ground, street);
prepareRailway(railwayPlan, city, ground, balcoPlan.shore, things);
preparePalmeres(palmeresPlan, city, ground, street, balcoPlan, things);
// The Roman walls. ?nowalls leaves them out; if they cannot be loaded the game goes on without them.
if (walls) walls.prepareWalls(wallsPlan, city, ground, things, photos);
prepareFerrers(ferrersPlan, ground, things);
preparePrim(primPlan, ground, city);
prepareAugust(city);
surveys.push(balcoPlan, palmeresPlan, ferrersPlan, primPlan);
levelSteps(ground, surveys, things, city);
const laid = zone ? surveys.filter((d) => { const rim = d.outline.flatMap((p) => p[0]), [xs, zs] = [0, 1].map((i) => rim.map((p) => p[i])); return zone.meets(Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)); }) : surveys;
const nearRamp = !zone || zone.meets(-500, -476, 133, 154);
const paving = await makePaving(laid, ground, [...(porchFloors(photos?.relief?.fronts, city, ground) ?? []), ...palmeresPlan.site.cuts, ...(nearRamp ? [marketCut] : [])]);
// Two tree detections fall on the west steps of Sant Pere.
city.trees = paving.userData.plant(city.trees).filter(([x, z]) =>
  (!zone || zone.holds(x, z)) && !(x === -1195.5 && (z === 772.5 || z === 777.5)));
// Imperial's garden has its own straight posts. Keep the road lighting outside it.
const allThings = tidySquares(city, things).filter(([kind, x, z]) =>
  (!zone || zone.holds(x, z)) && !(kind === 'lamp' && Math.hypot(x + 753.5, z + 308.5) < 30));
const terrain = makeTerrain(ground, orto, mask, soil, soilBumps, yards);
digCircus(terrain, ground, circusGround);
await loading('trees');
const trees = makeTrees(city, ground, mask);
trees.name = 'trees';
const skip = new Set([CATHEDRAL, STATION]);
const citySites = makeLandmarks(city, ground, blocks, skip, zone);
scene.add(citySites);
for (const b of city.buildings) if (own(b.id)) skip.add(b.id);
await loading('houses');
ground.plain = true;   // the houses by the great steps were measured from the old ground
const relief = photos?.relief && new Relief(photos.relief, import.meta.env.BASE_URL + 'local/relief/');
if (relief) relief.fronts.ground = ground;
const buildings = makeBuildings(city, ground, roofPhoto, blocks, skip, photos, relief);
const stone = await houseMaterial();
if (relief) {
  const porch = (!zone || zone.meets(242, 292, -262, -208)) && porches(city, ground, blocks, stone, relief);
  if (porch) { porch.name = 'porch'; scene.add(porch); }
  await loading('fronts');
  scene.add(await relief.build());
  relief.fronts.begun = relief.fronts.ahead(START.x, START.z);
}
if (photos) {
  await loading('photos');
  scene.add(await photos.build());
  const credit = document.createElement('span');
  credit.dataset.t = photos.open ? 'facadesOpen' : 'facadesPhotos'; credit.textContent = words(credit.dataset.t);
  $('#credit').append(' · ', credit);
}
ground.plain = false;
buildings.userData.porches.teach();
await loading('rest');
performance.mark('ride:landmarks');
const yardWalls = makeWalls(city, ground, blocks, buildings.userData.walls);
if (!zone || zone.meets(69, 75, -229, -223)) yardWalls.add(ruinFence(ground, blocks));
if (!zone || zone.meets(-541, -538, 317, 324)) yardWalls.add(latticeGate(ground, blocks));
if (!zone || zone.meets(-503, -496, -59, -56)) yardWalls.add(schoolLotFence(ground, blocks));
if (!zone || zone.meets(-425, -375, 400, 450)) yardWalls.add(stoneEnclosure(ground, blocks));
if (!zone || zone.meets(-474, -445, -163, -143)) yardWalls.add(residenceRear(ground));
if (!zone || zone.meets(225, 239, -323, -306)) yardWalls.add(claustreWall(ground, blocks));
scene.add(makeSky(sun), terrain, makeFar(city.far, farHeights, turned(farPhoto), ground), makeSea(ground, sun), buildings, yardWalls, trees);

const amphitheatre = await only([262, 445, 78, 302], async () => makeAmphitheatre(arena, ground, blocks, terrain, relief?.fronts?.materials ?? await createMaterials()));
scene.add(amphitheatre);

for (const [x, z, h] of city.trees) {
  const r = 0.12 + h * 0.008, top = ground.at(x, z) + 3;
  blocks.add([x - r, z - r], [x + r, z + r], top);
  blocks.add([x - r, z + r], [x + r, z - r], top);
}

const circus = await only([62, 372, -144, 99], async () => circusHead(ground, blocks, relief?.fronts.materials ?? await createMaterials(),
  () => new Worker(new URL('./landmarks/circus_worker.js', import.meta.url), { type: 'module' })));
scene.add(circus);
const cathedral = await only([242, 392, -397, -208], async () => makeCathedral(city, ground, blocks, relief?.fronts.materials ?? await createMaterials(), base, cathedralData, cathedralBegun));
scene.add(cathedral);
const balco = await only([-330, 290, 142, 950], async () => makeBalco(balcoPlan, ground, blocks, terrain, relief?.fronts.materials ?? await createMaterials()));
scene.add(balco);
const rails = !zone || railwayPlan.tracks.some((t) => t.near(START.x, START.z).d < zone.r), railway = await only(rails ? [-1e4, 1e4, -1e4, 1e4] : [1e6, 1e6, 0, 0], () => makeRailway(railwayPlan, ground, blocks));
const trains = mapOnly ? null : new Trains(railwayPlan, times);
const timetable = trains?.table ?? new Timetable(railwayPlan.routes, times);
const previewTime = mapOnly ? timetable.start() : 0;
scene.add(railway); if (trains) trains.group.visible = rails;
const palmeres = await only([202, 262, 118, 262], async () => makePalmeres(palmeresPlan, ground, blocks, terrain, relief?.fronts.materials ?? await createMaterials()));
scene.add(palmeres);
const ferrers = await only([22, 178, -187, -58], async () => makeFerrers(ferrersPlan, ground, blocks, terrain, relief?.fronts.materials ?? await createMaterials()));
scene.add(ferrers);
const oldWalls = walls && await only([-97, 116, -310, -123], async () => walls.makeOldWalls(wallsPlan, ground, blocks, terrain, relief?.fronts.materials ?? await createMaterials()));
if (oldWalls) scene.add(oldWalls);

const font = await only([-15, 125, -127, 144], async () => makeFont(ground, blocks, relief?.fronts.materials ?? await createMaterials()));
scene.add(font);
scene.add(makeCoques(ground, blocks, relief?.fronts.materials ?? await createMaterials()));
const august = await only([-386, -317, -116, -80], async () => makeAugust(ground, blocks, relief?.fronts.materials ?? await createMaterials()));        // the garden at Pau Casals
scene.add(august);
const unio = await only([-332, -297, 278, 325], async () => makeUnio(ground, blocks, relief?.fronts.materials ?? await createMaterials()));        // the island before Plaça del General Prim
scene.add(unio);
const prim = await only([-406, -287, 326, 398], async () => makePrim(primPlan, ground, blocks, terrain, relief?.fronts.materials ?? await createMaterials()));
scene.add(prim);
const santJoan = relief && await only([-381, -355, 328, 372], () => makeSantJoan(blocks, relief.fronts.materials)); if (santJoan) scene.add(santJoan);        // belfry and cornices of Sant Joan, on Plaça del General Prim

const furniture = makeFurniture(paving.userData.shift([...ownThings(balcoPlan, allThings), ...palmeresThings()]), ground, blocks);
scene.add(furniture);
const monuments = await makeMonuments(ground, blocks, monumentData);
scene.add(monuments);
performance.mark('ride:streets');

// The stretches whose ground is the real one: the old one stays out of them.
const [oldKerbs, oldLines] = [makeKerbs(street, ground, terrain.userData.material), makeLines(city, ground, street)];
paving.userData.clear(terrain, true);
for (const old of [oldKerbs, oldLines, ...trees.userData.pits]) paving.userData.clear(old);
scene.add(paving, oldKerbs, oldLines);
const ramp = nearRamp && marketRamp(ground, blocks);
if (ramp) scene.add(ramp);
for (const p of paving.userData.walls) p.slice(1).forEach((q, i) => blocks.add(p[i], q, ground.at(...q) + 0.5));
for (const [x, z] of paving.userData.cubes) for (const e of [0.2, -0.2]) blocks.add([x - 0.2, z - e], [x + 0.2, z + e], ground.at(x, z) + 0.6);
await Promise.all([trees.userData.grown, buildings.userData.stand, paving.userData.ready]);
compileAhead(renderer, scene, camera, scene);

const station = await only([-286, 36, 456, 718], async () => makeStation(railwayPlan, timetable, ground, blocks, relief?.fronts.materials ?? await createMaterials(), balco.getObjectByName('shore')));
const { under } = railwayPlan;   // the way under the tracks: who is in it has `me.low`
scene.add(station); if (!mapOnly) stationWalks(walks, railwayPlan, ground, BRIDGE);
performance.mark('ride:actors');
if (!mapOnly) await loadFolk(renderer, { copies: +new URLSearchParams(location.search).get('wardrobe') || 1, ...(phone && { cloth: 256, skin: 0.5 }) });
const bike = new Bike(), cars = mapOnly ? null : await loadCars(ground, blocks), crowd = mapOnly ? null : new Crowd(ground, blocks, wardrobe, walks);
// ?notraffic leaves the moving cars out.
const traffic = mapOnly || location.search.includes('notraffic') ? null : new Traffic(ground, cars, roads);
if (traffic) { traffic.meet(crowd); crowd.traffic = traffic; }
const signals = new Signals(lights, ground, blocks);
scene.add(signals.group);
if (crowd) crowd.seats = [...furniture.userData.seats, ...station.userData.seats];
/** Out of walls, moving cars and trains. */
const push = (p, r, y) => { const wall = blocks.push(p, r, y); if (me.mode !== 'foot' && under.well(p.x, p.z)) { const x = me.x - p.x, z = me.z - p.z, l = Math.hypot(x, z) || 1; p.x = me.x; p.z = me.z; return { x: x / l, z: z / l }; } return trains?.push(p, r, y) || traffic?.push(p, r) || wall; };
const walker = mapOnly ? null : await human('player', { rhythm: 0.5 }, false);
// All that moves: its shadows are drawn every frame. `mine` is what the player moves.
bike.group.visible = false;
const actors = new THREE.Group(), mine = new THREE.Group();
if (!mapOnly) {
  mine.add(bike.group, walker.group); actors.add(mine, cars.loose, crowd.group, throng(), trains.group);
  if (traffic) actors.add(traffic.group);
  scene.add(cars.group);
}
scene.add(actors);
const groundContacts = mapOnly ? null : contacts(scene, cars, traffic, crowd);

// Nothing but the bike and the camera moves: all places are worked out once.
scene.updateMatrixWorld(true);
performance.mark('ride:visibility');
scene.matrixWorldAutoUpdate = false;
const sight = new Sight();
sight.wall(city, ground, relief, new Set([...skip, ...city.buildings.filter((b) => buildings.userData.porches.through(b.id)).map((b) => b.id)]));
scene.traverse((o) => { if (o.isLight) o.layers.enableAll(); else o.layers.enable(ALL); });
// Never sample the street probe while drawing into it.
for (const root of [cars?.group, actors].filter(Boolean)) root.traverse(o => o.layers.disable(ALL));
for (const o of scene.children) if (o !== actors) sight.add(o);
circus.userData.changed = o => sight.add(o);
for (const o of scene.children) if (o !== actors && o !== cars?.group) shed(o, o !== relief?.group);
if (relief) relief.mirrors = (x, z) => sight.mirror(x, z);
paving.userData.changed = (come, gone) => { if (gone) sight.drop(gone); if (come) sight.add(come); };
const shade = new Shade(renderer, scene, light, sun, actors);
trains?.shadows();
if (cars) cars.changed = () => shade.soon();
if (relief) relief.changed = relief.fronts.changed = (come, gone, distant) => { if (gone) sight.drop(gone); if (come) { sight.add(come); shed(come, false); if (!distant) shade.soon(); } };

// ---------------------------------------------------------------- riding
// One begins on foot; the bike comes when it is called. ?bike begins in the saddle, as some scripts want.
const saddled = new URLSearchParams(location.search).has('bike');
const me = { mode: saddled ? 'bike' : 'foot', stamp: 0, x: 0, z: 0, y: 0, yaw: 0, v: 0, steer: 0, pitch: 0, lean: 0, rolled: 0, pedal: 0 };
const keys = new Set();
const look = { yaw: 0, pitch: 0, held: false };
const touch = { on: false, x: 0 };
let third = !saddled, intro = quick || matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0;

const fly = { on: false, y: 0, rise: 0, vx: 0, vy: 0, vz: 0 };

function put(x, z, yaw) {
  if (fly.on) fly.y += ground.top(x, z) - ground.top(me.x, me.z);   // as high over the new place as over the old one
  Object.assign(me, { x, z, yaw, v: 0, steer: 0, lean: 0, y: ground.top(x, z), low: false });
  look.yaw = look.pitch = 0;
}

function go(place) {
  put(place.x, place.z, Math.atan2(-(place.to[0] - place.x), -(place.to[1] - place.z)));
}

/** Down from the bike, into a car, out of it. */
let car = null;
const doors = (x, z) => { updateAudio.knock('open', 0.3, x, z); updateAudio.knock('shut', 0.45, x, z, 0.62); };
/** Into a car that stands there. Who takes one that is not his had better not be seen. */
function board(c) {
  car = cars.take(c); reflectStreet(car.material); mine.add(car.group); put(c.x, c.z, c.yaw); me.mode = 'car'; doors(c.x, c.z);
  if (!c.taken) { c.taken = true; play.wrong('steal'); }
}
function change() {
  if (mapOnly || me.low) return;
  if (me.mode === 'foot') {
    const c = cars.nearest(me.x, me.z), b = bike.group.position;
    if (bike.group.visible && Math.hypot(b.x - me.x, b.z - me.z) < 2 && (!c || Math.hypot(c.x - me.x, c.z - me.z) > 2.4)) { put(b.x, b.z, bike.group.rotation.y); me.mode = 'bike'; } else if (c) {
      board(c);
    } else return;
  } else {
    if (Math.abs(me.v) > 2.5) return;
    const wide = me.mode === 'car' ? car.kind.W / 2 + 0.45 : 0.6, yaw = me.yaw, s = Math.sin(yaw), c = Math.cos(yaw);
    // on the left as one does, or on the right where a wall is
    const side = [-1, 1].find((q) => blocks.free(me.x, me.z, me.x + q * c * (wide + 0.3), me.z - q * s * (wide + 0.3), me.y + 0.5) === 1) ?? -1;
    if (me.mode === 'car') { driving?.remove(); cars.leave(Object.assign(car, { x: me.x, z: me.z, yaw })); car = null; doors(me.x, me.z); }
    put(me.x + side * c * wide, me.z - side * s * wide, yaw);
    me.mode = 'foot';
  }
}

/** Puts the player somewhere on foot, out of whatever he is in; without a place, where a new game begins. */
function settle(x, z, yaw) {
  if (me.mode === 'car') { driving?.remove(); cars.leave(Object.assign(car, { x: me.x, z: me.z, yaw: me.yaw })); car = null; }
  fly.on = false; me.mode = 'foot'; third = true; bike.group.visible = false; if (x === undefined) go(zone?.place ?? PLACES[1]); else put(x, z, yaw);
}
/** What src/play/ does with the driven car. A car at home is kept as { name, year, colour, code, hurt, harm }. */
const garage = {
  get car() { return me.mode === 'car' ? car : null; },
  mend() { cars.mend(car); }, paint(colour) { cars.paint(car, colour); },
  keep(x, z, yaw) {
    const c = car, { name, year, code, hurt = 0, harm = null } = c, kept = { name, year, colour: `#${c.colour.getHexString()}`, code: [code.x, code.y, code.say], hurt, harm };
    driving?.remove(); car = null; me.mode = 'foot'; cars.fold(c); settle(x, z, yaw); return kept;
  },
  /** Onto the nearest free piece of road, with the player in it; false when there is none. */
  out(kept, x, z) {
    const busy = [...cars.all, ...(traffic?.all.filter((c) => c.lane) ?? [])], spots = roads.lanes.flatMap(({ p }) => p.slice(1).map(([bx, bz], i) => ({ x: (p[i][0] + bx) / 2, z: (p[i][1] + bz) / 2, yaw: Math.atan2(p[i][0] - bx, p[i][1] - bz) })));
    const s = spots.map((q) => ({ ...q, d: Math.hypot(q.x - x, q.z - z) })).filter((q) => q.d < 120 && !busy.some((c) => Math.hypot(c.x - q.x, c.z - q.z) < 6)).sort((a, b) => a.d - b.d)[0]; if (!s || !cars.kinds[kept.name]) return false;
    const c = cars.stand({ name: kept.name, year: kept.year, colour: new THREE.Color(kept.colour), code: Object.assign(new THREE.Vector2(kept.code[0], kept.code[1]), { say: kept.code[2] }), x: s.x, z: s.z, yaw: s.yaw, taken: true });
    cars.all.push(c); cars.stop(c); board(c); if (kept.hurt) Object.assign(c, { hurt: kept.hurt, harm: kept.harm ?? undefined }); third = true; return true;
  },
};
/** Metres to the nearest thing one could get on. */
function reach() { const b = bike.group.position, c = cars?.nearest(me.x, me.z); return Math.min(bike.group.visible ? Math.hypot(b.x - me.x, b.z - me.z) : Infinity, c ? Math.max(0, Math.hypot(c.x - me.x, c.z - me.z) - 0.8) : Infinity); }
/** What a car or train that runs into one costs. */
const run = (hit) => { if (hit?.into > 2) play.hurt((hit.into - 2) * 0.06); };

function callBike() {
  if (me.mode !== 'foot' || me.low) return;
  const x = me.x + Math.cos(me.yaw) * 0.9, z = me.z - Math.sin(me.yaw) * 0.9;
  bike.group.visible = true; bike.group.position.set(x, ground.top(x, z), z); bike.group.rotation.set(0, me.yaw, 0, 'YXZ');
}

/** For fingers: one button calls the bike and gets on it, or gets off whatever one is in. */
function swap() { if (fly.on || intro < 1) return; if (me.mode === 'foot') callBike(); third = true; change(); }

function rescue() {
  let best = null;
  for (const r of city.roads) for (let i = 0; i + 1 < r.p.length; i++) {
    const [a, b] = [r.p[i], r.p[i + 1]], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, d = Math.hypot(x - me.x, z - me.z);
    if (ground.inside(x, z, 20) && r.k !== 'motorway' && (!best || d < best.d)) best = { d, x, z, yaw: Math.atan2(a[0] - b[0], a[1] - b[1]) };
  }
  put(best.x, best.z, best.yaw);
}

const down = (...codes) => codes.some((c) => keys.has(c));

function ride(dt) {
  const pedalling = down('KeyW', 'ArrowUp') || touch.on, braking = down('KeyS', 'ArrowDown');
  const want = (down('KeyA', 'ArrowLeft') ? 1 : 0) - (down('KeyD', 'ArrowRight') ? 1 : 0) - (touch.on ? touch.x : 0);
  const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw);
  const slope = (ground.at(me.x + fx * 0.8, me.z + fz * 0.8) - ground.at(me.x - fx * 0.8, me.z - fz * 0.8)) / 1.6;
  const power = play.sprint(down('ShiftLeft', 'ShiftRight'), dt) ? 1000 : 520, strong = power * (1 + 0.3 * play.skill.legs);
  let a = -9.81 * Math.max(-0.35, Math.min(0.35, slope)) * 0.8 - 0.0042 * me.v * Math.abs(me.v) - 0.12 * Math.sign(me.v) * Math.min(1, Math.abs(me.v) * 4);
  if (pedalling) a += Math.min(3.4, strong / 88 / Math.max(me.v, 0.5));
  if (braking) a += me.v > 0.15 ? -6 : -1.2;
  else if (!pedalling && Math.abs(me.v) < 0.35) { a = 0; me.v = 0; }
  me.v = Math.max(braking ? -1.4 : pedalling ? 0.3 : -0.5, Math.min(18, me.v + a * dt));

  const most = 0.62 / (1 + (me.v / 4.2) ** 2 * 0.9);
  me.steer += (want * most - me.steer) * Math.min(1, dt * 6);
  const turn = me.v * Math.tan(me.steer) / 1.05;
  me.yaw += turn * dt;
  me.lean += (Math.atan(me.v * turn / 9.81) - me.lean) * Math.min(1, dt * 7);

  const steps = Math.max(1, Math.ceil(Math.abs(me.v) * dt / 0.25));
  for (let i = 0; i < steps; i++) {
    const p = { x: me.x - Math.sin(me.yaw) * me.v * dt / steps, z: me.z - Math.cos(me.yaw) * me.v * dt / steps };
    if (!ground.inside(p.x, p.z, 12) || ground.at(p.x, p.z) < -0.25) { me.v = 0; break; }
    const hit = push(p, 0.5, ground.at(p.x, p.z)), before = me.v; run(hit);
    if (hit) {
      const into = -(Math.sin(me.yaw) * hit.x + Math.cos(me.yaw) * hit.z);
      if (into * me.v < 0) me.v *= Math.max(0, 1 + into * Math.sign(me.v) * 0.35);
      play.hurt((Math.abs(before) * Math.abs(into) - 6) * 0.03);
    }
    me.x = p.x; me.z = p.z;
  }
  me.rolled += me.v * dt;
  if (pedalling) me.pedal += Math.max(me.v, 1) / 5.2 * 2 * Math.PI * dt * 0.75;

  const y = ground.top(me.x, me.z);
  me.y += (y - me.y) * Math.min(1, dt * 22);
  me.pitch += (Math.atan(slope) - me.pitch) * Math.min(1, dt * 8);
}

function walk(dt) {
  if (!drivingAsked && cars?.nearest(me.x, me.z, 20)) askDriving();
  const on = (down('KeyW', 'ArrowUp') || touch.on ? 1 : 0) - (down('KeyS', 'ArrowDown') ? 1 : 0), side = (down('KeyD', 'ArrowRight') ? 1 : 0) - (down('KeyA', 'ArrowLeft') ? 1 : 0) + (touch.on ? touch.x : 0);
  const goes = on || side, want = play.sprint(goes && down('ShiftLeft', 'ShiftRight'), dt) ? 5.2 : goes ? 1.55 : 0;
  me.v += (want - me.v) * Math.min(1, dt * 8);
  if (!goes && me.v < 0.05) me.v = 0;
  if (goes) {   // towards where one looks; the eye stays, the body turns
    const turn = Math.atan2(Math.sin(look.yaw - Math.atan2(side, on)), Math.cos(look.yaw - Math.atan2(side, on))) * Math.min(1, dt * 10);
    me.yaw += turn; look.yaw -= turn;
  }
  const p = { x: me.x - Math.sin(me.yaw) * me.v * dt, z: me.z - Math.cos(me.yaw) * me.v * dt };
  if (ground.inside(p.x, p.z, 12) && ground.at(p.x, p.z) > -0.25) { if (me.low) me.low = under.hold(p, 0.28); else { run(push(p, 0.28, ground.at(p.x, p.z))); me.low = under.well(p.x, p.z); } me.x = p.x; me.z = p.z; }
  me.y += ((me.low ? under.space(me.x, me.z).floor : ground.top(me.x, me.z)) - me.y) * Math.min(1, dt * 18);
}

/** Springs, tyres and knocks: src/street/driving.js. It comes when the player first walks near a car; the car stands still until it is there. */
let driving = null, drivingAsked = null, knocks = null;
function askDriving() {
  drivingAsked ??= Promise.all([import('./street/jolt.js'), import('./street/knocks.js')]).then(async ([{ loadDriving }, { Knocks }]) => {
    knocks = new Knocks({ ground, blocks, cars, traffic, trains, under, changed: () => shade.soon(), heard: (...q) => updateAudio.knock(...q), struck: (c, speed) => { if (c === car) { play.hurt((speed - 6) * 0.03); play.crash(speed); } }, fell: () => play.wrong('thing'), rammed: (c) => play.rammed(c) }); scene.add(knocks.smoke.points); driving = await loadDriving(knocks);
  }).catch((e) => { console.error('no driving', e); drivingAsked = null; });
}
/** What is left of a car, 1 to 0: `hurt` adds up the m/s of its knocks. */
const condition = (c) => Math.max(0, 1 - (c.hurt ?? 0) / 120);
function drive(dt) {
  if (!driving) { askDriving(); return; }
  const goes = condition(car) > 0;   // a dead engine still lets one brake
  driving.skill = play.skill.wheel;
  driving.update(me, car, { dead: !goes, gas: goes && (down('KeyW', 'ArrowUp') || touch.on), back: down('KeyS', 'ArrowDown') && (goes || me.v > 0.5), hand: down('Space'), want: (down('KeyA', 'ArrowLeft') ? 1 : 0) - (down('KeyD', 'ArrowRight') ? 1 : 0) - (touch.on ? touch.x : 0) }, dt);
}

/** Puts what the player moves in its place. */
function pose(dt) {
  mine.visible = !fly.on; me.stamp++;
  if (me.mode === 'bike') {
    bike.group.position.set(me.x, me.y, me.z); bike.group.rotation.set(me.pitch, me.yaw, 0, 'YXZ'); bike.group.updateMatrixWorld(true);
    bike.pose(me.rolled, me.pedal, me.steer, me.lean); walker?.ride(bike, me, dt);
  } else if (me.mode === 'foot') {
    if (walker) { walker.group.position.set(me.x, me.y, me.z); walker.group.rotation.set(0, me.yaw, 0, 'YXZ'); walker.move(me.v, dt); }
  } else {
    car.group.position.set(me.x, car.y, me.z); car.group.rotation.set(car.pitch, me.yaw, car.roll, 'YXZ');
    car.wheels.forEach(({ hub, w, q, front }, i) => {
      const s = car.sprung?.[i]; if (front) hub.rotation.y = me.steer;
      hub.position.y = car.kind.radius + Math.min(0.06, s?.up ?? 0);   // no further up than the arch has room
      w.rotation.set((q < 0 ? 1 : -1) * (s?.turned ?? me.rolled / car.kind.radius), q < 0 ? Math.PI : 0, 0.13 * (car.harm?.bent[i] ?? 0), 'YXZ');   // one that is bent wobbles
    });
  }
  // From the saddle one sees one's arms and legs, on foot nothing of oneself.
  const own = !third && intro >= 1; if (walker) { walker.group.visible = me.mode !== 'car' && !(own && me.mode === 'foot'); walker.headless(own); } if (me.mode === 'bike') bike.group.visible = true;
  // Crowd updates its own skeletons after pose(). Traffic uses world-space instances.
  mine.updateMatrixWorld(true);
}

// ---------------------------------------------------------------- flying, to look at roofs and to get about; walls do not stop it
function inHouse(x, z) {
  return city.buildings.some(({ gone, r: [r] }) => {
    let within = false;
    if (!gone) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) within = !within;
    return within;
  });
}

function takeOff() {
  Object.assign(fly, { on: true, y: camera.position.y, rise: 30, vx: 0, vy: 0, vz: 0 });
  Object.assign(me, { yaw: me.yaw + look.yaw, v: 0, steer: 0, lean: 0, low: false });
  look.yaw = 0; look.pitch = Math.min(look.pitch, -0.45); intro = 1;
}

function land() {
  const yaw = me.yaw;
  fly.on = false;
  if (inHouse(me.x, me.z) || !ground.inside(me.x, me.z, 12) || ground.at(me.x, me.z) < -0.25) rescue();
  put(me.x, me.z, yaw);
}

function soar(dt) {
  me.yaw += ((down('ArrowLeft') ? 1 : 0) - (down('ArrowRight') ? 1 : 0)) * 1.6 * dt;
  const on = (down('KeyW', 'ArrowUp') ? 1 : 0) - (down('KeyS', 'ArrowDown') ? 1 : 0), side = (down('KeyD') ? 1 : 0) - (down('KeyA') ? 1 : 0), up = (down('Space') ? 1 : 0) - (down('ControlLeft', 'ControlRight') ? 1 : 0);
  if (up) fly.rise = 0;
  // The higher, the faster: slow beside a roof, quick over the town.
  const speed = Math.min(160, 7 + 0.55 * (fly.y - me.y)) / Math.max(1, Math.hypot(on, side)), s = Math.sin(me.yaw), c = Math.cos(me.yaw), k = Math.min(1, dt * 6);
  fly.vx += ((-s * on + c * side) * speed - fly.vx) * k;
  fly.vz += ((-c * on - s * side) * speed - fly.vz) * k;
  fly.vy += ((up ? up * speed * 0.7 : Math.min(18, fly.rise * 2)) - fly.vy) * k;
  fly.rise = Math.max(0, fly.rise - Math.max(0, fly.vy) * dt);
  if (ground.inside(me.x + fly.vx * dt, me.z, 12)) me.x += fly.vx * dt;
  if (ground.inside(me.x, me.z + fly.vz * dt, 12)) me.z += fly.vz * dt;
  me.y = Math.max(0, ground.top(me.x, me.z));
  fly.y = Math.min(900, Math.max(me.y + 1.6, fly.y + fly.vy * dt));
}

// ---------------------------------------------------------------- camera
const eye = new THREE.Vector3(), aim = new THREE.Vector3(), chase = new THREE.Vector3();
let arriving = false;
function teleport(x, z) {
  if (!ground.inside(x,z,12) || ground.at(x,z)<0) return false;
  const carMode = me.mode === 'car';
  const clear = (a,b) => ground.inside(a,b,12) && ground.at(a,b)>=0 &&
    Math.hypot(a+429.1,b+92.6)>8 && Math.hypot(a-154.43,b-295.94)>4 &&
    !push({x:a,z:b}, carMode ? 2.4 : .8, ground.top(a,b)+.5) && !inHouse(a,b);
  let yaw = me.yaw;
  if (carMode || !clear(x,z)) {
    const options = [];
    for (const road of carMode ? city.roads : [...city.streets,...city.roads]) {
      if (road.k?.startsWith('motorway')) continue;
      for (let i=1;i<road.p.length;i++) {
        const [a,b] = road.p[i-1], dx = road.p[i][0]-a, dz = road.p[i][1]-b;
        const u = Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz || 1)));
        const X = a+u*dx, Z = b+u*dz, d = Math.hypot(X-x,Z-z);
        if (d<85) options.push({X,Z,d,yaw:carMode ? Math.atan2(-dx,-dz) : Math.atan2(X-x,Z-z)});
      }
    }
    const spot = options.sort((a,b)=>a.d-b.d).find(p=>clear(p.X,p.Z));
    if (!spot) return false;
    x=spot.X; z=spot.Z; yaw=spot.yaw;
  }
  fly.on=false; put(x,z,yaw);
  arriving = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  intro = arriving ? 0 : 1;
  tick = 0;
  return true;
}

/** Below the ground: the share of the way back to the camera that is free. */
function behind() {
  const { roof } = under.space(me.x, me.z); let f = 0.12;
  for (let k = 3; k <= 20; k++) { const s = under.space(me.x + (chase.x - me.x) * k / 20, me.z + (chase.z - me.z) * k / 20, 0.15); if (!s || s.floor + 0.8 > roof) break; f = k / 20; }
  return f;
}

let drift = 0;
function film(dt) {
  if (fly.on) {
    camera.position.set(me.x, fly.y, me.z);
    camera.rotation.set(look.pitch, me.yaw, 0, 'YXZ');
    return;
  }
  if (me.mode !== 'foot' && !look.held && Math.abs(me.v) > 1) { look.yaw *= Math.exp(-dt * 1.2); look.pitch *= Math.exp(-dt * 1.2); }
  drift += ((me.mode === 'car' && driving ? driving.slip : 0) - drift) * Math.min(1, dt * 4);
  const yaw = me.yaw + look.yaw + (third ? drift * 0.6 : 0);   // in a slide it looks where the car goes
  if (third) {
    const p = 0.16 - look.pitch * 0.8, r = { bike: 4.6, foot: 3.4, car: 6.6 }[me.mode];
    chase.set(me.x + Math.sin(yaw) * Math.cos(p) * r, 0, me.z + Math.cos(yaw) * Math.cos(p) * r);
    const f = me.low ? behind() : Math.max(0.12, blocks.free(me.x, me.z, chase.x, chase.z, me.y + 1.8) - 0.06);
    eye.set(me.x + (chase.x - me.x) * f, me.y + 1.45 + Math.sin(p) * r * f, me.z + (chase.z - me.z) * f);
    if (me.low) { const s = under.space(eye.x, eye.z), roof = Math.min(s?.roof ?? Infinity, under.space(me.x, me.z).roof); eye.y = Math.min(Math.max(eye.y, (s?.floor ?? me.y) + 0.5), roof - 0.2); } else eye.y = Math.max(eye.y, ground.at(eye.x, eye.z) + 0.4);
    aim.set(me.x - Math.sin(yaw), me.y + 1.5, me.z - Math.cos(yaw));
  } else if (me.mode !== 'bike') {
    if (me.mode === 'car') car.group.localToWorld(eye.set(-0.36, car.kind.H * 0.8, 0.1)); else eye.set(me.x, me.y + 1.64, me.z);
    const p = look.pitch + (me.mode === 'car' ? car.pitch - 0.04 : 0);
    aim.set(eye.x - Math.sin(yaw) * Math.cos(p), eye.y + Math.sin(p), eye.z - Math.cos(yaw) * Math.cos(p));
  } else {
    bike.lean.updateMatrixWorld(true);
    bike.lean.localToWorld(eye.set(0, 1.68, 0.42));
    const p = me.pitch * 0.75 - 0.27 + look.pitch;
    aim.set(eye.x - Math.sin(yaw) * Math.cos(p), eye.y + Math.sin(p), eye.z - Math.cos(yaw) * Math.cos(p));
  }
  camera.up.set(0, 1, 0);
  if (intro < 1) {
    intro = Math.min(1, intro + dt / (arriving ? 1.65 : 6));
    const s = 1 - intro * intro * (3 - 2 * intro);
    const h = s ** 2 * (arriving ? 145 : 620), back = s * (arriving ? 3 : 560);
    if (intro === 1) arriving = false;
    eye.x += Math.sin(yaw + s * 0.9) * back; eye.z += Math.cos(yaw + s * 0.9) * back; eye.y += h;
    eye.y = Math.max(eye.y, ground.at(eye.x, eye.z) + 30 * Math.min(1, s * 8));
  }
  camera.position.copy(eye);
  camera.lookAt(aim);
  if (!third && me.mode === 'bike') camera.rotateZ(me.lean * 0.55);
}

// ---------------------------------------------------------------- screen
import { atlas } from './ui/atlas.js';
const clock = { get minute() { return timetable.minute(trains?.time ?? previewTime); }, set minute(m) { if (trains) trains.time = Math.max(0, Math.min(timetable.day, timetable.second(m))); } };
const play = await setupPlay({ renderer, scene, city, ground, blocks, me, keys, clock, settle, reach, zone, traffic, crowd, cars, garage, street: () => $('#street').textContent, map: () => $('#map').click() });
const dash = document.createElement('div'); dash.id = 'dash'; dash.className = 'pill'; dash.hidden = true; dash.innerHTML = '<span></span><b></b><div class="gauge"><i></i></div>'; document.body.append(dash);
/** Name, gear and condition of the driven car. */
function dashboard() {
  dash.hidden = me.mode !== 'car' || fly.on; if (dash.hidden) return;
  const left = condition(car), gear = driving?.body ? driving.gears.GetCurrentGear() : 0, [name, shift, gauge] = dash.children;
  name.textContent = left ? car.kind.title : words('carDead'); shift.textContent = gear < 0 ? 'R' : gear || 'N';
  gauge.title = words('carState'); gauge.classList.toggle('bad', left < 0.35); gauge.firstChild.style.transform = `scaleX(${left})`;
}
const navigation = atlas(city, ground, me, keys, teleport, play);
let tick = 0;
function hud() {
  if (tick++ % 6) return;
  $('#speed span').textContent = Math.round(fly.on ? fly.y - me.y : Math.abs(me.v) * 3.6);
  $('#speed small').textContent = fly.on ? words('high') : 'km/h';
  dashboard();
  let best = 14, name = '';
  for (const s of city.streets) for (let i = 0; i + 1 < s.p.length; i++) {
    const [ax, az] = s.p[i], dx = s.p[i + 1][0] - ax, dz = s.p[i + 1][1] - az;
    const t = Math.min(1, Math.max(0, ((me.x - ax) * dx + (me.z - az) * dz) / (dx * dx + dz * dz || 1)));
    const d = Math.hypot(me.x - ax - dx * t, me.z - az - dz * t);
    if (d < best) { best = d; name = s.n; }
  }
  $('#street').textContent = name;
  navigation.update(name);
}

if (matchMedia('(pointer: coarse)').matches) { const b = document.createElement('button'); b.id = 'swap'; b.className = 'pill'; b.textContent = '🚲'; b.onclick = swap; document.body.append(b); }
PLACES.forEach((p, i) => {
  const b = document.createElement('button');
  const label = () => { b.textContent = `${i + 1} ${p.key ? words(p.key) : p.name}`; };
  label(); onLanguage(label);
  b.onclick = () => { go(p); intro = 1; b.blur(); };
  $('#places').append(b);
});

addEventListener('keydown', (e) => {
  // Control goes down while flying, so what it does in the browser together with the keys that steer is held back
  if (fly.on && e.ctrlKey && !e.metaKey && !e.altKey && /^(Control|Arrow|Key[WASD]$)/.test(e.code)) { e.preventDefault(); keys.add(e.code); return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'KeyM') { $('#map').click(); return; }
  keys.add(e.code);
  const page = { Escape: undefined, KeyI: 'bag', KeyJ: 'missions', KeyT: 'work' };
  if (e.code in page) { play.menu(page[e.code]); return; }
  if (e.code === 'KeyC') third = !third;
  if (e.code === 'KeyE' && !fly.on && intro >= 1 && !play.use()) { if (me.mode === 'bike') third = true; change(); }
  if (e.code === 'KeyQ' && !fly.on) play.serve();
  if (e.code === 'KeyB' && !fly.on) callBike();
  if (e.code === 'KeyR') rescue();
  if (e.code === 'KeyP') debugging('toggle');
  if (e.code === 'KeyX') debugging('next');
  if (e.code === 'KeyF') { if (fly.on) land(); else takeOff(); }
  const seen = { x: me.x, z: me.z, yaw: me.yaw + look.yaw, pitch: look.pitch, ...(fly.on && { height: fly.y - me.y }) };
  if (e.code === 'KeyG') open(streetView(seen), 'streetview');
  if (e.code === 'KeyN' && (import.meta.env.DEV || import.meta.env.VITE_REPO)) {
    finisher.render();
    const picture = renderer.domElement.toDataURL('image/jpeg', 0.85), street = $('#street').textContent;
    keys.clear();
    note({ ...seen, street }, picture).then((line) => { if (line) { $('#note').textContent = line; setTimeout(() => { $('#note').textContent = ''; }, 2500); } });
  }
  const n = /^Digit(\d)$/.exec(e.code);
  if (n && PLACES[n[1] - 1]) { go(PLACES[n[1] - 1]); intro = 1; }
});
addEventListener('keyup', (e) => keys.delete(e.code));
// Ctrl+W closes the tab on Windows and Linux and cannot be held back: the browser asks first.
addEventListener('beforeunload', (e) => { if (fly.on && down('ControlLeft', 'ControlRight')) e.preventDefault(); });
addEventListener('contextmenu', (e) => { if (fly.on) e.preventDefault(); });   // Control and a click on a Mac
addEventListener('blur', () => { keys.clear(); touch.on = look.held = false; });
const view = $('#view');
view.addEventListener('pointerdown', (e) => {
  view.setPointerCapture(e.pointerId);
  if (e.pointerType === 'touch') { touch.on = true; touch.x = (e.clientX / innerWidth - 0.5) * 2; } else look.held = true;
});
view.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') { touch.x = (e.clientX / innerWidth - 0.5) * 2; return; }
  if (!look.held) return;
  const right = e.movementX * options.look, below = e.movementY * options.look * (options.invert ? -1 : 1);
  if (fly.on) {
    me.yaw -= right * 0.004;
    look.pitch = Math.max(-1.55, Math.min(1.2, look.pitch - below * 0.004));
    return;
  }
  look.yaw -= right * 0.004;
  if (me.mode !== 'foot') look.yaw = Math.max(-2.6, Math.min(2.6, look.yaw));
  look.pitch = Math.max(-0.9, Math.min(0.9, look.pitch - below * 0.003));
});
for (const n of ['pointerup', 'pointercancel']) view.addEventListener(n, () => { touch.on = look.held = false; });

const finisher = new Finisher(renderer, scene, camera, !legacyAA);
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  finisher.quality = options.picture;
  finisher.resize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = options.fov + (camera.aspect < 1 ? 14 : 0);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
go(START);
onOption(() => { document.body.classList.toggle('nohelp', !options.help); if (play.paused) { resize(); finisher.render(); } });

const updateAudio = setupAudio();
play.volume = updateAudio.volume;
{ const b = document.createElement('button'), label = () => b.setAttribute('aria-label', b.title = words('menu')); b.id = 'pages'; b.textContent = '☰'; b.onclick = () => { b.blur(); play.menu(); }; label(); onLanguage(label); $('#menu').append(b); }
const heading = new THREE.Vector3();
finisher.before = (fresh) => { sight.update(camera); shade.update(me, heading, fresh); };
function frame(dt) {
  if (!arriving && (touch.on || down('KeyW','ArrowUp'))) intro = 1;
  if (fly.on) soar(dt); else if (intro >= 1) ({ bike: ride, foot: walk, car: drive })[me.mode](dt);
  if (driving && me.mode !== 'car') driving.rest(dt);
  pose(dt);
  knocks?.update(dt, me.mode === 'car' && !fly.on ? car : null, driving, camera);
  const player = { x: me.x, z: me.z, y: me.y, yaw: me.yaw, v: fly.on ? 0 : me.v, ...{ bike: { long: 0.9, wide: 0.35 }, foot: { long: 0.25, wide: 0.3 }, car: { long: (car?.kind.L ?? 4) / 2, wide: (car?.kind.W ?? 2) / 2, strikes: !fly.on } }[me.mode] };
  play.before(dt, player, camera, fly.on);
  crowd?.update(dt, player, camera);
  if (traffic) {
    const still = cars.all.filter((c) => c.left).map((c) => ({ x: c.x, z: c.z, yaw: c.yaw, v: 0, long: cars.kinds[c.name].L / 2, wide: cars.kinds[c.name].W / 2 }));
    if (me.mode !== 'bike' && bike.group.visible) still.push({ x: bike.group.position.x, z: bike.group.position.z, yaw: bike.group.rotation.y, v: 0, long: 0.9, wide: 0.3 });
    traffic.update(dt, [fly.on ? { ...player, long: -9, wide: -9 } : player, ...still], [...crowd.all.filter((o) => o.walker.group.visible), ...play.agents], camera);
  }
  trains?.update(dt, camera); station.userData.update(trains?.time ?? previewTime); railway.userData.update(camera);
  cars?.update(me.x, me.z);
  film(dt);
  groundContacts?.(camera, fly.on ? null : car, fly.on && me.mode === 'bike' ? null : bike, fly.on ? null : walker, cars.raised);
  buildings.userData.update(camera);
  photos?.update(me.x, me.z, renderer);
  trees.userData.update(camera);
  yardWalls.userData.update?.(camera);
  furniture.userData.update(camera);
  signals.update(traffic ? traffic.time : signals.time + dt, camera);
  monuments.userData.update(camera);
  amphitheatre.userData.update(camera);
  paving.userData.update(camera);
  if (circus.userData.update(camera)) shade.soon();
  oldWalls?.userData.update(camera);
  cathedral.userData.update(camera);
  if (balco.userData.update(camera)) shade.soon();
  palmeres.userData.update(camera);
  august.userData.update(camera);
  unio.userData.update(camera);
  if (santJoan?.userData.update(camera)) shade.soon();
  prim.userData.update(camera);
  ferrers.userData.update(camera);
  if (font.userData.update(camera)) shade.soon();
  camera.getWorldDirection(heading);
  updateAudio.alarm = play.siren;
  if (!mapOnly) updateAudio(me, fly, heading, down('KeyW', 'ArrowUp') || touch.on, down('KeyS', 'ArrowDown'), trains, driving, traffic?.all, blocks);
  if (relief && !relief.update(me.x, me.z)) relief.reflect(renderer, scene, me.x, me.y, me.z);
  play.update(dt, fly.on);
  finisher.render(false);
  hud();
}

/** What the ride costs, and to whom: src/engine/debug.js, fetched when first asked for. */
let debug = null, debugAsked = null;
function debugging(act) {
  const landmarks = [citySites, scene.getObjectByName('porch'), amphitheatre, circus, cathedral, balco, palmeres, ferrers, oldWalls, font, august, unio, prim, santJoan, ramp, monuments], updates = (kind, ...list) => list.map((o) => [o?.userData, 'update', kind]);
  debugAsked ??= import('./engine/debug.js').then(({ Debug }) => {
    debug = new Debug({ renderer, scene, camera, light, relief, finisher, sight, shade, me,
      roots: [[buildings, 'houses'], [yardWalls, 'houses'], [photos?.group, 'houses'], [relief?.group, 'fronts'], ...landmarks.map((o) => [o, 'landmarks']), [trees, 'trees'], [furniture, 'furniture'], [signals.group, 'furniture'],
        [crowd?.group, 'people'], [cars?.group, 'cars'], [traffic?.group, 'cars'], [trains?.group, 'rail'], [railway, 'rail'], [station, 'rail'], [mine, 'player']],
      work: [[crowd, 'update', 'people'], [traffic, 'update', 'cars'], [cars, 'update', 'cars'], [trains, 'update', 'rail'], ...updates('rail', station, railway), ...updates('houses', buildings), [photos, 'update', 'houses'], ...updates('trees', trees),
        ...updates('furniture', furniture), [signals, 'update', 'furniture'], ...updates('ground', paving), ...updates('landmarks', ...landmarks), [relief, 'update', 'fronts'], [relief, 'reflect', 'fronts'], [sight, 'update', 'sight'], [shade, 'update', 'shadows'], [finisher, 'render', 'drawing']] });
  });
  debugAsked.then(() => debug[act]());
}

// What is drawn for the first time is slow: the mirrors of the panes and the parts of the cathedral are drawn once before the ride.
performance.mark('ride:fronts');
await relief?.fronts.ready();
performance.mark('ride:draw');
frame(0);
performance.mark('ride:probe');
relief?.reflect(renderer, scene, me.x, me.y, me.z);
// Bodies share the windows' street probe. Cars only draw on the rider and shadow layers.
function reflectStreet(material) {
  const reflection = material.userData.cityReflection;
  if (reflection && relief?.cube) reflection.value = relief.cube.texture;
}
for (const kind of Object.values(cars?.kinds ?? {})) reflectStreet(kind.material);
if (relief?.cube) trains?.mirror(relief.cube.texture);
performance.mark('ride:warm');
if (!(import.meta.env.VITE_RIDE_CHECK === '1' && new URLSearchParams(location.search).has('cold'))) {
  cathedral.userData.warm(renderer);
  relief?.fronts.fades.warm(renderer, scene, relief.group);
}
if (phone) {
  for (const t of [orto, roofPhoto, mask, farPhoto, yards]) renderer.initTexture(t);
  for (const t of [orto, mask, farPhoto, yards]) t.image.close();
  // The card has lost what is no longer kept here.
  view.addEventListener('webglcontextrestored', () => location.reload());
}
// Pictures taken by the scripts start with #skip and want every scan; a rider sees them come during the flight.
if (quick) await scansReady(); else calmScans();
let last = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (navigation.open || play.paused) return;
  if (play.inside) { play.draw(dt); return; }
  debug?.begin(now); frame(dt); debug?.end();
});
loaded(!zone);
performance.mark('ride:loaded');
$('#loading').classList.add('gone');
if (new URLSearchParams(location.search).has('debug')) debugging('toggle');
if (import.meta.env.DEV || import.meta.env.VITE_RIDE_CHECK === '1') window.game = { get driving() { return driving; }, get car() { return car; }, get knocks() { return knocks; }, updateAudio, folk: folkStats, play, signals, sight, shade, relief, paving, finisher, scene, city, settle, places: PLACES, cars, crowd, traffic, trains, station, railwayPlan, zone, change, me, fly, look, keys, go: (i) => go(PLACES[i]), put, blocks, ground, camera, renderer, third: (on) => { third = on; } };
