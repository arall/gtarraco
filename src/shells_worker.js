import { listsOf } from './packed.js';
import { makeShells } from './shells.js';

self.onmessage = ({ data }) => {
  const made = makeShells(data);
  self.postMessage(made, listsOf([...made.walls.filter(Boolean), ...made.clay, ...made.floors]));
};
