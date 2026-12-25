// JSON describes the cuts and lettering. Vertex and index streams follow in native format.
const types = { Float32Array, Uint16Array, Int16Array, Uint32Array };
export function encode(tile) {
  const arrays = [];
  const header = new TextEncoder().encode(JSON.stringify(tile, (_, v) => {
    if (!ArrayBuffer.isView(v)) return v;
    arrays.push(v);
    return { streamType: v.constructor.name, length: v.length };
  }));
  return new Blob([new Uint32Array([header.length]), header, ...arrays]);
}

export function decode(buffer) {
  const length = new DataView(buffer).getUint32(0, true);
  let at = 4 + length;
  const tile = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length)), (_, v) => {
    if (!v?.streamType) return v;
    const Type = types[v.streamType], start = at;
    at += Type.BYTES_PER_ELEMENT * v.length;
    if (at > buffer.byteLength) throw Error('Short geometry stream');
    return new Type(buffer.slice(start, at));
  });
  if (at !== buffer.byteLength) throw Error('Unexpected geometry stream');
  return tile;
}
