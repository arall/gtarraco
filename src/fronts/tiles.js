import * as THREE from 'three';
import { FACES, Front, Yard, faces, seedOf, skin } from './core.js';

const SEEN = 1, SHADOW = 2, MIRROR = 4, DARK = [74, 76, 78];

/** One index whose walls can be taken out and put back one by one. */
class Cut {
  constructor(index, cuts) { this.all = index; this.cuts = cuts; this.now = new THREE.BufferAttribute(index.slice(), 1); this.out = new Set(); }
  show(i, on) {
    if (on !== this.out.has(i)) return;
    const count = this.cuts[i + 1] - this.cuts[i];
    if (on) this.out.delete(i); else this.out.add(i);
    if (!count) return;
    // Keep active indices contiguous. Hidden walls cost no vertex work, even inside a visible tile.
    let start = this.cuts[i];
    for (const j of this.out) if (j < i) start -= this.cuts[j+1] - this.cuts[j];
    const g = this.mesh.geometry, end = Math.min(this.all.length, g.drawRange.count);
    if (on) {
      this.now.array.copyWithin(start + count, start, end);
      this.now.array.set(this.all.subarray(this.cuts[i], this.cuts[i+1]), start);
    } else this.now.array.copyWithin(start, start + count, end);
    const next = end + (on ? count : -count);
    g.setDrawRange(0, next);
    if (next > start) { this.now.addUpdateRange(start, next - start); this.now.needsUpdate = true; }
  }
}

/**
 * Many walls in one mesh a material. `show` takes single walls out where a finer version stands. `apart`: the shadows and the mirrors
 * have an index of their own, so that they are made of these light walls while the picture shows finer ones.
 */
export class Patch {
  constructor(made, materials, letters, apart) {
    const { parts, words, cuts } = made;
    this.group = new THREE.Group(); this.seen = []; this.cast = []; this.held = [];
    const put = (g, material, cut, only, list, shadow, order = 0) => {
      const m = new THREE.Mesh(g, material); g.setIndex(cut.now);
      m.castShadow = shadow; m.receiveShadow = true; m.renderOrder = order; if (material === materials.net) m.customDepthMaterial = materials.netShadow; if (apart) m.userData.only = only;
      cut.mesh = m; list?.push(cut); this.group.add(m);
    };
    const like = (g) => { const c = new THREE.BufferGeometry(); for (const k in g.attributes) c.setAttribute(k, g.attributes[k]); c.boundingBox = g.boundingBox; c.boundingSphere = g.boundingSphere; return c; };
    for (const k of ['solid', 'glass', 'clear', 'net']) {
      if (!parts[k]) continue;
      const g = faces(parts[k], k), at = cuts.map((c) => c[k]), index = parts[k].index;
      g.computeBoundingBox(); g.computeBoundingSphere();
      const casts = k === 'solid' || k === 'net', [one, two] = casts && apart ? [like(g), like(g)] : [];
      put(g, materials[k], new Cut(index, at), SEEN, this.seen, casts, k === 'clear' ? 2 : k === 'net' ? 1 : 0);
      if (one) { put(one, materials[k], new Cut(index, at), SHADOW, this.cast, true); put(two, materials[k], new Cut(index, at), MIRROR, null, false); }
    }
    if (!words.length) return;
    const text = Object.fromEntries(Object.keys(FACES.text).map((n) => [n, []])), at = [0];
    for (let i = 0; i + 1 < cuts.length; i++) { this.held.push(...letters.fill(text, words.slice(cuts[i].words, cuts[i + 1].words), true)); at.push(text.position.length / 3); }
    this.asked = words.length;
    if (!text.position.length) return;
    const g = new THREE.BufferGeometry();
    for (const [n, size] of Object.entries(FACES.text)) g.setAttribute(n, new THREE.Float32BufferAttribute(text[n], size));
    put(g, letters.material, new Cut(Uint32Array.from({ length: at.at(-1) }, (_, i) => i), at), SEEN, this.seen, false);
  }

  /** Wall `i` in the picture and among what throws shadows. */
  show(i, seen, cast = seen) {
    for (const [list, on] of [[this.seen, seen], [this.cast, cast]]) for (const c of list) { c.show(i, on); c.mesh.visible = c.mesh.geometry.drawRange.count > 0; }
  }

  /** Wall `i` by itself, for the time it takes to change; it borrows the points of the whole. */
  piece(i) {
    const group = new THREE.Group();
    for (const { all, cuts, mesh: { geometry, material, renderOrder } } of this.seen) {
      if (cuts[i + 1] === cuts[i]) continue;
      const g = new THREE.BufferGeometry(); Object.assign(g.attributes, geometry.attributes); g.boundingSphere = geometry.boundingSphere;
      g.setIndex(new THREE.BufferAttribute(all.slice(cuts[i], cuts[i + 1]), 1));
      const m = new THREE.Mesh(g, material); m.receiveShadow = true; m.renderOrder = renderOrder; group.add(m);
    }
    return group;
  }

  free(letters) { letters?.free(this.held); this.group.traverse((m) => m.geometry?.dispose()); }
}

/** Takes down a piece, but not the points it borrowed. */
export function dropPiece(group) { group.removeFromParent(); for (const { geometry: g } of group.children) { g.attributes = {}; g.dispose(); } }

/** Walls so far away that a window is a dot: nothing but their colours, darker by the share of their glass. */
export function flat(walls, materials, apart) {
  const yard = new Yard(), cuts = [];
  for (const { left, right, foot, spec } of walls) {
    cuts.push({ words: 0, solid: yard.parts.solid.position.length / 3 });
    const f = new Front(yard, left, right, foot, false, seedOf(spec.wall)); f.zone = spec.zone;
    for (const c of spec.sections) {
      const low = c.low ?? -1.5, x1 = Math.min(c.x1, f.len), foots = c.base ? [[low, c.base.top, c.base.skin], [c.base.top, c.top, c.skin]] : [[low, c.top, c.skin]];
      for (const [h0, h1, s] of foots) { const own = skin(s, 'stucco_smooth'), k = Math.min(0.6, c.glass || 0); if (h1 > h0) f.quad([c.x0, h0, 0], [x1, h0, 0], [x1, h1, 0], [c.x0, h1, 0], { ...own, t: own.t.map((v, i) => v * (1 - k) + DARK[i] * k) }, [0, 0, 1]); }
    }
  }
  cuts.push({ words: 0, solid: yard.parts.solid.position.length / 3 });
  const patch = new Patch({ ...yard.pack(), cuts }, materials, null, false);
  if (apart) for (const c of patch.seen) c.mesh.userData.only = SEEN | SHADOW;
  return patch;
}
