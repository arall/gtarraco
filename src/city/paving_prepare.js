import { installParts } from './paving_parts.js';

/** The ride never waits for the worker. A missing answer uses the original synchronous split. */
export function prepareParts(pieces, cuts) {
  if (!pieces.length || typeof Worker === 'undefined') return;
  let worker;
  try {
    worker = new Worker(new URL('./paving_worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      worker.terminate();
      installParts(pieces, data);
    };
    worker.onerror = worker.onmessageerror = () => worker.terminate();
    worker.postMessage({ outlines: pieces.map(q => q.p), cuts });
  } catch { worker?.terminate(); }
}
