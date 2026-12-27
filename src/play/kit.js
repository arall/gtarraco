import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** What insides are built from. Lengths are metres; the scans of the town (public/tex) lie on things by their size. */
const known = new Map(), loader = new THREE.TextureLoader();
const once = (key, make) => { if (!known.has(key)) known.set(key, make()); return known.get(key); };
export const M = (color, roughness = 0.8, metalness = 0) => once(`${color},${roughness},${metalness}`, () => new THREE.MeshStandardMaterial({ color, roughness, metalness }));
/** Paint over a scan. The scans are grey about one half, so the colour counts twice. */
export const T = (scan, color, metres, roughness = 0.8, bumps = 0.8, turn = 0) => once(`${scan},${color},${metres},${roughness},${turn}`, () => {
  const get = (part) => { const t = loader.load(`${import.meta.env.BASE_URL}tex/${scan}_${part}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(1 / metres); t.rotation = turn; t.anisotropy = 8; return t; };
  const m = new THREE.MeshStandardMaterial({ map: get('c'), roughness }); m.color.set(color).multiplyScalar(2);
  if (!scan.includes('/')) { m.normalMap = get('n'); m.normalScale.setScalar(bumps); } return m;
});
export const glass = (color, opacity = 1) => once(`glass${color},${opacity}`, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.06, clearcoat: 1, transparent: opacity < 1, opacity, depthWrite: opacity === 1 }));
export function painted(w, h, draw, roughness = 0.7) {
  const s = document.createElement('canvas'); s.width = w; s.height = h; draw(s.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(s); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness });
}
export const add = (to, g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
export function box(to, w, h, d, x, y, z, m) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  if (m.normalMap || m.userData.metres) for (let i = 0; i < 24; i++) { const f = i >> 2, [a, b] = f < 2 ? [d, h] : f < 4 ? [w, d] : [w, h]; uv.setXY(i, uv.getX(i) * a, uv.getY(i) * b); }
  return add(to, g, m, x, y, z);
}
export const rod = (to, r, h, x, y, z, m, r2 = r, n = 18) => add(to, new THREE.CylinderGeometry(r2, r, h, n), m, x, y, z);
/** A body turned about its axis: [radius, height] from below. */
export const turned = (to, pts, m, x = 0, y = 0, z = 0, n = 20) => add(to, new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), n), m, x, y, z);
export const pipe = (to, pts, r, m, closed = false, n = 60) => add(to, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), n, r, 8, closed), m);
export const slab = (to, outline, deep, m) => add(to, new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), { depth: deep, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 }), m);
export const group = (to, x = 0, y = 0, z = 0, turn = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = turn; to.add(g); return g; };

/** Joins all that never moves, by material: hundreds of small things become some dozens of draws. */
export function bake(room) {
  const { scene, things } = room, moving = new Set(Object.values(things)), heaps = new Map(), gone = [];
  scene.updateMatrixWorld(true);
  (function walk(o) { if (moving.has(o)) return; if (o.isMesh && !Array.isArray(o.material)) { const k = o.material.uuid + o.castShadow; if (!heaps.has(k)) heaps.set(k, []); heaps.get(k).push(o); gone.push(o); } o.children.forEach(walk); })(scene);
  for (const list of heaps.values()) {
    const parts = list.map((o) => { let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n); return g.applyMatrix4(o.matrixWorld); });
    const m = new THREE.Mesh(mergeGeometries(parts), list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = true; scene.add(m);
  }
  for (const o of gone) o.removeFromParent();
  return room;
}
