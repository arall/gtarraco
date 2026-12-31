import { packPicture } from './bc7.js';

const drawn = (image, w, h) => { const c = new OffscreenCanvas(w, h), k = c.getContext('2d', { willReadFrequently: true }); k.drawImage(image, 0, 0, w, h); return [c, k]; };

/** Reads one picture: first tells its size and a small copy, then all its sizes packed. `say` hears both. */
export async function read({ url, srgb, small, again }, say) {
  const answer = await fetch(url); if (!answer.ok) throw new Error(url);
  const image = await createImageBitmap(await answer.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), { width: w, height: h } = image;
  if (!again) { const s = small && drawn(image, small[0], small[1] ?? Math.round(small[0] * h / w))[0].transferToImageBitmap(); say({ small: s, width: w, height: h }, s ? [s] : []); }
  // The card wants whole blocks of 4 x 4: the last row and column are repeated up to there.
  const W = Math.ceil(w / 4) * 4, H = Math.ceil(h / 4) * 4, c = new OffscreenCanvas(W, H), k = c.getContext('2d', { willReadFrequently: true });
  k.imageSmoothingEnabled = false; if (W > w) k.drawImage(image, w - 1, 0, 1, h, w, 0, W - w, h); if (H > h) k.drawImage(image, 0, h - 1, w, 1, 0, h, W, H - h); k.drawImage(image, 0, 0); image.close();
  const mipmaps = packPicture(new Uint8Array(k.getImageData(0, 0, W, H).data.buffer), W, H, srgb); c.width = c.height = 1;
  say({ mipmaps }, mipmaps.map((m) => m.data.buffer));
}

if (typeof WorkerGlobalScope !== 'undefined') self.onmessage = ({ data }) => read(data, (m, own) => self.postMessage(m, own)).catch((e) => self.postMessage({ fault: e.message }));
