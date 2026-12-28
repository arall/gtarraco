import * as THREE from 'three';
import { Front, Letters, Yard, buildFront, loadParts, seedOf } from './core.js';
import { createMaterials } from './materials.js';
import { scansReady } from '../city/surfaces.js';

// ?wall=NAME&view=front|street|close&w=..&h=..&far  (far: the version for a distance; mid: the one between)
const q = new URLSearchParams(location.search), W = +(q.get('w') || 1000), H = +(q.get('h') || 1000), view = q.get('view') || 'front';
try {
  const spec = await (await fetch(q.get('spec') || `/local/fronts/${q.get('wall')}.json`)).json();
  if (!spec.zone) try { const h = await (await fetch('/local/plates/houses.json')).json(); spec.zone = Object.values(h).find((v) => v.walls.some((w) => w.wall === q.get('wall')))?.zone; } catch { /* no plates here */ }
  if (q.has('zone')) spec.zone = q.get('zone');
  await loadParts();
  const len = +(q.get('len') || Math.max(...spec.sections.map((s) => s.x1))), top = Math.max(...spec.sections.map((s) => s.top)) + 1.5;
  const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('#c'), antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fb4c4);
  const sun = new THREE.DirectionalLight(0xffecd0, 3.6); sun.position.set(-14, 26, 22); sun.castShadow = true; sun.shadow.mapSize.setScalar(4096);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 30, bottom: -26, far: 90 }); sun.shadow.normalBias = 0.03; sun.target.position.set(len / 2, 6, 0);
  scene.add(sun, sun.target, new THREE.HemisphereLight(0xc4d4e8, 0xb39c7c, 2.3));
  const env = new THREE.Scene(); env.background = new THREE.Color(0x9fb4c4);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(env).texture; scene.environmentIntensity = 0.35;
  const yard = new Yard(), f = new Front(yard, [0, 0], [len, 0], 0, !q.has('far'), seedOf(spec.wall), q.has('mid'));
  buildFront(f, spec);
  scene.add(yard.build(await createMaterials(), new Letters()));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 40).rotateX(-Math.PI / 2).translate(0, -0.02, 20), new THREE.MeshLambertMaterial({ color: 0x9a9388 })); floor.receiveShadow = true; scene.add(floor);
  let camera;
  if (view === 'front') {   // the same crop as the plates: 0.4 m under the pavement to 1.5 m over the top
    camera = new THREE.OrthographicCamera(0, len, +(q.get('top') || top), -0.4, 0.1, 100); camera.position.set(0, 0, 40);
  } else {
    camera = new THREE.PerspectiveCamera(view === 'close' ? 50 : 62, W / H, 0.05, 200);
    const cx = +(q.get('cx') || -2), ch = +(q.get('ch') || 1.7), co = +(q.get('co') || 8);
    camera.position.set(cx, ch, co); camera.lookAt(+(q.get('tx') || len * 0.5), +(q.get('th') || Math.min(8, top * 0.42)), 0);
  }
  await scansReady();
  renderer.render(scene, camera);
  window.done = { triangles: renderer.info.render.triangles, solid: yard.parts.solid.layer.length / 3 };
} catch (e) { console.error(e.message); window.done = { error: e.message }; }
