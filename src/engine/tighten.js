import * as THREE from 'three';
import { MeshoptEncoder } from 'meshoptimizer/encoder';

/** Wait for it before the first call. */
export const tightReady = MeshoptEncoder.ready;

/** Lists that every call fills again, up to KEEP points: what is made at each new tile is so much more to be collected while one rides. */
const KEEP = 1 << 16; let kept = null;   // at most 1 MiB for the three lists together
const lists = (n, slots) => {
  if (kept && kept.to.length >= n && kept.table.length >= slots) return kept;
  const made = { table: new Int32Array(slots), to: new Uint32Array(slots / 2), first: new Uint32Array(slots / 2) };
  if (n <= KEEP) kept = made;
  return made;
};
/** The number that each point gets when equal ones become one, and how many are left; null where a point is not whole words. `to` and `first` are good until the next call. */
function weld(attributes, n) {
  const words = [], wides = [];
  for (const { array: a } of attributes) { if (a.byteLength % (4 * n) || a.byteOffset % 4) return null; words.push(new Uint32Array(a.buffer, a.byteOffset, a.byteLength / 4)); wides.push(a.byteLength / 4 / n); }
  let slots = 16; while (slots < n * 2) slots *= 2;
  const { table, to, first } = lists(n, slots); let count = 0;
  table.fill(-1, 0, slots);
  for (let i = 0; i < n; i++) {
    let h = 17;
    for (let k = 0; k < words.length; k++) { const w = words[k], wide = wides[k]; for (let j = i * wide, end = j + wide; j < end; j++) h = Math.imul(h ^ w[j], 0x9e3779b1) ^ (h >>> 15); }
    for (h = (h ^ (h >>> 13)) & (slots - 1); ; h = (h + 1) & (slots - 1)) {
      const q = table[h];
      if (q < 0) { table[h] = count; first[count] = i; to[i] = count++; break; }
      const p = first[q]; let same = true;
      for (let k = 0; same && k < words.length; k++) { const w = words[k], wide = wides[k]; for (let j = 0; j < wide; j++) if (w[p * wide + j] !== w[i * wide + j]) { same = false; break; } }
      if (same) { to[i] = q; break; }
    }
  }
  return { to: to.subarray(0, n), first, count };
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
  const { to, first, count } = made, own = !!g.index, index = g.index ? Uint32Array.from(g.index.array, (i) => to[i]) : to;
  if (index.length % 3) return false;
  const [place, used] = MeshoptEncoder.reorderMesh(index, true, false);
  for (const [name, a] of Object.entries(g.attributes)) {
    const size = a.itemSize, from = a.array, out = new from.constructor(used * size);
    for (let i = 0; i < count; i++) { const t = place[i]; if (t !== 0xffffffff) for (let j = 0, p = first[i] * size, q = t * size; j < size; j++) out[q + j] = from[p + j]; }
    const b = new THREE.BufferAttribute(out, size, a.normalized); b.name = a.name; g.setAttribute(name, b);
  }
  g.setIndex(new THREE.BufferAttribute(used < 65536 ? new Uint16Array(index) : own ? index : index.slice(), 1));
  return true;
}
