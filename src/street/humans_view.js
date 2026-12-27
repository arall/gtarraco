import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { human } from './human.js';

// humans.html : the people of public/people/humans/. ?who=boada,player,passer&v=1.3&yaw=20&away=4&up=1.5&aim=1&fov=30&open=1&smile=1&talk&still=2 (seconds)
const ask = new URLSearchParams(location.search), num = (k, d) => +(ask.get(k) ?? d), names = (ask.get('who') || 'boada,player,passer').split(',');
const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('#view'), antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(num('fov', 30), 1, 0.05, 100);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; scene.background = new THREE.Color(0xb9cad6);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35;
const light = new THREE.DirectionalLight(0xfff1de, 3.2); light.position.set(3, 4, -5); light.castShadow = true; light.shadow.mapSize.setScalar(4096); light.shadow.normalBias = 0.006; Object.assign(light.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9a9184, roughness: 0.95 })); floor.receiveShadow = true; scene.add(light, new THREE.HemisphereLight(0xbccfe6, 0xb8a68c, 1.1), floor);
const all = await Promise.all(names.map((n) => human(n, { rhythm: 0.4, old: n === 'boada' ? 0.8 : 0 }))); all.forEach((h, i) => { h.group.position.x = ((names.length - 1) / 2 - i) * num('gap', 0.95); scene.add(h.group); });
const yaw = num('yaw', 0) * Math.PI / 180, away = num('away', 6), controls = new OrbitControls(camera, renderer.domElement); controls.target.set(0, num('aim', 0.9), 0); camera.position.set(Math.sin(yaw) * away, num('up', 1.3), -Math.cos(yaw) * away); controls.update();
const size = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', size); size();
const want = Object.fromEntries(['open', 'wide', 'round', 'press', 'smile', 'blink', 'brows'].map((k) => [k, num(k, 0)])), step = (dt) => { for (const h of all) { h.move(num('v', 0), dt); if (ask.has('talk')) h.talk(true); h.face(want, dt); } };
if (ask.has('still')) { for (let i = 0; i < num('still', 2) * 60; i++) step(1 / 60); renderer.render(scene, camera); window.ready = true; } else renderer.setAnimationLoop(() => { step(1 / 60); renderer.render(scene, camera); window.ready = true; });
