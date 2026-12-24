// Takes triangles out of a closed mesh where they are missed least (edge collapse by quadric error, Garland and Heckbert 1997): thin(geometry, how many are left).
// Every point that stays keeps the normal and the `hollow` of the fine surface, so that the light still shows what the outline has lost.
import * as THREE from 'three';

export function thin(g, target) {
  const P = Float64Array.from(g.attributes.position.array), n = P.length / 3, I = Array.from(g.index.array), T = I.length / 3, Q = new Float64Array(n * 10), of = Array.from({ length: n }, () => []), dead = new Uint8Array(T), stamp = new Uint32Array(n), gone = new Uint8Array(n);
  const plane = (t) => { const [a, b, c] = [I[t * 3] * 3, I[t * 3 + 1] * 3, I[t * 3 + 2] * 3], u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), v = [0, 1, 2].map((k) => P[c + k] - P[a + k]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m); return [m, l, a]; };
  for (let t = 0; t < T; t++) {
    const [m, l, a] = plane(t); for (let k = 0; k < 3; k++) of[I[t * 3 + k]].push(t); if (l < 1e-14) continue;
    const [x, y, z] = m.map((v) => v / l), d = -(x * P[a] + y * P[a + 1] + z * P[a + 2]), q = [x * x, x * y, x * z, x * d, y * y, y * z, y * d, z * z, z * d, d * d];
    for (let k = 0; k < 3; k++) for (let i = 0; i < 10; i++) Q[I[t * 3 + k] * 10 + i] += q[i] * l;
  }
  const cost = (a, b, p) => { const q = (i) => Q[a * 10 + i] + Q[b * 10 + i], [x, y, z] = p; return q(0) * x * x + 2 * q(1) * x * y + 2 * q(2) * x * z + 2 * q(3) * x + q(4) * y * y + 2 * q(5) * y * z + 2 * q(6) * y + q(7) * z * z + 2 * q(8) * z + q(9); };
  const at = (a) => [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]];
  const best = (a, b) => {
    const q = (i) => Q[a * 10 + i] + Q[b * 10 + i], [A, B] = [at(a), at(b)], M = [[q(0), q(1), q(2)], [q(1), q(4), q(5)], [q(2), q(5), q(7)]], r = [-q(3), -q(6), -q(8)], det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]), D = det(M), size = Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]), mid = A.map((v, i) => (v + B[i]) / 2), tries = [A, B, mid];
    if (Math.abs(D) > 1e-18) { const p = [0, 1, 2].map((c) => det(M.map((row, i) => row.map((v, j) => (j === c ? r[i] : v)))) / D); if (Math.hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]) < size * 1.5) tries.push(p); }
    let c = Infinity, w; for (const p of tries) { const e = cost(a, b, p); if (e < c) { c = e; w = p; } } return [Math.max(c, 0) + size * size * 1e-9, w];
  };
  const heap = [], less = (a, b) => a[0] < b[0], push = (e) => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (!less(heap[i], heap[p])) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && less(heap[c + 1], heap[c])) c++; if (!less(heap[c], heap[i])) break; [heap[i], heap[c]] = [heap[c], heap[i]]; i = c; } } return top; };
  const edge = (a, b) => { const [c, p] = best(a, b); push([c, a, b, stamp[a], stamp[b], p]); };
  for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) { const a = I[t * 3 + k], b = I[t * 3 + (k + 1) % 3]; if (a < b) edge(a, b); }
  let left = T;
  while (left > target && heap.length) {
    const [, a, b, sa, sb, p] = pop(); if (gone[a] || gone[b] || stamp[a] !== sa || stamp[b] !== sb) continue;
    const ring = (v) => new Set(of[v].filter((t) => !dead[t]).flatMap((t) => [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]])), ra = ring(a), rb = ring(b); let shared = 0; for (const v of ra) if (rb.has(v) && v !== a && v !== b) shared++; if (shared !== 2) continue;
    // no face may turn over
    let bad = false; for (const v of [a, b]) for (const t of of[v]) { if (dead[t] || bad) continue; const f = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]]; if (f.includes(a) && f.includes(b)) continue; const [m, l] = plane(t), keep = at(v); P.set(p, v * 3); const [m2, l2] = plane(t); P.set(keep, v * 3); if (m[0] * m2[0] + m[1] * m2[1] + m[2] * m2[2] < 0.25 * l * l2) bad = true; } if (bad) continue;
    const [da, db] = [a, b].map((v) => Math.hypot(...at(v).map((q, i) => q - p[i]))); if (db < da) for (const [k, s] of [['normal', 3], ['hollow', 1]]) { const arr = g.attributes[k].array; for (let i = 0; i < s; i++) arr[a * s + i] = arr[b * s + i]; }
    P.set(p, a * 3); for (let i = 0; i < 10; i++) Q[a * 10 + i] += Q[b * 10 + i]; gone[b] = 1; stamp[a]++;
    for (const t of of[b]) { if (dead[t]) continue; const f = [0, 1, 2].map((k) => I[t * 3 + k]); if (f.includes(a)) { dead[t] = 1; left--; } else { I[t * 3 + f.indexOf(b)] = a; of[a].push(t); } }
    of[a] = of[a].filter((t) => !dead[t]); of[b] = []; for (const v of ring(a)) if (v !== a) edge(Math.min(a, v), Math.max(a, v));
  }
  const map = new Map(), out = { position: [], normal: [], hollow: [] }, index = [];
  for (let t = 0; t < T; t++) if (!dead[t]) for (let k = 0; k < 3; k++) { const v = I[t * 3 + k]; if (!map.has(v)) { map.set(v, map.size); out.position.push(...at(v)); out.normal.push(...g.attributes.normal.array.slice(v * 3, v * 3 + 3)); out.hollow.push(g.attributes.hollow.array[v]); } index.push(map.get(v)); }
  const r = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['hollow', 1]]) r.setAttribute(k, new THREE.BufferAttribute(new Float32Array(out[k]), s)); r.setIndex(index); return r;
}
