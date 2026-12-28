import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Worn lime render, with rubble showing through above the repaired lower band.
function renderMap() {
  let seed = 3890;
  const rand = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ad9e8b';
  ctx.fillRect(0, 0, 2048, 1024);
  for (let y = 395; y < 675; y += 34) {
    for (let x = 0; x < 2080;) {
      const w = 24 + rand() * 60, h = 11 + rand() * 10;
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6, r = .8 + rand() * .32;
        ctx.lineTo(x + w * .49 * r * Math.cos(a), y + h * r * Math.sin(a));
      }
      ctx.closePath();
      ctx.globalAlpha = .06 + rand() * .18;
      ctx.strokeStyle = '#61594d';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = rand() < .6 ? '#ccc5b9' : '#928c84';
      ctx.fill();
      x += w;
    }
  }
  // Faded traces of the incised band and runoff beneath the parapet.
  for (let i = 0; i < 320; i++) {
    const x = rand()*2048, h = 80 + rand()*230;
    const wash = ctx.createLinearGradient(0,0,0,h);
    wash.addColorStop(0,'#302b29'); wash.addColorStop(1,'transparent');
    ctx.fillStyle = wash; ctx.globalAlpha = .12 + rand()*.34;
    ctx.fillRect(x,0,3+rand()*25,h);
  }
  ctx.strokeStyle = '#625f58';
  for (let i=0; i<130; i++) {
    ctx.globalAlpha = .06 + rand()*.17;
    ctx.beginPath(); ctx.ellipse(rand()*1900+140,420+rand()*205,30+rand()*60,18+rand()*35,rand(),0,4);
    ctx.stroke();
  }
  const tile = document.createElement('canvas');
  for (const scale of [128, 64, 32, 16, 8, 4, 2, 1]) {
    tile.width = canvas.width / scale;
    tile.height = canvas.height / scale;
    const t = tile.getContext('2d'), pixels = t.createImageData(tile.width, tile.height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const v = rand() * 255;
      pixels.data.set([v, v, v, 255], i);
    }
    t.putImageData(pixels, 0, 0);
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = scale >= 64 ? .18 : scale === 1 ? .13 : .075;
    ctx.drawImage(tile, 0, 0, 2048, 1024);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function claustreWall(ground, blocks) {
  // Local +X towards the junction, +Z towards the three doors. The paving
  // meets the main street 0.516 m along the surveyed 20.26 m baseline.
  const group = new THREE.Group(), length = Math.hypot(12.3, 16.1), span = length - .516;
  const u = 12.3 / length, v = 16.1 / length;
  const point = (x, d) => [229.21 + u * x - v * d, -304.21 - v * x - u * d];
  const [ax, az] = point(0, 3.75);
  group.position.set(ax, 0, az);
  group.rotation.y = Math.atan2(v, u);
  // Estimated from run 0554. Keep the face outside the surveyed paving.
  const top = 80.72;
  let base = Infinity;
  for (let i = 0; i <= 20; i++) base = Math.min(base, ground.at(...point(span * i / 20, 3.75)) - .6);
  const height = top - base;
  const wall = new THREE.Mesh(new THREE.BoxGeometry(span, height, .62), new THREE.MeshLambertMaterial({ map: renderMap() }));
  wall.position.set(span / 2, base + height / 2, -.31);
  wall.castShadow = wall.receiveShadow = true;
  group.add(wall);

  const parts = [];
  function box(x, y, z, w, h, d, tint) {
    const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const color = new THREE.Color(tint), colors = [];
    for (let i = 0; i < g.attributes.position.count; i++) colors.push(color.r, color.g, color.b);
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    parts.push(g);
  }
  const split = span - 9;
  box(split/2, top+.45, -.31, split, .9, .62, 0x978875);
  box(split/2, top+.96, -.31, split, .12, .75, 0xb4997d);
  box(span-4.5, top+.06, -.31, 9, .12, .75, 0xb4997d);
  for (let i = 0; i < height / .38; i++) {
    const w = i % 2 ? .26 : .42;
    box(span - w / 2, top - .19 - i * .38, -.30, w, .372, .67, i % 3 ? 0xc29d73 : 0xbda98f);
  }
  const foot = ground.at(...point(span - .48, 3.75));
  box(span - .48, (base + top) / 2, .04, .065, height, .08, 0x393637);
  box(span - .48, foot + 1, .045, .095, 2, .095, 0x686969);
  box(span - .48, foot + 3.35, .04, .16, .22, .11, 0x85817b);
  box(span - .83, foot + 2.65, .023, .54, .31, .055, 0xd9cdb6);
  const trim = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshLambertMaterial({ vertexColors: true }));
  trim.receiveShadow = trim.castShadow = true;
  group.add(trim);
  const corners = [point(0, 3.75), point(span, 3.75), point(span, 4.37), point(0, 4.37)];
  corners.forEach((p, i) => blocks.add(p, corners[(i + 1) % 4], top + .12));
  return group;
}
