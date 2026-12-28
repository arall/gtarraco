import * as THREE from 'three';
import { makeAmphitheatre } from './amphitheatre.js';
import { makeAugust } from './august.js';
import { makeBalco } from './balco.js';
import { makeCathedral } from './cathedral.js';
import { circusHead } from './circus_head.js';
import { makeCoques } from './coques.js';
import { makeFerrers } from './ferrers.js';
import { makeFont } from './font.js';
import { makePalmeres } from './palmeres.js';
import { makePrim } from './prim.js';
import { makeSantJoan } from './sant_joan.js';
import { makeUnio } from './unio.js';

/**
 * The landmarks that need plans, materials or a terrain of their own; those that need only the plan and the ground are in index.js.
 * box: x0, x1, z0, z1, for ?at=. shadow: what its update answers tells whether the shadows must be drawn again. when: left out otherwise.
 */
const SITES = {
  amphitheatre: { box: [262, 445, 78, 302], make: async (w) => makeAmphitheatre(w.arena, w.ground, w.blocks, w.terrain, await w.materials()) },
  circus: { box: [62, 372, -144, 99], shadow: true, make: async (w) => circusHead(w.ground, w.blocks, await w.materials(), () => new Worker(new URL('./circus_worker.js', import.meta.url), { type: 'module' })) },
  cathedral: { box: [242, 392, -397, -208], make: async (w) => makeCathedral(w.city, w.ground, w.blocks, await w.materials(), w.base, w.cathedralData, w.cathedralBegun) },
  balco: { box: [-330, 290, 142, 950], shadow: true, make: async (w) => makeBalco(w.balcoPlan, w.ground, w.blocks, w.terrain, await w.materials()) },
  palmeres: { box: [202, 262, 118, 262], make: async (w) => makePalmeres(w.palmeresPlan, w.ground, w.blocks, w.terrain, await w.materials()) },
  ferrers: { box: [22, 178, -187, -58], make: async (w) => makeFerrers(w.ferrersPlan, w.ground, w.blocks, w.terrain, await w.materials()) },
  oldWalls: { box: [-97, 116, -310, -123], when: (w) => w.walls, make: async (w) => w.walls.makeOldWalls(w.wallsPlan, w.ground, w.blocks, w.terrain, await w.materials()) },   // only when their module could be loaded
  font: { box: [-15, 125, -127, 144], shadow: true, make: async (w) => makeFont(w.ground, w.blocks, await w.materials()) },
  coques: { box: null, make: async (w) => makeCoques(w.ground, w.blocks, await w.materials()) },   // made whatever the zone, and never changes
  august: { box: [-386, -317, -116, -80], make: async (w) => makeAugust(w.ground, w.blocks, await w.materials()) },   // the garden at Pau Casals
  unio: { box: [-332, -297, 278, 325], make: async (w) => makeUnio(w.ground, w.blocks, await w.materials()) },   // the island before Plaça del General Prim
  prim: { box: [-406, -287, 326, 398], make: async (w) => makePrim(w.primPlan, w.ground, w.blocks, w.terrain, await w.materials()) },
  santJoan: { box: [-381, -355, 328, 372], shadow: true, when: (w) => w.relief, make: async (w) => makeSantJoan(w.blocks, w.relief.fronts.materials) },   // belfry and cornices of Sant Joan, on Plaça del General Prim
};

/** A landmark that fills the box x0, x1, z0, z1; an empty group when it is out of the zone. */
export async function within(zone, box, make) {
  if (!zone || !box || zone.meets(...box)) return make();
  const none = new THREE.Group(); Object.assign(none.userData, { update: () => false, warm() {}, seats: [] }); return none;
}

/** Makes landmarks one after the other, in the order in which they are named: some change the ground or the walls that the next one asks for. */
export class Placed {
  constructor(world) { this.world = world; this.all = {}; }

  async raise(...names) {
    for (const n of names) {
      const { box, when, make } = SITES[n]; if (when && !when(this.world)) continue;
      this.world.scene.add(this.all[n] = await within(this.world.zone, box, () => make(this.world)));
    }
  }

  /** True when shadows have changed. */
  update(camera) {
    let changed = false;
    for (const [n, o] of Object.entries(this.all)) if (SITES[n].box && o.userData.update(camera) && SITES[n].shadow) changed = true;
    return changed;
  }
}
