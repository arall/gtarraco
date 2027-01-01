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
// Bumps grow worse, and the timid run where others stand up to him
const turned = [], ran = [];
for (const temper of ['timid', 'hot']) {
  const o = { x: 1, z: 0, card: { id: temper, sex: 'woman', temper, voice: 'nuria' }, walker: walker().walker }, crowd = { all: [o], flees: (q) => ran.push(q.card.id), faces: (q) => turned.push(q.card.id) };
  const d = new Cries({ crowd, knows: () => false, speaker: () => ({ say({ begun }) { begun(1); return true; } }) }), still = { ...p, strikes: false, v: 1, x: 3 }; d.dice = () => 0.1; await (d.load(), d.loading);
  d.update(0.1, still); for (let i = 0; i < 3; i++) { crowd.says('bump', o, 1.5); d.update(3, still); }
  assert.deepEqual(d.said.map(q => q.line), ['bump', 'bump_hard', temper === 'timid' ? 'bump_timid' : 'bump_again']); assert(d.said.every(q => q.by === 'nuria'));
}
assert.deepEqual(ran, ['timid']); assert.deepEqual(turned, ['hot']);
// The voice is that of the card, in the language of the card, in every part he plays; the pitch too, whenever one meets him
const { card } = await import('../../src/street/card.js'), W = JSON.parse(readFileSync('public/people/wardrobe.json')), sheet = JSON.parse(readFileSync('public/street/lines.json'));
for (let id = 0; id < 3000; id++) {
  const who = card(W, id), pitch = c.pitch(who); assert(W.card.voices[who.voice].sex === who.sex && W.card.voices[who.voice].language === who.language, `card ${id}`);
  for (const role of ['walker', 'driver', 'clerk']) for (const at of [{ card: who }, { card: card(W, id) }]) { assert.equal(c.part(at, role, who.sex).by, who.voice); assert.equal(c.pitch(at.card), pitch); }
}
for (const l of sheet.lines) for (const q of l.say) if (W.card.voices[q.by]) assert.equal(q.language ?? 'ca', W.card.voices[q.by].language, `${l.id} ${q.by}`);
{ // who shouts from a car is who gets out of it
  const d = new Cries({ crowd: { all: [], meet: (x, z, v) => card(W, Math.floor(v * 400)) }, speaker: () => null }), car = { x: 0, z: 0, temper: 0.9 }; d.throat(car); assert.equal(car.card.temper, 'hot'); await (d.load(), d.loading);
  assert.equal(d.part(car, 'driver', car.card.sex).by, d.part({ card: card(W, car.card.id), temper: 0.9 }, 'walker', car.card.sex).by);
}
// Every voice has a sentence for every line of its part, and every question an answer
const data = JSON.parse(readFileSync('public/street/lines.json'));
for (const l of data.lines.filter(l => l.id !== 'order' && l.id !== 'effort')) for (const by of data.cast[l.who]) assert(l.say.some(q => q.by === by), `${l.id} has nothing for ${by}`);
const say = id => data.lines.find(l => l.id === id).say;
for (const q of say('chat_ask')) for (const by of data.cast.walker) assert(say('chat_back').some(r => r.topic === q.topic && r.by === by), `${q.topic} ${by}`);
// Who was wronged knows him again, once
{ const o = { x: 1, z: 0, card: { id: 5, sex: 'man', temper: 'normal', voice: 'marc' }, walker: { look: { sex: 'man' }, group: { visible: true } } }, d = new Cries({ crowd: { all: [o], flees() {}, faces() {} }, knows: () => true, speaker: () => ({ say({ begun }) { begun(1); return true; } }) }); await (d.load(), d.loading);
for (let i = 0; i < 20; i++) d.update(1, { ...p, strikes: false, v: 0 }); assert.deepEqual(d.said.map(q => q.line), ['known']);
  d.known = new WeakMap(); d.said.length = 0; d.quietUntil = d.time + 3; for (let i = 0; i < 40; i++) d.update(1, { ...p, strikes: false, v: 0 }); assert.equal(d.said.length, 1, 'known once, though others spoke first'); }
// Who is run into at a run reels (src/street/tumble.js): one hard bump, and who was thrown down says nothing of a car
{
  const o = { ...walker(), x: 1, alarm: 0, card: { id: 9, sex: 'woman', temper: 'normal', voice: 'nuria' } }, crowd = { all: [o], flees() {}, faces() {} }, d = new Cries({ crowd, speaker: () => ({ say({ begun }) { begun(1); return true; } }) }), on = { ...p, strikes: false, v: 5 }; d.dice = () => 0.1; await (d.load(), d.loading);
  d.update(3, on); o.shoved = true; d.update(0.1, on); crowd.says('bump', o, 5); d.update(3, on); assert.deepEqual(d.said.map((q) => q.line), ['bump_hard']);
  o.shoved = true; o.fallen = 3; d.update(5, on); o.fallen = 0; d.update(3, on); assert.equal(d.said.at(-1).line, 'upShoved');
  assert(d.by.upShoved.length > 10 && ![...d.by.bump, ...d.by.bump_hard, ...d.by.upShoved].some((q) => /cotxe|matr|carnet|frena/i.test(q.text)), 'speaks of a car');
}
console.log('Street reactions OK:', lines());
