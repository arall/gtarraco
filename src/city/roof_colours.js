/**
 * Colours and kinds of roofs as numbers read from the orthophoto (local/roof_colours.json, made by scripts/houses/roof_colours.py, which tells its form).
 * Without them, or where nothing could be seen, roofs keep the rules of roofs.js and terraces.js.
 */
const HAZE = [0.018, 0.022, 0.034], KEEP = 0.9;
const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** What the light and the film of the game (ACES) turn back into this brightness. */
const film = (y) => { const a = 1 - 0.983729 * y, b = 0.0245786 - 0.432951 * y, c = -0.000090537 - 0.238081 * y; return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a); };

/** The colour of a surface that looks in the game as [kind, r, g, b] does in the photograph; linear. */
export function albedo(face) {
  if (!face) return undefined;   // nobody saw it: the roof takes the colour of its rule
  const c = [1, 2, 3].map((i) => Math.max(0.004, linear(face[i] / 255) - HAZE[i - 1])), grey = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11, y = Math.min(0.78, grey);
  const to = film(y) * 0.56 / grey;
  const out = c.map((v) => Math.min(0.82, Math.max(0.01, (grey + (v - grey) * KEEP) * to)));
  // The haze of the photograph is blue: nothing warm is bluer than it is green.
  if (out[0] > out[1] * 1.08) out[2] = Math.min(out[2], out[1] * 0.92);
  return out;
}

export class RoofColours {
  constructor(data) { this.houses = data?.houses || {}; }
  /** The whole roof of a house. */
  whole(id) { return this.houses[id]?.a || null; }
  body(id, i) { return this.houses[id]?.b?.[i] || this.whole(id); }
  /** One for every face of roofs.json; none when that was measured anew since. */
  faces(id, told) {
    const h = this.houses[id];
    if (!h?.f || !h.n || h.n[0] !== told.f.length || h.n[1] !== told.f.reduce((s, f) => s + f.r.reduce((t, c) => t + c.length, 0), 0)) return [];
    return h.f;
  }
}
