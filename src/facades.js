import * as THREE from 'three';

const NEAR = 80, DROP = 130, PIECE = 2 ** 18;   // PIECE: pixels sent to the card in one frame
// The photographs carry their own shade, so part of them shows whatever the game's light does.
const GLOW = 0.5;

/**
 * Real house fronts from the ICGC panoramas (CC BY-NC-ND 4.0, private use only).
 * They live in local/, which only the dev server and the private build (npm run build:private) can reach: an ordinary build never has them.
 * The open copy (scripts/open_copy.py) has no photographs: its index is marked `open` and keeps only the colour of every wall.
 */
export async function loadFacades() {
  const kept = ['private', 'open'].includes(import.meta.env.MODE);
  if (!import.meta.env.DEV && !kept) return null;
  try {
    // ?plaza shows the trial of houses rebuilt in relief; the private build always does.
    const base = import.meta.env.BASE_URL + 'local/', index = await (await fetch(`${base}facades/index.json`)).json(), trial = kept || index.open || new URLSearchParams(location.search).has('plaza');
    const [city, relief] = await Promise.all(['city', 'relief'].map(async (n) => {
      if (n === 'relief' && !trial) return null;
      return (await fetch(`${base}${n === 'relief' ? 'relief/' : ''}${n}.json`)).json();
    }));
    if (relief) relief.fronts = await fetch(`${base}fronts_index.json`).then((r) => r.json()).catch(() => fetch(`${base}fronts.json`).then((r) => r.json())).catch(() => ({}));
    // ?nolidar leaves out the roofs that the laser measured.
    const roofs = trial && !new URLSearchParams(location.search).has('nolidar') && await fetch(`${base}roofs.json`).then((r) => r.json()).catch(() => null);
    const colours = await fetch(`${base}roof_colours.json`).then((r) => r.json()).catch(() => null);
    return new Facades(index, city, base, relief, roofs, colours);
  } catch {
    return null;
  }
}

/** Stands in for a photograph that this machine does not have: they are not in the repository. */
export function noPhoto() {
  const c = document.createElement('canvas');
  c.width = c.height = 4;
  const k = c.getContext('2d');
  k.fillStyle = '#b9ab96'; k.fillRect(0, 0, 4, 4);
  return c;
}

class Facades {
  constructor(index, city, base, relief, roofs, colours) {
    this.city = city;
    this.roofs = roofs;
    this.colours = colours;
    this.base = base;
    this.relief = relief;
    this.parapet = index.open ? 0 : index.parapet;
    this.open = !!index.open;
    this.walls = new Map();
    this.sheets = [];
    this.group = new THREE.Group();
    this.loading = 0;
    this.coming = [];
    for (const [b, ring, edge, w, colour] of index.tints || []) this.walls.set(`${b},${ring},${edge}`, { w, tint: new THREE.Color().setRGB(...colour.map((c) => c / 255), THREE.SRGBColorSpace).toArray() });
    for (const tile of Object.values(index.tiles)) {
      const own = tile.sheets.map(([name, w, h]) => ({ name, w, h, pos: [], nor: [], uv: [], state: 'small' }));
      this.sheets.push(...own);
      for (const [b, ring, edge, s, x, y, w, h, colour] of tile.walls) {
        this.walls.set(`${b},${ring},${edge}`, { sheet: own[s], x, y, w, h, tint: new THREE.Color().setRGB(...colour.map((c) => c / 255), THREE.SRGBColorSpace).toArray() });
      }
    }
  }

  /** The photograph of a wall; none in the open copy. */
  get(b, ring, edge) { return this.open ? undefined : this.walls.get(`${b},${ring},${edge}`); }

  /** The colour of a building, for the sides no camera saw; bluish ones are mostly sky or glass. */
  tint(b, count) {
    let best = null;
    for (let i = 0; i < count; i++) { const f = this.walls.get(`${b},0,${i}`); if (f && f.tint[2] < f.tint[0] * 1.08 && (!best || f.w > best.w)) best = f; }
    return best && best.tint;
  }

  /** Part s0..s1 of the wall a-e, from height y0 to y1; the picture spans low..top. */
  add(f, a, e, s0, s1, y0, y1, low, top) {
    const { sheet } = f, at = (s) => [a[0] + (e[0] - a[0]) * s, a[1] + (e[1] - a[1]) * s];
    const p = at(s0), q = at(s1), l = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1;
    const u = (s) => (f.x + f.w * s) / sheet.w, v = (y) => (f.y + f.h * (top - y) / (top - low)) / sheet.h;
    sheet.pos.push(p[0], y0, p[1], q[0], y1, q[1], q[0], y0, q[1], p[0], y0, p[1], p[0], y1, p[1], q[0], y1, q[1]);
    sheet.uv.push(u(s0), v(y0), u(s1), v(y1), u(s1), v(y0), u(s0), v(y0), u(s0), v(y1), u(s1), v(y1));
    for (let i = 0; i < 6; i++) sheet.nor.push((e[1] - a[1]) / l, 0, -(e[0] - a[0]) / l);
  }

  async fetch(name) {
    const blob = await (await fetch(`${this.base}facades/${name}.jpg`)).blob();
    const t = new THREE.Texture(await createImageBitmap(blob, { colorSpaceConversion: 'none' }));
    t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true;
    return t;
  }

  async build() {
    this.sheets = this.sheets.filter((s) => s.pos.length);
    await Promise.all(this.sheets.map(async (s) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(s.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(s.uv, 2));
      g.computeBoundingSphere();
      s.pos = s.nor = s.uv = null;
      s.small = await this.fetch(s.name + '_s').catch(() => { const t = new THREE.CanvasTexture(noPhoto()); t.colorSpace = THREE.SRGBColorSpace; return t; });
      s.mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: s.small, emissive: 0xffffff, emissiveMap: s.small, emissiveIntensity: GLOW, color: 0xb0b0b0 }));
      s.mesh.castShadow = s.mesh.receiveShadow = true;
      this.group.add(s.mesh);
    }));
    return this.group;
  }

  /** Sends a sharp picture to the graphics card in strips, one a frame: at once it would hold up the ride by a tenth of a second. */
  pour(renderer) {
    const { s, t, y } = this.coming[0], { width, height } = t.image, h = Math.min(Math.max(16, Math.floor(PIECE / width)), height - y);
    if (!y) { const f = this.coming[0].f = new THREE.FramebufferTexture(width, height); f.colorSpace = t.colorSpace; f.anisotropy = 8; f.minFilter = THREE.LinearMipmapLinearFilter; f.magFilter = THREE.LinearFilter; f.flipY = false; renderer.initTexture(f); }
    const { f } = this.coming[0]; f.generateMipmaps = y + h >= height;
    renderer.copyTextureToTexture(t, f, new THREE.Box2(new THREE.Vector2(0, y), new THREE.Vector2(width, y + h)), new THREE.Vector2(0, y));
    if ((this.coming[0].y += h) < height) return;
    t.image.close(); this.coming.shift(); this.loading--;
    s.full = f; s.mesh.material.map = s.mesh.material.emissiveMap = f; s.state = 'full';
  }

  /** Sharp pictures near the rider, small ones elsewhere. */
  update(x, z, renderer) {
    if (this.coming.length) this.pour(renderer);
    let next = null;
    for (const s of this.sheets) {
      const c = s.mesh.geometry.boundingSphere;
      s.far = Math.hypot(c.center.x - x, c.center.z - z) - 40;
      if (s.state === 'full' && s.far > DROP) {
        s.mesh.material.map = s.mesh.material.emissiveMap = s.small; s.full.dispose(); s.full = null; s.state = 'small';
      } else if (s.state === 'small' && s.far < NEAR && (!next || s.far < next.far)) next = s;
    }
    if (!next || this.loading > 1) return;
    next.state = 'loading'; this.loading++;
    this.fetch(next.name).then((t) => { next.state = 'coming'; this.coming.push({ s: next, t, y: 0 }); }, () => { next.state = 'failed'; this.loading--; });
  }
}
