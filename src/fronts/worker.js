// Builds fronts away from the frame. The parts measure words on a canvas: here that is one without a page.
self.document ??= { createElement: () => new OffscreenCanvas(16, 16) };
const { loadParts } = await import('./core.js'), { make } = await import('./make.js');
await loadParts();
self.onmessage = async ({ data: { id, walls, fine, mid } }) => {
  let made = null;
  try { made = await make(walls, fine, mid); } catch (e) { console.error('front', walls[0].spec.wall, e.message); }
  self.postMessage({ id, made }, made ? Object.values(made.parts).flatMap((p) => [p.index.buffer, ...Object.values(p.points).map((a) => a.buffer)]) : []);
};
self.postMessage({ ready: true });
