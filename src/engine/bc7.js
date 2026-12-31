/**
 * Pictures packed for the graphics card on the way in: BC7, mode 6, a quarter of their size there and four bits short of nothing to look at.
 * One line of sixteen steps through the colours of every 4 x 4 points. No imports: a worker takes it.
 */
const STEPS = [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64], NEAREST = new Uint8Array(65);
for (let w = 0; w <= 64; w++) { let best = 0; for (let i = 1; i < 16; i++) if (Math.abs(STEPS[i] - w) < Math.abs(STEPS[best] - w)) best = i; NEAREST[w] = best; }

const px = new Float64Array(48), ends = new Float64Array(6), tried = new Int32Array(8), kept = new Int32Array(8), idx = new Uint8Array(16), keptIdx = new Uint8Array(16);

/** Brings `ends` to what the format can say, finds the step of every point, and gives the fault, squared. */
function fit() {
  for (let e = 0; e < 2; e++) {
    let least = Infinity, own = 0;
    for (let p = 0; p < 2; p++) {
      let off = 0; for (let c = 0; c < 3; c++) { const v = ends[e * 3 + c], q = Math.max(0, Math.min(127, Math.round((v - p) / 2))) * 2 + p; off += (q - v) * (q - v); }
      if (off < least) { least = off; own = p; }
    }
    tried[e * 4 + 3] = own; for (let c = 0; c < 3; c++) tried[e * 4 + c] = Math.max(0, Math.min(127, Math.round((ends[e * 3 + c] - own) / 2))) * 2 + own;
  }
  const r = tried[0], g = tried[1], b = tried[2], dr = tried[4] - r, dg = tried[5] - g, db = tried[6] - b, long = dr * dr + dg * dg + db * db, k = long ? 64 / long : 0;
  let fault = 0;
  for (let i = 0; i < 16; i++) {
    const x = px[i * 3], y = px[i * 3 + 1], z = px[i * 3 + 2], t = ((x - r) * dr + (y - g) * dg + (z - b) * db) * k, s = NEAREST[t <= 0 ? 0 : t >= 64 ? 64 : t + 0.5 | 0], w = STEPS[s];
    idx[i] = s;
    const fr = (r * 64 + dr * w + 32 >> 6) - x, fg = (g * 64 + dg * w + 32 >> 6) - y, fb = (b * 64 + db * w + 32 >> 6) - z;
    fault += fr * fr + fg * fg + fb * fb;
  }
  return fault;
}
const keep = () => { kept.set(tried); keptIdx.set(idx); };

/** The ends that serve the steps of `idx` best, by least squares. */
function settle() {
  let aa = 0, ab = 0, bb = 0; const m = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 16; i++) { const w = STEPS[idx[i]] / 64, v = 1 - w; aa += v * v; ab += v * w; bb += w * w; for (let c = 0; c < 3; c++) { const x = px[i * 3 + c]; m[c] += v * x; m[c + 3] += w * x; } }
  const det = aa * bb - ab * ab; if (Math.abs(det) < 1e-6) return false;
  for (let c = 0; c < 3; c++) { ends[c] = Math.max(0, Math.min(255, (bb * m[c] - ab * m[c + 3]) / det)); ends[c + 3] = Math.max(0, Math.min(255, (aa * m[c + 3] - ab * m[c]) / det)); }
  return true;
}

const word = new Uint32Array(4); let at = 0;
function put(v, bits) { const w = at >> 5, s = at & 31; word[w] |= v << s; if (s + bits > 32) word[w + 1] |= v >>> 32 - s; at += bits; }

/** `rgba`: w x h points, both a multiple of 4 (or smaller than 4: the last point is repeated). Alpha is left out: it comes back as 254 or 255. */
export function packBlocks(rgba, w, h, out = new Uint8Array(Math.ceil(w / 4) * Math.ceil(h / 4) * 16)) {
  const to = new Uint32Array(out.buffer, out.byteOffset, out.length / 4), all = new Uint32Array(rgba.buffer, rgba.byteOffset, w * h); let n = 0, lastColour = -1; const flat = new Uint32Array(4);
  for (let by = 0; by < h; by += 4) for (let bx = 0; bx < w; bx += 4, n += 4) {
    const first = all[by * w + bx]; let same = true;
    for (let j = 0; j < 4 && same; j++) for (let i = 0, o = Math.min(by + j, h - 1) * w; i < 4; i++) if (all[o + Math.min(bx + i, w - 1)] !== first) { same = false; break; }
    if (same && first === lastColour) { to.set(flat, n); continue; }
    let mr = 0, mg = 0, mb = 0;
    for (let j = 0, i = 0; j < 4; j++) for (let k = 0, y = Math.min(by + j, h - 1); k < 4; k++, i += 3) { const o = (y * w + Math.min(bx + k, w - 1)) * 4; mr += px[i] = rgba[o]; mg += px[i + 1] = rgba[o + 1]; mb += px[i + 2] = rgba[o + 2]; }
    mr /= 16; mg /= 16; mb /= 16;
    let rr = 0, rg = 0, rb = 0, gg = 0, gb = 0, bb = 0;
    if (!same) for (let i = 0; i < 48; i += 3) { const r = px[i] - mr, g = px[i + 1] - mg, b = px[i + 2] - mb; rr += r * r; rg += r * g; rb += r * b; gg += g * g; gb += g * b; bb += b * b; }
    // the line along which the colours lie: the longest column of the spread, turned towards it a few times
    let x = rr, y = rg, z = rb; if (gg > rr && gg >= bb) { x = rg; y = gg; z = gb; } else if (bb > rr && bb > gg) { x = rb; y = gb; z = bb; }
    for (let k = 0; k < 4; k++) { const a = rr * x + rg * y + rb * z, b = rg * x + gg * y + gb * z, c = rb * x + gb * y + bb * z, l = Math.max(Math.abs(a), Math.abs(b), Math.abs(c)) || 1; x = a / l; y = b / l; z = c / l; }
    const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    let lo = 0, hi = 0; for (let i = 0; i < 48; i += 3) { const t = (px[i] - mr) * x + (px[i + 1] - mg) * y + (px[i + 2] - mb) * z; if (t < lo) lo = t; if (t > hi) hi = t; }
    ends[0] = Math.max(0, Math.min(255, mr + x * lo)); ends[1] = Math.max(0, Math.min(255, mg + y * lo)); ends[2] = Math.max(0, Math.min(255, mb + z * lo));
    ends[3] = Math.max(0, Math.min(255, mr + x * hi)); ends[4] = Math.max(0, Math.min(255, mg + y * hi)); ends[5] = Math.max(0, Math.min(255, mb + z * hi));
    let least = fit(); keep();
    for (let k = 0; k < 2 && least > 16 && settle(); k++) { const f = fit(); if (f >= least) break; least = f; keep(); }
    // the first point says its step in three bits: it must lie in the first half
    const turn = keptIdx[0] > 7, a = turn ? 4 : 0, b = turn ? 0 : 4;
    word.fill(0); at = 0; put(64, 7); for (let c = 0; c < 3; c++) { put(kept[a + c] >> 1, 7); put(kept[b + c] >> 1, 7); } put(127, 7); put(127, 7); put(kept[a + 3], 1); put(kept[b + 3], 1);
    for (let i = 0; i < 16; i++) put(turn ? 15 - keptIdx[i] : keptIdx[i], i ? 4 : 3);
    to.set(word, n); if (same) { lastColour = first; flat.set(word); }
  }
  return out;
}

const LINEAR = new Float32Array(256), BACK = new Uint8Array(4096);
for (let i = 0; i < 256; i++) { const v = i / 255; LINEAR[i] = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }
for (let i = 0; i < 4096; i++) { const v = i / 4095; BACK[i] = Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); }

/** Half as large, each point the mean of four; `srgb`: of their light, as the card does it. */
export function half(rgba, w, h, srgb) {
  const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), out = new Uint8Array(W * H * 4), dx = w > 1 ? 4 : 0, dy = h > 1 ? w * 4 : 0;
  for (let j = 0, o = 0; j < H; j++) for (let i = 0, p = j * 2 * w * 4 * (h > 1 ? 1 : 0); i < W; i++, o += 4, p += dx * 2) {
    for (let c = 0; c < 3; c++) { const a = rgba[p + c], b = rgba[p + dx + c], d = rgba[p + dy + c], e = rgba[p + dx + dy + c]; out[o + c] = srgb ? BACK[(LINEAR[a] + LINEAR[b] + LINEAR[d] + LINEAR[e]) * 1023.75 + 0.5 | 0] : a + b + d + e + 2 >> 2; }
    out[o + 3] = 255;
  }
  return { data: out, width: W, height: H };
}

/** All sizes of a picture, packed. */
export function packPicture(rgba, width, height, srgb) {
  const mipmaps = []; let level = { data: rgba, width, height };
  for (;;) { mipmaps.push({ data: packBlocks(level.data, level.width, level.height), width: level.width, height: level.height }); if (level.width === 1 && level.height === 1) return mipmaps; level = half(level.data, level.width, level.height, srgb); }
}

/** For the checks: a packed picture as points again. */
export function unpackBlocks(blocks, w, h) {
  const out = new Uint8Array(w * h * 4), wide = Math.ceil(w / 4);
  for (let n = 0; n < blocks.length / 16; n++) {
    let bit = 0; const get = (k) => { let v = 0; for (let i = 0; i < k; i++, bit++) v |= (blocks[n * 16 + (bit >> 3)] >> (bit & 7) & 1) << i; return v; };
    if (get(7) !== 64) throw new Error('another mode');
    const e = Array.from({ length: 8 }, () => get(7) << 1), p = [get(1), get(1)]; e.forEach((v, i) => { e[i] = v | p[i & 1]; });
    for (let i = 0; i < 16; i++) { const s = STEPS[get(i ? 4 : 3)], x = n % wide * 4 + i % 4, y = (n / wide | 0) * 4 + (i >> 2); if (x < w && y < h) for (let c = 0; c < 4; c++) out[(y * w + x) * 4 + c] = e[c * 2] * (64 - s) + e[c * 2 + 1] * s + 32 >> 6; }
  }
  return out;
}
