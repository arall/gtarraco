/** What three.js draws from: the scene, its groups, and no more. A group with an order of its own, an LOD, a light or a mesh is left to three.js as it is. */
const plain = (o) => (o.type === 'Group' || o.type === 'Object3D' || o.isScene) && !o.renderOrder;
const lists = new WeakMap();

/** Only the main picture and the full shadow pass borrow the list. Return it even if a draw throws. */
export function drawTown(renderer, scene, camera) {
  const list = lists.get(scene);
  if (!list) return renderer.render(scene, camera);
  if (list.own) return renderer.render(scene, camera);
  list.lend(renderer, camera);
  try { renderer.render(scene, camera); } finally { list.back(); }
}

/**
 * three.js walks the whole scene for every picture, thousands of things of which sight.js already knows that they are not seen. Here the scene
 * lends it a flat list instead, for as long as the picture takes: what is in sight, and everything sight.js does not look after, whole.
 * Each group keeps its own part of the list, so that hiding a group still hides all that is in it. three.js sorts what it draws, so the order here does not matter.
 */
export class DrawList {
  /** `things`: what is looked after, each with its box, which also holds its place here. Layer `seen` is the picture; a camera of layer `nothing` only has the shadows of layer `shadow` drawn. */
  constructor(scene, things, { seen, shadow, nothing }) {
    Object.assign(this, { scene, things, seen: 1 << seen, shadow: 1 << shadow, nothing: 1 << nothing >>> 0, homes: new WeakMap(), list: [], casts: [], own: null, on: true });
    this.walk(scene);
    lists.set(scene, this);
  }

  /** The groups under `root` are walked here from now on. */
  open(root) {
    root.traverse((o) => { if (plain(o) && !this.homes.has(o)) this.walk(o); });
    this.stale(root);
  }

  walk(o) {
    const home = { o, stale: true, whole: [], groups: [], seen: [], casts: [] }, changed = () => { home.stale = true; };
    o.addEventListener('childadded', changed); o.addEventListener('childremoved', changed); this.homes.set(o, home);
  }

  /** What is in the group of `m` must be sorted out again. */
  stale(m) { const home = this.homes.get(m.parent); if (home) home.stale = true; }

  sort(home) {
    const { things, homes } = this, { whole, groups, seen, casts } = home;
    for (const m of seen) { const box = things.get(m); if (box?.home === home) box.at = -1; }
    whole.length = groups.length = seen.length = casts.length = 0; home.stale = false;
    for (const o of home.o.children) {
      const inner = homes.get(o), box = things.get(o);
      if (inner) groups.push(inner);
      else if (!box || o.children.length) whole.push(o);
      else { box.home = home; box.at = -1; if (o.layers.mask & this.seen) this.turn(o, box, true); if (o.layers.mask & this.shadow) casts.push(o); }
    }
  }

  /** `m` has come in sight or gone out of it. */
  turn(m, box, on) {
    const { home, at } = box;
    if (!home || home.stale || m.parent !== home.o || on === (at >= 0)) return;
    const { seen } = home;
    if (on) { box.at = seen.length; seen.push(m); return; }
    const last = seen.pop(); box.at = -1;
    if (last !== m) { seen[at] = last; this.things.get(last).at = at; }
  }

  gather(home, part, list, n) {
    if (!home.o.visible) return n;
    if (home.stale) this.sort(home);
    for (const o of home.whole) list[n++] = o;
    for (const o of home[part]) list[n++] = o;
    for (const g of home.groups) n = this.gather(g, part, list, n);
    return n;
  }

  lend(renderer, camera) {
    const { mask } = camera.layers, shadows = renderer.shadowMap.needsUpdate, part = !this.on ? null : mask === this.seen && !shadows ? 'seen' : mask === this.nothing && shadows ? 'casts' : null;
    if (!part) return;   // the panes mirror other layers: they walk it all
    const list = part === 'seen' ? this.list : this.casts;
    list.length = this.gather(this.homes.get(this.scene), part, list, 0);
    this.own = this.scene.children; this.scene.children = list;
  }

  back() { if (this.own) { this.scene.children = this.own; this.own = null; } }
}
