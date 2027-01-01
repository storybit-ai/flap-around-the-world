// What two homes need to agree on to play together: codes, names, colors, and the messages they send each other.
// Nothing from the other home is trusted: every message is checked and tidied here before the game sees any of it.
// Pure: no picture, no page, no connection, so it can be tested with node.
import { clamp } from './gestures.js';

export const VERSION = 1;           // goes up when two different versions of the game could no longer play together
export const ROOM_FOR = 4;          // flyers in one game, both homes together

// --- codes. (The same letters as in api/room.mjs, which checks them again.) ---------------------
export const LETTERS = 'CDFGHJKMNPQRTVWXY234679', SIZE = 6;
export const tidyCode = (s) => [...String(s ?? '').toUpperCase()].filter((c) => LETTERS.includes(c)).slice(0, SIZE).join('');
export const prettyCode = (c) => (c.length > 3 ? `${c.slice(0, 3)} ${c.slice(3)}` : c);
export const codeIn = (address) => { const m = /#(?:.*&)?join=([^&]*)/i.exec(String(address ?? '')), c = m && tidyCode(m[1]); return c && c.length === SIZE ? c : null; };        // the code in a link somebody sent

// --- names and colors -----------------------------------------------------------------------
export const LONG = 14;
export function tidyName(s, other = 'Friend') {
  const plain = String(s ?? '').slice(0, 200).normalize('NFC').replace(/[^\p{L}\p{M}\p{N} .'-]/gu, '').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim();
  return [...plain].slice(0, LONG).join('').trim() || other;
}
// Colors for a friend, and the bird that goes with each: the six everybody can pick, then a few more in case those are taken.
export const COLORS = [
  { bird: 'Robin', main: '#f2692a', dark: '#b8430f', wing: ['#ffb380', '#f2692a', '#c23a2e'] }, { bird: 'Hummingbird', main: '#8a55d8', dark: '#5c2fa3', wing: ['#cbaaf5', '#8a55d8', '#4f6fe0'] }, { bird: 'Parrot', main: '#2fb86a', dark: '#12824a', wing: ['#a8e05f', '#2fb86a', '#118a8f'] },
  { bird: 'Bluebird', main: '#2f7fe8', dark: '#174fa3', wing: ['#8cc6ff', '#2f7fe8', '#2346b8'] }, { bird: 'Flamingo', main: '#f0408c', dark: '#b51e68', wing: ['#ff8fc0', '#f0408c', '#a53cc0'] }, { bird: 'Canary', main: '#ffb51f', dark: '#d98200', wing: ['#ffe27a', '#ffc42e', '#ff9f1c'] },
  { bird: 'Kingfisher', main: '#23b8c9', dark: '#0f7f8f', wing: ['#9beaf0', '#23b8c9', '#1a7fb0'] }, { bird: 'Cardinal', main: '#d6362f', dark: '#93201c', wing: ['#ff9a8a', '#d6362f', '#8f1f4a'] }, { bird: 'Sparrow', main: '#8a5a3a', dark: '#5f3a22', wing: ['#d9ab82', '#8a5a3a', '#5f3a22'] }, { bird: 'Parakeet', main: '#9fd130', dark: '#6a921a', wing: ['#dcf58a', '#9fd130', '#5f9a2a'] },
];
const BIRDS = COLORS.map((c) => c.bird), HEX = /^#[0-9a-f]{6}$/i, hex = (c, other) => (typeof c === 'string' && HEX.test(c) ? c.toLowerCase() : other);
export function tidyFlyer(p) { const spare = COLORS[0]; return { name: tidyName(p?.name), main: hex(p?.main, spare.main), dark: hex(p?.dark, spare.dark), wing: [0, 1, 2].map((k) => hex(p?.wing?.[k], spare.wing[k])), skin: hex(p?.skin, '#e2a67a') }; }
export const tidyCrew = (list) => (Array.isArray(list) ? list.slice(0, ROOM_FOR).map(tidyFlyer) : []);
// Would two colors be mixed up from across the room? Mostly that is about the hue, unless one of them is much paler or darker.
const parts = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo; return { hue: d < 0.06 ? null : ((hi === r ? (g - b) / d : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360, light: 0.3 * r + 0.59 * g + 0.11 * b }; };
export function alike(a, b) { const p = parts(a), q = parts(b), far = Math.abs(p.light - q.light); if (p.hue === null || q.hue === null) return p.hue === q.hue && far < 0.3; const turn = Math.abs(((p.hue - q.hue + 540) % 360) - 180); return turn < 17 && far < 0.24; }
// Everybody in one game: first the home that made the room, then the friend's. Whoever made the room keeps their colors. Both homes
// work this out for themselves, and get the same answer.
export function everybody(first, second) {
  const a = first.slice(0, ROOM_FOR), b = second.slice(0, ROOM_FOR - a.length), all = [...a];
  for (const p of b) { const used = [...all, ...b.filter((q) => q !== p)], free = COLORS.find((c) => !used.some((q) => alike(q.main, c.main))); all.push(a.some((q) => alike(q.main, p.main)) && free ? { ...p, main: free.main, dark: free.dark, wing: free.wing, name: BIRDS.includes(p.name) ? free.bird : p.name } : p); }
  return all;
}
// "Sam", "Sam and Mia", "Sam, Mia and Leo"
export const names = (people, other = 'your friend') => { const n = people.map((p) => p.name); return n.length > 2 ? `${n.slice(0, -1).join(', ')} and ${n.at(-1)}` : n.join(' and ') || other; };

// --- messages -------------------------------------------------------------------------------
const whole = (v, lo, hi, other = lo) => (Number.isInteger(v) && v >= lo && v <= hi ? v : other), num = (v, lo, hi, other = 0) => (Number.isFinite(v) ? clamp(v, lo, hi) : other), one = (v, list, other = list[0]) => (list.includes(v) ? v : other);
const token = (v) => (typeof v === 'string' && /^[\w-]{8,64}$/.test(v) ? v : null), coins = (list) => (Array.isArray(list) ? list.slice(0, ROOM_FOR).map((n) => whole(n, 0, 99999, 0)) : []);
const WAYS = ['trip', 'race', 'games'], GAMES = /^[a-zA-Z]{2,12}$/;
const KINDS = {
  hello: (m) => ({ v: whole(m.v, 0, 1e6), name: tidyName(m.name), pass: token(m.pass) }),        // a friend at the door
  in: (m) => ({ pass: token(m.pass) }), no: (m) => ({ why: one(m.why, ['no', 'busy', 'old']) }), bye: () => ({}),
  crew: (m) => ({ people: tidyCrew(m.people), nick: tidyName(m.nick, ''), n: whole(m.n, 1, ROOM_FOR), at: one(m.at, ['setup', 'map', 'play', 'done']), mic: m.mic === true, cam: m.cam === true, near: m.near === true }),        // who is there, and what they are doing
  room: (m) => ({ code: tidyCode(m.code) }), lock: (m) => ({ run: whole(m.run, 0, 1e9), i: whole(m.i, 0, 20) }),        // the room has a new code; a question has been answered
  turn: (m) => ({ who: whole(m.who, 0, 1) }), aim: (m, places) => ({ key: places.includes(m.key) ? m.key : null }),
  pick: (m, places) => (WAYS.includes(m.what) && (m.what !== 'trip' || places.includes(m.key)) ? { what: m.what, key: m.what === 'trip' ? m.key : null } : null),
  go: (m, places) => {
    const at = KINDS.pick(m, places), crews = Array.isArray(m.crews) ? m.crews.slice(0, 2).map(tidyCrew) : []; if (!at || crews.length !== 2 || !crews[0].length || !crews[1].length || crews[0].length + crews[1].length > ROOM_FOR) return null;
    return { ...at, run: whole(m.run, 1, 1e9), seed: whole(m.seed, 0, 1e9), pace: one(m.pace, [0.72, 1, 1.35]), level: whole(m.level, 0, 9), games: Array.isArray(m.games) ? m.games.slice(0, 8).filter((g) => typeof g === 'string' && GAMES.test(g) && !(g in {})) : [], crews };
  },
  built: (m) => ({ run: whole(m.run, 0, 1e9) }), hold: (m) => ({ on: m.on === true }), map: (m) => ({ run: whole(m.run, 0, 1e9) }),
  coins: (m) => ({ run: whole(m.run, 0, 1e9), coins: coins(m.coins), done: m.done === true }),        // what the other home has collected, and whether that is the final count
  home: (m) => ({ run: whole(m.run, 0, 1e9), i: whole(m.i, 0, ROOM_FOR - 1), time: num(m.time, 0, 1e13), coins: whole(m.coins, 0, 99999, 0), boosts: whole(m.boosts, 0, 999, 0) }),        // over the finish line
};
// Reads one message. Anything odd comes out as null, or as something harmless.
export function read(text, places = []) {
  if (typeof text !== 'string' || text.length > 12000) return null; let m; try { m = JSON.parse(text); } catch { return null; }
  if (!m || typeof m !== 'object' || typeof m.k !== 'string' || !Object.hasOwn(KINDS, m.k)) return null; const out = KINDS[m.k](m, places); return out && { k: m.k, ...out };
}
// Who won the race: by the time each one crossed the line. Both homes have the same times, so both get the same order.
export const photo = (rows) => [...rows].sort((a, b) => a.time - b.time || a.lane - b.lane).map((r) => r.lane);
// Whoever has the most coins: a list, because there can be a tie.
export const richest = (list) => { const top = Math.max(...list); return top > 0 ? list.map((n, i) => (n === top ? i : -1)).filter((i) => i >= 0) : []; };
