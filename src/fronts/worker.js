// Builds fronts away from the frame. The parts measure words on a canvas: here that is one without a page.
import { decode } from './binary.js';
self.document ??= { createElement: () => new OffscreenCanvas(16, 16) };
const { loadParts } = await import('./core.js'), { make, whole } = await import('./make.js');
await loadParts();
// Keep packed geometry for revisits. Transfers detach buffers, so only send copies of cached entries.
const recent = new Map(), budget = 24 * 1024 * 1024;
let bytes = 0;
const buffers = made => Object.values(made.parts).flatMap(p => [p.index.buffer, ...Object.values(p.points).map(a => a.buffer)]);
// Vite fingerprints the worker and its imports in production. Never reuse a dev build.
const disk = import.meta.env.PROD && new Promise(resolve => {
  try {
    const request = indexedDB.open('tarraco-far-fronts', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('tiles');
    request.onerror = request.onblocked = () => resolve(null);
    request.onsuccess = () => resolve(request.result);
  } catch { resolve(null); }
});

const root = new URL(`${import.meta.env.BASE_URL}local/packed/`, self.location.origin);
const packed = import.meta.env.VITE_PACKED && self.DecompressionStream &&
  fetch(new URL('index.json', root), { cache: 'no-cache' }).then(r => r.json()).catch(() => null);
async function distant(id, walls) {
  const file = (await packed)?.[id];
  if (file) {
    try {
      const response = await fetch(new URL(file, root));
      if (response.ok) return decode(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    } catch { /* Missing or truncated files are rebuilt from descriptions. */ }
  }
  const db = await disk;
  if (!db) return make(walls, false, false);
  const specs = await Promise.all(walls.map(w => whole(w.spec)));
  if (specs.some(s => !s)) return make(walls, false, false);
  const input = walls.map((w,i) => ({...w, spec: specs[i]}));
  const version = JSON.stringify([self.location.href, input]);
  const saved = await new Promise(resolve => {
    try {
      const read = db.transaction('tiles').objectStore('tiles').get(id);
      read.onsuccess = () => resolve(read.result);
      read.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
  if (saved?.version === version) return saved.made;
  const made = await make(input, false, false);
  try {
    // IndexedDB snapshots the typed arrays before postMessage transfers ownership.
    const tx = db.transaction('tiles', 'readwrite');
    tx.onerror = e => e.preventDefault();
    tx.objectStore('tiles').put({ version, made }, id);
  } catch { /* Storage is optional. */ }
  return made;
}
self.onmessage = async ({ data: { id, walls, fine, mid } }) => {
  let made = null;
  try {
    const key = fine && JSON.stringify([walls, mid]);
    const hit = key && recent.get(key);
    if (hit) {
      recent.delete(key); recent.set(key, hit);
      self.postMessage({ id, made: hit.made });
      return;
    }
    made = fine ? await make(walls, fine, mid) : await distant(id, walls);
    if (key && !made.none.length && !recent.has(key)) {
      const size = buffers(made).reduce((n,b) => n + b.byteLength, key.length * 2 + 1024);
      if (size <= budget) {
        recent.set(key, { made, size }); bytes += size;
        while (bytes > budget) {
          const first = recent.keys().next().value;
          bytes -= recent.get(first).size; recent.delete(first);
        }
        self.postMessage({ id, made });
        return;
      }
    }
  } catch (e) { console.error('front', walls[0].spec.wall, e.message); }
  self.postMessage({ id, made }, made ? buffers(made) : []);
};
self.postMessage({ ready: true });
