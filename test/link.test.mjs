import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Link, sameHouse } from '../js/link.js';
import { VERSION } from '../js/room-rules.js';
import { meeting, memory } from '../api/room.mjs';

// Two homes in one program: a real meeting place, pretend lines, and a clock that runs 60 times too fast.
const FAST = 60, now = () => performance.now() * FAST, rest = (ms) => new Promise((r) => setTimeout(r, ms / FAST)), until = async (what, ms = 4000) => { const t = performance.now(); while (!what()) { if (performance.now() - t > ms) throw new Error(`never happened: ${what}`); await new Promise((r) => setTimeout(r, 2)); } };
const open = new Set(); afterEach(() => { for (const l of open) l.leave(); open.clear(); });        // no pretend room is left open, even when a test fails
function town() {
  const lines = new Map(), notes = memory(now), serve = meeting(notes, { now }), net = { down: false, blocked: false, asked: 0 }; let n = 0;
  const ask = async (what, more = {}) => { net.asked++; if (net.down) return { status: 0 }; const [status, body] = await serve(JSON.parse(JSON.stringify({ do: what, ...more }))); return { ...body, status }; };
  class Wire {
    constructor() { this.on = () => {}; this.heard = 0; this.closed = false; this.live = false; this.stream = { getTracks: () => [] }; this.cut = false; }
    note() { const id = `v=0 ${++n}`; lines.set(id, this); return id; }
    async offer() { return this.note(); }
    async answer(sdp) { if (!lines.get(sdp)) throw new Error('what is this?'); this.peer = lines.get(sdp); return this.note(); }
    async finish(sdp) { this.peer = lines.get(sdp); if (!net.blocked) setTimeout(() => { for (const q of [this, this.peer]) { q.live = true; q.ready?.(); } }, 1); }
    opened(ms) { return new Promise((done) => { if (this.live) return done(true); this.ready = () => done(true); setTimeout(() => done(this.live), ms / FAST); }); }
    send(type, text) { if (!this.live || this.closed) return false; const to = this.peer; if (!this.cut && !to.cut) setTimeout(() => !to.closed && to.on(type, text), 1); return true; }
    say(m) { return this.send('talk', JSON.stringify(m)); } shout(text) { return this.send('fast', text); }
    close() { if (this.closed) return; this.closed = true; this.ready?.(); const to = this.peer; if (to && !to.closed && !this.cut) setTimeout(() => { if (!to.closed) { to.closed = true; to.on('lost'); } }, 1); }
  }
  const home = () => { const log = [], link = new Link({ ask, line: () => new Wire(), places: ['hawaii'], on: (type, data) => log.push([type, data]), now, rest }); open.add(link); return { link, log, got: (type, data) => log.some(([t, d]) => t === type && (data === undefined || d === data)) }; };
  return { net, home, notes };
}
async function together() { const t = town(), a = t.home(), b = t.home(); a.link.open(); await until(() => a.link.state === 'waiting'); b.link.join(a.link.code, 'Sam'); await until(() => a.got('knock', 'Sam')); a.link.letIn(); await until(() => b.link.state === 'in' && a.link.state === 'in'); return { ...t, a, b }; }

test('a friend knocks, is let in, and both can talk', async () => {
  const { a, b } = await together(); assert.ok(a.got('up', false) && b.got('up', false)); assert.equal(a.link.friend, 'Sam'); assert.ok(b.link.pass && a.link.pass === b.link.pass);
  a.link.say('aim', { key: 'hawaii' }); b.link.say('pick', { what: 'race' }); await until(() => b.log.some(([t, m]) => t === 'message' && m.k === 'aim' && m.key === 'hawaii') && a.log.some(([t, m]) => t === 'message' && m.k === 'pick' && m.what === 'race'));
  await until(() => a.link.clock.known && b.link.clock.known); assert.ok(Math.abs(a.link.clock.off) < 900, 'the same clock, give or take the trip'); a.link.leave(); b.link.leave();
});
test('before the yes: nothing but the name is heard, and nothing is told', async () => {
  const t = town(), a = t.home(), b = t.home(); a.link.open(); await until(() => a.link.state === 'waiting'); b.link.join(a.link.code, '<i>Sam</i> the very long name'); await until(() => a.log.some(([k]) => k === 'knock')); const name = a.log.find(([k]) => k === 'knock')[1]; assert.ok(!/[<>]/.test(name) && name.length <= 14, name);
  const line = a.link.door.line.peer; line.say({ k: 'go', what: 'race' }); line.say({ k: 'aim', key: 'hawaii' }); line.say({ k: 'hello', v: VERSION, name: 'Somebody else' }); line.shout('{"k":"p","t":1}'); await rest(3000);
  assert.ok(!a.log.some(([k]) => k === 'message' || k === 'report')); assert.equal(a.log.filter(([k]) => k === 'knock').length, 1); assert.equal(b.link.state, 'asking'); assert.ok(!b.log.some(([k]) => k === 'message' || k === 'up'));
  a.link.refuse(); await until(() => b.got('ended', 'no')); assert.equal(a.link.state, 'waiting', 'the room stays open for the right friend'); a.link.leave();
});
test('wrong codes, closed rooms, no internet, and networks that will not connect', async () => {
  const t = town(), a = t.home(), b = t.home(); b.link.join('CCCCCC', 'Sam'); await until(() => b.got('ended', 'none'));
  a.link.open(); await until(() => a.link.state === 'waiting'); const code = a.link.code; t.net.blocked = true; b.link.join(code, 'Sam'); await until(() => b.got('ended', 'path')); t.net.blocked = false; assert.ok(a.got('missed'));
  a.link.leave(); await rest(2000); b.log.length = 0; b.link.join(code, 'Sam'); await until(() => b.got('ended', 'none')); t.net.down = true; b.log.length = 0; b.link.join(code, 'Sam'); await until(() => b.got('ended', 'net')); const c = t.home(); c.link.open(); await until(() => c.got('ended', 'net'));
});
test('only one friend at a time', async () => {
  const { a, b, home } = await together(), c = home(); c.link.join(a.link.code, 'Mia'); await until(() => c.got('ended', 'busy')); assert.ok(!a.got('knock', 'Mia')); assert.ok(a.link.up && b.link.up); a.link.leave();
});
test('a dropped line mends itself, without asking again', async () => {
  const { a, b } = await together(), old = a.link.line, pass = b.link.pass; a.log.length = b.log.length = 0; old.cut = true;        // silence, as when a phone loses its Wi-Fi
  await until(() => a.got('down') && b.got('down')); await until(() => a.got('up', true) && b.got('up', true)); assert.notEqual(a.link.line, old); assert.ok(!a.log.some(([k]) => k === 'knock')); assert.equal(b.link.pass, pass);
  b.log.length = 0; a.link.say('aim', { key: 'hawaii' }); await until(() => b.log.some(([k, m]) => k === 'message' && m.key === 'hawaii')); a.link.leave();
});
test('a friend who reloads the page comes straight back in, and so does the home with the room', async () => {
  const { a, b, home } = await together(), { code, pass } = b.link; b.link.line.close(); b.link.hush(); await until(() => !a.link.up); const again = home(); again.link.join(code, 'Sam', pass); await until(() => again.link.up && a.link.up); assert.equal(a.log.filter(([k]) => k === 'knock').length, 1);
  const keep = { code: a.link.code, key: a.link.key, pass: a.link.pass }; a.link.line.close(); a.link.hush(); const host = home(); host.link.open(keep); await until(() => host.link.up && again.link.up); assert.equal(host.link.code, code); assert.ok(!host.log.some(([k]) => k === 'knock')); host.link.leave(); await until(() => again.got('ended', 'bye'));
});
test('hanging up is final for the friend, and the room stays open when the friend goes', async () => {
  const { a, b } = await together(); b.link.leave(); await until(() => a.got('left', 'bye')); assert.equal(a.link.state, 'waiting'); assert.equal(a.link.pass, null, 'next time they have to ask again'); assert.equal(b.link.state, 'off');
  b.link.join(a.link.code, 'Sam'); await until(() => a.log.filter(([k, d]) => k === 'knock' && d === 'Sam').length === 2); a.link.letIn(); await until(() => b.link.up); a.link.leave(); await until(() => b.got('ended', 'bye'));
});
test('a friend on the way back to an old room is never at the door of a new one', async () => {
  const { a, b, home } = await together(), keep = { code: a.link.code, key: a.link.key, pass: a.link.pass }; a.link.line.close(); a.link.hush(); const host = home(), make = host.link.make; let moved = false;
  // The page was loaded again. The friend's line comes back, and in the blink before they say who they are, this home opens a new room.
  host.link.make = (...x) => { const l = make(...x), opened = l.opened.bind(l); l.opened = async (ms) => { const ok = await opened(ms); if (!moved) setImmediate(() => { moved = true; host.link.leave(); host.link.open(); }); return ok; }; return l; };
  host.link.open(keep); await until(() => moved && host.link.state === 'waiting'); assert.notEqual(host.link.code, keep.code); await rest(6000); assert.ok(!host.got('knock'), 'nobody is at the new door'); assert.ok(!b.link.up && !host.link.up); assert.equal(host.link.loose.size, 0); host.link.leave();
});
test('while a friend is away: they may come back before anybody else, or somebody else may take their place', async () => {
  const { a, b, home } = await together(), away = async () => { const { code, pass } = b.link; b.link.line.cut = true; b.link.hush(); await until(() => !a.link.up); return { code, pass }; }; let { code, pass } = await away();
  const c = home(); c.link.join(code, 'Mia'); await until(() => a.got('knock', 'Mia')); a.log.length = 0; b.link.join(code, 'Sam', pass); await until(() => a.link.up && b.link.up); assert.ok(a.got('knock', null) && !a.link.door, 'nobody is at the door any more'); await until(() => c.got('ended', 'busy')); const line = a.link.line; a.link.letIn(); assert.equal(a.link.line, line, 'a late yes changes nothing');
  ({ code, pass } = await away()); a.log.length = c.log.length = 0; c.link.join(code, 'Mia'); await until(() => a.got('knock', 'Mia')); a.link.letIn(); await until(() => c.link.up); assert.deepEqual(a.log.filter(([t]) => /left|up/.test(t)), [['left', 'lost'], ['up', false]], 'Sam is gone first, and Mia is somebody new'); assert.equal(a.link.friend, 'Mia'); assert.notEqual(a.link.pass, pass); a.link.leave();
});
test('who is known: the same friend after a page was loaded again, but nobody who comes through the door', async () => {
  const { a, b, home } = await together(), { code, pass } = b.link; assert.ok(a.got('up', false) && b.got('up', false)); b.link.line.close(); b.link.hush(); await until(() => !a.link.up); const again = home(); again.link.join(code, 'Sam', pass); await until(() => again.link.up); assert.ok(again.got('up', 'known') && a.got('up', true));
  const keep = { code, key: a.link.key, pass: a.link.pass }; again.log.length = 0; a.link.line.close(); a.link.hush(); const host = home(); host.link.open(keep); await until(() => host.link.up && again.link.up); assert.ok(host.got('up', 'known') && again.got('up', true)); host.link.leave();
});
test('once the home has loaded its page again, an old friend has a few minutes to come back without asking, and no longer', async () => {
  const { a, b, home } = await together(), { code, pass } = b.link, keep = { code, key: a.link.key, pass: a.link.pass }; b.link.line.cut = true; b.link.hush(); a.link.line.cut = true; a.link.hush(); const host = home(); host.link.open(keep); await until(() => host.link.state === 'waiting'); assert.equal(host.link.pass, pass);
  await until(() => host.link.pass === null, 6000); b.link.join(code, 'Sam', pass); await until(() => host.got('knock', 'Sam')); assert.ok(!host.link.up && !b.link.up); host.link.letIn(); await until(() => b.link.up); assert.ok(b.got('up', false)); host.link.leave();
});
test('somebody at the door who never stops talking is sent away', async () => {
  const t = town(), a = t.home(), b = t.home(); a.link.open(); await until(() => a.link.state === 'waiting'); b.link.join(a.link.code, 'Sam'); await until(() => a.got('knock', 'Sam')); const line = a.link.door.line; for (let i = 0; i < 500; i++) line.peer.say({ k: 'hello', v: VERSION, name: `Sam ${i}` }); await until(() => a.got('knock', null)); assert.ok(line.closed && !a.link.door); assert.equal(a.log.filter(([k]) => k === 'knock').length, 2); assert.equal(a.link.state, 'waiting'); a.link.leave();
});
test('a hiccup at the meeting place does not cost the room its code', async () => {
  const t = town(), a = t.home(), b = t.home(); a.link.open(); await until(() => a.link.state === 'waiting'); const { code, key } = a.link, ask = a.link.ask; let miss = 2; a.link.ask = async (what, more) => (what === 'look' && miss-- > 0 ? { status: 404 } : ask(what, more)); await until(() => miss < -1); assert.equal(a.link.code, code);
  const find = b.link.ask; miss = 1; b.link.ask = async (what, more) => (what === 'find' && miss-- > 0 ? { status: 404 } : find(what, more)); b.link.join(code, 'Sam'); await until(() => a.got('knock', 'Sam')); a.link.leave(); await until(() => b.link.state === 'off');
  const c = t.home(); c.link.open(); await until(() => c.link.state === 'waiting'); const keep = { code: c.link.code, key: c.link.key, pass: null }; c.link.hush(); const d = t.home(), look = d.link.ask; miss = 2; d.link.ask = async (what, more) => (what === 'find' && miss-- > 0 ? { status: 503 } : look(what, more)); d.link.open(keep); await until(() => d.link.state === 'waiting'); assert.equal(d.link.code, keep.code); assert.ok(key); d.link.leave();
});
test('a friend who gives up at the door is not left standing there', async () => { const t = town(), a = t.home(), b = t.home(); a.link.open(); await until(() => a.link.state === 'waiting'); b.link.join(a.link.code, 'Sam'); await until(() => a.got('knock', 'Sam')); b.link.leave(); await until(() => a.got('knock', null)); a.link.letIn(); assert.equal(a.link.state, 'waiting'); a.link.leave(); });
test('a room that nobody visits is not asked about too often, and closes by itself after three hours', async () => {
  let clock = 0, asked = 0; const serve = meeting(memory(() => clock), { now: () => clock }), link = new Link({ ask: async (what, more = {}) => { asked++; const [status, body] = await serve({ do: what, ...more }); return { ...body, status }; }, now: () => clock, rest: (ms) => { clock += ms; return new Promise((r) => setImmediate(r)); } }); open.add(link);
  await link.open(); const { code } = link; assert.ok(code); await until(() => link.state === 'off', 6000); assert.ok(clock > 3 * 3600000 && clock < 3.1 * 3600000, `${clock / 3600000} hours`); assert.ok(asked < 1500, `${asked} questions`); await rest(600); assert.equal((await serve({ do: 'find', code }))[0], 404);
});
test('if the meeting place forgets the room, both homes learn the new code', async () => {
  const { a, b, notes } = await together(), old = a.link.code; await notes.drop(`room:${old}`); await until(() => a.link.code !== old && b.link.code === a.link.code, 9000); a.link.leave();
});
test('a different version of the game is told so', async () => {
  const t = town(), a = t.home(), b = t.home(); a.link.open(); await until(() => a.link.state === 'waiting'); const make = b.link.make; b.link.make = (...x) => { const l = make(...x), say = l.say.bind(l); l.say = (m) => say(m.k === 'hello' ? { ...m, v: VERSION + 1 } : m); return l; }; b.link.join(a.link.code, 'Sam'); await until(() => b.got('ended', 'old')); assert.ok(!a.got('knock', 'Sam')); a.link.leave();
});
test('two devices in one house are noticed, so they do not squeal', () => {
  const at = (candidateType, address) => ({ candidateType, address }), v6 = '2600:1700:aa:b::4'; assert.ok(sameHouse(['192.168.1.4'], at('host', '192.168.1.9'))); assert.ok(sameHouse([''], at('prflx', '192.168.1.9'))); assert.ok(sameHouse([''], at('host', ''))); assert.ok(sameHouse([''], at('host', 'ab12.local')));
  assert.ok(sameHouse([v6], at('host', '2600:1700:aa:b::9'))); assert.ok(sameHouse(['', v6], at('srflx', '2600:1700:aa:b:ffff::9')), 'the same neighborhood, seen from outside'); assert.ok(sameHouse(['', '73.1.2.3'], at('srflx', '73.1.2.3')), 'the same front door');
  assert.ok(!sameHouse(['10.0.0.2', '73.1.2.3'], at('srflx', '98.4.5.6'))); assert.ok(!sameHouse([v6], at('host', '2601:84:cc:d::9'))); assert.ok(!sameHouse(['10.0.0.2'], at('relay', '104.30.1.1'))); assert.ok(!sameHouse([''], at('srflx', '98.4.5.6'))); assert.ok(!sameHouse([], undefined));
});
