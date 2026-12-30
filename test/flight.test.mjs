import test from 'node:test';
import assert from 'node:assert/strict';
import { rise } from '../js/flight.js';

const LIMITS = { floor: 1.7, roof: 12.5 }, dt = 1 / 60, still = { duck: 0, armsUp: false };
function fly(p, c, secs, first = {}) { for (let t = 0; t < secs; t += dt) rise(p, c, t === 0 ? first : {}, dt, LIMITS); return p; }

test('a jump goes up right away, and you stay where it took you', () => {
  const p = { y: 4, vy: 0, lift: 0 }; fly(p, still, 0.1, { jump: true }); assert.ok(p.vy > 8, `speed ${p.vy}`);
  fly(p, still, 1); const y = p.y; assert.ok(y > 7.5 && y < 10.5, `went to ${y}`); fly(p, still, 3); assert.ok(Math.abs(p.y - y) < 0.05);
});
test('a duck goes down right away, and stops when you stand up', () => {
  const p = { y: 10, vy: 0, lift: 0 }; fly(p, { ...still, duck: 1 }, 0.1); assert.ok(p.vy < -8); fly(p, { ...still, duck: 1 }, 0.3); fly(p, still, 0.5); const y = p.y; assert.ok(y > 4 && y < 8, `${y}`); fly(p, still, 2); assert.ok(Math.abs(p.y - y) < 0.05);
});
test('nobody goes through the floor or the roof', () => {
  const p = { y: 5, vy: 0, lift: 0 }; fly(p, { ...still, duck: 1 }, 3); assert.ok(p.y >= 1.69); for (let i = 0; i < 6; i++) fly(p, still, 0.5, { jump: true }); assert.ok(p.y <= 12.5);
});
