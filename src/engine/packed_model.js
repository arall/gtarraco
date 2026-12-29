import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** The first four bytes of a model that scripts/engine/pack_models.mjs has packed: 'TMO1'. */
export const MAGIC = 0x314f4d54;

/**
 * A baked model as its script wrote it. The build packs the models with meshopt; in development they come as they are, and pass untouched.
 * What comes out has the layout of the file in public/, so that its reader need not know of the packing.
 */
export async function openModel(buffer) {
  if (buffer.byteLength < 8) return buffer;
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== MAGIC) return buffer;
  await MeshoptDecoder.ready;
  const size = view.getUint32(4, true), { bytes, streams } = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, size))), out = new Uint8Array(bytes);
  let from = 8 + size;
  for (const [kind, at, count, wide, length] of streams) {
    const source = new Uint8Array(buffer, from, length); from += length;
    if (kind === 'raw') out.set(source, at);
    else if (kind === 'index') MeshoptDecoder.decodeIndexBuffer(out.subarray(at, at + count * wide), count, wide, source);
    else {
      // meshopt wants points of whole fours of bytes; the file may have them closer together
      const full = Math.ceil(wide / 4) * 4, points = full === wide ? out.subarray(at, at + count * wide) : new Uint8Array(count * full);
      MeshoptDecoder.decodeVertexBuffer(points, count, full, source);
      if (full !== wide) for (let i = 0; i < count; i++) for (let j = 0; j < wide; j++) out[at + i * wide + j] = points[i * full + j];
    }
  }
  return out.buffer;
}

export async function fetchModel(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url);
  return openModel(await r.arrayBuffer());
}
