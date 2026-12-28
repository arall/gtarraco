// Bakes the figures of src/landmarks/roger.js into public/city/roger.bin: node scripts/landmarks/roger.mjs. Run it after changing a pose there.
import { writeFileSync } from 'node:fs';
import { carve, pack } from '../../src/landmarks/figure.js';
import { admiral, gooseboy } from '../../src/landmarks/roger.js';
import { thin } from './thin_mesh.mjs';

const fine = carve(admiral(), 0.032); console.log('carved', fine.index.count / 3);
const near = thin(fine, 24000), out = { admiral: near, admiral_far: thin(near.clone(), 5000), gooseboy: thin(carve(gooseboy(), 0.02), 6000) };
for (const [k, g] of Object.entries(out)) { g.computeBoundingBox(); console.log(k, g.index.count / 3, g.boundingBox.max.y.toFixed(2)); }
writeFileSync('public/city/roger.bin', pack(out));
