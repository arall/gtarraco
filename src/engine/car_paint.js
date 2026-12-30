/** Keep the drawing instructions after upload. A new WebGL context or another
 * renderer can still read the same pixels, without keeping a second copy. */
export function releasePaint(texture, paint) {
  const image = texture.image;
  let pixels = image.data;
  Object.defineProperty(image, 'data', {
    configurable: true, enumerable: true,
    get() { return pixels ??= paint(); },
  });
  texture.onUpdate = () => { pixels = null; };
}
