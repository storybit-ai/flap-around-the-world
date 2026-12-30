import test from 'node:test';
import assert from 'node:assert/strict';
import { rise, crouchFor, heightAt } from '../js/flight.js';

const LIMITS = { floor: 1.7, roof: 12.5, stand: 10 }, dt = 1 / 60;
function fly(p, crouch, secs, first = {}, more = {}) { for (let t = 0; t < secs; t += dt) rise(p, { crouch }, t === 0 ? first : {}, dt, { ...LIMITS, ...more }); return p; }
const start = (y = 10) => ({ y, vy: 0, lift: 0 });

test('standing tall is the highest, and a bend holds you at its own height', () => {
  assert.ok(Math.abs(fly(start(4), 0, 2).y - 10) < 0.1);
  for (const bend of [0.25, 0.5, 0.75, 1]) { const p = fly(start(), bend, 2), y = p.y; assert.ok(Math.abs(y - heightAt(bend, 1.7, 10)) < 0.1, `${bend}: ${y}`); fly(p, bend, 5); assert.ok(Math.abs(p.y - y) < 0.05); }
});
test('it answers fast, without bouncing past', () => {
  const p = fly(start(), 0.6, 0.12); assert.ok(p.vy < -8, `${p.vy}`); fly(p, 0.6, 0.6); assert.ok(Math.abs(p.y - heightAt(0.6, 1.7, 10)) < 0.4, `${p.y}`);
  let low = 99; const q = start(); for (let i = 0; i < 120; i++) { fly(q, 0.6, dt / 2); low = Math.min(low, q.y); } assert.ok(low > heightAt(0.6, 1.7, 10) - 0.35, `${low}`);
});
test('a jump is a hop above, and then you come back', () => {
  const p = fly(start(), 0, 0.35, { jump: true }); assert.ok(p.y > 11.2, `${p.y}`); fly(p, 0, 1.5); assert.ok(Math.abs(p.y - 10) < 0.1);
});
test('nobody goes through the floor or the roof, and an empty character waits at home', () => {
  const p = fly(start(5), 1, 3); assert.ok(p.y >= 1.69); for (let i = 0; i < 6; i++) fly(p, 0, 0.3, { jump: true }); assert.ok(p.y <= 12.5);
  assert.ok(Math.abs(fly(start(3), 0, 8, {}, { alone: true, home: 7 }).y - 7) < 0.2);
});
test('crouchFor undoes heightAt', () => { for (const y of [2, 5, 9]) assert.ok(Math.abs(heightAt(crouchFor(y, 1.7, 10), 1.7, 10) - y) < 1e-9); });
test('a push at take-off, before anyone has jumped, still flies', () => { const p = fly({ y: 6, vy: 0, lift: 0.5 }, 0, 1); assert.ok(p.y > 9 && p.y < 10.2, `${p.y}`); });
