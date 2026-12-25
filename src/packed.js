import * as THREE from 'three';
import { assemble, faces } from './fronts/core.js';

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
