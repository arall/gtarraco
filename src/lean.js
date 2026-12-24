import * as THREE from 'three';

/** A telephone closes a page that takes too much memory: there the pictures are smaller, and what the graphics card has is not kept twice. */
export const phone = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

function forget() { this.array = null; }

/** Directions in 8 bits and paint in 16; each list once, for several shapes may share it. */
const packed = new WeakMap();
function pack(name, a) {
  if (!(a.array instanceof Float32Array) || a.itemSize !== 3 || a.isInstancedBufferAttribute || !['normal', 'tint'].includes(name)) return a;
  if (packed.has(a)) return packed.get(a);
  const normal = name === 'normal', full = normal ? 127 : 65535, from = a.array, out = new (normal ? Int8Array : Uint16Array)(a.count * 4);
  let small = a;
  if (from.every((v) => v <= 1.0001 && v >= (normal ? -1.0001 : 0))) {
    for (let i = 0; i < a.count; i++) for (let j = 0; j < 3; j++) out[i * 4 + j] = Math.round(Math.max(-1, Math.min(1, from[i * 3 + j])) * full);
    if (!normal) for (let i = 3; i < out.length; i += 4) out[i] = full;
    small = new THREE.BufferAttribute(out, 4, true);
  }
  packed.set(a, small);
  return small;
}

/**
 * On a telephone the points under `root` are let go once they are on the card. Call it when nothing reads or changes them any more.
 * `index`: the lists of corners too; those of the far fronts change all the time.
 */
export function shed(root, index = true) {
  if (!phone) return;
  root.traverse(({ geometry: g }) => {
    if (!g) return;
    // three.js works these out from the points when it first needs them
    if (!g.boundingSphere) g.computeBoundingSphere();
    if (!g.boundingBox) g.computeBoundingBox();
    for (const [name, a] of Object.entries(g.attributes)) if (a.isBufferAttribute) g.attributes[name] = pack(name, a);
    for (const a of [...Object.values(g.attributes), index && g.index]) if (a?.isBufferAttribute && !a.isInstancedBufferAttribute) a.onUploadCallback = forget;
  });
}

/** The same for a texture made of numbers. */
export function shedTexture(t) {
  if (phone) t.onUpdate = () => { t.onUpdate = null; t.image.data = null; };
  return t;
}
