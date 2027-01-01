// The arithmetic of the race: the line of the road, what is on it, who is ahead, and how nobody gets left behind.
// Pure math: no picture, no page, so it can be tested with node.
import { clamp } from './gestures.js';

export const RULES = {
  speed: 21, seconds: 106,             // meters a second at Regular speed, and about how long the course lasts
  coin: 0.004, most: 20,               // each coin makes you this much faster, and how many coins count for that
  boost: 0.5, burst: 1.3,              // a ring makes you half as fast again, for this many seconds
  spread: 14,                          // the last one is never farther behind the first than this (meters)
  floor: 1.5, stand: 6.6, roof: 8.8,   // how low and how high you fly over the road
  x: 6.8,                              // how far to the side
};
export const PRIZES = [10, 8, 6, 5];
export const courseLength = (pace) => RULES.speed * pace * RULES.seconds;

// --- the road -------------------------------------------------------------------------
// [how far along, which way it heads, how steep]. Angles in radians: heading grows to the right, steep grows upward.
const KEYS = [[-0.04, 0, 0], [0, 0, 0], [0.05, 0, 0], [0.12, 0.5, 0.1], [0.2, -0.2, 0.3], [0.27, -0.45, 0.12], [0.33, -0.2, -0.5], [0.4, 0, -0.5], [0.46, 0.25, 0.04], [0.55, 1.05, 0], [0.64, 1.6, 0.12], [0.71, 1.15, 0.14], [0.8, 0.45, 0], [0.86, 0.55, -0.28], [0.92, 0.85, 0.02], [1, 0.9, 0], [1.1, 0.9, 0], [1.2, 0.9, 0]];
// A smooth line through the keys.
export function bend(u, k) {
  let i = 1; while (i < KEYS.length - 2 && u > KEYS[i + 1][0]) i++;
  const [a, b, c, d] = [KEYS[i - 1], KEYS[i], KEYS[i + 1], KEYS[Math.min(KEYS.length - 1, i + 2)]], w = c[0] - b[0], t = clamp((u - b[0]) / w, 0, 1);
  const m = (p, q) => (q[0] > p[0] ? (q[k] - p[k]) / (q[0] - p[0]) * w : 0), m0 = m(a, c), m1 = m(b, d), t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * m1;
}
export const BEFORE = 70, AFTER = 190, STEP = 2;        // road before the start and after the finish, and how often it is measured
export class Road {
  constructor(length) {
    this.length = length; this.n = Math.ceil((length + BEFORE + AFTER) / STEP); this.p = []; let x = 0, y = 0, z = 0;
    for (let i = 0; i <= this.n; i++) {
      const s = i * STEP - BEFORE, h = bend(s / length, 1), e = bend(s / length, 2), turn = (bend((s + 1) / length, 1) - bend((s - 1) / length, 1)) / 2;
      this.p.push([x, y, z, h, e, clamp(turn * 22, -0.16, 0.16)]);          // the road leans a little into its turns
      x += Math.sin(h) * Math.cos(e) * STEP; y += Math.sin(e) * STEP; z -= Math.cos(h) * Math.cos(e) * STEP;
    }
  }
  // Where the road is at s: [x, y, z, heading, steep, lean].
  at(s, out = []) { const q = clamp((s + BEFORE) / STEP, 0, this.n - 0.001), i = Math.floor(q), t = q - i, a = this.p[i], b = this.p[i + 1]; for (let k = 0; k < 6; k++) out[k] = a[k] + (b[k] - a[k]) * t; return out; }
}

// --- what is on the road ------------------------------------------------------------------
// One short scene every few seconds. Heights suit someone standing tall or bending a little; only 'low' asks for a real bend.
const BEATS = ['rows', 'pair', 'wave', 'rise', 'one', 'moons', 'rows', 'three', 'arc', 'sink', 'low', 'wave', 'both', 'moons', 'rows', 'pair', 'arc', 'one', 'rise', 'moons', 'both', 'rows', 'three', 'rows'];
export function plan(length, racers, pace, rnd = Math.random) {
  const V = RULES.speed * pace, out = [], lanes = Math.max(3, racers), wide = 10.4 / (lanes - 1), beat = (length - V * 4.5) / BEATS.length, gap = Math.max(3.4, V * 0.2);
  const add = (kind, s, x, y) => out.push({ kind, s, x: clamp(x, -RULES.x, RULES.x), y, i: out.length });
  const rows = (s, n, fn) => { for (let q = 0; q < lanes; q++) for (let i = 0; i < n; i++) { const [x, y] = fn(n > 1 ? i / (n - 1) : 0, q); add('coin', s + i * gap + (q % 2) * gap * 0.5, (q - (lanes - 1) / 2) * wide + x, y); } };
  BEATS.forEach((kind, b) => {
    const s = V * 3 + b * beat, side = rnd() < 0.5 ? -1 : 1;
    if (kind === 'rows') rows(s, 4, () => [0, 5.8]);
    if (kind === 'wave') rows(s, 5, (u) => [Math.sin(u * 6.3) * 1.3 * side, 5.1 + Math.cos(u * 6.3) * 1.1]);
    if (kind === 'rise') rows(s, 5, (u) => [0, 3.5 + u * 3]);
    if (kind === 'sink') rows(s, 5, (u) => [0, 6.4 - u * 2.8]);
    if (kind === 'arc') for (let i = 0; i < 10; i++) { const u = i / 9; add('coin', s + u * beat * 0.85, Math.sin(u * 9.4) * 4.6 * side, 5.3 + Math.cos(u * 6.3) * 0.9); add('coin', s + u * beat * 0.85, -Math.sin(u * 9.4) * 4.6 * side, 5.3 - Math.cos(u * 6.3) * 0.9); }
    if (kind === 'pair') { rows(s, 2, () => [0, 5.7]); add('boost', s + beat * 0.62, -4, 5.6); add('boost', s + beat * 0.62, 4, 5.6); }
    if (kind === 'one') { rows(s, 3, () => [0, 5.8]); add('boost', s + beat * 0.7, side * 2.2, 5.8); }
    if (kind === 'three') { for (const x of [-4.8, 0, 4.8]) add('boost', s + beat * 0.3, x, 5.4); rows(s + beat * 0.5, 3, () => [0, 5.4]); }
    if (kind === 'low') { rows(s, 4, (u) => [0, 5.4 - u * 1.8]); add('boost', s + beat * 0.7, -3.6, 3.3); add('boost', s + beat * 0.7, 3.6, 3.3); }
    if (kind === 'both') { add('boost', s + beat * 0.45, side * 4, 6.2); add('boost', s + beat * 0.45, -side * 4, 4); rows(s + beat * 0.55, 3, () => [0, 5]); }
    if (kind === 'moons') { for (let i = 0; i < 3; i++) add('moon', s + beat * (0.1 + i * 0.3), (i % 2 ? -side : side) * (2.4 + rnd() * 1.6), 4.4 + rnd() * 1.6); for (let i = 0; i < 9; i++) { const u = i / 8; add('coin', s + beat * 0.06 + u * beat * 0.72, -Math.cos(u * Math.PI * 2.1) * 4 * side, 5.3); } }
  });
  return out.sort((a, b) => a.s - b.s);
}

// --- racing -------------------------------------------------------------------------------
export const racer = (i, s = 0) => ({ i, s, v: 0, x: 0, y: RULES.stand, vx: 0, vy: 0, coins: 0, boosts: 0, boost: 0, slow: 0, mood: 0, place: i + 1, done: false });

// How fast someone goes, as a share of the usual speed. `mid` is the middle of the group: being ahead of it holds you back a
// little and being behind it helps you along, gently while you are close and more firmly farther out.
export function speedOf(r, mid) {
  const off = clamp(r.s - mid, -40, 40), far = Math.max(0, Math.abs(off) - 4.5) * Math.sign(off);
  const zoom = r.boost > 0 ? RULES.boost * Math.min(1, r.boost / 0.4) : 0;
  return Math.max(0.35, (1 + Math.min(r.coins, RULES.most) * RULES.coin + zoom + (r.mood || 0) - off * 0.004 - far * 0.022) * (r.slow > 0 ? 0.72 : 1));
}
// A ring lasts a little longer for whoever is farther back, so there is always a way past.
export const burstFor = (place) => RULES.burst + (place - 1) * 0.28;
// Moves everybody along. `slope` is the extra speed everyone gets, on the big drop. Somebody who is `led` races in another house: their
// own game moves them, but they still count for the middle of the group and for who is in front.
export function advance(rs, dt, { pace = 1, slope = 0 } = {}) {
  if (!(dt > 0) || !rs.length) return; const V = RULES.speed * pace, mid = rs.reduce((n, r) => n + r.s, 0) / rs.length;
  for (const r of rs) {
    if (r.led) continue; const want = V * (speedOf(r, mid) + slope); r.v += (1 - Math.exp(-dt / (want > r.v ? 0.16 : 0.45))) * (want - r.v); r.s += r.v * dt;
    r.boost = Math.max(0, r.boost - dt); r.slow = Math.max(0, r.slow - dt);
  }
  const lead = Math.max(...rs.map((r) => r.s)); for (const r of rs) if (!r.led && r.s < lead - RULES.spread) r.s = lead - RULES.spread;      // the last one is towed along
}
// Who is first, second, third. Two who are neck and neck keep their places until one is clearly ahead, so the numbers never flicker.
export function placing(rs, clear = 1.1) {
  const order = [...rs].sort((a, b) => a.place - b.place); let moved = false;
  for (let pass = 0; pass < order.length; pass++) for (let k = 0; k + 1 < order.length; k++) { const a = order[k], b = order[k + 1]; if (!a.done && !b.done && b.s - a.s > clear) { order[k] = b; order[k + 1] = a; moved = true; } }
  order.forEach((r, k) => { r.place = k + 1; }); return moved;
}
// Two friends in the same spot slide apart, softly.
export function elbows(rs, dt) {
  for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
    const a = rs[i], b = rs[j], dx = b.x - a.x, near = 2.9 - Math.abs(dx); if (near <= 0 || Math.abs(a.s - b.s) > 2.6 || Math.abs(a.y - b.y) > 2) continue;
    const push = (Math.abs(dx) < 0.01 ? 1 : Math.sign(dx)) * near * Math.min(0.5, dt * 5), side = (r, other, way) => { if (!r.led) r.x = clamp(r.x + way * push * (other.led ? 2 : 1), -RULES.x, RULES.x); }; side(a, b, -1); side(b, a, 1);
  }
}
// Computer flyers keep the one real player company: they ease off when they are ahead and hurry when they are behind.
export const friendly = (r, player, t) => clamp((player.s - 1.2 - r.s) * 0.012, -0.09, 0.05) + Math.sin(t * 0.5 + r.i * 2.4) * 0.035;
export const rivalsFor = (players) => (players === 1 ? 2 : 0);

// A kind word for everyone at the end: first place, then whatever each of the others did best.
export function praise(rs) {
  const out = {}, best = (key) => [...rs].filter((r) => !(r.i in out) && r[key] > 0 && r[key] === Math.max(...rs.map((q) => q[key]))).sort((a, b) => a.place - b.place)[0];
  out[rs.find((r) => r.place === 1).i] = 'winner'; for (const key of ['coins', 'boosts']) { const r = best(key); if (r) out[r.i] = key; }
  for (const r of rs) out[r.i] ??= 'wings'; return out;
}
