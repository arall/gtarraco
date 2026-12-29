import { listsOf } from './packed.js';
import { makeShells } from './shells.js';
import { tightReady } from '../engine/tighten.js';

self.onmessage = async ({ data }) => {
  await tightReady;
  const made = makeShells(data);
  self.postMessage(made, listsOf([...made.walls.filter(Boolean), ...made.clay, ...made.floors]));
};
