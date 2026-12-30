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

/** Submit the shaders for these meshes. */
export function ask(renderer, scene, camera, list) {
  const some = new THREE.Group(), was = renderer.getRenderTarget(), target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  some.children.push(...list);   // borrowed, not moved
  try { renderer.setRenderTarget(target); renderer.compile(some, camera, scene); }
  finally { renderer.setRenderTarget(was); some.children.length = 0; target.dispose(); }
}

/** The same for materials that nothing wears yet; three only asks which of these attributes there are. */
export function askFor(renderer, scene, camera, materials) {
  const g = new THREE.BufferGeometry();
  for (const [k, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(3 * size), size));
  ask(renderer, scene, camera, materials.map((m) => { const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; return mesh; }));
}

/** Only missing programs. A pending one is already linked or in the driver's queue. */
export function askMissing(renderer, scene, camera, materials) {
  const missing = materials.filter(m => !renderer.properties.get(m).currentProgram);
  if (missing.length) askFor(renderer, scene, camera, missing);
  return missing.length;
}

/** During loading a reset invalidates the first requests. Submit the missing
 * programs after three has restored its tables, while the city is still being built. */
export function preparePaving(renderer, scene, camera, materials) {
  const request = () => {
    if (!renderer.getContext().isContextLost() && canWait(renderer)) askMissing(renderer, scene, camera, materials);
  };
  request();
  renderer.domElement.addEventListener('webglcontextrestored', request);
  return () => renderer.domElement.removeEventListener('webglcontextrestored', request);
}

/** Can this material be drawn without waiting? Only for one that was asked for. */
export const compiled = (renderer, material) => !!renderer.properties.get(material).currentProgram?.isReady();
