// node scripts/checks/paving_worker_check.mjs — check ordering, double precision and fallback without a browser.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { heavyOutline, split, packParts, installParts } from '../../src/city/paving_parts.js';
import { prepareParts } from '../../src/city/paving_prepare.js';

const square = (x, z, d) => [[x, z], [x + d, z], [x + d, z + d], [x, z + d]];
const survey = JSON.parse(readFileSync(new URL('../../public/city/ground/rambla_west.json', import.meta.url)));
const outlines = [[square(-32, -32, 32), square(-23.123456789, -18, 5).reverse()], [square(1, 1, 2)],
  [square(0, 0, 16)], ...survey.outline];
const cuts = [square(-40, -35, 13), square(0, 0, 4), square(5.1111111111, 6, 4).reverse()];
assert.equal(heavyOutline({ p: [Array(2049)] }), false);
assert.equal(heavyOutline({ p: [Array(2050)] }), true);
assert.equal(heavyOutline({ p: [Array(2044), square(0, 0, 1)] }), true);
assert.equal(heavyOutline({ p: [Array(2043), square(0, 0, 1)] }), false);
assert.ok(survey.areas.some(heavyOutline));
assert.ok(survey.areas.some(q => !heavyOutline(q)));
const expected = outlines.map(p => split(p, cuts));
assert.equal(expected[1].length, 0);
assert.ok(expected.some(polys => polys.some(p => p.length > 3)));
const unpack = ({ from, stop, xz, to }) => {
  const list = [];
  for (let i = from; i < stop; i++) {
    const poly = [];
    for (let j = to[i]; j < to[i + 1]; j += 2) poly.push([xz[j], xz[j + 1]]);
    list.push(poly);
  }
  return list;
};
const items = () => outlines.map(p => ({ p }));
const packed = packParts(outlines, cuts), direct = items();
installParts(direct, packed);
assert.deepEqual(direct.map(q => unpack(q.parts)), expected);

let received, request, instance, terminated = 0;
globalThis.self = { postMessage(value, transfer) {
  received = structuredClone(value, { transfer });
  assert.equal(transfer.length, 3);
  assert.ok(transfer.every(b => b.byteLength === 0));
} };
await import('../../src/city/paving_worker.js');
globalThis.Worker = class {
  constructor() { instance = this; }
  postMessage(data) { request = structuredClone(data); }
  terminate() { terminated++; }
};
const pieces = items();
prepareParts(pieces, cuts);
assert.deepEqual(request, { outlines, cuts });
// The first tile needed this piece before the worker replied.
pieces[0].parts = expected[0];
self.onmessage({ data: request });
instance.onmessage({ data: received });
assert.equal(pieces[0].parts, expected[0]);
assert.deepEqual(pieces.slice(1).map(q => unpack(q.parts)), expected.slice(1));
assert.equal(terminated, 1);
for (const fail of ['onerror', 'onmessageerror']) {
  const pending = items(); prepareParts(pending, cuts); instance[fail]();
  assert.ok(pending.every(q => q.parts === undefined));
}
globalThis.Worker = class extends Worker { postMessage() { throw Error('cannot clone'); } };
prepareParts(items(), cuts); assert.equal(terminated, 4);
delete globalThis.Worker;
const fallback = items(); prepareParts(fallback, cuts);
assert.deepEqual(fallback.map(q => q.parts ?? split(q.p, cuts)), expected);
console.log(`${expected.flat().length} polygons matched, including holes, empty cuts, worker transfers, late replies and fallback.`);
