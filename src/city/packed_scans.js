import * as THREE from 'three';

/** Scans of colour that stay compressed on the graphics card (BC1), an eighth of their size. Relief does not go this way: the format flattens it. */
let loader = null, renderer = null;

/** Call it before the first `stack`. Who has no such pictures keeps the JPEG. */
export function packScans(own) { if (own.extensions.has('WEBGL_compressed_texture_s3tc')) renderer = own; }
export const packs = () => !!renderer;

const transcoder = () => (loader ??= import('three/addons/loaders/KTX2Loader.js').then(({ KTX2Loader }) => {
  const l = new KTX2Loader().setTranscoderPath(`${import.meta.env.BASE_URL}basis/`).setWorkerLimit(2).detectSupport(renderer);
  l.workerConfig = { ...Object.fromEntries(Object.keys(l.workerConfig).map((k) => [k, false])), dxtSupported: true };   // the texture has one format for all its layers
  return l;
}));

/** A block between two greys, which is 127.5: the mean of every scan. */
const GREY = [0xef, 0x7b, 0x10, 0x84, 0xaa, 0xaa, 0xaa, 0xaa];

export function greyLayers(size, layers) {
  const mipmaps = [];
  for (let side = size; side >= 1; side >>= 1) {
    const data = new Uint8Array(Math.ceil(side / 4) ** 2 * 8 * layers); data.set(GREY);
    for (let n = 8; n < data.length; n *= 2) data.copyWithin(n, 0, n);
    mipmaps.push({ data, width: side, height: side });
  }
  const t = new THREE.CompressedArrayTexture(mipmaps, size, size, layers, THREE.RGBA_S3TC_DXT1_Format);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

export function putLayer(t, i, mipmaps) {
  if (mipmaps.length !== t.mipmaps.length) throw new Error(`${mipmaps.length} sizes instead of ${t.mipmaps.length}`);
  mipmaps.forEach(({ data }, k) => { const to = t.mipmaps[k].data, long = to.length / t.image.depth; if (data.length !== long) throw new Error(`${data.length} bytes instead of ${long}`); to.set(data, i * long); });
}

export async function readPacked(name) {
  const [l, answer] = await Promise.all([transcoder(), fetch(`${import.meta.env.BASE_URL}tex/${name}.ktx2`, { priority: 'low' })]);
  if (!answer.ok) throw new Error(`${name}.ktx2`);
  const buffer = await answer.arrayBuffer(); return new Promise((done, bad) => l.parse(buffer, (t) => done(t.mipmaps), bad));
}
