// Rainbow Race: everybody flies along a road of light through the stars, on one screen. Rings give a burst of speed, coins make
// you a little faster, and the road ends at a podium with a step for everyone. The rules are in race-rules.js; this is the picture.
import * as THREE from 'three';
import { plain } from './power.js';
import { skyLight } from './sky.js';
import { P, bake, group, Flyer, PLAYER_COLORS, coinModel } from './models.js';
import { clamp, blankControls } from './gestures.js';
import { rise, crouchFor } from './flight.js';
import { shared, grain, softDot, mix, smooth } from './surfaces.js';
import { RULES, PRIZES, Road, courseLength, plan, racer, advance, placing, elbows, friendly, burstFor, rivalsFor, praise, BEFORE, AFTER } from './race-rules.js';
import { photo } from './room-rules.js';
import { keepTime } from './tandem.js';

const LOOK = { name: 'Space', sky: { top: '#4a3f9e', low: '#c98be8', sun: '#fff1d8' }, peaks: '#3a2f78', water: '#3a2f78', legs: [{ colors: ['#5a4bb8'], ground: 'land' }], mood: { shade: [0.98, 0.97, 1.06], shine: [1.02, 1, 1], color: 1.12, contrast: 0.22 } };
const INTRO = 4.8, BEAT = 0.95, HALF = 9, SIZE = 1.32, STAGE = 96, SHOW = 9;
// The two friends who come along when there is only one player.
const PALS = [{ name: 'Comet', main: '#e9eefb', dark: '#7f8fc4', wing: ['#ffffff', '#b9c6f2', '#8fa1e6'], skin: '#a9d8e8' }, { name: 'Nova', main: '#7ff0dc', dark: '#2a9c9a', wing: ['#d8fff6', '#7ff0dc', '#43c4c9'], skin: '#d9c2f2' }];
const flyerIn = (colors) => { const at = PLAYER_COLORS.push(colors) - 1, f = new Flyer(at); PLAYER_COLORS.splice(at, 1); return f; };

// --- what things are drawn with. Made once, and shared by every race --------------------------
const uTime = { value: 0 }, uFine = { value: 1 }, uRush = { value: 0 };
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
const RAINBOW = 'vec3 rainbow(float t) { vec3 c = clamp(abs(fract(t + vec3(0., .667, .333)) * 6. - 3.) - 1., 0., 1.); return pow(c * c * (3. - 2. * c), vec3(1.15)); }\n';
const ink = (vertexShader, fragmentShader, extra = {}, uniforms = {}) => new THREE.ShaderMaterial({ uniforms: { uTime, uFine, uRush, ...uniforms }, vertexShader, fragmentShader: `uniform float uTime, uFine, uRush; ${RAINBOW}${fragmentShader}${END}`, ...extra });
const seeThrough = { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }, light = { ...seeThrough, blending: THREE.AdditiveBlending };
const WORLD = 'gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);';

const roadInk = ink(`attribute vec2 lay; varying vec2 vL; varying float vFar; void main() { vL = lay; vec4 at = modelViewMatrix * vec4(position, 1.); vFar = -at.z; gl_Position = projectionMatrix * at; }`, `
  varying vec2 vL; varying float vFar;
  void main() {
    float a = vL.x, s = vL.y, edge = abs(a), sway = sin(s * .021 + uTime * .5) * .5 + sin(s * .047 - uTime * .35) * .3;
    float t = (a * .5 + .5) * .86 + sway * .045 * (1. - edge * edge);
    float lane = fract(t * 7.), seam = smoothstep(.1, 0., min(lane, 1. - lane)) * (1. - smoothstep(60., 170., vFar));
    vec3 hue = rainbow(floor(t * 7.) / 7.7 + .0), soft = rainbow(t * .9), c = mix(hue, soft, .55);
    c = mix(c, vec3(.13, .07, .42), .4) * .78;                                                          // deep colors, so whoever flies over them stands out
    float run = .5 + .5 * cos(((s + edge * 9.) / 26. - uTime * .55) * 6.2832); c += (c * .7 + .05) * pow(run, 7.) * .6;       // arrows of light running ahead
    c += (soft * .5 + .5) * seam * .3;
    if (uFine > .5) {                                                                                  // stardust under the glass
      vec2 p = vec2(a * 14., s * 1.1), cell = floor(p); float pick = fract(sin(dot(cell, vec2(12.99, 78.23))) * 43758.5); vec2 q = fract(p) - vec2(.3 + pick * .4, .3 + fract(pick * 7.) * .4);
      c += step(.8, pick) * smoothstep(.16, 0., length(q)) * (.5 + .5 * sin(uTime * 3. + pick * 60.)) * (1. - smoothstep(30., 110., vFar)) * 1.1;
    }
    float rim = smoothstep(.9, .95, edge); c = mix(c, (soft * .75 + .4) * 1.75, rim);
    gl_FragColor = vec4(c, mix(.93, 1., rim) * (1. - smoothstep(380., 640., vFar)));`, { transparent: true, side: THREE.DoubleSide, forceSinglePass: true });
const ribbonInk = ink(`attribute vec2 lay; varying vec2 vL; varying float vFar; void main() { vL = lay; vec4 at = modelViewMatrix * vec4(position, 1.); vFar = -at.z; gl_Position = projectionMatrix * at; }`, `
  varying vec2 vL; varying float vFar;
  void main() { float e = abs(vL.x); vec3 c = rainbow(vL.x * .12 + vL.y * .004 - uTime * .08); c = mix(c * .8, vec3(1.) * 1.3, smoothstep(.82, .95, e)) * (.75 + .5 * pow(fract(vL.y * .02 - uTime * .6), 6.));
    gl_FragColor = vec4(c, .78 * smoothstep(8., 26., vFar) * (1. - smoothstep(260., 420., vFar)));`, seeThrough);
const ringInk = ink(`varying vec2 vU; varying vec3 vN; void main() { vU = uv; vN = normalMatrix * normal; ${WORLD} }`, `varying vec2 vU; varying vec3 vN;
  void main() { float run = pow(.5 + .5 * cos(vU.x * 18.85 - uTime * 7.), 3.); vec3 c = mix(vec3(.05, .75, 1.), vec3(1.), run * .8) * (1.5 + run * .9); gl_FragColor = vec4(c * (.75 + .35 * max(0., normalize(vN).z)), 1.);`);
// The arrows inside a ring, and on the road under it.
const arrowInk = ink(`varying vec2 vU; void main() { vU = uv * 2. - 1.; ${WORLD} }`, `varying vec2 vU; uniform float uPad;
  void main() { vec2 p = vU; float far = uPad > .5 ? 1. : smoothstep(1., .82, length(p)), q = p.y * (uPad > .5 ? 2.2 : 1.35) - abs(p.x) * -.75 - uTime * 1.7, f = fract(q), bar = smoothstep(0., .1, f) * smoothstep(.5, .4, f) * smoothstep(.86, .74, abs(p.x));
    float a = uPad > .5 ? bar * smoothstep(1., .55, abs(p.y)) * .95 : bar * far * .62 + far * .1; if (a < .01) discard; gl_FragColor = vec4(mix(vec3(.1, .85, 1.), vec3(1.), bar * .55) * 1.35, a);`, { ...seeThrough, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }, { uPad: { value: 0 } });
const padInk = arrowInk.clone(); Object.assign(padInk.uniforms, { uTime, uFine, uRush, uPad: { value: 1 } });
Object.assign(arrowInk.uniforms, { uTime });
const trailInk = ink('attribute vec4 ink; attribute float edge; varying vec4 vC; varying float vE; void main() { vC = ink; vE = edge; ' + WORLD + ' }', `varying vec4 vC; varying float vE;
  void main() { float a = vC.a * (1. - vE * vE); if (a < .004) discard; vec3 c = vC.r > 1.5 ? rainbow(vE * .42 + .45) * 1.35 + .1 : vC.rgb; gl_FragColor = vec4(c, a);`, seeThrough);
const sparkInk = ink(`attribute vec4 ink; attribute float size; varying vec4 vC; uniform float uH; void main() { vec4 at = modelViewMatrix * vec4(position, 1.); vC = ink; vC.a *= smoothstep(3., 10., -at.z); gl_Position = projectionMatrix * at; gl_PointSize = clamp(size * uH / max(.5, -at.z), 0., 90.); }`, `varying vec4 vC;
  void main() { vec2 p = gl_PointCoord * 2. - 1.; float r = length(p), a = vC.a * (smoothstep(1., 0., r) * .7 + smoothstep(.45, .1, r)); if (a < .01) discard; gl_FragColor = vec4(vC.rgb * 1.3, a);`, light, { uH: { value: 700 } });
const starInk = ink(`attribute vec3 tint; attribute float size; varying vec3 vC; varying float vK; uniform float uH; void main() { vC = tint; vK = size; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = clamp(size * uH / 420., 1.2, 22.); }`, `varying vec3 vC; varying float vK;
  void main() { vec2 p = gl_PointCoord * 2. - 1.; float r = length(p), glint = max(0., 1. - abs(p.x) * 9.) * max(0., 1. - abs(p.y)) + max(0., 1. - abs(p.y) * 9.) * max(0., 1. - abs(p.x));
    float a = smoothstep(.75, .1, r) * (vK > 4.5 ? .75 : 1.) + (vK > 4.5 ? glint * .8 : 0.); a *= .72 + .28 * sin(uTime * (1. + fract(vK * 13.) * 2.5) + vK * 40.); if (a < .02) discard; gl_FragColor = vec4(vC * 1.25, a);`, { ...light, depthTest: true }, { uH: { value: 700 } });
const skyInk = ink('varying vec3 vD; void main() { vD = position; ' + WORLD + ' }', `varying vec3 vD; uniform sampler2D uGrain;
  void main() { vec3 d = normalize(vD); float y = d.y;
    vec3 c = mix(vec3(.17, .06, .30), vec3(.018, .016, .085), smoothstep(-.02, .62, y)); c = mix(c, vec3(.03, .035, .15), smoothstep(-.02, -.6, y)); c += vec3(.24, .07, .22) * exp(-abs(y) * 7.);
    vec2 p = vec2(d.x * .42 + d.y * .2, d.z * .42 - d.y * .26) + .5; float n = texture2D(uGrain, p).r, m = texture2D(uGrain, p * 1.9 + .3).g;
    float cloud = smoothstep(.42, .85, n * .65 + m * .42), other = smoothstep(.5, .9, (1. - n) * .6 + m * .45);
    c += mix(vec3(.30, .06, .42), vec3(.05, .28, .48), smoothstep(-.4, .6, d.x + d.z * .4)) * cloud * .75 + vec3(.55, .16, .22) * other * .22;
    gl_FragColor = vec4(c, 1.);`, { side: THREE.BackSide, depthWrite: false, depthTest: false }, { uGrain: { value: grain } });
const planetInk = (a, b, c, bands, rough) => ink('varying vec3 vN, vP, vE; void main() { vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vE = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }', `varying vec3 vN, vP, vE; uniform sampler2D uGrain; uniform vec3 uA, uB, uC; uniform vec2 uKind;
  void main() { vec3 n = normalize(vN); vec2 p = vec2(atan(vP.z, vP.x) / 6.2832, vP.y * .5); float wob = texture2D(uGrain, vec2(p.x * 2., p.y * 1.5)).r, big = texture2D(uGrain, vec2(p.x * 1., p.y + .3)).g;
    float t = .5 + .5 * sin((vP.y + (wob - .5) * .16) * uKind.x + big * 2.); t = mix(t, smoothstep(.42, .58, wob * .6 + big * .4), uKind.y);
    vec3 c = mix(uA, uB, smoothstep(.25, .75, t)); c = mix(c, uC, smoothstep(.62, .8, big) * .6);
    float lit = smoothstep(-.35, .8, dot(n, normalize(vec3(-.45, .55, .7)))), rim = pow(1. - max(0., dot(n, normalize(vE))), 3.);
    c = c * mix(.3, 1.05, lit) + (uC * .6 + .25) * rim * (.25 + lit) ; gl_FragColor = vec4(c, 1.);`, {}, { uGrain: { value: grain }, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uC: { value: new THREE.Color(c) }, uKind: { value: new THREE.Vector2(bands, rough) } });
const haloInk = ink('varying vec2 vP; void main() { vP = position.xy; ' + WORLD + ' }', `varying vec2 vP; uniform sampler2D uGrain;
  void main() { float r = length(vP), u = (r - 1.28) / .5, g = texture2D(uGrain, vec2(u * .9, .4)).r; float a = smoothstep(0., .06, u) * smoothstep(1., .92, u) * (.35 + .65 * smoothstep(.3, .6, g)) * (1. - .85 * smoothstep(.03, 0., abs(u - .56)));
    if (a < .01) discard; gl_FragColor = vec4(mix(vec3(1., .82, .55), vec3(.85, .5, .95), u) * (.6 + g * .7), a * .85);`, seeThrough, { uGrain: { value: grain } });
const hoopInk = Array.from({ length: 6 }, (_, i) => new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(i / 6, 0.95, 0.62).multiplyScalar(1.25) }));
const dustInk = new THREE.MeshBasicMaterial({ color: '#cfe0ff', transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false });
const beadInk = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const shadeInk = new THREE.MeshBasicMaterial({ color: '#120a3c', map: softDot, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });

const ball = new THREE.SphereGeometry(1, 40, 28), halo = new THREE.RingGeometry(1.28, 1.78, 72, 1), hoop = new THREE.TorusGeometry(2.15, 0.2, 10, 40), heart = new THREE.CircleGeometry(1.98, 32), flat = new THREE.PlaneGeometry(1, 1), bead = new THREE.OctahedronGeometry(0.42, 0), stick = new THREE.BoxGeometry(0.09, 0.09, 1), band = new THREE.TorusGeometry(15, 0.3, 8, 48, Math.PI);
const keep = new Set([ball, halo, hoop, heart, flat, bead, stick, band]);
const WORLDS = {        // the planets: two colors, a third for spots and glow, how striped, and how patchy
  giant: planetInk('#ff9d6b', '#ffd9a0', '#ff6f9f', 15, 0), blue: planetInk('#2f6fe0', '#7fe0ff', '#c9fff2', 6, 0.75), moon: planetInk('#cfc6ea', '#9c90cf', '#ffffff', 3, 1), pink: planetInk('#ff7ec0', '#ffc4e6', '#ffe9a8', 10, 0.1), green: planetInk('#35c48f', '#a6f0a0', '#f6ffb0', 5, 0.7), violet: planetInk('#7a4fe0', '#c79bff', '#7fe8ff', 20, 0.05),
};
const PLANETS = [        // kind, how far along the road, how far to the side, how high, how big, and whether it has a ring
  ['moon', 0.1, -120, 34, 26], ['blue', 0.2, 190, 40, 52], ['violet', 0.26, -210, 70, 44, true], ['pink', 0.4, 150, -34, 40], ['green', 0.44, -190, 16, 46], ['giant', 0.565, 150, 14, 84, true], ['moon', 0.6, -110, 26, 18], ['blue', 0.7, -260, 40, 60, true], ['violet', 0.82, 160, 30, 38], ['pink', 0.93, -170, 60, 46, true], ['green', 1.07, 190, 46, 40], ['moon', 1.15, -120, 70, 26], ['giant', 1.3, -60, 60, 70, true],
];

const v = new THREE.Vector3(), w = new THREE.Vector3(), R = new THREE.Vector3(), U = new THREE.Vector3(), F = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), T = [];
const tintOf = (c) => new THREE.Color(c);

const early = (race) => /ready|count/.test(race.state);
export class Race {
  // names: what to call each player. emit(type, data): 'hint', 'count', 'go', 'coin', 'boost', 'place', 'bump', 'flap', 'jump', 'last', 'home', 'podium', 'recount' (a late result changed the order), 'over'.
  // duo: when friends in another house race too (see together.js). Our own racers come first in `names`, then theirs. stamp(): the time, on a clock both houses share.
  constructor(names, { pace = 1, lively = 1, emit = () => {}, renderer = null, rnd = Math.random, duo = null, stamp = () => performance.now() } = {}) {
    Object.assign(this, { pace, emit, rnd, duo, stamp, country: LOOK, rush: 0, sunAt: null, t: 0, stateT: 0, state: 'ready', beat: 4, punch: 0, kick: 0, tilt: 0, back: 0, live: 0 });
    this.zip = lively * clamp(0.3 + 0.7 * pace, 0.75, 1.25);
    this.length = courseLength(pace); this.road = new Road(this.length); this.people = names.length;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#120c38'); this.scene.fog = new THREE.Fog('#2a1658', 150, 460); this.camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1500); this.camera.layers.enable(1);
    this.scene.add(new THREE.HemisphereLight('#e8e4ff', '#9a6be0', 2.3)); if (renderer && !plain.on) { this.scene.environment = skyLight(renderer, LOOK); this.scene.environmentIntensity = 0.75; }
    this.lamp = new THREE.DirectionalLight('#fff4e0', 2.4); this.key = new THREE.DirectionalLight('#ffd9f4', 1.1); this.scene.add(this.lamp, this.lamp.target, this.key, this.key.target);
    const all = [...names.map((name, i) => ({ name, colors: PLAYER_COLORS[i], fig: new Flyer(i), far: !!duo && i >= duo.mine })), ...PALS.slice(0, rivalsFor(names.length)).map((c) => ({ name: c.name, colors: c, fig: flyerIn(c), pal: { ...blankControls(), seen: true, armsOut: true } }))];
    this.racers = all.map((a, i) => { const at = duo?.lanes[i] ?? i, home = (at - (all.length - 1) / 2) * (all.length > 3 ? 3.5 : 4.2);        // at: from left to right, the same in both houses
       a.fig.g.scale.setScalar(SIZE); this.scene.add(a.fig.g); return Object.assign(racer(i), a, { home, x: home, y: 5, place: at + 1, flaps: null, jumps: null, dive: 0, lift: 0, wob: 0 }); });
    this.items = plan(this.length, all.length, pace, rnd).map((e) => ({ ...e, hit: new Set() })); this.first = 0;
    this.makeSky(); this.makeRoad(); this.makeThings(); this.makeSparks(); this.camS = this.mid(); this.place(1); this.dress(0);
  }

  // --- building ------------------------------------------------------------------------
  // Puts something beside, over or on the road, facing along it.
  frame(s) { const f = this.road.at(s, T), [, , , h, e, b] = f; F.set(Math.sin(h) * Math.cos(e), Math.sin(e), -Math.cos(h) * Math.cos(e)); R.set(Math.cos(h), 0, Math.sin(h)).applyAxisAngle(F, b); U.crossVectors(R, F); M.makeBasis(R, U, v.copy(F).negate()); Q.setFromRotationMatrix(M); return f; }
  spot(s, x, y, out = v) { this.frame(s); return out.set(T[0], T[1], T[2]).addScaledVector(R, x).addScaledVector(U, y); }
  put(o, s, x = 0, y = 0) { this.spot(s, x, y, o.position); o.quaternion.copy(Q); return o; }
  makeSky() {
    this.sky = new THREE.Group(); const dome = new THREE.Mesh(new THREE.SphereGeometry(700, 24, 16), skyInk); dome.renderOrder = -10; dome.frustumCulled = false; this.sky.add(dome);
    const n = plain.on ? 700 : 1700, pos = [], tint = [], size = [], tones = ['#ffffff', '#cfe0ff', '#ffe6c0', '#ffc9ec', '#bff6ff'].map(tintOf);
    for (let i = 0; i < n; i++) { v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(690); pos.push(v.x, v.y, v.z); const c = tones[i % 5], k = 0.45 + Math.random() * 0.6; tint.push(c.r * k, c.g * k, c.b * k); size.push(Math.random() < 0.07 ? 6 + Math.random() * 6 : 1.5 + Math.random() ** 2 * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3)); g.setAttribute('size', new THREE.Float32BufferAttribute(size, 1));
    const stars = new THREE.Points(g, starInk); stars.frustumCulled = false; stars.renderOrder = -9; this.sky.add(stars); this.scene.add(this.sky);
    for (const [kind, u, x, y, r, ring] of PLANETS) {        // to the side of the road, but level with the world, so they hang still
      const o = new THREE.Group(), m = new THREE.Mesh(ball, WORLDS[kind]); o.add(m); this.road.at(Math.min(u, 1.1) * this.length, T); const past = Math.max(0, u - 1.1) * this.length;
      o.position.set(T[0] + Math.cos(T[3]) * x + Math.sin(T[3]) * past, T[1] + y, T[2] + Math.sin(T[3]) * x - Math.cos(T[3]) * past); o.scale.setScalar(r); o.rotation.set(0.3, u * 9, 0.25 * Math.sign(x));
      if (ring) { const q = new THREE.Mesh(halo, haloInk); q.rotation.x = Math.PI / 2 - 0.12; o.add(q); } this.scene.add(o);
    }
  }
  // A long strip that follows the road. lay(s) gives the two or more points across it, as [x, y, where on the paint].
  strip(from, to, step, across, material) {
    const pos = [], lay = [], idx = []; let n = 0, wide = 0;
    for (let s = from; s <= to + 0.001; s += step) { const pts = across(s); wide = pts.length; this.frame(s); for (const [x, y, a] of pts) { pos.push(T[0] + R.x * x + U.x * y, T[1] + R.y * x + U.y * y, T[2] + R.z * x + U.z * y); lay.push(a, s); } if (n++) for (let k = 0; k < wide - 1; k++) { const b = (n - 1) * wide + k, a = b - wide; idx.push(a, a + 1, b, b, a + 1, b + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('lay', new THREE.Float32BufferAttribute(lay, 2)); g.setIndex(idx); g.computeBoundingSphere(); const m = new THREE.Mesh(g, material); this.scene.add(m); return m;
  }
  makeRoad() {
    const L = this.length, H = HALF, cut = 160;
    for (let s = -BEFORE; s < L + AFTER - 10; s += cut) this.strip(s, Math.min(s + cut, L + AFTER - 10), 4, () => [[-H - 0.5, 0.75, -1], [-H + 0.4, 0.06, -0.93], [-H * 0.5, 0, -0.5], [0, 0, 0], [H * 0.5, 0, 0.5], [H - 0.4, 0.06, 0.93], [H + 0.5, 0.75, 1]], roadInk).renderOrder = -5;
    // Three ribbons that wind round and round the road: flying through them feels like a corkscrew, while the horizon stays put.
    for (let k = 0; k < 3; k++) this.strip(L * 0.672, L * 0.79, 3, (s) => { const a = s * 0.062 + k * 2.094, r = 19 + 14 * (smooth(L * 0.69, L * 0.672, s) + smooth(L * 0.775, L * 0.79, s)); return [-0.17, 0, 0.17].map((d) => [Math.cos(a + d) * r, 6 + Math.sin(a + d) * r, d / 0.17]); }, ribbonInk);
    const n = Math.floor((L + AFTER - 30) / 14), beads = new THREE.InstancedMesh(bead, beadInk, n * 2), c = new THREE.Color();        // little lamps along both sides
    for (let i = 0; i < n; i++) for (const k of [0, 1]) { this.spot(i * 14, (k * 2 - 1) * (H + 1), 1.7); beads.setMatrixAt(i * 2 + k, M.compose(v, Q, S.setScalar(1))); beads.setColorAt(i * 2 + k, c.setHSL((i * 0.045) % 1, 0.95, 0.68).multiplyScalar(1.5)); }
    beads.frustumCulled = false; this.scene.add(beads);
    for (let i = 0; i < 6; i++) this.scene.add(this.put(new THREE.Mesh(band, hoopInk[i]), L * (0.15 + i * 0.02), 0, 0));        // rainbow arches over the climb
    for (let i = 0; i < 6; i++) { const m = this.put(new THREE.Mesh(band, hoopInk[5 - i]), L - 90 + i * 14, 0, 0); m.scale.setScalar(1.12); this.scene.add(m); }
    // The start, the finish, and the podium. Everything that never moves on them is one piece.
    const post = (k, x, c1, c2) => [0, 1, 2, 3, 4].map((i) => P('cyl', i % 2 ? c1 : c2, [0.8, 2.7, 0.8], [k * x, 1.3 + i * 2.7, 0]));
    const start = bake(group(post(-1, H + 1.6, '#8a55d8', '#ffffff'), post(1, H + 1.6, '#8a55d8', '#ffffff'), P('box', '#ffc62e', [H * 2 + 5, 1.3, 1.3], [0, 14.2, 0]), P('box', '#2a2350', [8.4, 3, 1.7], [0, 14.2, 0.1])), 'paint'); this.scene.add(this.put(start, 9));
    this.lamps = [-2.5, 0, 2.5].map((x) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1.05, 20, 14), new THREE.MeshBasicMaterial({ color: '#4a4478' })); m.position.set(x, 14.2, 0.75); start.add(m); return m; });
    const checks = []; for (let i = 0; i < 14; i++) for (const j of [0, 1]) checks.push(P('box', (i + j) % 2 ? '#1c1838' : '#ffffff', [1.62, 1.5, 0.9], [(i - 6.5) * 1.6, 13.6 + j * 1.5, 0]), P('box', (i + j) % 2 ? '#1c1838' : '#ffffff', [1.28, 0.1, 1.7], [(i - 6.5) * 1.26, 0.1, (j - 0.5) * 1.7]));
    this.scene.add(this.put(bake(group(post(-1, H + 2.4, '#ff4f8b', '#ffffff'), post(1, H + 2.4, '#ff4f8b', '#ffffff'), checks, [-1, 1].map((k) => P('ball', '#ffc62e', 1.2, [k * (H + 2.4), 15.6, 0]))), 'paint'), L));
    const n4 = this.racers.length; this.steps = [[0, 2.4], [3.9, 1.6], [-3.9, 1.1], [-7.8, 0.7]].slice(0, n4); this.shift = n4 > 3 ? 1.95 : n4 === 2 ? -1.95 : 0;        // the podium is seen from the far side, so right is left
    this.scene.add(this.put(bake(group(this.steps.map(([x, h], i) => [P('box', ['#ffc62e', '#c9d3ea', '#e8955a', '#7fd6c2'][i], [3.7, h, 3.2], [x + this.shift, h / 2, 0]), P('box', '#ffffff', [3.8, 0.18, 3.3], [x + this.shift, h, 0])])), 'paint'), L + STAGE));
  }
  makeThings() {
    const make = coinModel(); make.children[0].material.color.set('#ffd634'); make.children[0].material.emissive.set('#ffb800'); make.children[0].material.emissiveIntensity = 0.5; this.coins = make.children.map((m) => { m.updateMatrix(); const g = m.geometry.clone().applyMatrix4(m.matrix); m.geometry.dispose(); const o = new THREE.InstancedMesh(g, m.material, 150); o.frustumCulled = false; this.scene.add(o); return o; });
    for (const e of this.items) {
      if (e.kind === 'boost') { const o = new THREE.Group(), inside = new THREE.Mesh(heart, arrowInk); e.ring = new THREE.Mesh(hoop, ringInk); o.add(e.ring, inside); this.scene.add(this.put(o, e.s, e.x, e.y)); const pad = new THREE.Mesh(flat, padInk); pad.scale.set(3.4, 13, 1); this.put(pad, e.s - 5, e.x, 0.14); pad.rotateX(-Math.PI / 2); pad.renderOrder = -4; this.scene.add(pad); e.o = o; e.pad = pad; }
      if (e.kind === 'moon') {        // a sleepy little moon. Bumping it is like bumping a pillow
        const c = ['#ffe08a', '#a8e6ff', '#ffb8dc'][e.i % 3], o = bake(group(P('ball', c, [1.5, 1.42, 1.5]), [-1, 1].map((k) => [P('box', '#4a3a78', [0.36, 0.09, 0.12], [k * 0.5, 0.18, 1.42], [0, k * 0.3, k * -0.2]), P('ball', '#ff8fb0', [0.24, 0.15, 0.1], [k * 0.86, -0.2, 1.18])]), P('box', '#4a3a78', [0.3, 0.08, 0.1], [0, -0.3, 1.46]), P('cone', '#8a55d8', [0.95, 1.5, 0.95], [0.25, 1.75, 0], [0, 0, -0.35]), P('ball', '#ffffff', 0.3, [0.55, 2.5, 0])), 'paint');
        e.o = o; this.scene.add(o); }
    }
    const crown = bake(group(P('cyl', '#ffc62e', [0.46, 0.26, 0.46], [0, 0, 0]), Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI * 2; return [P('cone', '#ffc62e', [0.17, 0.5, 0.17], [Math.cos(a) * 0.38, 0.3, Math.sin(a) * 0.38]), P('ball', '#ff5a9a', 0.09, [Math.cos(a) * 0.38, 0.56, Math.sin(a) * 0.38])]; })), 'chest'); this.crown = group(crown); this.crown.visible = false; this.scene.add(this.crown);
    this.shades = this.racers.map(() => { const m = new THREE.Mesh(flat, shadeInk); m.renderOrder = -3; this.scene.add(m); return m; });
    // Specks of light beside the road that stretch into lines as everyone speeds up.
    const n = this.nDust = plain.on ? 70 : 150; this.dust = new THREE.InstancedMesh(stick, dustInk, n); this.dust.frustumCulled = false; this.scene.add(this.dust); this.specks = Array.from({ length: n }, () => ({ s: -30 + Math.random() * 230, a: Math.random() * 6.3, r: 15 + Math.random() * 26, k: 0.5 + Math.random() }));
    // Shooting stars.
    this.meteors = Array.from({ length: 5 }, (_, i) => ({ o: new THREE.Mesh(stick, dustInk), t: -i * 1.7 - 1, from: new THREE.Vector3(), v: new THREE.Vector3() })); this.meteors.forEach((m) => { m.o.visible = false; this.scene.add(m.o); });
  }
  makeSparks() {
    const n = 420; this.bits = Array.from({ length: n }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), c: new THREE.Color(), size: 0, age: 1, fall: 0 })); this.bit = 0;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('ink', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(n), 1));
    this.sparks = new THREE.Points(g, sparkInk); this.sparks.frustumCulled = false; this.scene.add(this.sparks);
    const N = this.nTrail = 24; this.trails = this.racers.map((r) => { const q = new THREE.BufferGeometry(), edge = new Float32Array(N * 2), idx = []; for (let i = 0; i < N; i++) { edge[i * 2] = -1; edge[i * 2 + 1] = 1; if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); } q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); q.setAttribute('ink', new THREE.BufferAttribute(new Float32Array(N * 8), 4)); q.setAttribute('edge', new THREE.BufferAttribute(edge, 1)); q.setIndex(idx); const m = new THREE.Mesh(q, trailInk); m.frustumCulled = false; this.scene.add(m); return { m, at: [], c: tintOf(r.colors.main) }; });
  }
  burst(at, colors, n, push, { size = 0.5, life = 0.7, fall = 5, along = null } = {}) {
    if (plain.on) n = Math.ceil(n * 0.5);
    for (let i = 0; i < n; i++) { const b = this.bits[this.bit = (this.bit + 1) % this.bits.length]; b.p.copy(at); b.v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(push * (0.4 + Math.random() * 0.8)); if (along) b.v.add(along); b.c.set(colors[i % colors.length]); b.size = size * (0.6 + Math.random() * 0.8); b.life = b.age = life * (0.6 + Math.random() * 0.7); b.fall = fall; }
  }

  // --- playing --------------------------------------------------------------------------
  mid() { return this.racers.reduce((n, r) => n + r.s, 0) / this.racers.length; }
  get order() { return [...this.racers].sort((a, b) => a.place - b.place); }
  get part() { return clamp(Math.max(...this.racers.map((r) => r.s)) / this.length, 0, 1); }
  // What someone would sensibly fly toward next: a ring if there is one, otherwise the handiest coin. For computer flyers and pretend players.
  wish(r, keen = 1) {
    let best = null, least = 1e9;
    for (let i = this.first; i < this.items.length; i++) { const e = this.items[i], far = e.s - r.s; if (far > 42) break; if (far < 1.5 || e.gone || e.hit.has(r.i) || e.kind === 'moon') continue; if (e.kind === 'boost' && (e.i * 7 + r.i * 5) % 10 >= keen * 10) continue; const cost = far * 0.5 + Math.hypot(e.x - r.x, e.y - r.y) * 1.6 + Math.abs(e.x - r.home) * 0.5 - (e.kind === 'boost' ? 9 : 0); if (cost < least) { least = cost; best = e; } }
    return best ? { x: best.x, y: best.y } : { x: r.home, y: 5.8 };
  }
  go(state) { this.state = state; this.stateT = 0; }
  // Seconds since the race was shown. Two houses keep this the same, so the countdown ends at the same moment in both.
  get clock() { return this.state === 'ready' ? this.stateT : INTRO + (this.state === 'count' ? this.stateT : BEAT * 3 + this.live); }
  update(dt, controls) {
    const there = this.duo?.side.pulse() ?? null, wait = this.duo && !this.duo.set; this.stateT += wait ? -Math.max(0, this.stateT - 0.3) : there && early(this) && !/home|podium/.test(there.state) ? keepTime(there.clock - this.clock, dt) : 0;        // wait until both houses are ready, and then start together
    this.t += dt; this.stateT += dt; if (this.state === 'race') this.live += dt; const racing = this.state === 'race', was = this.state;
    if (this.state === 'ready') { if (!this.told) { this.told = true; this.emit('hint'); } if (this.stateT > INTRO) { this.go('count'); this.beat = 4; } }
    if (this.state === 'count') { const n = 3 - Math.floor(this.stateT / BEAT); if (n < this.beat && n > 0) { this.beat = n; this.lamps[3 - n].material.color.set('#ffb52e').multiplyScalar(1.6); this.emit('count', n); } if (n <= 0) { this.go('race'); this.lamps.forEach((m) => m.material.color.set('#3dff8a').multiplyScalar(1.6)); this.punch += 6 * this.zip; this.emit('go'); } }
    for (const r of this.racers) {
      const news = r.far && this.state !== 'podium' ? this.duo.side.far(r.i - this.duo.mine) : null; r.led = !!news && !r.done;
      if (news) this.follow(r, news, dt); else this.fly(r, r.pal || (r.far && this.state !== 'podium') ? this.think(r, dt) : controls[r.i] ?? blankControls(), dt);        // no news? Then the computer flies them for a while
    }
    if (racing || this.state === 'home') {
      const slope = Math.max(0, -this.road.at(this.mid(), T)[4]) * 0.62; this.drop = slope;
      if (this.people === 1) for (const r of this.racers) if (r.pal) r.mood = friendly(r, this.racers[0], this.t);
      for (const r of this.racers) if (r.far) r.mood = friendly(r, this.racers[0], this.t);
      const before = this.racers.map((r) => r.place); advance(this.racers, dt, { pace: this.pace * (racing ? 1 : mix(1, 0.55, smooth(0, 1.6, this.stateT))), slope }); elbows(this.racers, dt);
      if (racing) { this.pick(); if (placing(this.racers)) this.racers.forEach((r, i) => { if (r.place < before[i]) this.emit('place', r); }); }
      for (const r of this.order) if (!r.done && r.s >= this.length) this.finish(r, this.stamp() - (r.s - this.length) / Math.max(4, r.v) * 1000);
      const late = this.racers.filter((r) => !r.done); if (racing && late.every((r) => r.far) && (this.lag = (this.lag ?? 0) + dt) > 8) for (const r of late) this.finish(r, this.stamp());        // never wait for long
      if (racing && !this.near && this.part > 0.84) { this.near = true; this.emit('last'); }
      if (racing && this.racers.every((r) => r.done)) this.go('home');
    }
    if (this.state === 'home' && this.stateT > 2.1) { this.go('podium'); this.stand(); }
    if (this.state === 'podium') { if (Math.random() < dt * 2.4) { this.spot(this.length + STAGE - 16 - Math.random() * 30, (Math.random() - 0.5) * 44, 13 + Math.random() * 12, w); const c = new THREE.Color().setHSL(Math.random(), 0.95, 0.65); this.burst(w, ['#' + c.getHexString(), '#ffffff'], 34, 9, { size: 1.1, life: 1.3, fall: 3 }); } if (this.stateT > SHOW && !this.over) { this.over = true; this.emit('over', this.results()); } }
    if (was === 'race' && this.near && Math.random() < dt * 1.5) { this.spot(this.length + 10 + Math.random() * 50, (Math.random() < 0.5 ? -1 : 1) * (20 + Math.random() * 16), 14 + Math.random() * 16, w); this.burst(w, ['#' + new THREE.Color().setHSL(Math.random(), 0.95, 0.65).getHexString(), '#ffffff'], 26, 11, { size: 1.6, life: 1.2, fall: 3 }); }
    this.dress(dt); this.place(1 - Math.exp(-dt / 0.3), dt);
  }
  // Somebody crosses the line. With two houses it is the time that counts, not who saw what first, so both get the same winner.
  finish(r, time) { r.done = true; r.time = time; r.boost = 0; r.led = false; if (this.duo) this.rank(); this.emit('home', r); this.cheer(r); }
  rank() {
    const was = this.racers.map((r) => r.place).join(), lane = (r) => this.duo.lanes[r.i], timed = this.racers.filter((r) => r.done), first = photo(timed.map((r) => ({ lane: lane(r), time: r.time }))).map((n) => timed.find((r) => lane(r) === n));
    [...first, ...this.order.filter((r) => !r.done)].forEach((r, k) => { r.place = k + 1; }); return this.racers.map((r) => r.place).join() !== was;
  }
  // The other house says when its racer crossed the line, and with how many coins.
  crossed(i, { time, coins, boosts }) {
    const r = this.racers[i]; if (!r?.far || r.sure || early(this)) return; Object.assign(r, { sure: true, coins, boosts }); if (!r.done) return this.finish(r, time);
    r.time = time; if (this.rank() && this.state === 'podium') { this.words = null; this.emit('recount', this.results()); }
  }
  // A racer in the other house, drawn where their own game says they are. See tandem.js.
  follow(r, q, dt) {
    const k = 1 - Math.exp(-dt / 0.07), lead = Math.max(...this.racers.map((o) => (o.far ? -99 : o.s))); if (r.led) { r.v = q.v; r.s += q.v * dt; r.s += (Math.max(q.s, lead - RULES.spread) - r.s) * k; }
    r.x += (q.x - r.x) * k; r.y += (q.y - r.y) * k; r.dive += (q.dive - r.dive) * k; Object.assign(r, { vx: q.vx, vy: q.vy, wob: q.wob }); if (r.led) Object.assign(r, { boost: q.boost, slow: q.slow }); if (!r.sure) Object.assign(r, { coins: q.coins, boosts: q.boosts }); this.pose(r);
    r.fig.update(dt, this.t, { mode: 'fly', c: q.c, roll: this.lean, dive: Math.max(r.dive, r.boost > 0 ? 0.35 : 0) });
  }
  pose(r) { const lean = this.lean = clamp(r.vx / 8.5, -1, 1), g = r.fig.g; this.put(g, r.s, r.x, r.y + Math.sin(this.t * 2.3 + r.i * 1.7) * 0.1); g.rotateY(-lean * 0.22); g.rotateZ(r.wob > 0 ? Math.sin(r.wob * 24) * r.wob * 0.8 : 0); }
  // Up, down and sideways for one flyer.
  fly(r, c, dt) {
    const f = r.fig;
    if (this.state === 'podium') { const same = c.armL ? { ...c, armL: c.armR, armR: c.armL } : c; f.update(dt, this.t, { mode: 'run', c: r.pal || (r.far && !c.seen) ? { ...(r.pal ?? c), armL: { up: 0.9 + Math.sin(this.t * 9 + r.i) * 0.35, fore: 1.1 }, armR: { up: 0.9 - Math.sin(this.t * 9 + r.i) * 0.35, fore: 1.1 } } : same }); const [x, h] = this.steps[r.place - 1], hop = Math.abs(Math.sin(this.t * 4.4 + r.i * 1.3)) * (r.place === 1 ? 0.5 : 0.28); this.put(f.g, this.length + STAGE, x + this.shift, h + 2.02 + hop); return; }        // facing everybody, like a mirror
    const alone = !c.seen, first = r.by !== c, did = { flap: !first && c.flaps > r.flaps, jump: !first && c.hops > r.jumps }; r.by = c; r.flaps = c.flaps; r.jumps = c.hops;
    const { event, duck } = rise(r, c, did, dt, { floor: RULES.floor, roof: RULES.roof, stand: RULES.stand, alone, home: 5 }); if (event && !r.pal && !r.far && this.state !== 'ready') this.emit(event);
    r.dive += (1 - Math.exp(-dt / 0.1)) * (duck - r.dive); const want = alone ? clamp((r.home - r.x) * 0.8, -2, 2) : c.steer * 8.5; r.vx += (1 - Math.exp(-dt / 0.18)) * (want - r.vx); r.x += r.vx * dt; if (Math.abs(r.x) > RULES.x) { r.x = clamp(r.x, -RULES.x, RULES.x); r.vx *= 0.5; }
    if (![r.x, r.y, r.vx, r.vy].every(Number.isFinite)) Object.assign(r, { x: r.home, y: 5, vx: 0, vy: 0 });
    r.wob = Math.max(0, r.wob - dt); this.pose(r); f.update(dt, this.t, { mode: 'fly', c, roll: this.lean, dive: Math.max(r.dive, r.boost > 0 ? 0.35 : 0) });
  }
  think(r, dt) {
    const c = r.pal ?? (r.auto ??= { ...blankControls(), seen: true, armsOut: true }), to = this.state === 'race' ? this.wish(r, 0.55) : { x: r.home, y: 5.8 }, k = 1 - Math.exp(-dt / 0.3), beat = Math.sin(this.t * 5.5 + r.i * 2) * 0.28;
    c.steer += (clamp((to.x - r.x - r.vx * 0.25) * 0.5, -0.8, 0.8) - c.steer) * k; c.crouch += (crouchFor(to.y, RULES.floor, RULES.stand) - c.crouch) * k;
    c.armL = { up: beat + c.steer * 0.4, fore: beat * 1.3 + c.steer * 0.4 }; c.armR = { up: beat - c.steer * 0.4, fore: beat * 1.3 - c.steer * 0.4 }; return c;
  }
  // Coins, rings and moons. A racer from the other house only makes the sparkles here: what they really got is counted over there.
  pick() {
    const last = Math.min(...this.racers.map((r) => r.s)), lead = Math.max(...this.racers.map((r) => r.s)); while (this.first < this.items.length && this.items[this.first].s < last - 6) this.first++;
    for (let i = this.first; i < this.items.length; i++) {
      const e = this.items[i]; if (e.s > lead + 3) break; if (e.gone) continue;
      for (const r of this.racers) {
        const z = r.s - e.s; if (e.gone || e.hit.has(r.i)) continue; const x = e.kind === 'moon' ? e.now ?? e.x : e.x, off = Math.hypot(r.x - x, (r.y - e.y) * 0.85);
        if (e.kind === 'coin') { if (Math.abs(z) < 1.6 && off < (r.pal ? 1.2 : 1.75 + (r.place - 1) * 0.25)) { e.gone = true; e.hit.add(r.i); if (!r.far) r.coins++; this.spot(e.s, e.x, e.y, w); this.burst(w, ['#ffe27a', '#ffffff'], 5, 5, { size: 0.36, life: 0.4, along: F.clone().multiplyScalar(r.v * 0.9) }); this.emit('coin', r); } }        // whoever is behind reaches a little farther, and computer flyers leave more for you
        else if (e.kind === 'boost') { if (z >= 0 && z < 4 && !e.hit.has(r.i)) { if (off < 2.5) { e.hit.add(r.i); if (!r.far) { r.boosts++; r.boost = burstFor(r.place); } e.flash = 1; if (!r.pal && !r.far) this.punch += 7 * this.zip / Math.max(1, this.people * 0.6); this.spot(r.s, r.x, r.y, w); this.burst(w, ['#7ff0ff', '#ffffff', '#ffe27a', '#ff9ad6'], 18, 8, { size: 0.5, life: 0.55, fall: 0, along: F.clone().multiplyScalar(r.v * 1.25) }); this.emit('boost', r); } } }
        else if (Math.abs(z) < 1.8 && off < 2.3) { e.hit.add(r.i); if (!r.far) { r.slow = 0.55; r.wob = 0.7; r.vx = (r.x < x ? -1 : 1) * 7; } e.squash = 1; this.spot(e.s, x, e.y, w); this.burst(w, ['#ffffff', '#ffe08a'], 10, 5, { size: 0.5, life: 0.5 }); this.emit('bump', r); }
      }
    }
  }
  cheer(r) { this.spot(this.length, r.x, r.y + 3, w); this.burst(w, [r.colors.main, '#ffffff', '#ffe27a'], 50, 14, { size: 0.9, life: 1.2, fall: 4, along: F.clone().multiplyScalar(12) }); }
  stand() { this.trails.forEach((t) => { t.at.length = 0; }); this.shades.forEach((m) => { m.visible = false; }); this.words = praise(this.racers); this.emit('podium', this.results()); }
  results() { this.words ??= praise(this.racers); return this.racers.map((r) => ({ i: r.i, pal: !!r.pal, far: !!r.far, name: r.name, color: r.colors.main, place: r.place, coins: r.coins, prize: PRIZES[r.place - 1], praise: this.words[r.i] })); }

  // --- the picture ----------------------------------------------------------------------
  dress(dt) {
    uTime.value = this.t; uFine.value = plain.on ? 0 : 1; const lead = Math.max(...this.racers.map((r) => r.s)), tail = Math.min(...this.racers.map((r) => r.s)), show = this.state !== 'podium', near = 185; let n = 0;
    for (let i = this.first; i < this.items.length && this.items[i].s < lead + near; i++) {
      const e = this.items[i]; if (e.kind !== 'coin' || e.gone || n >= 150) continue;
      this.spot(e.s, e.x, e.y + Math.sin(this.t * 2.4 + e.s * 0.3) * 0.12); Q.multiply(turnY.setFromAxisAngle(UP, this.t * 2.6 + e.s * 0.12)); const k = 1.12 * smooth(near, near - 45, e.s - lead); M.compose(v, Q, S.setScalar(k)); for (const o of this.coins) o.setMatrixAt(n, M); n++;
    }
    for (const o of this.coins) { o.count = n; o.visible = show; o.instanceMatrix.needsUpdate = true; }
    for (const e of this.items) {
      if (!e.o) continue; const far = e.s - lead, on = show && far < 330 && far > -40 && tail < e.s + (e.ring ? 1.5 : 3); e.o.visible = on; if (e.pad) e.pad.visible = on; if (!on) continue;
      if (e.ring) { e.flash = Math.max(0, (e.flash ?? 0) - dt * 2.2); e.o.scale.setScalar(1 + Math.sin(this.t * 4 + e.i) * 0.035 + e.flash * 0.3); e.ring.rotation.z = this.t * 0.8; }
      else { e.now = clamp(e.x + Math.sin(this.t * 0.9 + e.i * 2) * 1.5, -RULES.x, RULES.x); e.squash = Math.max(0, (e.squash ?? 0) - dt * 2.5); this.put(e.o, e.s, e.now, e.y + Math.sin(this.t * 1.6 + e.i) * 0.25); const q = Math.sin(e.squash * 14) * e.squash * 0.25; e.o.scale.set(1 + q, 1 - q, 1 + q); e.o.rotateZ(Math.sin(this.t * 1.3 + e.i) * 0.14); }
    }
    this.racers.forEach((r, i) => { const m = this.shades[i], h = clamp(r.y / 9, 0, 1); if (!show) return; this.put(m, r.s, r.x, 0.12); m.rotateX(-Math.PI / 2); m.scale.setScalar(5.2 - h * 1.2); });
    const top = this.racers.find((r) => r.place === 1); this.crown.visible = this.state === 'podium' || (this.state !== 'ready' && this.state !== 'count' && this.t > 0 && lead > 45);
    if (this.crown.visible) { this.crown.position.copy(top.fig.g.position).addScaledVector(U.set(0, 1, 0).applyQuaternion(top.fig.g.quaternion), this.state === 'podium' ? 1.75 : 1.5 + Math.sin(this.t * 3) * 0.08); this.crown.quaternion.copy(top.fig.g.quaternion); this.crown.rotateY(this.t * 1.4); this.crown.scale.setScalar(1.15); }
    this.moveTrails(dt); this.moveSparks(dt); this.moveDust(dt);
  }
  moveTrails(dt) {
    if (!(dt > 0)) return;
    this.trails.forEach((t, i) => {
      const r = this.racers[i], fast = Math.min(1, r.boost / 0.35), on = this.state === 'race' || this.state === 'home'; t.m.visible = on; if (!on) return;
      this.spot(r.s - 0.9, r.x, r.y - 0.35); t.at.unshift({ p: v.clone(), r: R.clone(), a: 0.3 + 0.65 * fast, w: 0.42 + 0.75 * fast, hot: fast > 0.05 }); t.at.length = Math.min(t.at.length, this.nTrail);
      const { position, ink: col } = t.m.geometry.attributes; for (let k = 0; k < this.nTrail; k++) { const q = t.at[Math.min(k, t.at.length - 1)], u = 1 - k / (this.nTrail - 1), a = q.a * u; for (const e of [0, 1]) { const at = k * 2 + e; v.copy(q.p).addScaledVector(q.r, (e * 2 - 1) * q.w * (0.35 + 0.65 * u)); position.setXYZ(at, v.x, v.y, v.z); if (q.hot) col.setXYZW(at, 2, 0, 0, a); else col.setXYZW(at, t.c.r, t.c.g, t.c.b, a); } } position.needsUpdate = col.needsUpdate = true;
      if (r.boost > 0 && Math.random() < dt * 40) { this.spot(r.s - 1, r.x, r.y, w); this.burst(w, ['#ffffff', '#7ff0ff', '#ffe27a'], 2, 3, { size: 0.32, life: 0.4, fall: 0, along: F.clone().multiplyScalar(r.v * 0.6) }); }
    });
  }
  moveSparks(dt) {
    const { position, ink: col, size } = this.sparks.geometry.attributes;
    this.bits.forEach((b, i) => { if (b.life > 0) { b.life -= dt; b.v.y -= b.fall * dt; b.v.multiplyScalar(Math.exp(-dt * 1.6)); b.p.addScaledVector(b.v, dt); } const k = clamp(b.life / b.age, 0, 1); position.setXYZ(i, b.p.x, b.p.y, b.p.z); col.setXYZW(i, b.c.r, b.c.g, b.c.b, Math.min(1, k * 1.6)); size.setX(i, k > 0 ? b.size * (0.5 + 0.5 * k) : 0); }); position.needsUpdate = col.needsUpdate = size.needsUpdate = true;
  }
  moveDust(dt) {
    const at = this.camS ?? 0, speed = this.racers.reduce((n, r) => n + r.v, 0) / this.racers.length, long = 0.6 + Math.max(0, speed - 12) * 0.05 + this.rush * 14 + (this.drop ?? 0) * 12 * Math.min(1, this.zip);
    this.specks.forEach((p, i) => { if (p.s < at - 16) { p.s += 216; p.a = Math.random() * 6.3; } this.spot(p.s, Math.cos(p.a) * p.r, 5 + Math.sin(p.a) * p.r); this.dust.setMatrixAt(i, M.compose(v, Q, S.set(p.k, p.k, p.k * long))); }); this.dust.instanceMatrix.needsUpdate = true;
    for (const m of this.meteors) {
      m.t += dt; if (m.t > 1.5) { m.t = -1 - Math.random() * 5; m.o.visible = false; }
      if (m.t > 0 && !m.o.visible) { m.o.visible = true; const side = Math.random() < 0.5 ? -1 : 1; this.spot(at + 190 + Math.random() * 100, side * (70 + Math.random() * 90), 60 + Math.random() * 60, m.from); m.v.copy(R).multiplyScalar(-side * (80 + Math.random() * 50)).addScaledVector(U, -28).addScaledVector(F, -30); m.o.scale.set(7, 7, 34); m.o.lookAt(w.copy(m.from).add(m.v)); m.o.quaternion.setFromUnitVectors(BACK, w.copy(m.v).normalize()); }
      if (m.o.visible) { m.o.position.copy(m.from).addScaledVector(m.v, m.t); const k = Math.sin(clamp(m.t / 1.5, 0, 1) * Math.PI); m.o.scale.set(8 * k + 0.01, 8 * k + 0.01, 40 * k + 0.1); }
    }
  }
  place(k, dt = 0) {
    const cam = this.camera, rs = this.racers, n = rs.length, tall = cam.aspect < 1;
    if (this.state === 'podium') {
      const a = Math.sin(this.t * 0.35) * 0.16 * Math.min(1, this.zip), wide = n > 3 ? 7.6 : n > 2 ? 5.7 : 4, far = Math.max(12.5, wide / (Math.tan(24 * Math.PI / 180) * Math.max(0.4, cam.aspect)) + 2); this.frame(this.length + STAGE); const out = F.clone(), side = R.clone(), up = U.clone();
      v.set(T[0], T[1], T[2]); cam.position.copy(v).addScaledVector(up, 4.4).addScaledVector(out, Math.cos(a) * far).addScaledVector(side, Math.sin(a) * far); cam.up.set(0, 1, 0); cam.lookAt(w.copy(v).addScaledVector(up, tall ? 2.4 : 3)); if (cam.fov !== 48) { cam.fov = 48; cam.updateProjectionMatrix(); } this.tilt = 0; this.rush = 0; this.light(); return;
    }
    const last = Math.min(...rs.map((r) => r.s)), lead = Math.max(...rs.map((r) => r.s)), ax = rs.reduce((s, r) => s + r.x, 0) / n, ay = rs.reduce((s, r) => s + r.y, 0) / n;
    // It keeps station behind the group. A burst of speed shows as somebody pulling away, not as the picture lurching.
    const want = mix(this.mid(), last, 0.75); this.camS += rs.reduce((s, r) => s + r.v, 0) / n * dt; this.camS += (want - this.camS) * k;
    this.cx = (this.cx ?? ax * 0.5) + (ax * 0.5 - (this.cx ?? 0)) * k; this.cy = (this.cy ?? ay) + (ay - (this.cy ?? ay)) * k;
    const soft = Math.min(1, this.zip), open = this.state === 'ready' || this.state === 'count' ? 1 - smooth(1.2, INTRO - 0.4, this.state === 'count' ? INTRO : this.stateT) : 0;        // comes in from high above, then settles behind
    this.punch *= Math.exp(-dt / 0.7); const wide = Math.min(11, 9 * this.zip, this.punch + (this.drop ?? 0) * 26 * this.zip); this.kick += wide > this.kick ? Math.min((wide - this.kick) * (1 - Math.exp(-dt / 0.08)), dt * 26 * clamp(this.zip, 0.7, 1.4)) : (wide - this.kick) * (1 - Math.exp(-dt / 0.45));
    const fov = (tall ? 74 : 58) + this.kick; if (Math.abs(cam.fov - fov) > 0.02) { cam.fov = fov; cam.updateProjectionMatrix(); }
    const y = this.cy * 0.5 + 6.6 + open * 9 * soft, z = 11.5 + open * 7 * soft; this.spot(this.camS - z, this.cx, y, cam.position); const lean = T[5];
    this.spot(this.camS + 13, this.cx * 0.75, this.cy * 0.55 + 0.9, w); cam.up.set(0, 1, 0); cam.lookAt(w);
    const roll = clamp(-lean * 0.55 * Math.min(1.2, this.zip) - this.tilt, -0.2 * dt, 0.2 * dt); this.tilt += roll; cam.rotateZ(this.tilt);        // a few degrees at the very most, and none on Steady
    // Whatever else is going on, everybody stays in the picture.
    cam.updateMatrixWorld(); const t = Math.tan(fov * Math.PI / 360), across = t * cam.aspect * 0.95; let back = 0; for (const r of rs) { v.copy(r.fig.g.position).applyMatrix4(cam.matrixWorldInverse); back = Math.max(back, (Math.abs(v.x) + 2) / across + v.z, (Math.abs(v.y) + 1.5) / (t * 0.94) + v.z); }
    if (Number.isFinite(back)) this.back += (back - this.back) * (dt ? 1 - Math.exp(-dt / (back > this.back ? 0.1 : 0.8)) : 1); cam.translateZ(this.back);
    this.rush += (clamp(this.kick * 0.03, 0, 0.55) * Math.min(1, this.zip) - this.rush) * k; uRush.value = this.rush; this.light();
  }
  light() {
    const p = this.camera.position; this.sky.position.copy(p); this.camera.getWorldDirection(w); this.lamp.position.copy(p).add(v.set(-14, 30, 0)); this.lamp.target.position.copy(p).addScaledVector(w, 20); this.key.position.copy(p).add(v.set(18, 4, 0)); this.key.target.position.copy(this.lamp.target.position);
  }
  // Just before the picture is drawn: no cloud shadows and no sea out here, and points sized to the picture.
  reflect(renderer) { shared.uAir.value.set(0, -1000); shared.uTime.value = this.t; shared.uTravel.value = 0; if (renderer) { const h = renderer.domElement.height; sparkInk.uniforms.uH.value = h; starInk.uniforms.uH.value = h * 0.62; } }
  dispose() { this.scene.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if ((o.isMesh || o.isPoints) && !keep.has(o.geometry)) o.geometry.dispose(); }); this.coins.forEach((o) => o.material.dispose()); this.lamps.forEach((m) => m.material.dispose()); }
}
const UP = new THREE.Vector3(0, 1, 0), BACK = new THREE.Vector3(0, 0, 1), turnY = new THREE.Quaternion();

// --- the numbers on the screen ---------------------------------------------------------------
const ORDINAL = ['', '1<sup>st</sup>', '2<sup>nd</sup>', '3<sup>rd</sup>', '4<sup>th</sup>'];
const PRAISE = { winner: 'Winner!', coins: 'Coin star!', boosts: 'Zoomer!', wings: 'Super wings!' };
export class Board {
  constructor(root) {
    this.root = root; root.innerHTML = '<div class="course"><div class="lane"></div><div class="flag"></div></div><div class="ranks"></div><div class="race-tip" role="status"><div class="disc"></div><strong></strong></div><div class="big-count" aria-live="polite"></div><canvas width="320" height="180"></canvas><div class="podium"></div><div class="veil"></div>';
    this.$ = (q) => root.querySelector(q);
  }
  start(race) {
    this.root.classList.remove('done'); this.$('.podium').innerHTML = ''; this.$('.big-count').textContent = '';
    this.$('.lane').innerHTML = race.racers.map((r) => `<i style="--c:${r.colors.main}"></i>`).join('');
    this.$('.ranks').innerHTML = race.racers.map((r) => `<div class="rank" style="--c:${r.colors.main}"><b></b><em></em><span class="coin"></span><u>0</u></div>`).join('');
    race.racers.forEach((r, i) => { this.$('.ranks').children[i].querySelector('em').textContent = r.name; }); this.seen = []; this.update(race);
  }
  update(race) {
    const rows = this.$('.ranks').children, dots = this.$('.lane').children, mid = race.mid(), going = !/ready|count/.test(race.state);
    if (going && race.live > 1.2 && this.$('.big-count').textContent) this.$('.big-count').textContent = '';
    race.racers.forEach((r, i) => {
      const key = `${r.place}|${r.coins}|${going}`; dots[i].style.left = `${clamp(mid / race.length * 100 + (r.s - mid) * 0.55, 0, 100)}%`; dots[i].style.zIndex = 9 - r.place; if (this.seen[i] === key) return;
      const row = rows[i], [place] = (this.seen[i] ?? '9|').split('|'); this.seen[i] = key; row.style.setProperty('--at', r.place - 1); row.querySelector('b').innerHTML = going ? ORDINAL[r.place] : ''; row.querySelector('u').textContent = r.coins; row.classList.toggle('top', going && r.place === 1);
      if (going && r.place < +place) { row.classList.remove('up'); void row.offsetWidth; row.classList.add('up'); }
    });
  }
  tip(picture, words) { const t = this.$('.race-tip'); this.$('.race-tip .disc').innerHTML = picture; this.$('.race-tip strong').textContent = words; t.classList.add('show'); clearTimeout(this.later); this.later = setTimeout(() => t.classList.remove('show'), 4300); }
  count(text) { this.$('.race-tip').classList.remove('show'); const b = this.$('.big-count'); b.textContent = text; b.classList.toggle('go', text === 'GO!'); b.classList.remove('beat'); void b.offsetWidth; b.classList.add('beat'); }
  blink() { const v2 = this.$('.veil'); v2.classList.remove('on'); void v2.offsetWidth; v2.classList.add('on'); }
  podium(results) {
    this.blink(); this.root.classList.add('done'); const by = (n) => results.find((r) => r.place === n), order = [2, 1, 3, 4].map(by).filter(Boolean);        // the same way round as the steps
    this.$('.podium').innerHTML = order.map((r) => `<div class="medal p${r.place}" style="--c:${r.color}"><b>${ORDINAL[r.place]}</b><em></em><p>${PRAISE[r.praise]}</p><span><i class="coin"></i>${r.coins} + ${r.prize}</span></div>`).join(''); order.forEach((r, k) => { this.$('.podium').children[k].querySelector('em').textContent = r.name; });
  }
}
