// The numbers behind the Swiss Alps: how the mountain goes down, where the ramps are, the line you fly off each one, and what is on the piste.
// Pure math, so it can be tested with node. The models are in alps.js.
//
// Two lines run down the mountain. `ground` is the snow. `way` is where the travellers go: along the snow, up the ramps, and through the air
// after them. A jump cannot go wrong: the way through the air is a curve drawn from the lip of the ramp to the landing, and it meets the snow there.
import { clamp } from './gestures.js';

const mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };

// Everything is [leg, meters into it, ...].
// How steep the snow is: meters down for each meter along.
const STEEP = [[0, 0, 0], [0, 24, 0], [0, 62, 0.3], [0, 150, 0.3], [0, 182, 0.17], [0, 210, 0.3], [0, 262, 0.4], [0, 325, 0.34], [0, 362, 0.2], [0, 405, 0.24], [0, 440, 0.34], [1, 30, 0.38], [1, 200, 0.3], [1, 350, 0.3],
  [2, 60, 0.21], [2, 130, 0.27], [2, 190, 0.17], [2, 320, 0.2], [2, 400, 0.27], [2, 440, 0.3], [2, 470, 0.38], [2, 525, 0.3], [2, 548, 0.24], [2, 590, 0.32], [3, 40, 0.36], [3, 170, 0.3], [3, 285, 0], [3, 400, 0]];
// The ramps: where the lip is, where you come down, how long and high the ramp is, and how deep the drop under you.
const RAMPS = [{ lip: [0, 247], land: [0, 325], long: 15, high: 3.7, dip: 8 }, { lip: [0, 470], land: [1, 350], long: 18, high: 4.6, dip: 46, wide: 130 }, { lip: [2, 450], land: [2, 527], long: 15, high: 3.7, dip: 9 }, { lip: [2, 590], land: [3, 288], long: 18, high: 4.6, dip: 16, wide: 110 }];
const PIPE = [2, 208, 2, 308], CAVE = [2, 332, 2, 398];
// The lie of the land to the left and right of the piste: [leg, at, left, right, how far out it starts, how rough]. Above zero it rises, below zero it falls away.
const SIDES = [[0, -60, -0.75, -0.95, 13, 2], [0, 60, -0.6, -0.95, 11, 3], [0, 170, 0.5, -0.8, 11, 9], [0, 340, 0.75, -0.55, 11, 12], [0, 450, 0.8, 0.25, 12, 12], [1, 90, 1.25, 1.05, 34, 20], [1, 250, 1.1, 1.2, 32, 18], [1, 345, 0.42, 0.5, 12, 7],
  [2, 100, 0.24, 0.3, 11, 4], [2, 330, 0.4, 0.42, 14, 4], [2, 430, 0.3, 0.3, 12, 4], [2, 590, 0.35, 0.25, 12, 5], [3, 120, 0.7, 0.55, 34, 10], [3, 260, 0.5, 0.5, 52, 6], [3, 460, 0.5, 0.5, 52, 6]];

// A smooth line, `long` meters of it, from height a (sloping by sa) to height b (sloping by sb).
const curve = (q, long, a, sa, b, sb) => { const t = q / long, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * long * sa + (3 * t2 - 2 * t3) * b + (t3 - t2) * long * sb; };
const STEP = 0.5, BEFORE = 80, AFTER = 330;
export class Hill {
  constructor(legs) {
    const at = ([leg, m]) => legs[leg].from + m, total = legs.at(-1).to; this.total = total;
    this.jumps = RAMPS.map((q, i) => ({ ...q, i, lip: at(q.lip), land: at(q.land), wide: q.wide ?? 34 })); this.pipe = { from: at(PIPE), to: at(PIPE.slice(2)) }; this.cave = { from: at(CAVE), to: at(CAVE.slice(2)) };
    this.sides = SIDES.map(([leg, m, ...rest]) => [at([leg, m]), ...rest]);
    const steep = STEEP.map(([leg, m, s]) => [at([leg, m]), s]), n = Math.round((total + BEFORE + AFTER) / STEP) + 1, table = () => new Float64Array(n), D = (i) => i * STEP - BEFORE;
    const snow = (d) => { let a = steep[0], b = a; for (const k of steep) { if (k[0] <= d) { a = k; b = k; } else { b = k; break; } } return a === b ? a[1] : mix(a[1], b[1], smooth(a[0], b[0], d)); };
    // The snow, added up from the bottom, where the village is at height 0.
    const main = table(); for (let i = n - 2; i >= 0; i--) main[i] = main[i + 1] + snow(D(i) + STEP / 2) * STEP;
    this.main = main; this.over = table(); this.under = table(); this.tilt = table(); this.view = table();
    const high = (d) => this.read(main, d), fall = (d) => (high(d + 0.5) - high(d - 0.5));
    for (const j of this.jumps) Object.assign(j, { y0: high(j.lip) + j.high, s0: fall(j.lip) + 2 * j.high / j.long, y1: high(j.land), s1: fall(j.land), span: j.land - j.lip });
    for (const j of this.jumps) { j.arc = j.span > 120 ? 80 : 0; j.mid = (j.y1 - j.y0 - j.arc * j.s0 / 2) / (j.span - j.arc / 2); }        // up and over at first (`arc`, on the long ones), then a steady line down to the landing
    for (let i = 0; i < n; i++) {
      const d = D(i); let way = main[i], ground = main[i];
      for (const j of this.jumps) {
        if (d > j.lip - j.long && d <= j.lip) way += j.high * ((d - j.lip + j.long) / j.long) ** 2;
        if (d > j.lip && d < j.land) {
          const q = d - j.lip; way = q < j.arc ? j.y0 + q * j.s0 + q * q * (j.mid - j.s0) / (2 * j.arc) : curve(q - j.arc, j.span - j.arc, j.y0 + j.arc * (j.s0 + j.mid) / 2, j.mid, j.y1, j.s1);
          ground -= j.dip * smooth(0, Math.min(40, j.span * 0.4), d - j.lip) * (1 - smooth(-j.wide, -6, d - j.land));
        }
      }
      this.over[i] = way; this.under[i] = Math.max(0, ground);        // never lower than the village: the ground is painted as a wet shore down there
    }
    // Which way is forward. On the snow it follows the slope exactly; in the air everyone tips a little less.
    const turn = (i) => Math.atan((this.over[Math.min(n - 1, i + 1)] - this.over[Math.max(0, i - 1)]) / (2 * STEP));
    for (let i = 0; i < n; i++) { let k = 1; for (const j of this.jumps) k = Math.min(k, 1 - 0.45 * smooth(j.lip, j.lip + 14, D(i)) * (1 - smooth(j.land - 20, j.land - 2, D(i)))); this.tilt[i] = turn(i) * k; }
    // The camera looks along the average of the slope behind and ahead, so a ramp or a bump never throws it about.
    const sum = new Float64Array(n + 1); for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + turn(i); const back = 32, front = 76; for (let i = 0; i < n; i++) { const a = Math.max(0, i - back), b = Math.min(n, i + front); this.view[i] = (sum[b] - sum[a]) / (b - a); }
    const soft = this.view.slice(); for (let i = 0; i < n; i++) { let s = 0; for (let q = -24; q <= 24; q += 4) s += soft[clamp(i + q, 0, n - 1)]; this.view[i] = clamp(s / 13, -0.45, 0); }
  }
  read(list, d) { const q = clamp((d + BEFORE) / STEP, 0, list.length - 1.001), i = Math.floor(q); return mix(list[i], list[i + 1], q - i); }
  way(d) { return this.read(this.over, d); }
  lean(d) { return this.read(this.tilt, d); }                     // how far the travellers are tipped (below zero is downhill)
  gaze(d) { return this.read(this.view, d); }                     // the same for the camera
  slope(d) { return (this.way(d + 0.5) - this.way(d - 0.5)); }
  // The jump you are in the air from, if any. `leg` lines go on being a flight all by themselves.
  jumpAt(d) { return this.jumps.find((j) => d >= j.lip && d < j.land) ?? null; }
  // The half-pipe: how high the snow curls up beside you.
  wall(x, d) {
    const { from, to } = this.pipe; if (d <= from || d >= to) return 0; const a = Math.abs(x);
    return smooth(from, from + 22, d) * (1 - smooth(to - 20, to, d)) * 3.3 * (a < 8.6 ? (Math.max(0, a - 1.8) / 6.8) ** 2 : 1 - smooth(12, 19, a));
  }
  wallSlope(x, d) { return (this.wall(x + 0.1, d) - this.wall(x - 0.1, d)) / 0.2; }
  lie(d) { const s = this.sides; let i = 0; while (i < s.length - 2 && s[i + 1][0] <= d) i++; const k = smooth(s[i][0], s[i + 1][0], d); return s[i].slice(1).map((v, q) => mix(v, s[i + 1][q + 1], k)); }
  // How high the snow is anywhere on the mountain. The piste itself is smooth.
  ground(x, d) {
    const [left, right, start, rough] = this.lie(d), a = Math.max(0, Math.abs(x) - start), k = x < 0 ? left : right, wild = smooth(0, 26, a);
    const side = k > 0 ? k * 62 * (1 - Math.exp(-a / 62)) * smooth(-4, 16, a) : k * a * smooth(-6, 42, a), ribs = 1 - Math.abs(noise(x * 0.035 + 7, d * 0.03) * 2 - 1);
    return Math.max(-0.2, this.read(this.under, d) + this.wall(x, d) + side + wild * rough * (ribs * ribs * 1.3 + noise(x * 0.09, d * 0.085 + 40) * 0.5 - 0.5) + (noise(x * 0.3, d * 0.3) - 0.3) * 0.5 * smooth(9, 14, Math.abs(x)));
  }
  // The lift runs beside the piste, crosses over the valley, and goes on down through the trees on the other side.
  cable(d) { let s = 0; for (let q = -36; q <= 36; q += 12) s += this.read(this.main, d + q); return { x: 25 - 47 * smooth(560, 790, d), y: s / 7 + 15 + 8 * smooth(520, 640, d) * (1 - smooth(700, 820, d)) }; }
}

// Coming down at the end of a jump: gently, and always on the snow by the time you get there, however high you were.
export function settle(p, near, v, dt) {
  const down = -(p.y - 1.55) / Math.max(0.3, near / Math.max(4, v)) * 1.5; p.vy += (1 - Math.exp(-dt / 0.1)) * (down - p.vy);
  p.y = Math.max(1.55, p.y + p.vy * dt); if (p.y === 1.55) p.vy = Math.max(p.vy, 0);
}

// Things in the way on the snow. `h` is how high you have to hop to clear them (nobody hops over a tree).
export const SNAGS = { pine: { w: 1.7, h: 99 }, boulder: { w: 2.5, h: 1.45 }, snowman: { w: 1.7, h: 99 } };

// Everything along the way. `y` is how high above the way it is. `coins(D, how many, gap, line, spread)` gives everybody their own row.
export function planSlope(hill, legs, n, r, pace, add, coins, cue) {
  const [top, valley, woods, home] = legs, apart = n > 3 ? 3.6 : 4, tight = n > 2 ? 1 : 2.4, side = r() < 0.5 ? -1 : 1;
  const row = (leg, m, count, gap, x) => coins(leg.from + m, count, gap, (u) => [x(u), 1.4], apart), gem = (leg, m, x, y = 1.6) => add(leg.from + m, 'gem', { x, y });
  const snag = (leg, m, x, style) => add(leg.from + m, 'block', { x, y: 0, style, v: Math.floor(r() * 3), turn: r() * 6, ...SNAGS[style] });
  const log = (leg, m) => { add(leg.from + m, 'hurdle', { x: 0, y: 0, w: 15, style: 'snowlog' }); coins(leg.from + m - 4.5, 3, 4, (u) => [0, 1.5 + Math.sin(u * Math.PI) * 2.1], apart); };
  const duck = (leg, m) => { cue(leg.from + m - 24 * pace, 'duck', 'Duck!'); add(leg.from + m, 'beam', { x: 0, y: 0, v: Math.floor(r() * 3) }); coins(leg.from + m - 4, 3, 4, () => [0, 0.9], apart); };
  const gates = (leg, m, count, way) => { for (let i = 0; i < count; i++) add(leg.from + m + i * 17, 'gate', { x: way * (i % 2 ? -1 : 1) * tight * 0.8, y: 0, w: 4.4 + (n - 1) * apart, v: i % 2 }); coins(leg.from + m - 8, count * 4, 4.25, (u, i) => [way * Math.cos((i - 2) / 4 * Math.PI) * tight * 0.8, 1.4], apart); };
  // Up off a ramp: coins climb with you, dip in the middle, and come down again before the landing.
  const flight = (j) => {
    cue(j.lip - 25 * pace, 'out', 'Big jump! Arms out!'); add(j.lip, 'kicker', { x: 0, y: 0, jump: j.i }); add(j.lip - j.long, 'cheer', { x: 0, y: 0, v: j.i });
    if (j.span < 120) { coins(j.lip + 9, 9, 4.4, (u) => [0, 4.2 + Math.sin(u * Math.PI) * 2.4], apart); add(j.lip + 33, 'gem', { x: side * (n > 1 ? 6.4 : 3), y: 6 }); }
  };
  hill.jumps.forEach(flight);

  // 1. Down from the top station, through the red and blue gates, and over the first big ramp.
  row(top, 26, 5, 4, () => 0); cue(top.from + 44, 'tilt', 'Lean left and right to carve!'); gates(top, 74, 5, side);
  cue(top.from + 170 - 10 * pace, 'duck', 'Bend low to go fast!'); row(top, 176, 7, 5, (u) => Math.sin(u * 3) * tight * side); gem(top, 216, side * 4);
  snag(top, 356, side * 4.2, 'boulder'); snag(top, 372, -side * 3.6, 'boulder'); row(top, 344, 6, 4, () => -side * (n > 2 ? 0.6 : 1.6)); log(top, 396); gem(top, 410, -side * 4); row(top, 424, 5, 4.4, () => 0);
  // 2. Off the edge, and across the valley between needles of rock.
  const air = (leg, m, count, gap, fn, spread = apart + 0.6) => coins(leg.from + m, count, gap, fn, spread), crag = (leg, m, x, size, high = 14) => add(leg.from + m, 'pillar', { x, y: 0, r: size, h: high, style: 'crag', v: Math.floor(r() * 4), drop: true });
  air(valley, 14, 8, 4.6, (u) => [0, 6 + Math.sin(u * 3.1) * 3.4]); crag(valley, 74, -side * 6.4, 2.2); air(valley, 58, 7, 5, () => [side * 3.4, 8.2], n > 3 ? 1.9 : n > 2 ? 2.3 : 3); crag(valley, 98, side * 15, 3, 22);
  cue(valley.from + 108, 'duck', 'Bend low, then stand up tall!'); air(valley, 118, 8, 4.4, (u) => [-side, 3.4 + u * 6.2]); add(valley.from + 158, 'gem', { x: -side, y: 9.8 });
  cue(valley.from + 178, 'duck', 'Bend down low!'); add(valley.from + 208, 'arch', { x: 0, y: 0, w: 8.8, h: 6.4, style: 'crag' }); air(valley, 190, 7, 4.8, () => [0, 3.1]);
  crag(valley, 252, side * 6.6, 2.1); air(valley, 236, 7, 5, () => [-side * 3.2, 8], n > 3 ? 1.9 : n > 2 ? 2.3 : 3); air(valley, 282, 6, 4.6, (u) => [0, 8.4 - u * 3]);
  // 3. The forest: weave, hop and duck, up the sides of the half-pipe, through the ice cave, and over the barn.
  row(woods, 18, 5, 4, (u) => Math.sin(u * 3) * tight); const lane = n > 3 ? 7.6 : n > 2 ? 6.6 : 3.4;
  [[34, 1], [52, -1], [70, 1], [88, -1]].forEach(([m, k]) => { snag(woods, m, k * side * lane, 'pine'); if (n < 3) snag(woods, m + 5, k * side * (lane + 3.4), 'pine'); }); snag(woods, 61, 0, n > 1 ? 'boulder' : 'snowman');
  row(woods, 40, 4, 4, () => -side * (n > 2 ? 0.8 : 1.4)); row(woods, 68, 5, 4.4, (u) => side * (n > 2 ? 0.8 : 1.4) * (1 - 2 * u)); log(woods, 112); duck(woods, 146); log(woods, 176); gem(woods, 190, side * 4);
  cue(hill.pipe.from - 4, 'tilt', 'Ride up the sides!'); for (let i = 0; i < 17; i++) for (let q = 0; q < n; q++) { const d = hill.pipe.from + 14 + i * 4.6, x = clamp((q - (n - 1) / 2) * Math.min(apart, 12 / Math.max(1, n - 1)) * 0.9 + Math.sin(i * 0.52) * (n > 2 ? 2 : 4.6), -6.8, 6.8); add(d + (q % 2) * 1.6, 'coin', { x, y: 1.4 + hill.wall(x, d), owner: q }); }
  for (const k of [-1, 1]) add(hill.pipe.from + 50 + k * 13, 'gem', { x: k * 6.6, y: 1.6 + hill.wall(6.6, hill.pipe.from + 50) });
  row(woods, 338, 6, 4.4, (u) => Math.sin(u * 5) * tight * 0.8); duck(woods, 378); row(woods, 402, 4, 4, () => 0); gem(woods, 420, -side * 3);
  snag(woods, 546, side * 4, 'snowman'); row(woods, 540, 7, 4.6, (u) => -side * Math.sin(u * 3) * tight * 0.7);
  // 4. The last ramp, and a long glide down over the village to the chest.
  air(home, 16, 8, 4.6, (u) => [0, 6 + Math.sin(u * 3.1) * 3.4]); air(home, 66, 8, 4.8, (u) => [Math.sin(u * 5) * (n > 2 ? 0.8 : 3), 7.8 + Math.sin(u * 6) * 1.4]);
  cue(home.from + 104, 'duck', 'Bend down to go down!'); air(home, 116, 8, 4.4, (u) => [side, 9.8 - u * 6.6]); add(home.from + 156, 'gem', { x: side, y: 3.2 }); air(home, 172, 8, 4.4, (u) => [-side, 3.6 + u * 5.6]); add(home.from + 214, 'gem', { x: side * 5, y: 8.4 });
  air(home, 224, 8, 4.8, (u) => [Math.sin(u * 5) * (n > 2 ? 0.8 : 3), 8]); cue(home.from + 268, 'duck', 'Bend down low!'); air(home, 282, 8, 4.6, () => [0, 3]); air(home, 330, 7, 4.6, (u) => [0, 4 + u * 4]);
}
// Coins never sit inside a tree: they move over to the open side of it.
export function clearCoins(list) {
  const trees = list.filter((e) => e.kind === 'block'); for (const c of list) if (c.kind === 'coin') for (const e of trees) if (Math.abs(e.D - c.D) < 2.5 && Math.abs(e.x - c.x) < e.w / 2 + 0.9) c.x = e.x - (Math.sign(e.x) || 1) * (e.w / 2 + 1);
}
