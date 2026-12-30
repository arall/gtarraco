/** Upload static maps one per frame on the way to a landmark. A jump straight there
 * still draws the original materials: three uploads anything it needs as usual. */
export function onApproach(renderer, [x, z], reach, textures) {
  const remaining = [...new Set(textures)];
  return (position) => {
    const dx = position.x - x, dz = position.z - z;
    if (remaining.length && dx * dx + dz * dz <= reach * reach) {
      renderer.initTexture(remaining[remaining.length - 1]);
      remaining.pop();
    }
    return remaining.length > 0;
  };
}
