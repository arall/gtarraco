// node scripts/checks/lost_card_check.mjs: after the graphics card was lost and is back, the mirror of the panes is drawn anew on the spot, and fronts can fade again.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

registerHooks({ load(url, context, next) {
  if (!url.startsWith('file:') || url.includes('/node_modules/') || !url.includes('/src/')) return next(url, context);
  const path = new URL(url), source = readFileSync(path, 'utf8');
  return { format: 'module', source: path.pathname.endsWith('.json') ? `export default ${source}` : source.replaceAll('import.meta.env', "({ BASE_URL: '/' })"), shortCircuit: true };
} });
globalThis.window = globalThis.self = globalThis; globalThis.location = { search: '', hash: '' };
const THREE = await import('three'), { Relief } = await import('../../src/city/relief.js'), { Fades } = await import('../../src/fronts/fade.js'), { turns } = await import('../../src/engine/turns.js');

// A card that has its programs as soon as they are asked for, and forgets them when it is lost
let programs = new Map(), drawn = 0; const lose = () => { programs = new Map(); };
const renderer = { extensions: { has: () => true }, properties: { get: (m) => programs.get(m) ?? {} }, getRenderTarget: () => null, setRenderTarget() {}, compile(group) { for (const { material } of group.children) programs.set(material, { currentProgram: { isReady: () => true } }); }, render() { drawn++; } };
const glass = new THREE.MeshStandardMaterial(), fades = new Fades(), relief = Object.create(Relief.prototype), blurred = [];
Object.defineProperty(relief, 'worn', { value: [glass] });
Object.assign(relief, { side: 0, materials: { glass }, fronts: { materials: { glass }, fades }, cube: {}, mirror: { texture: {} }, seen: [5, 5], blur(cube, old) { blurred.push(old); return old; },
  eye: { children: Array.from({ length: 6 }, () => ({})), position: new THREE.Vector3(), updateMatrixWorld() {} } });

fades.prepare(renderer, null, null, [glass]); assert.ok(fades.ready(glass));
relief.reflect(renderer, null, 5, 0, 5); assert.equal(drawn, 0, 'who stays keeps the mirror');
relief.side = 3; lose(); assert.ok(!fades.ready(glass), 'the programs are gone');
relief.renew(renderer, null, null); assert.ok(fades.ready(glass), 'and asked for again');
for (let i = 0; i < 12; i++) { turns.next(); relief.reflect(renderer, null, 5, 0, 5); }
assert.equal(drawn, 6, 'all six sides, once'); assert.equal(blurred.length, 1);
console.log('After a lost card: mirror drawn anew from its first side, programs of the fades asked for again.');
