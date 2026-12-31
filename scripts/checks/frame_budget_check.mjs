/** Does the picture get smaller only when the card is slow? Plays rides on made-up machines, without Chrome: node scripts/checks/frame_budget_check.mjs */
import assert from 'node:assert/strict';
import { CardTimer, FrameBudget } from '../../src/engine/frame_budget.js';

/** A machine: `js` and `send` ms of script, `fixed` and `pixels` ms of the card at full size, `hz` of the screen. */
class Ride {
  constructor(timed, now = {}) { this.b = new FrameBudget(timed); this.now = { js: 6, send: 4, fixed: 2, pixels: 4, hz: 60, ...now }; this.t = this.shown = this.frames = 0; this.seed = 1; this.sizes = []; }
  noise() { this.seed = this.seed * 48271 % 2147483647; return 0.96 + 0.08 * this.seed / 2147483647; }
  go(seconds, now) {
    Object.assign(this.now, now); const until = this.t + seconds * 1000, { b } = this;
    while (this.t < until) {
      const { js, send, fixed, pixels, hz, peak } = this.now, card = (fixed + pixels * b.scale ** 2) * this.noise(), script = js * this.noise(), beat = 1000 / hz;
      this.t += Math.max(card, script) + (peak && this.frames % peak[0] === 0 ? peak[1] : 0);
      // Three pictures in turn: one is shown at each beat, and nobody runs ahead of the screen.
      const shown = Math.max(this.shown + beat, Math.ceil(this.t / beat - 1e-6) * beat); this.t = Math.max(this.t, shown - beat);
      if (b.timed && this.frames % 5 === 0) b.heard(Math.max(card, send), send);
      if (b.sample(shown - this.shown)) this.sizes.push(b.scale);
      this.shown = shown; this.frames++;
    }
    return this;
  }
}
const is = (r, scale, most, what) => { console.log(`${what.padEnd(58)} ${Math.round(r.b.scale * 100)} %, ${r.b.changes} changes  ${r.sizes.join(' ')}`); assert.equal(r.b.scale, scale, what); assert(r.b.changes <= most, `${what}: ${r.b.changes} changes`); };

is(new Ride(true).go(120), 1, 0, 'fast');
is(new Ride(true, { js: 30, send: 12 }).go(600), 1, 0, 'timed, slow by script');
is(new Ride(true, { js: 30, send: 28 }).go(600), 1, 0, 'timed, slow by sending: the card waits and counts it');
is(new Ride(true, { js: 28, send: 10, fixed: 3, pixels: 15 }).go(600), 1, 0, 'timed, card at 18 ms behind a script at 28');
is(new Ride(true, { peak: [9, 60] }).go(600), 1, 0, 'timed, peaks of 60 ms');
is(new Ride(false, { peak: [90, 300] }).go(600), 1, 0, 'not timed, loading');
for (const hz of [60, 120, 144]) {
  const r = new Ride(true, { fixed: 3, pixels: 19, hz }).go(600); is(r, 0.8, 4, `timed, slow by card, ${hz} Hz`);
  r.go(60, { pixels: 6 }); is(r, 1, 6, '  and then an easy street');
}
is(new Ride(true, { hz: 120, js: 4, send: 2, fixed: 2, pixels: 10 }).go(300), 1, 0, 'timed, 12 ms on 120 Hz: 60 frames are enough');
is(new Ride(true, { fixed: 5, pixels: 60 }).go(60), 0.6, 3, 'timed, far too slow');
is(new Ride(true, { fixed: 30, pixels: 1 }).go(600), 1, 14, 'timed, slow by triangles: a smaller picture does not help');
{ // Hard and easy streets by turns must not make it swing.
  const r = new Ride(true); for (let i = 0; i < 40; i++) r.go(10, { fixed: 3, pixels: i % 2 ? 17 : 12 });
  console.log(`streets by turns, 400 s: ${r.b.changes} changes  ${r.sizes.join(' ')}`); assert(r.b.changes <= 14);
}
is(new Ride(false, { js: 30 }).go(1200), 1, 16, 'not timed, slow by script, 20 min');
is(new Ride(false, { js: 5, hz: 30 }).go(1200), 1, 16, 'not timed, screen held at 30 Hz, 20 min');
for (const hz of [60, 120]) {
  const r = new Ride(false, { fixed: 3, pixels: 27, hz }).go(300); assert(r.b.scale <= 0.8); is(r, r.b.scale, 16, `not timed, slow by card, ${hz} Hz`);
  r.go(600, { pixels: 6 }); is(r, 1, 22, '  and then easy streets');
}
{ // It says that it can time, but no answer comes.
  const b = new FrameBudget(true); for (let i = 0; i < 400; i++) b.sample(16.7); assert.equal(b.timed, false);
}
{ // Coming back to the tab begins the window again; a new window of the browser ends a trial.
  const b = new FrameBudget(false); for (let i = 0; i < 95; i++) b.sample(30); b.sample(60000); for (let i = 0; i < 95; i++) b.sample(30);
  assert.equal(b.scale, 1); for (let i = 0; i < 50; i++) b.sample(30); assert.equal(b.scale, 0.9);
  assert(b.trial); b.reset(true); assert.equal(b.trial, null); assert.equal(b.scale, 0.9);
}
{ // The panel times the card too: ours never opens a second question, nor eats its answers.
  let open = null, made = 0, gone = 0, broken = false; const ready = new Set(), told = [];
  const gl = { CURRENT_QUERY: 1, QUERY_RESULT_AVAILABLE: 2, QUERY_RESULT: 3, getExtension: () => ({ TIME_ELAPSED_EXT: 4, GPU_DISJOINT_EXT: 5 }), getQuery: () => open, createQuery: () => ({ n: ++made }), deleteQuery: () => { gone++; },
    beginQuery: (k, q) => { assert.equal(open, null); open = q; }, endQuery: () => { assert(open); open = null; }, getParameter: () => broken,
    getQueryParameter: (q, what) => { if (what === 2) return ready.has(q); assert(ready.has(q), 'waited for the card'); return 5e6; } };
  const t = new CardTimer(gl), tell = (ms) => told.push(ms), frames = (n, mark) => { for (let i = 0; i < n; i++) { t.begin(mark); t.end(); } };
  frames(100, 0); assert.equal(made, 4); assert.equal(open, null);   // no more than four without an answer
  t.answers(0, tell); assert.equal(told.length, 0);
  ready.add(t.asked[0].q).add(t.asked[1].q); t.answers(0, tell); assert.deepEqual(told, [5, 5]);
  ready.add(t.asked[0].q); t.answers(1, tell); assert.equal(told.length, 2);   // of a picture of another size
  ready.add(t.asked[0].q); broken = true; t.answers(0, tell); assert.equal(told.length, 2); assert.equal(gone, made);
  open = { panel: true }; assert(t.taken); open = null; assert(!t.taken);
  frames(25, 0); assert(t.asked.length); const old = gone, were = t.asked.map(({ q }) => q); t.renew();   // a lost card: its questions are forgotten, not asked about nor deleted
  assert.equal(t.asked.length, 0); broken = false; frames(25, 0); assert(t.asked.length && !were.includes(t.asked[0].q)); ready.add(t.asked[0].q); t.answers(0, tell); assert.equal(told.length, 3); assert.equal(gone, old + 1);
  const b = new FrameBudget(true); b.held = true; for (let i = 0; i < 900; i++) { b.heard(40, 1); b.sample(40); } assert.equal(b.changes, 0);
}
console.log('frame budget ok');
