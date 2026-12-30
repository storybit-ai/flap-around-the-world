// Going up and down in the air. The same rules everywhere: over the land, under the sea, and in the caves.
// Your body is the lever: standing tall is the highest, and the lower you bend, the lower you fly. Hold a bend and you stay there.
// A jump or a flap is a little hop above that. Pure math, so it can be tested with node.
import { clamp } from './gestures.js';

const HOP = 2.6, FLAP = 1.2, FAST = 15;      // how high a jump and a flap pop you up, and the top speed up or down (meters, a second)

// Where a crouch (0 standing, 1 all the way down) puts you, and the crouch that gets you to a height.
export const heightAt = (crouch, floor, stand) => stand + (floor - stand) * crouch;
export const crouchFor = (y, floor, stand) => clamp((stand - y) / (stand - floor), 0, 1);

// p: { y, vy, lift }. did: { jump, flap } for this frame. Returns 'jump' or 'flap' when one just started, and how hard you are diving.
export function rise(p, c, did, dt, { floor, roof, stand, power = 1, alone = false, home = null }) {
  let event = null; p.lift = Math.max(0, (p.lift ?? 0) - dt);
  if (!alone && did.jump) { p.lift = 0.4; p.hop = HOP; event = 'jump'; } else if (!alone && did.flap && !(p.lift > 0 && p.hop === HOP)) { p.lift = 0.25; p.hop = FLAP; event = 'flap'; }
  const goal = clamp(alone ? home ?? p.y : heightAt(c.crouch ?? 0, floor, stand) + (p.lift > 0 ? p.hop ?? 0 : 0), floor, roof);
  const most = (alone ? 2 : FAST) * power, want = clamp((goal - p.y) * 6, -most, most);
  p.vy += (1 - Math.exp(-dt / 0.05)) * (want - p.vy);
  p.y += p.vy * dt; if (p.y < floor) p.y += (floor - p.y) * Math.min(1, dt * 9); if (p.y > roof) p.y = roof;
  return { event, duck: clamp((-p.vy - 2) / 8, 0, 1) };
}
