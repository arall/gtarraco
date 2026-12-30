import { lighterReady } from '../engine/lighter.js';
import { tightReady } from '../engine/tighten.js';
import { packShapes, shapes } from './car.js';

self.onmessage = async ({ data }) => {
  await Promise.all([tightReady, lighterReady]);
  const made = Object.fromEntries(Object.entries(data).map(([name, entry]) => [name, packShapes(shapes(entry))]));
  self.postMessage(made, Object.values(made).flatMap((m) => [...m.points.map(([, list]) => list.buffer), ...m.lists.map((list) => list.buffer)]));
};
