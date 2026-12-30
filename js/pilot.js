// Works out which body belongs to which person. The camera sees people but does not know their names, so the game
// calls a name and watches for a raised hand. Pure math: no camera, no page, so it can be tested with node.
const EARLY = 0.8, HOLD = 0.45, LATE = 20;      // seconds: ignore hands left up from before; how long to hold; when to stop waiting

// Seats run left to right the way people stand in the picture, so you can find yourself on the screen.
// xs[i]: where the person in seat i is standing now (null if nobody can see them). Gives the old seat number for each new
// seat. People who can't be seen keep their seats, and two people who are almost level are left alone.
export function leftToRight(xs, near = 0) {
  const seats = xs.map((x, i) => i).filter((i) => xs[i] !== null && xs[i] !== undefined), line = [...seats];
  for (let pass = 0; pass < line.length; pass++) for (let k = 0; k + 1 < line.length; k++) if (xs[line[k]] - xs[line[k + 1]] > near) [line[k], line[k + 1]] = [line[k + 1], line[k]];
  const out = xs.map((x, i) => i); seats.forEach((seat, k) => { out[seat] = line[k]; }); return out;
}

// Finds the tallest person in the picture, who gets to choose where to go. It settles on someone and stays with them,
// unless somebody clearly taller turns up or they leave.
export class Tallest {
  constructor() { this.size = []; this.gone = []; this.at = -1; }
  pick(dt, people) {
    people.forEach((c, i) => {
      if (c.seen && c.S) { this.size[i] = this.gone[i] === 0 && this.size[i] ? this.size[i] + (1 - Math.exp(-dt / 0.8)) * (c.S - this.size[i]) : c.S; this.gone[i] = 0; }
      else { this.gone[i] = (this.gone[i] ?? 9) + dt; if (this.gone[i] > 2) this.size[i] = 0; }
    });
    const best = people.reduce((b, c, i) => ((this.size[i] ?? 0) > (this.size[b] ?? 0) ? i : b), 0);
    if (!this.size[best]) this.at = -1; else if (this.at < 0 || !this.size[this.at] || this.size[best] > this.size[this.at] * 1.12) this.at = best;
    return this.at;
  }
}

// Waits for one person to raise a hand. `taken`: people who already answered to another name.
export class Claim {
  constructor(taken = []) { this.taken = taken; this.t = this.around = 0; this.held = []; }
  pick(dt, people) {         // gives the number of the person who answered, or -1
    this.t += dt;
    const free = people.map((c, i) => ({ c, i })).filter((e) => e.c.seen && !this.taken.includes(e.i)), near = (p, q) => q.c.S - p.c.S;
    people.forEach((c, i) => { this.held[i] = !(c.seen && c.handUp) ? Math.max(0, (this.held[i] ?? 0) - dt * 2) : this.t > EARLY ? (this.held[i] ?? 0) + dt : 0; });
    if (free.length) this.around += dt;
    const up = free.filter((e) => this.held[e.i] > HOLD).sort((p, q) => (Math.abs(this.held[p.i] - this.held[q.i]) > 0.25 ? this.held[q.i] - this.held[p.i] : near(p, q)));
    return (up[0] ?? (this.around > LATE ? free.sort(near)[0] : null))?.i ?? -1;
  }
}

// Follows that one person through a solo flight and ignores everybody else.
export class Pilot {
  constructor(at) { this.at = at; this.gone = 0; this.lost = false; this.x = null; this.up = []; }
  pick(dt, people) {
    const me = people[this.at];
    people.forEach((c, i) => { this.up[i] = c.seen && c.handUp ? (this.up[i] ?? 0) + dt : 0; });
    if (me?.seen) { this.gone = 0; this.x = me.x ?? this.x; this.S = me.S; } else {
      // Out of sight. They may come back as a "new" person, so look where they were, then for a raised hand, then for anyone at all.
      this.gone += dt;
      const seen = people.map((c, i) => ({ c, i })).filter((e) => e.c.seen);
      const back = this.gone > 0.4 && this.x !== null ? seen.filter((e) => Math.abs((e.c.x ?? 9) - this.x) < 0.7 * (this.S ?? 0.15)).sort((p, q) => Math.abs(p.c.x - this.x) - Math.abs(q.c.x - this.x))[0] : null;
      const next = back ?? (this.gone > 0.6 ? seen.find((e) => this.up[e.i] > 0.4) : null) ?? (this.gone > 8 ? seen.sort((p, q) => q.c.S - p.c.S)[0] : null);
      if (next) { this.at = next.i; this.gone = 0; this.x = next.c.x; }
    }
    this.lost = this.gone > 1.2;
    return people[this.at] ?? people[0];
  }
}
