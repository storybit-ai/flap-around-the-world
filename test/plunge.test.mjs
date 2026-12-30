import test from 'node:test';
import assert from 'node:assert/strict';
import { roofPlan, roofTop, gapAt, nextGap, plungePath } from '../js/plunge.js';

const leg = { from: 0, to: 440, len: 440, roofs: 100 };
let seed = 5; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('rooftops are long enough to run on and gaps are small enough to jump', () => {
  for (let k = 0; k < 50; k++) {
    const list = roofPlan(leg, r); assert.ok(list.length >= 7); assert.equal(list.at(-1).to, 443);
    list.forEach((b, i) => { assert.ok(b.to - b.from > 32, `roof ${b.to - b.from}`); if (i) { const g = b.from - list[i - 1].to; assert.ok(g > 6 && g < 8.5, `gap ${g}`); } });
    assert.equal(roofTop(list, list[2].from + 1), list[2].top); assert.equal(roofTop(list, 9999), list.at(-1).top);
    assert.equal(gapAt(list, list[1].to + 3).i, 1); assert.equal(gapAt(list, list[1].to - 1), null); assert.equal(nextGap(list, list[1].from).i, 1); assert.equal(nextGap(list, 430), null);
  }
});
test('the plunge goes nearly straight down, just misses the street, and ends level', () => {
  const p = plungePath(440, 104), pts = Array.from({ length: 400 }, (_, i) => p.at(p.length * i / 399));
  assert.ok(Math.abs(Math.min(...pts.map((q) => q.B)) - 1.5) < 0.1); assert.ok(Math.min(...pts.map((q) => q.tilt)) < -1.45); assert.ok(Math.max(...pts.map((q) => q.tilt)) > 0.35);
  assert.ok(Math.abs(p.at(p.length).tilt) < 0.02); assert.ok(p.rest > 5 && p.rest < 12, `${p.rest}`);
  pts.forEach((q, i) => { if (i) assert.ok(q.D >= pts[i - 1].D - 1e-6); if (q.B < 95 && q.B > 40) assert.ok(q.D > 448, 'clear of the wall'); });
});
