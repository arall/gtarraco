// Run with node scripts/checks/cries_check.mjs. No browser or sound device needed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Cries } from '../../src/play/cries.js';
globalThis.fetch = async path => ({ json: () => JSON.parse(readFileSync(`public${path}`)) });
const walker = () => ({ x: 1, z: 0, alarm: 1, walker: { look: { sex: 'woman' }, group: { visible: true } } });
const p = { x: 0, z: 0, yaw: 0, strikes: true, wide: 1, long: 2, v: 10 };
const a = walker(), car = { x: 4, z: 0 };
const c = new Cries({ crowd: { all: [a] }, speaker: () => ({ say({ begun }) { begun(1); return true; } }) });
c.dice = () => 0.1;
c.load(); await c.loading;
const step = dt => c.update(dt, p), lines = () => c.said.map(q => q.line);
step(0.01); a.fallen = 10; c.driver(car, 'wait'); step(0.1); step(0.5);
assert.deepEqual(lines(), ['hit']);
a.fallen = 0; a.alarm = 0; step(10);
assert.deepEqual(lines(), ['hit', 'up']);
assert.equal(c.said[0].by, c.said[1].by);
const b = walker(); c.crowd.all.push(b); step(2); step(0.4);
assert.equal(lines().at(-1), 'near');
a.dread = { turned: true }; step(2);
c.driver(car, 'crash'); step(2); c.driver(car, 'wait'); step(5);
c.driver({ x: 40, z: 0 }, 'wait'); step(1);
assert.deepEqual(lines(), ['hit', 'up', 'near', 'fright', 'crash']);
c.driver(car, 'wait'); step(1); assert.equal(lines().length, 5);
step(9); c.driver(car, 'wait'); step(0.1);
assert.equal(lines().at(-1), 'wait');
assert.equal(c.said[4].by, c.said[5].by);
for (const temper of [0, 1]) {
  const driver = { temper, card: { voice: 'marc' } };
  for (const line of ['crash', 'wait']) {
    c.time += 20;
    assert(c.cry('driver', line, 'driver', driver, {}));
    assert.equal(!!c.by[line][c.said.at(-1).n].rude, temper === 1);
  }
}
// Who is run into on foot says something that fits, and nothing of a car.
{
  const o = { ...walker(), alarm: 0, temper: 0.5 }, d = new Cries({ crowd: { all: [o] }, speaker: () => ({ say({ begun }) { begun(1); return true; } }) }), on = { ...p, strikes: false, v: 5 }; d.dice = () => 0.1; d.load(); await d.loading; d.time = 50; d.update(0.1, on);
  assert(d.by.shoved.length >= 10 && new Set(d.by.shoved.map((q) => q.by)).size >= 8, 'few voices for a knock'); assert(![...d.by.shoved, ...d.by.upShoved].some((q) => /cotxe|matr|carnet|frena/i.test(q.text)), 'speaks of a car');
  o.card = { voice: d.by.shoved[0].by, sex: d.voices[d.by.shoved[0].by].sex }; o.walker.look = { sex: o.card.sex }; d.update(3, on); o.shoved = true; d.update(3, on); assert.equal(d.said.at(-1)?.line, 'shoved');
  o.card = { voice: d.by.upShoved[0].by, sex: d.voices[d.by.upShoved[0].by].sex }; o.walker.look = { sex: o.card.sex }; d.update(20, on); o.shoved = true; o.fallen = 3; d.update(1, on); o.fallen = 0; d.update(3, on); assert.equal(d.said.at(-1)?.line, 'upShoved');
}
console.log('Street reactions OK:', lines());
