import { circusDetail } from './circus_head.js';
import { faces } from '../fronts/core.js';

self.onmessage = ({ data: { fields, names } }) => {
  for (const name of names) {
    const packed = circusDetail(name, fields);
    fields = null;
    // Sight and the renderer would otherwise scan the largest meshes on first use.
    for (const [kind, part] of Object.entries(packed.parts)) {
      const g = faces(part, kind);
      g.computeBoundingBox(); g.computeBoundingSphere();
      part.bounds = [g.boundingBox.min.toArray(), g.boundingBox.max.toArray(), g.boundingSphere.center.toArray(), g.boundingSphere.radius];
    }
    const buffers = Object.values(packed.parts).flatMap(p => [p.index.buffer, ...Object.values(p.points).map(a => a.buffer)]);
    self.postMessage({ name, packed }, buffers);
  }
};
