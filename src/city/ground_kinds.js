/**
 * What the ground is at any place of the town: public/city/ground_kinds.png, a number for every 25 cm, made by scripts/city/ground_kinds.py from the surveyed pavings and, elsewhere, from the open map.
 * `kind(x, z)` gives one of KINDS, `walks(x, z)` whether it is ground for walkers, `surveyed(x, z)` whether its edges are true or a guess.
 */
export const KINDS = ['other', 'carriageway', 'shared', 'pavement', 'promenade', 'green', 'crossing', 'house'];
const S = 4, X0 = -1250, Z0 = -950, SURVEYED = 16, T = 8;   // T: points along a tile; a tile that is all of one kind takes no room of its own

export class GroundKinds {
  constructor(wide, high) { this.wide = wide; this.high = high; this.across = Math.ceil(wide / T); this.tiles = new Int32Array(this.across * Math.ceil(high / T)); this.data = new Uint8Array(1 << 20); this.used = 0; }
  /** Takes the next T rows of points, one after the other. */
  lay(band, row) {
    for (let t = 0; t < this.across; t++) {
      const from = t * T, to = Math.min(this.wide, from + T), one = band[from]; let same = true;
      for (let j = 0; j < T && same; j++) for (let i = from, o = j * this.wide; i < to; i++) if (band[o + i] !== one) { same = false; break; }
      if (same) { this.tiles[row * this.across + t] = -1 - one; continue; }
      if (this.used + T * T > this.data.length) { const more = new Uint8Array(this.data.length * 2); more.set(this.data); this.data = more; }
      for (let j = 0; j < T; j++) this.data.set(band.subarray(j * this.wide + from, j * this.wide + to), this.used + j * T);
      this.tiles[row * this.across + t] = this.used; this.used += T * T;
    }
  }
  at(x, z) { const i = Math.floor((x - X0) * S), j = Math.floor((z - Z0) * S); if (i < 0 || j < 0 || i >= this.wide || j >= this.high) return 0; const t = this.tiles[Math.floor(j / T) * this.across + Math.floor(i / T)]; return t < 0 ? -1 - t : this.data[t + j % T * T + i % T]; }
  kind(x, z) { return KINDS[this.at(x, z) & 15]; }
  walks(x, z) { const k = this.at(x, z) & 15; return k === 2 || k === 3 || k === 4; }
  surveyed(x, z) { return !!(this.at(x, z) & SURVEYED); }
}

/** The numbers of a PNG with a palette, a byte a point: a canvas would give colours, and all of it at once. Read a band of rows at a time, for the whole would take 76 MB. */
export async function readPalette(buffer) {
  const v = new DataView(buffer), parts = []; let wide = 0, high = 0;
  for (let at = 8; at < buffer.byteLength;) {
    const l = v.getUint32(at), name = String.fromCharCode(...new Uint8Array(buffer, at + 4, 4));
    if (name === 'IHDR') { wide = v.getUint32(at + 8); high = v.getUint32(at + 12); if (v.getUint8(at + 16) !== 8 || v.getUint8(at + 17) !== 3 || v.getUint8(at + 20)) throw new Error('ground_kinds.png: 8 bits with a palette, not interlaced'); }
    if (name === 'IDAT') parts.push(new Uint8Array(buffer, at + 8, l));
    at += 12 + l;
  }
  const out = new GroundKinds(wide, high), band = new Uint8Array(wide * T), last = new Uint8Array(wide), line = new Uint8Array(wide + 1); let filled = 0, row = 0;
  const put = () => {
    const o = row % T * wide, how = line[0], raw = line.subarray(1);
    for (let i = 0; how && i < wide; i++) {
      const a = i ? raw[i - 1] : 0, b = last[i]; let add = how === 1 ? a : how === 2 ? b : (a + b) >> 1;
      if (how === 4) { const c = i ? last[i - 1] : 0, p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      raw[i] += add;
    }
    last.set(raw); band.set(raw, o); row++;
    if (row % T === 0 || row === high) { if (row % T) band.fill(0, row % T * wide); out.lay(band, Math.ceil(row / T) - 1); }
  };
  const reader = new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  for (let r; !(r = await reader.read()).done;) for (let at = 0; at < r.value.length;) { const n = Math.min(line.length - filled, r.value.length - at); line.set(r.value.subarray(at, at + n), filled); filled += n; at += n; if (filled === line.length) { put(); filled = 0; } }
  if (row !== high) throw new Error('ground_kinds.png is cut short');
  out.data = out.data.slice(0, out.used); return out;
}
export const loadGroundKinds = async () => readPalette(await (await fetch(`${import.meta.env.BASE_URL}city/ground_kinds.png`)).arrayBuffer());
