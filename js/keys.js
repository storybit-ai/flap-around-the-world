// Keyboard stand-in, for trying the game without a camera. Player 1: arrows and space. Player 2: W A S D and Q.
import { blankControls } from './gestures.js';
const MAPS = [
  { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', jump: 'Space' },
  { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', jump: 'KeyQ' },
];
export class Keys {
  constructor() {
    this.held = new Set(); this.c = MAPS.map(() => ({ ...blankControls(), seen: true, usedAt: -99, beat: 0 })); this.t = 0;
    addEventListener('keydown', (e) => {
      if (/^(INPUT|SELECT)$/.test(e.target.tagName)) return;
      MAPS.forEach((m, i) => { if (Object.values(m).includes(e.code)) { this.c[i].usedAt = this.t; if (e.code.startsWith('Arrow') || (e.code === 'Space' && e.target.tagName !== 'BUTTON')) e.preventDefault(); }
        if (!e.repeat && (e.code === m.up || e.code === m.jump)) { this.c[i].flaps++; this.c[i].strokes++; this.c[i].beat = 0.28; } if (!e.repeat && e.code === m.jump) { this.c[i].jumps++; this.c[i].hops++; } });
      this.held.add(e.code);
    });
    addEventListener('keyup', (e) => this.held.delete(e.code)); addEventListener('blur', () => this.held.clear());
  }
  update(dt) {
    this.t += dt;
    this.c.forEach((c, i) => {
      const m = MAPS[i], on = (k) => (this.held.has(m[k]) ? 1 : 0), ease = 1 - Math.exp(-dt / 0.12);
      c.steer += (on('right') - on('left') - c.steer) * ease; c.runSteer = c.steer; c.tuck = !!on('down'); c.duck = on('down'); c.crouch = Math.min(1, Math.max(0, c.crouch + (on('down') * 1.6 - on('up') * 2.4) * dt)); c.run += (on('up') - c.run) * ease; c.beat = Math.max(0, c.beat - dt);
      c.armsOut = true; c.pose = on('up') ? 'up' : c.steer < -0.6 ? 'left' : c.steer > 0.6 ? 'right' : 'out';
      const lift = c.beat ? -0.9 + c.beat * 5 : 0.08, a = c.tuck ? -1.35 : null;
      c.armL = { up: a ?? lift + c.steer * 0.5, fore: a ?? lift + c.steer * 0.5 }; c.armR = { up: a ?? lift - c.steer * 0.5, fore: a ?? lift - c.steer * 0.5 };
      if (c.run > 0.3) { c.armL = { up: -1.1, fore: 0.2 }; c.armR = { up: -1.1, fore: 0.2 }; }
      if (this.t - c.usedAt < 0.05) c.seen = true;
    });
  }
}
