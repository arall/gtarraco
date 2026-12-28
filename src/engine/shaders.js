import * as THREE from 'three';

/**
 * Has the graphics card compile what is under `root` while the page goes on building: the first picture would wait for one shader after the other.
 * Only once the materials are final. The programs are those for pictures drawn into a target, as src/engine/finish.js does.
 */
export function compileAhead(renderer, scene, camera, root) {
  if (!renderer.extensions.has('KHR_parallel_shader_compile')) return;
  const kinds = new Map(), some = new THREE.Group(), was = renderer.getRenderTarget(), target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  root.traverse((m) => {
    if (!m.isMesh || !m.material || Array.isArray(m.material)) return;
    const key = `${m.material.uuid},${!!m.isInstancedMesh},${!!m.instanceColor},${m.receiveShadow},${Object.keys(m.geometry.attributes)}`;
    if (!kinds.has(key)) kinds.set(key, m);
  });
  some.children.push(...kinds.values());   // borrowed, not moved
  renderer.setRenderTarget(target); renderer.compile(some, camera, scene); renderer.setRenderTarget(was);
  some.children.length = 0; target.dispose();
}
