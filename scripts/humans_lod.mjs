// Adds lighter versions to the people of the crowd: fewer triangles over the same points. usage: node scripts/humans_lod.mjs passer passer_m   (after scripts/humans.py)
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

await MeshoptSimplifier.ready;
for (const name of process.argv.slice(2)) {
  const path = `public/people/humans/${name}.glb`, file = readFileSync(path), n = file.readUInt32LE(12), doc = JSON.parse(file.subarray(20, 20 + n)); let bin = file.subarray(28 + n);
  const read = (i, T, w) => { const a = doc.accessors[i], v = doc.bufferViews[a.bufferView]; return new T(bin.buffer.slice(bin.byteOffset + v.byteOffset, bin.byteOffset + v.byteOffset + v.byteLength)).subarray(0, a.count * w); };
  const { attributes: A, indices } = doc.meshes[0].primitives[0], P = read(A.POSITION, Float32Array, 3), N = read(A.NORMAL, Float32Array, 3), U = read(A.TEXCOORD_0, Float32Array, 2), I = Uint32Array.from(read(indices, doc.accessors[indices].componentType === 5125 ? Uint32Array : Uint16Array, 1));
  const extra = new Float32Array(P.length / 3 * 5); for (let i = 0; i < P.length / 3; i++) extra.set([N[3 * i], N[3 * i + 1], N[3 * i + 2], U[2 * i], U[2 * i + 1]], 5 * i);
  const lods = [], sizes = [I.length / 3];
  for (const [share, error] of [[7000, 0.02], [1400, 0.12]]) {
    const [out] = MeshoptSimplifier.simplifyWithAttributes(I, P, 3, extra, 5, [0.3, 0.3, 0.3, 1, 1], null, share * 3, error, ['Prune']), data = Buffer.from(Uint32Array.from(out).buffer); sizes.push(out.length / 3);
    doc.bufferViews.push({ buffer: 0, byteOffset: bin.length, byteLength: data.length, target: 34963 }); doc.accessors.push({ bufferView: doc.bufferViews.length - 1, componentType: 5125, count: out.length, type: 'SCALAR' }); lods.push(doc.accessors.length - 1); bin = Buffer.concat([bin, data]);
  }
  doc.meshes[0].extras = { lods }; doc.buffers[0].byteLength = bin.length; let json = Buffer.from(JSON.stringify(doc)); json = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 32)]);
  const head = Buffer.alloc(20), mid = Buffer.alloc(8); head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + json.length + bin.length, 8); head.writeUInt32LE(json.length, 12); head.write('JSON', 16); mid.writeUInt32LE(bin.length); mid.write('BIN\0', 4);
  writeFileSync(path, Buffer.concat([head, json, mid, bin])); console.log(name, sizes);
}
