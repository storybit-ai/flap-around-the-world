import test from 'node:test';
import assert from 'node:assert/strict';
import { Body, Crowd } from '../js/gestures.js';
import { makeBody } from '../js/synth.js';

const FPS = 30;
// Plays `secs` of movement; make(t) returns the pose at time t.
function play(make, secs, { front = true, body = new Body(), t0 = 0, swapLabels = false } = {}) {
  let c;
  for (let i = 0; i < secs * FPS; i++) {
    const t = t0 + i / FPS;
    let lm = makeBody({ front, noise: 0.0015, ...make(t) });
    if (swapLabels) { lm = [...lm]; for (let k = 11; k < 33; k += 2) [lm[k], lm[k + 1]] = [lm[k + 1], lm[k]]; }
    c = body.update(lm, t, { mirror: front });
  }
  return { c, body };
}

for (const front of [true, false]) {
  for (const swapLabels of [false, true]) {
    const who = `${front ? 'camera in front' : 'camera behind'}${swapLabels ? ', left/right labels mixed up' : ''}`;
    test(`${who}: tilting steers toward the low hand`, () => {
      // player dips their own left hand
      assert.ok(play(() => ({ armL: -25, armR: 25 }), 1, { front, swapLabels }).c.steer < -0.7);
      assert.ok(play(() => ({ armL: 25, armR: -25 }), 1, { front, swapLabels }).c.steer > 0.7);
      const level = play(() => ({}), 1, { front, swapLabels }).c;
      assert.ok(Math.abs(level.steer) < 0.1); assert.ok(level.armsOut);
    });
  }
}

test('flapping counts each flap once and stays roughly straight', () => {
  const { c } = play((t) => { const a = 45 * Math.sin(t * 2 * Math.PI * 1.5); return { armL: a, armR: a }; }, 4);
  assert.ok(c.flaps >= 5 && c.flaps <= 7, `got ${c.flaps}`);
  assert.ok(Math.abs(c.steer) < 0.2);
  assert.equal(c.jumps, 0);
});

test('small tired flaps still count', () => {
  const { c } = play((t) => { const a = 24 * Math.sin(t * 2 * Math.PI * 1.6); return { armL: a, armR: a }; }, 4);
  assert.ok(c.flaps >= 4, `got ${c.flaps}`);
});

test('waving one hand is not a flap', () => {
  const { c } = play((t) => ({ armL: 50 * Math.sin(t * 9), armR: -80 }), 4);
  assert.equal(c.flaps, 0);
});

test('holding arms out does nothing by accident', () => {
  const { c } = play(() => ({}), 8);
  assert.deepEqual([c.flaps, c.jumps, c.tuck, c.run < 0.05], [0, 0, false, true]);
});

test('arms by your sides is a tuck; arms out is not', () => {
  assert.equal(play(() => ({ armL: -82, armR: -82 }), 1).c.tuck, true);
  assert.equal(play(() => ({ armL: -20, armR: -20 }), 1).c.tuck, false);
});

test('running on the spot: faster feet give more speed, stopping stops', () => {
  const run = (hz) => (t) => ({ armL: -60, armR: -60, leg: Math.sin(t * Math.PI * hz), hop: 0.05 * Math.abs(Math.sin(t * Math.PI * hz)) });
  const slow = play(run(1.6), 3).c, fast = play(run(3.6), 3);
  assert.ok(slow.run > 0.3 && slow.run < 0.65, `slow ${slow.run}`);
  assert.ok(fast.c.run > 0.85, `fast ${fast.c.run}`);
  assert.equal(fast.c.jumps, 0, 'running must not look like jumping');
  assert.ok(play(() => ({ armL: -60, armR: -60 }), 1.5, { body: fast.body, t0: 3 }).c.run < 0.1);
});

test('each hop is one jump, for small and big hops', () => {
  for (const size of [0.35, 0.8]) {
    const hop = (t) => { const k = t % 1.5; return { armL: -70, armR: -70, hop: k > 1 && k < 1.4 ? size * Math.sin(((k - 1) / 0.4) * Math.PI) : 0 }; };
    const { c } = play(hop, 6);
    assert.equal(c.jumps, 4, `hop size ${size}: got ${c.jumps}`);
  }
});

test('walking toward the camera is not a jump', () => {
  const { c } = play((t) => ({ armL: -80, armR: -80, S: 0.13 + 0.02 * t, y: 0.45 + 0.01 * t }), 4);
  assert.equal(c.jumps, 0);
});

test('leaning or side-stepping steers a runner', () => {
  assert.ok(play((t) => ({ lean: t > 1 ? 0.25 : 0 }), 2).c.runSteer > 0.6);
  assert.ok(play((t) => ({ lean: t > 1 ? -0.25 : 0 }), 2).c.runSteer < -0.6);
  assert.ok(play((t) => ({ x: t > 1 ? 0.35 : 0.5 }), 1.8).c.runSteer > 0.5);  // front camera: picture-left is the player's right
});

test('a kid far away and a grown-up close up give the same signals', () => {
  for (const S of [0.1, 0.3]) {
    const { c } = play((t) => { const a = 45 * Math.sin(t * 9.4); return { S, armL: a, armR: a, noise: 0.001 }; }, 4);
    assert.ok(c.flaps >= 5 && c.flaps <= 7, `S=${S}: ${c.flaps}`);
  }
});

test('three players keep their own characters, including after a dropout and with a double detection', () => {
  const crowd = new Crowd(3), opts = { mirror: false };
  const at = [0.2, 0.5, 0.8], tilt = [-25, 0, 25];
  const pose = (i) => makeBody({ front: false, x: at[i], S: 0.12, armL: tilt[i], armR: -tilt[i], noise: 0.001 });
  let cs;
  for (let f = 0; f < 150; f++) {
    const t = f / FPS, seen = [0, 1, 2].filter((i) => !(i === 1 && f > 40 && f < 90));
    const poses = seen.map(pose).sort(() => Math.random() - 0.5);
    if (f % 7 === 0) poses.push(pose(0));
    cs = crowd.update(poses, t, opts);
    if (f === 80) assert.equal(cs[1].seen, false);
  }
  assert.ok(cs[0].steer < -0.6 && Math.abs(cs[1].steer) < 0.15 && cs[2].steer > 0.6, cs.map((c) => c.steer.toFixed(2)).join());
  assert.ok(cs.every((c) => c.seen));
});

test('pointing: the raised hand moves the cursor across the whole screen', () => {
  const right = play(() => ({ armL: -85, armR: 5 }), 1).c.hand, left = play(() => ({ armL: 5, armR: -85 }), 1).c.hand;
  assert.ok(right.x > 0.85 && left.x < 0.15, `${right.x} ${left.x}`);
  assert.equal(play(() => ({ armL: -85, armR: -85 }), 1).c.hand, null);
});

test('copy-me poses are recognized', () => {
  const pose = (o) => play(() => o, 1).c.pose;
  assert.equal(pose({ armL: 75, armR: 75 }), 'up');
  assert.equal(pose({ armL: -32, armR: 32 }), 'left');
  assert.equal(pose({ armL: 32, armR: -32 }), 'right');
  assert.equal(pose({}), 'out');
  assert.equal(pose({ armL: -82, armR: -82 }), 'down');
});

test('running still counts when the legs are out of the picture', () => {
  const { c } = play((t) => ({ armL: -60, armR: -60, hideLegs: true, hop: 0.07 * Math.sin(t * Math.PI * 3.4) }), 3);
  assert.ok(c.run > 0.6, `got ${c.run}`); assert.equal(c.jumps, 0);
  assert.ok(play(() => ({ armL: -60, armR: -60, hideLegs: true }), 3).c.run < 0.05);
});

test('a jump is noticed within a tenth of a second', () => {
  const body = new Body(); play(() => ({ armL: -70, armR: -70 }), 1.5, { body }); let at = null;
  play((t) => { const k = t - 1.5; if (body.c.jumps && at === null) at = k; return { armL: -70, armR: -70, hop: k < 0.45 ? 0.45 * Math.sin((k / 0.45) * Math.PI) : 0 }; }, 0.6, { body, t0: 1.5 });
  assert.ok(at !== null && at <= 0.1 + 1 / FPS, `took ${at}`);
});

test('swim strokes count for both arms together and one at a time', () => {
  const both = play((t) => { const a = 70 * Math.sin(t * 2 * Math.PI); return { armL: a, armR: a }; }, 4).c.strokes;
  const turns = play((t) => { const a = 70 * Math.sin(t * 2 * Math.PI); return { armL: a, armR: -a }; }, 4).c.strokes;
  assert.ok(both >= 3 && both <= 5, `together ${both}`); assert.ok(turns >= 6 && turns <= 9, `in turn ${turns}`);
  assert.equal(play(() => ({}), 4).c.strokes, 0);
});

test('ducking is noticed fast, lasts as long as you stay down, and stops when you stand', () => {
  const body = new Body(); play(() => ({}), 1.5, { body }); let at = null;
  play((t) => { if (body.c.duck && at === null) at = t - 1.5; return { duck: Math.min(0.5, (t - 1.5) * 2.5) }; }, 2.5, { body, t0: 1.5 });
  assert.ok(at !== null && at <= 0.25, `took ${at}`); assert.ok(body.c.duck > 0.7, `depth ${body.c.duck}`);
  play(() => ({}), 0.35, { body, t0: 4 }); assert.equal(body.c.duck, 0);
});

test('standing, flapping, tilting, jumping and stepping closer are not ducks', () => {
  const never = (make, secs = 5) => { const body = new Body(); let most = 0; for (let i = 0; i < secs * FPS; i++) { const t = i / FPS; most = Math.max(most, body.update(makeBody({ noise: 0.0015, ...make(t) }), t, { mirror: true }).duck); } return most; };
  assert.equal(never(() => ({})), 0);
  assert.equal(never((t) => { const a = 45 * Math.sin(t * 9.4); return { armL: a, armR: a }; }), 0);
  assert.equal(never((t) => ({ armL: 30 * Math.sin(t * 2), armR: -30 * Math.sin(t * 2), lean: 0.2 * Math.sin(t * 2) })), 0);
  assert.equal(never((t) => ({ S: 0.13 + 0.01 * t, y: 0.45 + 0.008 * t })), 0);
  assert.equal(never((t) => { const k = t % 1.6; return { hop: k > 1 && k < 1.4 ? 0.6 * Math.sin((k - 1) / 0.4 * Math.PI) : 0, duck: k > 1.4 && k < 1.55 ? 0.3 : 0 }; }), 0);
});

test('standing up from a duck is not a jump, and you can duck again after jumping', () => {
  const body = new Body(); play(() => ({}), 1.5, { body }); let t0 = 1.5;
  const step = (pose, secs) => { play(() => pose, secs, { body, t0 }); t0 += secs; };
  for (let i = 0; i < 4; i++) { step({ duck: 0.45 }, 0.4 + i); assert.ok(body.c.duck > 0, `duck ${i}`); step({}, 0.8); assert.equal(body.c.jumps, 0); assert.equal(body.c.duck, 0); }
  play((t) => ({ hop: 0.5 * Math.sin((t - t0) / 0.45 * Math.PI) }), 0.45, { body, t0 }); t0 += 0.45; assert.equal(body.c.jumps, 1);
  step({}, 0.4); step({ duck: 0.45 }, 0.7); assert.ok(body.c.duck > 0); assert.equal(body.c.jumps, 1);
  step({}, 0.5); assert.equal(body.c.jumps, 1);
});

test('how low you bend is how low you fly: it rises with depth, and holds for as long as you hold it', () => {
  for (const hideLegs of [false, true]) {
    const body = new Body(); let t0 = 0; const go = (pose, secs) => { play(() => ({ hideLegs, ...pose }), secs, { body, t0 }); t0 += secs; return body.c.crouch; };
    assert.equal(go({}, 1.5), 0);
    const some = go({ duck: 0.2 }, 0.5), more = go({ duck: 0.35 }, 0.5), all = go({ duck: 0.6 }, 0.5);
    assert.ok(some > 0.15 && some < 0.4 && more > some + 0.2 && all > 0.95, `${some} ${more} ${all}`);
    const held = go({ duck: 0.35 }, 0.5), after = go({ duck: 0.35 }, 10); assert.ok(held - after < 0.2, `drifted from ${held} to ${after}`);
    assert.ok(go({}, 0.4) < 0.03, `back up: ${body.c.crouch}`); assert.equal(body.c.hops, 0);
  }
});
test('standing tall stays at the top while you tilt, flap, jump, or walk nearer and farther', () => {
  const most = (make, secs = 6) => { const body = new Body(); let m = 0; for (let i = 0; i < secs * FPS; i++) { const t = i / FPS; m = Math.max(m, body.update(makeBody({ noise: 0.0015, ...make(t) }), t, { mirror: true }).crouch); } return m; };
  assert.ok(most((t) => ({ armL: 30 * Math.sin(t * 2), armR: -30 * Math.sin(t * 2), lean: 0.2 * Math.sin(t * 2) })) < 0.05);
  assert.ok(most((t) => { const a = 45 * Math.sin(t * 9.4); return { armL: a, armR: a }; }) < 0.05);
  assert.ok(most((t) => ({ hop: t % 1.5 > 1 && t % 1.5 < 1.4 ? 0.5 * Math.sin((t % 1.5 - 1) / 0.4 * Math.PI) : 0 })) < 0.2);
  const walk = (dir) => (t) => { const k = Math.min(1, Math.max(0, (t - 1.5) / 2)); return { S: 0.15 + dir * 0.03 * k, y: 0.5 + dir * 0.02 * k }; };
  assert.ok(most(walk(1)) < 0.35); assert.ok(most(walk(-1)) < 0.35);
});
test('a whole minute of bending up and down does not wear the controls out', () => {
  for (const hideLegs of [false, true]) {
    const body = new Body(); play(() => ({ hideLegs }), 1.5, { body });
    play((t) => ({ hideLegs, duck: 0.3 + 0.12 * Math.sin(t * 1.3) }), 60, { body, t0: 1.5 }); play(() => ({ hideLegs, duck: 0.31 }), 1, { body, t0: 61.5 });
    assert.ok(body.c.crouch > (hideLegs ? 0.2 : 0.42), `${hideLegs}: ${body.c.crouch}`);
  }
});

test('on foot, every jump counts: while running, from a crouch, after stepping back, and with no feet in the picture', () => {
  for (const hideLegs of [false, true]) for (const back of [0, 0.03]) {
    const body = new Body(), run = (t) => ({ hideLegs, armL: -60, armR: -60, leg: Math.sin(t * 9), S: 0.15 - back * Math.min(1, t / 2), y: 0.45 + back * 0.8 * Math.min(1, t / 2) });
    play((t) => { const k = t % 1.6, n = t > 3 ? k : 0; return { ...run(t), duck: n > 0.75 && n < 0.95 ? 0.18 : 0, hop: n > 1 && n < 1.4 ? 0.35 * Math.sin((n - 1) / 0.4 * Math.PI) : 0 }; }, 3 + 1.6 * 5, { body });
    assert.ok(body.c.jumps >= 5 && body.c.jumps <= 6, `legs hidden ${hideLegs}, back ${back}: ${body.c.jumps}`);
  }
});
