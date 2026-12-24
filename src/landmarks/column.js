import { blob, block, noise, slab } from './figure.js';

/** The Roman column at the head of the Passeig de Sant Antoni: seven worn drums on an Attic base and two blocks. Joints and widths read in four panoramas (5 cm); metres over the paving. */
const DRUMS = [[1.04, 2.21, 0.37], [2.21, 2.93, 0.365], [2.93, 3.6, 0.355], [3.6, 4.58, 0.35], [4.58, 5.6, 0.335], [5.6, 6.2, 0.32]], BARE = [[1.05, 2.0], [2.3, 2.9]];
export function column() {
  const drums = DRUMS.map(([a, b, r], i) => ({ name: `drum${i}`, shapes: [{ ...slab([0.012 * Math.sin(i * 2.6), a + 0.008, 0.012 * Math.cos(i * 3.1)], [0.012 * Math.sin(i * 2.6), b - 0.008, 0.012 * Math.cos(i * 3.1)], [1, 0, 0], [r, r], [r, r], 0.01), flat: true },
    ...(i === 5 ? [blob([0, b, 0], [r * 0.95, 0.09, r * 0.95], undefined, 0.06)] : [])],
  skin: (x, y, z) => { const bare = BARE.some(([p, q]) => y > p && y < q) ? 0.35 : 1, edge = Math.min(y - a, b - y); return -0.017 * bare * Math.abs(Math.sin(Math.atan2(x, z) * 12)) ** 0.7 - 0.035 * Math.max(0, noise(x * 5 + i, y * 5, z * 5) - 0.55) - 0.03 * Math.max(0, 1 - edge / 0.06) * noise(x * 9, y * 3 + i, z * 9); } }));
  const worn = (x, y, z) => 0.05 * (noise(x * 6, y * 7, z * 6) - 0.62), round = (y, h, r) => ({ ...slab([0, y, 0], [0, y + h, 0], [1, 0, 0], [r, r], [r, r], 0.03), flat: true });
  return [...drums, { name: 'base', skin: worn, shapes: [round(0.83, 0.1, 0.5), round(0.9, 0.16, 0.43), round(0.7, 0.14, 0.58), block([0, 0.62, 0], [0.62, 0.09, 0.6], 0.04, undefined, 0.02)] },
    { name: 'foot', skin: worn, shapes: [block([-0.33, 0.24, 0], [0.4, 0.31, 0.72], 0.05)] }, { name: 'foot2', skin: worn, shapes: [block([0.42, 0.22, 0], [0.34, 0.3, 0.7], 0.05)] }];
}
