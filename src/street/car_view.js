import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { kind, plate, steeringHub, wheel, wheelMaterial, wheels } from './car.js';
import { buildHelicopter } from '../play/helicopter.js';
import { lighterReady } from '../engine/lighter.js';
import { tightReady } from '../engine/tighten.js';
import { working } from './working.js';

await Promise.all([tightReady, lighterReady]);

// cars.html : the cars of the catalogue side by side, to look at them while describing. ?cars=a,b picks some, ?yaw=30&up=1.4&away=8 sets the eye. ?cars=none&heli=0 shows the helicopter so high.
const ask = new URLSearchParams(location.search), catalogue = Object.assign(...await Promise.all(['catalogue', 'service'].map(async (n) => (await fetch(`/cars/${n}.json`)).json())));
Object.assign(catalogue, working);
const names = (ask.get('cars') || Object.keys(catalogue).join()).split(',').filter((n) => catalogue[n]), across = +(ask.get('row') || Math.ceil(Math.sqrt(names.length)));
const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('#view'), antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 500);
renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
scene.background = new THREE.Color(0xb9cad6);
const light = new THREE.DirectionalLight(0xfff1de, 4); light.position.set(20, 16, -18); light.castShadow = true; light.shadow.mapSize.setScalar(4096); light.shadow.normalBias = 0.02;
Object.assign(light.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x77756f, roughness: 0.95 })); floor.receiveShadow = true;
scene.add(light, new THREE.HemisphereLight(0xbccfe6, 0xb8a68c, 2.25), floor);
const PAINTS = [0xf2f2ee, 0x8d9196, 0x16181b, 0xa01a1c, 0x27466f, 0xc4c7c9], round = wheelMaterial(), done = {};
names.forEach((n, i) => {
  let w1; const k = done[n] = kind(catalogue[n], +(ask.get('wide') || 1024)), g = new THREE.Group(), body = new THREE.Mesh(k.body, k.alone(plate(catalogue[n].years[0] + 1, (i * 0.37) % 1, (i * 0.61 + 0.123) % 1))); w1 = wheel(k.radius, k.rim);
  if (catalogue[n].look?.livery) body.material.color.set(0xffffff); else body.material.color.set(ask.get('paint') ? '#' + ask.get('paint') : PAINTS[i % PAINTS.length]);
  if (ask.has('far')) { body.geometry = k.levels[+ask.get('far') || 0]; w1 = wheels(k.rim)[1 + (+ask.get('far') || 0)].clone().scale(k.radius, k.radius, k.radius); }   // 0 near, 1 light, 2 far
  g.add(body);
  for (const q of [-1, 1]) for (const a of k.axles) {
    const w = new THREE.Mesh(w1, round), front = a === k.axles[0], hub = front ? steeringHub(k, q) : new THREE.Group();
    hub.position.set(q * k.track, k.radius, a - k.L / 2);
    if (front) hub.rotation.y = Number(ask.get('steer')) * Math.PI / 180;
    w.rotation.set(-q * Number(ask.get('rolled')) / k.radius, q < 0 ? Math.PI : 0, 0, 'YXZ');
    hub.add(w); g.add(hub);
  }
  g.traverse((m) => { m.castShadow = m.receiveShadow = true; });
  g.position.set((i % across - (Math.min(across, names.length) - 1) / 2) * 3.2, 0, (Math.floor(i / across) - (Math.ceil(names.length / across) - 1) / 2) * 6.5);
  scene.add(g);
});
if (ask.has('heli')) { const h = buildHelicopter(); h.position.y = +ask.get('heli'); scene.add(h); }
const yaw = +(ask.get('yaw') ?? 35) * Math.PI / 180, away = +(ask.get('away') || 9), controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.7, 0); camera.position.set(Math.sin(yaw) * away, +(ask.get('up') || 1.7), -Math.cos(yaw) * away); controls.update();
const size = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', size); size();
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });
window.cars = { done, triangles: Object.fromEntries(Object.entries(done).map(([n, k]) => [n, k.body.index.count / 3])) };
