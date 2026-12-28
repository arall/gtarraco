import * as THREE from 'three';
import { MeshoptEncoder } from 'meshoptimizer/encoder';

/** Wait for it before the first call. */
export const tightReady = MeshoptEncoder.ready;

/** The number that each point gets when equal ones become one, and how many are left; null where a point is not whole words. */
function weld(lists, n) {
  const words = lists.map(({ array: a }) => (a.byteLength % (4 * n) || a.byteOffset % 4 ? null : [new Uint32Array(a.buffer, a.byteOffset, a.byteLength / 4), a.byteLength / 4 / n]));
  if (words.includes(null)) return null;
  let slots = 16; while (slots < n * 2) slots *= 2;
  const table = new Int32Array(slots).fill(-1), to = new Uint32Array(n), first = new Uint32Array(n); let count = 0;
  for (let i = 0; i < n; i++) {
    let h = 17;
    for (const [w, wide] of words) for (let j = i * wide, end = j + wide; j < end; j++) h = Math.imul(h ^ w[j], 0x9e3779b1) ^ (h >>> 15);
    for (h = (h ^ (h >>> 13)) & (slots - 1); ; h = (h + 1) & (slots - 1)) {
      const q = table[h];
      if (q < 0) { table[h] = count; first[count] = i; to[i] = count++; break; }
      const p = first[q]; let same = true;
      for (const [w, wide] of words) { for (let j = 0; j < wide; j++) if (w[p * wide + j] !== w[i * wide + j]) { same = false; break; } if (!same) break; }
      if (same) { to[i] = q; break; }
    }
  }
  return { to, first, count };
}

/**
 * Keeps equal points of a geometry once and puts its triangles in the order that the graphics card likes best; the picture stays the same.
 * Not for what is seen through (its order shows), nor where somebody counts on the place of a point. Gives back whether it did anything.
 */
export function tighten(g) {
  const lists = Object.values(g.attributes), n = g.attributes.position?.count;
  if (!n || g.groups.length || g.drawRange.start || g.drawRange.count !== Infinity || Object.keys(g.morphAttributes).length) return false;
  if (lists.some((a) => !a.isBufferAttribute || a.isInstancedBufferAttribute || !a.array || a.count !== n || a.usage !== THREE.StaticDrawUsage) || (g.index && !g.index.array)) return false;
  const made = weld(lists, n); if (!made) return false;
  const { to, first, count } = made, index = g.index ? Uint32Array.from(g.index.array, (i) => to[i]) : to;
  if (index.length % 3) return false;
  const [place, used] = MeshoptEncoder.reorderMesh(index, true, false);
  for (const [name, a] of Object.entries(g.attributes)) {
    const size = a.itemSize, from = a.array, out = new from.constructor(used * size);
    for (let i = 0; i < count; i++) { const t = place[i]; if (t !== 0xffffffff) for (let j = 0, p = first[i] * size, q = t * size; j < size; j++) out[q + j] = from[p + j]; }
    const b = new THREE.BufferAttribute(out, size, a.normalized); b.name = a.name; g.setAttribute(name, b);
  }
  g.setIndex(new THREE.BufferAttribute(used < 65536 ? Uint16Array.from(index) : index, 1));
  return true;
}
