/** Says whether `p` {x, y, z} has gone `step` metres since the last time it said so: what lies far away need not be measured again in every picture. */
export function steps(step = 1) {
  let x = NaN, y = NaN, z = NaN;
  return (p) => {
    if ((p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2 < step * step) return false;
    ({ x, y, z } = p); return true;
  };
}
