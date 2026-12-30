// Turns raw body landmarks into game controls. Pure math: no camera, no DOM, so it can be tested with node.
//
// Distances are measured in "torsos" (shoulder-to-hip), so a 5-year-old and a grown-up
// make the same signal, near or far from the camera.

export const TUNE = {
  steerFull: 21,      // degrees, hand to hand, for a full-strength turn
  steerDead: 4,       // degrees of tilt that are ignored
  flapDrop: 0.5,      // how far both hands must sweep down to count as a flap (torsos)
  flapWindow: 0.55,   // ...within this many seconds
  jumpRise: 0.17,     // how far the body must rise to count as a jump (torsos)
  quickRise: 0.1,     // ...or this far, if it is rising fast. This is what makes jumps feel instant.
  quickSpeed: 1.5,    // how fast "fast" is (torsos per second)
  duckDrop: 0.2,      // how far the shoulders must sink to count as a duck (torsos)
  duckFull: 0.55,     // ...and how far for the fastest way down
  bendDead: 0.07,     // a bend this small still counts as standing tall
  bendFull: 0.55,     // how far the shoulders sink for the lowest flying (torsos)
  stepSize: 0.05,     // knee or foot lift that counts as a step (torsos)
  fastCadence: 3,     // steps per second that count as running flat out
};

const L = { sh: 11, el: 13, wr: 15, hip: 23, kn: 25, an: 27 };
const R = { sh: 12, el: 14, wr: 16, hip: 24, kn: 26, an: 28 };
const USED = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ease = (dt, tau) => 1 - Math.exp(-dt / tau);
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

// One Euro filter: steady when still, quick when moving.
class Steady {
  constructor(minCut = 1.8, beta = 5) { this.minCut = minCut; this.beta = beta; this.v = null; this.dv = 0; }
  next(x, dt) {
    if (this.v === null) { this.v = x; return x; }
    const a = (cut) => { const r = 2 * Math.PI * cut * dt; return r / (r + 1); };
    this.dv += a(1) * ((x - this.v) / dt - this.dv);
    this.v += a(this.minCut + this.beta * Math.abs(this.dv)) * (x - this.v);
    return this.v;
  }
}

export function blankControls() {
  return {
    seen: false, steer: 0, runSteer: 0, spread: 0, tuck: false, run: 0, flaps: 0, flapPower: 1, jumps: 0, hops: 0,       // jumps: every jump, for on foot. hops: only those that go above standing height, for in the air
    strokes: 0,
    duck: 0, crouch: 0, armsOut: false, armsUp: false, handUp: false, pose: null, fit: 'none',
    armL: { up: -1.2, fore: -1.2 }, armR: { up: -1.2, fore: -1.2 },   // radians: 0 is straight out, + is up
    hand: null, points: null,
  };
}

export class Body {
  constructor() { this.reset(); }

  reset() {
    this.c = blankControls();
    this.f = {};
    this.t = null; this.S = null;
    this.swap = false; this.swapVotes = 0;
    this.hist = []; this.flapReady = true; this.trough = 0;
    this.legSide = 0; this.legMean = 0; this.steps = [];
    this.bobMean = null; this.armUp = [false, false];
    this.base = null; this.lastY = null; this.air = false; this.jumpT = this.hopT = -9;
    this.homeX = null; this.tuckT = 0; this.stand = null; this.standS = null; this.quick = new Steady(4, 14); this.duckT = 0; this.foot = null; this.top = null; this.handSide = null;
  }

  // lm: 33 normalized landmarks. aspect: picture width / height.
  // mirror: true when the camera faces the players (so their left lands on screen-left).
  update(lm, t, { aspect = 16 / 9, mirror = true } = {}) {
    const c = this.c;
    const dt = this.t === null ? 1 / 30 : clamp(t - this.t, 0.004, 0.25);
    this.t = t;

    const p = [];
    for (const i of USED) {
      const q = lm[i];
      const f = (this.f[i] ??= { x: new Steady(), y: new Steady() });
      const x = (mirror ? 1 - q.x : q.x) * aspect;
      p[i] = { x: f.x.next(x, dt), y: f.y.next(q.y, dt), v: q.visibility ?? 1 };
    }

    // Seen from behind, the tracker can mix up left and right. Go by which side of the picture
    // each shoulder is on, and only switch after several frames agree.
    const raw = Math.hypot(mid(p[11], p[12]).x - mid(p[23], p[24]).x, mid(p[11], p[12]).y - mid(p[23], p[24]).y);
    this.S = this.S === null ? raw : this.S + ease(dt, 0.6) * (raw - this.S);
    const S = Math.max(this.S, 0.02);
    const gap = p[12].x - p[11].x;
    const wantSwap = gap < 0;
    if (wantSwap !== this.swap && Math.abs(gap) > 0.12 * S) this.swapVotes++; else this.swapVotes = 0;
    if (this.swapVotes > 3 || (this.jumpT === -9 && this.steps.length === 0 && this.hist.length < 2)) {
      this.swap = wantSwap; this.swapVotes = 0;
    }
    const A = this.swap ? R : L, B = this.swap ? L : R;   // A: screen-left side, B: screen-right side
    const side = (k) => ({ sh: p[k.sh], el: p[k.el], wr: p[k.wr], hip: p[k.hip], kn: p[k.kn], an: p[k.an] });
    const a = side(A), b = side(B);
    const sh = mid(a.sh, b.sh), hip = mid(a.hip, b.hip);

    c.seen = true;
    c.points = { a, b, nose: p[0], sh, hip };
    c.x = hip.x / aspect; c.S = S;

    // --- arms
    const armAngle = (from, to, out) => Math.atan2(from.y - to.y, out * (to.x - from.x));
    c.armL = { up: armAngle(a.sh, a.el, -1), fore: armAngle(a.el, a.wr, -1) };
    c.armR = { up: armAngle(b.sh, b.el, 1), fore: armAngle(b.el, b.wr, 1) };
    const hA = (a.sh.y - a.wr.y) / S, hB = (b.sh.y - b.wr.y) / S;      // hand height above shoulder
    const oA = (a.sh.x - a.wr.x) / S, oB = (b.wr.x - b.sh.x) / S;      // hand reach outward
    c.spread = clamp((oA + oB) / 2 / 0.75, 0, 1);
    c.armsOut = oA > 0.5 && oB > 0.5 && Math.abs(hA) < 0.5 && Math.abs(hB) < 0.5;
    c.armsUp = hA > 0.45 && hB > 0.45;
    c.handUp = Math.max(hA, hB) > 0.35;        // either hand, for "raise your hand"

    // --- steering in the air: tilt your wings (leaning helps too)
    const roll = Math.atan2(b.wr.y - a.wr.y, Math.max(0.01, b.wr.x - a.wr.x)) * 180 / Math.PI;
    const past = Math.sign(roll) * Math.max(0, Math.abs(roll) - TUNE.steerDead) / (TUNE.steerFull - TUNE.steerDead);
    const lean = (sh.x - hip.x) / S;
    const wantSteer = clamp(clamp(past, -1, 1) * clamp(c.spread / 0.6, 0, 1) + lean * 1.2, -1, 1);
    c.steer += ease(dt, 0.07) * (wantSteer - c.steer);

    // --- steering on foot: lean, or step to the side
    this.homeX = this.homeX === null ? hip.x : this.homeX + ease(dt, 10) * (hip.x - this.homeX);
    const off = (hip.x - this.homeX) / S;
    const stepOff = Math.sign(off) * Math.max(0, Math.abs(off) - 0.2);
    const wantRun = clamp(lean / 0.24 + stepOff / 0.7, -1, 1);
    c.runSteer += ease(dt, 0.09) * (wantRun - c.runSteer);

    // --- flap: both hands sweep down together
    this.hist.push({ t, hA, hB });
    while (this.hist.length && t - this.hist[0].t > TUNE.flapWindow) this.hist.shift();
    const h = (hA + hB) / 2;
    if (this.flapReady) {
      let topA = -9, topB = -9;
      for (const q of this.hist) { topA = Math.max(topA, q.hA); topB = Math.max(topB, q.hB); }
      const dA = topA - hA, dB = topB - hB;
      if ((dA + dB) / 2 > TUNE.flapDrop && Math.min(dA, dB) > TUNE.flapDrop * 0.55) {
        c.flaps++; c.flapPower = clamp((topA + topB) / 2 + 0.6, 0.75, 1.3);
        this.flapReady = false; this.trough = h;
      }
    } else {
      this.trough = Math.min(this.trough, h);
      if (h - this.trough > 0.28) { this.flapReady = true; this.hist = [{ t, hA, hB }]; }
    }

    // --- swim stroke: a hand reaches up high, then pulls down. Either hand, or both together.
    [hA, hB].forEach((v, i) => { if (v > 0.4) this.armUp[i] = true; else if (this.armUp[i] && v < 0) { this.armUp[i] = false; if (t - (this.strokeT ?? -9) > 0.15) { c.strokes++; this.strokeT = t; } } });

    // --- tuck: hands in by your sides
    const tucked = oA < 0.42 && oB < 0.42 && hA < -0.25 && hB < -0.25;
    this.tuckT = tucked ? this.tuckT + dt : 0;
    c.tuck = this.tuckT > 0.18;

    // --- running on the spot: knees go up and down in turn
    // Seen from the front, some people lift their knees and some kick their feet back. Use whichever moves more.
    let sway = null;
    if (Math.min(a.kn.v, b.kn.v) > 0.25) {
      const knee = (a.kn.y - b.kn.y) / S, foot = Math.min(a.an.v, b.an.v) > 0.25 ? (a.an.y - b.an.y) / S : 0;
      const d = Math.abs(knee - this.legMean) > Math.abs(foot - this.legMean) ? knee : foot;
      this.legMean += ease(dt, 1.5) * ((knee + foot) / 2 - this.legMean); sway = d - this.legMean;
      this.bobMean = null;
    } else {                       // legs out of the picture: go by the body bouncing up and down
      this.bobMean = this.bobMean === null ? hip.y : this.bobMean + ease(dt, 0.5) * (hip.y - this.bobMean);
      sway = (hip.y - this.bobMean) / S * 1.6;
    }
    const now = sway > TUNE.stepSize ? 1 : sway < -TUNE.stepSize ? -1 : 0;
    if (now && now !== this.legSide) { this.legSide = now; this.steps.push(t); }
    while (this.steps.length && t - this.steps[0] > 1.3) this.steps.shift();
    let pace = 0;
    const n = this.steps.length;
    if (n >= 2 && t - this.steps[n - 1] < 0.75) pace = (n - 1) / Math.max(0.2, this.steps[n - 1] - this.steps[0]);
    const wantPace = clamp(pace / TUNE.fastCadence, 0, 1);
    c.run += ease(dt, wantPace > c.run ? 0.08 : 0.3) * (wantPace - c.run);

    // --- jump: the whole body rises quickly
    const y = (sh.y + hip.y) / 2;
    if (this.base === null) { this.base = y; this.lastY = y; }
    const rise = (this.base - y) / S, vel = (this.lastY - y) / dt / S;
    this.lastY = y;
    if (!c.crouch) this.top = this.stand;        // standing height from before any bend
    const above = (this.top ?? null) === null || (this.top - (lm[11].y + lm[12].y) / 2) / Math.max(this.standS, 0.02) > 0.04;        // higher than standing: getting up from a bend is not a hop
    if (!this.air) {
      if (((rise > TUNE.jumpRise && vel > 0.4) || (rise > TUNE.quickRise && vel > TUNE.quickSpeed)) && t - this.jumpT > 0.5) { c.jumps++; if (above) { c.hops++; this.hopT = t; } this.air = true; this.jumpT = t; }
      else {        // while knees are bent, remember where standing was: getting up from a duck is not a jump
        this.lowT = rise < -0.08 ? (this.lowT ?? 0) + dt : 0;
        this.base += ease(dt, this.lowT === 0 ? 0.9 : Math.abs(S / (this.standS ?? S) - 1) > 0.06 ? 0.4 : this.lowT > 6 ? 1.5 : 14) * (y - this.base);
      }
    } else if (rise < 0.08) this.air = false;
    else if (t - this.jumpT > 1) { this.air = false; this.base = y; }

    // --- duck: bend your knees and the shoulders sink. How far down says how fast to go down.
    // Your standing height is learned as you stand. While you are down it hardly moves, so a long duck stays a duck.
    const tall = this.quick.next((lm[11].y + lm[12].y) / 2, dt);
    this.stand ??= tall; this.standS = this.standS === null ? S : this.standS + ease(dt, 1.5) * (S - this.standS);
    const moved = Math.abs(S / this.standS - 1), sunk = (tall - this.stand) / Math.max(this.standS, 0.02), landing = this.air || t - this.jumpT < 0.75;      // bent knees before and after a jump are not a duck
    const down = sunk > (c.duck > 0 ? TUNE.duckDrop * 0.65 : TUNE.duckDrop) && !landing;
    this.duckT = down ? this.duckT + dt : 0;
    c.duck = this.duckT > 0.05 ? clamp(0.45 + 0.55 * (sunk - TUNE.duckDrop) / (TUNE.duckFull - TUNE.duckDrop), 0.45, 1) : 0;
    // Feet that move in the picture, or a body that grows, mean someone walked: their standing height is learned again. Feet that stay put mean a bend.
    const feet = Math.min(a.an.v, b.an.v) > 0.5 && Math.max(a.an.y, b.an.y) < 1 ? Math.max(a.an.y, b.an.y) : null;
    if (feet === null) this.foot = null; else this.foot ??= feet;
    const walked = feet === null ? S / this.standS - 1 > 0.06 : Math.abs(feet - this.foot) / S > 0.14; if (feet !== null) this.foot += ease(dt, 1) * (feet - this.foot);
    const shrunk = feet === null && moved > 0.06 && !walked;        // no feet to go by: bending forward, or a step back? Give it a while
    if (!this.air && !(landing && sunk > 0)) this.stand += ease(dt, sunk < 0 ? 0.25 : walked ? 0.4 : sunk < TUNE.bendDead ? 1.6 : shrunk ? 6 : sunk < 0.14 ? (feet === null ? 60 : 120) : 600) * (tall - this.stand);
    // --- how low you are, all the way from standing tall (0) to the lowest bend (1). This is the height you fly at.
    const bent = t - this.hopT < 0.75 ? Math.min(c.crouch, 0.3) : clamp((sunk - TUNE.bendDead) / (TUNE.bendFull - TUNE.bendDead), 0, 1);
    c.crouch += ease(dt, 0.05) * (bent - c.crouch); if (c.crouch < 0.004) c.crouch = 0;

    // --- a named pose, for the copy-me puzzle
    c.pose = c.armsUp ? 'up'
      : c.spread > 0.55 && roll < -20 ? 'left'
      : c.spread > 0.55 && roll > 20 ? 'right'
      : c.armsOut && Math.abs(roll) < 12 ? 'out'
      : c.tuck ? 'down' : null;

    // --- a pointing hand for menus: whichever hand is clearly higher
    if (this.handSide === null || Math.abs(hA - hB) > 0.25) this.handSide = hA > hB ? 'a' : 'b';
    const arm = this.handSide === 'a' ? a : b, hh = this.handSide === 'a' ? hA : hB;
    c.hand = hh > -0.72
      ? { x: clamp(0.5 + (arm.wr.x - sh.x) / S / 2.3, 0, 1), y: clamp((arm.wr.y - (sh.y - 0.75 * S)) / S / 1.45, 0, 1) }
      : null;

    // --- is the whole body in the picture?
    const feetIn = Math.min(a.an.v, b.an.v) > 0.3 && Math.max(a.an.y, b.an.y) < 1;
    c.fit = S < 0.075 ? 'far' : p[0].y < 0.02 || S > 0.42 ? 'close' : feetIn ? 'ok' : 'feet';
    return c;
  }
}

// Keeps each person attached to the same character, even when they swap places or duck out for a second.
export class Crowd {
  constructor(count) { this.setCount(count); }

  setCount(n) {
    this.count = n;
    this.slots = Array.from({ length: n }, () => ({ body: new Body(), x: null, S: 0, last: -9 }));
  }

  // Says exactly who stands where: at[i] is { x, S } for seat i, or null if nobody answered.
  place(at, t) { this.slots.forEach((s, i) => { s.body.reset(); s.x = at[i]?.x ?? null; s.S = at[i]?.S ?? 0; s.last = at[i] ? t : -9; }); }

  update(poses, t, opts) {
    const aspect = opts.aspect ?? 16 / 9;
    let found = poses.map((lm) => {
      const sx = (lm[11].x + lm[12].x) / 2, sy = (lm[11].y + lm[12].y) / 2;
      const hx = (lm[23].x + lm[24].x) / 2, hy = (lm[23].y + lm[24].y) / 2;
      const S = Math.hypot((sx - hx) * aspect, sy - hy);
      const x = (opts.mirror ? 1 - (sx + hx) / 2 : (sx + hx) / 2) * aspect;
      return { lm, x, S, trust: (lm[11].visibility ?? 1) + (lm[12].visibility ?? 1) };
    }).filter((q) => q.S > 0.045 && q.trust > 0.7);

    // The tracker sometimes reports one person twice.
    found.sort((p, q) => q.S - p.S);
    found = found.filter((q, i) => !found.slice(0, i).some((p) => Math.abs(p.x - q.x) < 0.45 * p.S));

    const pairs = [];
    this.slots.forEach((s, i) => {
      if (s.x === null || t - s.last > 3) return;
      found.forEach((q, j) => pairs.push({ i, j, d: Math.abs(q.x - s.x) }));
    });
    pairs.sort((p, q) => p.d - q.d);
    const usedS = new Set(), usedF = new Set();
    const give = (i, j) => {
      const s = this.slots[i], q = found[j];
      if (t - s.last > 3) s.body.reset();
      s.x = q.x; s.S = q.S; s.last = t;
      s.body.update(q.lm, t, opts);
      usedS.add(i); usedF.add(j);
    };
    for (const { i, j, d } of pairs) {
      if (usedS.has(i) || usedF.has(j)) continue;
      if (d < Math.max(1.1, 3 * (t - this.slots[i].last)) * Math.max(this.slots[i].S, 0.1)) give(i, j);
    }
    // Newcomers take free places, left to right.
    const fresh = found.map((_, j) => j).filter((j) => !usedF.has(j)).sort((p, q) => found[p].x - found[q].x);
    for (const j of fresh) {
      const i = this.slots.findIndex((s, k) => !usedS.has(k) && (s.x === null || t - s.last > 1));
      if (i < 0) break;
      this.slots[i].body.reset(); give(i, j);
    }
    this.slots.forEach((s) => { if (t - s.last > 0.5) { s.body.c.seen = false; s.body.c.hand = null; s.body.c.run = 0; } });
    return this.slots.map((s) => s.body.c);
  }
}
