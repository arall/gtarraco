import assert from 'node:assert/strict';
import { levels } from '../../src/city/paving.js';

const plan = {
  ends: [[0, 0, 1, 0]], blend: 1, dips: [[5, 0, 1, 0, 1, 1, 0.03]],
  slopes: [[0,0,0,-1,4,.1],[0,0,0,1,4,.1]], vales: [[1,0,10,0,3,3,.01,.2]],
};
let calls = 0;
const step = (x,z) => .1 + x * .001 + z * .002;
const level = levels(plan, null, (x,z) => { calls++; return step(x,z); });
const under = new Float64Array(3);
for (const x of [-2.51,-2.5,-2,0,1,1.01,2.5,3.99,4,4.1,5,5.8,7,10]) {
  for (const z of [-2,0,.1,2]) for (const h of [0,.05,.051,.12,.19,.2,.25]) {
    const t = Math.min(1,Math.max(0,(level.way(x,z)-1)/3)), e = t*t*(3-2*t);
    level.under(x,z,h,h>.19,under,0);
    const old = .014 + (h>.05 ? step(x,z) : 0);
    const expected = e ? (under[0]-under[1]-level.hollow(x,z,h)-.12)*e+(1-e)*old : old;
    calls = 0;
    assert.equal(level.area(x,z,h),expected);
    assert.equal(calls,Number(e!==1 && h>.05));
  }
}
const full = levels({ends:[],dips:[]},null,()=>assert.fail('Unneeded terrain sample'));
assert.equal(full.area(0,0,.12),0);
console.log('Paving: 392 heights and call counts match across transitions, dips, slopes and channels.');
