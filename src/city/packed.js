import * as THREE from 'three';
import { assemble, faces } from '../fronts/core.js';
import { tighten } from '../engine/tighten.js';

/** For workers: measures what a yard has packed, so that nobody has to go through its points again. */
export function measure(packed) {
  for (const [kind, part] of Object.entries(packed.parts)) {
    const g = faces(part, kind);
    g.computeBoundingBox(); g.computeBoundingSphere();
    part.bounds = [g.boundingBox.min.toArray(), g.boundingBox.max.toArray(), g.boundingSphere.center.toArray(), g.boundingSphere.radius];
  }
  return packed;
}
/** What a worker hands over instead of copying. */
export const buffers = (packed) => Object.values(packed.parts).flatMap((p) => [p.index.buffer, ...Object.values(p.points).map((a) => a.buffer)]);

/** `assemble`, with the measures that `measure` took. */
export function raise(packed, materials, letters) {
  const g = assemble(packed, materials, letters), bounds = new Map(Object.values(packed.parts).map((p) => [p.points.position, p.bounds]));
  for (const { geometry } of g.children) {
    const b = bounds.get(geometry.attributes.position.array);
    if (!b) continue;
    geometry.boundingBox = new THREE.Box3(new THREE.Vector3(...b[0]), new THREE.Vector3(...b[1]));
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(...b[2]), b[3]);
  }
  return g;
}

/** Lists of points {name: [array, size]}, three a triangle, with their measures; equal points are kept once. Wait for `tightReady` before. */
export function measured(points) {
  const box = new THREE.Box3().setFromArray(points.position[0]), c = box.getCenter(new THREE.Vector3()), p = points.position[0];
  let far = 0;
  for (let i = 0; i < p.length; i += 3) far = Math.max(far, (p[i] - c.x) ** 2 + (p[i + 1] - c.y) ** 2 + (p[i + 2] - c.z) ** 2);
  const g = new THREE.BufferGeometry();
  for (const [k, [list, size]] of Object.entries(points)) g.setAttribute(k, new THREE.BufferAttribute(list, size));
  tighten(g);
  return { points: Object.fromEntries(Object.entries(g.attributes).map(([k, a]) => [k, [a.array, a.itemSize]])), index: g.index?.array, box: [box.min.toArray(), box.max.toArray(), c.toArray(), Math.sqrt(far)] };
}
export function shapeOf({ points, index, box }) {
  const g = new THREE.BufferGeometry();
  for (const [k, [list, size]] of Object.entries(points)) g.setAttribute(k, new THREE.BufferAttribute(list, size));
  if (index) g.setIndex(new THREE.BufferAttribute(index, 1));
  g.boundingBox = new THREE.Box3(new THREE.Vector3(...box[0]), new THREE.Vector3(...box[1])); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...box[2]), box[3]);
  return g;
}
export const listsOf = (tiles) => tiles.flatMap(({ points, index }) => [...Object.values(points).map(([list]) => list.buffer), ...(index ? [index.buffer] : [])]);
