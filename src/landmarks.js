import * as THREE from 'three';

import * as arena from './landmarks/arena.js';
import * as fishing from './landmarks/fishing.js';
import * as crane from './landmarks/port_crane.js';
import * as mercat from './landmarks/mercat.js';
import * as bus from './landmarks/bus_station.js';
import * as camp from './landmarks/camp_mart.js';
import * as imperial from './landmarks/imperial_square.js';
import * as marina from './landmarks/marina.js';
import * as miracle from './landmarks/miracle.js';
import * as moll from './landmarks/moll_costa.js';
import * as pere from './landmarks/sant_pere.js';
import * as rafael from './landmarks/sant_rafael.js';
import * as urv from './landmarks/urv.js';
import * as courtyard from './landmarks/urv_plaza.js';
import * as portMuseum from './landmarks/port_museum.js';
import * as serralloWalk from './landmarks/serrallo_walk.js';

const sites = [
  [portMuseum, -802, 685, 45], [serralloWalk, -1174, 808, 25],
  [courtyard, -350, -700, 45],
  [crane, -840, 668, 25],
  [fishing, -1156, 898, 110], [mercat, -463, 53, 65],
  [arena, -771, 211, 60], [bus, -848, -216, 80], [camp, 135, -406, 55],
  [imperial, -754, -308, 50], [marina, -781, 804, 220], [miracle, 236, 388, 95],
  [moll, -705, 754, 160], [pere, -1194, 775, 40], [rafael, -1073, -175, 45], [urv, -375, -684, 140],
];

export function makeLandmarks(city, ground, blocks, skip, zone) {
  const group = new THREE.Group();
  group.name = 'City landmarks';
  for (const [site, x, z, r] of sites) {
    if (zone && !zone.meets(x-r, x+r, z-r, z+r)) continue;
    const model = site.makeSite(city, ground, blocks);
    group.add(model);
    for (const id of site.skip) skip.add(id);
  }
  // Keep the original collision outlines when replacing generic architecture.
  const replaced = new Set(sites.flatMap(([site]) => [...site.skip]));
  for (const b of city.buildings) {
    if (b.gone || !replaced.has(b.id) || !skip.has(b.id)) continue;
    for (const ring of b.r) for (let i = 0; i < ring.length; i += 2) {
      const j = (i + 2) % ring.length;
      blocks.add([ring[i], ring[i+1]], [ring[j], ring[j+1]], b.t);
    }
  }
  return group;
}
