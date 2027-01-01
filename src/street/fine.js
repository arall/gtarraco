import * as THREE from 'three';
import { fetchModel } from '../engine/packed_model.js';
import { AROUND, GLYPHS, GRAIN, SIGNS } from './car.js';

/**
 * Cars modelled from photographs, with a cabin. An entry of the catalogue with `modelled` has
 * public/cars/fine/<name>.bin and three pictures, made by scripts/street/car_models/bake.py; its head says what a point holds. Forward is -z, 0 midway between the axles.
 * With a skin of its own (`Cars.raise`): one draw for the body, one for its glass, two for the driver's door, one for the steering wheel, one for each wheel. In rows (`Rows.remodel`) three
 * lighter levels: the near one in two draws, body and glass, the others in one, their panes dark; and one draw for the wheels of each.
 */
const TURNS = 9;   // radians of the steering wheel for one of the front wheels (guessed: a turn and a half to the end)

export function unpackFine(buffer) {
  const size = new DataView(buffer).getUint32(0, true), { meshes, about } = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size))), from = 4 + size, out = {};
  for (const [name, h] of Object.entries(meshes)) {
    const g = out[name] = new THREE.BufferGeometry(), p = Float32Array.from(new Uint16Array(buffer, from + h.p, h.n * 3), (v, i) => h.o[i % 3] + v * h.k);
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(new Int8Array(buffer, from + h.q, h.n * 3), (v) => v / 127), 3));   // whole numbers would lose what a dent adds up
    g.setAttribute('tone', new THREE.BufferAttribute(new Uint8Array(buffer, from + h.t, h.n * 4), 4, true)); g.setAttribute('sheen', new THREE.BufferAttribute(new Uint8Array(buffer, from + h.s, h.n * 4), 4, true));
    g.setAttribute('place', new THREE.BufferAttribute(new Uint16Array(buffer, from + h.u, h.n * 2), 2, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buffer, from + h.i, h.m), 1));
  }
  return { meshes: out, about };
}

/** `uniforms`: sheet, gloss, signs, own (the number of the plate; in rows each has its `code`), plates, cityReflection. */
function stuff(uniforms, glass, dented) {
  const m = new THREE.MeshStandardMaterial({ side: glass ? THREE.FrontSide : THREE.DoubleSide, transparent: glass, depthWrite: !glass });
  if (dented) m.defines.DENTED = '';
  m.userData.cityReflection = uniforms.cityReflection;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 tone, sheen; attribute vec2 place; varying vec4 vTone, vSheen; varying vec2 vPlace; varying vec3 vOn; flat varying vec2 vCode, vLit; uniform vec2 own, lit;
      #ifdef USE_INSTANCING
      attribute vec4 code;
      #endif
      #ifdef DENTED
      attribute vec3 rest; attribute float hurt; varying float vHurt;
      #endif`).replace('#include <begin_vertex>', `#include <begin_vertex>
      vTone = tone; vSheen = sheen; vPlace = place; vOn = position; vCode = own; vLit = lit;
      #ifdef USE_INSTANCING
      vCode = code.xy; vLit = code.zw;
      #endif
      #ifdef DENTED
      vOn = rest; vHurt = hurt;
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vTone, vSheen; varying vec2 vPlace; varying vec3 vOn; flat varying vec2 vCode, vLit; uniform sampler2D sheet, gloss, signs, lights; uniform vec2 plates; uniform samplerCube cityReflection; vec2 sheenHere; float lost = 0.; vec3 given = vec3(0.); float unlit = 0.;
      #ifdef DENTED
      varying float vHurt;
      ${GRAIN}
      #endif
      ${AROUND}
      /** The light out of the lamps themselves. vLit: see signs() in indicators.js. */
      vec3 shine(float kind) {
        vec3 m = kind == 2. ? texture2D(lights, vPlace).rgb : kind == 0. && vPlace.y == 0. && vPlace.x > .2 ? vec3(abs(vPlace.x - .25) < .05, abs(vPlace.x - .5) < .05, abs(vPlace.x - .75) < .05) : vec3(0.);
        if (m.r + m.g + m.b < .01) return vec3(0.);
        float back = smoothstep(.55, .95, min(m.r, min(m.g, m.b))), on = floor(vLit.x), turn = vOn.x < 0. ? fract(vLit.x) : fract(vLit.y); m *= 1. - back; bool rear = vOn.z > 0.; if (rear) unlit = max(m.g, m.b);
        bvec4 is = bvec4(mod(on, 2.) > .5, mod(floor(on / 2.), 2.) > .5, mod(floor(on / 4.), 2.) > .5, mod(floor(on / 8.), 2.) > .5);   // brake, day light, reverse, full beam
        vec3 hot = kind == 2. ? m * m * m * m : vec3(0.), c = (vec3(1.7, .2, 0.) * m.r + vec3(1.5, .34, .02) * hot.r) * turn;   // a pale core, full colour round it; a strip that is not drawn has no core
        if (rear) { if (is.x) c += vec3(1.5, 0., .01) * m.g + vec3(1.7, .12, .2) * hot.g + vec3(1.3, 0., .01) * m.b; else if (is.w) c += vec3(.6, 0., .004) * m.b; if (is.z) c += vec3(4.2, 4., 3.6) * back; }
        else { if (is.y) c += vec3(6., 6.3, 6.8) * m.b * (1. - .7 * turn); if (is.w) c += vec3(7., 6.8, 6.2) * m.g; }
        return c;
      }`).replace('#include <color_fragment>', `#include <color_fragment>
      {
        if (vSheen.w > .95 && !gl_FrontFacing) discard;
        float kind = floor(vSheen.z * 255. / 64. + .5); vec2 ax = dFdx(vPlace), ay = dFdy(vPlace), px = dFdx(vOn.xy), py = dFdy(vOn.xy);
        vec3 dye = diffuseColor.rgb; diffuseColor = vec4(pow(vTone.rgb, vec3(2.2)), vTone.a); sheenHere = vSheen.xy;
        if (kind == 1.) { if (gl_FrontFacing) diffuseColor.rgb = dye; else { diffuseColor.rgb = vec3(.012); sheenHere = vec2(.95, 0.); } }   // the back of the metal is in the dark
        else if (kind == 2.) { diffuseColor.rgb = textureGrad(sheet, vPlace, ax, ay).rgb; sheenHere = textureGrad(gloss, vPlace, ax, ay).rg; }
        else if (kind == 3.) { // the number of this very car, as in car.js
          vec2 q = vec2(vOn.z < 0. ? -vOn.x : vOn.x, vOn.y - (vOn.z < 0. ? plates.x : plates.y)); float cell = (q.x + .205) / .062, i = floor(cell);
          if (i > 3.) { cell -= .35; i = floor(cell); }
          if (abs(q.y) < .042 && i >= 0. && i < 7. && cell < 7. && dot(px, px) < .0009) {
            float many = ${SIGNS.length}., v = i < 4. ? vCode.x : vCode.y, g = mod(floor(v / pow(many, i < 4. ? 3. - i : 6. - i) + .002), many);
            diffuseColor.rgb = textureGrad(signs, vec2((g + fract(cell)) / many, ${GLYPHS.at} + (.5 - q.y / .084) * ${GLYPHS.high}), px * vec2(16. / many, 0.), vec2(0., py.x * .1 + px.y * .1)).rgb;
          }
        }
        diffuseColor.rgb *= 1. - .45 * vSheen.w;   // the roof keeps the sky from the cabin
        #ifdef DENTED
        float worn = smoothstep(.3, .75, vHurt * (.3 + .9 * grain(vOn * vec3(9., 26., 9.)))) * (1. - vSheen.w);
        diffuseColor = mix(diffuseColor, vec4(vec3(${glass ? '.42' : '.09'}), ${glass ? '.8' : '1.'}), worn * .8); sheenHere = mix(sheenHere, vec2(.8, .1), worn); lost = smoothstep(.3, .7, vHurt);
        #endif
        // what gives light of its own shows that, not the sky in it
        if (gl_FrontFacing || vSheen.w < .5) given = shine(kind) * (1. - lost);
        diffuseColor.rgb *= 1. - max(.55 * unlit, .9 * min(1., max(given.r, max(given.g, given.b))));   // a red lens is dark while nothing burns behind it
      }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(.05, sheenHere.x);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = sheenHere.y;')
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      {
        vec3 v = normalize(vViewPosition), r = inverseTransformDirection(reflect(-v, normal), viewMatrix), city = textureCube(cityReflection, r).rgb; float edge = pow(1. - saturate(dot(normal, v)), 5.), even = 1. - sheenHere.x;
        vec3 probe = mix(around(r), city, .86 * even * step(.0001, dot(city, city)));
        ${glass ? 'float seen = max(diffuseColor.a, edge * .7); totalEmissiveRadiance += probe * mix(.06, .7, edge) / seen; diffuseColor.a = seen;'
    : 'totalEmissiveRadiance += given; totalEmissiveRadiance += (1. - .9 * min(1., max(given.r, max(given.g, given.b)))) * probe * mix(mix(vec3(.05), diffuseColor.rgb * .55, sheenHere.y), vec3(.6), edge) * even * even * (1. - .75 * vSheen.w) * (gl_FrontFacing ? 1. : .25);'}
      }`);
  };
  m.customProgramCacheKey = () => `modelled car ${glass}`;
  return m;
}

export class Fine {
  constructor({ meshes, about }, sheet, gloss, lights) { Object.assign(this, { meshes, about, sheet, gloss, lights, plain: null }); }

  uniforms(k, code) { return { sheet: { value: this.sheet }, gloss: { value: this.gloss }, lights: { value: this.lights }, lit: { value: new THREE.Vector2() }, signs: { value: k.map }, own: { value: code }, plates: { value: new THREE.Vector2(...this.about.plates) }, cityReflection: k.material.userData.cityReflection }; }

  /** All that one car wears; its wheels come from `wheel`. */
  wear(c, k) {
    if (!this.plain) { this.plain = stuff(this.uniforms(k, new THREE.Vector2()), false, false); this.plain.userData.shared = true; }
    const { hinge: [x, z], steering: [sx, sy, sz, lean] } = this.about, own = this.uniforms(k, c.code), material = stuff(own, false, true), pane = stuff(own, true, true), leaf = new THREE.Group(), hung = new THREE.Group();
    const [solid, glass, door, window] = ['solid', 'glass', 'leaf', 'pane'].map((n) => {
      const g = new THREE.BufferGeometry(), { position, normal, tone, sheen, place } = this.meshes[n].attributes;
      for (const [name, a] of Object.entries({ position: position.clone(), normal: normal.clone(), rest: position, out3: normal, hurt: new THREE.Float32BufferAttribute(position.count, 1), tone, sheen, place })) g.setAttribute(name, a);
      g.setIndex(this.meshes[n].index); return new THREE.Mesh(g, n === 'glass' || n === 'pane' ? pane : material);
    });
    leaf.position.set(x, 0, z); hung.position.set(-x, 0, -z); hung.add(door, window); leaf.add(hung);
    const wheel = new THREE.Mesh(this.meshes.steering, this.plain), turned = new THREE.Matrix4();
    return { material, lit: own.lit.value, skins: [solid, glass, door, window].map((m) => m.geometry), leaf, parts: [solid, glass, leaf, wheel],
      /** The steering wheel follows a front wheel. */
      steers(hub) { wheel.updateMatrix = () => { wheel.matrix.makeRotationX(-lean).multiply(turned.makeRotationZ(hub.rotation.y * TURNS)).setPosition(sx, sy, sz); wheel.matrixWorldNeedsUpdate = true; }; } };
  }

  wheel() { return new THREE.Mesh(this.meshes.wheel, this.plain); }

  /** What cars wear in rows, level by level. */
  rows(k) {
    const { meshes } = this; this.many ??= Object.fromEntries([['body', false], ['pane', true], ['round', false]].map(([n, glass]) => [n, stuff(this.uniforms(k, new THREE.Vector2()), glass, false)]));
    return { ...this.many, levels: ['near', 'light', 'far'].map((n) => ({ body: meshes[n], glass: meshes[`${n}_glass`], wheel: meshes[`${n}_wheel`] })) };
  }

  /** For `compileAhead`: meshes with all that is worn, and what that is. */
  samples(k) {
    const some = new THREE.Group(), w = this.wear({ code: new THREE.Vector2() }, k), { levels: [near], body, pane, round } = this.rows(k), row = (g, m, dyed) => { const q = new THREE.InstancedMesh(g, m, 1); if (dyed) q.setColorAt(0, new THREE.Color()); return q; };
    some.add(...w.parts, row(near.body, body, true), row(near.glass, pane), row(near.wheel, round)); const worn = new Set(); some.traverse((m) => { m.receiveShadow = true; if (m.material) worn.add(m.material); }); return { some, worn: [...worn] };
  }
}

export async function fetchFine(name) {
  const at = `${import.meta.env.BASE_URL}cars/fine/${name}`, picture = async (n, space) => { const t = await new THREE.TextureLoader().loadAsync(`${at}_${n}.webp`); return Object.assign(t, { colorSpace: space, anisotropy: 8 }); };
  const [model, sheet, gloss, lights] = await Promise.all([fetchModel(`${at}.bin`), picture('colour', THREE.SRGBColorSpace), picture('sheen', THREE.NoColorSpace), picture('lights', THREE.NoColorSpace)]);
  return new Fine(unpackFine(model), sheet, gloss, lights);
}
