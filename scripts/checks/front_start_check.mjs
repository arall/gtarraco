// node scripts/checks/front_start_check.mjs — exercise initial streaming without starting a browser.
import assert from 'node:assert/strict';
import { StreetFronts } from '../../src/fronts/street.js';

const fronts = new StreetFronts({});
const sent = [];
for (const x of [150, 90, 2]) fronts.tiles.set(String(x), { key:String(x), x, z:0 });
fronts.want = t => { sent.push(t.x); t.asked = true; };
fronts.begun = fronts.ahead(0,0);
await fronts.begun;
assert.deepEqual(sent,[2,90]);
fronts.back('2',null);
await fronts.ready();
assert.equal(fronts.tiles.get('90').asked,true);
fronts.back('90',{ parts:{} });
assert.equal(fronts.come.length,1);

const late = new StreetFronts({});
let resolve;
late.hired = new Promise(done => { resolve = done; });
late.begun = late.ahead(0,0);
await late.ready();
late.x = 345;
resolve();
await late.begun;
assert.equal(late.x,345);
