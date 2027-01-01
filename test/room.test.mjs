import test from 'node:test';
import assert from 'node:assert/strict';
import { meeting, memory, shared, relay, clean, POST, LETTERS, SIZE, OPEN, SLOT, MOST } from '../api/room.mjs';

const offer = 'v=0 offer', reply = 'v=0 answer';
const place = () => { let t = 1e9; const now = () => t, room = meeting(memory(now), { now }); return { room, later: (s) => { t += s * 1000; } }; };

test('two homes meet: open, find, knock, look, answer, heard', async () => {
  const { room } = place(), [s, { code, key, ice }] = await room({ do: 'open' }); assert.equal(s, 200); assert.equal(clean(code), code); assert.ok(ice[0].urls.length);
  assert.equal((await room({ do: 'find', code }))[0], 200); assert.deepEqual(await room({ do: 'look', code, key }), [200, { knock: null }]);
  const [, { id }] = await room({ do: 'knock', code, offer }), [, { knock }] = await room({ do: 'look', code, key }); assert.deepEqual(knock, { id, offer });
  assert.deepEqual(await room({ do: 'heard', code, id }), [200, {}]); assert.equal((await room({ do: 'answer', code, key, id, answer: reply }))[0], 200);
  assert.deepEqual(await room({ do: 'heard', code, id }), [200, { answer: reply }]); assert.deepEqual((await room({ do: 'look', code, key, last: id }))[1], { knock: null });
});
test('codes can be typed any way, and have no letters that look alike', () => {
  assert.equal(clean(' cdf-234 '), 'CDF234'); assert.equal(clean('CDF 234'), 'CDF234'); for (const bad of ['', null, 'CDF23', 'CDF2345', 'CDO234', 'CDF23!', {}]) assert.equal(clean(bad), null);
  for (const c of 'AEIOU01LBSZ58') assert.ok(!LETTERS.includes(c), c); assert.ok(LETTERS.length ** SIZE > 1e8);
});
test('only the home that opened a room can look in it, answer, or close it', async () => {
  const { room } = place(), [, { code }] = await room({ do: 'open' }), [, { id }] = await room({ do: 'knock', code, offer });
  for (const key of [undefined, '', 'guess', null, {}]) { assert.equal((await room({ do: 'look', code, key }))[0], 404); assert.equal((await room({ do: 'answer', code, key, id, answer: reply }))[0], 404); await room({ do: 'close', code, key }); }
  assert.equal((await room({ do: 'find', code }))[0], 200); assert.deepEqual((await room({ do: 'heard', code, id }))[1], {});
});
test('a room ends by itself unless the home keeps looking, and at once when it is closed', async () => {
  const { room, later } = place(), [, { code, key }] = await room({ do: 'open' }); for (let i = 0; i < 4; i++) { later(OPEN * 0.8); assert.equal((await room({ do: 'look', code, key }))[0], 200); }
  later(OPEN + 1); assert.equal((await room({ do: 'find', code }))[0], 404); const [, b] = await room({ do: 'open' }); await room({ do: 'close', code: b.code, key: b.key }); assert.equal((await room({ do: 'find', code: b.code }))[0], 404);
});
test('one friend at the door at a time, but nobody can block it for long', async () => {
  const { room, later } = place(), [, { code, key }] = await room({ do: 'open' }), [, { id }] = await room({ do: 'knock', code, offer }); assert.equal((await room({ do: 'knock', code, offer }))[0], 409);
  await room({ do: 'answer', code, key, id, busy: true }); assert.deepEqual((await room({ do: 'heard', code, id }))[1], { busy: true }); assert.equal((await room({ do: 'knock', code, offer }))[0], 200); assert.equal((await room({ do: 'knock', code, offer }))[0], 409);
  later(SLOT + 1); assert.equal((await room({ do: 'knock', code, offer }))[0], 200);
});
test('nonsense is turned away', async () => {
  const { room } = place(), [, { code, key }] = await room({ do: 'open' }); for (const q of [null, 5, 'open', [], {}, { do: 'constructor' }, { do: '__proto__' }, { do: 'toString' }]) assert.equal((await room(q))[0], 400);
  for (const o of [undefined, '', 'hello', 7, {}, 'v=0' + 'x'.repeat(MOST)]) assert.equal((await room({ do: 'knock', code, offer: o }))[0], 400); assert.equal((await room({ do: 'knock', code: 'CDF234', offer }))[0], 404);
  for (const id of [undefined, '../x', 'a'.repeat(99), {}]) { assert.equal((await room({ do: 'answer', code, key, id, answer: reply }))[0], 400); assert.deepEqual(await room({ do: 'heard', code, id }), [200, {}]); }
  const send = (body) => POST(new Request('http://x/api/room', { method: 'POST', body })); assert.equal((await send('{')).status, 400); assert.equal((await send('"' + 'x'.repeat(MOST * 2) + '"')).status, 413);
  const r = await send('{"do":"open"}'); assert.equal(r.status, 200); assert.equal(r.headers.get('access-control-allow-origin'), '*'); assert.equal(r.headers.get('cache-control'), 'no-store');
});
// The website's shared notes may be slow to show up, forgetful, or broken for a moment.
test('the shared notes still work when they are slow, and say nothing in the open', async () => {
  let t = 1e9; const now = () => t, all = new Map(), seen = []; let broken = false; const cache = { async get(k) { if (broken) throw new Error('down'); return all.get(k) ?? null; }, async set(k, v, o) { seen.push(k); assert.ok(o.ttl > 0); if (broken) throw new Error('down'); all.set(k, structuredClone(v)); } };
  const A = meeting(shared(cache, memory(now), now), { now }), B = meeting(shared(cache, memory(now), now), { now });        // two computers
  const [, { code, key }] = await A({ do: 'open' }), [, { id }] = await B({ do: 'knock', code, offer }); assert.equal((await A({ do: 'look', code, key }))[1].knock.id, id); await A({ do: 'answer', code, key, id, answer: reply }); assert.equal((await B({ do: 'heard', code, id }))[1].answer, reply);
  for (const k of seen) assert.ok(/^[0-9a-f]{64}$/.test(k) && !k.includes(code)); const wrote = seen.length; await A({ do: 'look', code, key }); assert.equal(seen.length, wrote, 'looking does not write every time');
  all.clear(); t += OPEN * 400; assert.equal((await A({ do: 'look', code, key }))[0], 200, 'the home that opened it remembers, and puts it back'); assert.equal((await B({ do: 'find', code }))[0], 200);
  broken = true; assert.equal((await A({ do: 'look', code, key }))[0], 200); assert.equal((await A({ do: 'knock', code, offer }))[0], 200); broken = false; await A({ do: 'close', code, key }); assert.equal((await B({ do: 'find', code }))[0], 404); assert.equal((await A({ do: 'find', code }))[0], 404);
});
test('when the shared notes are out of order, nobody hears that a room is gone', async () => {
  let t = 1e9, broken = false; const now = () => t, all = new Map(), cache = { async get(k) { if (broken) throw new Error('down'); return all.get(k) ?? null; }, async set(k, v) { all.set(k, structuredClone(v)); } }, A = meeting(shared(cache, memory(now), now), { now }), B = meeting(shared(cache, memory(now), now), { now });
  const [, { code, key }] = await A({ do: 'open' }); broken = true; for (const q of [{ do: 'find', code }, { do: 'knock', code, offer }, { do: 'look', code, key }]) await assert.rejects(B(q), q.do); assert.equal((await A({ do: 'find', code }))[0], 200, 'the computer that knows still says so'); assert.equal((await B({ do: 'open' }))[0], 200); broken = false; assert.equal((await B({ do: 'find', code }))[0], 200); assert.equal((await B({ do: 'find', code: 'CDF234' }))[0], 404);
});
test('the relay is given out only so many times a day, and after that the game tries without it', async () => {
  let t = 1e9, given = 0; const turn = [{ urls: ['turn:b'], username: 'u', credential: 'c' }], room = meeting(memory(() => t), { now: () => t, relay: async () => { given++; return turn; } }), has = async (who) => (await room({ do: 'open' }, who))[1].ice === turn;
  for (let i = 0; i < 100; i++) await room({ do: 'open' }, 'a'); assert.equal(given, 40); assert.ok(!(await has('a'))); assert.ok(await has('b'), 'somebody else still gets it'); for (let i = 0; i < 2000; i++) await room({ do: 'open' }, `n${i}`); assert.equal(given, 400); assert.ok(!(await has('z'))); t += 864e5; assert.ok(await has('a'), 'a new day');
});
test('a relay is only asked for when one has been set up, and a broken one never stops the game', async () => {
  assert.equal(await relay({}, () => assert.fail('asked')), null); const iceServers = [{ urls: ['stun:a'] }, { urls: ['turn:b'], username: 'u', credential: 'c' }]; let sent;
  assert.deepEqual(await relay({ TURN_KEY_ID: 'id', TURN_KEY_SECRET: 's' }, async (url, o) => { sent = [url, o.headers.authorization, JSON.parse(o.body).ttl]; return { ok: true, json: async () => ({ iceServers }) }; }), iceServers); assert.match(sent[0], /turn\/keys\/id\//); assert.equal(sent[1], 'Bearer s'); assert.ok(sent[2] >= 60 && sent[2] <= 172800);
  const room = meeting(memory(), { relay: async () => { throw new Error('down'); } }); assert.ok((await room({ do: 'open' }))[1].ice[0].urls.length);
});
