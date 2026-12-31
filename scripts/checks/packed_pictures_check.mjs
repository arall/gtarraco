// Pictures of the ground packed for the card: what comes back of plain, slanting and edged blocks, the sizes of every level, and that light is averaged, not numbers.
import assert from 'node:assert/strict';
import { half, packBlocks, packPicture, unpackBlocks } from '../../src/engine/bc7.js';

const paint = (w, h, f) => { const a = new Uint8Array(w * h * 4); for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) a.set([...f(x, y), 255], o); return a; };
const fault = (a, b) => { let most = 0; for (let i = 0; i < a.length; i++) if (i % 4 < 3) most = Math.max(most, Math.abs(a[i] - b[i])); return most; };
const there = (a, w, h) => unpackBlocks(packBlocks(a, w, h), w, h);

for (const c of [[0, 0, 0], [255, 255, 255], [255, 0, 0], [0, 255, 3], [127, 128, 126], [17, 200, 91]]) { const a = paint(8, 8, () => c); assert.ok(fault(a, there(a, 8, 8)) <= 1, `plain ${c}`); }
const slope = paint(16, 16, (x, y) => [x * 16, 255 - x * 16, y * 0 + 40]); assert.ok(fault(slope, there(slope, 16, 16)) <= 3, 'slope');
// The mask: a road beside a pavement, with a soft edge. What counts is the side of the threshold.
const edge = paint(16, 16, (x, y) => { const v = Math.max(0, Math.min(255, (x + y * 0.4 - 9) * 60)); return [v, 255 - v, 0]; }), back = there(edge, 16, 16);
for (let i = 0; i < edge.length; i += 4) if (Math.abs(edge[i] - 127) > 12) assert.equal(edge[i] > 127, back[i] > 127, 'side of the kerb');
for (const side of [1, 2]) { const a = paint(side, side, () => [90, 60, 30]); assert.equal(packBlocks(a, side, side).length, 16); assert.ok(fault(a, there(a, side, side)) <= 1); }

const sizes = packPicture(paint(24, 8, () => [10, 20, 30]), 24, 8, true).map((m) => [m.width, m.height, m.data.length]);
assert.deepEqual(sizes, [[24, 8, 192], [12, 4, 48], [6, 2, 32], [3, 1, 16], [1, 1, 16]]);
const board = paint(2, 2, (x, y) => ((x + y) % 2 ? [255, 255, 255] : [0, 0, 0]));
assert.equal(half(board, 2, 2, false).data[0], 128); assert.ok(Math.abs(half(board, 2, 2, true).data[0] - 188) <= 1, 'half the light is 188');
console.log('Packed pictures: blocks, kerbs, sizes and means passed.');
