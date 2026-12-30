import test from 'node:test';
import assert from 'node:assert/strict';
import { COUNTRIES } from '../js/countries.js';
import { Hill, settle, planSlope, clearCoins, SNAGS } from '../js/slope.js';
import { ANIMAL_WORDS } from '../js/words.js';

let end = 0; const legs = COUNTRIES.alps.legs.map((l, i) => { const leg = { ...l, i, from: end, to: end + l.len }; end = leg.to; return leg; });
const hill = new Hill(legs), at = (n, from, to) => Array.from({ length: n }, (_, i) => from + (to - from) * i / (n - 1));

test('the mountain goes down all the way, never too steep, and ends level in the village', () => {
  assert.ok(hill.way(0) > 380 && hill.way(0) < 560, `${hill.way(0)}`); assert.equal(Math.abs(Math.round(hill.way(end) * 100)), 0); assert.ok(Math.abs(hill.lean(end)) < 0.01); assert.ok(Math.abs(hill.lean(0)) < 0.01);
  for (const d of at(4000, 0, end - 80)) { assert.ok(hill.way(d + 80) <= hill.way(d) + 1e-6, `uphill at ${d}`); assert.ok(hill.lean(d) > -0.62 && hill.lean(d) < 0.3, `tilt ${hill.lean(d)} at ${d}`); }
});
test('the camera turns gently: no jolts at ramps or landings', () => {
  let was = hill.gaze(0); for (const d of at(end * 2, 0, end)) { assert.ok(Math.abs(hill.gaze(d) - was) < 0.02, `${d}: ${hill.gaze(d) - was}`); was = hill.gaze(d); assert.ok(was < 0.02 && was > -0.5); }
});
test('every ramp throws you upward, clears the snow, and meets the landing smoothly', () => {
  assert.ok(hill.jumps.length >= 4);
  for (const j of hill.jumps) {
    assert.ok(hill.slope(j.lip - 0.6) > 0.08, `lip ${hill.slope(j.lip - 0.6)}`); assert.ok(Math.abs(hill.way(j.lip + 0.01) - hill.way(j.lip - 0.01)) < 0.1);
    for (const d of at(300, j.lip + 1, j.land - 1)) assert.ok(hill.way(d) >= hill.read(hill.under, d) - 0.02, `under the snow at ${d - j.lip} of ${j.span}`);
    assert.ok(Math.abs(hill.way(j.land) - hill.ground(0, j.land)) < 0.15, `lands ${hill.way(j.land) - hill.ground(0, j.land)} off the snow`); assert.ok(Math.abs(hill.slope(j.land - 1) - hill.slope(j.land + 1)) < 0.08);
  }
});
test('every jump lands on the snow: any height, any speed, any number of pictures a second', () => {
  for (const pace of [0.72, 1, 1.35]) for (const fps of [15, 30, 60]) for (const y of [1.7, 4, 7, 9.5, 12.5]) for (const vy of [-8, 0, 12]) {
    const p = { y, vy }, v = 15 * pace * 1.2, dt = 1 / fps; for (let near = 30; near > 0; near -= v * dt) settle(p, near, v, dt);
    assert.ok(p.y >= 1.55 && p.y < 2.1, `${y} m up at pace ${pace}, ${fps} a second: came down to ${p.y}`);
  }
});
test('the piste is smooth to ride, and the half-pipe curls up on both sides', () => {
  for (const d of at(800, 0, end)) if (!hill.jumpAt(d)) for (const x of [-7, -3, 0, 3, 7]) assert.ok(Math.abs(hill.ground(x, d) - hill.wall(x, d) - hill.read(hill.under, d)) < 0.05, `${x}, ${d}`);
  const mid = (hill.pipe.from + hill.pipe.to) / 2; assert.equal(hill.wall(0, mid), 0); assert.ok(hill.wall(7, mid) > 1.5 && Math.abs(hill.wall(7, mid) - hill.wall(-7, mid)) < 1e-9); assert.equal(hill.wall(7, 0), 0);
});
test('there is always a way past, nothing waits right behind a landing, and coins can be reached', () => {
  let seed = 3; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const n of [1, 2, 3, 4]) for (let go = 0; go < 6; go++) {
    const list = [], add = (D, kind, o) => list.push({ D, kind, ...o }), coins = (D, count, gap, fn, spread) => { for (let i = 0; i < count; i++) for (let q = 0; q < n; q++) { const [x, y] = fn(i / (count - 1), i); add(D + i * gap, 'coin', { x: Math.max(-8.4, Math.min(8.4, x + (q - (n - 1) / 2) * spread)), y, owner: q }); } };
    planSlope(hill, legs, n, r, 1, add, coins, () => {}); clearCoins(list); const hard = list.filter((e) => /block|hurdle|beam/.test(e.kind));
    for (const e of hard) { assert.ok(!hill.jumpAt(e.D), `${e.style} in the air`); for (const j of hill.jumps) assert.ok(e.D < j.lip - 22 || e.D > j.land + 18, `${e.kind} ${e.style} too close to a jump: ${e.D - j.lip}, ${e.D - j.land}`); }
    for (const e of hard) if (e.kind === 'block') { const row = hard.filter((q) => q.kind === 'block' && Math.abs(q.D - e.D) < 5.5).sort((a, b) => a.x - b.x), edges = [-8, ...row.flatMap((q) => [q.x - q.w / 2, q.x + q.w / 2]), 8]; let room = 0; for (let i = 0; i < edges.length; i += 2) room = Math.max(room, edges[i + 1] - edges[i]); assert.ok(room > 3.4, `only ${room} m past the ${e.style}`); }
    for (const c of list) if (c.kind === 'coin') { assert.ok(c.y > 0.5 && c.y < 11); if (!hill.jumpAt(c.D) && c.D < legs[3].from) assert.ok(c.y < 5, `coin ${c.y} up at ${c.D}`); if (c.owner === 0) assert.ok(!hard.some((e) => SNAGS[e.style]?.h > 9 && Math.abs(e.D - c.D) < 1.5 && Math.abs(e.x - c.x) < 0.7), 'a coin inside a tree'); }
    assert.ok(list.filter((e) => e.kind === 'coin' && e.owner === 0).length > 130);
  }
});
test('every animal in the Alps has words to go with it', () => { for (const a of COUNTRIES.alps.animals) { assert.ok(ANIMAL_WORDS[a.kind]?.length === 2, a.kind); assert.ok(a.fact.length < 110, a.fact); } });
