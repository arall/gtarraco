import { packParts } from './paving_parts.js';

self.onmessage = ({ data: { outlines, cuts } }) => {
  const parts = packParts(outlines, cuts);
  self.postMessage(parts, [parts.end.buffer, parts.to.buffer, parts.xz.buffer]);
};
