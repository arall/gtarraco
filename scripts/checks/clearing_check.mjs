// Synthetic raster with independent red and green coverage. Check every texel
// of every tile, including its one-pixel border and absent neighbours.
import assert from 'node:assert/strict';
import { PAGE, RIMMED, SHEET, ACROSS, drawClearing, sizeOf } from '../../src/city/clearing.js';

const point = (x,z) => [x / 5,z / 5];
const shape = [[[point(10,10),point(5*PAGE-10,10),point(5*PAGE-10,5*PAGE-10),point(10,5*PAGE-10)]]];
const list = [{ outline: shape, clear: shape }], size = sizeOf(list);
assert.deepEqual([size.x0,size.z0,size.cols,size.rows],[0,0,5,5]);
const dots = new Map();
const dot = (x,y,r,g) => dots.set(`${x},${y}`, [r,g]);
dot(2*PAGE-1,2*PAGE-1,255,0);
dot(3*PAGE,2*PAGE,0,129);
dot(2*PAGE+3,2*PAGE+4,11,254);
dot(4*PAGE-1,3*PAGE-1,30,60);
let channel = 0;
globalThis.OffscreenCanvas = class {
  getContext() { return {
    fillRect() {}, beginPath() {}, lineTo() {}, moveTo() {}, closePath() {}, fill() {},
    getImageData(x,y,w,h) {
      const data = new Uint8ClampedArray(w*h*4);
      for (const [key,values] of dots) {
        const [i,j] = key.split(',').map(Number);
        data[((j-8)*w+i-8)*4] = values[channel];
      }
      channel = 1-channel;
      return { data };
    },
  }; }
};
const { data,index } = drawClearing(list,size);
assert.equal(index[0],0);
assert(index[2*5+1] && index[1*5+2] && index[3*5+4]);
assert.equal(new Set(index).size-1,index.filter(Boolean).length);
for (let i=0;i<index.length;i++) {
  const n = index[i]-1;
  const left = n%ACROSS*RIMMED, top = Math.floor(n/ACROSS)*RIMMED;
  for (let y=0;y<RIMMED;y++) for (let x=0;x<RIMMED;x++) {
    const expected = dots.get(`${(i%5)*PAGE+x-1},${Math.floor(i/5)*PAGE+y-1}`);
    const at = ((top+y)*SHEET + left+x)*2;
    for (let c=0;c<2;c++) assert.equal(n<0 ? 0 : data[at+c], expected?.[c] ?? 0);
  }
}
assert.equal(data.length,SHEET*SHEET*2);
console.log('Clearing: both channels, empty pages, adjacent edges and diagonal corners passed.');
