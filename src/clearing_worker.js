import { drawClearing } from './clearing.js';

self.onmessage = ({ data: { list, size } }) => { const made = drawClearing(list, size); self.postMessage(made, [made.data.buffer, made.index.buffer]); };
