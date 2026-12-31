import * as THREE from 'three';

const EARLY = 45;   // metres before a figure is shown in full at which its picture is fetched

/**
 * The near version of a figure whose finest relief is a picture of normals (scripts/landmarks/sculpture_bake.py). The picture is fetched on the way there, and until it has come the far
 * version stands in: `waits`. Its material has a stand-in picture from the start, so that no other shader is needed when the true one comes.
 */
export function carved(mesh, name, reach) {
  const m = mesh.material; if (m.normalMap) throw new Error(`${name}: its material has the relief of another figure`);
  const blank = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); blank.needsUpdate = true;
  Object.assign(m, { normalMap: blank, normalMapType: THREE.ObjectSpaceNormalMap }); let asked = false;
  mesh.userData.waits = (distance) => {
    if (m.normalMap !== blank) return false;
    if (!asked && distance < reach + EARLY) {
      asked = true;
      fetch(`${import.meta.env.BASE_URL}city/${name}_n.webp`).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); })
        .then((b) => createImageBitmap(b, { imageOrientation: 'flipY', colorSpaceConversion: 'none' }))
        .then((image) => { const t = new THREE.Texture(image); Object.assign(t, { flipY: false, anisotropy: 8, needsUpdate: true }); m.normalMap = t; blank.dispose(); })
        .catch((e) => { console.error(`${name}_n.webp`, e); });
    }
    return true;
  };
  return mesh;
}
