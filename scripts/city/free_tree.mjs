// node scripts/city/free_tree.mjs export.glb src/city/sycamore.json
// Keep the distribution of leaves in a Free Tree crown. See docs/vegetation.md.
import { readFileSync, writeFileSync } from 'node:fs';

const [, , input, output] = process.argv;
const file = readFileSync(input), end = 20 + file.readUInt32LE(12);
const { meshes, materials, accessors, bufferViews } = JSON.parse(file.toString('utf8', 20, end));
const points = [];
for (const mesh of meshes) for (const part of mesh.primitives) {
  if (!['canopy_spray', 'fringe_mask'].includes(materials[part.material].name)) continue;
  const a = accessors[part.attributes.POSITION], view = bufferViews[a.bufferView];
  if (a.componentType !== 5126 || a.type !== 'VEC3' || a.sparse) throw Error('Expected float positions');
  const start = end + 8 + (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
  for (let i = 0; i < a.count; i++) points.push([0, 4, 8].map(offset => file.readFloatLE(start + i * (view.byteStride ?? 12) + offset)));
}
if (!points.length) throw Error('Missing leaf meshes');

// Fit the foliage to the measured crown width and height independently.
for (const axis of [0, 1, 2]) {
  let lo = Infinity, hi = -Infinity;
  for (const p of points) { lo = Math.min(lo, p[axis]); hi = Math.max(hi, p[axis]); }
  if (!(hi > lo)) throw Error('Empty crown axis');
  for (const p of points) p[axis] = 2 * (p[axis] - lo) / (hi - lo) - 1;
}

// Each successive point covers the largest gap. Even short prefixes span the crown.
const distance = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
const centres = [points[0]], nearest = new Float64Array(points.length).fill(Infinity);
while (centres.length < 26) {
  let far = 0;
  points.forEach((p, i) => {
    nearest[i] = Math.min(nearest[i], distance(p, centres.at(-1)));
    if (nearest[i] > nearest[far]) far = i;
  });
  centres.push(points[far]);
}
// Move the centres into the sprays, away from isolated leaf tips.
for (let pass = 0; pass < 4; pass++) {
  const sums = centres.map(() => [0, 0, 0, 0]);
  for (const p of points) {
    let best = 0;
    for (let i = 1; i < centres.length; i++) if (distance(p, centres[i]) < distance(p, centres[best])) best = i;
    const sum = sums[best];
    for (let j = 0; j < 3; j++) sum[j] += p[j];
    sum[3]++;
  }
  sums.forEach((s, i) => { if (s[3]) centres[i] = s.slice(0, 3).map(v => v / s[3]); });
}
writeFileSync(output, JSON.stringify(centres.map(p => p.map(v => +v.toFixed(3)))) + '\n');
