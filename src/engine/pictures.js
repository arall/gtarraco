import * as THREE from 'three';

/** The pictures of the whole ground, packed for the graphics card (BC7) by workers while the town is built: a quarter of the memory there, and nothing kept here. */
let on = false;
/** Call it before the first `picture`. Without the format, or with a card that takes no pictures so large, all stays as it was. */
export function packPictures(renderer) { on = renderer.extensions.has('EXT_texture_compression_bptc') && renderer.capabilities.maxTextureSize >= 8192; }
export const packsPictures = () => on;

/** `make`: draws the picture in place of `order.url`; the drawing is handed over, so it is made again if the worker fails. */
function ask(order, make) {
  let first, bad; const told = new Promise((f, b) => { first = f; bad = b; });
  const mipmaps = new Promise((done, failed) => {
    const say = (m) => { if (m.fault) { failed(new Error(m.fault)); bad(new Error(m.fault)); } else if (m.mipmaps) done(m.mipmaps); else first(m); };
    const here = async () => import('./picture_worker.js').then(async ({ read }) => read(make ? { ...order, image: await make() } : order, say)).catch((e) => say({ fault: e.message }));
    let w; try { w = new Worker(new URL('./picture_worker.js', import.meta.url), { type: 'module' }); } catch { here(); return; }
    w.onmessage = ({ data }) => { say(data); if (data.mipmaps || data.fault) w.terminate(); }; w.onerror = () => { w.terminate(); here(); }; if (make) make().then((image) => w.postMessage({ ...order, image }, [image])).catch((e) => { w.terminate(); say({ fault: e.message }); }); else w.postMessage(order);
  });
  mipmaps.catch(() => {}); told.catch(() => {});
  return { told, mipmaps };
}

const GREY = () => [{ data: new Uint8Array([64, 192, 31, 240, 7, 252, 1, 255, 127, 0, 0, 0, 0, 0, 0, 0]), width: 4, height: 4 }];

/** A grey texture until `fill` gets all sizes of a picture of `width` x `height`. Once the card has them nothing is kept here; if the card loses them, the grey stands in until they are filled in again. */
function packedTexture(width, height, srgb) {
  const t = new THREE.CompressedTexture(GREY(), 4, 4, THREE.RGBA_BPTC_Format);
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  t.onUpdate = () => { if (t.mipmaps.length > 1) t.mipmaps = GREY(); };
  return { t, fill: (list) => { t.dispose(); t.mipmaps = list; t.image = { width, height }; t.needsUpdate = true; } };
}

/** The same for a picture made in the game, turned over as three.js does with a canvas. `make` gives an ImageBitmap each time it is asked; `userData.renew` does so. */
export function madePicture(width, height, make) {
  const { t, fill } = packedTexture(width, height, true), renew = () => ask({ srgb: true }, make).mipmaps.then(fill);
  Object.assign(t.userData, { ready: renew(), renew }); return t;
}

/**
 * A texture that can be named at once and drawn after `userData.ready`. `userData.small`: a copy of `small` = [width, height] points for whoever reads colours; `userData.part`: how much of its width
 * and height is the picture, for the rest fills its last blocks.
 */
export async function picture(url, { srgb = false, small } = {}) {
  url = new URL(url, location.href).href;
  const { told, mipmaps } = ask({ url, srgb, small }), { small: copy, width, height } = await told, W = Math.ceil(width / 4) * 4, H = Math.ceil(height / 4) * 4;
  const { t, fill } = packedTexture(W, H, srgb);
  Object.assign(t.userData, { small: copy, part: [width / W, height / H], ready: mipmaps.then(fill), renew: () => ask({ url, srgb, again: true }).mipmaps.then(fill) });
  return t;
}
