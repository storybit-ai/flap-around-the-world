import test from 'node:test';
import assert from 'node:assert/strict';
import { RULES, Road, courseLength, plan, racer, advance, placing, elbows, friendly, rivalsFor, burstFor, praise, bend } from '../js/race-rules.js';

const field = (n) => Array.from({ length: n }, (_, i) => racer(i));
const run = (rs, seconds, opts = {}, each = () => {}) => { for (let t = 0; t < seconds; t += 1 / 30) { each(t); advance(rs, 1 / 30, opts); placing(rs); elbows(rs, 1 / 30); } };
const fine = (rs) => rs.every((r) => [r.s, r.v, r.x, r.y, r.boost].every(Number.isFinite));

test('a boost takes the last one past the others', () => {
  const rs = field(3); rs[0].s = 6; rs[1].s = 3; placing(rs); assert.equal(rs[2].place, 3);
  run(rs, 2); rs[2].boost = RULES.burst; run(rs, 1.6); assert.equal(rs[2].place, 1); assert.ok(fine(rs));
});
test('the last one is never far behind, however well the first one does', () => {
  for (const pace of [0.72, 1, 1.35]) for (const n of [2, 3, 4]) {
    const rs = field(n); rs[0].coins = 60;
    run(rs, 90, { pace, slope: 0.2 }, () => { rs[0].boost = 1; rs[n - 1].slow = 0.5; const s = rs.map((r) => r.s); assert.ok(Math.max(...s) - Math.min(...s) <= RULES.spread + 1e-6); });
    assert.equal(rs[0].place, 1); assert.ok(fine(rs));
  }
});
test('coins make you a little faster, up to a limit', () => {
  const a = field(2); a[0].coins = 20; run(a, 12); assert.ok(a[0].s - a[1].s > 2 && a[0].s - a[1].s < 12, a[0].s - a[1].s);
  const b = field(2); b[0].coins = 500; run(b, 12); assert.ok(Math.abs(a[0].s - b[0].s) < 1e-6);
});
test('with everybody taking the same rings, the places still change', () => {
  const rs = field(4); let swaps = 0, wide = 0, n = 0; for (let t = 0; t < 80; t += 1 / 30) { if (t % 6 < 1 / 30) for (const r of rs) r.boost = burstFor(r.place); rs[0].coins = t / 4; advance(rs, 1 / 30); if (placing(rs)) swaps++; wide += Math.max(...rs.map((r) => r.s)) - Math.min(...rs.map((r) => r.s)); n++; }
  assert.ok(swaps >= 6, `${swaps} swaps`); assert.ok(wide / n > 1.5, `${wide / n}`);
});
test('a lead fades, so everybody stays in the race', () => {
  const rs = field(4); rs[0].boost = RULES.burst; run(rs, 2); const early = rs[0].s - rs[1].s; run(rs, 12); assert.ok(early > 6 && rs[0].s - rs[1].s < early * 0.5);
});
test('places do not flicker when two are level', () => {
  const rs = field(2); let swaps = 0; for (let i = 0; i < 200; i++) { rs[0].s = 10 + Math.sin(i) * 0.2; rs[1].s = 10; if (placing(rs)) swaps++; } assert.equal(swaps, 0);
  rs[1].s = 12; assert.ok(placing(rs)); assert.deepEqual(rs.map((r) => r.place), [2, 1]);
});
test('whoever has finished keeps that place', () => { const rs = field(3); rs[0].done = true; rs[0].s = 5; rs[1].s = 9; rs[2].s = 12; placing(rs); assert.deepEqual(rs.map((r) => r.place), [1, 3, 2]); });
test('someone alone gets two rivals, and they stay close and can be beaten', () => {
  assert.equal(rivalsFor(1), 2); assert.equal(rivalsFor(2), 0); assert.equal(rivalsFor(4), 0);
  const rs = field(3); let ahead = 0, all = 0; run(rs, 80, {}, (t) => { for (const r of rs.slice(1)) { r.mood = friendly(r, rs[0], t); if (t % 14 < 0.03) r.boost = RULES.burst; } if (t % 9 < 0.03) rs[0].boost = RULES.burst; all++; if (rs[0].place === 1) ahead++; });
  assert.ok(ahead / all > 0.3 && ahead / all < 0.95, ahead / all);
});
test('two in the same spot slide apart and stay on the road', () => {
  const rs = field(4); rs.forEach((r) => { r.x = RULES.x; }); for (let i = 0; i < 200; i++) elbows(rs, 1 / 30);
  assert.ok(rs.every((r) => Math.abs(r.x) <= RULES.x)); assert.ok(fine(rs)); assert.ok(Math.max(...rs.map((r) => r.x)) - Math.min(...rs.map((r) => r.x)) > 2);
});
test('a racer in another house is moved only by their own game, and still counts for everybody here', () => {
  const rs = field(3); Object.assign(rs[2], { led: true, s: 40, x: 1 }); Object.assign(rs[1], { s: 39.9, x: 1.3 }); run(rs, 0.4);
  assert.equal(rs[2].s, 40); assert.equal(rs[2].x, 1); assert.ok(rs[1].x > 1.3, 'we make room for them'); assert.ok(rs[0].s >= 40 - RULES.spread - 1e-6, 'and the last one here is towed along behind them'); assert.equal(rs[0].place, 3);
  const far = field(2); Object.assign(far[1], { led: true, s: -60 }); run(far, 1); assert.equal(far[1].s, -60, 'nobody here tows them: their own game does that');
});
test('strange numbers never get in', () => { const rs = field(4); for (const dt of [0, NaN, -1, 0.1, 5, 1e-9]) { advance(rs, dt); placing(rs); elbows(rs, dt || 0); } assert.ok(fine(rs)); assert.doesNotThrow(() => advance([], 0.1)); });
test('everything on the road can be reached, before the finish, without a long crouch', () => {
  for (const pace of [0.72, 1, 1.35]) for (const n of [2, 3, 4]) {
    const L = courseLength(pace), all = plan(L, n, pace), low = all.filter((e) => e.y < 3.4);
    assert.ok(all.every((e) => e.s > 20 && e.s < L - 8 && Math.abs(e.x) <= RULES.x && e.y >= 3.2 && e.y <= RULES.stand + 0.2)); assert.ok(low.length <= 4);
    assert.ok(all.filter((e) => e.kind === 'boost').length >= 12); assert.ok(all.filter((e) => e.kind === 'coin').length > 32 * n);
  }
});
test('the road is smooth: no kinks, and never too steep', () => {
  for (const pace of [0.72, 1, 1.35]) { const road = new Road(courseLength(pace)); road.p.forEach((p, i) => { assert.ok(p.every(Number.isFinite)); if (i) { const q = road.p[i - 1]; assert.ok(Math.abs(p[3] - q[3]) < 0.045 && Math.abs(p[4] - q[4]) < 0.045, `kink at ${i}`); } assert.ok(Math.abs(p[4]) < 0.62); }); }
  assert.ok(Math.abs(bend(1, 2)) < 0.03);
});
test('everybody is praised, and there is one winner', () => {
  const rs = field(4); rs[0].coins = 9; rs[2].boosts = 3; rs[3].place = 1; rs[0].place = 4; assert.deepEqual(praise(rs), { 0: 'coins', 1: 'wings', 2: 'boosts', 3: 'winner' });
  assert.equal(Object.keys(praise(field(3))).length, 3);
});
