import { ShapeUtils, Vector2 } from 'three';
import { without } from '../fronts/floors.js';

/** Approximate triangle count before clipping: a hole adds two joins to the outer ring. */
export function heavyOutline({ p }) {
  let faces = 2 * p.length - 4;
  for (const ring of p) faces += ring.length;
  return faces >= 2048;
}

/** A ring with its holes in triangles, less what the porches take out of them. */
export function split(p, cuts) {
  const [outer, ...holes] = p.map(r => r.map(([x, z]) => new Vector2(x, z))), all = p.flat();
  return without(ShapeUtils.triangulateShape(outer, holes).map(t => t.map(i => all[i])), cuts);
}

/** Pack the convex parts of many outlines in three transferable arrays. The cuts can leave more than three corners. */
export function packParts(outlines, cuts) {
  const end = new Uint32Array(outlines.length);
  const parts = [];
  let count = 0;
  for (let i = 0; i < outlines.length; i++) {
    for (const poly of split(outlines[i], cuts)) { parts.push(poly); count += poly.length; }
    end[i] = parts.length;
  }
  const to = new Uint32Array(parts.length + 1), xz = new Float64Array(count * 2);
  let at = 0;
  for (let i = 0; i < parts.length; i++) {
    for (const p of parts[i]) { xz[at++] = p[0]; xz[at++] = p[1]; }
    to[i + 1] = at;
  }
  return { end, to, xz };
}

/** Install only results still needed. The same piece can have been requested in the meantime. */
export function installParts(pieces, { end, to, xz }) {
  let from = 0;
  for (let i = 0; i < pieces.length; i++) {
    const stop = end[i];
    if (!pieces[i].parts) pieces[i].parts = { from, stop, to, xz };
    from = stop;
  }
}
