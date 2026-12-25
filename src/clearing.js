/** Metres a pixel of the picture. */
const PX = 0.2;
export function sizeOf(list) {
  const all = list.flatMap((d) => d.outline.flatMap((p) => p[0])), min = (i) => Math.floor(all.reduce((m, p) => Math.min(m, p[i]), 1e9)) - 2, max = (i) => Math.ceil(all.reduce((m, p) => Math.max(m, p[i]), -1e9)) + 2;
  const x0 = min(0), z0 = min(1), W = Math.round((max(0) - x0) / PX), H = Math.round((max(1) - z0) / PX);
  return { x0, z0, W, H, PX };
}
/** One picture of where the old ground goes: red for all that stood on it, green for the terrain, which stays a little longer at the ends. */
export function drawClearing(list, { x0, z0, W, H }) {
  const data = new Uint8Array(W * H * 2);
  for (const d of list) {
    const rim = d.outline.flatMap((p) => p[0]), a = Math.floor((Math.min(...rim.map((p) => p[0])) - x0) / PX) - 2, b = Math.floor((Math.min(...rim.map((p) => p[1])) - z0) / PX) - 2;
    const w = Math.ceil((Math.max(...rim.map((p) => p[0])) - x0) / PX) + 2 - a, h = Math.ceil((Math.max(...rim.map((p) => p[1])) - z0) / PX) + 2 - b;
    const c = new OffscreenCanvas(w, h);
    const k = c.getContext('2d', { willReadFrequently: true });
    [d.outline, d.clear].forEach((shape, channel) => {
      k.fillStyle = '#000'; k.fillRect(0, 0, w, h); k.fillStyle = '#fff';
      for (const p of shape) { k.beginPath(); for (const r of p) { r.forEach(([x, z], i) => k[i ? 'lineTo' : 'moveTo']((x - x0) / PX - a, (z - z0) / PX - b)); k.closePath(); } k.fill('evenodd'); }
      const px = k.getImageData(0, 0, w, h).data;
      for (let j = 0; j < h; j++) for (let i = 0, q = ((j + b) * W + a) * 2 + channel, o = j * w * 4; i < w; i++, q += 2, o += 4) if (px[o] > data[q]) data[q] = px[o];
    });
  }
  return data;
}
