import { Front, Yard, buildFront, seedOf } from './core.js';

const read = new Map(), KEEP = 40;

/** The whole description of a wall: the index of the game holds what the houses need and the name of the file where the rest is. */
export async function whole(spec) {
  if (!spec.tile) return spec;
  if (!read.has(spec.tile)) read.set(spec.tile, fetch(`${import.meta.env.BASE_URL}local/front_tiles/${spec.tile}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }));
  const file = read.get(spec.tile);
  read.delete(spec.tile); read.set(spec.tile, file);
  if (read.size > KEEP) read.delete(read.keys().next().value);
  try { return (await file)[spec.wall]; } catch (e) { read.delete(spec.tile); console.error('front tile', spec.tile, e.message); return null; }
}

/** Builds walls into one lot of faces. `cuts`: where each wall begins in every part, and at last the end; `none`: walls without a description. */
export async function make(walls, fine, mid) {
  const specs = await Promise.all(walls.map((w) => whole(w.spec))), yard = new Yard(), cuts = [], none = [];
  const mark = () => cuts.push({ words: yard.words.length, ...Object.fromEntries(Object.entries(yard.parts).map(([k, p]) => [k, p.position.length / 3])) });
  walls.forEach(({ left, right, foot, street }, i) => {
    mark();
    if (specs[i]) buildFront(Object.assign(new Front(yard, left, right, foot, fine, seedOf(specs[i].wall), mid), { street }), specs[i]); else none.push(i);
  });
  mark();
  return { ...yard.pack(), cuts, none };
}
