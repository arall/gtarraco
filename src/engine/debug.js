import * as THREE from 'three';
import { onLanguage, t as words } from '../ui/i18n.js';
import { Minds } from './minds.js';
import './debug.css';

/**
 * P opens it, X goes through the views, ?debug begins with it. Loaded only when asked for; closed, it takes back all it put in the way.
 * Every draw is counted by what it belongs to, as it goes to the card. A kind that is hidden is not drawn, but is still worked out.
 */
const KINDS = { ground: 0x8d7b5a, paving: 0xb8b08f, houses: 0xd9854a, fronts: 0xf2c14e, landmarks: 0xc86bfa, trees: 0x4fc25b, furniture: 0x36c9c6, people: 0xff5d8f, cars: 0x4d8dff, rail: 0xa7b4c2, player: 0xffffff };
const VIEWS = ['normal', 'wire', 'xray', 'density', 'overdraw'];
/** What the card is asked about, one a frame: the whole of it, or one pass. Of `rare` passes every run is asked about, for they come seldom. */
const PASSES = { town: { rare: true }, moving: {}, main: {}, finish: {}, reflections: { rare: true } }, ORDER = ['frame', 'main', 'moving', 'finish'], ASKED = 60;
const EVERY = 500, WEIGH = 5000, KEPT = 240, SETTLE = 6, SAMPLES = 40, HEAVY = 6;

const vertexShader = `#include <common>
  #include <skinning_pars_vertex>
  varying vec3 vAt; varying float vScale;
  void main() {
    #include <skinbase_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    #include <project_vertex>
    mat4 place = modelMatrix;
    #ifdef USE_INSTANCING
      place = place * instanceMatrix;
    #endif
    vAt = (modelMatrix * vec4(transformed, 1.)).xyz;
    #ifdef USE_INSTANCING
      vAt = (place * vec4(transformed, 1.)).xyz;
    #endif
    vScale = pow(abs(determinant(mat3(place))), 2. / 3.);
  }`;
const PLAIN = 'uniform vec3 tone; void main() { gl_FragColor = vec4(tone, 1.); }';
// The ground a pixel covers on the surface, over the mean size of a triangle there.
const DENSITY = `uniform float area; varying vec3 vAt; varying float vScale;
  void main() {
    vec3 n = cross(dFdx(vAt), dFdy(vAt)); float pixel = length(n), many = pixel / max(area * vScale, 1e-9);
    float k = clamp((log2(max(many, 1e-6)) + 8.) / 9., 0., 1.);
    vec3 c = k < .35 ? mix(vec3(.02, .05, .3), vec3(.0, .4, .5), k / .35) : k < .65 ? mix(vec3(.0, .4, .5), vec3(.9, .7, .05), (k - .35) / .3) : mix(vec3(.9, .7, .05), vec3(1., .03, .02), (k - .65) / .35);
    if (area <= 0.) c = vec3(.1);
    gl_FragColor = vec4(c * (.45 + .55 * abs(n.y / max(pixel, 1e-12))), 1.);
  }`;

const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;
const short = (n) => n >= 1e6 ? `${(n / 1e6).toFixed(2)} M` : n >= 1e3 ? `${(n / 1e3).toFixed(n < 1e4 ? 1 : 0)} k` : `${Math.round(n)}`;
const megabytes = (n) => `${(n / 1048576).toFixed(n < 10485760 ? 1 : 0)} MB`;
const blank = () => Object.fromEntries(Object.keys(KINDS).map((k) => [k, { triangles: 0, draws: 0, cast: 0 }]));

export class Debug {
  /** `roots`: [thing of the scene, kind]. `work`: [thing, name of its method, kind or part of the frame]. */
  constructor({ renderer, scene, camera, light, relief, finisher, sight, shade, me, roots, work, street }) {
    Object.assign(this, { renderer, scene, camera, light, relief, finisher, sight, shade, me, work, open: false, view: 'normal', hidden: new Set(), undo: [], stack: [], cost: null, trial: null });
    this.roots = new Map(roots.filter(([o]) => o)); this.kinds = new WeakMap(); this.areas = new WeakMap(); this.skins = new Map();
    this.gl = renderer.getContext();
    this.lines = this.gl.getExtension('WEBGL_polygon_mode');
    this.timer = this.gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.queries = [];
    this.street = street; this.build(); onLanguage(() => this.label());
  }

  // -------------------------------------------------------------- the panel
  build() {
    const make = (tag, to, name = '') => { const e = document.createElement(tag); e.className = name; to.append(e); return e; };
    this.box = make('div', document.body); this.box.id = 'debug'; this.box.hidden = true;
    this.top = make('div', this.box, 'top');
    this.graph = make('canvas', this.box); this.graph.width = KEPT * 2; this.graph.height = 80;
    this.facts = make('div', this.box, 'facts');
    const views = make('div', this.box, 'views');
    this.buttons = VIEWS.map((v) => { const b = make('button', views); b.onclick = () => { this.look(v); b.blur(); }; return b; });
    this.legend = make('div', this.box, 'legend');
    this.table = make('table', this.box); this.head = make('tr', make('thead', this.table)); const body = make('tbody', this.table);
    this.rows = Object.entries(KINDS).map(([kind, colour]) => {
      const row = make('tr', body), name = make('td', row), dot = make('i', name), label = make('span', name), cells = Array.from({ length: 6 }, () => make('td', row));
      dot.style.background = `#${colour.toString(16).padStart(6, '0')}`;
      row.onclick = () => { if (this.trial) return; if (!this.hidden.delete(kind)) this.hidden.add(kind); this.shade.stale = true; this.show(); };
      return { kind, row, label, cells };
    });
    this.measure = make('button', this.box); this.measure.hidden = !this.timer; this.measure.onclick = () => { this.measure.blur(); this.begun(); };
    this.heavyTitle = make('b', this.box); this.heavy = make('div', this.box, 'heavy');
    this.thinks = make('button', this.box); this.thinks.onclick = () => { this.minds.turn(!this.minds.on); this.thinks.setAttribute('aria-pressed', this.minds.on); this.thinks.blur(); }; this.thinks.setAttribute('aria-pressed', false);
    this.minds = new Minds(this.box, { camera: this.camera, me: this.me, ...this.street });
    this.label();
  }

  label() {
    this.buttons.forEach((b, i) => { b.textContent = words(`view_${VIEWS[i]}`); });
    this.head.replaceChildren(...['', '%', 'debugTriangles', 'debugDraws', 'JS ms', 'MB', 'GPU ms'].map((k) => { const e = document.createElement('th'); e.textContent = k.startsWith('debug') ? words(k) : k; return e; }));
    for (const { kind, row, label } of this.rows) { label.textContent = words(`kind_${kind}`); row.title = words('debugHide'); }
    this.measure.textContent = words('debugMeasure'); this.measure.title = words('debugMeasureHelp');
    this.heavyTitle.textContent = words('debugHeavy'); this.thinks.textContent = words('debugMinds'); this.thinks.title = words('debugMindsHelp');
    this.look(this.view);
  }

  toggle() {
    this.open = !this.open; this.box.hidden = !this.open; document.body.classList.toggle('debugging', this.open);
    if (this.open) this.start(); else this.stop();
  }

  /** The next view; after the last one the panel closes. */
  next() { if (this.view === VIEWS.at(-1)) { this.toggle(); return; } if (!this.open) this.toggle(); this.look(VIEWS[VIEWS.indexOf(this.view) + 1]); }

  look(view) {
    this.view = view; this.finisher.frame = 0;
    this.buttons.forEach((b, i) => b.setAttribute('aria-pressed', VIEWS[i] === view));
    this.legend.textContent = view === 'normal' ? '' : words(`legend_${view}`); this.legend.className = `legend ${view}`;
  }

  // -------------------------------------------------------------- what is put in the way
  put(o, name, f) { const own = Object.hasOwn(o, name), was = o[name]; o[name] = f(was); this.undo.push(() => { if (own) o[name] = was; else delete o[name]; }); }

  start() {
    this.times = []; this.gpu = []; this.half = false; this.frames0 = 0; this.last = 0; this.stack = []; this.clear(); this.weighed = 0;
    this.put(this.renderer, 'renderBufferDirect', (draw) => (...a) => this.draw(draw, ...a));
    this.passes = Object.fromEntries(Object.keys(PASSES).map((k) => [k, { ms: [], runs: 0 }])); this.turn = 0;
    const pass = (o, name, which) => { if (o?.[name]) this.put(o, name, (f) => (...a) => { const k = which(...a); if (!k) return f.apply(o, a); this.ask(k); try { return f.apply(o, a); } finally { this.passed(k); } }); };
    const { shade, finisher } = this;
    if (finisher.timer) { Object.defineProperty(finisher.timer, 'taken', { configurable: true, get: () => true }); this.undo.push(() => { delete finisher.timer.taken; }); }   // the size of the picture stays as it is while the card is timed
    pass(this.renderer, 'render', (scene, camera) => (camera === shade.nobody ? 'town' : scene === shade.alone ? 'moving' : scene === this.scene && camera === this.camera ? 'main' : camera.parent && camera.parent === this.relief?.eye ? 'reflections' : null));
    pass(finisher.pass, 'render', () => 'finish'); pass(finisher.out, 'render', () => 'finish'); if (this.relief) pass(this.relief, 'blur', () => 'reflections');
    for (const [o, name, part] of this.work) if (o?.[name]) this.put(o, name, (f) => (...a) => { this.enter(part); try { return f.apply(o, a); } finally { this.leave(); } });
  }

  stop() {
    this.minds.turn(false); this.thinks.setAttribute('aria-pressed', false);
    this.ended(); this.look('normal');
    if (this.hidden.size) { this.hidden.clear(); this.shade.stale = true; }
    for (const f of this.undo.splice(0).reverse()) f();
    this.told = this.drawn = this.shaded = this.meshes = this.casts = null; this.counting?.done(null); this.counting = null;
    if (this.query) { this.gl.endQuery(this.timer.TIME_ELAPSED_EXT); this.gl.deleteQuery(this.query.q); this.query = null; }
    this.gpu = []; this.half = false; this.frames0 = 0;
    for (const { q } of this.queries.splice(0)) this.gl.deleteQuery(q);
  }

  clear() { this.frames = 0; this.seen = blank(); this.pass = { picture: 0, shadows: 0, mirrors: 0 }; this.spent = {}; this.meshes = this.casts = null; this.since = performance.now(); }

  /** Time goes to the innermost part that is at work. */
  enter(part) { const now = performance.now(), top = this.stack.at(-1); if (top) top.own += now - this.mark; this.stack.push({ part, own: 0 }); this.mark = now; }

  leave() { const now = performance.now(), { part, own } = this.stack.pop(); this.spent[part] = (this.spent[part] || 0) + own + now - this.mark; this.mark = now; }

  // -------------------------------------------------------------- one frame
  begin(now) {
    if (!this.open) return;
    const gap = now - this.last; this.last = now;
    if (gap > 0 && gap < 1000) { this.times.push(gap); if (this.times.length > KEPT) this.times.shift(); }
    if (now - this.since > EVERY - 40 && !this.meshes) { this.meshes = new Map(); this.looked = 0; }   // the last frames are looked at thing by thing
    this.frames0 = (this.frames0 ?? 0) + 1; this.asking = this.trial ? 'frame' : ORDER[this.turn++ % ORDER.length]; if (this.asking === 'frame') this.startQuery('frame');
    if (this.trial) this.trial.off = !this.trial.off;
    if (this.meshes) this.looked++;
    this.enter('rest');
  }

  end() {
    if (!this.open || !this.stack.length) return;
    this.leave(); this.frames++; this.minds.update();
    if (this.query?.of === 'frame') this.endQuery();
    this.answers();
    if (this.trial) this.try();
    if (this.counting) { if (--this.counting.left) return; const { done } = this.counting; this.counting = null; this.show(); this.clear(); done(this.told); return; }
    if (performance.now() - this.since > EVERY && this.meshes) { this.show(); this.clear(); }
  }

  // One question at a time may be open, so passes take turns: never one inside another, nor inside that of the whole frame.
  startQuery(of) { if (!this.timer || this.query || this.gl.getQuery(this.timer.TIME_ELAPSED_EXT, this.gl.CURRENT_QUERY)) return; const q = this.gl.createQuery(); this.gl.beginQuery(this.timer.TIME_ELAPSED_EXT, q); this.query = { q, of, step: this.trial?.step, off: this.trial?.off }; }
  endQuery() { this.gl.endQuery(this.timer.TIME_ELAPSED_EXT); this.queries.push(this.query); this.query = null; }

  /** A pass begins: `finish` has two halves, whose times are added up. */
  ask(k) {
    const p = this.passes[k]; if (k !== 'finish' || !this.half) p.runs++;
    if (PASSES[k].rare && this.query?.of === 'frame') { this.gl.endQuery(this.timer.TIME_ELAPSED_EXT); this.gl.deleteQuery(this.query.q); this.query = null; }   // the whole frame can be asked about again in a moment, this not
    if (PASSES[k].rare || this.asking === k) this.startQuery(k);
  }
  passed(k) {
    if (k === 'finish' && !(this.half = !this.half)) { if (this.query?.of === k) this.endQuery(); return; }
    if (k !== 'finish' && this.query?.of === k) this.endQuery();
  }

  answers() {
    const { gl, timer } = this, broken = timer && gl.getParameter(timer.GPU_DISJOINT_EXT);
    while (this.queries.length && gl.getQueryParameter(this.queries[0].q, gl.QUERY_RESULT_AVAILABLE)) {
      const { q, of, step, off } = this.queries.shift(), ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q);
      if (broken) continue;
      if (of !== 'frame') { const { ms: list } = this.passes[of]; list.push(ms); if (list.length > ASKED) list.shift(); continue; }
      this.gpu.push(ms); if (this.gpu.length > ASKED) this.gpu.shift();
      if (this.trial && step === this.trial.step && this.trial.waited >= SETTLE) this.trial.list[+off].push(ms);
    }
  }

  kind(o) {
    let kind = this.kinds.get(o);
    if (kind) return kind;
    let p = o; while (p && !this.roots.has(p) && p !== this.scene) p = p.parent;
    if (!p) return null;
    kind = this.roots.get(p) ?? 'ground'; this.kinds.set(o, kind); return kind;
  }

  draw(draw, camera, scene, geometry, material, object, group) {
    const kind = this.kind(object), pass = camera === this.camera ? 'picture' : camera === this.light.shadow.camera ? 'shadows' : camera.parent && camera.parent === this.relief?.eye ? 'mirrors' : null;
    if (!kind || !pass) return draw(camera, scene, geometry, material, object, group);
    if (this.hidden.has(kind) || (pass === 'picture' && this.trial?.off && this.trial.kind === kind)) return;
    const r = this.renderer.info.render, { calls, triangles, lines } = r, picture = pass === 'picture';
    if (picture && this.view !== 'normal') {
      if (object.material.isShaderMaterial) return;   // sky, sea, jets: they place their points themselves
      if (this.dressed(draw, camera, scene, geometry, object, group, kind) === false) return;
    } else draw(camera, scene, geometry, material, object, group);
    const twice = picture && this.view === 'wire' ? 2 : 1, drawn = object.isMesh ? (r.triangles - triangles + (r.lines - lines) / 3) / (this.lines || twice === 1 ? twice : 2) : 0;
    this.pass[pass] += drawn; if (pass === 'shadows') { this.seen[kind].cast += drawn; if (this.casts && drawn) this.casts.set(object, (this.casts.get(object) || 0) + drawn); }
    if (!picture) return;
    this.seen[kind].triangles += drawn; this.seen[kind].draws += (r.calls - calls) / twice;
    if (this.meshes && drawn) this.meshes.set(object, (this.meshes.get(object) || 0) + drawn);
  }

  // -------------------------------------------------------------- the views
  /** One material for each way a thing is put in its place, so that three.js does not change programs from draw to draw. */
  skin(name, object, options) {
    const key = `${name},${!!object.isInstancedMesh},${!!object.instanceColor},${!!object.isSkinnedMesh}`;
    if (!this.skins.has(key)) this.skins.set(key, new THREE.ShaderMaterial({ vertexShader, fragmentShader: PLAIN, side: THREE.DoubleSide, uniforms: { tone: { value: new THREE.Color() }, area: { value: 0 } }, ...options }));
    return this.skins.get(key);
  }

  dressed(draw, camera, scene, geometry, object, group, kind) {
    const give = (skin, tone, strength) => { skin.uniforms.tone.value.set(tone).multiplyScalar(strength); skin.uniformsNeedUpdate = true; draw(camera, scene, geometry, skin, object, group); };
    const add = { blending: THREE.AdditiveBlending, transparent: true };
    const net = (name, strength, options) => {
      const { gl, lines } = this;
      if (lines) { const skin = this.skin(name, object, options); lines.polygonModeWEBGL(gl.FRONT_AND_BACK, lines.LINE_WEBGL); try { give(skin, KINDS[kind], strength); } finally { lines.polygonModeWEBGL(gl.FRONT_AND_BACK, lines.FILL_WEBGL); } }
      // Without the extension three.js makes a list of edges, from points a telephone no longer keeps.
      else if (geometry.attributes.position.array && (!geometry.index || geometry.index.array)) give(this.skin(name, object, { ...options, wireframe: true }), KINDS[kind], strength);
    };
    if (this.view === 'wire') { give(this.skin('fill', object, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), KINDS[kind], 0.06); net('net', 0.9); }
    if (this.view === 'xray') net('xray', 0.16, { ...add, depthTest: false, depthWrite: false });
    if (this.view === 'overdraw') give(this.skin('overdraw', object, add), 0xff7a28, 0.09);
    if (this.view === 'density') { const skin = this.skin('density', object, { fragmentShader: DENSITY }); skin.uniforms.area.value = this.area(geometry); give(skin, 0, 1); }
  }

  /** Mean size of the triangles of a shape; 0 when its points are no longer here. */
  area(g) {
    if (this.areas.has(g)) return this.areas.get(g);
    const p = g.attributes.position, index = g.index; let sum = 0, many = 0;
    if (p.array && (!index || index.array)) {
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = index ? index.count : p.count, at = (i) => index ? index.getX(i) : i;
      for (let i = 0; i + 2 < n; i += 3) { const size = b.fromBufferAttribute(p, at(i + 1)).sub(a.fromBufferAttribute(p, at(i))).cross(c.fromBufferAttribute(p, at(i + 2)).sub(a)).length() / 2; if (size > 0) { sum += size; many++; } }
    }
    const mean = many ? sum / many : 0; this.areas.set(g, mean); return mean;
  }

  // -------------------------------------------------------------- what each kind costs the card
  /** Every other frame is drawn without the kind: a card slows its clock when it has less to do, so one stretch cannot be compared with another. */
  begun() {
    if (this.trial) return;
    this.look('normal'); if (this.hidden.size) { this.hidden.clear(); this.shade.stale = true; } this.cost = null;
    this.trial = { order: [null, ...Object.keys(KINDS)], step: 0, kind: null, off: false, waited: 0, list: [[], []], found: [] };
    const { budget } = this.finisher; if (budget) budget.sample = () => false;   // the size of the picture stays as it is
    this.renderer.domElement.style.visibility = 'hidden';   // it would flicker
    this.measure.disabled = true;
  }

  try() {
    const q = this.trial; q.waited++;
    this.measure.textContent = `${words('debugMeasure')} ${Math.round(q.step / q.order.length * 100)} %`;
    if (q.waited > 900) { this.ended(); return; }   // no answers from the card
    if (q.list.some((l) => l.length < SAMPLES)) return;
    q.found.push(median(q.list[0]) - median(q.list[1]));
    if (++q.step === q.order.length) {
      const [nothing, ...found] = q.found; this.noise = Math.max(0.1, Math.abs(nothing));   // leaving nothing out shows how far to trust it
      this.cost = Object.fromEntries(Object.keys(KINDS).map((k, i) => [k, found[i]])); this.ended(); return;
    }
    q.kind = q.order[q.step]; q.waited = 0; q.list = [[], []];
  }

  ended() { if (!this.trial) return; this.trial = null; this.renderer.domElement.style.visibility = ''; if (this.finisher.budget) delete this.finisher.budget.sample; this.measure.disabled = false; this.measure.textContent = words('debugMeasure'); }

  // -------------------------------------------------------------- memory
  /** Points and pictures the scene holds. Pictures are shared, so they are not told by kind. */
  weigh() {
    const seen = new Set(), by = Object.fromEntries(Object.keys(KINDS).map((k) => [k, 0])); let pictures = 0;
    const SIZE = { [THREE.FloatType]: 4, [THREE.HalfFloatType]: 2, [THREE.UnsignedIntType]: 4 }, PARTS = { [THREE.RedFormat]: 1, [THREE.RGFormat]: 2, [THREE.DepthFormat]: 1, [THREE.RGBA_BPTC_Format]: 1, [THREE.RGBA_S3TC_DXT1_Format]: 0.5 };
    const picture = (t) => {
      if (!t?.isTexture || seen.has(t.source)) return;
      seen.add(t.source); const i = t.image, { width = 0, height = 0, depth = 1 } = (Array.isArray(i) ? i[0] : i) || {};
      pictures += width * height * (depth || 1) * (Array.isArray(i) ? i.length : 1) * (PARTS[t.format] ?? 4) * (SIZE[t.type] ?? 1) * (t.generateMipmaps || t.isCompressedTexture ? 4 / 3 : 1);
    };
    this.scene.traverse((o) => {
      if (o.geometry) {
        const kind = this.kind(o);
        for (const a of [...Object.values(o.geometry.attributes), o.geometry.index, o.instanceMatrix, o.instanceColor]) {
          const list = a?.isInterleavedBufferAttribute ? a.data : a;
          if (list && !seen.has(list)) { seen.add(list); by[kind] += list.array?.byteLength ?? 0; }
        }
      }
      for (const m of o.material ? [o.material].flat() : []) if (!seen.has(m)) { seen.add(m); for (const v of Object.values(m)) picture(v); for (const u of Object.values(this.renderer.properties.get(m).uniforms || {})) picture(u?.value); }
    });
    this.weight = { by, pictures, points: Object.values(by).reduce((s, v) => s + v, 0) };
  }

  // -------------------------------------------------------------- what is told
  /** What the panel last showed, as data: triangles, draws and ms a frame. `cast`: triangles sent to the shadow map. Null until the panel has been open for a moment. */
  report() { return this.told ?? null; }

  /** The same over exactly so many of the next frames, every one looked at thing by thing: two countings of one place can be compared. */
  count(frames) { this.clear(); this.meshes = new Map(); this.casts = new Map(); this.looked = this.weighed = 0; return new Promise((done) => { this.counting = { left: frames, done }; }); }

  tell() {
    const { frames: n, times: ms, weight, renderer: { info }, finisher: { target, budget }, spent } = this, sum = (list, k) => list.reduce((s, v) => s + (k ? v[k] : v), 0), seen = Object.values(this.seen);
    let watched = 0; for (const m of this.sight.things.keys()) watched += m.layers.mask & 1;
    this.drawn = this.meshes; this.shaded = this.casts;   // the things themselves, for scripts/checks/scene_census.mjs
    return {
      at: [this.me.x, this.me.z], frames: n, ms: sum(ms) / (ms.length || 1), slowest: Math.max(0, ...ms), js: sum(Object.values(spent)) / n, gpu: this.gpu.length ? median(this.gpu) : null,
      // of the passes: ms of the card a run, and in how many of a hundred frames they run (the six sides of the reflections come one a frame)
      passes: !this.timer ? null : Object.fromEntries(Object.entries(this.passes).map(([k, { ms, runs }]) => [k, { ms: ms.length ? median(ms) : null, often: Math.round(100 * runs / Math.max(1, this.frames0)) }])),
      parts: Object.fromEntries(['drawing', 'sight', 'shadows', 'rest'].map((k) => [k, (spent[k] || 0) / n])), width: target.width, height: target.height, scale: budget?.scale ?? 1,
      triangles: sum(seen, 'triangles') / n, draws: sum(seen, 'draws') / n, shadows: this.pass.shadows / n, mirrors: this.pass.mirrors / n,
      kinds: Object.fromEntries(Object.entries(this.seen).map(([k, v]) => [k, { triangles: v.triangles / n, draws: v.draws / n, cast: v.cast / n, ms: (spent[k] || 0) / n, bytes: weight.by[k] }])),
      memory: { heap: performance.memory?.usedJSHeapSize ?? null, points: weight.points, pictures: weight.pictures, geometries: info.memory.geometries, textures: info.memory.textures, shaders: info.programs.length },
      watched, things: this.sight.things.size,
      heavy: [...this.meshes ?? []].sort((a, b) => b[1] - a[1]).slice(0, HEAVY).map(([o, many]) => ({ triangles: many / this.looked, kind: this.kind(o), place: this.place(o) })),
    };
  }

  show() {
    const now = performance.now();
    if (!this.weighed || now - this.weighed > WEIGH) { this.weigh(); this.weighed = performance.now(); }
    if (!this.frames) { for (const { kind, row } of this.rows) row.classList.toggle('off', this.hidden.has(kind)); return; }
    const r = this.told = this.tell(), { memory } = r, part = (k) => r.parts[k].toFixed(1);
    this.top.innerHTML = `<b>${Math.round(1000 / (r.ms || 1))}</b> fps · ${r.ms.toFixed(1)} ms · max ${r.slowest.toFixed(0)} ms`;
    this.facts.textContent = [
      `JS ${r.js.toFixed(1)} ms${r.gpu === null ? '' : ` · GPU ${r.gpu.toFixed(1)} ms`} · ${r.width}×${r.height}${r.scale < 1 ? ` (${r.scale * 100} %)` : ''}`,
      `JS: ${words('debugDrawing')} ${part('drawing')} · ${words('debugSight')} ${part('sight')} · ${words('debugShadows')} ${part('shadows')} · ${words('debugRest')} ${part('rest')}`,
      `GPU: ${r.passes ? Object.entries(r.passes).map(([k, { ms, often }]) => `${words(`pass_${k}`)} ${ms === null ? '–' : ms.toFixed(1)}${PASSES[k].rare ? ` (${often} %)` : ''}`).join(' · ') : words('debugNoTimer')}`,
      `${short(r.triangles)} ${words('debugTriangles')} · ${Math.round(r.draws)} ${words('debugDraws')} · + ${words('debugShadows')} ${short(r.shadows)} · ${words('debugMirrors')} ${short(r.mirrors)}`,
      `${words('debugMemory')}: ${memory.heap ? `JS ${megabytes(memory.heap)} · ` : ''}${words('debugShapes')} ${megabytes(memory.points)} · ${words('debugPictures')} ~${megabytes(memory.pictures)}`,
      `${memory.geometries} ${words('debugShapes')} · ${memory.textures} ${words('debugPictures')} · ${memory.shaders} shaders · ${words('debugInSight')} ${r.watched}/${r.things}`,
      `x ${this.me.x.toFixed(0)} · z ${this.me.z.toFixed(0)}`,
    ].join('\n');
    for (const { kind, row, cells } of this.rows) {
      const { triangles, draws, ms, bytes } = r.kinds[kind], share = triangles / (r.triangles || 1) * 100;
      row.classList.toggle('off', this.hidden.has(kind));
      row.style.backgroundSize = `${share}% 100%`;
      [share.toFixed(share < 10 ? 1 : 0), short(triangles), Math.round(draws), ms.toFixed(1), (bytes / 1048576).toFixed(0), !this.cost ? '–' : this.cost[kind] > this.noise ? this.cost[kind].toFixed(1) : `<${this.noise.toFixed(1)}`].forEach((v, i) => { cells[i].textContent = v; });
    }
    this.heavy.textContent = r.heavy.map(({ triangles, kind, place }) => `${short(triangles)} · ${words(`kind_${kind}`)} · ${place}`).join('\n');
    this.plot(); this.minds.show();
  }

  place(o) {
    if (o.isInstancedMesh) return `×${o.count}`;
    const p = this.sight.things.get(o)?.getCenter(new THREE.Vector3()) ?? new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
    return `${p.x.toFixed(0)},${p.z.toFixed(0)} (${Math.hypot(p.x - this.camera.position.x, p.z - this.camera.position.z).toFixed(0)} m)`;
  }

  plot() {
    const { width, height } = this.graph, g = this.graph.getContext('2d'), y = (ms) => height - Math.min(1, ms / 50) * height;
    g.clearRect(0, 0, width, height);
    this.times.forEach((ms, i) => { g.fillStyle = ms > 34 ? '#ff5a4d' : ms > 18 ? '#f2c14e' : '#5fd07a'; g.fillRect(i * 2, y(ms), 2, height); });
    g.fillStyle = '#ffffff70'; for (const ms of [1000 / 60, 1000 / 30]) g.fillRect(0, y(ms), width, 1);
  }
}
