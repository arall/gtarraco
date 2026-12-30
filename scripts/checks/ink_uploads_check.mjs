import assert from 'node:assert/strict';
import * as THREE from 'three';
import { InkUploads } from '../../src/engine/ink_uploads.js';

const data = new Uint8Array(16 * 16 * 3), map = new THREE.DataArrayTexture(data, 16, 16, 3);
map.format = THREE.RedFormat; map.generateMipmaps = true; map.needsUpdate = true;
const props = {}, copies = [], dest = data.slice(), dirty = new Set();
const renderer = {
  properties: new Map([[map, props]]),
  copyTextureToTexture(source, target, box, point) {
    assert.equal(source.image.data, data); assert(source.isData3DTexture);
    assert.equal(target, map); assert.deepEqual(point, box.min);
    assert.equal(box.max.z, box.min.z + 1);
    copies.push([box.min.toArray(), box.max.toArray(), target.mipmapsAutoUpdate]);
    for (let j = point.y; j < box.max.y; j++) {
      const row = 16 * (point.z * 16 + j);
      dest.set(data.subarray(row + point.x, row + box.max.x), row + point.x);
    }
  },
};
const uploads = new InkUploads(renderer, map);
const mark = (p, x, y, w, h) => { dirty.add(p); uploads.mark(p, x, y, w, h); };
mark(0, 0, 0, 2, 2); assert.equal(uploads.send(dirty), false); dirty.clear();
Object.assign(props, { __webglTexture: {}, __version: map.version });
for (const [p,x,y,w,h] of [[2,13,12,3,4],[2,3,10,2,2],[0,0,0,1,1]]) {
  mark(p,x,y,w,h);
  for (let j = y; j < y+h; j++) data.fill(255, (p*16+j)*16+x, (p*16+j)*16+x+w);
}
assert(uploads.send(dirty));
assert.deepEqual(copies, [[[3,10,2],[16,16,3],false],[[0,0,0],[1,1,1],true]]);
assert.deepEqual(dest, data);
mark(0,0,0,1,1); mark(2,1,1,1,1);
renderer.copyTextureToTexture = () => { throw Error('interrupted'); };
assert.throws(() => uploads.send(dirty), /interrupted/);
assert.equal(map.mipmapsAutoUpdate, true); assert.equal(uploads.send(dirty), false);
mark(0,0,0,1,1); mark(2,1,1,1,1); map.addLayerUpdate(2);
assert.equal(uploads.send(dirty), false);
console.log('Ink uploads: exact bytes, rectangles, one mipmap update, pending pages and interruption passed.');
