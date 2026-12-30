// node scripts/checks/turns_check.mjs — heavy work takes turns (src/engine/turns.js), and nobody waits for ever.
import assert from 'node:assert/strict';
import { turns } from '../../src/engine/turns.js';

const most = { shade: 4, fronts: 3, mirror: 8 }, asked = {}, longest = { shade: 0, fronts: 0, mirror: 0 }, had = { shade: 0, fronts: 0, mirror: 0 }; let twice = 0;
for (let f = 0; f < 5000; f++) {
  turns.next(); let now = 0;
  for (const [who, limit] of Object.entries(most)) {
    asked[who] ??= f; if (!turns.ask(who, limit)) continue;
    had[who]++; now++; longest[who] = Math.max(longest[who], f - asked[who]); delete asked[who];
  }
  if (now > 1) twice++; assert.ok(now >= 1);
}
for (const [who, limit] of Object.entries(most)) { assert.ok(longest[who] <= limit, `${who} waited ${longest[who]} frames`); assert.ok(had[who] > 400); }
// One that asks alone never waits
for (let f = 0; f < 50; f++) { turns.next(); assert.ok(turns.ask('fronts')); }
console.log('waited at most', JSON.stringify(longest), 'frames; two in one frame', twice, 'times of 5000 when all want all the time');
