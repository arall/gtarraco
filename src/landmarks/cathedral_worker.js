import { Kit } from './cathedral_kit.js';
import { MAKERS } from './cathedral_parts.js';
import { buffers, measure } from '../city/packed.js';

self.onmessage = () => {
  const made = {}, all = [];
  for (const [name, make] of Object.entries(MAKERS)) made[name] = [true, false].map((fine) => {
    const k = new Kit(fine); make(k);
    const packed = k.pack();
    for (const p of [packed.stone, packed.panes]) if (p) all.push(...buffers(measure(p)));
    return { packed, saints: k.saints };
  });
  self.postMessage(made, all);
};
