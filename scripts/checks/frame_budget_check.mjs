import assert from 'node:assert/strict';
import { FrameBudget } from '../../src/engine/frame_budget.js';

const b = new FrameBudget();
const run = (frames, ms) => { for (let i=0; i<frames; ++i) b.sample(ms); };
for (let i=0; i<10; ++i) { run(80,16.7); run(10,80); }
assert.equal(b.changes,0);
run(90,30); b.sample(300); run(90,30);
assert.equal(b.scale,1);
run(90,30);
assert.equal(b.scale,.85);
run(360,16.7);
assert.equal(b.scale,.85);
run(90,16.7);
assert.equal(b.scale,1);
assert.equal(b.changes,2);
