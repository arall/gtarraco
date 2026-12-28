import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// c2935504: the street edge runs towards c2935512. Gate stations estimated
// from run 0154. The tags are approximations of the silhouettes and colours.
function renderMap() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048; canvas.height = 320;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d0c3b3'; ctx.fillRect(0, 0, 2048, 320);
  let seed = 3327;
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  for (let i = 0; i < 18000; i++) {
    const x = random() * 2048, y = random() * 320;
    ctx.fillStyle = y > 226 ? '#64473720' : '#816d5b0a';
    ctx.fillRect(x, y, random() * 11, random() * 9);
  }
  ctx.lineJoin = ctx.lineCap = 'round';
  function tag(x, y, scale, path, ink, paint) {
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    const shape = new Path2D(path);
    if (paint) { ctx.fillStyle = paint; ctx.fill(shape); }
    ctx.strokeStyle = ink; ctx.lineWidth = 4; ctx.stroke(shape); ctx.restore();
  }
  tag(520, 88, 1, 'M0 50L6 28L26 25Q4 5 38 8L53 1Q77 0 63 27L98 30L95 59L57 54L49 40L42 57Z', '#29202a');
  const loops = 'M0 46Q-8 -9 39 8Q55 -6 68 15Q89 -5 106 17Q144 -8 158 22Q207 -3 202 42Q234 101 178 84L154 90L123 73Q108 108 82 79Q54 102 40 80Q-8 97 0 46ZM42 24Q30 62 57 44L72 28L77 63M108 22L94 59L130 31M145 28Q185 72 178 37';
  tag(724, 72, 1.35, loops, '#1e2935', '#b2a699');
  tag(1060, 59, .88, loops, '#302935', '#948d8b');
  tag(1270, 142, .85, 'M0 68L12 4L26 48L52 12Q75 0 62 40L52 64L94 9L80 62L126 6L118 50', '#be3533');
  tag(1510, 42, 1.38, 'M0 6L34 34L74 1L91 25L122 5L140 26L182 6L172 44L212 16L240 29L225 94L180 74L137 100L105 79L69 98L46 76L2 90L20 47ZM35 33L56 65L68 27M113 21L107 72L137 40M194 36L209 65L221 31', '#252332', '#858389');
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return map;
}

export function yardWall(ground, blocks) {
  const group = new THREE.Group(), parts = [];
  const x = -576.01, z = -256.02, angle = Math.atan2(8.96, 28.37), length = Math.hypot(8.96, 28.37);
  const at = (s, t = 0) => [x + s * Math.cos(angle) - t * Math.sin(angle), z + s * Math.sin(angle) + t * Math.cos(angle)];
  const y = s => ground.top(...at(s));
  group.position.set(x, 0, z); group.rotation.y = -angle;
  const red = 0x992e29, lime = 0xd2c6b6;
  function box(s, h, t, w, height, depth, tint) {
    const g = new THREE.BoxGeometry(w, height, depth).translate(s, h + height/2, t);
    const color = new THREE.Color(tint), colors = [];
    for (let i = 0; i < g.attributes.position.count; i++) colors.push(color.r, color.g, color.b);
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); parts.push(g);
  }
  const crest = 27.18, bottom = 23.7;
  const wall = new THREE.Mesh(new THREE.BoxGeometry(20, crest-bottom, .24), new THREE.MeshLambertMaterial({map: renderMap()}));
  wall.position.set(10, (crest+bottom)/2, .12);
  // The street sees the negative-Z face, with increasing station to the left.
  // Match the rectified strip without reversing the individual tags.
  const uv = wall.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    if (wall.geometry.attributes.normal.getZ(i) < 0) uv.setX(i, 1 - uv.getX(i));
  }
  wall.castShadow = wall.receiveShadow = true; group.add(wall);
  box(10, crest, .12, 20, .10, .33, 0x988275);
  box(2.12, y(2.12), -.07, 1.12, 1.62, .19, 0x726c62);
  for (const s of [1.87, 2.37]) box(s, y(2.12)+.23, -.18, .47, 1.28, .04, 0x99968c);
  // Red and white masonry flanks the two drives. The first gate folds inwards.
  for (const s of [19.85, 24, 25.94, length-.18]) {
    const base = y(s);
    box(s, base-.18, .12, .36, 2.42, .38, lime);
    for (let j=0; j<3; j++) box(s, base+.13+j*.79, .12, .37, .39, .39, red);
  }
  box(25, y(25)-.2, .12, 1.88, 2.26, .24, lime);
  function gate(s, t, width, open) {
    const base = y(s)+.1;
    const bar = (u, h, w, height) => box(s+(open ? 0 : u), base+h, t+(open ? u : 0), open ? .055 : w, height, open ? w : .055, red);
    for (let i=0; i<=24; i++) bar(i*width/24, 0, .029, 1.86);
    bar(width/2, 0, width, .28); bar(width/2, 1.78, width, .06);
  }
  gate(23.94, .24, 3.55, true);
  gate(26.1, .24, length-26.4, false);
  const trim = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshLambertMaterial({vertexColors:true}));
  trim.castShadow = trim.receiveShadow = true; group.add(trim);
  blocks.add(at(0), at(20.03), crest+.1);
  blocks.add(at(1.56,-.2), at(2.68,-.2), y(2.12)+1.62);
  blocks.add(at(23.82), at(length), y(25)+2);
  blocks.add(at(23.94,.24), at(23.94,3.79), y(24)+2);
  return group;
}
