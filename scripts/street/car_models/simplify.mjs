// Takes triangles out of meshes while their light stays: node simplify.mjs IN.bin OUT.bin   (called by lighten.py)
// IN: a line of JSON, spaces to a multiple of 4, then for each mesh its points, normals (float32 x 3) and triangles (uint32 x 3). OUT the triangles that are left.
import { readFileSync, writeFileSync } from 'node:fs'
import { MeshoptSimplifier as M } from 'meshoptimizer'

await M.ready
const [, , from, to] = process.argv
const all = readFileSync(from), end = all.indexOf(10), head = JSON.parse(all.subarray(0, end).toString())
let at = end + 1
const take = (Kind, n) => { const a = new Kind(all.buffer.slice(all.byteOffset + at, all.byteOffset + at + n * 4)); at += n * 4; return a }
const out = [], many = []
for (const m of head) {
  const p = take(Float32Array, m.points * 3), n = take(Float32Array, m.points * 3), t = take(Uint32Array, m.triangles * 3)
  let left = t
  if (m.error > 0) left = M.simplifyWithAttributes(t, p, 3, n, 3, [m.light, m.light, m.light], null, (m.most || 0) * 3, m.error, ['ErrorAbsolute', ...(m.flags || [])])[0]
  out.push(Buffer.from(left.buffer, left.byteOffset, left.byteLength)); many.push(left.length / 3)
}
writeFileSync(to, Buffer.concat([Buffer.from(JSON.stringify(many) + '\n'), ...out]))
