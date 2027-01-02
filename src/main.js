import * as THREE from 'three';
import { Ground, makeFar, makeKerbs, makeLines, makeSea, makeSky, makeTerrain } from './city/ground.js';
import { makeBuildings, makeWalls } from './city/buildings.js';
import { claustreWall } from './yards/claustre_wall.js';
import { latticeGate } from './yards/lattice_gate.js';
import { palmaGate } from './yards/palma_gate.js';
import { ruinFence } from './yards/ruin_fence.js';
import { schoolLotFence } from './yards/school_lot_fence.js';
import { stoneEnclosure } from './yards/stone_enclosure.js';
import { residenceRear } from './yards/residence_rear.js';
import { loadFacades } from './city/facades.js';
import { Relief } from './city/relief.js';
import { calmScans, fetchScans, houseMaterial, scansReady, stack } from './city/surfaces.js';
import { renewSheets, sheetsReady } from './city/sheets.js';
import { makeFurniture } from './city/furniture.js';
import { Finisher } from './engine/finish.js';
import { makeTrees } from './city/trees.js';
import { makePaving } from './city/paving.js';
import { bury, surveyed } from './city/hidden.js';
import { marketCut, marketRamp } from './landmarks/market_ramp.js';
import pavingNames from './city/pavings.json';
import { makeMonuments, tidySquares } from './landmarks/monuments.js';
import { makeLandmarks } from './landmarks/index.js';
import { Placed, within } from './landmarks/placed.js';
import { beginCathedral, levelSteps } from './landmarks/cathedral.js';
import { prepareAugust } from './landmarks/august.js';
import { loadPrim, preparePrim } from './landmarks/prim.js';
import { clearCircus, digCircus } from './landmarks/circus_head.js';
import { CATHEDRAL, porches } from './city/seu.js';
import { loadAmphitheatre, own, prepare } from './landmarks/amphitheatre.js';
import { createMaterials } from './fronts/materials.js';
import { porchFloors } from './fronts/floors.js';
import { loadBalco, ownThings, prepareBalco } from './landmarks/balco.js';
import { loadFerrers, prepareFerrers } from './landmarks/ferrers.js';
import { loadPalmeres, palmeresThings, preparePalmeres } from './landmarks/palmeres.js';
import { Blocks } from './engine/blocks.js';
import { loadRailway, makeRailway, prepareRailway } from './city/railway.js';
import { Bike } from './street/bike.js';
import { setupAudio } from './audio/index.js';
import { coolers } from './audio/hum.js';
import { onLanguage, t as words } from './ui/i18n.js';
import { failed, loaded, loading } from './ui/progress.js';
import { ALL, Sight } from './engine/sight.js';
import { zoneOf } from './engine/zone.js';
import { Shade } from './engine/shade.js';
import { turns } from './engine/turns.js';
import { askFor, askMissing, canWait, compileAhead, compiled, preparePaving } from './engine/shaders.js';
import { phone, shed } from './engine/lean.js';
import { packScans } from './city/packed_scans.js';
import { packPictures, packsPictures, picture } from './engine/pictures.js';
import { InkUploads } from './engine/ink_uploads.js';
import { fetchModel } from './engine/packed_model.js';
import { beginCars, loadCars } from './street/cars.js';
import { samples } from './street/door.js';
import { Crowd, loadWalks } from './street/crowd.js';
import { Traffic, loadRoads } from './street/traffic.js';
import { Trains, loadTimes } from './street/trains.js';
import { Timetable } from './street/timetable.js';
import { loadGroundKinds } from './city/ground_kinds.js';
import { STATION, makeStation, stationWalks } from './landmarks/station.js';
import { BRIDGE } from './landmarks/seafront.js';
import { contacts } from './street/contact.js';
import { Birds } from './street/birds.js';
import { Litter } from './city/litter.js';
import { makeFps } from './ui/fps.js';
import { Signals, loadSignals } from './street/signals.js';
import { loadPeople } from './street/walker.js';
import { makePlayer } from './play/wardrobe.js';
import { folkStats, loadFolk, throng } from './street/folk.js';
import { setupCamera } from './player/camera.js';
import { setupControls } from './player/controls.js';
import { setupMoving } from './player/moving.js';
import { PLACES } from './player/places.js';
import { setupPlacing } from './player/placing.js';
import { playerState } from './player/state.js';
import { setupHud } from './ui/hud.js';
import { makeTitle } from './ui/title.js';
import { setupPlay } from './play/index.js';
import { onOption, options, tools } from './play/options.js';
import { lastPlace } from './play/state.js';
import { haze } from './engine/haze.js';

const $ = (s) => document.querySelector(s);
const quick = location.hash.includes('skip') || new URLSearchParams(location.search).has('at');
haze();

const temporal = new URLSearchParams(location.search).get('aa') === 'taa';   // cheaper, but what stands still trembles a little
const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, phone ? 1.25 : 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.debug.checkShaderErrors = import.meta.env.DEV;   // asking for the log of a shader holds up the page, at the first use of each

if (!phone && new URLSearchParams(location.search).get('scans') !== 'jpg') packScans(renderer);
if (!phone && new URLSearchParams(location.search).get('pictures') !== 'plain') packPictures(renderer);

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

/** A picture of the whole ground: packed for the card, or as it is. */
const groundPicture = (name, how) => (packsPictures() ? picture(base + name, how) : texture(base + name, limit));

await loading('files');
const mapOnly = import.meta.env.DEV && new URLSearchParams(location.search).has('maponly');
const cathedralBegun = beginCathedral(), carsBegun = mapOnly ? null : beginCars();
carsBegun?.catch(() => {});   // said where it is waited for
const facades = loadFacades();
const SOIL = ['asphalt', 'plaster', 'earth'];
const [city, heights, houseHeights, farHeights, mask, orto, farPhoto, street, steps, soil, soilBumps, things, noTrees, yards,
  photos, arena, circusGround, balcoPlan, palmeresPlan, ferrersPlan, primPlan, surveys, [walls, wallsPlan],
  cathedralData, monumentData, wardrobe, walks, roads, lights, railwayPlan, times, groundKinds] = await Promise.all([
  facades.then(p => p?.city ?? file('city.json', 'json')), file('ground.bin', 'arrayBuffer'), file('ground_houses.bin', 'arrayBuffer'), file('far.bin', 'arrayBuffer'),
  groundPicture('ground.webp', { small: [2500, 1900] }), groundPicture('orto.jpg', { srgb: true, small: [2048] }), groundPicture('far.jpg', { srgb: true }),
  file('street.json', 'json'), file('step.webp', 'blob').then((b) => createImageBitmap(b, { colorSpaceConversion: 'none' })), stack(SOIL, 'c'), stack(SOIL, 'n'), file('furniture.json', 'json'), file('no_trees.json', 'json'), groundPicture('yards_ground.webp'),
  facades, loadAmphitheatre(base), file('circus.json', 'json'), loadBalco(), loadPalmeres(), loadFerrers(), loadPrim(),
  Promise.all(pavingNames.map(n => file(`ground/${n}.json`, 'json'))),
  location.search.includes('nowalls') ? [] : import('./landmarks/walls.js').then(async m => [m, await m.loadWalls()]).catch(e => (console.error('no Roman walls', e), [])),
  // Start the large static downloads before geometry construction occupies the main thread.
  fetchModel(base + 'cathedral.bin'), fetchModel(base + 'monuments.bin'), mapOnly ? null : loadPeople(false), mapOnly ? null : loadWalks(), mapOnly ? null : loadRoads(), loadSignals(), loadRailway(), loadTimes(), mapOnly ? null : loadGroundKinds(),
]).catch((e) => { failed('failed'); throw e; });
fetchScans();
// ?at= builds only what is near one spot: src/engine/zone.js
const zone = zoneOf(city, PLACES), START = zone?.place ?? lastPlace() ?? PLACES[1];
if (zone) for (const b of city.buildings) { const [xs, zs] = [0, 1].map((k) => b.r[0].filter((_, i) => i % 2 === k)); if (!zone.meets(Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs))) b.gone = 1; }
orto.colorSpace = farPhoto.colorSpace = THREE.SRGBColorSpace;
// Bitmaps keep their first row on top: meshes with v pointing up need it turned over.
const turned = (t) => { const c = t.isCompressedTexture ? t : t.clone(); c.repeat.y = -1; c.offset.y = 1; c.needsUpdate = true; return c; };
const roofPhoto = orto.isCompressedTexture ? orto : turned(orto), packed = [mask, orto, farPhoto, yards].filter((t) => t.isCompressedTexture);

await loading('ground');
const ground = new Ground(city.grid, heights);
ground.houses(houseHeights);
ground.raise(steps); ground.kinds = groundKinds;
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
const fullDesktop = !phone && !zone && !mapOnly;
const stopPreparing = fullDesktop ? preparePaving(renderer, scene, camera, paving.userData.materials) : null;
if (!fullDesktop && canWait(renderer)) askFor(renderer, scene, camera, paving.userData.materials);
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
for (const { areas } of surveys) for (const a of areas ?? []) if (['lawn', 'ivy', 'earth', 'gravel'].includes(a.k)) ground.soften(a.p);
trees.name = 'trees';
const skip = new Set([CATHEDRAL, STATION]);
const citySites = makeLandmarks(city, ground, blocks, skip, zone);
scene.add(citySites);
for (const b of city.buildings) if (own(b.id)) skip.add(b.id);
await loading('houses');
ground.plain = true;   // the houses by the great steps were measured from the old ground
const relief = photos?.relief && new Relief(photos.relief, import.meta.env.BASE_URL + 'local/relief/');
if (relief) relief.fronts.ground = ground;
const materials = async () => relief?.fronts?.materials ?? await createMaterials();
const buildings = makeBuildings(city, ground, roofPhoto, blocks, skip, photos, relief);
const stone = await houseMaterial();
if (relief) {
  const porch = (!zone || zone.meets(242, 292, -262, -208)) && porches(city, ground, blocks, stone, relief);
  if (porch) { porch.name = 'porch'; scene.add(porch); }
  await loading('fronts');
  scene.add(await relief.build());
  if (fullDesktop) relief.fronts.letters.uploads = new InkUploads(renderer, relief.fronts.letters.map);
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
if (!zone || zone.meets(90, 92, -80, -76)) yardWalls.add(await palmaGate(ground, blocks));
if (!zone || zone.meets(-503, -496, -59, -56)) yardWalls.add(schoolLotFence(ground, blocks));
if (!zone || zone.meets(-425, -375, 400, 450)) yardWalls.add(stoneEnclosure(ground, blocks));
if (!zone || zone.meets(-474, -445, -163, -143)) yardWalls.add(residenceRear(ground));
if (!zone || zone.meets(225, 239, -323, -306)) yardWalls.add(claustreWall(ground, blocks));
scene.add(makeSky(sun), terrain, makeFar(city.far, farHeights, turned(farPhoto), ground), makeSea(ground, sun), buildings, yardWalls, trees);

const placed = new Placed({ scene, zone, city, ground, blocks, terrain, relief, base, arena, balcoPlan, palmeresPlan, ferrersPlan, primPlan, walls, wallsPlan, cathedralData, cathedralBegun, materials });
await placed.raise('amphitheatre');

for (const [x, z, h] of city.trees) {
  const r = 0.12 + h * 0.008, top = ground.at(x, z) + 3;
  blocks.add([x - r, z - r], [x + r, z + r], top);
  blocks.add([x - r, z + r], [x + r, z - r], top);
}

await placed.raise('circus', 'cathedral', 'balco');
const rails = !zone || railwayPlan.tracks.some((t) => t.near(START.x, START.z).d < zone.r), railway = await within(zone, rails ? null : [1e6, 1e6, 0, 0], () => makeRailway(railwayPlan, ground, blocks));
const trains = mapOnly ? null : new Trains(railwayPlan, times);
const timetable = trains?.table ?? new Timetable(railwayPlan.routes, times);
const previewTime = mapOnly ? timetable.start() : 0;
scene.add(railway); if (trains) trains.group.visible = rails;
await placed.raise('palmeres', 'ferrers', 'oldWalls', 'font', 'coques', 'august', 'unio', 'prim', 'santJoan');
const { circus, cathedral, balco } = placed.all;

const furniture = makeFurniture(paving.userData.shift([...ownThings(balcoPlan, allThings), ...palmeresThings()]), ground, blocks);
scene.add(furniture);
const monuments = await makeMonuments(ground, blocks, monumentData);
scene.add(monuments);
// The fine bronze and the lettering of the trains first come in sight halfway down the Rambla.
let approach;
if (!phone && !zone && !mapOnly) {
  if (monuments.userData.carving) renderer.initTexture(monuments.userData.carving);
  if (trains) renderer.initTexture(trains.words.map);
  approach = balco.userData.approach?.(renderer);
}
performance.mark('ride:streets');

// The stretches whose ground is the real one: the old one stays out of them.
const whole = new URLSearchParams(location.search).get('old') === 'ground', unseen = whole ? null : surveyed(laid);   // ?old=ground builds the hidden ground too, to compare
const [oldKerbs, oldLines] = [makeKerbs(street, ground, terrain.userData.material, unseen), makeLines(city, ground, street, unseen)];
if (!whole) bury(terrain, ground);
paving.userData.clear(terrain, true);
for (const old of [oldKerbs, oldLines, ...trees.userData.pits]) paving.userData.clear(old);
terrain.name = 'terrain'; oldKerbs.name = 'old kerbs'; oldLines.name = 'old paint';   // told apart by scripts/checks/scene_census.mjs
scene.add(paving, oldKerbs, oldLines);
const ramp = nearRamp && marketRamp(ground, blocks);
if (ramp) scene.add(ramp);
/** The floor on the outer hand of a coping, where the pavement is: who stands there is stopped by it. */
const outside = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, n = Math.ceil(l * 2); let high = -Infinity; for (let i = 0; i <= n; i++) for (const o of [0.28, 0.5]) high = Math.max(high, ground.top(a[0] + dx * i / n + dz / l * o, a[1] + dz * i / n - dx / l * o)); return high; };
for (const p of paving.userData.walls) p.slice(1).forEach((q, i) => blocks.add(p[i], q, Math.max(ground.at(...q) + 0.5, outside(p[i], q) + 0.35)));
for (const [x, z] of paving.userData.cubes) for (const e of [0.2, -0.2]) blocks.add([x - 0.2, z - e], [x + 0.2, z + e], ground.at(x, z) + 0.65);
await Promise.all([trees.userData.grown, buildings.userData.stand, paving.userData.ready]);
relief?.fronts.fades.prepare(renderer, scene, camera, relief.worn);
compileAhead(renderer, scene, camera, scene);

const station = await within(zone, [-286, 36, 456, 718], async () => makeStation(railwayPlan, timetable, ground, blocks, await materials(), balco.getObjectByName('shore')));
const { under } = railwayPlan;   // the way under the tracks: who is in it has `me.low`
scene.add(station); if (!mapOnly) stationWalks(walks, railwayPlan, ground, BRIDGE);
performance.mark('ride:actors');
if (!mapOnly) await loadFolk(renderer, { copies: +new URLSearchParams(location.search).get('wardrobe') || 1, ...(phone && { cloth: 256, skin: 0.5 }) });
const bike = new Bike(), cars = mapOnly ? null : await loadCars(ground, blocks, carsBegun), crowd = mapOnly ? null : new Crowd(ground, blocks, wardrobe, walks);
// ?notraffic leaves the moving cars out.
const traffic = mapOnly || location.search.includes('notraffic') ? null : new Traffic(ground, cars, roads);
if (traffic) { traffic.meet(crowd, street.crossings); crowd.traffic = traffic; }
const signals = new Signals(lights, ground, blocks);
scene.add(signals.group);
furniture.userData.hang();
if (crowd) crowd.seats = [...furniture.userData.seats, ...station.userData.seats];
const walker = mapOnly ? null : makePlayer();
// All that moves: its shadows are drawn every frame. `mine` is what the player moves.
bike.group.visible = false;
const actors = new THREE.Group(), mine = new THREE.Group();
if (!mapOnly) {
  mine.add(bike.group, walker.group); actors.add(mine, cars.loose, crowd.group, throng(), trains.group);
  if (traffic) { traffic.group.name = 'traffic'; traffic.rows.name('wheels of traffic'); actors.add(traffic.group); }
  cars.group.name = 'parked cars'; cars.rows.name('wheels of parked cars');
  scene.add(cars.group);
}
scene.add(actors);
const birds = mapOnly ? null : new Birds(scene, ground, blocks, (...q) => my.sound?.bird(...q)), litter = mapOnly ? null : new Litter(city.trees, ground, blocks);
if (litter) scene.add(litter.mesh);
/** What may put birds to flight: the player, and cars that move. */
function frights() {
  const out = play.transit?.trip?.car || fly.on ? [] : [[me.x, me.z, Math.abs(me.v), { foot: 0.25, bike: 0.7, car: 2 }[me.mode]]];
  for (const c of traffic?.all ?? []) if (c.lane && Math.abs(c.v) > 0.5 && Math.hypot(c.x - me.x, c.z - me.z) < 90) out.push([c.x, c.z, Math.abs(c.v), 1.6]);
  return out;
}
const groundContacts = mapOnly ? null : contacts(scene, cars, traffic, crowd);

// Nothing but the bike and the camera moves: all places are worked out once.
scene.updateMatrixWorld(true);
performance.mark('ride:visibility');
compileAhead(renderer, scene, camera, scene);   // people, cars and the station have come since
if (traffic) compileAhead(renderer, scene, camera, samples(Object.values(cars.kinds)[0], cars.round));
scene.matrixWorldAutoUpdate = false;
const sight = new Sight(scene);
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
$('#view').addEventListener('webglcontextrestored', () => { for (const t of packed) t.userData.renew().catch((e) => console.error('ground', e.message)); finisher.timer?.renew(); shade.renew(); renewSheets(); relief?.renew(renderer, scene, camera); });
trains?.shadows();
if (cars) cars.changed = () => shade.soon();
if (relief) relief.changed = relief.fronts.changed = (come, gone, distant) => { if (gone) sight.drop(gone); if (come) { sight.add(come); shed(come, false); if (!distant) shade.soon(); } };

// ---------------------------------------------------------------- the player: src/player/
const my = playerState({ scene, camera, renderer, city, ground, blocks, zone, roads, mapOnly, cars, traffic, trains, crowd, under, bike, walker, mine, shade, reflectStreet, debugging }, quick);
setupPlacing(my); setupMoving(my); setupCamera(my);
const { me, keys, look, touch, fly, ahead, back, put, go, offer, change, board, settle, reach, garage, ride, walk, drive, soar, pose, film } = my;
const clock = { get minute() { return timetable.minute(trains?.time ?? previewTime); }, set minute(m) { if (trains) trains.time = Math.max(0, Math.min(timetable.day, timetable.second(m))); } };
/** Until the fronts round the player stand, 6 seconds at most. What is farther away comes while one looks. */
async function arrived() {
  const begun = performance.now(), frame = () => new Promise((r) => setTimeout(() => requestAnimationFrame(r)));
  for (let n = 0; n < 15 || (relief?.fronts.lacks(me.x, me.z, 30) && performance.now() - begun < 6000); n++) await frame();
}
const play = my.play = await setupPlay({ renderer, scene, city, ground, blocks, me, keys, clock, settle, arrived, reach, offer, change, zone, traffic, crowd, cars, garage, board, heard: (...q) => my.sound?.knock(...q), walker, street: () => $('#street').textContent });
setupHud(my);
const { hud, navigation } = my;
const finisher = my.finisher = new Finisher(renderer, scene, camera, temporal, temporal ? 1.25 : 1.5);
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  finisher.quality = options.picture;
  finisher.resize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = options.fov + (camera.aspect < 1 ? 14 : 0);
  camera.updateProjectionMatrix();
}
setupControls(my);
// Whoever asks for something in the address wants the town, not the main menu.
const title = quick || mapOnly || ['bike', 'plaza', 'play'].some((k) => new URLSearchParams(location.search).has(k)) ? null
  : makeTitle(play, () => { my.waiting = false; my.arriving = false; my.intro = 1; });
if (title) { my.waiting = true; my.intro = 1; }
addEventListener('resize', () => { resize(); if (play.paused || title?.still) finisher.render(); });
resize();
go(START);
onOption(() => { document.body.classList.toggle('tools', tools()); if (play.paused) { resize(); finisher.render(); } });

const updateAudio = my.sound = setupAudio();
if (traffic) traffic.warns = (c, kind, how) => { updateAudio.horn(c, how); play.cries?.driver(c, kind, how.level); };
if (relief) updateAudio.coolers = coolers(relief.fronts.all);
play.reflect = reflectStreet; play.sound = updateAudio; play.volume = updateAudio.volume; play.speaker = updateAudio.radio; play.cry = updateAudio.cry;
{ const b = document.createElement('button'), label = () => b.setAttribute('aria-label', b.title = words('menu')); b.id = 'pages'; b.textContent = '☰'; b.onclick = () => { b.blur(); play.menu(); }; label(); onLanguage(label); $('#menu').append(b); }
const heading = new THREE.Vector3();
finisher.before = (fresh) => { sight.update(camera); shade.update(me, heading, fresh); };
function frame(dt) {
  turns.next();
  if (!my.arriving && (touch.on || ahead())) my.intro = 1;
  if (fly.on) soar(dt); else if (!my.waiting && my.intro >= 1 && !play.transit?.trip && !play.calls?.riding) ({ bike: ride, foot: walk, car: drive })[me.mode](dt);
  if (my.driving && me.mode !== 'car') my.driving.rest(dt);
  pose(dt);
  walker?.group.updateMatrixWorld(true);
  my.knocks?.update(dt, me.mode === 'car' && !fly.on ? my.car : null, my.driving, camera);
  const player = { x: me.x, z: me.z, y: me.y, yaw: me.yaw, v: fly.on ? 0 : me.v, ...{ bike: { long: 0.9, wide: 0.35 }, foot: { long: 0.25, wide: 0.3 }, car: { long: (my.car?.kind.L ?? 4) / 2, wide: (my.car?.kind.W ?? 2) / 2, strikes: !fly.on } }[me.mode] };
  play.before(dt, player, camera, fly.on);
  crowd?.update(dt, player, camera);
  if (traffic) {
    const still = cars.all.filter((c) => c.left).map((c) => ({ x: c.x, z: c.z, yaw: c.yaw, v: 0, long: cars.kinds[c.name].L / 2, wide: cars.kinds[c.name].W / 2 }));
    if (me.mode !== 'bike' && bike.group.visible) still.push({ x: bike.group.position.x, z: bike.group.position.z, yaw: bike.group.rotation.y, v: 0, long: 0.9, wide: 0.3 });
    traffic.update(dt, [fly.on || play.transit?.trip?.car || play.calls?.riding ? { ...player, long: -9, wide: -9 } : player, ...still], [...crowd.all.filter((o) => o.walker.group.visible), ...play.agents], camera);
    play.calls?.update(dt,camera);
    play.transit?.follow();
  }
  trains?.update(dt, camera); station.userData.update(trains?.time ?? previewTime); railway.userData.update(camera);
  cars?.update(me.x, me.z);
  film(dt);
  birds?.update(dt, frights(), crowd?.all ?? [], camera); litter?.update(camera.position, me.y);
  groundContacts?.(camera, fly.on ? null : my.car, fly.on && me.mode === 'bike' ? null : bike, fly.on ? null : walker, cars.raised, birds);
  buildings.userData.update(camera);
  photos?.update(me.x, me.z, renderer);
  trees.userData.update(camera);
  yardWalls.userData.update?.(camera);
  furniture.userData.update(camera);
  signals.update(traffic ? traffic.time : signals.time + dt, camera);
  monuments.userData.update(camera);
  paving.userData.update(camera);
  if (placed.update(camera)) shade.soon();
  if (approach && !approach(camera.position)) approach = null;
  camera.getWorldDirection(heading);
  updateAudio.alarm = play.siren; updateAudio.rotor = play.rotor;
  if (!mapOnly) updateAudio(me, fly, heading, ahead(), back(), trains, my.driving, traffic?.all, blocks, crowd?.all);
  if (relief && !relief.update(me.x, me.z)) relief.reflect(renderer, scene, me.x, me.y, me.z);
  if (!my.waiting) play.update(dt, fly.on);
  finisher.render(false);
  hud();
}

/** What the ride costs, and to whom: src/engine/debug.js, fetched when first asked for. */
let debug = null, debugAsked = null;
async function debugging(act) {
  const landmarks = [citySites, scene.getObjectByName('porch'), ...Object.values(placed.all), ramp, monuments], updates = (kind, ...list) => list.map((o) => [o?.userData, 'update', kind]);
  debugAsked ??= import('./engine/debug.js').then(({ Debug }) => {
    debug = new Debug({ renderer, scene, camera, light, relief, finisher, sight, shade, me, street: { traffic, crowd, agents: () => play.agents },
      roots: [[paving, 'paving'], [buildings, 'houses'], [yardWalls, 'houses'], [photos?.group, 'houses'], [relief?.group, 'fronts'], ...landmarks.map((o) => [o, 'landmarks']), [trees, 'trees'], [furniture, 'furniture'], [signals.group, 'furniture'],
        [crowd?.group, 'people'], [mapOnly ? null : throng(), 'people'], [cars?.group, 'cars'], [cars?.loose, 'cars'], [traffic?.group, 'cars'], [trains?.group, 'rail'], [railway, 'rail'], [station, 'rail'], [mine, 'player']],
      work: [[crowd, 'update', 'people'], [traffic, 'update', 'cars'], [cars, 'update', 'cars'], [trains, 'update', 'rail'], ...updates('rail', station, railway), ...updates('houses', buildings), [photos, 'update', 'houses'], ...updates('trees', trees),
        ...updates('furniture', furniture), [signals, 'update', 'furniture'], ...updates('paving', paving), ...updates('landmarks', ...landmarks), [relief, 'update', 'fronts'], [relief, 'reflect', 'fronts'], [sight, 'update', 'sight'], [shade, 'update', 'shadows'], [finisher, 'render', 'drawing']] });
  });
  await debugAsked; return act ? debug[act]() : debug;
}
onOption(() => { if (!tools() && debug?.open) { debug.toggle(); if (play.paused) finisher.render(); } });   // without the tools no key would close it

// What is drawn for the first time is slow: the mirrors of the panes and the parts of the cathedral are drawn once before the ride.
performance.mark('ride:fronts');
await relief?.fronts.ready();
stopPreparing?.();
await Promise.all([sheetsReady(), ...packed.map((t) => t.userData.ready)]);
performance.mark('ride:draw');
frame(0);
// The first picture uses only a few paving materials. Prepare the rest while the mirrors and scans are still loading.
if (fullDesktop && canWait(renderer)) askMissing(renderer, scene, camera, paving.userData.materials);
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
  relief?.fronts.fades.prepare(renderer, scene, camera, relief.worn);
}
if (phone) {
  for (const t of [orto, roofPhoto, mask, farPhoto, yards]) renderer.initTexture(t);
  for (const t of [orto, mask, farPhoto, yards]) t.image.close();
  // The card has lost what is no longer kept here.
  $('#view').addEventListener('webglcontextrestored', () => location.reload());
}
// Pictures taken by the scripts start with #skip and want every scan; a rider sees them come during the flight.
if (quick) await scansReady(); else calmScans();
// Cars with a cabin come once the town stands: nobody drives before.
cars?.fetchFine(async (some, worn) => { compileAhead(renderer, scene, camera, some); for (let i = 0; i < 100 && !worn.every((m) => compiled(renderer, m)); i++) await new Promise((done) => setTimeout(done, 30)); });
const fps = makeFps();
let last = performance.now();
renderer.setAnimationLoop((now) => {
  fps(now);
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));   // the first picture may bear a time before `last`
  last = now;
  if (play.paused || title?.still) return;
  if (play.inside) { play.draw(dt); return; }
  debug?.begin(now); frame(dt); debug?.end();
});
loaded(!zone);
performance.mark('ride:loaded');
$('#loading').classList.add('gone');
title?.open();
if (new URLSearchParams(location.search).has('debug')) debugging('toggle');
if (import.meta.env.DEV || import.meta.env.VITE_RIDE_CHECK === '1') window.game = { debugging, radar: () => navigation.follow(), get driving() { return my.driving; }, get car() { return my.car; }, get knocks() { return my.knocks; }, updateAudio, folk: folkStats, play, signals, sight, shade, relief, paving, finisher, scene, city, settle, places: PLACES, cars, crowd, traffic, trains, station, railwayPlan, zone, change: () => change(true), me, walker, birds, litter, fly, look, keys, go: (i) => go(PLACES[i]), put, blocks, ground, camera, renderer, third: (on) => { my.third = on; } };
