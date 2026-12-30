import * as THREE from 'three';

/** One changed rectangle per page. The source is a view of the existing CPU
 * pixels; it is never bound as a separate GPU texture. */
export class InkUploads {
  constructor(renderer, map) {
    this.renderer = renderer;
    this.map = map;
    const { data, width, height, depth } = map.image;
    this.source = new THREE.Data3DTexture(data, width, height, depth);
    this.source.format = map.format;
    this.regions = new Map();
  }

  mark(page, x, y, w, h) {
    let box = this.regions.get(page);
    if (!box) this.regions.set(page, box = new THREE.Box3());
    box.min.set(Math.min(box.min.x, x), Math.min(box.min.y, y), page);
    box.max.set(Math.max(box.max.x, x + w), Math.max(box.max.y, y + h), page + 1);
  }

  send(dirty) {
    const { renderer, map, regions, source } = this;
    const props = renderer.properties.get(map);
    const auto = map.mipmapsAutoUpdate;
    const ready = props.__webglTexture && props.__version === map.version && !map.layerUpdates.size;
    try {
      // Initial data and any previously queued whole pages still go through three.
      if (!ready || regions.size !== dirty.size || !auto) return false;
      for (const page of dirty) if (!regions.has(page)) return false;
      let left = regions.size;
      for (const box of regions.values()) {
        map.mipmapsAutoUpdate = --left === 0;
        renderer.copyTextureToTexture(source, map, box, box.min);
      }
      return true;
    } finally {
      regions.clear();
      map.mipmapsAutoUpdate = auto;
    }
  }
}
