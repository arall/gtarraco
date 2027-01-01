import * as THREE from 'three';
import sycamore from './sycamore.json';
import { fetchModel } from '../engine/packed_model.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { random } from './buildings.js';
import { steps } from '../engine/steps.js';
import { SHADOW } from '../engine/layers.js';
import { WIND, wind } from './wind.js';

/** Surveyed trees change their shape by pieces of PIECE metres, and stand in blocks of BLOCK when far: src/engine/sight.js can still hide those behind houses. */
const NEAR = 75, PITS = 50, PIT = 140, PIECE = 26, BLOCK = 3 * PIECE, UP = new THREE.Vector3(0, 1, 0);

/** A spray of leaves on their twigs. */
function leafTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const k = c.getContext('2d'), rnd = random(3);
  k.lineCap = 'round';
  const leaf = (x, y, a, s) => {
    k.save(); k.translate(x, y); k.rotate(a);
    const light = 26 + rnd() * 24;
    k.fillStyle = `hsl(${74 + rnd() * 24} ${24 + rnd() * 16}% ${light}%)`;
    k.beginPath(); k.moveTo(0, 0); k.quadraticCurveTo(s * 0.5, -s * 0.34, s, 0); k.quadraticCurveTo(s * 0.5, s * 0.34, 0, 0); k.fill();
    k.strokeStyle = `hsl(80 25% ${light + 10}%)`; k.lineWidth = 0.8; k.beginPath(); k.moveTo(0, 0); k.lineTo(s * 0.9, 0); k.stroke();
    k.restore();
  };
  const twig = (x, y, a, l, w) => {
    const n = Math.round(l / 9);
    k.strokeStyle = '#4b4030'; k.lineWidth = w;
    for (let i = 0; i < n; i++) {
      const nx = x + Math.cos(a) * 9, ny = y + Math.sin(a) * 9;
      k.beginPath(); k.moveTo(x, y); k.lineTo(nx, ny); k.stroke();
      x = nx; y = ny; a += (rnd() - 0.5) * 0.35;
      if (Math.hypot(x - 256, y - 256) > 222) return;
      if (w > 1.5 && i % 3 === 1) twig(x, y, a + (rnd() < 0.5 ? 1 : -1) * (0.5 + rnd() * 0.6), l * 0.55, 1.2);
      for (const s of [-1, 1]) leaf(x, y, a + s * (0.6 + rnd() * 0.7), 17 + rnd() * 13);
    }
    leaf(x, y, a, 26);
  };
  for (let i = 0; i < 9; i++) twig(256 + (rnd() - 0.5) * 50, 256 + (rnd() - 0.5) * 50, i / 9 * 6.283 + rnd() * 0.4, 215, 2.4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Unit tree, 1 m tall: boughs, and sprays about their ends. */
function broadleaf(seed, cards, size) {
  const rnd = random(seed), wood = [], ends = [];
  const limb = (a, b, r0, r1, sides = 5) => {
    const d = b.clone().sub(a), l = d.length();
    wood.push(new THREE.CylinderGeometry(r1, r0, l, sides, 1, true).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.divideScalar(l))).translate(a.x, a.y, a.z));
  };
  const fork = new THREE.Vector3((rnd() - 0.5) * 0.03, 0.33, (rnd() - 0.5) * 0.03);
  limb(new THREE.Vector3(0, -0.03, 0), fork, 0.021, 0.016, 7);
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * 6.283 + rnd() * 0.7, out = 0.1 + rnd() * 0.07;
    const knee = new THREE.Vector3(Math.cos(a) * out, 0.52 + rnd() * 0.1, Math.sin(a) * out);
    limb(fork, knee, 0.011, 0.007);
    for (let j = 0; j < 3; j++) {
      const b = a + (rnd() - 0.5) * 1.9, far = 0.09 + rnd() * 0.17;
      const end = new THREE.Vector3(knee.x + Math.cos(b) * far, Math.min(0.9, 0.6 + rnd() * 0.32), knee.z + Math.sin(b) * far);
      limb(knee, end, 0.0065, 0.002, 3); ends.push(end);
    }
  }
  const pos = [], nor = [], uv = [], index = [], heart = new THREE.Vector3(0, 0.62, 0), m = new THREE.Matrix4(), e = new THREE.Euler();
  for (let i = 0; i < cards; i++) {
    const at = ends[i % ends.length].clone().add(new THREE.Vector3(rnd() - 0.5, (rnd() - 0.45) * 0.8, rnd() - 0.5).multiplyScalar(0.17)), s = size * (0.75 + rnd() * 0.5);
    m.makeRotationFromEuler(e.set((rnd() - 0.5) * 2.4 - 1.57 * (i % 2), rnd() * 6.283, rnd() * 6.283));
    const start = pos.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const p = new THREE.Vector3((u - 0.5) * s, (v - 0.5) * s, 0).applyMatrix4(m).add(at), n = p.clone().sub(heart).multiplyScalar(3).add(new THREE.Vector3(0, 0.3, 0)).normalize();
      pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(u, v);
    }
    index.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return [g, mergeGeometries(wood)];
}

/** One mesh wears both by turns: the box that is asked for once holds them both. */
function alike(a, b) {
  for (const g of [a, b]) g.computeBoundingBox();
  a.boundingBox.union(b.boundingBox); b.boundingBox.copy(a.boundingBox);
  for (const g of [a, b]) g.boundingSphere = a.boundingBox.getBoundingSphere(new THREE.Sphere());
}

function fronds() {
  const pos = [], nor = [], index = [];
  for (let f = 0; f < 34; f++) {
    const a = f * 2.39996, lift = 1.1 - (f / 34) * 1.9, dir = [Math.cos(a), Math.sin(a)];
    // Leaflets hang to both sides of the rib.
    for (let s = 1; s <= 13; s++) {
      const t = s / 13, at = (q) => [0.25 * q, 0.9 + (lift * q - 1.05 * q * q) * 0.2], [o, y] = at(t), [o1, y1] = at(t + 0.045), w = 0.06 * Math.sin(Math.PI * (t * 0.85 + 0.12));
      for (const side of [-1, 1]) {
        const n = pos.length / 3;
        pos.push(dir[0] * o, y, dir[1] * o, dir[0] * o1, y1, dir[1] * o1, dir[0] * (o + w * 0.6) - dir[1] * w * side, y - w * 0.55, dir[1] * (o + w * 0.6) + dir[0] * w * side);
        for (let i = 0; i < 3; i++) nor.push(dir[0] * 0.4, 0.85, dir[1] * 0.4);
        index.push(n, n + 1, n + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(index);
  return g;
}

/** `own`: trees with a shape of their own, already in their place, that carry their sway and shade in their points. */
function leafMaterial(map, time, own, fill = 0.28) {
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: own });
  m.customProgramCacheKey = () => `leaves${own}${fill}`;
  m.userData.time = time;
  m.onBeforeCompile = (s) => {
    s.uniforms.time = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${WIND}${own ? ' attribute float sway;' : ''}`)
      .replace('#include <begin_vertex>', own ? `#include <begin_vertex>
      { float g = time * 1.3 + position.x * .13 + position.z * .11, b = gust(position.xz);
        transformed.xz += (BLOWS * b * .09 + (.5 + b) * vec2(sin(g), cos(g * .83)) * .05 + vec2(sin(g * 3.7 + position.y * 4.), cos(g * 4.1 + position.x * 4.)) * (.010 + .022 * b)) * sway; }` : `#include <begin_vertex>
      { vec3 o = instanceMatrix[3].xyz; float g = time * 1.3 + o.x * .13 + o.z * .11, b = gust(o.xz);
        transformed.xz += ((vec3(BLOWS.x, 0., BLOWS.y) * mat3(instanceMatrix)).xz / dot(instanceMatrix[0], instanceMatrix[0]) * b * .09 * 1.2 + (.5 + b) * vec2(sin(g), cos(g * .83)) * .006 + vec2(sin(g * 3.7 + position.y * 40.), cos(g * 4.1 + position.x * 40.)) * (.0012 + .0026 * b)) * smoothstep(.3, .9, position.y); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `
      vec4 leaf = texture2D(map, vMapUv);
      // Smaller pictures of the leaves hold less and less of them; give back what is lost, and undo the dark rim.
      leaf.rgb /= max(leaf.a, .05);
      float footprint = max(length(dFdx(vMapUv)), length(dFdy(vMapUv))) * 512.;
      leaf.a *= 1. + clamp(log2(footprint), 0., 6.) * ${fill};
      vec3 flatN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
      // Thin a spray gradually as it turns edge-on, instead of losing it all at once.
      leaf.a *= smoothstep(.06, .32, abs(dot(flatN, normalize(vViewPosition))));
      diffuseColor *= leaf;`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(.19, .20, .12);');
  };
  return m;
}

/**
 * The species of the surveyed streets. `card`: metres that one picture of leaves covers, `cover`: pictures per square metre of crown,
 * `fork`: where the stem parts, as a share of the height of the lowest leaves, `limbs`, `bend`: how crooked they are, `girth`: stem radius for
 * each metre of height, `hang`: how upright the pictures hang, `top`: how far the widest part lies above the middle, `closed`: the leaves make
 * one round skin instead of clumps, `shade`: light left in the heart of the crown.
 */
const SPECIES = {
  orange: { leaf: 'orange', card: 0.6, cover: 12, fork: 0.93, limbs: 4, bend: 0.1, girth: 0.0125, hang: 0, top: 0, clumps: 0.95, closed: true, shade: 0.72, bark: [0.13, 0.108, 0.087], tone: [1.12, 1, 1] },
  tipuana: { crown: sycamore, leaf: 'tipuana', card: 1.85, cover: 2.1, fork: 0.72, limbs: 3, bend: 0.95, girth: 0.0132, hang: 0.76, top: 0.3, clumps: 0.3, shade: 0.68, bark: [0.68, 0.51, 0.31], tone: [1.75, 2.15, 2.8] },
  elm: { leaf: 'elm', card: 1.35, cover: 1.75, fork: 0.85, limbs: 5, bend: 0.22, girth: 0.02, hang: 0.25, top: 0.1, clumps: 0.26, bark: [0.22, 0.18, 0.14], tone: [1.1, 0.92, 0.9] },
  kurrajong: { leaf: 'broad', card: 1.05, cover: 1.6, fork: 0.95, limbs: 4, bend: 0.3, girth: 0.02, hang: 0.4, top: 0, clumps: 0.42, bark: [0.25, 0.2, 0.15], tone: [1.12, 0.95, 0.85] },
  orchid: { leaf: 'broad', card: 1.05, cover: 2.1, fork: 0.7, limbs: 4, bend: 0.3, girth: 0.017, hang: 0.5, top: 0, clumps: 0.42, bark: [0.2, 0.155, 0.125], tone: [1.2, 0.92, 0.85] },
  pine: { leaf: 'needle', card: 1.15, cover: 3.6, fork: 0.96, limbs: 7, bend: 0.6, girth: 0.013, hang: 0.05, top: 0.2, clumps: 0.16, shade: 0.3, bark: [0.2, 0.14, 0.11], tone: [1.15, 1.15, 0.95] },
  cypress: { leaf: 'needle', card: 0.7, cover: 8, fork: 0.9, limbs: 3, bend: 0.05, girth: 0.011, hang: 0.7, top: -0.3, clumps: 0.9, closed: true, shade: 0.42, bark: [0.2, 0.16, 0.13], tone: [0.95, 0.9, 0.74] },
  olive: { leaf: 'dense', card: 0.8, cover: 3.4, fork: 0.8, limbs: 4, bend: 0.5, girth: 0.028, hang: 0.2, top: 0.1, clumps: 0.8, shade: 0.5, bark: [0.24, 0.21, 0.17], tone: [1.8, 1.6, 2.4] },
  carob: { leaf: 'dense', card: 0.85, cover: 5, fork: 0.85, limbs: 5, bend: 0.4, girth: 0.02, hang: 0.1, top: 0.05, clumps: 0.7, closed: true, shade: 0.5, bark: [0.2, 0.17, 0.14], tone: [1.35, 1.15, 1.1] },
  great: { leaf: 'dense', card: 1.2, cover: 3.2, fork: 0.9, limbs: 7, bend: 0.5, girth: 0.034, hang: 0.15, top: 0.1, clumps: 0.3, closed: true, shade: 0.42, bark: [0.2, 0.17, 0.14], tone: [1.45, 1.2, 1.15] },
  magnolia: { leaf: 'dense', card: 0.95, cover: 3.8, fork: 0.9, limbs: 4, bend: 0.3, girth: 0.02, hang: 0.25, top: 0.1, clumps: 0.7, closed: true, shade: 0.5, bark: [0.24, 0.21, 0.18], tone: [1.2, 1.08, 0.95] },
  pagoda: { leaf: 'tipuana', card: 1.45, cover: 2.6, fork: 0.85, limbs: 5, bend: 0.75, girth: 0.02, hang: 0.6, top: 0.15, clumps: 0.3, shade: 0.4, bark: [0.17, 0.14, 0.115], tone: [1.2, 1.02, 0.85] },
  pepper: { leaf: 'tipuana', card: 1.5, cover: 2.6, fork: 0.75, limbs: 5, bend: 0.7, girth: 0.024, hang: 0.95, top: 0.2, clumps: 0.3, shade: 0.42, bark: [0.2, 0.16, 0.13], tone: [0.95, 0.92, 0.85] },
  tamarisk: { leaf: 'feather', card: 1.5, cover: 2.3, fork: 0.85, limbs: 5, bend: 0.85, girth: 0.024, hang: 0.88, top: 0.15, clumps: 0.34, shade: 0.5, bark: [0.13, 0.105, 0.09], tone: [1.35, 1.12, 1.15] },
  jacaranda: { leaf: 'tipuana', card: 1.3, cover: 1.7, fork: 0.9, limbs: 4, bend: 0.25, girth: 0.012, hang: 0.1, top: -0.15, clumps: 0.4, bark: [0.22, 0.18, 0.145], tone: [0.95, 1, 0.75] },
};

/** Pictures of the leaves: whole shoots, seen from the side, hanging from the upper middle or growing from the centre. */
const SPRAYS = {
  orange(k, rnd) {
    // Oval leaves one over the other, the lower ones in the shade; at the rim they stand alone, so that the picture has no outline
    k.strokeStyle = '#2f2b1c'; k.lineWidth = 2.5;
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + rnd(), l = 120 + rnd() * 70; k.beginPath(); k.moveTo(256, 256); k.quadraticCurveTo(256 + Math.cos(a) * l * 0.5, 256 + Math.sin(a) * l * 0.5 + 14, 256 + Math.cos(a + 0.2) * l, 256 + Math.sin(a + 0.2) * l); k.stroke(); }
    for (let i = 0; i < 170; i++) {
      const up = i / 170, f = i * 2.39996 + rnd(), o = 212 * rnd() ** 0.62, s = 44 + rnd() * 20, light = 8 + up * 11 + rnd() * 6, hue = 84 + rnd() * 20;
      oval(k, 256 + Math.cos(f) * o, 256 + Math.sin(f) * o, f + (rnd() - 0.5) * 2.6, s, s * (0.2 + rnd() * 0.05), hue, 20 + rnd() * 10, light, rnd() < 0.25 ? 14 : 5);
    }
  },
  elm(k, rnd) {
    const leaf = (x, y, a, s) => blade(k, x, y, a, s, 0.3, `hsl(${82 + rnd() * 18} ${26 + rnd() * 14}% ${17 + rnd() * 13}%)`);
    shoots(k, rnd, 12, 225, (x, y, a) => { for (const s of [-1, 1]) leaf(x, y, a + s * (0.7 + rnd() * 0.5), 20 + rnd() * 10); }, 13);
  },
  broad(k, rnd) {
    shoots(k, rnd, 9, 205, (x, y, a) => {
      const b = a + (rnd() - 0.5) * 2.4, s = 27 + rnd() * 14, cx = x + Math.cos(b) * 20, cy = y + Math.sin(b) * 20;
      k.fillStyle = `hsl(${88 + rnd() * 20} ${26 + rnd() * 14}% ${17 + rnd() * 15}%)`;
      k.save(); k.translate(cx, cy); k.rotate(b); k.beginPath(); k.moveTo(-s * 0.2, 0);
      k.bezierCurveTo(-s * 0.5, -s * 0.75, s * 0.4, -s * 0.7, s * 1.05, 0); k.bezierCurveTo(s * 0.4, s * 0.7, -s * 0.5, s * 0.75, -s * 0.2, 0); k.fill(); k.restore();
    }, 25);
  },
  needle(k, rnd) {
    // Tufts all over the picture, thinner to the rim, so that it has no outline of its own
    for (let i = 0; i < 150; i++) {
      const f = i * 2.39996 + rnd(), o = 222 * rnd() ** 0.8, x = 256 + Math.cos(f) * o, y = 256 + Math.sin(f) * o, light = 9 + i / 150 * 9 + rnd() * 7;
      for (let j = 0; j < 26; j++) { const b = rnd() * 6.283, l = 14 + rnd() * 20; k.strokeStyle = `hsl(${84 + rnd() * 22} ${20 + rnd() * 12}% ${light + rnd() * 6}%)`; k.lineWidth = 2.3; k.beginPath(); k.moveTo(x, y); k.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l); k.stroke(); }
    }
  },
  dense(k, rnd) {
    for (let i = 0; i < 430; i++) {
      const up = i / 430, f = i * 2.39996 + rnd(), o = 236 * rnd() ** 0.8, s = 24 + rnd() * 16, light = 8 + up * 11 + rnd() * 8;
      oval(k, 256 + Math.cos(f) * o, 256 + Math.sin(f) * o, rnd() * 6.283, s, s * (0.24 + rnd() * 0.08), 80 + rnd() * 24, 20 + rnd() * 14, light, rnd() < 0.2 ? 10 : 4);
    }
  },
  tipuana(k, rnd) {
    // Shoots that arch over and hang, with long leaves of some twenty small leaflets
    const long = (x, y, a, l, light) => {
      const hue = 80 + rnd() * 18, n = 10;
      for (let i = 1; i <= n; i++) {
        const nx = x + Math.cos(a) * l / n, ny = y + Math.sin(a) * l / n;
        k.strokeStyle = `hsl(${hue} 25% ${light}%)`; k.lineWidth = 2.2; k.beginPath(); k.moveTo(x, y); k.lineTo(nx, ny); k.stroke();
        x = nx; y = ny; a += Math.sin(Math.PI / 2 - a) * 0.12;
        for (const s of [-1, 1]) oval(k, x + Math.cos(a + s * 1.1) * 15, y + Math.sin(a + s * 1.1) * 15, a + s * 1.1, 24 - i * 0.8, 4.2, hue, 30 + rnd() * 10, light + rnd() * 5, 4);
      }
      oval(k, x + Math.cos(a) * 12, y + Math.sin(a) * 12, a, 25, 4.6, hue, 34, light + 4, 4);
    };
    for (let i = 0; i < 10; i++) {
      let x = 512 + (rnd() - 0.5) * 560, y = 110 + rnd() * 330, a = (x < 512 ? 2.5 : 0.65) + (rnd() - 0.5) * 1.3;
      const steps = 12 + Math.floor(rnd() * 8);
      for (let j = 0; j < steps; j++) {
        const nx = x + Math.cos(a) * 30, ny = y + Math.sin(a) * 30;
        if (nx < 90 || nx > 934 || ny > 860) break;
        k.strokeStyle = '#4a3a2b'; k.lineWidth = 3; k.beginPath(); k.moveTo(x, y); k.lineTo(nx, ny); k.stroke();
        x = nx; y = ny; a += (rnd() - 0.5) * 0.25 + Math.sin(Math.PI / 2 - a) * 0.17;
        const b = a + (j % 2 ? 1 : -1) * (0.5 + rnd() * 0.5), l = 105 + rnd() * 45, ex = x + Math.cos(b) * l;
        if (ex > 40 && ex < 984 && y + l < 1010 && y + Math.sin(b) * l > 30) long(x, y, b, l, 15 + rnd() * 15);
      }
    }
  },
  feather(k, rnd) {
    // Tamarisk: thin twigs that arch over and hang, set all along with green threads
    for (let i = 0; i < 26; i++) {
      let x = 256 + (rnd() - 0.5) * 330, y = 40 + rnd() * 190, a = (x < 256 ? 2.3 : 0.85) + (rnd() - 0.5) * 1.2; const light = 17 + rnd() * 12, steps = 16 + Math.floor(rnd() * 14);
      for (let j = 0; j < steps; j++) {
        const nx = x + Math.cos(a) * 11, ny = y + Math.sin(a) * 11;
        if (nx < 34 || nx > 478 || ny > 484) break;
        k.strokeStyle = '#4a3f2c'; k.lineWidth = 1.8; k.beginPath(); k.moveTo(x, y); k.lineTo(nx, ny); k.stroke();
        x = nx; y = ny; a += (rnd() - 0.5) * 0.22 + Math.sin(Math.PI / 2 - a) * 0.16;
        for (const q of [-1, 1]) { const b = a + q * (0.35 + rnd() * 0.5), l = (20 + rnd() * 24) * (1 - 0.4 * j / steps); k.strokeStyle = `hsl(${86 + rnd() * 20} ${22 + rnd() * 12}% ${light + rnd() * 7}%)`; k.lineWidth = 2.6; k.beginPath(); k.moveTo(x, y); k.quadraticCurveTo(x + Math.cos(b) * l * 0.6, y + Math.sin(b) * l * 0.6, x + Math.cos(b) * l * 0.85, y + Math.sin(b) * l + 5); k.stroke(); }
      }
    }
  },
};
function blade(k, x, y, a, s, wide, fill, rib) {
  k.save(); k.translate(x, y); k.rotate(a); k.fillStyle = fill;
  k.beginPath(); k.moveTo(0, 0); k.quadraticCurveTo(s * 0.5, -s * wide * 1.9, s, 0); k.quadraticCurveTo(s * 0.5, s * wide * 1.9, 0, 0); k.fill();
  if (rib) { k.strokeStyle = rib; k.lineWidth = 1.2; k.beginPath(); k.moveTo(0, 0); k.lineTo(s * 0.9, 0); k.stroke(); }
  k.restore();
}
/** A smooth leaf about x, y: one half turned to the light, and a pale rib. */
function oval(k, x, y, a, long, half, hue, full, light, gloss) {
  const l = long / 2, side = Math.cos(a) > 0 ? -1 : 1;
  k.save(); k.translate(x, y); k.rotate(a);
  const shape = (up, down) => { k.beginPath(); k.moveTo(-l, 0); k.bezierCurveTo(-l * 0.5, -up * 1.3, l * 0.45, -up * 1.3, l, 0); k.bezierCurveTo(l * 0.45, down * 1.3, -l * 0.5, down * 1.3, -l, 0); k.fill(); };
  k.fillStyle = `hsl(${hue} ${full}% ${light}%)`; shape(half, half);
  k.fillStyle = `hsl(${hue} ${full * 0.8}% ${light + gloss}%)`; shape(side < 0 ? half * 0.86 : 0, side < 0 ? 0 : half * 0.86);
  k.restore();
}
function shoots(k, rnd, count, reach, dress, step) {
  for (let i = 0; i < count; i++) {
    let x = 256 + (rnd() - 0.5) * 90, y = 256 + (rnd() - 0.5) * 90, a = i / count * 6.283 + rnd() * 0.5;
    while (Math.hypot(x - 256, y - 256) < reach - 28) {
      const nx = x + Math.cos(a) * step, ny = y + Math.sin(a) * step;
      k.strokeStyle = '#3d3526'; k.lineWidth = 2.4; k.beginPath(); k.moveTo(x, y); k.lineTo(nx, ny); k.stroke();
      x = nx; y = ny; a += (rnd() - 0.5) * 0.5;
      dress(x, y, a);
    }
  }
}
function picture(draw, seed, wrap, size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const k = c.getContext('2d');
  k.lineCap = 'round';
  draw(k, random(seed));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/** Furrows that run up the stem and part round long ridges. */
function furrows(k, rnd) {
  k.fillStyle = '#d8d8d8'; k.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 520; i++) {
    const x = rnd() * 512, y = rnd() * 512, l = 40 + rnd() * 110, w = (rnd() - 0.5) * 26, dark = rnd() < 0.62;
    k.strokeStyle = dark ? `rgba(60,54,50,${0.12 + rnd() * 0.3})` : `rgba(255,250,240,${0.1 + rnd() * 0.2})`; k.lineWidth = 1.5 + rnd() * 5;
    for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { k.beginPath(); k.moveTo(x + dx, y + dy); k.quadraticCurveTo(x + dx + w, y + dy + l / 2, x + dx + w * 0.3, y + dy + l); k.stroke(); }
  }
}

class Heap {
  constructor() { Object.assign(this, { position: [], normal: [], uv: [], color: [], sway: [], index: [] }); }
  pack(sway) {
    const points = Object.fromEntries([['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ...(sway ? [['sway', 1]] : [])].map(([n, size]) => [n, [new Float32Array(this[n]), size]]));
    const box = new THREE.Box3().setFromArray(points.position[0]);
    return { points, index: new Uint32Array(this.index), box: [box.min.toArray(), box.max.toArray()] };
  }
}
function stand({ points, index, box }, material) {
  const g = new THREE.BufferGeometry();
  for (const [n, [list, size]] of Object.entries(points)) g.setAttribute(n, new THREE.BufferAttribute(list, size));
  g.setIndex(new THREE.BufferAttribute(points.position?.[0].length < 65536 * 3 && index instanceof Uint32Array ? Uint16Array.from(index) : index, 1));
  g.boundingBox = new THREE.Box3(new THREE.Vector3(...box[0]), new THREE.Vector3(...box[1]));
  const m = new THREE.Mesh(g, material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** The far trees of a block in one mesh a material. The pieces that stand near by, with all their leaves, are left out of its index. */
class Block {
  constructor(parts, material) {
    const points = {}, starts = []; let count = 0, corners = 0;
    for (const { points: { position: [list] }, index } of parts) { starts.push(count); count += list.length / 3; corners += index.length; }
    for (const [n, [, size]] of Object.entries(parts[0].points)) { const all = new Float32Array(count * size); parts.forEach((p, i) => all.set(p.points[n][0], starts[i] * size)); points[n] = [all, size]; }
    const List = count < 65536 ? Uint16Array : Uint32Array, ends = [0, 1].map((k) => [0, 1, 2].map((j) => Math[k ? 'max' : 'min'](...parts.map((p) => p.box[k][j]))));
    this.lists = parts.map(({ index, piece }, i) => ({ piece, list: List.from(index, (v) => v + starts[i]) }));
    this.now = new List(corners); this.mesh = stand({ points, index: this.now, box: ends }, material); this.mesh.name = 'surveyed trees'; this.fill();
    // All of them throw the shadow of this version, near by too: a point of the shadow map is 8 cm wide, and so no shadow jumps when a tree changes.
    this.cast = stand({ points: {}, index: List.from(this.lists.flatMap(({ list }) => Array.from(list))), box: ends }, material); this.cast.geometry.attributes = this.mesh.geometry.attributes;
    this.cast.name = 'surveyed trees'; this.cast.userData.only = 1 << SHADOW; this.mesh.castShadow = false;
  }
  fill() {
    const { mesh, now } = this, { index } = mesh.geometry; let n = 0;
    for (const { piece, list } of this.lists) if (!piece.fine) { now.set(list, n); n += list.length; }
    index.array = now;   // telephones let go of it once it is on the card: src/engine/lean.js
    index.clearUpdateRanges(); index.addUpdateRange(0, n); index.needsUpdate = true;
    mesh.geometry.setDrawRange(0, n); mesh.visible = n > 0;
  }
}

/** A bough along points [x, y, z, radius]. */
function bough(heap, path, sides, bark) {
  const start = heap.position.length / 3, a = new THREE.Vector3(), side = new THREE.Vector3(), across = new THREE.Vector3(), turns = Math.max(1, Math.round(path[0][3] * 9));
  let run = 0;
  path.forEach((p, i) => {
    const q = path[Math.min(path.length - 1, i + 1)], o = path[Math.max(0, i - 1)];
    a.set(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize();
    side.set(1, 0, 0).addScaledVector(a, -a.x).normalize(); across.crossVectors(a, side);
    if (i) run += Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]);
    for (let j = 0; j <= sides; j++) {
      const f = j / sides * 6.28318, n = [0, 1, 2].map((c) => side.getComponent(c) * Math.cos(f) + across.getComponent(c) * Math.sin(f));
      heap.position.push(p[0] + n[0] * p[3], p[1] + n[1] * p[3], p[2] + n[2] * p[3]); heap.normal.push(...n);
      heap.uv.push(j / sides * turns, run * 0.8); heap.color.push(...bark);
      if (i && j < sides) { const v = start + i * (sides + 1) + j, u = v - sides - 1; heap.index.push(u, v, u + 1, u + 1, v, v + 1); }
    }
  });
}

/** One tree as it was surveyed: stem, crooked limbs, and leaves in clumps about their ends. */
function grow(tree, y0, seed, heaps) {
  const { at, h, low, w, full, lean } = tree, s = SPECIES[tree.k], rnd = random(seed), [x0, z0] = at, near = heaps.near, far = heaps.far, kind = s.leaf;
  const small = Math.min(1, w / 2.6), card = s.card * (0.62 + 0.38 * small), r = w / 2 - card * (s.closed ? 0.3 : 0.16), half = (h - low) / 2 - card * (s.closed ? 0.28 : 0.14), mid = low + (h - low) / 2, tint = 0.88 + rnd() * 0.24;
  const inCrown = (dx, dy, dz, q) => {
    const v = Math.max(-0.999, Math.min(0.999, dy * q)), flat = Math.max(1e-3, Math.hypot(dx, dz)), wide = Math.sqrt(1 - v * v) / flat * Math.min(q > 1 ? q : 1, flat * q / Math.sqrt(1 - v * v));
    return [x0 + lean[0] + dx * wide * r, y0 + mid + (v + s.top * (1 - v * v) - s.top * 0.4) * half, z0 + lean[1] + dz * wide * r];
  };
  const thick = Math.max(0.028, s.girth * h), fork = Math.min(low * s.fork, h * 0.6), crook = () => (rnd() - 0.5) * s.bend;
  const foot = [x0, y0 - 0.06, z0, thick * 1.35], knot = [x0 + lean[0] * 0.45 + crook() * 0.7, y0 + fork, z0 + lean[1] * 0.45 + crook() * 0.7, thick * 0.86];
  const stem = [foot, [x0 + lean[0] * 0.06, y0 + 0.3, z0 + lean[1] * 0.06, thick * 1.04], [x0 + lean[0] * 0.24 + crook() * 0.5, y0 + fork * 0.55, z0 + lean[1] * 0.24 + crook() * 0.5, thick * 0.92], knot];
  bough(near.wood, stem, 6, s.bark); bough(far.wood, [foot, knot], 5, s.bark);

  // Where the leaves gather
  const area = 4 * Math.PI * ((r * r) ** 1.6 / 3 + 2 * (r * half) ** 1.6 / 3) ** (1 / 1.6), count = Math.max(7, Math.round(area * s.clumps * (0.4 + 0.6 * full))), clumps = [];
  const spin = rnd() * 6.283;
  if (s.crown) {
    // Rotate the Free Tree sprays into the measured crown. Both levels share the same centres.
    const cos = Math.cos(spin), sin = Math.sin(spin);
    for (const [x, y, z] of s.crown) {
      const scale = 0.98 + rnd() * 0.12;
      clumps.push({ at: [x0 + lean[0] + (x * cos - z * sin) * r * scale, y0 + mid + y * half * scale, z0 + lean[1] + (x * sin + z * cos) * r * scale] });
    }
  } else for (let i = 0; i < count; i++) {
    const dy = 1 - 2 * (i + 0.5) / count + (rnd() - 0.5) * 0.12, c = Math.min(0.97, Math.max(-0.9, dy)), f = spin + i * 2.39996 + (rnd() - 0.5) * 0.5, o = Math.sqrt(1 - c * c);
    clumps.push({ d: [Math.cos(f) * o, c, Math.sin(f) * o], at: inCrown(Math.cos(f) * o, c, Math.sin(f) * o, 0.76 + rnd() * 0.24), swell: rnd() });
  }
  // Main limbs, and from each the lesser ones to the clumps on its side
  const limbs = Array.from({ length: s.limbs }, (_, i) => {
    const f = spin + (i + rnd() * 0.5) / s.limbs * 6.283, out = 0.3 + rnd() * 0.16, end = inCrown(Math.cos(f), 0.18 + rnd() * 0.3, Math.sin(f), out + 0.1), t = thick * (0.62 - i * 0.05);
    const way = (q, b) => [knot[0] + (end[0] - knot[0]) * (q + b) + crook() * 0.7, knot[1] + (end[1] - knot[1]) * q, knot[2] + (end[2] - knot[2]) * (q + b) + crook() * 0.7];
    const path = [[knot[0], knot[1] - thick * 0.5, knot[2], t], [...way(0.3, 0.22), t * 0.86], [...way(0.62, 0.1), t * 0.68], [...end, t * 0.42]];
    bough(near.wood, path, 6, s.bark); bough(far.wood, [path[0], path[1], path[3]], s.closed ? 3 : 4, s.bark);
    return path;
  });
  for (const [i, c] of clumps.entries()) {
    if (s.crown ? i >= 16 : i % 3 === 1) { crook(); crook(); crook(); continue; }   // nobody counts them behind the leaves; the dice go on as if it were there, so the leaves stay where they are
    let best = null, d = 1e9;
    for (const l of limbs) for (const p of l.slice(1)) { const e = Math.hypot(p[0] - c.at[0], (p[1] - c.at[1]) * 1.2 + (p[1] > c.at[1] ? 0.6 : 0), p[2] - c.at[2]); if (e < d) { d = e; best = p; } }
    const t = best[3] * 0.55, m = [0, 1, 2].map((i) => (best[i] + c.at[i]) / 2 + crook() * 0.6);
    const end = [...[0, 1, 2].map((i) => m[i] + (c.at[i] - m[i]) * 0.7), t * 0.15], from = [best[0], best[1], best[2], t * 1.08];
    // Three sides, and only long ones bent: these run among the leaves
    bough(near.wood, s.crown || s.closed || d < 2.2 ? [from, end] : [from, [m[0], m[1] + d * 0.06, m[2], t * 0.66], end], 3, s.bark);
  }

  const cards = Math.min(s.crown ? 230 : Infinity, Math.max(12, Math.round(area * s.cover * full * (small < 1 ? 1.5 : 1)))), spread = Math.sqrt(area / clumps.length) * 0.62, m = new THREE.Matrix4(), e = new THREE.Euler(), p = new THREE.Vector3(), n = new THREE.Vector3();
  const middle = new THREE.Vector3(x0 + lean[0], y0 + mid - half * 0.25, z0 + lean[1]);
  for (let i = 0; i < cards; i++) {
    let c = clumps[i % clumps.length], q;
    if (s.closed) {
      // Evenly over the whole crown, with boughs that stand out, hollows between them and a few loose shoots; every fifth fills the inside
      const y = 1 - 2 * (i + rnd()) / cards, f = spin + i * 2.39996, o = Math.sqrt(1 - y * y), d = [Math.cos(f) * o, y, Math.sin(f) * o];
      c = clumps.reduce((a, b) => (b.d[0] * d[0] + b.d[1] * d[1] + b.d[2] * d[2] > a.d[0] * d[0] + a.d[1] * d[1] + a.d[2] * d[2] ? b : a));
      q = inCrown(...d, i % 5 ? 0.62 + c.swell * 0.34 + (rnd() - 0.5) * 0.14 + (i % 7 === 1 ? 0.1 + rnd() * 0.14 : 0) : 0.3 + rnd() * 0.4);
    } else q = [0, 1, 2].map((j) => c.at[j] + (rnd() + rnd() - 1) * spread * (j === 1 ? 0.8 : 1) - (j === 1 ? s.hang * card * 0.12 : 0));
    const size = card * (0.78 + rnd() * 0.44), tilt = (1 - s.hang) * 1.35;
    m.makeRotationFromEuler(e.set((rnd() - 0.5) * 2 * tilt, rnd() * 6.283, (rnd() - 0.5) * (0.5 + 5.5 * (1 - s.hang)), 'YXZ'));
    n.set((q[0] - middle.x) / r, (q[1] - middle.y) / half, (q[2] - middle.z) / r);
    // Little light reaches the inside and the underside of the crown.
    const deep = Math.min(1, n.length()), dark = s.shade ?? 0.42, shade = tint * (dark + (1 - dark) * deep * deep) * (0.86 + 0.14 * Math.max(-1, Math.min(1, n.y))) * (0.84 + rnd() * 0.32), tone = s.tone.map((v) => v * shade), warm = 0.94 + rnd() * 0.12;
    tone[0] *= warm;
    n.normalize().add(p.set(q[0] - c.at[0], q[1] - c.at[1], q[2] - c.at[2]).multiplyScalar(0.5 / spread)).add(p.set(0, 0.25, 0));
    // Rotate the sample within each triple: a fixed stride can skip entire clumps when count is divisible by three.
    const keep = i % 3 === Math.floor(i / 3) % 3;
    for (const [heap, grown] of keep ? [[near[kind], 1], [far[kind], s.closed ? 1.5 : 1.62]] : [[near[kind], 1]]) {
      const start = heap.position.length / 3;
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        p.set((u - 0.5) * size * grown, (v - 0.5) * size * grown, 0).applyMatrix4(m);
        const lit = p.clone().multiplyScalar(0.9 / size).add(n).normalize();
        heap.position.push(q[0] + p.x, q[1] + p.y, q[2] + p.z); heap.normal.push(lit.x, lit.y, lit.z); heap.uv.push(u, v); heap.color.push(...tone); heap.sway.push(Math.min(1.2, h / 10) * (v < 0.5 ? 1.3 : 0.8));
      }
      heap.index.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
  }
}

/** Grows the trees of every piece of the street: [[tree, height of the ground, seed] ...] each. Plain arrays, for a worker (trees_worker.js). */
export function growAll(tiles) {
  return tiles.map((trees) => {
    const heaps = { near: {}, far: {} };
    for (const [t, y, seed] of trees) {
      for (const level of [heaps.near, heaps.far]) for (const k of ['wood', SPECIES[t.k].leaf]) level[k] ??= new Heap();
      grow(t, y, seed, heaps);
    }
    return Object.fromEntries(Object.entries(heaps).map(([n, level]) => [n, Object.entries(level).map(([k, heap]) => [k, heap.pack(k !== 'wood')])]));
  });
}

const growBeside = (tiles) => new Promise((done) => {
  try {
    const w = new Worker(new URL('./trees_worker.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => { w.terminate(); done(data); };
    w.onerror = (e) => { console.error('tree worker', e.message); w.terminate(); done(growAll(tiles)); };
    w.postMessage(tiles);
  } catch { done(growAll(tiles)); }
});

async function closeTrees() {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const bytes = await fetchModel(`${import.meta.env.BASE_URL}city/sycamore.glb`);
  const { scene } = await new GLTFLoader().parseAsync(bytes, '');
  const size = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3()), parts = [];
  scene.traverse((m) => {
    if (!m.isMesh) return;
    parts.push(m);
    const leaves = !m.material.name.endsWith('_static');
    m.material.customProgramCacheKey = () => `sycamore-${leaves}`;
    m.material.onBeforeCompile = (shader) => {
      // Keep the export's colours up close, then match the shaded sprays and bark at the handover.
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= mix(vec3(1.), ${leaves ? 'vec3(.74, .75, .68)' : 'vec3(.66, .64, .62)'}, smoothstep(9., 21., length(vViewPosition)));`);
      if (!leaves) return;
      shader.uniforms.time = wind.time;
      shader.vertexShader = WIND + shader.vertexShader.replace('#include <project_vertex>', `
        vec3 worldLeaf = (instanceMatrix * vec4(transformed, 1.)).xyz;
        transformed.xz += BLOWS * (.22 * gust(worldLeaf.xz) + .09 * flap(worldLeaf.xz, position.x)) * smoothstep(7., 20., position.y);
        #include <project_vertex>`);
    };
  });
  return (trees) => {
    const matrices = trees.map(([t, y, seed]) => {
      const m = new THREE.Matrix4().makeRotationY(seed * 2.4);
      m.scale(new THREE.Vector3(t.w / size.x, t.h / 22.915, t.w / size.z));
      m.elements[4] = t.lean[0] / 22.915; m.elements[6] = t.lean[1] / 22.915;
      return m.setPosition(t.at[0], y - 0.08, t.at[1]);
    });
    return parts.map(({ geometry, material }) => {
      const mesh = new THREE.InstancedMesh(geometry, material, trees.length);
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.name = 'Free Tree'; mesh.visible = false; mesh.receiveShadow = true; mesh.computeBoundingSphere();
      return mesh;
    });
  };
}

/** The surveyed trees, every one with a shape of its own, in pieces of the street. They grow in a worker while the rest is built. */
async function ownTrees(list, ground, time) {
  if (!list.length) return { pieces: [], blocks: [] };
  const leaves = Object.fromEntries(Object.entries(SPRAYS).map(([k, draw], i) => [k, leafMaterial(picture(draw, 7 + i, false, k === 'tipuana' ? 1024 : 512), time, true, k === 'tipuana' ? 0.1 : 0.28)]));
  const wood = new THREE.MeshLambertMaterial({ map: picture(furrows, 3, true), vertexColors: true }), tiles = new Map();
  list.forEach((t, i) => {
    const detailed = t[4].k === 'tipuana', span = detailed ? 10 : PIECE;
    const key = `${span}:${Math.floor(t[0] / span)},${Math.floor(t[1] / span)}`;
    if (!tiles.has(key)) tiles.set(key, []);
    tiles.get(key).push([t[4], ground.top(t[0], t[1]), 100 + i * 7]);
  });
  const all = [...tiles.values()], blocks = new Map(), cloth = (k) => (k === 'wood' ? wood : leaves[k]);
  const [grown, detail] = await Promise.all([growBeside(all), list.some(t => t[4].k === 'tipuana') && closeTrees().catch(console.warn)]);
  const pieces = grown.map((level, i) => {
    const spots = all[i].map(([t, y]) => [t.at[0], y + 3, t.at[1]]), [x, , z] = spots[0];
    const piece = { centre: new THREE.Vector3(...[0, 1, 2].map((j) => spots.reduce((n, t) => n + t[j], 0) / spots.length)), fine: false, near: level.near.map(([k, p]) => stand(p, cloth(k))), blocks: [] };
    for (const m of piece.near) { m.visible = m.castShadow = false; m.name = 'surveyed trees'; }
    if (detail && all[i][0][0].k === 'tipuana') piece.close = detail(all[i]);
    for (const [k, p] of level.far) { const key = `${Math.floor(x / BLOCK)},${Math.floor(z / BLOCK)},${k}`; if (!blocks.has(key)) blocks.set(key, []); blocks.get(key).push({ ...p, piece }); }
    return piece;
  });
  return { pieces, blocks: [...blocks].map(([key, parts]) => { const b = new Block(parts, cloth(key.split(',')[2])); for (const p of parts) p.piece.blocks.push(b); return b; }) };
}

/** The trees that only the map has: three broad ones, each near, far and its wood, and a palm. */
export function mapShapes() {
  const trunk = new THREE.CylinderGeometry(0.018, 0.027, 0.94, 9).translate(0, 0.44, 0);
  return { broad: [11, 29, 47].map((s) => { const [near, wood] = broadleaf(s, 130, 0.2), [far] = broadleaf(s, 36, 0.34); alike(near, far); return { near, far, wood }; }), palm: [fronds(), trunk] };
}

export function makeTrees(city, ground, mask) {
  const group = new THREE.Group(), { time } = wind, leaves = leafMaterial(leafTexture(), time, false);
  const bark = new THREE.MeshLambertMaterial({ color: 0x75685a }), palm = new THREE.MeshLambertMaterial({ color: 0x55683c, side: THREE.DoubleSide }), stem = new THREE.MeshLambertMaterial({ color: 0x7b6856 });
  const { broad: shapes, palm: [crown, trunk] } = mapShapes(), palms = [[crown, palm], [trunk, stem]];
  const tiles = new Map();
  const own = city.trees.filter((t) => t[4]);
  city.trees.filter((t) => !t[4]).forEach((t, i) => {
    const key = `${Math.floor(t[0] / 100)},${Math.floor(t[1] / 100)},${t[3] ? 'p' : i % 3}`;
    if (!tiles.has(key)) tiles.set(key, []);
    tiles.get(key).push(t);
  });

  const c = document.createElement('canvas');
  c.width = 2500; c.height = 1900;
  const k = c.getContext('2d', { willReadFrequently: true });
  k.drawImage(mask.userData.small ?? mask.image, 0, 0, 2500, 1900); mask.userData.small?.close();
  const paved = k.getImageData(0, 0, 2500, 1900).data, pits = [];
  ground.pave(paved, 2500);

  const rnd = random(5), matrix = new THREE.Matrix4(), q = new THREE.Quaternion(), color = new THREE.Color(), levels = [];
  for (const [key, list] of tiles) {
    const kind = key.split(',')[2], centre = new THREE.Vector3();
    const spots = list.map(([x, z, h]) => {
      const tall = kind === 'p' ? 9 + rnd() * 3 : Math.max(h, 3.2), wide = kind === 'p' ? tall : Math.min(tall, 11) * (0.95 + rnd() * 0.3), y = ground.top(x, z);
      centre.add(new THREE.Vector3(x, y, z));
      if (paved[(Math.floor(z - ground.z0) * 2500 + Math.floor(x - ground.x0)) * 4 + 1] > 127) pits.push([x, y, z]);
      return { m: matrix.compose(new THREE.Vector3(x, y - 0.05, z), q.setFromAxisAngle(UP, rnd() * 6.283), new THREE.Vector3(wide, tall, wide)).clone(), v: 0.8 + rnd() * 0.35, w: rnd() };
    });
    centre.divideScalar(list.length);
    const raise = (parts) => parts.map(([g, m]) => {
      const inst = new THREE.InstancedMesh(g, m, spots.length);
      spots.forEach((s, i) => { inst.setMatrixAt(i, s.m); if (m === leaves) inst.setColorAt(i, color.setRGB(s.v * (0.72 + s.w * 0.2), s.v * 0.76, s.v * 0.62)); });
      inst.castShadow = inst.receiveShadow = true;
      inst.computeBoundingSphere(); inst.name = kind === 'p' ? 'palms of the map' : 'trees of the map';
      group.add(inst);
      return inst;
    });
    if (kind === 'p') raise(palms);
    else { const { near, far, wood } = shapes[kind], [mesh] = raise([[far, leaves], [wood, bark]]); levels.push({ centre, mesh, near, far }); shadowOf(mesh, far); }
  }

  /** The same places once more, with the light version, for the shadows alone. */
  function shadowOf(mesh, far) { const cast = new THREE.InstancedMesh(far, mesh.material, mesh.count); cast.instanceMatrix = mesh.instanceMatrix; cast.name = mesh.name; cast.castShadow = true; mesh.castShadow = false; cast.userData.only = 1 << SHADOW; cast.computeBoundingSphere(); group.add(cast); }

  // c3431908CF5533A: clumps spilling over the coping beneath the surveyed trees.
  // Distances from the corner and crown sizes estimated from the cadastral photo.
  for (const wall of city.walls) {
    if (!wall.stoneProfile) continue;
    const [cx, cz] = wall.p[1], centre = new THREE.Vector3(cx, ground.at(cx, cz) + wall.stoneProfile[1], cz);
    const crowns = [], rnd = random(3431908);
    for (const [end, distances] of [[0, [1, 2.1, 7, 8.5, 10, 13, 15]], [2, [1, 2.4, 3.6, 8, 9.5, 11, 12, 17, 18.7, 20, 22, 24]]]) {
      const [x, z] = wall.p[end], length = Math.hypot(x - cx, z - cz);
      const dx = (x - cx) / length, dz = (z - cz) / length;
      const rise = ground.at(x, z) + wall.stoneProfile[end] - centre.y;
      for (const d of distances) {
        const inset = (end - 1) * (0.55 + rnd() * 0.55), h = 2.1 + rnd() * 1.6;
        const p = new THREE.Vector3(cx + dx * d + dz * inset, centre.y + rise * d / length - h * 0.54, cz + dz * d - dx * inset);
        crowns.push(matrix.compose(p, q.setFromAxisAngle(UP, rnd() * 6.283), new THREE.Vector3(4, h, 4)).clone());
      }
    }
    const { near, far } = shapes[0], mesh = new THREE.InstancedMesh(far, leaves, crowns.length);
    crowns.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, color.setRGB(0.48, 0.68, 0.42)); });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh); levels.push({ centre, mesh, near, far }); shadowOf(mesh, far);
  }

  let pieces = []; const growing = ownTrees(own, ground, time);
  for (const [x, z] of own) if (paved[(Math.floor(z - ground.z0) * 2500 + Math.floor(x - ground.x0)) * 4 + 1] > 127) pits.push([x, ground.top(x, z), z]);
  /** Wait for it before the trees are looked after by others. */
  group.userData.grown = growing.then((made) => { pieces = made.pieces; group.add(...pieces.flatMap((p) => p.near.concat(p.close || [])), ...made.blocks.flatMap((b) => [b.mesh, b.cast])); });

  // Trees in the pavement stand in a square of earth with a stone rim.
  const paint = (g, tone) => { const c = color.set(tone).toArray(); g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => c).flat(), 3)); return g; };
  const pit = [paint(new THREE.PlaneGeometry(1.02, 1.02).rotateX(-Math.PI / 2).translate(0, 0.025, 0), 0x5b4a38)];
  for (const s of [-1, 1]) pit.push(paint(new THREE.BoxGeometry(1.2, 0.1, 0.09).translate(0, 0, s * 0.55), 0xa39c8e), paint(new THREE.BoxGeometry(0.09, 0.1, 1.02).translate(s * 0.55, 0, 0), 0xa39c8e));
  const slope = new THREE.Vector3(), beds = new Map(), rims = [];
  for (const p of pits) { const key = `${Math.floor(p[0] / PITS)},${Math.floor(p[2] / PITS)}`; if (!beds.has(key)) beds.set(key, []); beds.get(key).push(p); }
  const square = mergeGeometries(pit), soil = new THREE.MeshLambertMaterial({ vertexColors: true });
  for (const own of beds.values()) {
    const inst = new THREE.InstancedMesh(square, soil, own.length);
    own.forEach(([x, y, z], i) => {
      slope.set(ground.at(x - 0.6, z) - ground.at(x + 0.6, z), 1.2, ground.at(x, z - 0.6) - ground.at(x, z + 0.6)).normalize();
      inst.setMatrixAt(i, matrix.compose(new THREE.Vector3(x, y, z), q.setFromUnitVectors(UP, slope), new THREE.Vector3(1, 1, 1)));
    });
    inst.receiveShadow = true; inst.computeBoundingSphere(); inst.name = 'tree pits';
    group.add(inst); rims.push(inst);
  }
  group.userData.pits = rims;

  const turned = new Set(), gone = steps();
  group.userData.update = (camera) => {
    time.value = performance.now() / 1000;
    const look = gone(camera.position);
    if (look) for (const r of rims) r.visible = r.boundingSphere.center.distanceTo(camera.position) - r.boundingSphere.radius < PIT;
    if (look) for (const l of levels) l.mesh.geometry = Math.hypot(l.centre.x - camera.position.x, l.centre.z - camera.position.z) < NEAR + 50 && camera.position.y - l.centre.y < 60 ? l.near : l.far;
    for (const p of pieces) {
      const distance = p.centre.distanceToSquared(camera.position), fine = distance < (p.fine ? 52 : 48) ** 2;
      if (p.close) {
        const close = distance < (p.detailed ? 23 : 20) ** 2;
        if (close !== p.detailed) {
          p.detailed = close;
          for (const m of p.close) m.visible = close;
          for (const m of p.near) m.visible = fine && !close;
        }
      }
      if (fine === p.fine) continue;
      p.fine = fine;
      for (const m of p.near) m.visible = fine && !p.detailed;
      for (const b of p.blocks) turned.add(b);
    }
    for (const b of turned) b.fill();
    turned.clear();
  };
  return group;
}
