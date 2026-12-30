// The numbers behind New York: where the rooftops and the gaps are, and the line you fly down the skyscraper.
// Pure math, so it can be tested with node.
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Rooftops for one leg: a row of buildings with a gap to jump between each. The last one is the skyscraper.
export function roofPlan(leg, r) {
  const n = Math.max(3, Math.round(leg.len / 54)), gaps = Array.from({ length: n - 1 }, () => 6.6 + r() * 1.6), share = (leg.len - gaps.reduce((a, b) => a + b, 0)) / n, list = [];
  let at = leg.from;
  for (let i = 0; i < n; i++) {
    const last = i === n - 1, to = last ? leg.to + 3 : at + share + (r() - 0.5) * 7;
    list.push({ i, from: i ? at : leg.from - 45, to, top: leg.roofs + (last ? 4 : i ? Math.round((r() - 0.5) * 7) : 0), last }); at = to + (gaps[i] ?? 0);
  }
  return list;
}
// How high the running surface is. It changes only across a gap, so a roof is always level underfoot.
export function roofTop(list, D) {
  for (let i = 0; i < list.length; i++) { const a = list[i], b = list[i + 1]; if (D <= a.to || !b) return a.top; if (D < b.from) return a.top + (b.top - a.top) * smooth(a.to, b.from, D); }
}
export const gapAt = (list, D) => { for (let i = 0; i < list.length - 1; i++) if (D > list[i].to && D < list[i + 1].from) return { i, from: list[i].to, to: list[i + 1].from }; return null; };
export const nextGap = (list, D) => { for (let i = 0; i < list.length - 1; i++) if (D <= list[i].to) return { i, from: list[i].to, to: list[i + 1].from }; return null; };

// Over the edge, down the face of the building, then a wide pull-up at the street and a climb.
// D: how far along the trip. B: how high. tilt: which way is forward (0 is level, minus a quarter turn is straight down).
const STEP = 0.25, DOWN = 1.5, UP = 0.42;
export function plungePath(from, top, low = 1.5) {
  const run = (fall) => {
    const parts = [[2.5, 0], [8 * DOWN, -1 / 8], [fall, 0], [22 * (DOWN + UP), 1 / 22], [4, 0], [30 * UP, -1 / 30]], pts = [{ D: from, B: top, tilt: 0 }]; let D = from, B = top, tilt = 0, bottom = 0;
    for (const [len, bend] of parts) { const n = Math.max(1, Math.round(len / STEP)), ds = len / n; for (let i = 0; i < n; i++) { tilt += bend * ds; D += Math.cos(tilt) * ds; B += Math.sin(tilt) * ds; pts.push({ D, B, tilt, ds }); if (tilt < 0) bottom = pts.length; } }
    return pts;
  };
  let fall = top - 40, pts; for (let i = 0; i < 8; i++) { pts = run(fall); fall += Math.min(...pts.map((p) => p.B)) - low; }
  let s = 0; for (const p of pts) { s += p.ds ?? 0; p.s = s; }
  const length = s, end = pts.at(-1);
  const at = (q) => { q = Math.min(length, Math.max(0, q)); let a = 0, b = pts.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (pts[m].s <= q) a = m; else b = m; } const k = (q - pts[a].s) / (pts[b].s - pts[a].s || 1), mix = (n) => pts[a][n] + (pts[b][n] - pts[a][n]) * k; return { D: mix('D'), B: mix('B'), tilt: mix('tilt') }; };
  return { length, at, from, to: end.D, rest: end.B, pull: 2.5 + 8 * DOWN + fall };        // pull: where the pull-up starts
}

// A waterfall: how far out from the edge the water is after it has fallen this many meters. The way down stays just outside it.
export const spout = (fall) => Math.min(7, 2.6 * Math.sqrt(Math.max(0, fall))) + 0.05 * Math.max(0, fall);
