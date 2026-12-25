import { drawClearing } from './clearing.js';

self.onmessage = ({ data: { list, size } }) => { const data = drawClearing(list, size); self.postMessage(data, [data.buffer]); };
