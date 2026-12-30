import test from 'node:test';
import assert from 'node:assert/strict';
import { plungePath, spout } from '../js/plunge.js';
import { COUNTRIES } from '../js/countries.js';
import { ANIMAL_WORDS } from '../js/words.js';

const { legs, animals, badge } = COUNTRIES.amazon, dive = legs.findIndex((l) => l.plunge), high = legs[0].high;

test('the river is up high all the way to the edge, and then everyone flies over it', () => {
  assert.ok(dive > 0); legs.slice(0, dive).forEach((l) => assert.equal(l.high, high)); legs.slice(dive).forEach((l) => assert.equal(l.high, undefined));
  assert.equal(legs[dive].type, 'fly'); assert.equal(legs[dive - 1].type, 'fly'); assert.equal(legs.at(-1).type, 'fly');
});
test('the way down stays in front of the falling water, clear of the river below, and ends level', () => {
  const lip = 1200, p = plungePath(lip, high), pts = Array.from({ length: 500 }, (_, i) => p.at(p.length * i / 499));
  let near = 99; pts.forEach((q, i) => {
    assert.ok(q.B > 1, `low ${q.B}`); if (i) { assert.ok(q.D >= pts[i - 1].D - 1e-6); assert.ok(Math.abs(q.B - pts[i - 1].B) < 1, 'no jumps'); }
    const fall = high - q.B; if (q.tilt < -1.4) near = Math.min(near, q.D - lip - spout(fall));
  });
  assert.ok(near > 0, `water ${near}`); assert.ok(Math.min(...pts.map((q) => q.tilt)) < -1.45); assert.ok(Math.abs(p.at(0).B - high) < 0.01); assert.ok(Math.abs(p.at(p.length).tilt) < 0.02);
  assert.ok(p.to + 60 < lip + legs[dive].len, 'room for the river below');
});
test('the water always falls down and outward', () => { for (let f = 0; f < high; f++) assert.ok(spout(f + 1) >= spout(f)); assert.equal(spout(0), 0); });
test('every animal has a short fact, words, and a place beside the way', () => {
  assert.ok(animals.some((a) => a.kind === badge));
  for (const a of animals) { assert.ok(ANIMAL_WORDS[a.kind], a.kind); assert.ok(a.fact.length < 95, a.fact); assert.ok(a.at > 0 && a.at < 1 && legs[a.leg]); assert.ok(a.beside || Math.abs(a.x) > 8.6, `${a.kind} in the way`); }
});
