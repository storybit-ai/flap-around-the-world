// The solo bonus round: one player flies through a cave, around rock pillars: left, right, over and under. How far can you go?
import * as THREE from 'three';
import { plain } from './power.js';
import { skyLight, SUNLIGHT } from './sky.js';
import { P, bake, group, Flyer } from './models.js';
import { clamp } from './gestures.js';
import { rise } from './flight.js';
import { shared, surface, KINDS, noise3, mix, smooth } from './surfaces.js';

const LOOK = { name: 'Cave', sky: { top: '#5a4a86', low: '#ffb98a', sun: '#ffe9b0' }, peaks: '#6d5296', water: '#4a3f9f', legs: [{ colors: ['#5b4a96'], ground: 'land' }], mood: { shade: [1.0, 0.98, 1.05], shine: [1.04, 1.0, 0.96], color: 1.12, contrast: 0.42 } };
const ROOF = 14, REACH = 6.5, HEARTS = 3, EVERY = 30, FIRST = 48, SEE = 150, LONG = 3.4;
export const CAVE_TOP = ROOF - 0.7;        // how high standing up tall flies you in here
// Each stretch of cave has its own rock and crystals.
const ROCKS = [{ rock: ['#9a6a4c', '#b98560', '#7d533c'], wall: '#b07a60', gem: '#35e0e8' }, { rock: ['#7f78a8', '#a29bcb', '#625b8a'], wall: '#8d84bb', gem: '#ff6ad0' }, { rock: ['#5f8f86', '#83b5a8', '#47706a'], wall: '#6ba39a', gem: '#ffd23f' }, { rock: ['#b0604e', '#d58468', '#8a4638'], wall: '#bf7264', gem: '#7dff8a' }];
const rock = surface(), crystal = new THREE.ConeGeometry(1, 1, 6).toNonIndexed(), star = new THREE.OctahedronGeometry(0.8, 0); crystal.computeVertexNormals();
const glows = new Map(), glow = (c) => { if (!glows.has(c)) glows.set(c, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.9, roughness: 0.15 })); return glows.get(c); };
const keep = new Set([crystal, star]);

// One stretch of cave wall: a lumpy tube seen from inside, with a flatter floor.
function wall(n, tone) {
  const A = 40, Z = 12, at = (i, j) => {
    const a = i % A / A * Math.PI * 2, z = -(n * EVERY + j / Z * EVERY), s = Math.sin(a), c = Math.cos(a);
    const big = noise3(c * 2 + 9, s * 2 + 9, z * 0.09) - 0.5, small = noise3(c * 6 + 30, s * 6 + 30, z * 0.32) - 0.5, r = 1 + big * 0.3 + small * 0.16;
    return [c * 14.5 * r, Math.max(7 + s * 11.5 * r, -0.6 + small * 1.6), z + n * EVERY];
  };
  const pos = [], col = [], surf = [], base = new THREE.Color(tone);
  for (let j = 0; j < Z; j++) for (let i = 0; i < A; i++) {
    const p = at(i, j), q = at(i + 1, j), r = at(i, j + 1), s = at(i + 1, j + 1);
    for (const v of [p, q, r, q, s, r]) { pos.push(...v); const k = mix(0.6, 1.1, smooth(-1, 14, v[1])) * (0.85 + 0.3 * noise3(v[0] * 0.4, v[1] * 0.4, (v[2] - n * EVERY) * 0.4)); col.push(base.r * k, base.g * k, base.b * k); surf.push(...KINDS.rock); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('surf', new THREE.Float32BufferAttribute(surf, 4)); g.computeVertexNormals();
  return new THREE.Mesh(g, rock);
}

// The way through each set of rocks: anywhere inside x0..x1, y0..y1. Off to infinity means that side is open.
export function opening(kind, i, r = Math.random) {
  const hard = Math.min(1, i / 22), far = 60, side = r() < 0.5 ? -1 : 1;
  if (kind === 'left') return { x0: -far, x1: mix(-0.2, -1.8, hard), y0: -far, y1: far };
  if (kind === 'right') return { x0: mix(0.2, 1.8, hard), x1: far, y0: -far, y1: far };
  if (kind === 'over') return { x0: -far, x1: far, y0: mix(6.2, 8.4, hard), y1: far };
  if (kind === 'under') return { x0: -far, x1: far, y0: -far, y1: mix(7.2, 5.4, hard) };
  const w = mix(7.4, 5.2, hard), h = mix(8, 5.6, hard), cx = side * r() * (REACH + 0.7 - w / 2), cy = mix(h / 2 + 1, ROOF + 0.5 - h / 2, r());
  return { x0: cx - w / 2, x1: cx + w / 2, y0: cy - h / 2, y1: cy + h / 2 };
}

export class Tunnels {
  constructor(player, { pace = 1, lively = 1, emit = () => {}, renderer } = {}) {
    this.country = LOOK; this.rush = 0; this.sunAt = null;
    this.zip = lively * clamp(0.3 + 0.7 * pace, 0.75, 1.25); this.punch = this.kick = this.tilt = this.lean = 0;       // a gentler helping of the trip's camera moves
    Object.assign(this, { pace, emit, d: 0, v: 0, t: 0, score: 0, hearts: HEARTS, state: 'ready', y: 6, vy: 0, x: 0, vx: 0, bump: 0, dive: 0, lift: 0, flaps: 0, jumps: 0, next: 0, part: -1, gates: [], parts: [], stars: [], kinds: [] });
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 900); const air = new THREE.Color('#80597c'); this.scene.background = air; this.scene.fog = new THREE.Fog(air, 34, SEE - 12);
    this.scene.add(new THREE.HemisphereLight('#fff1e0', '#b99ad6', 2.1)); if (renderer && !plain.on) { this.scene.environment = skyLight(renderer, LOOK); this.scene.environmentIntensity = 0.7; }
    const sun = new THREE.DirectionalLight('#ffe2b8', 1.5); sun.position.copy(SUNLIGHT).multiplyScalar(60);
    const fill = new THREE.DirectionalLight('#fff3e2', 1.7); fill.position.set(10, 20, 40); this.scene.add(sun, fill); this.camera.layers.enable(1);
    this.track = new THREE.Group(); this.scene.add(this.track);
    this.fig = new Flyer(player); this.fig.g.scale.setScalar(1.12); this.scene.add(this.fig.g); this.fill(); this.place(1);
  }
  kind() {        // the first four show each move once; after that, openings on both sides at once join in
    if (this.next < 4) { if (!this.next) this.kinds = ['left', 'over', 'right', 'under']; return this.kinds[this.next]; }
    const pick = Math.random() < Math.min(0.6, 0.2 + this.next * 0.03) ? 'hole' : ['left', 'over', 'right', 'under'].filter((k) => k !== this.last)[Math.floor(Math.random() * 3)]; return pick;
  }
  fill() {
    while (this.part * EVERY < this.d + SEE) {
      const n = this.part++, look = ROCKS[Math.floor(Math.max(0, n) / 5) % ROCKS.length], o = new THREE.Group(); o.add(wall(n, look.wall)); o.position.z = -n * EVERY;
      for (let k = 0; k < 4; k++) {         // crystals growing out of the walls
        const a = [0.12, 0.88, -0.05, 1.05][k] * Math.PI + (Math.random() - 0.5) * 0.3, x = Math.cos(a) * 12.6, y = 7 + Math.sin(a) * 10.4, z = -Math.random() * EVERY;
        for (let q = 0; q < 3; q++) { const m = new THREE.Mesh(crystal, glow(look.gem)), s = 0.4 + Math.random() * 0.5; m.scale.set(s, s * (3 + Math.random() * 2), s); m.position.set(x, Math.max(0.6, y), z + (q - 1) * 0.9); m.rotation.set((q - 1) * 0.45, 0, Math.atan2(-x, 7 - y) * -1 + (Math.random() - 0.5) * 0.4); o.add(m); }
      }
      this.track.add(o); this.parts.push({ n, o });
    }
    while (FIRST + this.next * EVERY < this.d + SEE) {
      const i = this.next, D = FIRST + i * EVERY, kind = this.last = this.kind(), at = opening(kind, i), look = ROCKS[Math.floor(i / 5) % ROCKS.length]; this.next++;
      const { x0, x1, y0, y1 } = at, bits = [], R = (n) => (Math.random() - 0.5) * n, tone = () => look.rock[Math.floor(Math.random() * 3)];
      const column = (x, r) => { const c = tone(), z = R(3), waist = 7 + R(5), low = waist + 2.4, high = 20.4 - waist; bits.push(P('taper', c, [r * 1.45, low, r * 1.4], [x, low / 2 - 1.4, z], [0, R(3), 0]), P('taper', c, [r * 1.5, high, r * 1.4], [x + R(0.2), waist - 0.4 + high / 2, z], [Math.PI, R(3), 0]), P('cone', tone(), [0.8, 3 + R(2), 0.8], [x + R(1.6), 0.8, z + 1.6])); };
      for (let x = x1 + 1.35; x < 13; x += 2.7) column(x, 1.3 + Math.random() * 0.4); for (let x = x0 - 1.35; x > -13; x -= 2.7) column(x, 1.3 + Math.random() * 0.4);
      const from = Math.max(-11, x0 + 0.6), to = Math.min(11, x1 - 0.6), many = Math.max(2, Math.round((to - from) / 2.3));
      for (let q = 0; q <= many; q++) {
        const x = mix(from, to, q / many), spike = R(0.5);
        const c = tone(), z = R(1.6), tip = 2.4 + R(1);        // a thick root, then a point
        if (y0 > 0) { const h = y0 - tip + 1.6; bits.push(P('taper', c, [1.8, h, 1.6], [x, h / 2 - 1.4, z], [0, R(3), 0]), P('cone', c, [1.12, tip + 0.5, 1], [x, y0 - tip / 2 + spike * 0.6, z], [0, R(3), 0])); }
        if (y1 < 30) { const h = 19 - y1 - tip; bits.push(P('taper', c, [1.8, h, 1.6], [x, 19 - h / 2, z], [Math.PI, R(3), 0]), P('cone', c, [1.12, tip + 0.5, 1], [x, y1 + tip / 2 + spike * 0.6, z], [Math.PI, R(3), 0])); }
      }
      const o = new THREE.Group(); o.add(bake(group(bits), 'rock')); o.position.z = -D; this.track.add(o);
      const x = clamp((Math.max(x0, -REACH - 0.7) + Math.min(x1, REACH + 0.7)) / 2, -REACH, REACH), y = (Math.max(y0, 1) + Math.min(y1, ROOF)) / 2, g = { D, ...at, kind, x, y, long: LONG, o };
      this.gates.push(g);
      for (let q = 0; q < 4; q++) { const m = new THREE.Mesh(star, glow('#ffd23f')); m.position.set(x, y, -(D - 7 + q * 3)); this.track.add(m); this.stars.push({ m, D: D - 7 + q * 3, x, y }); }       // a trail of gold shows the way
    }
  }
  drop(o) { this.track.remove(o); o.traverse((m) => { if (m.isMesh && !keep.has(m.geometry)) m.geometry.dispose(); }); }
  update(dt, c, ready = c.seen && c.armsUp) {
    this.t += dt; this.bump = Math.max(0, this.bump - dt); this.reflect();
    const flap = c === this.by && c.flaps > this.flaps; const jump = c === this.by && c.jumps > this.jumps; this.flaps = c.flaps; this.jumps = c.jumps; this.by = c;
    if (this.state === 'ready') { this.y = 6 + Math.sin(this.t * 2) * 0.3; if (ready && this.t > 3) { this.state = 'play'; this.lift = 0.15; this.punch += 6 * this.zip; this.emit('go'); } }
    if (this.state === 'play') {
      this.v += (1 - Math.exp(-dt / 0.6)) * ((11 + Math.min(6, this.score * 0.25)) * this.pace - this.v); this.d += this.v * dt;
      const { event, duck } = rise(this, c, { jump, flap }, dt, { floor: 1.4, roof: ROOF, stand: CAVE_TOP }); if (event) this.emit(event);
      this.dive += (1 - Math.exp(-dt / 0.1)) * (duck - this.dive);
      this.vx += (1 - Math.exp(-dt / 0.18)) * (c.steer * 8.5 - this.vx); this.x += this.vx * dt; if (Math.abs(this.x) > REACH) { this.x = clamp(this.x, -REACH, REACH); this.vx *= 0.5; } this.lean = clamp(this.vx / 8.5, -1, 1);
      for (const g of this.gates) {
        const z = this.d - g.D; if (g.done || z < -g.long / 2 - 0.6) continue;
        const x = clamp(this.x, g.x0 + 0.8, g.x1 - 0.8), y = clamp(this.y, g.y0 + 0.55, g.y1 - 0.55), off = Math.hypot(this.x - x, this.y - y);
        if (off > 0.35 && !g.hit && this.bump <= 0) { g.hit = true; this.hearts--; this.bump = 1.1; this.v *= 0.35; this.vy = this.vx = 0; this.emit('hit', this.hearts); }
        if (g.hit || this.bump > 0.4) { const k = Math.min(1, dt * 7); this.x += (x - this.x) * k; this.y += (y - this.y) * k; }        // a bump slides you into the opening
        if (z > g.long / 2 + 0.4) { g.done = true; if (!g.hit) { this.score++; this.punch += 3.5 * this.zip; this.emit('gate', this.score); } }
      }
      if (this.hearts <= 0) { this.state = 'over'; this.emit('over', this.score); }
      this.stars = this.stars.filter((s) => { const z = this.d - s.D, got = Math.abs(z) < 0.9 && Math.hypot(this.x - s.x, this.y - s.y) < 2.1; if (got) this.emit('star'); if (got || z > 14) { this.track.remove(s.m); return false; } return true; });
      this.gates = this.gates.filter((g) => { const near = this.d - g.D < 18; if (!near) this.drop(g.o); return near; });
      this.parts = this.parts.filter((p) => { const near = this.d - (p.n + 1) * EVERY < 16; if (!near) this.drop(p.o); return near; }); this.fill();
    }
    if (this.state === 'over') { this.v *= Math.exp(-dt * 2); this.d += this.v * dt; this.y += (6 - this.y) * dt; }
    if (this.state !== 'play') this.lean = 0;
    for (const s of this.stars) s.m.rotation.y = this.t * 2.4;
    this.track.position.z = this.d;
    const f = this.fig; f.g.position.set(this.x, this.y, 0); f.g.rotation.z = this.bump > 0 ? Math.sin(this.bump * 26) * this.bump * 0.7 : 0;
    f.update(dt, this.t, { mode: 'fly', c, roll: this.lean, dive: this.dive }); this.place(1 - Math.exp(-dt / 0.3), dt);
  }
  place(k, dt = 0) {
    this.cy = (this.cy ?? 7) + (this.y * 0.75 + 2.6 - (this.cy ?? 7)) * k; this.cx = (this.cx ?? 0) + (this.x * 0.7 - (this.cx ?? 0)) * k; this.camera.position.set(this.cx, this.cy, 11); this.camera.lookAt(this.cx * 0.9, this.y * 0.8 + 0.9, -12);
    // The view widens for a moment at take-off and through each opening, and the horizon leans a little into a turn.
    this.punch *= Math.exp(-dt / 0.6); const wide = Math.min(8, 5 * this.zip, this.punch + this.dive * 2.5 * this.zip);
    this.kick += wide > this.kick ? Math.min((wide - this.kick) * (1 - Math.exp(-dt / 0.07)), dt * 25 * clamp(this.zip, 0.7, 1.4)) : (wide - this.kick) * (1 - Math.exp(-dt / 0.4));
    const fov = 58 + this.kick; if (Math.abs(this.camera.fov - fov) > 0.02) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
    const turn = (-this.lean * Math.min(0.1, 0.07 * this.zip) - this.tilt) * k, most = 0.21 * Math.min(1.4, this.zip) * dt; this.tilt += clamp(turn, -most, most); this.camera.rotateZ(this.tilt);
    this.rush += (clamp(this.kick * 0.018 + this.dive * 0.25 * Math.min(1, this.zip), 0, 0.5) - this.rush) * k;
  }
  // Called just before the picture is drawn: no cloud shadows and no sea in here, even if the game was paused the moment the round began.
  reflect() { shared.uAir.value.set(0, -1000); shared.uTime.value = this.t; }
  dispose() { this.scene.traverse((o) => { if (o.isMesh && !keep.has(o.geometry)) o.geometry.dispose(); }); }       // rocks, walls and flyer
}
