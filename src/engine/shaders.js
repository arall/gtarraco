import * as THREE from 'three';

/**
 * Has the graphics card compile what is under `root` while the page goes on building: the first picture would wait for one shader after the other.
 * Only once the materials are final. The programs are those for pictures drawn into a target, as src/engine/finish.js does.
 */
export function compileAhead(renderer, scene, camera, root) {
  if (!canWait(renderer)) return;
  const kinds = new Map();
  root.traverse((m) => {
    if (!m.isMesh || !m.material || Array.isArray(m.material)) return;
    const key = `${m.material.uuid},${!!m.isInstancedMesh},${!!m.instanceColor},${m.receiveShadow},${Object.keys(m.geometry.attributes)}`;
    if (!kinds.has(key)) kinds.set(key, m);
  });
  ask(renderer, scene, camera, [...kinds.values()]);
}

/** Can the card compile without holding up the page? */
export const canWait = (renderer) => renderer.extensions.has('KHR_parallel_shader_compile');

/** Has the shaders of these meshes compiled, without waiting for them. */
export function ask(renderer, scene, camera, list) {
  const some = new THREE.Group(), was = renderer.getRenderTarget(), target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  some.children.push(...list);   // borrowed, not moved
  renderer.setRenderTarget(target); renderer.compile(some, camera, scene); renderer.setRenderTarget(was);
  some.children.length = 0; target.dispose();
}

/** Can this material be drawn without waiting? Only for one that was asked for. */
export const compiled = (renderer, material) => !!renderer.properties.get(material).currentProgram?.isReady();
