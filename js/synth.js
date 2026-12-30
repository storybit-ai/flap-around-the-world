// Makes pretend bodies in the same format the camera tracker uses.
// Used by the tests and by ?sim=N, which plays the game with no camera attached.
const D = Math.PI / 180;

// All positions are what the camera sees. front: true = camera facing the player.
export function makeBody({ x = 0.5, y = 0.45, S = 0.17, armL = 0, armR = 0, bend = 0, lean = 0, hop = 0, leg = 0, duck = 0, front = true, aspect = 16 / 9, noise = 0, hideLegs = false } = {}) {
  const j = () => (Math.random() - 0.5) * 2 * noise;
  const lm = Array.from({ length: 33 }, () => ({ x, y, z: 0, visibility: 0.9 }));
  // Build in "player's own left is -x" space, then flip for a front camera.
  const flip = front ? -1 : 1;
  const put = (i, px, py, v = 0.95) => { lm[i] = { x: x + (flip * px) / aspect + j(), y: y + py - hop * S + (i < 25 ? duck * S : i < 27 ? duck * S * 0.4 : 0) + j(), z: 0, visibility: v }; };
  const shY = -S / 2, hipY = S / 2, sway = lean * S;
  const arm = (side, deg, sh, el, wr) => {
    const u = 0.52 * S, f = 0.5 * S, sx = side * 0.36 * S + sway;
    const ex = sx + side * u * Math.cos(deg * D), ey = shY - u * Math.sin(deg * D);
    put(sh, sx, shY); put(el, ex, ey);
    put(wr, ex + side * f * Math.cos((deg + bend) * D), ey - f * Math.sin((deg + bend) * D));
  };
  arm(-1, armL, 11, 13, 15); arm(1, armR, 12, 14, 16);
  put(0, sway * 1.2, shY - 0.55 * S);
  const v = hideLegs ? 0.05 : 0.9;
  const liftL = Math.max(0, leg) * 0.3 * S, liftR = Math.max(0, -leg) * 0.3 * S;
  put(23, -0.2 * S, hipY); put(24, 0.2 * S, hipY);
  put(25, -0.2 * S, hipY + 0.75 * S - liftL, v); put(26, 0.2 * S, hipY + 0.75 * S - liftR, v);
  put(27, -0.2 * S, hipY + 1.5 * S - liftL, v); put(28, 0.2 * S, hipY + 1.5 * S - liftR, v);
  return lm;
}

// A pretend player who does whatever the game asks for.
export function actor(i, n, t, want, front = true) {
  const at = (i + 1) / (n + 1), x = front ? 1 - at : at, k = t + i * 0.7;
  const pose = { x, S: 0.15, noise: 0.0015, front };
  if (typeof want === 'object') { const a = want.turn === 'left' ? 32 : want.turn === 'right' ? -32 : 0; return makeBody({ ...pose, armL: -a, armR: a, duck: want.crouch ? 0.07 + 0.48 * want.crouch : 0 }); }        // flying: a height and a turn at once
  const turn = Math.sin(k * 0.8) * 24;
  if (want === 'flap') { const a = 45 * Math.sin(k * 9); return makeBody({ ...pose, armL: a, armR: a }); }
  if (want === 'tuck') return makeBody({ ...pose, armL: -82, armR: -82 });
  if (want === 'run') return makeBody({ ...pose, x: x + 0.01 * Math.sin(k), armL: -60, armR: -60, bend: 70, leg: Math.sin(k * 10), lean: 0.12 * Math.sin(k * 0.9) });
  if (want === 'jump') return makeBody({ ...pose, armL: 10, armR: 10, hop: 0.55 * Math.max(0, Math.sin(k * 4)) });
  if (want === 'duck') return makeBody({ ...pose, duck: 0.5 });
  if (want === 'hand') return makeBody({ ...pose, armL: -80, armR: 75 });
  if (want === 'up') return makeBody({ ...pose, armL: 75, armR: 75 });
  if (want === 'left') return makeBody({ ...pose, armL: -32, armR: 32 });
  if (want === 'right') return makeBody({ ...pose, armL: 32, armR: -32 });
  if (want === 'still' || want === 'out') return makeBody({ ...pose });
  return makeBody({ ...pose, armL: turn, armR: -turn });
}
