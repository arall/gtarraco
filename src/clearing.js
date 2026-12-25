/** Metres a pixel of the picture; pixels a page of it is wide, and with a rim of its neighbours' pixels, so that they blend across. */
const PX = 0.2;
export const PAGE = 256, RIMMED = PAGE + 2;
/** So many pages lie side by side in a layer, and as many below each other: a graphics card need not take more than 256 layers. */
export const ACROSS = 4, SHEET = ACROSS * RIMMED;
export function sizeOf(list) {
  const all = list.flatMap((d) => d.outline.flatMap((p) => p[0])), min = (i) => Math.floor(all.reduce((m, p) => Math.min(m, p[i]), 1e9)) - 2, max = (i) => Math.ceil(all.reduce((m, p) => Math.max(m, p[i]), -1e9)) + 2;
  const x0 = min(0), z0 = min(1), W = Math.round((max(0) - x0) / PX), H = Math.round((max(1) - z0) / PX);
  return { x0, z0, W, H, PX, cols: Math.ceil(W / PAGE), rows: Math.ceil(H / PAGE) };
}
/** One picture of where the old ground goes: red for all that stood on it, green for the terrain, which stays a little longer at the ends.
 *  In pages, and only those with something on them: the town grows, and most of it has no survey. `index`: for every place its page, counted from 1, or 0. */
export function drawClearing(list, { x0, z0, cols, rows }) {
  const index = new Uint16Array(cols * rows), pages = [];
  const pageAt = (u, v) => { const k = v * cols + u; if (!index[k]) index[k] = pages.push(new Uint8Array(RIMMED * RIMMED * 2)); return pages[index[k] - 1]; };
  for (const d of list) {
    const rim = d.outline.flatMap((p) => p[0]), a = Math.floor((Math.min(...rim.map((p) => p[0])) - x0) / PX) - 2, b = Math.floor((Math.min(...rim.map((p) => p[1])) - z0) / PX) - 2;
    const w = Math.ceil((Math.max(...rim.map((p) => p[0])) - x0) / PX) + 2 - a, h = Math.ceil((Math.max(...rim.map((p) => p[1])) - z0) / PX) + 2 - b;
    const c = new OffscreenCanvas(w, h);
    const k = c.getContext('2d', { willReadFrequently: true });
    [d.outline, d.clear].forEach((shape, channel) => {
      k.fillStyle = '#000'; k.fillRect(0, 0, w, h); k.fillStyle = '#fff';
      for (const p of shape) { k.beginPath(); for (const r of p) { r.forEach(([x, z], i) => k[i ? 'lineTo' : 'moveTo']((x - x0) / PX - a, (z - z0) / PX - b)); k.closePath(); } k.fill('evenodd'); }
      const px = k.getImageData(0, 0, w, h).data;
      for (let j = 0; j < h; j++) for (let i = 0; i < w;) {
        const x = i + a, y = j + b, u = Math.floor(x / PAGE), v = Math.floor(y / PAGE), end = Math.min(w, (u + 1) * PAGE - a);
        let page = null;
        for (; i < end; i++) {
          const shade = px[(j * w + i) * 4];
          if (!shade) continue;
          page ??= pageAt(u, v);
          const q = ((y - v * PAGE + 1) * RIMMED + i + a - u * PAGE + 1) * 2 + channel;
          if (shade > page[q]) page[q] = shade;
        }
      }
    });
  }
  // What is empty beside a page with something at its edge needs a page too: the blend reaches half a pixel over.
  for (let v = 0; v < rows; v++) for (let u = 0; u < cols; u++) {
    const page = pages[index[v * cols + u] - 1];
    if (!page) continue;
    const any = (x0, x1, y0, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (page[(y * RIMMED + x) * 2] || page[(y * RIMMED + x) * 2 + 1]) return true; return false; };
    for (const du of [-1, 0, 1]) for (const dv of [-1, 0, 1]) {
      if ((!du && !dv) || u + du < 0 || v + dv < 0 || u + du >= cols || v + dv >= rows) continue;
      const span = (d) => (d < 0 ? [1, 1] : d > 0 ? [PAGE, PAGE] : [1, PAGE]);
      if (any(...span(du), ...span(dv))) pageAt(u + du, v + dv);
    }
  }
  const data = new Uint8Array(Math.max(1, Math.ceil(pages.length / ACROSS ** 2)) * SHEET * SHEET * 2);
  for (let v = 0; v < rows; v++) for (let u = 0; u < cols; u++) {
    const n = index[v * cols + u];
    if (!n) continue;
    const page = pages[n - 1];
    for (let y = 0; y < RIMMED; y++) for (let x = 0; x < RIMMED; x += y && y < RIMMED - 1 ? RIMMED - 1 : 1) {
      const X = u * PAGE + x - 1, Y = v * PAGE + y - 1, U = Math.floor(X / PAGE), V = Math.floor(Y / PAGE), other = U >= 0 && V >= 0 && U < cols && V < rows && pages[index[V * cols + U] - 1];
      if (other) for (const c of [0, 1]) page[(y * RIMMED + x) * 2 + c] = other[((Y - V * PAGE + 1) * RIMMED + X - U * PAGE + 1) * 2 + c];
    }
    const k = n - 1, left = k % ACROSS * RIMMED, top = (Math.floor(k / ACROSS ** 2) * ACROSS + Math.floor(k / ACROSS) % ACROSS) * RIMMED;
    for (let y = 0; y < RIMMED; y++) data.set(page.subarray(y * RIMMED * 2, (y + 1) * RIMMED * 2), ((top + y) * SHEET + left) * 2);
  }
  return { data, index };
}
