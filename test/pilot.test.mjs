import test from 'node:test';
import assert from 'node:assert/strict';
import { blankControls, Crowd } from '../js/gestures.js';
import { Claim, Pilot, Tallest, leftToRight } from '../js/pilot.js';
import { actor } from '../js/synth.js';

const person = (o = {}) => ({ ...blankControls(), seen: true, S: 0.15, x: 0.5, ...o });
const claim = (p, cs, secs) => { for (let i = 0; i < secs * 30; i++) { const k = p.pick(1 / 30, cs); if (k >= 0) return k; } return -1; };
const fly = (p, cs, secs) => { let c; for (let i = 0; i < secs * 30; i++) c = p.pick(1 / 30, cs); return c; };

test('whoever raises a hand is picked, wherever they stand', () => { for (const k of [0, 1, 2]) { const cs = [person(), person(), person()]; cs[k].handUp = true; assert.equal(claim(new Claim(), cs, 3), k); } });
test('someone who already answered is not picked again', () => { const cs = [person({ handUp: true }), person()]; assert.equal(claim(new Claim([0]), cs, 5), -1); cs[1].handUp = true; assert.equal(claim(new Claim([0]), cs, 3), 1); });
test('two hands at once: the closest one', () => assert.equal(claim(new Claim(), [person({ handUp: true }), person({ handUp: true, S: 0.2 })], 3), 1));
test('no hand: it waits, then stops waiting', () => { const p = new Claim(), cs = [person(), person({ S: 0.2 })]; assert.equal(claim(p, cs, 15), -1); assert.equal(claim(p, cs, 6), 1); });
test('an empty room is never picked', () => assert.equal(claim(new Claim(), [blankControls()], 40), -1));
test('siblings waving never take over a flight', () => { const cs = [person({ x: 0.3 }), person({ x: 0.6, handUp: true, armsUp: true })]; assert.equal(fly(new Pilot(0), cs, 20), cs[0]); });
test('a flyer who comes back as a new person is found where they were', () => { const cs = [person({ x: 0.5 }), person({ x: 0.2 }), blankControls()], p = new Pilot(0); fly(p, cs, 1); cs[0].seen = false; fly(p, cs, 3); assert.ok(p.lost); Object.assign(cs[2], person({ x: 0.52 })); assert.equal(fly(p, cs, 0.5), cs[2]); assert.ok(!p.lost); });
test('a lost flyer can come back anywhere with a raised hand', () => { const cs = [person({ x: 0.5 }), person({ x: 0.1 })], p = new Pilot(0); fly(p, cs, 1); cs[0].seen = false; assert.equal(fly(p, cs, 3), cs[0]); cs[1].handUp = true; assert.equal(fly(p, cs, 1), cs[1]); });
test('a flight never waits forever while someone is there', () => { const cs = [person({ x: 0.5 }), person({ x: 0.1 })], p = new Pilot(0); fly(p, cs, 1); cs[0].seen = false; fly(p, cs, 9); assert.ok(!p.lost); });
test('real poses: one raised hand counts, arms out does not', () => { const crowd = new Crowd(3); let cs; for (let i = 0; i < 30; i++) cs = crowd.update([0, 1, 2].map((k) => actor(k, 3, i / 30, k === 1 ? 'hand' : 'out')), i / 30, { mirror: true }); assert.deepEqual(cs.map((c) => c.handUp), [false, true, false]); });
test('seats follow the people who answered, not who stands on the left', () => { const crowd = new Crowd(2), poses = (t) => [0, 1].map((k) => actor(k, 2, t, 'still')); let cs; for (let i = 0; i < 10; i++) cs = crowd.update(poses(i / 30), i / 30, { mirror: true }); const at = cs.map((c, i) => ({ x: crowd.slots[i].x, S: 0.15 })), xs = cs.map((c) => c.x); crowd.place([at[1], at[0]], 0.33); for (let i = 11; i < 30; i++) cs = crowd.update(poses(i / 30), i / 30, { mirror: true }); assert.ok(Math.abs(cs[0].x - xs[1]) < 0.02 && Math.abs(cs[1].x - xs[0]) < 0.02); });

test('players are seated left to right, however they answered', () => {
  assert.deepEqual(leftToRight([0.9, 0.2, 0.5]), [1, 2, 0]); assert.deepEqual(leftToRight([0.1, 0.4, 0.8]), [0, 1, 2]);
  assert.deepEqual(leftToRight([0.9, null, 0.2]), [2, 1, 0]);                  // someone out of sight keeps their seat
  assert.deepEqual(leftToRight([0.51, 0.5], 0.04), [0, 1]);                    // nearly level: leave them be
});

test('the tallest player chooses, and keeps choosing', () => {
  const cs = [person({ S: 0.12 }), person({ S: 0.2 }), person({ S: 0.13 })], p = new Tallest(); assert.equal(fly.call(null, { pick: (dt, c) => p.pick(dt, c) }, cs, 1), 1);
  cs[0].S = 0.21; assert.equal(fly(p, cs, 3), 1);                              // a step closer is not enough to take over
  cs[1].seen = false; assert.equal(fly(p, cs, 1), 1); assert.equal(fly(p, cs, 3), 0);        // gone: next tallest
  assert.equal(new Tallest().pick(0.1, [blankControls()]), -1);
});
