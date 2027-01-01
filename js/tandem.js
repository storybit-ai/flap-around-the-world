// Keeping two games side by side. Each home moves its own flyers and tells the other about them many times a second. News takes a
// moment to arrive, so a far-away flyer is drawn where they must be by now, and the two worlds keep nudging each other into step.
// Nobody is in charge: if one home stumbles, or is gone for a while, the other just carries on.
// Pure math: no picture, no page, no connection, so it can be tested with node.
import { clamp, blankControls } from './gestures.js';

const r2 = (n) => Math.round((Number.isFinite(n) ? n : 0) * 100) / 100, num = (v, lo, hi) => (Number.isFinite(v) ? clamp(v, lo, hi) : 0), count = (v) => Math.floor(num(v, 0, 1e7));
export const QUIET = 1200, RATE = 40;      // milliseconds without news before somebody counts as gone, and between two reports
const word = (list, i, other) => (Number.isInteger(i) ? list[i] : null) ?? other;
const STATES = ['ready', 'play', 'cliff', 'dive', 'surface', 'done'], LAPS = ['ready', 'count', 'race', 'home', 'podium'];

// --- their clock and ours -----------------------------------------------------------------------
// "What time is it there?" The quickest answers are the most exact, so those count.
export class Clock {
  constructor() { this.list = []; this.off = 0; this.trip = 60; this.known = false; }
  heard(sent, theirs, now) {
    const trip = now - sent; if (!(trip >= 0 && trip < 4000) || !Number.isFinite(theirs)) return;
    this.list = [...this.list.filter((q) => now - q.at < 20000), { trip, off: theirs - sent - trip / 2, at: now }].slice(-14); const best = this.list.reduce((a, b) => (b.trip < a.trip ? b : a)); this.off = best.off; this.trip = best.trip; this.known = true;
  }
  ours(theirs) { return theirs - this.off; }        // a moment on their clock, on ours
  shared(now, host) { return Math.round(host ? now : now + this.off); }        // both homes give a moment the same number: the time in the home that made the room
}

// --- reports: one short list of numbers for each flyer -----------------------------------------
const moves = (c) => [(c.seen ? 1 : 0) | (c.armsOut ? 2 : 0) | (c.tuck ? 4 : 0), r2(c.armL?.up), r2(c.armL?.fore), r2(c.armR?.up), r2(c.armR?.fore), r2(c.crouch), r2(c.duck), c.flaps | 0, c.jumps | 0, c.hops | 0, c.strokes | 0];
const unmoves = (a) => ({ ...blankControls(), seen: !!(a[0] & 1), armsOut: !!(a[0] & 2), tuck: !!(a[0] & 4), armL: { up: num(a[1], -7, 7), fore: num(a[2], -7, 7) }, armR: { up: num(a[3], -7, 7), fore: num(a[4], -7, 7) }, crouch: num(a[5], 0, 1), duck: num(a[6], 0, 1), flaps: count(a[7]), jumps: count(a[8]), hops: count(a[9]), strokes: count(a[10]) });
// On a trip. `c` is what the player's body is doing.
export const packFlyer = (p, c) => [r2(p.x), r2(p.y), r2(p.vx), r2(p.vy), r2(p.ahead), r2(p.dive), r2(p.air), r2(p.swim), r2(p.bump), p.coins | 0, ...moves(c)];
const unpackFlyer = (a) => ({ x: num(a[0], -12, 12), y: num(a[1], -6, 40), vx: num(a[2], -20, 20), vy: num(a[3], -40, 40), ahead: num(a[4], -4, 4), dive: num(a[5], 0, 1), air: num(a[6], 0, 40), swim: num(a[7], 0, 1), bump: num(a[8], 0, 1), coins: count(a[9]), c: unmoves(a.slice(10)) });
// In the race.
export const packRacer = (r, c) => [r2(r.s), r2(r.v), r2(r.x), r2(r.y), r2(r.vx), r2(r.vy), r2(r.dive), r2(r.boost), r2(r.slow), r2(r.wob), r.coins | 0, r.boosts | 0, ...moves(c)];
const unpackRacer = (a) => ({ s: num(a[0], -100, 1e4), v: num(a[1], 0, 90), x: num(a[2], -12, 12), y: num(a[3], -2, 20), vx: num(a[4], -20, 20), vy: num(a[5], -40, 40), dive: num(a[6], 0, 1), boost: num(a[7], 0, 5), slow: num(a[8], 0, 2), wob: num(a[9], 0, 2), coins: count(a[10]), boosts: count(a[11]), c: unmoves(a.slice(12)) });
// How far along everybody is.
export const packTrip = (t) => [t.leg, STATES.indexOf(t.state), r2(t.d), r2(t.v), t.falling ? r2(t.went) : -1];
export const packLap = (r) => [LAPS.indexOf(r.state), r2(r.clock)];

export function readReport(text) {
  if (typeof text !== 'string' || text.length > 3000) return null; let m; try { m = JSON.parse(text); } catch { return null; }
  if (!m || typeof m !== 'object') return null; if (m.k === 'p' && Number.isFinite(m.t)) return { k: 'p', t: m.t }; if (m.k === 'q' && Number.isFinite(m.t) && Number.isFinite(m.r)) return { k: 'q', t: m.t, r: m.r };
  if (!(m.k === 't' || m.k === 'r') || !Number.isInteger(m.n) || !Number.isFinite(m.t) || !Array.isArray(m.w) || !Array.isArray(m.p) || m.p.length > 4 || !m.p.every(Array.isArray)) return null;
  const w = m.k === 't' ? { leg: clamp(count(m.w[0]), 0, 50), state: word(STATES, m.w[1], 'play'), d: num(m.w[2], 0, 1e5), v: num(m.w[3], 0, 60), went: num(m.w[4], -1, 1e5) } : { state: word(LAPS, m.w[0], 'race'), clock: num(m.w[1], 0, 1e4) };
  return { k: m.k, n: m.n, t: m.t, w, p: m.p.map(m.k === 't' ? unpackFlyer : unpackRacer) };
}

// --- the other home, as this game sees it ---------------------------------------------------------
export class Side {
  // n: which game this is. many: how many flyers they have. clock: see above.
  constructor(n, many, clock, now = () => performance.now()) { Object.assign(this, { n, many, clock, now, last: null, at: -1e9, sent: -1e9, built: false, here: false }); }
  hear(m) { if (m.n !== this.n || (this.last && m.t <= this.last.t)) return; const now = this.now(); this.last = m; this.at = now; this.when = this.clock.known ? clamp(this.clock.ours(m.t), now - 600, now) : now - 50; }
  get quiet() { return !this.last || this.now() - this.at > QUIET; }
  get age() { return clamp((this.now() - this.when) / 1000, 0, 0.35); }        // how long ago that was, in seconds
  // Flyer i of theirs as they are right now, or null if there is no news.
  far(i) {
    const q = this.quiet ? null : this.last.p[i]; if (!q) return null; const a = this.age, b = Math.min(a, 0.2);
    return { ...q, x: q.x + q.vx * b, y: q.air === 0 ? q.y : q.y + q.vy * b, s: q.s === undefined ? undefined : q.s + q.v * a, bump: Math.max(0, q.bump - a) };
  }
  // What their bodies are doing, one for each flyer, just like the camera's own answers.
  moves() { return Array.from({ length: this.many }, (_, i) => (this.quiet ? null : this.last.p[i]?.c) ?? blankControls()); }
  // How far along they are by now.
  pulse() { if (this.quiet) return null; const w = this.last.w, a = this.age; return w.clock !== undefined ? { ...w, clock: w.clock + a } : w.state === 'play' ? { ...w, d: w.went >= 0 ? w.d : w.d + w.v * a, went: w.went >= 0 ? w.went + w.v * a : -1 } : w; }
  // Is it time to send another report?
  due() { const now = this.now(); if (now - this.sent < RATE - 4) return false; this.sent = now; return true; }
}

// How many extra meters to go this time, to stay beside the other home. gap: how far ahead of us they are. Each side does half of the
// work, nobody ever goes backward, and a home that was asleep for a while hurries by itself: the other one does not wait.
export function catchUp(gap, v, dt) { if (!(dt > 0) || !Number.isFinite(gap) || gap < -25) return 0; return clamp(gap * (1 - Math.exp(-dt / 0.7)) * 0.6, -0.35 * v * dt, (gap > 60 ? 1.8 : 0.6) * Math.max(v, 6) * dt); }
// The same for the clock before a race: extra seconds.
export const keepTime = (gap, dt) => (dt > 0 && Number.isFinite(gap) ? clamp(gap * (1 - Math.exp(-dt / 0.35)) * 0.6, -0.6 * dt, 2 * dt) : 0);
