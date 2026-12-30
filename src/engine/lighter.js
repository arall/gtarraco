import * as THREE from 'three';
import { MeshoptSimplifier as Simplifier } from 'meshoptimizer/simplifier';

/** Wait for it before the first call. */
export const lighterReady = Simplifier.ready;

/**
 * The same shape with fewer triangles, on the same points: only the list of corners is new, so it costs next to no memory. `triangles`: how many it may have,
 * `error`: metres that the surface may move at most; it stops at whichever comes first. `weights`: [name of an attribute, or one of its own that is not kept, how much a change of it counts, in metres].
 */
export function lighter(g, triangles, error, weights = [['normal', 0.05]]) {
  const { position } = g.attributes, n = position.count, lists = weights.map(([of, weight]) => [typeof of === 'string' ? g.attributes[of] : of, weight]), wide = lists.reduce((s, [a]) => s + a.itemSize, 0), all = new Float32Array(n * wide), each = [];
  let from = 0;
  for (const [a, weight] of lists) { for (let j = 0; j < a.itemSize; j++) { each.push(weight); for (let i = 0; i < n; i++) all[i * wide + from + j] = a.getComponent(i, j); } from += a.itemSize; }
  const [index] = Simplifier.simplifyWithAttributes(Uint32Array.from(g.index.array), position.array, 3, all, wide, each, null, triangles * 3, error, ['ErrorAbsolute', 'Prune']);
  const made = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(g.attributes)) made.setAttribute(name, a);
  made.setIndex(new THREE.BufferAttribute(n < 65536 ? Uint16Array.from(index) : index, 1)); return made;
}
