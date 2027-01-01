// One trip through a country: terrain, coins, obstacles, animals, and how the players fly and run.
import * as THREE from 'three';
import { plain } from './power.js';
import { bake, ANIMALS, PROPS, MADE_OF, PLAYER_COLORS, pillar, arch, hurdle, gemModel, chestModel, cloudModel, Flyer } from './models.js';
import { hurdleMore, trackCoin, surfboard, barrel, ceiling } from './models-more.js';
import { clamp, blankControls } from './gestures.js';
import { surface, shared, mix, smooth, WATER, tuft, grassMaterial, softDot } from './surfaces.js';
import { makeSky, SUN, SUNLIGHT } from './sky.js';
import { Water } from './water.js';
import { rise } from './flight.js';
import { catchUp } from './tandem.js';
import { PLACES, WHOLE, LONG, cityPillar } from './places.js';
import { reefPillar } from './wild.js';
import { BLOCKS, CABLE, block } from './rooftops.js';
import { roofPlan, roofTop, gapAt, nextGap, plungePath } from './plunge.js';
import { RELIEF, wild, amazonThing, amazonLife } from './amazon.js';
import { Hill, settle, planSlope, clearCoins } from './slope.js';
import { alpine, scenery, snowPaint, Riders, Dusk } from './alps.js';

export const seeded = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };

const FLY = { speed: 15, x: 8.6, floor: 1.7, roof: 12.5, stand: 10, cruise: 8 };   // stand: how high you fly when you stand up tall
const RUN = { speed: 17, x: 7 };
const SWIM = { speed: 13 }, SURF = { speed: 14 }, BOARD = { speed: 14.5 };
const NOBODY = blankControls();
const COVER = 0.24, SHORE = 20;     // seconds for the splash to fill the screen, and how far before the end of a leg the dive starts
const CRASH = 5;                 // coins that pop out when you crash
const LAND = 45;                 // how much dry ground surrounds each landing
const CHUNK = 40, WIDE = 240, CHUNKS = 7, ACROSS = 96, ALONG = 20;
const GRASS = 1500, STONES = 130, DUST = 260, STEPS = 90, TRAIL = 18;
const earth = surface({ ground: true });
// What the wing trails and the rings of light are drawn with. Made once and shared by every trip (there is only ever one
// trip at a time), so a finished trip leaves nothing behind and the next one does not have to build them again.
const ribbon = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
  vertexShader: 'attribute vec4 ink; attribute float edge; varying vec4 vC; varying float vE; void main() { vC = ink; vE = edge; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'varying vec4 vC; varying float vE; void main() { float a = vC.a * (1. - vE * vE); if (a < .004) discard; gl_FragColor = vec4(vC.rgb, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
});
const flashes = Array.from({ length: 5 }, () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { uInk: { value: new THREE.Color() }, uAge: { value: 1 } },
  vertexShader: 'varying vec2 vP; void main() { vP = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'uniform vec3 uInk; uniform float uAge; varying vec2 vP; void main() { float r = length(vP), at = mix(.3, .9, uAge), a = smoothstep(at - .3, at, r) * (1. - smoothstep(at, at + .08, r)) * (1. - uAge) * (1. - uAge) * .8; if (a < .004) discard; gl_FragColor = vec4(uInk, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
}));
// Ground points sit close together near the path and spread out toward the edges.
const spread = (u) => Math.sign(u) * (Math.abs(u) * 0.35 + Math.abs(u) ** 2.2 * 0.65) * WIDE / 2;
const spot = new THREE.Vector3(), tip = new THREE.Vector3(), along = new THREE.Vector3(), aside = new THREE.Vector3();

export class Trip {
  // duo: when friends in another house are playing too (see together.js). Our own flyers come first in `players`, then theirs.
  constructor(country, { players, pace = 1, seed = 7, emit = () => {}, light = null, lively = 1, duo = null }) {
    Object.assign(this, { country, pace, emit, duo });
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 900);
    this.scene.fog = new THREE.Fog(country.sky.low, 90, 235);
    this.sky = makeSky(country); this.scene.add(this.sky);
    this.light = light; this.scene.environmentIntensity = 0.85; this.hemi = new THREE.HemisphereLight(country.sky.top, country.legs[0].colors[0], 2); this.scene.add(this.hemi); this.lightUp();
    const sun = this.sun = new THREE.DirectionalLight(country.sky.sun, 3.3);
    sun.target.position.set(0, 0, -30); sun.position.copy(SUNLIGHT).multiplyScalar(75).add(sun.target.position); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.07; sun.shadow.radius = 2.2;
    // The shadow picture lies along the path, its top edge far ahead, so shadows reach as far on the right as on the left.
    sun.shadow.camera.up.set(0, 0, -1); Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 64, bottom: -44, near: 1, far: 170 });
    const eye = new THREE.Matrix4().lookAt(sun.position, sun.target.position, sun.shadow.camera.up);
    this.shade = { home: sun.position.clone(), aim: sun.target.position.clone(), across: new THREE.Vector3().setFromMatrixColumn(eye, 0), up: new THREE.Vector3().setFromMatrixColumn(eye, 1) };
    const fill = new THREE.DirectionalLight('#fff3e2', 1.1); fill.position.set(14, 22, 40);      // keeps the players bright from behind
    this.scene.add(sun, sun.target, fill); this.camera.layers.enable(1);        // layer 1 is left out of the water's mirror
    this.rush = 0; this.sunAt = SUN; this.look = { grass: 1, mirror: 0.5 };
    // How much the camera swoops: a little less at Gentle speed, a little more at Zoomy. At 0 it holds steady.
    this.zip = lively * clamp(0.3 + 0.7 * pace, 0.75, 1.25); this.lively = lively;
    this.rig = { roll: 0, kick: 0, punch: 0, lag: 0, pace: 0, dive: 0, low: 0, back: 0, warp: 1, cool: 0, arch: 0, swing: 0 }; this.ramp = null;

    this.wet = 0; this.fact = 0; this.pull = 0; this.cues = []; this.loose = [];
    this.d = 0; this.v = 0; this.t = 0; this.state = 'ready'; this.stateT = 0; this.gate = 0; this.idle = 0; this.hints = new Set();
    this.track = new THREE.Group(); this.crew = new THREE.Group(); this.scene.add(this.track, this.crew);        // the world, and the travellers with their dust and sparkles
    let at = 0;
    this.legs = country.legs.map((l, i) => { const leg = { ...l, i, from: at, to: at + l.len }; at += l.len; return leg; });
    this.total = at; this.leg = 0;
    this.rnd = seeded(seed);
    // Rooftops and the dive off the last one. `B` is how high above the street everything is happening, and `tilt` is which way is forward.
    // The world slides down by B, and the travellers and the camera are tipped by `tilt` together, so running and flying work just as they do on the ground.
    const up = this.legs.find((l) => l.roofs), down = this.legs.find((l) => l.plunge);
    this.roofLeg = up; this.roofs = up ? roofPlan(up, this.rnd) : null; this.path = down && up ? plungePath(down.from, this.roofs.at(-1).top) : null;
    // Legs that are `high` meters up are lifted whole, ground, river and all, until a `plunge` leg takes everyone over the edge (the `lip`).
    const over = this.legs.find((l) => l.high); if (over) { this.up = over.high; this.lip = down ? down.from : 1e9; if (down) this.path = plungePath(down.from, this.up); }
    this.hill = country.slope ? new Hill(this.legs) : null;        // a mountain to ride down (see slope.js)
    this.went = 0; this.falling = false; this.tilt = 0; this.B = this.base(0); this.track.position.y = -this.B;
    this.players = Array.from({ length: players }, (_, i) => {
      const at = duo?.lanes[i] ?? i, home = (at - (players - 1) / 2) * (players > 3 ? 4 : 4.4), fig = new Flyer(i);        // at: from left to right, the same in both houses
      fig.g.position.set(home, 1.5, 0); this.crew.add(fig.g);
      return { i, home, fig, x: home, y: 1.55, vx: 0, vy: 0, coins: 0, gems: 0, flaps: 0, jumps: 0, hops: 0, bump: 0, air: 0, roll: 0, dive: 0,
        strokes: 0, swim: 0, wantJump: 0, ahead: 0, stagger: players > 1 ? (at % 2 ? 1.1 : -1.1) : 0, far: !!duo && i >= duo.mine };     // ahead: how far in front of the group. far: lives in the other house
    });
    this.mine = this.players.filter((p) => !p.far); this.plan(players); if (duo) for (const e of this.list) if (e.owner >= 0) e.owner = duo.lanes.indexOf(e.owner);
    this.makeGround(); this.makeWater(); this.makeSparks(); this.makeDust(); this.makeSteps(); this.makeTrails(); this.makeRings();
    if (country.snow) this.makeSnow();
    this.makeSwimAndSurf(); if (this.hill) { this.riders = new Riders(this); this.dusk = new Dusk(this); }
    this.live = []; this.next = 0;
    this.placeCamera(0, true); this.spawn();
  }

  lift(D) { return this.up && D < this.lip ? this.up : 0; }        // how high the ground itself has been lifted
  base(D) {        // how high above the street the way is
    if (this.up) return D <= this.lip ? this.up : D >= this.path.to ? this.path.rest * (1 - smooth(this.path.to, this.path.to + 50, D)) : 0;
    if (this.hill) return this.hill.way(D);
    if (!this.roofs) return 0; if (D <= this.roofLeg.to) return roofTop(this.roofs, D);
    return this.path && D >= this.path.to ? this.path.rest * (1 - smooth(this.path.to, this.path.to + 50, D)) : 0;
  }
  // Moves everyone along. In the plunge, `went` counts the way down the building; everywhere else it is simply `d`.
  advance(step, end) {
    if (this.falling) {
      this.went += step; const q = this.path.at(this.went); this.d = q.D; this.B = q.B; this.tilt = q.tilt;
      if (this.went >= this.path.length) { this.falling = false; this.went = Infinity; this.tilt = 0; this.rig.punch += 3 * this.zip; }
      return step;
    }
    const was = this.d; this.d = Math.min(end, this.d + step); this.B = this.base(this.d); if (this.hill) this.tilt = this.hill.lean(this.d); return this.d - was;
  }
  // One number for how far along somebody is, in meters, that also counts the way down a plunge.
  along(d, went) { const q = this.path; return !q ? d : went >= 0 ? q.from + went : d >= q.to ? q.from + q.length + d - q.to : d; }
  // How far ahead of us the other house is, or null if there is no news from there.
  gapTo(q) { return q ? this.along(q.d, q.went) - this.along(this.d, this.falling ? this.went : -1) : null; }
  // Is there something to jump over coming up? (The pretend players ask.)
  jumpSoon(p) {
    const at = this.d + p.ahead, g = this.roofs && this.leg === this.roofLeg.i ? nextGap(this.roofs, at) : null;
    return !!(g && g.from - at < 7) || this.live.some((e) => (e.kind === 'hurdle' || (e.kind === 'block' && !(e.h > 9) && Math.abs(e.x - p.x) < e.w / 2 + 0.9)) && at - e.D > -Math.max(e.kind === 'block' ? 5 : 7, this.v * (e.kind === 'block' ? 0.4 : 0.6)) && at - e.D < 1);
  }

  // --- the ground -------------------------------------------------------
  blend(D) {
    const s = this.legs; let a = s[0], b = s[0], k = 0;
    for (let i = 0; i < s.length; i++) if (D >= s[i].from) { a = s[i]; b = s[i + 1] ?? s[i]; k = smooth(s[i].to - 22, s[i].to + 0.01, D); }
    return { a, b, k };
  }
  dry(D) {                       // 1 on land, 0 over water
    let k = Math.max(1 - smooth(LAND * 0.4, LAND, D), smooth(this.total - LAND * 1.5, this.total - LAND * 0.8, D));
    for (const l of this.legs) if (l.ground === 'land') k = Math.max(k, smooth(l.from - 18, l.from - 4, D) * (1 - (this.legs[l.i + 1]?.type === 'swim' ? smooth(l.to - 34, l.to - 18, D) : smooth(l.to + 4, l.to + 18, D))));
    return k;
  }
  burn(D) { let k = 0; for (const l of this.legs) if (l.burn) k = Math.max(k, smooth(l.from + l.len * l.burn - 20, l.from + l.len * l.burn + 20, D)); return k; }      // 1 where the ground is old black lava
  height(x, D) {
    if (this.country.relief) return RELIEF[this.country.relief](this, x, D);
    if (this.hill) return this.hill.ground(x, D);
    const { a, b, k } = this.blend(D), hills = mix(a.hills, b.hills, k), far = smooth(13, 46, Math.abs(x)), dry = this.dry(D);
    const bumpy = noise(x * 0.055 + 9, D * 0.045) * hills + noise(x * 0.16, D * 0.14 + 40) * hills * 0.3;
    // `open` legs have the sea on one side (1: the right) or both (2). `flat` legs are streets.
    const open = mix(a.open ?? 0, b.open ?? 0, k), away = x > 0 ? Math.min(1, open) : Math.max(0, open - 1), flat = mix(a.flat ? 1 : 0, b.flat ? 1 : 0, k);
    const coast = mix(-3.4, 0, Math.max(dry * (1 - away * smooth(12, 27, Math.abs(x) + noise(D * 0.06, 5) * 5)), smooth(38, 62, Math.abs(x) + noise(D * 0.05, 3) * 16) * (1 - away)));
    if (flat > 0.98) return coast - 0.35;
    return coast - 0.35 * flat + bumpy * (1 - flat) * (1 - away * smooth(7, 16, Math.abs(x))) * far * mix(smooth(44, 75, Math.abs(x)), 1, dry) + (noise(x * 0.3, D * 0.3) - 0.5) * 0.25 * smooth(7, 12, Math.abs(x));
  }
  makeGround() {
    const n = (ACROSS + 1) * (ALONG + 1), idx = [];
    for (let j = 0; j < ALONG; j++) for (let i = 0; i < ACROSS; i++) { const k = j * (ACROSS + 1) + i; idx.push(k, k + ACROSS + 1, k + 1, k + 1, k + ACROSS + 1, k + ACROSS + 2); }
    const stone = new THREE.IcosahedronGeometry(1, 0), stoneMat = new THREE.MeshStandardMaterial({ roughness: this.country.snow ? 0.25 : 0.9, flatShading: true });
    this.chunks = Array.from({ length: CHUNKS }, () => {
      const g = new THREE.BufferGeometry(); g.setIndex(idx);
      for (const [name, w] of [['position', 3], ['normal', 3], ['color', 3], ['surf', 4]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n * w), w));
      const m = new THREE.Mesh(g, earth), grass = new THREE.InstancedMesh(tuft, grassMaterial, GRASS), stones = new THREE.InstancedMesh(stone, stoneMat, STONES);
      m.receiveShadow = grass.receiveShadow = stones.receiveShadow = stones.castShadow = true; grass.layers.set(1); stones.layers.set(1);
      m.frustumCulled = grass.frustumCulled = stones.frustumCulled = false; m.add(grass, stones); this.track.add(m);
      return { m, grass, stones, at: null };
    });
    this.fillGround();
  }
  fillGround() {
    const first = Math.floor((this.d - 24) / CHUNK);
    for (let n = first; n < first + CHUNKS; n++) { const c = this.chunks[((n % CHUNKS) + CHUNKS) % CHUNKS]; if (c.at !== n) this.fillChunk(c, n); }
  }
  fillChunk(c, n) {
    c.at = n; const mid = (n + 0.5) * CHUNK, W = ACROSS + 3, rows = ALONG + 3, high = (this.high ??= new Float32Array(W * rows)), { position: pos, normal: nor, color: col, surf } = c.m.geometry.attributes;
    c.m.position.set(0, this.lift(mid), -mid);
    const X = (i) => spread((i / ACROSS) * 2 - 1), Z = (j) => (j / ALONG - 0.5) * CHUNK;
    for (let j = -1; j <= ALONG + 1; j++) for (let i = -1; i <= ACROSS + 1; i++) high[(j + 1) * W + i + 1] = this.height(X(i), mid - Z(j));
    const near = this.list.filter((e) => /prop|pillar|hurdle/.test(e.kind) && Math.abs(e.D - mid) < CHUNK / 2 + 8);        // these darken the ground around them
    const mixed = [0, 1, 2].map(() => [new THREE.Color(), new THREE.Color()]), c1 = new THREE.Color(), sand = new THREE.Color(this.country.sand), rgb = (this.rgb ??= new Map()), hue = (h) => { if (!rgb.has(h)) rgb.set(h, new THREE.Color(h)); return rgb.get(h); };
    const snow = this.hill && [0, 0, 0, 0];
    let soil = 0;      // what the ground is made of here: above zero is loose sand (ripples), below zero is dried mud (cracks)
    const paint = (x, y, D, slope, out) => {
      if (snow) return snowPaint(this, x, D, slope, out, snow);
      const { a, b, k } = this.blend(D), wob = noise(x * 0.12, D * 0.12), tone = (q) => mixed[q][0].copy(hue(a.colors[q])).lerp(hue(b.colors[q]), k);
      out.copy(tone(0)).lerp(tone(2), smooth(5.5, 10, Math.abs(x) + wob * 4 - 1)).lerp(tone(1), smooth(1.6, 5, y + wob * 3) * 0.85);
      const burnt = this.burn(D); if (burnt) out.lerp(hue('#2c2629'), burnt * 0.94);
      if (!this.country.snow) out.multiplyScalar(1 - 0.35 * smooth(0.25, 0.75, slope));
      const beach = 1 - smooth(WATER + 0.25, WATER + 1.1, y + (wob - 0.5) * 0.4 + this.dry(D) * 0.7 * (1 - smooth(9, 18, x) * mix(a.open ? 1 : 0, b.open ? 1 : 0, k)));
      const mid = 1 - smooth(5.5, 10, Math.abs(x) + wob * 4 - 1);         // the strip down the middle, where the first color is
      const made = (l) => (l.soil === 'dunes' ? 1 : l.soil === 'cracked' ? -smooth(0.4, 0.58, noise(x * 0.045 + 31, D * 0.045 + 7)) * (1 - smooth(0.25, 0.55, slope)) : l.soil === 'lava' ? -mid : 0);
      soil = this.country.snow ? 0 : mix(mix(made(a), made(b), k), 1, beach);
      if (burnt) { soil = mix(soil, -0.9, burnt); return out; }
      return out.lerp(sand, beach);
    };
    for (let j = 0, q = 0; j <= ALONG; j++) for (let i = 0; i <= ACROSS; i++, q++) {
      const at = (j + 1) * W + i + 1, x = X(i), z = Z(j), y = high[at], sx = (high[at + 1] - high[at - 1]) / (X(i + 1) - X(i - 1)), sz = (high[at + W] - high[at - W]) / (2 * CHUNK / ALONG), l = Math.hypot(sx, 1, sz);
      pos.setXYZ(q, x, y, z); nor.setXYZ(q, -sx / l, 1 / l, -sz / l);
      paint(x, y, mid - z, Math.hypot(sx, sz), c1);
      let shade = 1; for (const e of near) { const r = e.kind === 'pillar' ? e.r * 2.2 : e.kind === 'hurdle' ? 0 : /tower|volcano|iceberg|island|pyramid|skyscraper|petrarock/.test(e.name) ? 6 : 2.6; if (r) shade *= 1 - 0.4 * smooth(r, r * 0.25, Math.hypot(e.x - x, e.D - mid + z)); }
      col.setXYZ(q, c1.r * shade, c1.g * shade, c1.b * shade);
      if (snow) surf.setXYZW(q, ...snow); else if (this.country.snow) surf.setXYZW(q, 0.72, 0.42, 0.95, 0); else surf.setXYZW(q, 0.94, 0.7, 0, soil);
    }
    for (const a of [pos, nor, col, surf]) a.needsUpdate = true;
    // Grass and pebbles, by the thousand.
    const r = seeded(n * 977 + 13), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), V = new THREE.Vector3(), tip = new THREE.Color();
    let count = 0;
    for (let i = 0; i < GRASS * this.look.grass; i++) {
      const x = (r() < 0.5 ? -1 : 1) * (6.6 + r() ** 1.7 * 44), z = (r() - 0.5) * CHUNK, D = mid - z, { a, b, k } = this.blend(D), g = (r() < k ? b : a).grass, pick = r(), shade = r(), big = r(), turn = r();
      if (!g || pick > g[2] * smooth(0.28, 0.6, noise(x * 0.13 + 60, D * 0.13)) * 1.3 || this.burn(D) > 0.35) continue;
      const y = this.height(x, D); if (y < WATER + 0.9) continue;
      const s = g[3] * (0.6 + big * 0.6) * smooth(5.8, 9.5, Math.abs(x) + 1.5);
      c.grass.setMatrixAt(count, M.compose(V.set(x, y - 0.05, z), Q.setFromEuler(E.set(0, turn * 6.28, 0)), S.set(s * 1.3, s, s * 1.3))); c.grass.setColorAt(count++, tip.copy(hue(g[0])).lerp(hue(g[1]), shade));
    }
    c.grass.count = count; count = 0;
    for (let i = 0; i < STONES * Math.min(1, this.look.grass * 2); i++) {
      const x = (r() < 0.5 ? -1 : 1) * (6.8 + r() ** 1.6 * 36), z = (r() - 0.5) * CHUNK, y = this.height(x, mid - z), s = 0.06 + r() ** 4 * 0.3, a = r() * 6; if (y < WATER - 0.4 || this.legs.some((l) => l.flat && mid - z > l.from - 20 && mid - z < l.to + 8)) continue;
      c.stones.setMatrixAt(count, M.compose(V.set(x, y + s * 0.1, z), Q.setFromEuler(E.set(a, a * 2, 0)), S.set(s * 1.3, s * 0.8, s))); paint(x, 4, mid - z, 0.5, c1); c.stones.setColorAt(count++, c1.multiplyScalar(0.75 + r() * 0.35));
    }
    c.stones.count = count;
    for (const g of [c.grass, c.stones]) { g.visible = g.count > 0; g.instanceMatrix.needsUpdate = true; if (g.instanceColor) g.instanceColor.needsUpdate = true; }
  }
  makeWater() {
    this.water = new Water(this.country, this.scene.fog, WIDE); this.scene.add(this.water.mesh); shared.uDeep.value.set(this.country.water); shared.uLap.value = this.country.fresh ? 0.1 : 1;
    shared.uRock.value.set(this.country.peaks).lerp(new THREE.Color(this.country.legs[0].colors[1]), 0.35);        // bare rock takes after the far mountains
  }
  moveWater() {
    let wet = false; for (let D = this.d - 14; D < this.d + 170 && !wet; D += 8) wet = this.dry(D) < 0.98 || !!this.blend(D).a.open;
    this.water.mesh.visible = wet && this.wet < 0.4; this.water.uniforms.uD.value = this.d; this.weather();
    if (this.up && this.path) { const below = this.falling || this.d > this.lip - 30; this.water.mesh.position.y = WATER + (below ? -this.B : 0); this.water.uniforms.uSpan.value.set(below ? this.lip + 3 : -1e4, below ? 1e6 : this.lip); }        // two rivers: the one above the falls, and the one below
  }
  // What the shared materials need to know about this trip: its clock, how far it has gone, how dark the cloud shadows are and how high the sea comes.
  // Cloud shadows drift over everything, except down under the sea where the light is already dancing.
  weather() { shared.uTime.value = this.t; shared.uTravel.value = this.d; shared.uAir.value.set((this.country.clouds ?? 0.4) * (1 - this.wet), this.hill ? -1000 : mix(WATER, 15, smooth(0, 1, this.wet)) - this.B); }
  // Called just before the picture is drawn.
  reflect(renderer) { this.weather(); if (this.water.mesh.visible) this.water.mirror(renderer, this.scene, this.camera, this.look.mirror); }
  // Light from the whole sky looks best, but it is a lot of work for every dot. Simple pictures use one soft light instead.
  lightUp() { this.scene.environment = plain.on ? null : this.light; this.hemi.intensity = this.scene.environment ? 0.35 : 2; }
  // Gets the next big thing ready while everyone waits to take off, one each time it is called, so nothing has to be built in mid-air.
  warm(renderer, camera = this.camera) {
    this.first ??= new Set(); this.soon ??= this.list.filter((e) => {
      if (e.o || !(e.warm || /prop|drift|landmark|animal/.test(e.kind))) return false; const key = e.warm ?? (e.kind === 'animal' ? 'animal' + e.animal : e.kind === 'landmark' ? 'landmark' + e.name + e.D : WHOLE.has(e.name) ? e.name : e.name + (e.v ?? 0));
      if (this.first.has(key)) return false; this.first.add(key); return true;
    });
    const e = this.soon.shift(); if (!e) return false;
    const o = this.build(e); if (!o) return true; if (e.warm || /landmark|animal/.test(e.kind)) e.made = o;        // the others are copied from the cache later
    const seen = o.visible; o.visible = true; renderer.compile(o, camera, this.scene); o.traverse((m) => { for (const k of ['map', 'emissiveMap']) { const t = m.material?.[k]; if (t?.image?.complete) renderer.initTexture(t); } }); o.visible = seen;
    return true;
  }
  useLook(look) { this.lightUp(); const redo = look.grass !== this.look.grass; this.look = { grass: look.grass, mirror: look.mirror }; if (redo) this.chunks.forEach((c) => this.fillChunk(c, c.at)); }
  makeSwimAndSurf() {
    this.clear = { fog: this.scene.fog.color.clone(), near: this.scene.fog.near, far: this.scene.fog.far };
    this.deep = new THREE.Color(this.country.deep ?? '#1590bd'); this.scene.background = this.deep.clone();
    if (this.legs.some((l) => l.type === 'swim')) { this.top = ceiling(this.country.water); this.top.visible = false; this.scene.add(this.top); }
    if (!this.legs.some((l) => l.type === 'surf')) return;
    this.wave = barrel(this.country.water); this.wave.visible = false; this.scene.add(this.wave);
    this.players.forEach((p) => { p.board = surfboard(PLAYER_COLORS[p.i].main); p.board.visible = false; this.scene.add(p.board); });
  }
  // Under the sea the air is blue and the bright surface is overhead. It changes all at once, hidden behind the splash.
  moveSwimAndSurf(dt) {
    const under = this.mode === 'swim' ? 1 : 0;
    if (this.wet !== under) {
      this.wet = under;
      const k = smooth(0.35, 0.8, this.wet), fog = this.scene.fog;
      fog.color.copy(this.clear.fog).lerp(this.deep, k); fog.near = mix(this.clear.near, 12, k); fog.far = mix(this.clear.far, 100, k);
      this.sky.visible = k < 0.6; if (this.snow) this.snow.visible = k < 0.5;
      this.top.visible = this.wet > 0.02; this.top.position.y = mix(WATER, 15, smooth(0, 1, this.wet));
    }
    if (!this.wave) return;
    const leg = this.legs[this.leg], on = this.mode === 'surf' ? Math.min(smooth(0, 40, this.d - leg.from), 1 - smooth(-85, -30, this.d - leg.to)) : 0;
    this.wave.visible = on > 0.01; this.wave.position.set(0, mix(-14, 3.6, on), -34); this.wave.rotation.z = -0.35 + Math.sin(this.t * 0.7) * 0.05;
    this.players.forEach((p) => {
      p.board.visible = this.mode === 'surf' && this.state === 'play'; if (!p.board.visible) return;
      p.board.position.set(p.x, p.y - 1.62, -p.ahead); p.board.rotation.set(p.air > 0.1 ? 0.25 : 0, -p.roll * 0.4, -p.roll * 0.35);
      if (p.air < 0.1 && Math.random() < dt * 14) this.burst(p.x, 0.1, 1.5 - p.ahead, ['#ffffff', this.country.water], 2, 2.4);
    });
  }
  makeSnow() {
    const n = this.hill ? 240 : 900, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([(Math.random() - 0.5) * 70, Math.random() * 26, -Math.random() * 80 + 8], i * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    this.snow = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 0.3, map: softDot, transparent: true, depthWrite: false, fog: false })); this.snow.frustumCulled = false; this.snow.layers.set(1); this.scene.add(this.snow);
  }

  // --- dust, spray and footprints ----------------------------------------
  makeDust() {
    const g = new THREE.BufferGeometry(); for (const [k, w] of [['position', 3], ['color', 3], ['look', 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(DUST * w), w));
    this.dust = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTall: { value: 900 } },
      vertexShader: 'attribute vec3 color; attribute vec2 look; uniform float uTall; varying vec4 vC; void main() { vC = vec4(color, look.y); vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = look.x * uTall / max(1., -p.z); }',
      fragmentShader: 'varying vec4 vC; void main() { float a = vC.a * smoothstep(.5, .05, length(gl_PointCoord - .5)); if (a < .004) discard; gl_FragColor = vec4(vC.rgb, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    }));
    this.dust.onBeforeRender = (r, s, cam) => { this.dust.material.uniforms.uTall.value = r.getDrawingBufferSize(new THREE.Vector2()).y * 0.5 / Math.tan((cam.fov ?? 58) * Math.PI / 360); };
    this.dust.frustumCulled = false; this.dust.layers.set(1); this.crew.add(this.dust); this.puffs = Array.from({ length: DUST }, () => ({ life: 0 })); this.puffAt = 0;
  }
  puff(x, y, z, color, { n = 3, size = 0.5, life = 0.8, push = 1.5, rise = 1, alpha = 0.5, lift = -1.2 } = {}) {       // lift: dust settles (below zero), bubbles keep rising
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) { const q = () => Math.random() - 0.5, k = this.puffs[this.puffAt = (this.puffAt + 1) % DUST]; Object.assign(k, { life, full: life, lift, size: size * (0.7 + Math.random() * 0.6), alpha, x: x + q() * 0.3, y, z: z + q() * 0.3, vx: q() * push * 2, vy: Math.random() * rise + rise * 0.3, vz: q() * push, r: c.r, g: c.g, b: c.b }); }
  }
  moveDust(dt) {
    const { position: p, color: c, look: l } = this.dust.geometry.attributes;
    this.puffs.forEach((k, i) => {
      if (k.life <= 0) { l.setXY(i, 0, 0); return; }
      k.life -= dt; const u = Math.max(0, k.life / k.full); k.x += k.vx * dt; k.y += k.vy * dt; k.z += (k.vz + this.v) * dt; k.vx *= 1 - dt * 1.5; k.vy += dt * k.lift;
      p.setXYZ(i, k.x, k.y, k.z); c.setXYZ(i, k.r, k.g, k.b); l.setXY(i, k.size * (1.9 - u), k.alpha * u);
    });
    p.needsUpdate = c.needsUpdate = l.needsUpdate = true;
  }
  // Wing-tip trails: a ribbon streams off each wing when a traveller dives, banks hard or shoots forward.
  makeTrails() {
    const n = this.players.length * 2, g = new THREE.BufferGeometry(), index = [], edge = new Float32Array(n * TRAIL * 2);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * TRAIL * 6), 3)); g.setAttribute('ink', new THREE.BufferAttribute(new Float32Array(n * TRAIL * 8), 4));
    for (let i = 0; i < edge.length; i++) edge[i] = i % 2 ? 1 : -1;
    g.setAttribute('edge', new THREE.BufferAttribute(edge, 1));
    for (let r = 0; r < n; r++) for (let i = 0; i < TRAIL - 1; i++) { const a = (r * TRAIL + i) * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(index);
    this.trails = new THREE.Mesh(g, ribbon);
    this.trails.frustumCulled = false; this.trails.layers.set(1); this.trails.visible = false; this.crew.add(this.trails);
    this.ribbons = this.players.flatMap((p) => p.fig.arms.map((arm) => ({ p, arm, on: 0, t: 0, awake: false, tint: new THREE.Color('#ffffff').lerp(new THREE.Color(PLAYER_COLORS[p.i].wing[0]), 0.35).multiplyScalar(1.5), pts: Array.from({ length: TRAIL }, () => ({ x: 0, y: 0, z: 0, a: 0 })) })));
  }
  moveTrails(dt, moved) {
    const fly = this.mode === 'fly' && this.state === 'play', boost = clamp((this.rig.punch - 2.5) / 6, 0, 1) * 0.8, eye = this.eye, STEP = 0.028;
    const { position, ink } = this.trails.geometry.attributes; let seen = false;
    this.ribbons.forEach((r, n) => {
      const p = r.p, want = fly && !p.bump ? Math.max(p.dive, clamp(Math.abs(p.roll) * 1.7 - 0.8, 0, 0.75), boost) : 0;
      r.on += (want - r.on) * (1 - Math.exp(-dt / (want > r.on ? 0.07 : 0.25)));
      if (r.on < 0.01 && !r.awake) return;
      if (r.arm === p.fig.arms[0]) p.fig.g.updateMatrixWorld(true);
      this.crew.worldToLocal(r.arm.wingF.localToWorld(tip.set(r.arm.k * 0.97, -0.42, 0)));
      if (!r.awake) { r.awake = true; r.t = 0; for (const q of r.pts) Object.assign(q, { x: tip.x, y: tip.y, z: tip.z, a: 0 }); }
      for (const q of r.pts) q.z += moved;                                       // the world goes by, and the ribbon is left behind in it
      for (r.t += dt; r.t >= STEP; r.t -= STEP) for (let i = TRAIL - 1; i > 0; i--) Object.assign(r.pts[i], r.pts[i - 1]);
      Object.assign(r.pts[0], { x: tip.x, y: tip.y, z: tip.z, a: r.on });
      const live = Math.max(...r.pts.map((q) => q.a)) >= 0.01;
      r.pts.forEach((q, i) => {
        const a = r.pts[Math.max(0, i - 1)], b = r.pts[Math.min(TRAIL - 1, i + 1)], u = i / (TRAIL - 1), wide = 0.13 * (1 - 0.55 * u), at = (n * TRAIL + i) * 2;
        along.set(a.x - b.x, a.y - b.y, a.z - b.z); aside.set(eye.x - q.x, eye.y - q.y, eye.z - q.z).cross(along);
        if (aside.lengthSq() < 1e-9) aside.set(1, 0, 0); aside.setLength(wide);              // the ribbon turns its flat side to the camera
        position.setXYZ(at, q.x - aside.x, q.y - aside.y, q.z - aside.z); position.setXYZ(at + 1, q.x + aside.x, q.y + aside.y, q.z + aside.z);
        const fade = live ? q.a * (1 - u) ** 1.4 * Math.min(1, i * 0.6 + 0.25) * 0.78 : 0;
        ink.setXYZW(at, r.tint.r, r.tint.g, r.tint.b, fade); ink.setXYZW(at + 1, r.tint.r, r.tint.g, r.tint.b, fade);
      });
      if (live) seen = true; else r.awake = false;
    });
    this.trails.visible = seen || this.t < 0.5; if (seen) position.needsUpdate = ink.needsUpdate = true;        // shown with nothing in it for the first half second, so it is ready before the first dive
  }
  // A ring of light that pops outward: the flash at the heart of a gem's sparkle.
  makeRings() {
    const g = new THREE.PlaneGeometry(2, 2);
    this.rings = flashes.map((look) => {
      look.uniforms.uAge.value = 1; const m = new THREE.Mesh(g, look);
      m.visible = m.frustumCulled = false; m.layers.set(1); this.crew.add(m); return { m, life: 0, full: 1, size: 1 };
    });
    this.ringAt = 0;
  }
  ring(x, y, z, color, size = 2.4, life = 0.5) {
    const r = this.rings[this.ringAt = (this.ringAt + 1) % this.rings.length]; Object.assign(r, { life, full: life, size });
    r.m.position.set(x, y, z); r.m.material.uniforms.uInk.value.set(color).multiplyScalar(1.5);
  }
  moveRings(dt) {
    for (const r of this.rings) {
      if (r.life <= 0) { r.m.visible = this.t < 0.5 && r === this.rings[0]; continue; }        // at the very start one is drawn with nothing in it, so it is ready before the first gem
      r.life -= dt; const u = 1 - Math.max(0, r.life) / r.full, out = 1 - (1 - u) ** 3;       // quick at first, then easing
      r.m.material.uniforms.uAge.value = u; r.m.scale.setScalar(r.size * (0.35 + out)); r.m.quaternion.copy(this.facing); r.m.visible = true;
    }
  }
  makeSteps() {
    const n = 48, px = new Uint8Array(n * n * 4);        // a pressed-in shoe: dark inside, light where the edge catches the sun
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const d = (ox, oy) => { const u = (x + ox) / n * 2 - 1, v = (y + oy) / n * 2 - 1; return Math.min(Math.hypot(u / 0.52, (v - 0.32) / 0.5), Math.hypot(u / 0.4, (v + 0.45) / 0.38)); };
      const dark = smooth(1.05, 0.75, d(0, 0)), rim = smooth(1.35, 1.05, d(0, 0)) * (1 - dark) * smooth(0.95, 1.2, d(3, 5)); px.set([255 * rim, 255 * rim, 255 * rim, 255 * Math.max(dark * 0.34, rim * 0.5)], (y * n + x) * 4);
    }
    const t = new THREE.DataTexture(px, n, n); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    const g = new THREE.PlaneGeometry(0.46, 0.8); g.rotateX(-Math.PI / 2);
    this.steps = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), STEPS);
    const none = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < STEPS; i++) this.steps.setMatrixAt(i, none);
    this.steps.frustumCulled = false; this.steps.layers.set(1); this.stepAt = 0; this.track.add(this.steps);
  }
  footstep(p, side) {
    const x = p.x + side * 0.24, M = new THREE.Matrix4().makeRotationY(-p.roll * 0.3).setPosition(x, this.B + 0.09, -this.d + 0.1 - p.ahead);
    this.steps.setMatrixAt(this.stepAt = (this.stepAt + 1) % STEPS, M); this.steps.instanceMatrix.needsUpdate = true;
    this.puff(x, 0.15, 0.2 - p.ahead, this.ground0(), { n: 2, size: 0.55, push: 0.8, rise: 0.9, alpha: 0.42 });
  }
  ground0() { return new THREE.Color(this.legs[this.leg].colors[0]).lerp(new THREE.Color('#ffffff'), 0.35); }

  // --- what's along the way ---------------------------------------------
  plan(n) {
    const list = this.list = [], r = this.rnd, add = (D, kind, o) => list.push({ D, kind, ...o });
    // Everyone gets their own line of coins. `spread` is how far apart the lines are.
    const line = (i, spread) => (i - (n - 1) / 2) * Math.min(spread, 13.6 / Math.max(1, n - 1)), far = n > 3 ? 4.2 : 4.6, close = n > 2 ? 2.3 : 3;
    const coins = (D, count, gap, fn, spread = far) => { for (let i = 0; i < count; i++) for (let q = 0; q < n; q++) { const [x, y] = fn(i / (count - 1), i); add(D + i * gap + (q % 2) * 1.6, 'coin', { x: clamp(x + line(q, spread), -8.4, 8.4), y, owner: q }); } };
    const cue = (D, kind, words) => this.cues.push({ D, kind, words });
    if (this.roofs) this.planRoofs(n, r, add, coins, cue);
    if (this.hill) {        // everything on the mountain is given by its height above the way (`rides`), and set down in its place by perch()
      const lay = (D, kind, o) => add(D, kind, { rides: true, hill: this.hill, legs: this.legs, ...o });
      planSlope(this.hill, this.legs, n, r, this.pace, lay, (D, count, gap, fn, spread) => { for (let i = 0; i < count; i++) for (let q = 0; q < n; q++) { const [x, y] = fn(i / (count - 1), i); lay(D + i * gap + (q % 2) * 1.6, 'coin', { x: clamp(x + line(q, spread), -8.4, 8.4), y, owner: q }); } }, cue);
      clearCoins(list); scenery(this.hill, this.legs, lay);
    }
    for (const leg of this.legs) {
      if (leg.roofs || this.hill) { /* see planRoofs and planSlope */ } else if (leg.type === 'fly') {
        const gentle = leg.i === 0, moves = gentle ? ['wave', 'up', 'down', 'slalom', 'up', 'low', 'gate', 'gem'] : ['wave', 'slalom', 'up', 'down', 'gate', 'low', 'up', 'slalom', 'down', 'gem'];
        let k = 0;
        for (let D = leg.plunge && this.path ? this.path.to + 34 : leg.from + 52; D < leg.to - 62; D += 46, k++) {
          const move = moves[k % moves.length], side = r() < 0.5 ? -1 : 1, phase = r() * 6;
          const rock = (x, h, radius = 1.5) => add(D + 18, 'pillar', { x, r: radius, h, style: leg.pillar });
          if (move === 'wave') coins(D, 7, 4.8, (u) => [Math.sin(phase + u * 5) * (n > 2 ? 0.8 : n > 1 ? 2.4 : 4), 7.7 + Math.sin(u * 6) * 2]);
          if (move === 'slalom') { rock(side * 4.5, 15, gentle ? 1.4 : 1.9); if (!gentle) rock(side * 9.4, 13); coins(D + 4, 6, 5, (u, i) => [-side * 4.6, 8.4], n > 3 ? 1.9 : close); }
          if (move === 'gate') { rock(-9.4, 15); rock(9.4, 14); coins(D, 7, 5, () => [0, 8], n > 3 ? 3.6 : far); }
          if (move === 'up') { cue(D - 15, 'duck', 'Bend low, then stand up tall!'); coins(D, 8, 4.4, (u) => [side, 3.4 + u * 6.6]); add(D + 38, 'gem', { x: side, y: 10 }); }
          if (move === 'down') { cue(D - 13, 'duck', 'Bend down to go down!'); coins(D, 8, 4.4, (u) => [side, 10 - u * 6.8]); add(D + 38, 'gem', { x: side, y: 3.2 }); }
          if (move === 'low') { cue(D - 9, 'duck', 'Bend down low!'); add(D + 20, 'arch', { x: 0, w: 8.4, h: 6.2, style: leg.pillar }); coins(D + 4, 7, 4.6, () => [0, 3.1]); }
          if (move === 'gem') { rock(side * 1.2, 12, 1.5); add(D + 18, 'gem', { x: -side * 6, y: 8.4 }); add(D + 18, 'gem', { x: side * 7, y: 8.4 }); coins(D - 6, 3, 4.6, () => [0, 8.4]); }
        }
      } else if (leg.type === 'swim') {
        const moves = ['wave', 'reef', 'up', 'down', 'gem']; let k = 0;
        for (let D = leg.from + 34; D < leg.to - 34; D += 40, k++) {
          const move = moves[k % moves.length], side = r() < 0.5 ? -1 : 1;
          if (move === 'wave') coins(D, 7, 4.6, (u) => [Math.sin(u * 5) * (n > 1 ? 1 : 3.5), 6.6 + Math.sin(u * 6) * 1.8]);
          if (move === 'reef') { add(D + 18, 'pillar', { x: side * 5.4, r: 1.6, h: 10, style: leg.pillar }); coins(D, 6, 5, () => [-side * 3.4, 7], close); }
          if (move === 'up') coins(D, 7, 4.4, (u) => [0, 3 + u * 6]);
          if (move === 'down') coins(D, 7, 4.4, (u) => [0, 9 - u * 6]);
          if (move === 'gem') { add(D + 14, 'gem', { x: side * 5, y: 3 }); add(D + 26, 'gem', { x: -side * 4, y: 8.5 }); }
        }
      } else if (leg.type === 'surf') {
        const moves = ['carve', 'log', 'carve', 'gem']; let k = 0;
        for (let D = leg.from + 48; D < leg.to - 40; D += 38, k++) {
          const move = moves[k % moves.length], side = r() < 0.5 ? -1 : 1;
          if (move === 'carve') coins(D, 7, 4.4, (u) => [side * Math.sin(u * 6.3) * (n > 2 ? 1.4 : 3), 1.4], n > 3 ? 3.6 : 4);
          if (move === 'log') { add(D + 12, 'hurdle', { x: 0, w: 13, style: 'driftwood' }); coins(D + 7, 3, 4, (u) => [0, 1.6 + Math.sin(u * Math.PI) * 1.9], n > 3 ? 3.6 : 4); }
          if (move === 'gem') add(D + 8, 'gem', { x: side * 4, y: 1.7 });
        }
      } else {
        const moves = ['line', 'log', 'line', 'rock', 'log', 'gem'], apart = n > 3 ? 3.6 : 4; let k = 0;
        for (let D = leg.from + 34; D < leg.to - 26; D += 32, k++) {
          const move = moves[k % moves.length], side = r() < 0.5 ? -1 : 1, whole = move === 'log';
          if (move === 'line') coins(D, 6, 4, (u) => [side * (n > 2 ? 1 : 2.4) * Math.sin(u * 3), 1.3], apart);
          if (move === 'log' || move === 'rock') { add(D + 11, 'hurdle', { x: whole ? 0 : side * 3.2, w: whole ? 16 : 6, style: this.country.hurdle }); coins(D + 6.5, 3, 4, (u) => [0, 1.5 + Math.sin(u * Math.PI) * 2.1], apart); }
          if (move === 'gem') add(D + 8, 'gem', { x: side * 3.5, y: 1.6 });
        }
      }
      for (const [name, density] of Object.entries(leg.props ?? {})) {
        for (let q = 0; q < density * leg.len / 26; q++) {
          const D = leg.from + r() * leg.len, wet = this.dry(D) < 0.5, big = /tower|volcano|iceberg|island|pyramid|skyscraper|crane|petrarock/.test(name), deep = leg.ground === 'deep', s = r() < 0.5 ? -1 : 1;
          const x = s * ((big ? 24 : 13.5) + r() ** 1.6 * (big ? 50 : 38)), y = this.height(x, D), floats = !deep && /island|^coral|sailboat|iceberg|floe|tugboat/.test(name);
          if (this.burn(D) > 0.3) continue;
          if (deep ? y > WATER - 0.6 : floats ? (!wet || y > WATER) : y < WATER + 0.3) continue;      // reefs stay out of sight until you dive
          add(D, 'prop', { name, x, y: floats ? WATER : y - (name === 'snowmound' ? 0.75 : 0.15), turn: r() * 6.28, size: 0.8 + r() * 0.5, v: Math.floor(r() * 3) });
        }
      }
    }
    for (const leg of this.legs) for (const [name, count] of Object.entries(leg.drift ?? {})) for (let q = 0; q < count; q++) { const s = r() < 0.5 ? -1 : 1; add(leg.from + 12 + r() * (leg.len - 24), 'drift', { name, x: s * (4 + r() * 11), y: 2 + r() * 7, turn: s > 0 ? -1.2 : 1.2, size: 0.8 + r() * 0.5, v: Math.floor(r() * 3), leg: leg.i }); }
    for (const leg of this.legs) for (const s of leg.scenes ?? []) {        // streets and cliffs, laid end to end
      const from = leg.from + leg.len * (s.from ?? 0), to = leg.from + leg.len * (s.to ?? 1); let q = 0;
      for (let D = from + LONG / 2; D < to + LONG / 2 - 1; D += LONG, q++) add(D, 'scene', { ...s, D, start: from, stop: to, v: Math.floor(r() * 4), x: 0, y: 0, falls: s.falls && q % s.falls === 1 ? (q % (s.falls * 2) === 1 ? -1 : 1) : 0 });
    }
    for (const leg of this.legs) for (const s of leg.sights ?? []) { const ahead = s.ahead ?? 0; add(leg.from + leg.len * s.at - ahead, 'scene', { ...s, y: 0, x: s.x ?? 0 }); }        // one-off big things. `ahead` makes far-off giants appear early
    for (const m of this.country.landmarks ?? []) { const l = this.legs[m.leg], D = l.from + l.len * m.at; add(D, 'landmark', { ...m, D, y: Math.min(0, this.height(m.x, D)) - 0.2 }); }
    for (let D = 20; D < this.total + 150; D += 17) if (!this.path || D < this.path.from - 5 || D > this.path.to + 20) add(D, 'cloud', { x: (r() - 0.5) * 150, y: 23 + r() * 16 + this.base(D), size: 1 + r() * 1.4, v: Math.floor(r() * 3) });
    for (const a of this.country.animals) { const l = this.legs[a.leg]; add(l.from + l.len * a.at, 'animal', { ...a, animal: a.kind, kind: 'animal', y: a.y ?? (this.roofLeg?.i === a.leg ? this.base(l.from + l.len * a.at) : null), stands: a.y === undefined, rides: !!this.hill && a.y !== undefined }); }
    add(this.total + 10, 'chest', {});
    if (this.up) this.settle(n, r, add);
    list.sort((a, b) => a.D - b.D); this.cues.sort((a, b) => a.D - b.D);
  }
  // A country with `high` legs: everything on them is lifted along with the ground, and there are coins all the way down the falls.
  settle(n, r, add) {
    amazonLife(this, add, r); this.diveCoins(n, add); this.list.splice(0, Infinity, ...this.list.filter((e) => e.kind !== 'cloud' || !/forest/.test(this.legs.find((l) => e.D < l.to)?.scenes?.[0].name)));
    for (const e of this.list) {
      if (e.kind === 'scene') Object.assign(e, { land: (x, D) => this.height(x, D), lip: this.lip, high: this.up });
      if (e.s !== undefined || e.name === 'falls') continue; if (e.kind === 'cloud') { e.y += 12; continue; }
      if (e.kind === 'animal' && e.y === null) e.y = Math.max(this.height(e.x, e.D), WATER); e.y = (e.y ?? 0) + this.lift(e.D);
    }
  }
  // The roofs, with a jump between each, something to dodge on most of them, and coins all the way down the skyscraper.
  planRoofs(n, r, add, coins, cue) {
    const { roofs, path } = this, apart = n > 3 ? 3.6 : 4, y = (D) => this.base(D), turns = ['ac', 'crane', 'pipe', 'mix', 'crane', 'vents'];
    const line = (D, count, gap, fn) => coins(D, count, gap, (u, i) => { const [x, h] = fn(u); return [x, h + y(D + i * gap)]; }, apart);
    const thing = (D, x, style) => add(D, 'block', { x, y: y(D), style, ...BLOCKS[style] });
    roofs.forEach((b, i) => {
      add((b.from + b.to) / 2, 'scene', { name: 'rooftop', ...b, high: b.top, y: 0, x: 0, wide: Math.max(0, b.to - b.from - 40) });
      if (!b.last) { const next = roofs[i + 1]; cue(b.to - 15 * this.pace, 'jump', 'Jump across!'); line(b.to - 2, 4, (next.from - b.to + 4) / 3, (u) => [0, 1.7 + Math.sin(u * Math.PI) * 2.3]); }
      if (!i) { line(24, 5, 4, () => [0, 1.3]); return; }
      const mid = (b.from + b.to) / 2 + 2, side = r() < 0.5 ? -1 : 1, turn = turns[(i - 1) % turns.length];
      if (b.last) { line(b.from + 12, 6, 4, (u) => [side * Math.sin(u * 3), 1.3]); add(b.to - 16, 'gem', { x: 0, y: b.top + 1.6 }); return; }
      if (turn === 'ac') { thing(mid - 5, side * 2.2, 'ac'); thing(mid + 5, -side * 2.2, 'ac'); thing(mid + 5, side * 6.4, 'skylight'); }
      if (turn === 'mix') { thing(mid - 5, -side * 4.4, 'skylight'); thing(mid - 3, side * 2, 'vent'); thing(mid + 7, 0, 'ac'); add(mid + 8, 'gem', { x: side * 5.4, y: b.top + 1.6 }); }
      if (turn === 'vents') { for (const [z, x] of [[-7, 0], [0, 4.4], [0, -4.4], [7, 0]]) thing(mid + z, x, 'vent'); }
      if (turn === 'pipe') { add(mid, 'hurdle', { x: 0, w: 16, y: b.top, style: 'pipe' }); line(mid - 4, 3, 4, (u) => [0, 1.5 + Math.sin(u * Math.PI) * 2]); }
      if (turn === 'crane') { cue(mid - 26 * this.pace, 'tilt', 'Dodge the crane!'); add(mid, 'crane', { high: b.top, side, phase: r() * 6, v: i }); add(mid + 7, 'gem', { x: -side * 3, y: b.top + 1.6 }); }
    });
    this.diveCoins(n, add);
  }
  diveCoins(n, add) {
    const path = this.path; if (path) for (let s = 13, i = 0; s < path.length - 6; s += 5.2, i++) for (let q = 0; q < n; q++) add(path.at(s).D, 'coin', { s, x: clamp((q - (n - 1) / 2) * Math.min(4.6, 13.6 / Math.max(1, n - 1)) + Math.sin(i * 0.45) * (n > 2 ? 1 : 2.4), -8.4, 8.4), y: 4.4, owner: q });
  }
  build(e) {
    const cache = (this.cache ??= new Map()), keep = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key).clone(); };
    const r = seeded((e.v ?? 0) * 991 + 5);
    if (e.kind === 'coin') return keep('coin' + e.owner, () => trackCoin(this.players.length > 1 ? PLAYER_COLORS[e.owner].main : null));
    if (e.kind === 'gem') return keep('gem', gemModel);
    if (e.rides || e.hill) { const o = alpine(e); if (o) return o; }
    if (e.kind === 'scene') return PLACES[e.name](e);
    if (e.kind === 'crane') return PLACES.crane(e);
    if (e.kind === 'wild') { const m = wild(e); if (e.s === undefined) m.rotation.y = e.turn ?? 0; m.scale.setScalar((e.size ?? 1) * m.scale.x); return m; }
    if (this.up) { const m = amazonThing(e, this.rnd); if (m) return m; }
    if (e.kind === 'drift' && WHOLE.has(e.name)) { const m = keep(e.name, () => PROPS[e.name](r)); m.scale.set(e.turn > 0 ? e.size : -e.size, e.size, e.size); m.visible = false; return m; }
    if (/prop|landmark/.test(e.kind) && WHOLE.has(e.name)) { const m = keep(e.name, () => PROPS[e.name](r)); m.rotation.y = e.turn ?? 0; m.scale.setScalar(e.size ?? 1); return m; }
    if (e.kind === 'prop') { const m = keep(e.name + e.v, () => bake(PROPS[e.name](r), MADE_OF[e.name])); m.rotation.y = e.turn; m.scale.setScalar(e.size); return m; }
    if (e.kind === 'drift') { const m = keep(e.name + e.v, () => bake(PROPS[e.name](r), MADE_OF[e.name])); m.rotation.y = e.turn; m.scale.setScalar(e.size); m.visible = false; return m; }
    if (e.kind === 'landmark') { const g = PROPS[e.name](r), m = e.name === 'rainbow' ? g : bake(g, MADE_OF[e.name]); m.rotation.y = e.turn ?? 0; m.scale.setScalar(e.size ?? 1); return m; }
    if (e.kind === 'cloud') { const m = keep('cloud' + e.v, () => cloudModel(r)); m.scale.setScalar(e.size); m.castShadow = false; return m; }
    if (e.kind === 'pillar' && e.style === 'city') return cityPillar(e.r, e.h);
    if (e.kind === 'pillar' && e.style === 'coralrock') return reefPillar(e.r, e.h);
    if (e.kind === 'pillar') return pillar(e.style, e.r, e.h, this.rnd);
    if (e.kind === 'block') return block(e.style);
    if (e.kind === 'hurdle' && e.style === 'pipe') return block('pipe');
    if (e.kind === 'arch') return arch(e.style, e.w, e.h);
    if (e.kind === 'hurdle') return hurdleMore(e.style, e.w) ?? hurdle(e.style, e.w);
    if (e.kind === 'chest') { this.chest = chestModel(); return this.chest; }
    if (e.kind === 'animal') {
      const a = ANIMALS[e.animal](); e.move = a.move; e.flying = !e.stands;
      if (e.y === null) e.y = e.animal === 'whale' ? WATER : Math.max(this.height(e.x, e.D), WATER);
      a.body.rotation.y = e.beside ? Math.PI : -Math.sign(e.x) * 0.7;
      a.body.scale.setScalar(e.size ? e.size : e.animal === 'whale' ? 1 : e.animal === 'pudu' ? 0.7 : e.flying ? 1.25 : 1.35);
      return a.body;
    }
  }
  spawn() {
    while (this.next < this.list.length && this.list[this.next].D < this.d + (this.country.horizon || this.up || this.hill ? 262 : 215)) {
      const e = this.list[this.next++]; if (plain.on && (e.kind === 'cloud' || e.kind === 'prop') && this.next % 5 < 2) continue;        // a little less scenery on older computers
      const o = e.made ?? this.build(e);
      if (!o) continue;
      e.o = o; e.deep = /reef|wreck/.test(e.name ?? '') || this.legs.some((l) => l.type === 'swim' && e.D > l.from && e.D < l.to); if (e.s !== undefined) this.onPath(o, e); else if (e.rides) this.perch(o, e); else o.position.set(e.x ?? 0, e.y ?? 0, -e.D); this.track.add(o); this.live.push(e);
    }
  }

  // Things along the dive are placed by how far down it they are (`s`), and stand out from the line of flight.
  onPath(o, e) { const q = this.path.at(e.s), y = e.y; o.position.set(e.x, q.B + Math.cos(q.tilt) * y, -q.D + Math.sin(q.tilt) * y); o.rotation.x = q.tilt; }

  // Things on the mountain stand `y` above the way, straight out from it, so they are where the tipped travellers meet them.
  perch(o, e) { const a = this.hill.lean(e.D), y = e.y ?? 0; o.position.set(e.x, this.hill.way(e.D) + Math.cos(a) * y, -e.D + Math.sin(a) * y); if (/hurdle|gate|beam/.test(e.kind)) o.rotation.x = a; }

  // --- sparkles -----------------------------------------------------------
  makeSparks() {
    const N = 160, mesh = this.sparkMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.15), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.9, 1.9) }), N); mesh.layers.set(1);
    mesh.frustumCulled = false; this.sparks = Array.from({ length: N }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3() })); this.sparkAt = 0;
    const m = new THREE.Matrix4().makeScale(0, 0, 0), c = new THREE.Color('#fff'); for (let i = 0; i < N; i++) { mesh.setMatrixAt(i, m); mesh.setColorAt(i, c); }
    this.crew.add(mesh);
  }
  burst(x, y, z, colors, n, push = 6) {
    for (let i = 0; i < n; i++) {
      const j = this.sparkAt = (this.sparkAt + 1) % this.sparks.length, s = this.sparks[j];
      s.life = 0.7 + Math.random() * 0.5; s.p.set(x, y, z); s.v.set((Math.random() - 0.5) * push * 2, Math.random() * push + 1, (Math.random() - 0.5) * push);
      this.sparkMesh.setColorAt(j, new THREE.Color(colors[i % colors.length]));
    }
    this.sparkMesh.instanceColor.needsUpdate = true;
  }
  moveSparks(dt) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3();
    this.sparks.forEach((k, i) => { if (k.life <= 0) return; k.life -= dt; k.v.y -= 12 * dt; k.p.addScaledVector(k.v, dt); m.compose(k.p, q.setFromEuler(e.set(k.life * 9, k.life * 7, i)), s.setScalar(Math.max(0, Math.min(1.4, k.life * 2)))); this.sparkMesh.setMatrixAt(i, m); });
    this.sparkMesh.instanceMatrix.needsUpdate = true;
  }

  // --- playing --------------------------------------------------------------
  // In the air off a ramp. (The long flight across the valley is a leg of its own, and is over when the next leg begins.)
  get jump() { const leg = this.legs[this.leg], j = this.hill && this.state === 'play' && leg.type === 'board' ? this.hill.jumpAt(this.d) : null; return j && j.lip >= leg.from ? j : null; }
  get mode() { return this.jump ? 'fly' : this.legs[this.leg].type; }
  get soaring() { return this.mode === 'fly' || this.mode === 'swim'; }     // free to move up and down
  go(state) { this.state = state; this.stateT = 0; }
  // Speed ramp: slow... then snap! Only the world's clock slows down. Steering, hints and the camera stay in real time.
  // It is short and mild (never below four tenths of full speed), it only happens while flying, there are 9 seconds
  // of rest before the next one, and it never starts during a bump or while an animal is being met. With a friend in another house the
  // two worlds must keep the same time, so there is none. Says whether it started.
  slowmo(slow, hold, kick) {
    if (this.duo || this.ramp || this.rig.cool > 0 || this.zip < 0.5 || this.state !== 'play' || this.mode !== 'fly' || this.fact > 0 || this.pull > 0.3 || this.players.some((p) => p.bump > 0)) return false;
    this.ramp = { t: 0, slow: 1 - (1 - slow) * Math.min(1.15, this.zip), hold: hold * clamp(this.zip, 0.7, 1.2), kick }; this.emit('slow'); return true;
  }
  warp(real) {
    const g = this.rig, r = this.ramp, IN = 0.12, OUT = 0.1, AFTER = 0.6; g.cool = Math.max(0, g.cool - real);
    if (!r) return (g.warp = 1);
    r.t += real; const out = r.t - IN - r.hold, over = this.state !== 'play' || this.mode !== 'fly' || this.players.some((p) => p.bump > 0);        // a bump, a landing: straight back to full speed
    if (out >= 0 && !over && !r.snapped) { r.snapped = true; g.punch += r.kick * this.zip; g.pace *= 0.5; this.emit('snap'); }
    if (out >= OUT + AFTER || over) { this.ramp = null; g.cool = 9; return (g.warp = 1); }
    const top = 1 + Math.min(0.2, r.kick * 0.02) * Math.min(1, this.zip);        // the snap overshoots: a touch faster than normal, then settles
    return (g.warp = out >= OUT ? mix(top, 1, smooth(0, AFTER, out - OUT)) : out >= 0 ? mix(r.slow, top, smooth(0, OUT, out)) : mix(1, r.slow, smooth(0, IN, r.t)));
  }
  // Taking off. If a slow moment has only just happened, the picture simply jumps wide instead.
  launch() { if (!this.slowmo(0.5, 0.34, 9)) this.rig.punch += 8 * this.zip; }
  // Off the lip of a ramp: everybody goes up together, whether or not they jump.
  liftOff() { this.emit('takeoff'); this.players.forEach((p) => { p.vy = 11; p.air = 0.1; p.lift = 0; this.puff(p.x, 0.3, 0.6 - p.ahead, '#ffffff', { n: 10, size: 0.9, push: 2, rise: 2.4, life: 0.8, alpha: 0.55 }); }); this.launch(); }
  nextLeg() {
    this.leg++; this.go('play'); this.emit('leg', this.leg);
    const [kind, words] = { run: ['tilt', 'Lean to steer!'], swim: ['duck', 'Stand tall to swim up! Bend down to swim down!'], surf: ['tilt', 'Surf! Arms out, and lean!'], board: ['tilt', 'Lean to carve! Bend down to go fast!'], fly: ['duck', 'Stand tall to fly high! Bend down to fly low!'] }[this.mode];
    this.emit('hint', { kind, words, now: true });
    if (this.mode === 'swim') { this.rig.punch += 5 * this.zip; this.cam = null; this.players.forEach((p, i) => { p.y = 12.5 - i * 0.4; p.vy = -9; p.dive = 1; this.puff(p.x, p.y + 1, -p.ahead, '#e9fcff', { n: 34, size: 0.5, push: 3, rise: 4, life: 2, alpha: 0.85, lift: 1.6 }); }); }
    if (this.mode === 'surf') this.rig.punch += 4 * this.zip;
    if (this.mode === 'fly') { this.cam = null; this.players.forEach((p) => { p.y = Math.max(p.y, 3); p.lift = 0.5; }); this.launch(); }
    if (this.mode === 'run') this.players.forEach((p) => { if (p.y > 3) { p.y = 1.55; p.vy = 0; this.cam = null; } });
  }
  overEdge() { if (!this.legs[this.leg].plunge || !this.path) return; this.falling = true; this.went = 0; this.emit('hint', { kind: 'duck', words: 'Dive!', now: true }); }
  hint(kind, words, once) { if (once) { if (this.hints.has(once)) return; this.hints.add(once); } this.emit('hint', { kind, words }); }

  // controls: one object per player, from the camera or the keyboard.
  update(dt, controls) {
    const real = dt; dt *= this.warp(real);
    this.t += dt; this.stateT += dt;
    if (this.bye && (this.bye += dt) > 3) { this.bye = 0; for (const p of this.players.splice(this.mine.length)) p.fig.g.visible = false; }
    const leg = this.legs[this.leg], active = controls.filter((c, i) => c.seen && this.players[i] && !this.players[i].far), fly = this.mode === 'fly', there = this.duo?.side.pulse() ?? null;
    // Moves made before they could matter are forgotten.
    const did = this.players.map((p, i) => { if (p.far) return {}; const c = controls[i], o = { flap: c.flaps > p.flaps, jump: this.soaring ? c.hops > p.hops : c.jumps > p.jumps, stroke: c.strokes > p.strokes || c.flaps > p.flaps }; p.flaps = c.flaps; p.jumps = c.jumps; p.hops = c.hops; p.strokes = c.strokes; return o; });
    this.fact = Math.max(0, this.fact - dt);
    while (this.cues.length && this.cues[0].D < this.d) { const q = this.cues.shift(); if (this.d - q.D < 6) this.emit('hint', { ...q, now: true }); }

    let want = 0;
    if (this.state === 'ready') {
      if (this.duo && !this.duo.set) { this.stateT = Math.min(this.stateT, -2.6); this.gate = 0; }        // the other house is still building its world
      if (this.stateT > 0.3) this.hint('out', 'Arms out like wings!', 'out');
      this.gate = active.some((c) => c.armsOut) ? this.gate + dt : Math.max(0, this.gate - dt);
      if (this.gate > 0.9 || this.stateT > 14 || (there && there.state !== 'ready')) { this.go('play'); this.emit('takeoff'); this.players.forEach((p) => { p.vy = 9; }); this.hint('tilt', fly ? 'Tilt to turn!' : 'Lean to steer!'); this.launch(); }
    } else if (this.state === 'cliff') {
      this.hint('jump', this.legs[this.leg + 1].plunge ? 'Jump off!' : 'Jump to fly!', 'cliff');
      if (did.some((q) => q.jump || q.flap) || this.stateT > 9 || there?.leg > this.leg) {
        this.leg++; this.go('play'); this.emit('leg', this.leg); this.emit('takeoff'); this.players.forEach((p) => { p.vy = 10; p.air = 0; }); this.overEdge(); this.launch();
      }
    } else if (this.state === 'dive') {
      // Up, over, and head first into the water. Behind the splash, the world changes to the one below.
      want = FLY.speed * this.pace * 0.9;
      if (this.under) { if (this.stateT > COVER) { this.under = false; this.nextLeg(); } }
      else if (this.mine.every((p) => p.y < WATER + 0.4) || this.stateT > 2.6) { this.under = true; this.stateT = 0; this.emit('plunge'); }
    } else if (this.state === 'surface') {
      want = this.v; if (this.stateT > COVER) this.nextLeg();
    } else if (this.state === 'play') {
      if (this.legs[this.leg + 1]?.type === 'swim' && this.d >= leg.to - SHORE) { this.go('dive'); this.hint('jump', 'Dive in!'); this.players.forEach((p) => { p.vy = 8.5 + p.y * 0.1; p.wet = false; p.lift = 0; }); }
      if (this.falling) {
        want = this.pace * (this.went < 9 ? 9 : this.went < this.path.pull + 8 ? 29 : 21);        // hang at the edge, then drop, then level out along the street
      } else if (fly) {
        want = FLY.speed * this.pace * (1 + 0.2 * Math.max(0, ...this.players.map((p) => p.dive)));
      } else if (this.mode === 'swim') {
        want = SWIM.speed * this.pace * (0.85 + 0.25 * Math.max(0, ...this.players.map((p) => p.swim)));        // big arm strokes are only a bonus
      } else if (this.mode === 'surf') {
        want = SURF.speed * this.pace;
      } else if (this.mode === 'board') {
        want = BOARD.speed * this.pace * (1 + 0.3 * this.players.reduce((s, p) => s + p.tuck, 0) / this.players.length);        // bending low goes faster
      } else {
        want = RUN.speed * 0.8 * this.pace;        // the running happens by itself: nobody has to run on the spot
      }
      if (this.state === 'play' && this.d >= leg.to - 0.5) {
        if (this.leg === this.legs.length - 1) { this.go('done'); this.emit('arrive'); }
        else if (this.mode === 'swim') { this.go('surface'); this.emit('plunge'); this.emit('splash'); }
        else if (leg.type === 'board' && this.legs[this.leg + 1].type === 'fly') { this.leg++; this.emit('leg', this.leg); this.liftOff(); this.emit('hint', { kind: 'duck', words: 'Fly! Bend low to dive!' }); }        // the ramp does the jumping
        else if (fly && this.legs[this.leg + 1].type === 'fly') { this.leg++; this.emit('leg', this.leg); if (this.legs[this.leg].plunge) { this.overEdge(); this.launch(); } }        // from one flight into the next without stopping
        else if (this.legs[this.leg + 1].type !== 'fly') this.nextLeg();
        else this.go('cliff');
      }
    }
    this.v += (1 - Math.exp(-dt / (want > this.v ? 0.6 : 0.35))) * (want - this.v);
    const ends = leg.to - this.d;
    if (this.state === 'play' && (this.leg === this.legs.length - 1 || (!fly && leg.type !== 'board' && this.legs[this.leg + 1]?.type === 'fly' && this.mode !== 'swim'))) this.v = Math.min(this.v, Math.max(1.5, ends * 0.9));
    this.gap = this.gapTo(there); this.extra = this.state === 'play' && there ? catchUp(this.gap, this.v, dt) : 0;        // stay beside the other house
    const before = this.jump, moved = this.state === 'play' || this.state === 'dive' ? this.advance(this.v * dt + this.extra, leg.to) : 0; if (this.jump && !before && this.leg === leg.i) this.liftOff();
    this.crew.rotation.x = this.tilt; this.crew.updateMatrixWorld(); this.controls = controls;

    this.players.forEach((p, i) => { const news = p.far ? this.newsOf(p, there) : null; if (news) this.follow(p, news, dt, real); else this.movePlayer(p, p.far ? NOBODY : controls[i], did[i], dt, real); });
    for (const p of this.mine) for (const q of this.players) {       // gentle elbow room (in real time, like the steering it holds back)
      const dx = q.x - p.x, need = (this.soaring ? 2.2 : 2) - Math.abs(dx);
      if (q.i > p.i && need > 0 && Math.abs(q.y - p.y) < 1.8) { const push = (dx < 0 ? -1 : 1) * need * Math.min(0.5, real * 5), lim = this.soaring ? FLY.x : RUN.x; if (!q.far) q.x = clamp(q.x + push, -lim, lim); p.x = clamp(p.x - push * (q.far ? 2 : 1), -lim, lim); }        // only the other house moves its own flyers
    }
    this.track.position.set(0, -this.B, this.d); this.lockShadows();
    this.fillGround(); this.spawn(); this.moveWater(); this.moveSwimAndSurf(dt); this.moveThings(dt); this.moveLoose(dt); this.moveSparks(dt); this.moveDust(dt); this.moveRings(dt);
    if (this.snow) { const a = this.snow.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let y = a.getY(i) - dt * 3, z = a.getZ(i) + this.v * dt; if (y < 0) y += 26; if (z > 10) z -= 88; a.setY(i, y); a.setZ(i, z); } a.needsUpdate = true; }
    this.placeCamera(real); this.moveTrails(dt, moved); if (this.hill) { this.riders.draw(); this.dusk.move(); }
    // The edges of the picture streak when the world really is going by fast: not in slow motion, and most of all in a dive.
    const g = this.rig, calm = 0.45 + 0.55 * Math.min(1, this.lively), dives = this.players.reduce((s, p) => s + p.dive, 0) / this.players.length;        // a dive counts by how many are diving
    const fast = this.state !== 'play' ? 0 : Math.min(1, g.kick * 0.018 + (fly ? (clamp((this.v / FLY.speed - 0.6) * 0.45, 0, 0.45) + dives * 0.55) * g.warp + g.low * 0.14 : this.mode === 'board' ? clamp((this.v / BOARD.speed - 0.85) * 0.7, 0, 0.3) : 0)) * calm;        // never more blur than a full dive used to give
    this.rush += (1 - Math.exp(-real / 0.3)) * (fast - this.rush);
  }

  // `real` is the time that really went by: steering keeps to it, so slow motion never makes a traveller slow to turn.
  movePlayer(p, c, did, dt, real = dt) {
    const leg = this.legs[this.leg], swim = leg.type === 'swim', jump = this.jump, board = leg.type === 'board' && !jump, flying = (leg.type === 'fly' || swim || !!jump) && this.state === 'play', near = (jump?.land ?? leg.to) - this.d, next = this.legs[this.leg + 1], diving = this.state === 'dive' || this.state === 'surface';
    p.bump = Math.max(0, p.bump - dt); p.away = !c.seen;        // things in the way never bump somebody who has stepped out of the picture
    const alone = !c.seen;                         // nobody there: the character drifts home and waits
    let steer = alone ? clamp((p.home - p.x) * 0.3, -1, 1) : flying ? c.steer : leg.type === 'surf' || board ? clamp(c.steer + c.runSteer * 0.6, -1, 1) : clamp(c.runSteer + c.steer * 0.7, -1, 1);
    if (this.state !== 'play') steer = clamp((p.home - p.x) * 0.5, -1, 1);
    const reach = flying ? FLY.x : RUN.x, top = flying ? 9.5 : 7.5;
    p.vx += (1 - Math.exp(-real / 0.16)) * (steer * top - p.vx);
    p.x = clamp(p.x + p.vx * real, -reach, reach);
    if (Math.abs(p.x) >= reach) p.vx *= 0.5;
    p.roll = clamp(p.vx / top, -1, 1);

    // Whoever is working hardest pulls out in front.
    const others = this.players.length > 1 && this.state === 'play' && !alone, effort = others ? this.tryHard(p, dt) : 0;
    p.ahead += (1 - Math.exp(-dt / 0.5)) * ((others ? clamp(p.stagger + (effort - this.effort) * 5, -2.6, 3) : 0) - p.ahead);
    p.swim = Math.max(0, p.swim - dt * 0.42);

    if (flying && swim) {
      if (did.stroke && !alone) { p.swim = Math.min(1, p.swim + 0.42); this.emit('stroke'); this.burst(p.x, p.y + 0.6, -p.ahead, ['#ffffff', '#c9f1fb'], 3, 2); }
      if (Math.random() < dt * (did.stroke && !alone ? 400 : 5 + p.swim * 14)) this.puff(p.x + (Math.random() - 0.5) * 1.6, p.y + 0.3, -p.ahead, '#e9fcff', { n: did.stroke ? 5 : 1, size: 0.3, push: 0.8, rise: 1.6, life: 1.5, alpha: 0.75, lift: 0.9 });      // bubbles
      const sinking = this.stateT < 0.8;          // the end of the dive: down through a cloud of bubbles
      const { duck } = sinking ? { duck: 1 } : rise(p, c, did, real, { ...this.air(), alone });
      if (sinking) { p.y += p.vy * dt; p.vy *= Math.exp(-dt * 0.9); }
      p.dive += (1 - Math.exp(-dt / 0.15)) * (duck - p.dive); p.air = 1; p.pace = 0;
    } else if (flying) {
      const landing = near < 30 && (!!jump || (next?.type !== 'fly' && next?.type !== 'swim'));
      const floor = landing ? 1.55 : FLY.floor + (this.d < leg.from + 60 ? 2.4 * smooth(2, 26, this.d - leg.from) : 0);
      let duck = 0;
      if (landing && this.hill && (jump || next)) settle(p, near, this.v, dt);
      else if (landing) { const down = -(p.y - 1.5) / Math.max(0.35, near / Math.max(4, this.v)) * 1.3; p.vy += (1 - Math.exp(-dt / 0.12)) * (down - p.vy); p.y += p.vy * dt; if (p.y < floor) { p.y += (floor - p.y) * Math.min(1, dt * 9); p.vy = Math.max(p.vy, 0); } }
      else {
        const go = rise(p, c, did, real, { ...this.air(), floor, alone }); duck = this.tilt < -0.7 ? 1 : go.duck;        // in real time, so slow motion never makes a jump feel late
        if (go.event) { this.emit(go.event); if (go.event === 'jump') this.puff(p.x, p.y - 0.8, 0.4 - p.ahead, '#ffffff', { n: 7, size: 0.7, push: 1.6, rise: 0.4, life: 0.6, alpha: 0.5 }); }
      }
      p.dive += (1 - Math.exp(-real / 0.1)) * (duck - p.dive);
      p.air = 1; p.pace = 0;
    } else if (diving) {
      // Over the top and down, head first. Each traveller makes their own splash.
      if (this.state === 'dive') { p.vy -= 21 * dt; p.y = Math.max(WATER - 2.4, p.y + p.vy * dt); }
      p.dive += (1 - Math.exp(-dt / 0.12)) * ((p.vy < 2 ? 1 : 0) - p.dive); p.air = 1; p.pace = 0;
      if (this.state === 'dive' && !p.wet && p.y < WATER + 0.5) { p.wet = true; this.emit('splash'); this.ring(p.x, WATER + 0.3, -p.ahead, '#ffffff', 4, 0.6); this.burst(p.x, 0.2, -p.ahead, ['#ffffff', this.country.water, '#d8f6ff'], 26, 9); this.puff(p.x, 0, -p.ahead, '#ffffff', { n: 26, size: 1.5, push: 3.2, rise: 7, life: 0.9, alpha: 0.8, lift: -9 }); }
    } else {
      p.dive = 0;
      const ground = 1.55 + (this.hill ? this.hill.wall(p.x, this.d + p.ahead) : 0), roofs = this.roofLeg === leg && this.roofs; p.wantJump = did.jump ? 0.3 : p.wantJump - dt;      // a jump that comes a moment early still counts
      if (p.wantJump > 0 && !alone && p.air < 0.05 && this.state === 'play') { p.vy = 10.4; p.air = 0.1; p.wantJump = 0; this.emit('jump'); if (roofs) this.leap(p); }
      if (alone && roofs && p.air < 0.05 && this.state === 'play') { const g = nextGap(this.roofs, this.d + p.ahead); if (g && g.from - this.d - p.ahead < 1.5) { p.air = 0.1; this.leap(p); } }        // nobody there: the character hops across alone
      p.vy -= 21 * dt; p.y += p.vy * dt; if (board && p.air < 0.05 && p.vy <= 0) { p.y = ground; p.vy = 0; }        // a board hugs the snow, up the sides of the half-pipe and down again
      const gap = roofs && this.state === 'play' ? gapAt(this.roofs, this.d + p.ahead) : null;
      if (gap && p.wantJump > 0 && !alone && p.leapt !== gap.i) { p.wantJump = 0; p.air = 0.1; this.leap(p); this.emit('jump'); }        // a jump that comes a moment late still counts
      if (gap) {        // over the gap between two roofs. Nobody falls: whoever misses the jump is bounced back up, and loses a few coins
        if (p.y < ground - 1.1) { const missed = p.leapt !== gap.i; p.leapt = gap.i; p.vy = clamp(10.5 * (gap.to + 1.5 - this.d - p.ahead) / Math.max(4, this.v), 6.5, 13); if (missed) { p.bump = 0.7; this.emit('bump', p); this.spill(p); } this.burst(p.x, p.y - 0.6, -p.ahead, ['#ffffff', '#ffd84a'], 10, 4); }
        p.air = Math.max(0.1, p.y - ground);
      } else if (p.y <= ground) { if (p.air > 0.05 && p.vy < -4) { this.emit('land'); this.burst(p.x, 0.3, -p.ahead, ['#ffffff', this.legs[this.leg].colors[0]], 8, 3); this.puff(p.x, 0.2, -p.ahead, this.ground0(), { n: 12, size: 0.9, push: 2.6, rise: 1.4, alpha: 0.5 }); } p.y = ground; p.vy = 0; p.air = 0; } else p.air = p.y - ground;
      p.pace = leg.type === 'surf' || board ? 0 : this.state === 'play' ? clamp(this.v / (RUN.speed * 0.85), 0, 1) : 0;
    }
    this.pose(p, c, dt);
  }
  // How hard somebody is working, which also counts toward everybody's average.
  tryHard(p, dt) {
    const type = this.legs[this.leg].type, effort = type === 'board' && !this.jump ? 0.5 + p.tuck * 0.4 : type === 'run' ? 0.5 : type === 'swim' ? p.swim : 0.5 + p.dive * 0.5;
    this.effort = (this.effort ?? 0.5) + (effort - (this.effort ?? 0.5)) * Math.min(1, dt * 1.5 / this.players.length); return effort;
  }
  // A flyer in the other house. Their own game decides where they are. Here they are drawn there, smoothly, and nothing bumps them.
  // No fresh news, or still on another part of the trip? Then null, and the figure flies along by itself.
  // The friends have hung up: their birds fly off, and take their coins along.
  farewell() { if (this.bye || this.mine.length === this.players.length) return; this.bye = 0.01; for (const e of this.list) if (e.kind === 'coin' && this.players[e.owner]?.far) e.gone = true; }
  newsOf(p, there) { return there && there.leg === this.leg && !/dive|surface/.test(this.state + there.state) ? this.duo.side.far(p.i - this.duo.mine) : null; }
  follow(p, q, dt, real) {
    const k = 1 - Math.exp(-real / 0.07), run = this.legs[this.leg].type === 'run';
    p.x += (q.x - p.x) * k; p.y += (q.y - p.y) * k; p.ahead += (q.ahead + clamp(this.gap, -4, 4) - p.ahead) * k; p.dive += (q.dive - p.dive) * k; p.roll += (clamp(q.vx / (this.soaring ? 9.5 : 7.5), -1, 1) - p.roll) * k;
    Object.assign(p, { vx: q.vx, vy: q.vy, air: q.air, swim: q.swim, bump: q.bump, away: !q.c.seen, pace: run && this.state === 'play' ? clamp(this.v / (RUN.speed * 0.85), 0, 1) : 0 });
    if (q.coins !== p.coins) { p.coins = q.coins; this.emit('tally', p); } if (this.state === 'play' && !p.away) this.tryHard(p, dt); this.pose(p, q.c, dt);
  }
  // Puts the figure where its player is, with the player's own arms.
  pose(p, c, dt) {
    const leg = this.legs[this.leg], swim = leg.type === 'swim', flying = (leg.type === 'fly' || swim || !!this.jump) && this.state === 'play', diving = this.state === 'dive' || this.state === 'surface', alone = !c.seen;
    const f = p.fig, wob = p.bump > 0 ? Math.sin(p.bump * 26) * p.bump : 0, off = p.far && this.bye ? this.bye ** 2 : 0;
    f.g.position.set(p.x, p.y + (p.pace && !p.air ? Math.abs(Math.sin(f.phase)) * 0.1 : 0), -p.ahead);
    f.g.rotation.set(this.state === 'dive' ? clamp(p.vy * 0.07, -1.1, 0.5) : 0, this.state === 'done' ? 0 : -p.roll * 0.25, wob * 0.8);
    const low = !this.hill && !flying && !diving && !p.air && !alone && c.duck > 0 ? 1 : 0; p.low = (p.low ?? 0) + (1 - Math.exp(-dt / 0.08)) * (low - (p.low ?? 0));        // on foot, a duck makes you small
    f.g.scale.set(1.12, 1.12 * (1 - 0.4 * p.low), 1.12); f.g.position.y -= 0.6 * p.low;
    if (off) { f.g.position.y += off * 2.2; f.g.position.z -= off * 3; }
    f.update(dt, this.t, { mode: flying || diving || off ? 'fly' : 'run', c, roll: flying ? p.roll : p.roll * 0.35, dive: p.dive, air: flying || diving ? 0 : p.air, pace: p.pace }); if (this.hill) this.riders.move(p, c, dt, !flying);
    const foot = Math.sign(Math.sin(f.phase)); if (leg.type === 'run' && !leg.roofs && !p.air && p.pace > 0.08 && foot !== p.foot) this.footstep(p, foot); p.foot = foot;
    if (flying && !swim && p.y < 3.4 && this.dry(this.d) < 0.3 && Math.random() < dt * 40) this.puff(p.x + (Math.random() - 0.5) * 2.4, WATER + 0.2, 0.6 - p.ahead, '#ffffff', { n: 2, size: 0.5, push: 1.4, rise: 2.6, life: 0.7, alpha: 0.55 });
    if (flying && !swim && p.y < 2.7 && this.dry(this.d) > 0.7 && Math.random() < dt * 24) this.puff(p.x + (Math.random() - 0.5) * 2.2, 0.25, 0.7 - p.ahead, this.ground0(), { n: 1, size: 0.8, push: 1.3, rise: 1.2, life: 0.8, alpha: 0.36 });
  }

  // The lowest and highest anyone can fly right now, and how high standing up tall is.
  air() { return this.mode === 'swim' ? { floor: 1.4, roof: 10.5, stand: 9, home: 6.5, power: 0.75 } : this.jump && this.jump.span < 120 ? { floor: FLY.floor, roof: 9.5, stand: 7.4, home: 5 } : this.falling ? { floor: FLY.floor, roof: 7.5, stand: 5.6, home: 4.4 } : { floor: FLY.floor, roof: FLY.roof, stand: FLY.stand, home: FLY.cruise }; }

  // A crash knocks a few coins loose, like in a racing game. They bounce away.
  spill(p) {
    const n = Math.min(CRASH, p.coins); if (!n || p.far) return;
    p.coins -= n; this.emit('spill', { p, n });
    for (let i = 0; i < n; i++) { const o = this.build({ kind: 'coin', owner: p.i }), a = (i + 0.5) / n * Math.PI; o.position.set(p.x, p.y + 0.6, -p.ahead); this.crew.add(o); this.loose.push({ o, life: 1.5, v: new THREE.Vector3(Math.cos(a) * 6, 7 + Math.sin(a) * 4, 2 + Math.random() * 3) }); }
  }
  moveLoose(dt) {
    this.loose = this.loose.filter((q) => {
      q.life -= dt; q.v.y -= 20 * dt; q.o.position.addScaledVector(q.v, dt); q.o.rotation.y += dt * 9;
      if (q.o.position.y < 0.4 && q.v.y < 0) q.v.y *= -0.6;
      q.o.visible = q.life > 0.5 || Math.floor(q.life * 16) % 2 === 0;
      if (q.life <= 0) this.crew.remove(q.o); return q.life > 0;
    });
  }

  // Things that have gone by are taken away once they are behind the camera, even when it has stepped well back.
  moveThings(dt) {
    const step = this.v * dt + Math.max(0, this.extra ?? 0) + 0.9;
    for (let n = this.live.length - 1; n >= 0; n--) {
      if (this.live[n].kind !== 'drift') this.live[n].o.visible = this.live[n].deep ? this.wet > 0.5 : this.live[n].kind !== 'scene' || this.wet < 0.5;       // the reef stays out of sight until you are under
      const e = this.live[n], z = e.s === undefined ? this.d - e.D : this.went - e.s, o = e.o;
      if (z > (/coin|gem/.test(e.kind) ? 5 : e.kind === 'crane' ? 34 : e.kind === 'scene' ? 44 + (e.ahead ?? 0) + (e.wide ?? 0) * 0.6 : e.kind === 'landmark' ? 30 : Math.max(16, this.eye.z + 3)) || e.gone) { this.track.remove(o); o.userData.drop?.(); if (e.name === 'cliffs') o.traverse((m) => m.geometry?.dispose()); this.live.splice(n, 1); if (/pillar|arch|hurdle|animal|landmark/.test(e.kind)) o.traverse((q) => q.geometry?.dispose()); continue; }
      o.userData.move?.(this.t, e, this, dt);        // cabins on the lift, people waving, creatures in the trees
      if (e.kind === 'coin' || e.kind === 'gem') {
        o.rotation.y = this.t * 3 + e.D * 0.25;
        if (z < -17 || z > step + 3) continue;
        const oy = e.rides ? o.position.y - this.base(e.D) : e.s === undefined ? o.position.y - this.B : e.y;        // how high it is, as the travellers see it
        // Coins lean toward their owner: small hands, big help. Gems go to whoever gets there first.
        let best = null, bd = 99;
        for (const p of e.kind === 'coin' ? [this.players[e.owner]] : this.mine) { const d = Math.hypot(p.x - o.position.x, (p.y - oy) * (this.mode === 'run' ? 0.7 : 1)); if (d < bd) { bd = d; best = p; } }
        const pz = z + best.ahead;
        if (pz > step) continue;
        if (pz > -7 && bd < 2.4) { const k = 1 - Math.exp(-dt * 9); if (e.s === undefined) { o.position.x += (best.x - o.position.x) * k; o.position.y += (best.y - oy) * k; } else { e.x += (best.x - e.x) * k; e.y += (best.y - e.y) * k; this.onPath(o, e); } }
        if (pz > -1.4 && bd < 1.5) {
          const gem = e.kind === 'gem'; e.gone = true; if (best.far) { this.burst(o.position.x, oy, -best.ahead, ['#ffd84a', '#ffffff'], 4, 4); continue; }        // theirs: counted over there
          best.coins += gem ? 5 : 1;
          if (gem) { this.rig.punch += 2.5 * this.zip; if (this.zip > 1.1) this.slowmo(0.65, 0.1, 3.5); this.ring(o.position.x, oy, -best.ahead, '#ff8cc4'); }
          this.burst(o.position.x, oy, -best.ahead, gem ? ['#ff4fa0', '#ffffff', '#ffc62e'] : ['#ffd84a', '#ffffff'], gem ? 18 : 5, gem ? 7 : 4);
          this.emit(gem ? 'gem' : 'coin', best);
        }
      } else if (e.kind === 'pillar' || e.kind === 'arch') {
        if (z < -6 || z > 5) continue;
        if (e.kind === 'arch' && !e.slowed && z > -0.4 - this.v * 0.15) { e.slowed = true; if (this.players.some((p) => p.y < e.h - 0.5)) this.slowmo(0.55, 0.32, 7); }      // flying under: slow... then snap!
        for (const p of this.mine) {
          const pz = z + p.ahead; if (p.bump > 0 || pz < -2.2 || pz > 1.5) continue;
          let hit = 0;
          if (e.kind === 'pillar') { const dx = p.x - e.x; if (Math.abs(dx) < e.r + 0.75 && p.y < e.h) hit = Math.sign(dx) || 1; }
          else { const over = p.y > e.h - 0.5 && p.y < e.h + 2.6; if (Math.abs(p.x) > e.w - 0.6 && p.y < e.h + 2) hit = -Math.sign(p.x); else if (over) { p.vy = p.y > e.h + 1 ? 4 : -4; p.bump = 0.7; this.emit('bump', p); this.spill(p); } }
          if (hit) { p.vx = hit * 15; p.x += hit * 0.5; p.bump = 0.8; this.v *= 0.55; this.emit('bump', p); this.spill(p); this.burst(p.x, p.y + 0.6, -p.ahead, ['#ffffff', '#ffd84a'], 8, 5); }
        }
      } else if (e.kind === 'hurdle') {
        if (z > -Math.max(13, this.v * 1.25) && !e.told && !this.soaring) { e.told = true; this.hint('jump', 'Jump!'); }
        if (z < -5 || z > 5 || this.soaring) continue;
        for (const p of this.mine) if (!p.bump && !p.away && Math.abs(z + p.ahead) < 0.8 && Math.abs(p.x - e.x) < e.w / 2 + 0.3 && p.air < 0.75) { p.bump = 0.7; if (p.air < 0.75) { p.vy = 7.4; p.air = 0.8; } this.v *= 0.6; this.emit('bump', p); this.spill(p); }
      } else if (e.kind === 'block') {        // on a roof: hop over it, or go round
        if (e.style === 'vent' && z > -60 && Math.random() < dt * 5) this.puff(e.x, e.h, z, '#ffffff', { n: 1, size: 1.1, push: 0.5, rise: 2.2, life: 1.5, alpha: 0.32, lift: 0.8 });
        if (z < -5 || z > 5 || this.soaring) continue;
        for (const p of this.mine) if (!p.bump && !p.away && Math.abs(z + p.ahead) < 1.2 && Math.abs(p.x - e.x) < e.w / 2 + 0.35 && p.air < e.h - 0.5) this.knock(p, Math.sign(p.x - e.x) || 1);
      } else if (e.kind === 'beam') {        // slide under it. A good bend is enough: it need not be a quick one
        if (z < -5 || z > 5 || this.soaring) continue;
        this.mine.forEach((p, i) => { if (!p.bump && !p.away && Math.abs(z + p.ahead) < 0.9 && !(this.controls?.[i]?.duck > 0) && p.tuck < 0.4) this.knock(p, -Math.sign(p.x) || 1); });
      } else if (e.kind === 'crane') {
        const a = Math.sin(this.t * 1.75 + e.phase) * 0.275, x = Math.sin(a) * CABLE; o.userData.swing.rotation.z = a;
        if (z < -5 || z > 5 || this.soaring) continue;
        this.mine.forEach((p, i) => { if (!p.bump && !p.away && Math.abs(z + p.ahead) < 1.1 && Math.abs(p.x - x) < 1.75 && p.air < 2.1 && !(this.controls?.[i]?.duck > 0)) this.knock(p, Math.sign(p.x - x) || 1); });
      } else if (e.kind === 'drift') {
        o.visible = this.wet > 0.6 && this.leg === e.leg; o.position.x += Math.sin(e.turn) * dt * 1.6; o.position.y = e.y + Math.sin(this.t * 1.3 + e.D) * 0.5;
      } else if (e.kind === 'animal') {
        e.move(this.t); if (this.hill && e.beside) o.position.y = e.rides ? this.base(e.D) + (e.y ?? 0) + (e.rose ?? 0) : this.height(e.x, e.D);        // keeps to the slope
        if (e.beside && z > -26 && !e.left) {      // keeps you company for a while, then heads off
          e.with = (e.with ?? 0) + dt;
          if (e.with < 8 && this.state === 'play') { e.D += this.v * dt * clamp((z + 26) / 8, 0, 1); o.position.z = -e.D; } else e.left = true;
        }
        if (e.left) { o.position.x += Math.sign(e.x) * dt * 5; if (e.flying) { o.position.y += dt * 4; e.rose = (e.rose ?? 0) + dt * 4; } }
        if (z > -48 && !e.met) { e.met = true; this.fact = 7; this.emit('animal', e); }
      }
    }
    if (this.state === 'done' && this.open && this.chest) {
      const { hinge, loot } = this.chest.userData; loot.visible = true; hinge.rotation.x += (1 - Math.exp(-dt / 0.2)) * (-1.9 - hinge.rotation.x);
      if (Math.random() < dt * 14) this.burst(0, 2.8, -10, ['#ffc62e', '#ff4fa0', '#31c4d8', '#7bd14a', '#ffffff'], 6, 9);
    }
  }

  // A soft bump on the roofs: a hop to one side, and a few coins lost.
  knock(p, way) { p.bump = 0.7; p.vy = 7.4; p.air = 0.8; p.vx = way * 10; this.v *= 0.8; this.emit('bump', p); this.spill(p); this.burst(p.x, p.y + 0.4, -p.ahead, ['#ffffff', '#ffd84a'], 8, 5); }
  // A jump near the edge of a roof is always long enough to reach the next one.
  leap(p) {
    const at = this.d + p.ahead, g = gapAt(this.roofs, at) ?? nextGap(this.roofs, at); if (!g || g.from - at > 12) return;
    p.vy = clamp(10.5 * (g.to + 1.4 - at) / Math.max(5, this.v), 10.4, 17); p.leapt = g.i;
  }

  // The shadow picture slides along with the land in whole dots, so the edges of shadows do not shimmer as the ground goes by.
  lockShadows() {
    const { home, aim, across, up } = this.shade, cam = this.sun.shadow.camera, size = this.sun.shadow.mapSize, tx = (cam.right - cam.left) / size.x, ty = (cam.top - cam.bottom) / size.y;
    const drop = this.hill ? this.B : 0, sx = this.d * across.z - drop * across.y, sy = this.d * up.z - drop * up.y, ox = sx - Math.round(sx / tx) * tx, oy = sy - Math.round(sy / ty) * ty;        // the part of a dot left over
    this.sun.position.copy(home).addScaledVector(across, ox).addScaledVector(up, oy); this.sun.target.position.copy(aim).addScaledVector(across, ox).addScaledVector(up, oy);
  }

  // The camera chases from behind. It falls back when everyone surges ahead, comes down to skim the ground, banks into
  // turns, and goes wide in a rush. `dt` is real time, so slow motion never slows the camera itself.
  placeCamera(dt, snap = false) {
    const n = this.players.length, ax = this.players.reduce((s, p) => s + p.x, 0) / n, ay = this.players.reduce((s, p) => s + p.y, 0) / n;
    const done = this.state === 'done', play = this.state === 'play', fly = this.mode === 'fly' && play, swim = this.mode === 'swim' && !done, g = this.rig, zip = this.zip;
    const ys = this.players.map((p) => p.y), xs = this.players.map((p) => p.x), lo = Math.min(...ys), hi = Math.max(...ys);
    // Chase cam: each trip opens beside the travellers, then swings round to its place behind them.
    // The swing keeps its own clock, so taking off early does not cut it short: it carries on round at the same easy pace.
    g.swing = this.state === 'ready' ? this.stateT : g.swing + dt;
    const soft = Math.min(1, zip), swing = this.state === 'ready' || play ? (1 - smooth(-2.3, -0.3, g.swing)) * 0.62 * soft : 0;        // soft 0: the plain camera of old, standing still behind
    if (swing > 0 && !this.swung) { this.swung = true; snap = true; }
    const ease = (t) => (snap ? 1 : 1 - Math.exp(-dt / t)), k = ease(0.35);
    const want = done ? [0, 4.2, 9.5, 0, 2.2, -10] : fly ? [ax * 0.55, ay * 0.72 + 3.4, 11.5, ax * 0.42, ay * 0.72 + 0.6, -12]
      : swim ? [ax * 0.55, ay * 0.6 + 3, 11, ax * 0.42, ay * 0.7 + 0.8, -12]
      : this.state === 'dive' ? [ax * 0.5, Math.max(1.6, ay * 0.55 + 2.2), 9.5, ax * 0.4, Math.max(-0.4, ay * 0.8), -6]        // follow them down to the water
      : this.state === 'cliff' && this.legs[this.leg + 1]?.plunge ? [ax * 0.5, 6.4, 9, ax * 0.4, -3.2, -9]        // look over the edge
      : !play ? [ax * 0.5 + Math.sin(this.t * 0.45) * 1.5 / n * soft, mix(5.2, 4.1, soft), mix(10.5, Math.min(10.5, 7.6 + n), soft), ax * mix(0.35, 0.4, soft), mix(1.7, 2, soft), -10]       // waiting to take off: come in close
      : this.mode === 'board' ? [ax * 0.5, 4.9, 10.4, ax * 0.4, 1.9, -10]
      : this.mode === 'surf' ? [ax * 0.5, mix(5.2, 4.4, soft), mix(10.5, 10.3, soft), ax * mix(0.35, 0.38, soft), mix(1.7, 1.6, soft), -10] : [ax * 0.5, 5.2, 10.5, ax * 0.35, 1.7, -10];
    const nod = this.hill && !done ? this.hill.gaze(this.d) : 0; want[4] -= nod * 9;        // going downhill, look out over the slope and not only at it
    if (swing > 0) { const c = Math.cos(swing), s = Math.sin(swing), mid = ax * 0.45; for (const i of [0, 3]) { const x = want[i] - mid, z = want[i + 2]; want[i] = mid + x * c + z * s; want[i + 2] = z * c - x * s; } }
    // Low pass: when everyone swoops down near the ground or the waves, the camera comes down to skim along with them.
    // It starts down as a dive begins, settles in just after it, and lingers a moment while they pull back up.
    const sink = this.players.reduce((s, p) => s + Math.min(0, p.vy), 0) / n;
    const lowTo = fly ? smooth(4.1, 2.1, hi + sink * 0.3) * Math.min(1, zip * 1.2) : 0;        // by whoever is highest, so nobody is left above the picture
    g.low += (lowTo - g.low) * ease(lowTo > g.low ? 0.45 : 0.9);
    want[1] = mix(want[1], ay + 1, g.low * 0.9); want[4] = mix(want[4], ay + 0.35, g.low * 0.65); want[2] -= g.low * 1.4;
    // Friends far apart, high and low or side to side: step back so everybody stays in the picture.
    let step = 0;
    if (!done && n > 1) {
      const apart = Math.max(0, hi - lo - 3.5), wide = Math.max(0, Math.max(...xs) - Math.min(...xs) - 11);
      if (fly || this.mode === 'swim') { const mid = (lo + hi) / 2 - ay; want[1] += mid * 0.8 + apart * 0.25; want[4] += mid * 0.9; }
      step = apart * 0.95 + wide * 0.45; want[2] += step;
    }
    const room = 1 - clamp(step / 6, 0, 1);        // already standing well back: no falling behind or going wide on top of that
    // Turn and zoom a little toward a new animal while everyone keeps moving.
    const pal = !done && this.live?.find((e) => e.kind === 'animal' && e.met && this.d - e.D < -5 && this.d - e.D > -46), near = pal ? 1 : 0;
    this.pull += (near - this.pull) * Math.min(1, k * 0.7); if (pal) this.palX = pal.o.position.x;
    want[3] += clamp(this.palX ?? 0, -13, 13) * 0.32 * this.pull;
    // Chase: swing out behind a turn, and look into it.
    const drift = play ? this.players.reduce((s, p) => s + (p.bump > 0 ? 0 : p.vx), 0) / n * Math.min(1.3, zip) : 0;
    want[0] -= drift * 0.06; want[3] += drift * 0.12;
    // Lag: a burst of speed leaves the camera behind for a moment. Slowing down lets it catch up and crowd in.
    // A dive counts by how many are diving, so one traveller's swoop does not throw the picture about for everyone. A bump never moves the camera.
    const speed = this.v * g.warp, dive = fly ? this.players.reduce((s, p) => s + p.dive, 0) / n : 0, hurt = this.players.some((p) => p.bump > 0);
    if (hurt) g.pace = speed;
    g.pace += (speed - g.pace) * ease(1.1); g.dive += (dive - g.dive) * ease(1.3);
    g.lag += ((play && !hurt ? clamp((speed - g.pace) * 0.4 + (dive - g.dive) * 2.4, -0.6, 1.8) * Math.min(1.5, zip) * room : 0) - g.lag) * ease(0.22);
    // FOV kick: suddenly wide, then slowly back. A dive holds it open. (The animal zoom shares the same sum.)
    g.punch *= snap ? 0 : Math.exp(-dt / 0.75);
    const wide = Math.min(12, 6.5 * zip, g.punch + (dive * 4 + g.low * 2) * zip) * room;
    g.kick += wide > g.kick ? Math.min((wide - g.kick) * ease(0.07), (snap ? 99 : dt) * 25 * clamp(zip, 0.7, 1.4)) : (wide - g.kick) * ease(0.45);        // wide in about a quarter of a second, never in one jump
    const fov = 58 - 9 * this.pull + g.kick * (1 - this.pull); if (Math.abs(fov - this.camera.fov) > 0.02) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
    this.cam ??= want.slice(); want.forEach((w, i) => { this.cam[i] += (w - this.cam[i]) * (i === 1 ? ease(0.35 + 0.07 * soft - 0.08 * g.low) : i < 2 ? ease(0.35 + 0.07 * soft) : i > 2 ? ease(0.35 - 0.05 * soft) : k); });      // where it stands trails where it looks
    const [x, y, z0, lx, ly, lz] = this.cam, z = z0 + g.lag, floor = this.hill ? this.overSnow(x, y, z, nod) : this.falling ? -99 : Math.max(this.height(x, this.d - z), WATER + 0.25) + this.lift(this.d - z) - this.B + 1.05;        // never under the ground or the sea
    // Under an arch, or over it: the camera keeps to the travellers' side of the stone, and well clear of it. If some went over and
    // some under, it stays on the side it is already on. Which side is settled once, as the travellers pass the arch; the camera has
    // moved over by the time the stone reaches it, and eases back after.
    const eye = y + g.back * (y - ly) / (Math.hypot(x - lx, y - ly, z - lz) || 1);        // how high the camera really is, with its step back
    let gap = null; g.arch += ((play ? 1 : 0) - g.arch) * ease(0.4);        // only while travelling: an arch left behind never holds the camera once everyone has stopped
    for (const e of (this.arches ??= (this.list ?? []).filter((q) => q.kind === 'arch'))) {
      const at = this.d - e.D, off = at - z - g.back; if (at < 0 || off > 17) continue;
      if (e.camOver === undefined) { const up = ys.filter((h) => h > e.h + 1).length; e.camOver = up === n ? true : up === 0 ? false : eye > e.h + 1; }
      const near = smooth(0, Math.max(4, z + g.back - 3), at) * (1 - smooth(2.2, 17, off)) * g.arch;
      if (near > (gap?.near ?? 0)) gap = { near, lo: e.camOver ? e.h + 2.75 : -99, hi: e.camOver ? 99 : e.h - 0.7 };
    }
    const clear = (h) => Math.max(gap ? mix(h, clamp(h, gap.lo, gap.hi), gap.near) : h, floor);
    this.camera.position.set(x, clear(y), z); this.camera.lookAt(lx, ly, lz); this.sky.position.set(x, this.hill ? -40 * this.B / this.hill.way(0) : -this.B * 0.3, 0);
    // Banking: tilt the horizon into the turn. Everyone's lean is averaged, so friends turning opposite ways keep it level.
    // The tilt is small (about 3 degrees on Gentle, 5 on Regular, 8 at the very most) and never jerks; there is none on foot, and a bump does not count.
    // It levels out over the last stretch before a landing, so the horizon is flat again by the time anyone is on foot.
    const leg = this.legs[this.leg], next = this.legs[this.leg + 1], level = leg && (!next || /run|board/.test(next.type)) ? smooth(8, 30, leg.to - this.d) : 1;
    const lean = play ? this.players.reduce((s, p) => s + (p.bump > 0 ? 0 : p.roll), 0) / n : 0, tilt = Math.min(0.14, 0.0873 * zip * zip) * (fly ? 1 : /surf|board/.test(this.mode) ? 0.7 : swim ? 0.5 : 0) * level;
    const turn = (-lean * tilt - g.roll) * ease((tilt ? 0.45 : 0.3) / clamp(zip, 0.75, 1.3)), most = snap ? 9 : 0.21 * Math.min(1.4, zip) * dt;        // 12 degrees a second on Regular, 17 at the very most
    g.roll += clamp(turn, -most, most); this.camera.rotateZ(g.roll);
    // Whatever else is going on, nobody leaves the picture: if someone nears an edge, back straight away until they fit.
    this.camera.updateMatrixWorld(); const T = Math.tan(fov * Math.PI / 360), across = T * this.camera.aspect * 0.97; let back = 0;
    for (const p of this.players) { spot.set(p.x, p.y, -p.ahead).applyMatrix4(this.camera.matrixWorldInverse); back = Math.max(back, (Math.abs(spot.x) + 1.4) / across + spot.z, (Math.abs(spot.y) + 1) / (T * 0.92) + spot.z); }
    if (Number.isFinite(back)) g.back += (back - g.back) * ease(back > g.back ? 0.12 : 0.7);        // (a window with no size for a moment must not leave a bad number behind)
    this.camera.translateZ(g.back); this.camera.position.y = clear(this.camera.position.y);
    // Everything above is worked out as if forward were level. In the plunge the camera is then tipped over together with the travellers.
    (this.eye ??= new THREE.Vector3()).copy(this.camera.position); (this.facing ??= new THREE.Quaternion()).copy(this.camera.quaternion);
    if (this.hill) { const q = (this.nodding ??= new THREE.Quaternion()).setFromAxisAngle(aside.set(1, 0, 0), nod); this.camera.position.applyQuaternion(q); this.camera.quaternion.premultiply(q); this.eye.copy(this.camera.position); this.crew.worldToLocal(this.eye); this.facing.copy(this.crew.quaternion).invert().multiply(this.camera.quaternion); }
    else if (this.tilt) { this.camera.position.applyQuaternion(this.crew.quaternion); this.camera.quaternion.premultiply(this.crew.quaternion); }
  }
  // On the mountain: how low the camera may go. The snow behind is higher, and it may be passing over a ramp.
  overSnow(x, y, z, nod) { const D = this.d - z * Math.cos(nod) - y * Math.sin(nod); let top = -999; for (const q of [-1.5, 1, 4]) { const d = D + q; top = Math.max(top, this.hill.ground(x, d), this.hill.jumpAt(d) ? -999 : this.hill.way(d)); } return (top - this.B + z * Math.sin(nod)) / Math.cos(nod) + 1.5; }
  openChest() { this.open = true; }
  dispose() {
    this.water.dispose(); this.sun.shadow.dispose(); this.steps.material.map.dispose(); shared.uAir.value.set(0, -1000);
    this.scene.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if ((o.isMesh || o.isPoints) && o.geometry !== tuft) o.geometry.dispose(); });
    this.list.forEach((e) => { if (e.made && !e.o) e.made.traverse((q) => q.geometry?.dispose()); });
    this.cache?.forEach((o) => o.traverse((q) => q.geometry?.dispose()));
  }
}
