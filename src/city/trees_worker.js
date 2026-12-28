import { growAll } from './trees.js';

self.onmessage = ({ data }) => {
  const grown = growAll(data);
  self.postMessage(grown, grown.flatMap((l) => [...l.near, ...l.far]).flatMap(([, p]) => [p.index.buffer, ...Object.values(p.points).map(([list]) => list.buffer)]));
};
