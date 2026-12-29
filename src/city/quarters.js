import areas from '../ui/barris.json';

/** The number of the quarter a spot lies in, as in src/ui/barris.json; 0 outside them all. */
export function quarter(x, z) {
  for (const [id, , , ring] of areas) {
    let inside = false;
    for (let i = 2; i < ring.length; i += 2) {
      const a = ring[i - 1], b = ring[i + 1];
      if ((a > z) !== (b > z) && x < ring[i - 2] + (ring[i] - ring[i - 2]) * (z - a) / (b - a)) inside = !inside;
    }
    if (inside) return id;
  }
  return 0;
}
