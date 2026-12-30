// Going up and down in the air. The same rules everywhere: over the land, under the sea, and in the caves.
// Jump and you shoot up. Duck and you sink, faster the lower you duck. Do neither and you stay just where you are,
// so nobody has to keep working to stay in the air. Flapping, or holding both arms up high, also takes you up.
// Pure math, so it can be tested with node.
import { clamp } from './gestures.js';

const UP = 11, LONG = 0.42, FLAP = 0.2, HOLD = 6.5, DOWN = 11.5;      // speeds in meters a second, and how many seconds a jump or a flap keeps pushing

// p: { y, vy, lift }. did: { jump, flap } for this frame. Returns 'jump' or 'flap' when one just started.
export function rise(p, c, did, dt, { floor, roof, power = 1, alone = false, home = null }) {
  let event = null; p.lift = Math.max(0, (p.lift ?? 0) - dt);
  if (!alone && did.jump) { p.lift = Math.max(p.lift, LONG); event = 'jump'; } else if (!alone && did.flap) { p.lift = Math.max(p.lift, FLAP); event = 'flap'; }
  const duck = alone || p.lift > 0 ? 0 : c.duck;
  const want = p.lift > 0 ? UP * power : duck ? -DOWN * duck * power : !alone && c.armsUp ? HOLD * power : alone && home !== null ? clamp((home - p.y) * 0.8, -2, 2) : 0;
  p.vy += (1 - Math.exp(-dt / (want ? 0.045 : 0.13))) * (want - p.vy);
  p.vy = clamp(p.vy, -Math.max(0, p.y - floor) * 7, Math.max(0, roof - p.y) * 7);      // ease up to the edges, never slam into them
  p.y += p.vy * dt; if (p.y < floor) p.y += (floor - p.y) * Math.min(1, dt * 9); if (p.y > roof) p.y = roof;
  return { event, duck };
}
