import test from 'node:test';
import assert from 'node:assert/strict';
import { LETTERS, SIZE, tidyCode, prettyCode, codeIn, tidyName, tidyCrew, tidyFlyer, alike, everybody, COLORS, names, read, photo, richest, VERSION } from '../js/room-rules.js';
import { Clock, Side, packFlyer, packRacer, packTrip, packLap, readReport, catchUp, keepTime, QUIET } from '../js/tandem.js';
import * as room from '../api/room.mjs';
import { blankControls } from '../js/gestures.js';

const sam = { name: 'Sam', ...COLORS[0], skin: '#e2a67a' }, mia = { name: 'Mia', ...COLORS[1], skin: '#e2a67a' }, leo = { name: 'Leo', ...COLORS[2], skin: '#e2a67a' };
test('codes: the game and the meeting place agree on the letters, and a link carries the code', () => {
  assert.equal(LETTERS, room.LETTERS); assert.equal(SIZE, room.SIZE); assert.equal(tidyCode(' cdf-234 '), 'CDF234'); assert.equal(tidyCode('abcdefgh'), 'CDFGH'); assert.equal(prettyCode('CDF234'), 'CDF 234');
  assert.equal(codeIn('https://x.app/#join=cdf234'), 'CDF234'); assert.equal(codeIn('https://x.app/?a=1#b=2&join=CDF-234'), 'CDF234'); for (const bad of ['https://x.app/', 'https://x.app/#join=CDF', 'https://x.app/?join=CDF234', '#join=', null]) assert.equal(codeIn(bad), null, String(bad));
});
test('names from another home are short and plain', () => {
  assert.equal(tidyName('  José   María '), 'José María'); assert.equal(tidyName("O'Brien-Lee"), "O'Brien-Lee"); assert.equal(tidyName('<img src=x onerror=alert(1)>').includes('<'), false); assert.equal(tidyName('🐸🐸'), 'Friend'); assert.equal(tidyName(null), 'Friend'); assert.equal(tidyName({}).length <= 14, true); assert.ok([...tidyName('a'.repeat(999))].length <= 14); assert.ok(tidyName('a' + '\u0301'.repeat(90)).length <= 14); assert.equal(tidyName('x\u202Eevil'), 'xevil');
  const p = tidyFlyer({ name: '"><b>', main: 'red;background:url(//x)', wing: ['#fff', '#12AB34'], skin: 7 }); for (const c of [p.main, p.dark, p.skin, ...p.wing]) assert.match(c, /^#[0-9a-f]{6}$/); assert.equal(p.wing[1], '#12ab34'); assert.equal(tidyCrew('no').length, 0); assert.equal(tidyCrew(Array(50).fill(sam)).length, 4);
});
test('both homes work out the same colors, and nobody looks like anybody else', () => {
  const twins = [[sam, mia], [{ ...leo, name: 'Ada' }, { ...sam, name: 'Ben' }]], all = everybody(...twins); assert.deepEqual(all, everybody(...structuredClone(twins))); assert.deepEqual(all.map((p) => p.name), ['Sam', 'Mia', 'Ada', 'Ben']); assert.equal(all[0].main, sam.main); assert.equal(all[2].main, leo.main);
  for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) assert.ok(!alike(all[i].main, all[j].main), `${all[i].name} and ${all[j].name}`);
  for (const a of COLORS) for (const b of COLORS) { const both = everybody([{ name: 'A', ...a }], [{ name: 'B', ...b }]); assert.ok(!alike(both[0].main, both[1].main), `${a.main} ${b.main}`); } assert.equal(everybody([sam, mia, leo], [sam, mia, leo]).length, 4);
  assert.equal(names([]), 'your friend'); assert.equal(names([sam]), 'Sam'); assert.equal(names([sam, mia]), 'Sam and Mia'); assert.equal(names([sam, mia, leo]), 'Sam, Mia and Leo');
});
test('two homes with the same bird: the second gets another bird, name and all, but a typed name stays', () => {
  const blue = { name: 'Bluebird', main: '#2f7fe8', dark: '#174fa3', wing: ['#8cc6ff', '#2f7fe8', '#2346b8'], skin: '#e2a67a' }, [a, b] = everybody([blue], [blue]), [, c] = everybody([blue], [{ ...blue, name: 'Sam' }]);
  assert.equal(a.name, 'Bluebird'); assert.notEqual(b.name, 'Bluebird'); assert.equal(COLORS.find((q) => q.main === b.main).bird, b.name); assert.equal(c.name, 'Sam'); assert.equal(c.main, b.main); assert.ok(!('bird' in b));
});
const places = ['hawaii', 'chile'], tell = (m) => read(JSON.stringify(m), places);
test('messages are checked before the game sees them', () => {
  assert.deepEqual(tell({ k: 'pick', what: 'trip', key: 'hawaii' }), { k: 'pick', what: 'trip', key: 'hawaii' }); assert.deepEqual(tell({ k: 'pick', what: 'race', key: 'x' }), { k: 'pick', what: 'race', key: null }); assert.equal(tell({ k: 'pick', what: 'trip', key: 'constructor' }), null); assert.equal(tell({ k: 'pick', what: '__proto__' }), null);
  const go = { k: 'go', what: 'trip', key: 'chile', run: 3, seed: 99, pace: 1, level: 2, games: ['think', 'move'], crews: [[sam], [mia, leo]] }; assert.deepEqual(tell(go), { ...go, crews: [[tidyFlyer(sam)], [tidyFlyer(mia), tidyFlyer(leo)]] });
  for (const bad of [{ crews: [[sam], []] }, { crews: [[sam, mia], [sam, mia, leo]] }, { crews: 'x' }, { key: 'mars' }, { what: 'solo' }]) assert.equal(tell({ ...go, ...bad }), null, JSON.stringify(bad).slice(0, 60)); assert.equal(tell({ ...go, pace: 50 }).pace, 0.72); assert.equal(tell({ ...go, run: 1.5 }).run, 1); assert.deepEqual(tell({ ...go, games: ['think', 7, '<b>', 'constructor', 'toString', 'valueOf'] }).games, ['think']);
  assert.deepEqual(tell({ k: 'hello', v: VERSION, name: 'Sam', pass: 'x' }), { k: 'hello', v: VERSION, name: 'Sam', pass: null }); assert.equal(tell({ k: 'no', why: '<b>' }).why, 'no'); assert.equal(tell({ k: 'room', code: 'abc<' }).code, 'C'); assert.deepEqual(tell({ k: 'coins', run: 1, coins: [5, -3, 'x', 1e12, 9], done: 1 }), { k: 'coins', run: 1, coins: [5, 0, 0, 0], done: false });
  for (const junk of ['', 'null', '[]', '7', '{"k":"toString"}', '{"k":"constructor"}', '{"k":7}', '{', 'x'.repeat(20000)]) assert.equal(read(junk, places), null); assert.equal(read(undefined, places), null);
});
test('the finish line and the coins: the same answer in both homes', () => {
  assert.deepEqual(photo([{ lane: 0, time: 50 }, { lane: 2, time: 10 }, { lane: 1, time: 50 }]), [2, 0, 1]); assert.deepEqual(richest([3, 9, 9]), [1, 2]); assert.deepEqual(richest([0, 0]), []);
});

// --- two games side by side -------------------------------------------------------------------
test('the two clocks are compared, however slow or uneven the line', () => {
  const c = new Clock(); let now = 1000; for (let i = 0; i < 30; i++) { const there = 20 + Math.random() * 90, back = 20 + Math.random() * 90, sent = now; c.heard(sent, sent + there + 5e6, sent + there + back); now += 1000; } assert.ok(Math.abs(c.off - 5e6) < 30, `${c.off - 5e6}`); assert.ok(Math.abs(c.ours(5e6 + 100) - 100) < 30);
  const a = new Clock(), b = new Clock(); a.heard(100, 7150, 200); b.heard(7100, 150, 7200); assert.equal(a.shared(150, true), 150); assert.equal(b.shared(7150, false), 150, 'both call the same moment the same thing'); c.heard(NaN, 1, 2); c.heard(5, 4, 3); assert.ok(Number.isFinite(c.off));
});
const c = { ...blankControls(), seen: true, armsOut: true, armL: { up: 0.5, fore: 0.25 }, armR: { up: -0.5, fore: 0 }, crouch: 0.4, flaps: 12, jumps: 3, hops: 2, strokes: 1 }, flyer = { x: 1.234, y: 8, vx: 2, vy: 0, ahead: 0.5, dive: 0.1, air: 1, swim: 0, bump: 0, coins: 17 };
const report = (n, t, d = 100, more = {}) => readReport(JSON.stringify({ k: 't', n, t, w: packTrip({ leg: 1, state: 'play', d, v: 15, falling: false, went: 0, ...more }), p: [packFlyer(flyer, c)] }));
test('a report says the same thing at the other end', () => {
  const m = report(4, 1000), p = m.p[0]; assert.deepEqual([m.w.leg, m.w.state, m.w.d, m.w.v, m.w.went], [1, 'play', 100, 15, -1]); for (const k of Object.keys(flyer)) assert.ok(Math.abs(p[k] - flyer[k]) < 0.01, k); for (const k of ['seen', 'armsOut', 'tuck', 'crouch', 'flaps', 'jumps', 'hops', 'strokes']) assert.equal(p.c[k], c[k], k); assert.deepEqual(p.c.armL, c.armL);
  const r = readReport(JSON.stringify({ k: 'r', n: 1, t: 5, w: packLap({ state: 'race', clock: 8 }), p: [packRacer({ s: 900, v: 21, x: -1, y: 5, vx: 0, vy: 0, dive: 0, boost: 1, slow: 0, wob: 0, coins: 4, boosts: 2 }, c)] })); assert.equal(r.w.state, 'race'); assert.equal(r.p[0].s, 900); assert.equal(r.p[0].boosts, 2); assert.ok(JSON.stringify({ k: 't', n: 1, t: 1, w: [], p: [packFlyer(flyer, c)] }).length < 200);
});
test('nonsense in a report cannot break anything', () => {
  for (const junk of ['', '[]', 'null', '{"k":"t"}', '{"k":"t","n":1,"t":1,"w":[],"p":"x"}', '{"k":"t","n":1,"t":1,"w":[],"p":[7]}', `{"k":"t","n":1,"t":1,"w":[],"p":[[],[],[],[],[]]}`, 'x'.repeat(5000)]) assert.equal(readReport(junk), null, junk.slice(0, 40));
  const m = readReport('{"k":"t","n":1,"t":1,"w":[99999,"toString",1e99,null,{}],"p":[["a",null,1e99,-1e99,{},[],true,"9",1,2.7]]}'); assert.ok(m); for (const v of Object.values(m.p[0])) if (typeof v === 'number') assert.ok(Number.isFinite(v)); assert.equal(m.w.state, 'play'); assert.equal(m.p[0].coins, 2); assert.equal(m.p[0].x, 0);
});
test('a far-away flyer is drawn where they must be by now, and waits quietly when there is no news', () => {
  let t = 10000; const clock = new Clock(); clock.heard(t - 60, t - 30 + 500, t); const side = new Side(4, 1, clock, () => t); assert.equal(side.far(0), null); assert.equal(side.pulse(), null); assert.equal(side.moves()[0].seen, false);
  side.hear(report(3, t + 500)); assert.ok(side.quiet, 'that was another game'); side.hear(report(4, t + 500 - 100)); const p = side.far(0); assert.ok(Math.abs(p.x - 1.43) < 0.02, `${p.x}`); assert.ok(Math.abs(side.pulse().d - 101.5) < 0.1, `${side.pulse().d}`); assert.equal(side.moves()[0].seen, true);
  side.hear(report(4, t, 50)); assert.ok(side.pulse().d > 100, 'late news is not news'); t += QUIET + 1; assert.ok(side.quiet && side.far(0) === null && side.pulse() === null && side.moves()[0].seen === false); side.hear(report(4, t + 500, 130)); assert.ok(!side.quiet); assert.equal(side.far(3), null);
});
test('two worlds that drift apart come back together gently, and never stop or go backward', () => {
  for (const apart of [1, 6, 20]) { let a = 100, b = 100 - apart, widest = 0; for (let i = 0; i < 60 * 8; i++) { const dt = 1 / 60, sa = 15 * dt + catchUp(b - a, 15, dt), sb = 15 * dt + catchUp(a - b, 15, dt); assert.ok(sa > 15 * dt * 0.6 && sb > 0 && sb < 15 * dt * 1.7); a += sa; b += sb; if (i > 60 * 5) widest = Math.max(widest, Math.abs(a - b)); } assert.ok(widest < 0.4, `${apart} meters apart became ${widest}`); }
  assert.equal(catchUp(NaN, 15, 0.016), 0); assert.equal(catchUp(-80, 15, 0.016), 0, 'a home that fell asleep does not hold the other one back'); assert.ok(catchUp(300, 15, 0.1) > catchUp(20, 15, 0.1), 'and hurries more the farther back it is'); let g = 0.5; for (let i = 0; i < 120; i++) g -= keepTime(g, 1 / 60) * 2; assert.ok(Math.abs(g) < 0.02, `${g}`);
});
