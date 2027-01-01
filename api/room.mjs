// The meeting place. Two homes that want to play together each leave one note here, and after that they talk to each other
// directly: no picture, sound, name or game move ever comes through this file. Notes are thrown away within minutes.
//
//   open    a home makes a room and gets a code to share, and a secret key that only it has
//   find    a friend asks whether a code is real
//   knock   the friend leaves the first half of a connection
//   look    the home asks if anybody has knocked (this also keeps the room open)
//   answer  the home leaves the other half for that friend
//   heard   the friend asks for it
//   close   the home shuts the room
//
// On the website this runs as a Vercel function. At home and in the tests, server.mjs runs the same code.
import { createHash, randomInt, randomUUID } from 'node:crypto';

export const LETTERS = 'CDFGHJKMNPQRTVWXY234679';      // no vowels, so codes never spell anything, and nothing that looks like something else
export const SIZE = 6, OPEN = 600, SLOT = 20, KEEP = 90, MOST = 16000;      // seconds a room stays open, a knock holds the door, and a note is kept; and the longest note
const EACH = 40, ALL = 400;      // how many times a day the relay is given out: to one address, and in all
const STUN = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
const hash = (s) => createHash('sha256').update(String(s)).digest('hex');
const isNote = (s) => typeof s === 'string' && s.startsWith('v=0') && s.length <= MOST;
const isId = (s) => typeof s === 'string' && /^[\w-]{8,64}$/.test(s);
export const clean = (code) => { const c = String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === SIZE && [...c].every((q) => LETTERS.includes(q)) ? c : null; };

// notes: somewhere to keep things for a little while, with get(key), set(key, value, seconds) and drop(key).
// Every note is only ever written by one side, so the two homes cannot overwrite each other.
export function meeting(notes, { now = () => Date.now(), relay = null } = {}) {
  // A relay can cost its owner money, so it is only given out so many times a day. who: the address that asks.
  const ice = async (who) => {
    if (!relay) return STUN; const day = Math.floor(now() / 864e5), one = `relay:${day}:${hash(who)}`, all = `relay:${day}`, a = (await notes.get(one)) ?? 0, b = (await notes.get(all)) ?? 0; if (a >= EACH || b >= ALL) return STUN;
    const got = await relay().catch(() => null); if (!got) return STUN; await notes.set(one, a + 1, 86400); await notes.set(all, b + 1, 86400); return got;
  };
  const mine = async (q) => { const code = clean(q.code), room = code && await notes.get(`room:${code}`, true); return room && typeof q.key === 'string' && room.lock === hash(q.key) ? { code, room } : null; };
  const ways = {
    async open(q, who) {
      for (let tries = 0; tries < 5; tries++) {
        const code = Array.from({ length: SIZE }, () => LETTERS[randomInt(LETTERS.length)]).join(''); if (await notes.get(`room:${code}`)) continue;
        const key = randomUUID(); await notes.set(`room:${code}`, { lock: hash(key), at: now() }, OPEN); return [200, { code, key, ice: await ice(who) }];
      }
      return [503, { why: 'full' }];
    },
    async find(q, who) { const code = clean(q.code); return code && await notes.get(`room:${code}`, true) ? [200, { ice: await ice(who) }] : [404, { why: 'none' }]; },
    async knock(q) {
      const code = clean(q.code); if (!isNote(q.offer)) return [400, { why: 'note' }]; if (!code || !(await notes.get(`room:${code}`, true))) return [404, { why: 'none' }];
      const before = await notes.get(`knock:${code}`); if (before && now() - before.at < SLOT * 1000 && !(await notes.get(`answer:${code}:${before.id}`))) return [409, { why: 'busy' }];
      const id = randomUUID(); await notes.set(`knock:${code}`, { id, offer: q.offer, at: now() }, KEEP); return [200, { id }];
    },
    async look(q) {
      const at = await mine(q); if (!at) return [404, { why: 'none' }];
      if (now() - at.room.at > OPEN * 300) await notes.set(`room:${at.code}`, { ...at.room, at: now() }, OPEN);        // kept open, without writing it down again every time
      const k = await notes.get(`knock:${at.code}`);
      return [200, { knock: k && k.id !== q.last && now() - k.at < KEEP * 1000 ? { id: k.id, offer: k.offer } : null }];
    },
    async answer(q) {
      const at = await mine(q); if (!at) return [404, { why: 'none' }]; if (!isId(q.id) || !(q.busy === true || isNote(q.answer))) return [400, { why: 'note' }];
      await notes.set(`answer:${at.code}:${q.id}`, q.busy === true ? { busy: true } : { answer: q.answer }, KEEP); return [200, {}];
    },
    async heard(q) { const code = clean(q.code), a = code && isId(q.id) && await notes.get(`answer:${code}:${q.id}`); return [200, a ? (a.busy ? { busy: true } : { answer: a.answer }) : {}]; },
    async close(q) { const at = await mine(q); if (at) { await notes.drop(`room:${at.code}`); await notes.drop(`knock:${at.code}`); } return [200, {}]; },
  };
  return async (q, who = '') => (q && typeof q === 'object' && Object.hasOwn(ways, q.do) ? ways[q.do](q, who) : [400, { why: 'what' }]);
}

// --- where the notes are kept ------------------------------------------------------------
// In this program's own memory: enough at home, where one program does everything.
export function memory(now = () => Date.now()) {
  const all = new Map(), sweep = () => { for (const [k, e] of all) if (e.till < now()) all.delete(k); };
  return { get: async (k) => { const e = all.get(k); return e && e.till >= now() ? e.value : null; }, set: async (k, value, seconds) => { if (all.size > 500) sweep(); all.set(k, { value, till: now() + seconds * 1000 }); }, drop: async (k) => { all.delete(k); } };
}
// On the website, two visits can land on two different computers, so the notes go in the cache that they share. Each note also
// carries its own end time, and this computer's memory helps out when the cache has not caught up yet. must: when nobody can say
// whether there is such a note, because the cache is out of order, that is an error, and not the same as "no".
export function shared(cache, near = memory(), now = () => Date.now()) {
  const name = (k) => hash(`flap-room:${k}`), fresh = (e) => (e && e.till >= now() ? e : null), put = async (k, e, ttl) => { try { await cache.set(name(k), e, { ttl }); } catch { /* this computer still remembers */ } };
  return {
    async get(k, must = false) {
      let down = false; const far = fresh(await (async () => cache.get(name(k)))().catch(() => { down = true; return null; })), here = fresh(await near.get(k)); if (must && down && !here) throw new Error('the notes cannot be read'); return (far && here ? (far.made >= here.made ? far : here) : far ?? here)?.value ?? null;
    },
    async set(k, value, seconds) { const e = { value, made: now(), till: now() + seconds * 1000 }; await near.set(k, e, seconds); await put(k, e, seconds); },
    async drop(k) { const e = { value: null, made: now(), till: now() + 30000 }; await near.set(k, e, 30); await put(k, e, 30); },
  };
}
const near = memory();
const theirs = () => globalThis[Symbol.for('@vercel/request-context')]?.get?.()?.cache ?? null;        // the same place Vercel's own getCache() looks

// Some networks (mostly phones on cell data) will not connect two homes directly. If the website's owner has set up a Cloudflare
// relay and given its two values to Vercel, the connection can go through that instead. What it carries stays locked either way.
export async function relay(env = process.env, ask = fetch) {
  if (!env.TURN_KEY_ID || !env.TURN_KEY_SECRET) return null;
  const r = await ask(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(env.TURN_KEY_ID)}/credentials/generate-ice-servers`, { method: 'POST', headers: { authorization: `Bearer ${env.TURN_KEY_SECRET}`, 'content-type': 'application/json' }, body: JSON.stringify({ ttl: 14400 }), signal: AbortSignal.timeout(4000) });
  const got = r.ok ? await r.json() : null; return Array.isArray(got?.iceServers) && got.iceServers.length ? got.iceServers : null;
}

const headers = { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*' };        // any page may ask: the game on your own computer meets friends here too
export async function POST(request) {
  const text = await request.text(); if (text.length > MOST + 1000) return new Response('{"why":"long"}', { status: 413, headers });
  let q; try { q = JSON.parse(text); } catch { return new Response('{"why":"what"}', { status: 400, headers }); }
  const cache = theirs(), who = request.headers.get('x-real-ip') ?? '', serve = meeting(cache ? shared(cache, near) : near, { relay: process.env.TURN_KEY_ID && process.env.TURN_KEY_SECRET ? relay : null });
  const [status, body] = await serve(q, who).catch(() => [503, { why: 'later' }]);
  return new Response(JSON.stringify(body), { status, headers });
}
