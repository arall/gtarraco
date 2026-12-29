import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Walker, loadPeople, someone } from './walker.js';
import { Person, loadFolk, throng } from './folk.js';
import { Helmets, agent } from '../play/forces.js';

// people.html : people as the wardrobe makes them. ?n=24&seed=1&v=1.3 (metres a second) &far&yaw=20&away=9&up=1.6&row=12&police=gut,mossos,arro,gei
const ask = new URLSearchParams(location.search), num = (k, d) => +(ask.get(k) ?? d), W = await loadPeople(), n = num('n', 24), row = num('row', 12);
const police = ask.get('police')?.split(',');
let seed = num('seed', 1) * 7919; const dice = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('#view'), antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 300);
renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; scene.background = new THREE.Color(0xb9cad6);
const light = new THREE.DirectionalLight(0xfff1de, 4); light.position.set(12, 16, -18); light.castShadow = true; light.shadow.mapSize.setScalar(4096); light.shadow.normalBias = 0.02; Object.assign(light.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9a9184, roughness: 0.95 })); floor.receiveShadow = true;
scene.add(light, new THREE.HemisphereLight(0xbccfe6, 0xb8a68c, 2.25), floor);
if (police) { await loadFolk(renderer); scene.add(throng()); }
const helmets = new Helmets(scene, 40), all = Array.from({ length: n }, (_, i) => { const w = police ? new Person(agent(police[i % police.length], dice)) : new Walker(someone(W, dice)); w.group.position.set((i % row - (Math.min(n, row) - 1) / 2) * 0.95, 0, (Math.floor(i / row) - (Math.ceil(n / row) - 1) / 2) * 2.2); w.detail(ask.has('far'), true, 4); w.phase = i * 1.3; for (let k = 0; k < 60; k++) w.move(num('v', 0), 0.02); scene.add(w.group); return w; });
const yaw = num('yaw', 20) * Math.PI / 180, away = num('away', 24), controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, num('aim', 0.9), 0); camera.position.set(Math.sin(yaw) * away, num('up', 2.4), -Math.cos(yaw) * away); controls.update();
const size = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', size); size();
renderer.setAnimationLoop(() => { if (!ask.has('still')) for (const w of all) w.move(num('v', 0), 1 / 60); if (police) { scene.updateMatrixWorld(); Person.write(); helmets.draw(all); } renderer.render(scene, camera); });
window.cars = { all, triangles: all[0].meshes.map((m) => m.geometry.index.count / 3) };
