// The Amazon rainforest: giant trees, the brown-green river, the huge waterfall you dive down, and everybody who lives there.
// Importing this file adds its animals and scenes to the lists in models.js and places.js. The way over the falls is in plunge.js.
import * as THREE from 'three';
import { plain } from './power.js';
import { spout } from './plunge.js';
import { P, group, bake, mat, ANIMALS, PILLARS } from './models.js';
import { noise3, mix, smooth, shared, softDot, WATER } from './surfaces.js';
import { SUNLIGHT } from './sky.js';
import { PLACES, LONG, face, look, photo, once, standard, drawn, speckle } from './places.js';

const seeded = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (r, a) => a[Math.floor(r() * a.length)], both = (fn) => [fn(-1), fn(1)].flat();

// --- the shape of the land ------------------------------------------------------------
// Heights are measured from the ground of the leg, wherever that is: `high` legs are lifted as a whole (see `lift` in world.js).
// The river swings from side to side, but always leaves the middle clear to fly along.
export function river(trip, D) {        // where the middle of the river is, and how far it is to each bank
  const lip = trip.lip ?? 1e9, below = D > lip, calm = below ? smooth(lip + 45, lip + 110, D) : 1 - smooth(lip - 130, lip - 50, D);
  return { mid: (Math.sin(D * 0.021) * 5.5 + Math.sin(D * 0.0091 + 1) * 3) * calm, half: (below ? mix(26, 18.5, calm) : mix(18, 21.5, calm)) + noise3(D * 0.03, 3, 9) * 3 * calm };
}
export function amazonLand(trip, x, D) {
  const dry = trip.dry(D), { mid, half } = river(trip, D), off = Math.abs(x - mid), far = Math.abs(x), below = D > (trip.lip ?? 1e9);
  const bumps = noise3(x * 0.055 + 9, D * 0.045 + 40, 4) * 5 + noise3(x * 0.16 + 60, D * 0.14, 8) * 1.6, small = (noise3(x * 0.3 + 90, D * 0.3, 2) - 0.5) * 0.25 * smooth(7, 12, far);
  const bank = smooth(half - 3, half + 5, off), wet = mix(-3.6, 0.7 + bumps * smooth(half, half + 24, off) + (below ? smooth(half + 3, half + 30, off) * 15 : 0), bank);
  return mix(wet, bumps * smooth(11, 40, far), dry) + small;
}
export const RELIEF = { amazon: amazonLand };

// --- what things are made of -------------------------------------------------------------
// Leaves: pieces of the photographs, lit the same from both sides, moving a little in the wind.
const WIND = (much) => (s) => {
  s.uniforms.uTime = shared.uTime;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
      float gust = sin(uTime * 1.1 + instanceMatrix[3].x * .6 + instanceMatrix[3].z * .35); transformed.x += gust * position.y * ${much.toFixed(3)}; transformed.z += gust * position.y * ${(much * 0.5).toFixed(3)};
    #endif`);
  s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
};
const leaves = (name, glow, sway, cut = 0.4) => once(`am:${name}${glow}`, () => { const m = standard({ map: photo(name), alphaTest: cut, side: THREE.DoubleSide, roughness: 0.85, emissiveMap: photo(name), emissive: '#cfe88a', emissiveIntensity: glow }); m.onBeforeCompile = WIND(sway); m.customProgramCacheKey = () => 'leaves' + sway; return m; });
const green = () => once('am:green', () => { const m = standard({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }); m.onBeforeCompile = WIND(0.02); m.customProgramCacheKey = () => 'amgreen'; return m; });
const bark = () => once('am:bark', () => standard({ roughness: 0.95, map: drawn(256, 512, (g, w, h) => {
  g.fillStyle = '#8b7560'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 230; i++) { const x = Math.random() * w, y = Math.random() * h, l = 60 + Math.random() * 190; g.fillStyle = ['rgb(48 34 24 / .3)', 'rgb(196 176 150 / .2)', 'rgb(70 52 38 / .28)'][i % 3]; for (const o of [0, -h]) g.fillRect(x, y + o, 1 + Math.random() * 6, l); }
  for (let i = 0; i < 60; i++) { const x = Math.random() * w, y = Math.random() * h, s = 8 + Math.random() * 30; g.fillStyle = i % 3 ? 'rgb(94 132 58 / .2)' : 'rgb(160 178 130 / .2)'; for (const o of [0, -h, h]) { g.beginPath(); g.ellipse(x, y + o, s * 0.5, s, 0, 0, 7); g.fill(); } }
  speckle(g, w, h, 9000, ['rgb(255 245 220 / .1)', 'rgb(20 12 6 / .16)', 'rgb(110 150 60 / .16)']);
}) }));

// --- shapes ----------------------------------------------------------------------------------
const shape = (key, make) => once(`am:${key}${plain.on ? 'low' : ''}`, make);
function build(pos, nor, uv, col, idx) { const g = new THREE.BufferGeometry(); for (const [n, l, w] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) if (l) g.setAttribute(n, new THREE.Float32BufferAttribute(l, w)); if (idx) g.setIndex(idx); if (!nor) g.computeVertexNormals(); return g; }
// Flat pictures standing at different angles. Each: middle, which way is across, which way is up. `crop` is the part of the photograph to use.
const cards = (list, [u0, v0, u1, v1], nor = [0, 0.8, 0.6]) => { const pos = [], n = [], uv = [], idx = []; list.forEach(([c, a, b], i) => { for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(...c.map((k, j) => k + a[j] * p + b[j] * q)); n.push(...nor); uv.push(p < 0 ? u0 : u1, q < 0 ? v0 : v1); } const k = i * 4; idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }); return build(pos, n, uv, null, idx); };
const crown = () => shape('crown', () => cards([[[0, 0, 0], [0.8, 0.1, 0.3], [-0.1, 0.55, 0.12]], [[0.1, 0.05, -0.1], [-0.35, 0, 0.78], [0.05, 0.55, 0.1]], [[0, 0.12, 0], [0.75, 0.08, 0.2], [-0.15, 0.12, 0.7]], [[0.15, -0.2, 0.1], [0.5, -0.1, -0.5], [0.45, 0.2, 0.42]]], [0.02, 0.36, 0.98, 0.99]));
const bush = () => shape('bush', () => cards([0.35, 1.4, 2.44].map((a) => [[0, 0.5, 0], [Math.cos(a) * 0.93, 0, Math.sin(a) * 0.93], [0, 0.5, 0]]), [0, 0, 1, 1], [0, 0.75, 0.66]));
const bigleaf = () => shape('bigleaf', () => cards([[[0, -0.45, 0], [0.6, 0, 0.1], [0, 0.5, 0.1]], [[0, -0.4, 0], [0.1, 0, 0.6], [0.1, 0.5, 0]]], [0.22, 0.42, 0.62, 1]));
const palmy = () => shape('palmy', () => cards([0.3, 1.87].map((a) => [[0, 0.5, 0], [Math.cos(a) * 0.33, 0, Math.sin(a) * 0.33], [0, 0.5, 0]]), [0, 0, 1, 1], [0, 0.75, 0.66]));
// A giant's trunk: straight and tall, standing on roots like the fins of a rocket. One across and one tall.
const HIGH = 38;
const trunk = (fins = 5, flare = 2.3) => shape(`trunk${fins}${flare}`, () => {
  const A = plain.on ? 15 : 40, rows = [0, 0.4, 1, 1.8, 2.8, 4, 5.5, 8, 13, 21, 30, HIGH], pos = [], uv = [], col = [], idx = [];
  rows.forEach((y, j) => { for (let i = 0; i <= A; i++) { const a = i / A * Math.PI * 2, fin = Math.max(0, Math.cos(a * fins)) ** 3, rad = mix(1, 0.72, y / HIGH) + fin * flare * Math.exp(-y / 1.9) + 0.25 * Math.exp(-y / 1.2) + (y > HIGH - 9 ? 0 : 0.05 * Math.sin(a * 3 + y)); pos.push(Math.cos(a) * rad, y - 1, Math.sin(a) * rad); uv.push(i / A * 3, y / 7); const c = mix(0.62, 1.1, smooth(0, 5, y)) * mix(0.8, 1.08, fin); col.push(c, c * mix(1.08, 1, smooth(0, 5, y)), c); if (i < A && j < rows.length - 1) { const k = j * (A + 1) + i; idx.push(k, k + A + 1, k + 1, k + 1, k + A + 1, k + A + 2); } } });
  return build(pos, null, uv, col, idx);
});
const wood = () => once('am:wood', () => { const m = bark().clone(); m.vertexColors = true; return m; });
// A round, bending pole: branches, vines, roots, snakes. It gets thinner from r0 to r1.
export function tube(pts, r0, r1, around = 8, steps = pts.length * 4) {
  const line = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), f = line.computeFrenetFrames(steps, false), pos = [], nor = [], uv = [], idx = [], c = new THREE.Vector3(), long = line.getLength();
  for (let i = 0; i <= steps; i++) { const t = i / steps, r = mix(r0, r1, t); line.getPointAt(t, c); for (let j = 0; j <= around; j++) { const a = j / around * Math.PI * 2, n = f.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(f.binormals[i], Math.sin(a)); pos.push(c.x + n.x * r, c.y + n.y * r, c.z + n.z * r); nor.push(n.x, n.y, n.z); uv.push(j / around, t * long / 5); if (i < steps && j < around) { const k = i * (around + 1) + j; idx.push(k, k + 1, k + around + 1, k + 1, k + around + 2, k + around + 1); } } }
  return build(pos, nor, uv, null, idx);
}
const bent = (color, pts, r0, r1, around, steps) => { const m = new THREE.Mesh(tube(pts, r0, r1, around, steps), mat(color)); m.userData = { shape: 'tube', reach: [0.01, 0.01, 0.01] }; m.castShadow = m.receiveShadow = true; return m; };
// Long hanging vines with little leaves. They hang down from y = 0, about 10 long.
const vine = (v) => shape('vine' + v, () => {
  const r = seeded(v * 77 + 5), pos = [], col = [], tri = (a, b, c, k) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) col.push(...k); };
  for (let q = 0; q < 3; q++) {
    const x0 = (q - 1) * 0.5, z0 = r() - 0.5, long = 5 + r() * 5, wob = r() * 6, at = (y) => [x0 + Math.sin(y * 0.5 + wob) * 0.22, -y, z0 + Math.cos(y * 0.4 + wob) * 0.22], w = 0.055, tone = [0.16, 0.2, 0.07];
    for (let i = 0; i < 9; i++) { const a = at(i / 9 * long), b = at((i + 1) / 9 * long); for (const [dx, dz] of [[w, 0], [0, w]]) { const A = [a[0] - dx, a[1], a[2] - dz], B = [a[0] + dx, a[1], a[2] + dz], C = [b[0] + dx, b[1], b[2] + dz], E = [b[0] - dx, b[1], b[2] - dz]; tri(A, B, C, tone); tri(A, C, E, tone); } }
    for (let i = 0; i < 16; i++) { const p = at(r() * long), a = r() * 6.3, l = 0.3 + r() * 0.3, g = 0.75 + r() * 0.5, c = [0.1 * g, 0.3 * g, 0.05 * g], X = Math.cos(a), Z = Math.sin(a); tri(p, [p[0] + X * l * 0.6 - Z * 0.13, p[1] - 0.06, p[2] + Z * l * 0.6 + X * 0.13], [p[0] + X * l, p[1] - 0.26, p[2] + Z * l], c); tri(p, [p[0] + X * l, p[1] - 0.26, p[2] + Z * l], [p[0] + X * l * 0.6 + Z * 0.13, p[1] - 0.06, p[2] + Z * l * 0.6 - X * 0.13], c); }
  }
  const nor = pos.map((_, i) => [0, 0.8, 0.6][i % 3]); return build(pos, nor, null, col);
});
// The giant water lily: a green plate with a turned-up rim.
const pad = () => shape('pad', () => {
  const A = plain.on ? 16 : 30, pos = [0, 0, 0], col = [0.2, 0.36, 0.1], idx = [], rings = [[0.55, 0, 0.19, 0.4, 0.1], [0.94, 0.01, 0.25, 0.48, 0.13], [1, 0.13, 0.42, 0.34, 0.14]];
  rings.forEach(([rad, y, ...c], j) => { for (let i = 0; i <= A; i++) { const a = 0.1 + i / A * 6.08, k = i % 2 ? 1 : 0.86; pos.push(Math.cos(a) * rad, y, Math.sin(a) * rad); col.push(c[0] * k, c[1] * k, c[2] * k); if (i < A) { const q = 1 + j * (A + 1) + i; if (!j) idx.push(0, q + 1, q); else idx.push(q - A - 1, q + 1, q, q - A - 1, q - A, q + 1); } } });
  return build(pos, pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), null, col, idx);
});
const shape1 = (key, parts, kind = 'paint') => shape(key, () => bake(group(parts()), kind).geometry);
const bloom = () => shape1('bloom', () => [P('ball', '#ffd84a', 0.13, [0, 0.16, 0]), [0, 1, 2, 3, 4, 5, 6, 7].map((i) => P('ball', i % 2 ? '#ff9cc6' : '#ffd7e8', [0.24, 0.05, 0.11], [Math.cos(i * 0.785) * 0.22, 0.12 + (i % 2) * 0.05, Math.sin(i * 0.785) * 0.22], [0, -i * 0.785, 0.5]))]);
const heliconia = () => shape1('heliconia', () => [P('cyl', '#3f8a3a', [0.05, 1.9, 0.05], [0, 0.9, 0]), [0, 1, 2, 3, 4].map((i) => P('cone', i % 2 ? '#ff8a2a' : '#ef3b2f', [0.12, 0.62, 0.1], [(i % 2 ? 1 : -1) * 0.24, 1.2 + i * 0.22, 0], [0, 0, (i % 2 ? -1 : 1) * 1])), both((k) => P('ball', '#4fa548', [0.8, 0.06, 0.24], [k * 0.6, 0.7, 0], [0, k * 0.3, k * 0.7]))]);
const mushroom = () => shape1('mushroom', () => [[0, 0, 1], [0.5, 0.2, 0.7], [-0.35, 0.3, 0.55]].map(([x, z, s]) => [P('cyl', '#f4ead2', [0.08 * s, 0.5 * s, 0.08 * s], [x, 0.25 * s, z]), P('ball', '#ff7a45', [0.34 * s, 0.18 * s, 0.34 * s], [x, 0.52 * s, z]), P('ball', '#fff1d6', [0.07 * s, 0.04 * s, 0.07 * s], [x + 0.14 * s, 0.67 * s, z + 0.1 * s])]));
const boulder = () => shape('boulder', () => { const g = new THREE.IcosahedronGeometry(1, plain.on ? 2 : 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.75 + noise3(p.getX(i) * 1.7 + 9, p.getY(i) * 1.7 + 9, p.getZ(i) * 1.7 + 9) * 0.5; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k); } g.computeVertexNormals(); return g; });

// Lots of copies of one shape, drawn all at once. Each: { x, y, z, s (or [sx, sy, sz]), turn, tip, lean, c }.
// `few` is the share that is kept on older computers.
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), V = new THREE.Vector3(), C = new THREE.Color();
function scatter(o, geo, material, list, { few = 0.5, shadow = false, small = false } = {}) {
  const n = plain.on ? Math.ceil(list.length * few) : list.length; if (!n) return;
  const m = new THREE.InstancedMesh(geo, material, n);
  for (let i = 0; i < n; i++) { const { x, y, z, s = 1, turn = 0, tip = 0, lean = 0, c } = list[i]; m.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(tip, turn, lean, 'YXZ')), Array.isArray(s) ? S.set(...s) : S.set(s, s, s))); if (c !== undefined) m.setColorAt(i, C.set(c)); }
  m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = !shadow; if (small) m.layers.set(1);        // small things are left out of the river's mirror
  o.add(m); return m;
}
const drop = (o) => { o.userData.drop = () => o.traverse((m) => { if (m.isInstancedMesh) m.dispose(); if (m.userData.mine) m.geometry.dispose(); }); return o; };
const TINTS = ['#ffffff', '#d9f0a8', '#b4dc8c', '#f2ffc4', '#9cc97c', '#e4f5b0'], DEEP = ['#9cc97c', '#86b86a', '#b4d890', '#79a862'];

// --- light and air -------------------------------------------------------------------------------
const air = (vertexShader, fragmentShader, extra = {}) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: shared.uTime, uDot: { value: softDot } }, vertexShader, fragmentShader: fragmentShader.replace(/}\s*$/, '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'), ...extra });
const quad = () => once('am:quad', () => new THREE.PlaneGeometry(2, 2));
function specks(material, list, names, base = quad()) {        // copies with numbers of their own instead of a full place and turn
  const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of ['position', 'uv', 'color']) if (base.attributes[k]) g.setAttribute(k, base.attributes[k]);
  names.forEach((n, i) => g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((q) => q[i])), list[0][i].length))); g.instanceCount = plain.on ? Math.ceil(list.length * 0.5) : list.length;
  const m = new THREE.Mesh(g, material); m.frustumCulled = false; m.layers.set(1); m.userData.mine = true; return m;
}
// Shafts of sunlight coming down through the leaves. They fade out close to the camera, so nothing gets hidden behind them.
const beams = () => once('am:beams', () => air(`attribute vec3 at; attribute vec3 big; uniform float uTime; varying vec2 vU; varying float vA;
  void main() { vec3 axis = normalize(vec3(${SUNLIGHT.toArray().map((n) => n.toFixed(3)).join()})); vec3 a = (modelMatrix * vec4(at, 1.)).xyz, side = normalize(cross(axis, cameraPosition - a)); vec3 p = a + axis * (uv.y * big.y) + side * position.x * big.x * (1. - uv.y * .45);
    vec4 v = viewMatrix * vec4(p, 1.); vU = uv; vA = (.7 + .3 * sin(uTime * .5 + big.z)) * smoothstep(9., 30., -v.z) * (1. - smoothstep(90., 170., -v.z)); gl_Position = projectionMatrix * v; }`,
  'varying vec2 vU; varying float vA; void main() { float w = 1. - abs(vU.x * 2. - 1.); gl_FragColor = vec4(vec3(1., .93, .6), w * w * smoothstep(0., .25, vU.y) * smoothstep(1., .6, vU.y) * vA * .23); }', { blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
// Mist: soft white puffs that rise and drift. `move`: size, where it is in its life, how far it rises, how thick it is.
const mist = () => once('am:mist', () => air(`attribute vec3 at; attribute vec4 move; uniform float uTime; varying vec2 vU; varying float vA;
  void main() { float k = fract(uTime * .11 + move.y); vec3 p = at + vec3(sin(move.y * 40. + uTime * .3) * 2., k * move.z, k * 7. * sin(move.y * 23.)); vec4 v = modelViewMatrix * vec4(p, 1.); float far = -v.z; v.xy += position.xy * move.x * (.55 + k * .8); vU = uv; vA = move.w * smoothstep(0., .2, k) * (1. - k) * smoothstep(5., 26., far); gl_Position = projectionMatrix * v; }`,
  'uniform sampler2D uDot; varying vec2 vU; varying float vA; void main() { gl_FragColor = vec4(vec3(.95, 1., .97), texture2D(uDot, vU).a * vA); }'));
// Seeds and pollen floating in the light, and fireflies in the shade.
const motes = () => once('am:motes', () => air(`attribute vec3 at; attribute vec2 move; uniform float uTime; varying vec2 vU; varying float vA;
  void main() { vec3 p = at + vec3(sin(uTime * .5 + move.x * 6.), sin(uTime * .37 + move.x * 11.) * .8, cos(uTime * .43 + move.x * 17.)); vec4 v = modelViewMatrix * vec4(p, 1.); float far = -v.z; v.xy += position.xy * move.y; vU = uv; vA = smoothstep(4., 10., far) * (1. - smoothstep(45., 80., far)) * (.5 + .5 * sin(uTime * 2. + move.x * 30.)); gl_Position = projectionMatrix * v; }`,
  'uniform sampler2D uDot; varying vec2 vU; varying float vA; void main() { gl_FragColor = vec4(vec3(1.3, 1.25, .7), texture2D(uDot, vU).a * vA * .8); }', { blending: THREE.AdditiveBlending }));
// Butterflies. Each flutters round its own spot. `tint` is the color of the wings.
const wing = () => once('am:wing', () => { const pos = [], uv = [], tri = (...p) => p.forEach(([x, y, z]) => { pos.push(x, y, z); uv.push(Math.abs(x), z); }); for (const k of [-1, 1]) { tri([0, 0, -0.35], [k, 0, -0.75], [k * 0.85, 0, 0.05]); tri([0, 0, -0.35], [k * 0.85, 0, 0.05], [0, 0, 0.2]); tri([0, 0, 0.05], [k * 0.85, 0, 0.05], [k * 0.6, 0, 0.7]); tri([0, 0, 0.05], [k * 0.6, 0, 0.7], [0, 0, 0.4]); } const g = build(pos, pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), uv); g.setIndex([...Array(pos.length / 3).keys()]); return g; });
const flutter = () => once('am:flutter', () => air(`attribute vec3 at; attribute vec3 move; attribute vec3 tint; uniform float uTime; varying vec3 vC; varying vec2 vU;
  void main() { float t = uTime * (.5 + move.x * .3) + move.x * 40.; vec3 p = position * move.y; float flap = sin(uTime * 13. + move.x * 50.) * 1.1; p = vec3(p.x * cos(flap), abs(p.x) * sin(flap), p.z); float a = -cos(t) * 1.4 + sin(t * 1.7); p = vec3(p.x * cos(a) + p.z * sin(a), p.y, p.z * cos(a) - p.x * sin(a));
    p += at + vec3(sin(t) * move.z, sin(t * 2.3) * .9 + sin(uTime * 5. + move.x * 9.) * .15, cos(t * .8) * move.z); vC = tint; vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
  'varying vec3 vC; varying vec2 vU; void main() { float edge = smoothstep(.62, .8, vU.x); gl_FragColor = vec4(mix(vC * (1.1 - .3 * vU.x), vec3(.03, .03, .05), edge), 1.); }', { side: THREE.DoubleSide, transparent: false, depthWrite: true }));
const WINGS = ['#2f8cff', '#2f8cff', '#3fa8ff', '#ffb52e', '#ff7a3a', '#f7f0c8'].map((c) => new THREE.Color(c).toArray());

// --- the forest -----------------------------------------------------------------------------------------
// One stretch of forest. Nothing solid comes nearer to the middle than about 10 meters; over the way the leaves start at 16.
function forest(e) {
  const o = new THREE.Group(), r = seeded(Math.round(e.D) * 31 + 7), z = () => (r() - 0.5) * LONG, land = (x, q) => e.land(x, e.D - q), side = () => (r() < 0.5 ? -1 : 1);
  const trunks = [], over = [], high = [], low = [], palms = [], vines = [[], []], shrubs = [], flowers = [], caps = [], hang = [];
  both((k) => { for (let i = 0; i < 9; i++) { const near = i < 2, x = k * (near ? 16.5 + r() * 3 : 21 + r() ** 1.2 * 42), q = near ? (i - 0.5) * 20 + (r() - 0.5) * 9 : z(), s = near ? 1.15 + r() * 0.5 : 0.6 + r() * 0.8; trunks.push({ x, y: land(x, q), z: q, s: [s, 0.85 + r() * 0.2, s], turn: r() * 6, lean: (r() - 0.5) * 0.05, c: pick(r, ['#ffffff', '#e8dccb', '#cfc4ae', '#d8e0c0']) }); } return []; });
  for (let i = 0; i < 26; i++) over.push({ x: (r() - 0.5) * 30, y: 21.5 + r() * 9, z: z(), s: 5.5 + r() * 3.5, turn: r() * 6, tip: (r() - 0.5) * 0.7, lean: (r() - 0.5) * 0.7, c: pick(r, TINTS) });
  for (let i = 0; i < 48; i++) { const x = side() * (17 + r() ** 1.1 * 50); high.push({ x, y: 13 + r() * 20, z: z(), s: 5.5 + r() * 5, turn: r() * 6, tip: (r() - 0.5) * 0.5, c: pick(r, TINTS) }); }
  for (let i = 0; i < 30; i++) { const x = side() * (20 + r() ** 1.1 * 46), q = z(); low.push({ x, y: land(x, q) + 2 + r() * 8, z: q, s: 3.5 + r() * 3.5, turn: r() * 6, c: pick(r, DEEP) }); }
  for (let i = 0; i < 58; i++) { const x = side() * (11.6 + r() ** 1.5 * 40), q = z(), s = (2.1 + r() * 2.4) * (Math.abs(x) < 14 ? 0.62 : 1); shrubs.push({ x, y: land(x, q) - 0.2, z: q, s, turn: r() * 6, c: pick(r, TINTS) }); }
  for (let i = 0; i < 7; i++) { const x = side() * (15 + r() * 30), q = z(), s = 8 + r() * 6; palms.push({ x, y: land(x, q) - 0.2, z: q, s, turn: r() * 6, c: pick(r, TINTS) }); }
  for (let i = 0; i < 26; i++) { const over_ = i < 9, x = over_ ? (r() - 0.5) * 20 : side() * (11.5 + r() * 16), y = over_ ? 24 + r() * 4 : 18 + r() * 8, long = over_ ? 0.55 + r() * 0.3 : 0.9 + r() * 0.9; vines[i % 2].push({ x, y, z: z(), s: [1 + r() * 0.5, long, 1 + r() * 0.5], turn: r() * 6 }); }
  for (let i = 0; i < 16; i++) { const x = side() * (13 + r() * 11), q = z(); hang.push({ x, y: 9 + r() * 12, z: q, s: 1.8 + r() * 1.8, turn: r() * 6, c: pick(r, TINTS) }); }
  for (let i = 0; i < 9; i++) { const x = side() * (9.6 + r() * 6), q = z(); flowers.push({ x, y: land(x, q) - 0.1, z: q, s: 0.9 + r() * 0.7, turn: r() * 6 }); }
  for (let i = 0; i < 7; i++) { const x = side() * (8.4 + r() * 5), q = z(); caps.push({ x, y: land(x, q) - 0.05, z: q, s: 0.9 + r() * 0.9, turn: r() * 6 }); }
  for (const l of [trunks, over, high, low, shrubs, palms, hang, flowers, caps, ...vines]) l.splice(0, l.length, ...l.filter((q) => e.D - q.z < e.stop));        // the trees stop where the river starts
  const all = scatter(o, trunk(), wood(), trunks, { few: 0.7, shadow: true }); if (all) all.receiveShadow = true;
  scatter(o, crown(), leaves('tree', 0.34, 0.03), over, { few: 0.8, shadow: true }); scatter(o, crown(), leaves('tree', 0.2, 0.03), [...high, ...low], { few: 0.62 });
  scatter(o, bush(), leaves('jungle', 0.16, 0.03), shrubs, { few: 0.62 }); scatter(o, palmy(), leaves('palm', 0.16, 0.02), palms); scatter(o, bigleaf(), leaves('jungle', 0.16, 0.03), hang, { small: true });
  vines.forEach((l, i) => scatter(o, vine(i), green(), l, { small: true })); scatter(o, heliconia(), green(), flowers, { small: true }); scatter(o, mushroom(), green(), caps, { small: true });
  o.add(specks(beams(), Array.from({ length: 7 }, () => { const x = (r() - 0.35) * 46; return [[x, -1, z()], [1.1 + r() * 2.2, 30 + r() * 8, r() * 6]]; }), ['at', 'big']));
  if (!plain.on) o.add(specks(motes(), Array.from({ length: 34 }, () => [[(r() - 0.5) * 34, 1 + r() * 14, z()], [r(), 0.05 + r() * 0.07]]), ['at', 'move']));
  o.add(butterflies(r, 6, () => [side() * (6 + r() * 9), 2.5 + r() * 8, z()]));
  return drop(o);
}
const butterflies = (r, n, at) => specks(flutter(), Array.from({ length: n }, () => [at(), [r(), 0.42 + r() * 0.24, 1 + r() * 2], pick(r, WINGS)]), ['at', 'move', 'tint'], wing());

// --- along the river ---------------------------------------------------------------------------------------
// Both banks, above and below the falls: a wall of trees leaning over the water, and lily pads where it is calm.
function banks(e) {
  const o = new THREE.Group(), r = seeded(Math.round(e.D) * 17 + 3), below = e.D > e.lip, wall = [], tall = [], shrubs = [], trunks = [], palms = [], vines = [[], []], pads = [], blooms = [], rocks = [];
  const spot = () => { let D; do D = e.D + (r() - 0.5) * LONG; while (!below && D > e.lip - 3); return D; };
  const start = e.start + 14, wet = (D) => D > start && D < e.stop - 48;
  both((k) => {
    const edge = (D) => { const { mid, half } = river({ lip: e.lip }, D); return mid + k * half; };
    const put = (list, out, up, extra) => { const D = spot(), x = edge(D) + k * out, y = e.land(x, D); list.push({ x, y: y + up, z: e.D - D, turn: r() * 6, c: pick(r, TINTS), ...extra(y) }); };
    for (let i = 0; i < 26; i++) put(shrubs, 1 + r() * 9, -0.3, () => ({ s: 2 + r() * 2.2 }));
    for (let i = 0; i < 12; i++) put(shrubs, 10 + r() * 24, -0.3, () => ({ s: 2.6 + r() * 2.8 }));
    for (let i = 0; i < 26; i++) { const out = 4 + r() ** 1.2 * 34; put(wall, out, 2.5 + r() * (below ? 6 : Math.min(18, 5 + out * 0.8)), () => ({ s: 4 + r() * 4 })); }
    for (let i = 0; i < 4; i++) { const out = 6 + r() * 16, h = 0.45 + r() * 0.3, D = spot(), x = edge(D) + k * out, y = e.land(x, D), s = 0.45 + r() * 0.4; trunks.push({ x, y, z: e.D - D, s: [s, h, s], turn: r() * 6, lean: -k * 0.05 }); for (let q = 0; q < 5; q++) tall.push({ x: x + (r() - 0.5) * 8, y: y + HIGH * h - 1 + (r() - 0.5) * 5, z: e.D - D + (r() - 0.5) * 8, s: 4.5 + r() * 3, turn: r() * 6, tip: (r() - 0.5) * 0.4, c: pick(r, TINTS) }); }
    for (let i = 0; i < 4; i++) put(palms, 1.5 + r() * 8, -0.3, () => ({ s: 8 + r() * 6, lean: k * (0.05 + r() * 0.16) }));
    for (let i = 0; i < 5; i++) { const D = spot(), x = edge(D) + k * (1 + r() * 4); vines[i % 2].push({ x, y: e.land(x, D) + 9 + r() * 3, z: e.D - D, s: [1, 0.7 + r() * 0.4, 1], turn: r() * 6 }); }
    if (!below) for (let c = 0; c < 2; c++) { const D0 = spot(), out = 4 + r() * 5; for (let i = 0; i < 11; i++) { const D = D0 + (r() - 0.5) * 13, x = edge(D) - k * (out + (r() - 0.5) * 7), s = 0.7 + r() * 1; if (!wet(D) || D > e.lip - 85 || pads.some((p) => Math.hypot(p.x - x, p.z - e.D + D) < (p.s + s) * 0.98)) continue; pads.push({ x, y: WATER + 0.2, z: e.D - D, s, turn: r() * 6, c: pick(r, ['#ffffff', '#e8ffd0', '#d0f0b0']) }); if (r() < 0.3) blooms.push({ x: x + s * 0.3, y: WATER + 0.24, z: e.D - D, s: 1.5 + r() }); } }
    if (below) for (let i = 0; i < 54; i++) {        // trees behind the banks, clinging to the walls of the gorge, and all over the top
      const D = spot(), low = i % 3 === 0, on = i % 3 === 1, v = on ? 0.25 + r() * 0.7 : 1, f = face(D, v, k, 44, e), out = low || on ? 0 : r() ** 0.8 * 58, x = low ? k * (33 + r() * 16) : f[0] + k * out;
      wall.push({ x, y: (low ? e.land(x, D) + 4 : f[1] + out * 0.08) + r() * 4, z: e.D - D, s: on ? 4 + r() * 3 : 7.5 + r() * 5, turn: r() * 6, c: pick(r, TINTS) });
    }
    if (below) for (let i = 0; i < 6; i++) { const D = spot(), x = edge(D) + k * (r() * 5 - 2.5), s = 0.8 + r() * 1.7; rocks.push({ x, y: e.land(x, D) + s * 0.25, z: e.D - D, s: [s * 1.3, s, s], turn: r() * 6, c: pick(r, ['#6f6a58', '#7d7a66', '#5d6a4a']) }); }
    return [];
  });
  scatter(o, bush(), leaves('jungle', 0.14, 0.03), shrubs, { few: 0.6 }); scatter(o, crown(), leaves('tree', 0.2, 0.03), [...tall, ...wall], { few: 0.7, shadow: !below }); scatter(o, palmy(), leaves('palm', 0.16, 0.02), palms);
  scatter(o, trunk(), wood(), trunks, { few: 1, shadow: true }); vines.forEach((l, i) => scatter(o, vine(i), green(), l, { small: true }));
  scatter(o, pad(), green(), pads, { few: 0.8, small: true }); scatter(o, bloom(), green(), blooms, { small: true }); scatter(o, boulder(), once('am:rock', () => standard({ roughness: 0.8 })), rocks, { few: 1 });
  if (!below || e.D > e.lip + 60) o.add(butterflies(r, 4, () => [(r() < 0.5 ? -1 : 1) * (6 + r() * 8), 2.5 + r() * 7, (r() - 0.5) * LONG]));
  return drop(o);
}

// --- the great falls --------------------------------------------------------------------------------------------
const RUNUP = 84, WIDTH = 19;
const torrent = () => once('am:torrent', () => {
  const m = new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = shared.uTime; s.uniforms.uGrain = shared.uGrain; s.uniforms.uDeep = shared.uDeep;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 flow; varying vec3 vFlow; varying vec3 vWay;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlow = flow; vWay = cameraPosition - (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGrain; uniform vec3 uDeep; uniform float uTime; varying vec3 vFlow; varying vec3 vWay;').replace('#include <map_fragment>', `
      float x = vFlow.x, s = vFlow.y, down = smoothstep(-3., 7., s), t = uTime;
      float a = texture2D(uGrain, vec2(x * .07 + .02 * sin(s * .05), s * mix(.016, .009, down) - t * .16)).r, b = texture2D(uGrain, vec2(x * .21 + .4, s * .026 - t * .3)).g, c = texture2D(uGrain, vec2(x * .5, s * .06 - t * .62)).r, broad = texture2D(uGrain, vec2(x * .028 + .7, s * .004 - t * .035)).g;
      float white = smoothstep(.34, .72, a * .5 + b * .3 + c * .2 + (broad - .5) * .5), rapid = smoothstep(-60., -8., s);
      vec3 river = uDeep * mix(.42, .62, a) + vec3(.02, .05, .03), foam = vec3(.93, .99, .97), shade = mix(uDeep * .55 + vec3(.1, .2, .17), vec3(.4, .62, .58), broad);
      float low = 1. - clamp(normalize(vWay).y + (b - .5) * .3, 0., 1.); river = mix(river, vec3(.62, .74, .5), low * low * low * .8 + .06);
      vec3 calm = mix(river, foam, smoothstep(mix(.92, .5, rapid), mix(1.05, .8, rapid), b * .5 + c * .5 + (a - .5) * .5) * .85);
      diffuseColor.rgb = mix(calm, mix(shade, foam, white), down);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.02, 1.05, 1.03), smoothstep(30., 82., s) * .55);
      float rag = abs(x) + (b - .5) * 3. * down; diffuseColor.a = mix(smoothstep(-${RUNUP}., -46., s), 1., down) * (1. - smoothstep(${WIDTH}. - 1.6, ${WIDTH}. - .2, rag) * step(-2., s));
      if (diffuseColor.a < .01) discard;`);
  };
  return m;
});
// White water where the falls land, spreading out over the pool.
const churn = () => once('am:churn', () => {
  const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = shared.uTime; s.uniforms.uGrain = shared.uGrain; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGrain; uniform float uTime; varying vec2 vP;').replace('#include <map_fragment>', `
      float out_ = -vP.y, r = length(vec2(vP.x * .8, out_ * .62)); vec2 way = normalize(vec2(vP.x * .6, out_ + 12.));
      float a = texture2D(uGrain, vP * .045 - way * uTime * vec2(.05, -.05)).r, b = texture2D(uGrain, vP * .13 - way * uTime * vec2(.11, -.11)).g;
      float k = smoothstep(.2, .62, a * .55 + b * .45 + .62 - r * .034); diffuseColor = vec4(vec3(.96, 1., .98) * (.86 + b * .2), k * (1. - smoothstep(22., 34., r)) * .95); if (diffuseColor.a < .01) discard;`);
  };
  return m;
});
const bow = () => once('am:bow', () => air('varying vec2 vU; varying float vF; void main() { vec4 v = modelViewMatrix * vec4(position, 1.); vU = uv; vF = smoothstep(14., 55., -v.z); gl_Position = projectionMatrix * v; }',
  `varying vec2 vU; varying float vF; void main() { float k = vU.y; vec3 c = clamp(vec3(smoothstep(.45, .8, k) + smoothstep(.2, .02, k) * .55, smoothstep(.2, .45, k) * smoothstep(.95, .68, k), smoothstep(.5, .28, k)), 0., 1.);
    gl_FragColor = vec4(c, smoothstep(0., .22, k) * smoothstep(1., .8, k) * smoothstep(0., .16, vU.x) * smoothstep(1., .84, vU.x) * vF * .5); }`, { side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
const bowShape = () => once('am:bowshape', () => { const pos = [], uv = [], idx = [], n = 48; for (let i = 0; i <= n; i++) for (const v of [0, 1]) { const a = i / n * Math.PI, R = 33 + v * 6; pos.push(Math.cos(a) * R, Math.sin(a) * R, 0); uv.push(i / n, v); if (i < n && !v) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } return build(pos, null, uv, null, idx); });

// The whole of the falls: the last of the upper river, the water going over, a horseshoe of cliffs round it, and the pool below.
function falls(e) {
  const o = new THREE.Group(), H = e.high, r = seeded(4), top = H + WATER + 0.1;
  // the water: a long sheet that runs level, bends over the edge, and drops
  const line = []; for (let s = -RUNUP; s < 0; s += 4) line.push([s, 0, s]); { let s = 0, was = [0, 0]; for (let i = 0; i <= 46; i++) { const fall = (i / 46) ** 1.7 * (H + 1.5), d = spout(fall); s += Math.hypot(d - was[0], fall - was[1]); was = [d, fall]; line.push([d, fall, s]); } }
  const sheet = (forward, wide, from, lift) => { const A = 22, rows = line.filter((q) => q[2] >= from), pos = [], flow = [], idx = []; rows.forEach(([d, fall, s], j) => { for (let i = 0; i <= A; i++) { const x = (i / A * 2 - 1) * (s < 0 ? wide + 8 * smooth(0, -30, s) : wide), f = fall > 0.5 ? (noise3(x * 0.22 + 9, fall * 0.03, 5) - 0.5) * 1.6 * smooth(0, 14, fall) + forward : 0; pos.push(x, top + lift - fall, -(d + f)); flow.push(x, s, 0); if (i < A && j < rows.length - 1) { const k = j * (A + 1) + i; idx.push(k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1); } } }); const g = build(pos, null, null, null, idx); g.setAttribute('flow', new THREE.Float32BufferAttribute(flow, 3)); const m = new THREE.Mesh(g, torrent()); m.frustumCulled = false; m.renderOrder = 1; m.userData.mine = true; return m; };
  o.add(sheet(0, WIDTH, -RUNUP, 0));
  // the cliffs: level ground first, then down. They come forward on both sides, so you fall into a great green bowl.
  const A = plain.on ? 50 : 110, B = plain.on ? 18 : 40, pos = [], uv = [], col = [], idx = [], out = (x) => smooth(17, 95, Math.abs(x)) * 62, bank = (x) => e.land(x, e.lip - 1);
  const rock = (x, t) => {        // t: 0 to 1 across the top, 1 to 2 down the face
    const fold = Math.abs(noise3(x * 0.07 + 30, 2, 6) * 2 - 1), f = out(x), wet = 1 - smooth(16, 22, Math.abs(x));
    if (t <= 1) return [x, H + bank(x) * smooth(1, 0, t * 0.5) + (wet ? -1.2 * wet : 0.1), mix(-5, f + 1, t)];
    const v = t - 1, ledge = noise3(x * 0.12 + 7, v * 9, 3), shelf = Math.round(v * 5 + noise3(x * 0.05, 1, 1)) / 5; return [x + (noise3(v * 6, x * 0.1, 9) - 0.5) * 3, mix(H + bank(x) * 0.5 - 1.2 * wet, -5, v), f + 1 + (mix(v, shelf, 0.5) * 9 + ledge * 5.5 + fold * 5) * (1 - wet) + wet * v * 3];
  };
  for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) { const u = i / A * 2 - 1, x = Math.sign(u) * Math.abs(u) ** 1.25 * 128, t = j < 6 ? j / 6 : 1 + (j - 6) / (B - 6), p = rock(x, t); pos.push(p[0], p[1], -p[2]); uv.push(x / 26, (p[1] - p[2] * 0.6) / 26); const wet = 1 - smooth(17, 25, Math.abs(x)), c = (0.75 + noise3(x * 0.13 + 5, p[1] * 0.1, 7) * 0.75) * mix(1.25, 0.55, wet); col.push(c * 0.95, c * 1.08, c * 0.9); if (i < A && j < B) { const k = i * (B + 1) + j; idx.push(k, k + 1, k + B + 1, k + 1, k + B + 2, k + B + 1); } }
  const face = new THREE.Mesh(build(pos, null, uv, col, idx), look('cliff')); face.userData.mine = true; face.frustumCulled = false; face.receiveShadow = true; o.add(face);
  // plants on the cliffs, trees along the top, rocks in the water and at the foot
  const crowns = [], shrubs = [], vines = [[], []], rocks = [], hang = [];
  for (let i = 0; i < 150; i++) { const k = i % 2 ? 1 : -1, x = k * (20.5 + r() ** 1.4 * 80), t = 1.02 + r() * 0.93, p = rock(x, t), s = 1.6 + r() * 2.8; (i % 5 < 3 ? shrubs : crowns).push({ x: p[0], y: p[1] - s * 0.45, z: -p[2] - 0.6, s: i % 5 < 3 ? s : s * 1.1, turn: r() * 6, tip: -0.25, c: pick(r, TINTS) }); if (i % 4 === 0) vines[i % 8 ? 1 : 0].push({ x: p[0], y: p[1] + 1, z: -p[2] - 1.4, s: [1.6, 1 + r(), 1.6], turn: r() * 6 }); }
  for (let i = 0; i < 110; i++) { const k = i % 2 ? 1 : -1, x = k * (24 + r() ** 1.2 * 88), t = r(), p = rock(x, t); if (i % 3) crowns.push({ x: p[0], y: p[1] + 3 + r() * 12, z: -p[2], s: 4.5 + r() * 4, turn: r() * 6, c: pick(r, TINTS) }); else shrubs.push({ x: p[0], y: p[1] - 0.3, z: -p[2], s: 2.4 + r() * 2, turn: r() * 6, c: pick(r, TINTS) }); }
  for (let i = 0; i < 13; i++) { const x = (r() - 0.5) * 2 * (WIDTH - 1.5), fall = 6 + r() * (H - 14), s = 1 + r() * 1.7; rocks.push({ x, y: top - fall, z: -spout(fall) + 0.4, s: [s * 1.2, s * 1.5, s * 0.8], turn: (r() - 0.5) * 0.8, c: '#8b9080' }); shrubs.push(...(r() < 0.55 ? [{ x, y: top - fall + s * 0.6, z: -spout(fall) - 0.1, s: 0.8 + r() * 0.5, turn: r() * 6, tip: -0.5, c: '#d9f0a8' }] : [])); }
  both((k) => { for (let i = 0; i < 4; i++) { const s = 1.2 + r() * 1.3; rocks.push({ x: k * (WIDTH - 0.6 + r() * 2), y: top + 0.1, z: 1 + i * 5 + r() * 3, s: [s, s * 0.9, s], turn: r() * 6, c: '#6a6c58' }); } for (let i = 0; i < 12; i++) { const s = 1.2 + r() * 2.8, d = 9 + r() * 38; rocks.push({ x: k * (18 + r() * 9 + d * 0.06), y: -0.9 + s * 0.2, z: -d, s: [s * 1.3, s, s], turn: r() * 6, c: pick(r, ['#5d6052', '#6f705c', '#4f5a42']) }); } return []; });
  scatter(o, crown(), leaves('tree', 0.2, 0.03), crowns, { few: 0.7 }); scatter(o, bush(), leaves('jungle', 0.14, 0.03), shrubs, { few: 0.7 }); vines.forEach((l, i) => scatter(o, vine(i), green(), l)); scatter(o, boulder(), once('am:rock', () => standard({ roughness: 0.8 })), rocks, { few: 1 }).castShadow = true;
  // thin falls on the cliffs to each side
  for (const [x0, w] of [[-31, 3], [-46, 1.6], [33, 2.2], [52, 3.4], [-70, 2.4], [74, 2]]) { const n = 16, p = [], t = [], ids = []; let clear = 0; for (let j = 0; j <= n; j++) { const v = 1 + j / n, q = [-1, 0, 1].map((k) => rock(x0 + k * w, v)), f = clear = Math.max(clear + 0.25, ...q.map((k) => k[2] + 0.9)); for (const k of [-1, 1]) { p.push(x0 + k * w * (0.7 + j / n * 0.5), q[1][1] + (j ? 0 : 0.5), -f); t.push((k / 2 + 0.5) * Math.max(1, Math.round(w / 2)), q[1][1] / 34); } if (j < n) { const k = j * 2; ids.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } const m = new THREE.Mesh(build(p, null, t, null, ids), look('falls')); m.onBeforeRender = () => { m.material.map.offset.y = (performance.now() * 0.0007) % 1; }; m.userData.mine = true; o.add(m); }
  // the pool, the mist and the rainbow
  const pool = new THREE.Mesh(once('am:poolshape', () => { const g = new THREE.PlaneGeometry(76, 60, 1, 1); g.rotateX(-Math.PI / 2); g.translate(0, 0, -24); return g; }), churn()); pool.position.set(0, WATER + 0.2, -9); pool.layers.set(1); pool.renderOrder = 2; o.add(pool);
  const puffs = []; for (let i = 0; i < 46; i++) puffs.push([[(r() - 0.5) * 46, -1 + r() * 3, -(9 + r() * 17)], [6 + r() * 9, r(), 8 + r() * 16, 0.4]]); for (let i = 0; i < 26; i++) { const fall = 12 + r() * (H - 20); puffs.push([[(r() < 0.5 ? -1 : 1) * (12 + r() * 9), top - fall, -spout(fall) - 1], [3.5 + r() * 4, r(), -7, 0.34]]); }
  for (let i = 0; i < 10; i++) puffs.push([[(r() - 0.5) * 36, top + 0.2, -1 - r() * 5], [2 + r() * 2.4, r(), 3, 0.3]]);
  const fog = specks(mist(), puffs.sort(() => r() - 0.5), ['at', 'move']); fog.renderOrder = 4; o.add(fog);
  for (const [z, s, y] of [[-96, 1, -6], [-52, 0.86, 0]]) { const m = new THREE.Mesh(bowShape(), bow()); m.position.set(0, y, z); m.scale.setScalar(s); m.layers.set(1); m.renderOrder = 5; o.add(m); }
  return drop(o);
}
Object.assign(PLACES, { forest, banks, falls });

// --- everybody who lives here --------------------------------------------------------------------------------------
const eyes = (y, z, w, s = 0.05) => both((k) => P('ball', '#17202e', s, [k * w, y, z]));
const bigEyes = (y, z, w, s) => both((k) => [P('ball', '#ffffff', s, [k * w, y, z]), P('ball', '#17202e', s * 0.6, [k * w * 1.04, y, z + s * 0.55]), P('ball', '#ffffff', s * 0.2, [k * w * 1.04 + s * 0.2, y + s * 0.26, z + s * 1.02])]);
const flapWings = (color, mid, tip, span, chord, y) => both((k) => { const g = group(bake(group(P('box', color, [span * 0.42, 0.07, chord], [k * span * 0.2, 0, 0]), P('box', mid, [span * 0.3, 0.06, chord * 0.92], [k * span * 0.5, 0, -chord * 0.06], [0, k * 0.12, 0]), P('box', tip, [span * 0.34, 0.05, chord * 0.7], [k * span * 0.8, 0, -chord * 0.18], [0, k * 0.24, 0])), 'fur')); g.position.y = y; g.userData.k = k; return g; });
const macawParts = (a, b, c) => [P('ball', a, [0.34, 0.34, 0.68], [0, 0, 0]), P('ball', a, [0.3, 0.31, 0.32], [0, 0.2, 0.62]), P('ball', '#fff6ea', [0.31, 0.17, 0.17], [0, 0.18, 0.76]), P('ball', '#f6ead0', [0.13, 0.18, 0.19], [0, 0.18, 0.96]), P('ball', '#26242a', [0.09, 0.14, 0.12], [0, 0.03, 1.02]), eyes(0.27, 0.8, 0.255, 0.055), P('ball', b, [0.27, 0.12, 0.4], [0, 0.22, -0.25]), P('box', a, [0.26, 0.06, 1.2], [0, 0, -1.15]), P('box', c, [0.14, 0.05, 1.5], [0, 0.02, -1.45])];
const snake = (color, light, coil) => group(coil.map(([pts, a, b]) => bent(color, pts, a, b, 10)), light);

const more = {
  // A green tree boa, wrapped round its branch like a bow, with a big smile.
  boa() {
    const g = '#3fb54a', w = '#f4fbe8', loops = Array.from({ length: 29 }, (_, i) => { const a = i / 28 * Math.PI * 7 + 1.2; return [-1.35 + i / 28 * 2.5, Math.sin(a) * 0.56, Math.cos(a) * 0.56]; });
    const still = bake(group(P('cyl', '#7a5a40', [0.27, 5.2, 0.27], [0, 0, 0], [0, 0, 1.52]), P('cyl', '#7a5a40', [0.13, 1.4, 0.13], [-1.9, 0.6, 0], [0, 0, 0.5]), both((k) => P('ball', '#5fae4a', [0.5, 0.08, 0.24], [k * 2.4, 0.5, 0.1], [0.3, k * 0.4, k * 0.5])),
      bent(g, loops, 0.17, 0.27, 9, 110), loops.filter((_, i) => i % 2 === 0).map(([x, y, z]) => P('ball', w, [0.09, 0.09, 0.09], [x + 0.03, y * 1.36, z * 1.36]))), 'paint');
    const neck = bake(group(bent(g, [[0, 0.55, -0.2], [0.2, 0.5, 0.35], [0.1, 0.1, 0.8], [0, 0.32, 1.25]], 0.27, 0.21, 10, 18), P('ball', g, [0.4, 0.3, 0.5], [0, 0.42, 1.5]), P('ball', '#ffe27a', [0.33, 0.16, 0.43], [0, 0.29, 1.53]), bigEyes(0.62, 1.62, 0.25, 0.15), both((k) => P('ball', '#17402a', 0.03, [k * 0.09, 0.46, 1.98])), bent('#8a2a3a', [[-0.26, 0.4, 1.78], [-0.13, 0.31, 1.95], [0.13, 0.31, 1.95], [0.26, 0.4, 1.78]], 0.025, 0.025, 5, 10), both((k) => P('ball', '#ff9aa8', [0.07, 0.05, 0.04], [k * 0.28, 0.42, 1.78]))), 'paint');
    const tongue = bake(group(P('box', '#ff4a6a', [0.05, 0.03, 0.34], [0, 0, 0.12]), both((k) => P('box', '#ff4a6a', [0.04, 0.03, 0.16], [k * 0.05, 0, 0.34], [0, k * 0.5, 0]))), 'paint'); tongue.position.set(0, 0.3, 1.95); neck.add(tongue); neck.position.set(1.05, 0, 0);
    return { body: group(still, neck), move: (t) => { neck.rotation.set(Math.sin(t * 1.1) * 0.1, Math.sin(t * 0.8) * 0.3 - 0.2, 0); tongue.scale.z = Math.max(0.05, Math.sin(t * 3) * Math.sin(t * 0.9)); } };
  },
  sloth() {
    const f = '#a48a6a', d = '#7d6549', l = '#efe0c2', arm = bake(group(bent(f, [[0, 0, 0], [0.18, 0.5, 0.05], [0.05, 1.05, 0]], 0.17, 0.12), [0, 1, 2].map((i) => P('ball', '#efe6d0', [0.035, 0.14, 0.035], [-0.05 + i * 0.07, 1.17, 0.05]))), 'fur');
    const body = bake(group(P('cyl', '#7a5a40', [0.2, 4.6, 0.2], [0, 1.35, 0], [0, 0, 1.6]), P('cyl', '#7a5a40', [0.1, 1.2, 0.1], [1.7, 1.8, 0], [0, 0, -0.5]), P('ball', '#5fae4a', [0.55, 0.08, 0.26], [2.1, 2.2, 0], [0.4, 0, 0.6]), P('ball', '#6fbb52', [0.5, 0.08, 0.24], [-2.1, 1.7, 0.1], [0.3, 0, -0.5]),
      P('ball', f, [0.95, 0.55, 0.52], [0, 0, 0]), P('ball', l, [0.7, 0.3, 0.42], [0, 0.2, 0.12]), P('ball', '#8fa35a', [0.7, 0.2, 0.36], [0, -0.38, 0]), [[-0.75, -0.1], [0.72, -0.05]].map(([x, z]) => [bent(f, [[x, 0, z], [x * 1.18, 0.6, z], [x * 1.05, 1.2, 0]], 0.2, 0.13), [0, 1, 2].map((i) => P('ball', '#efe6d0', [0.04, 0.17, 0.05], [x * 1.05 - 0.08 + i * 0.08, 1.45, 0.17], [0.4, 0, 0]))])), 'fur');
    const head = bake(group(P('ball', f, [0.42, 0.4, 0.4], [0, 0, 0]), P('ball', l, [0.36, 0.32, 0.2], [0, -0.01, 0.27]), both((k) => [P('ball', d, [0.15, 0.09, 0.06], [k * 0.17, 0.02, 0.43], [0, 0, -k * 0.5]), P('ball', '#17202e', 0.055, [k * 0.15, 0.04, 0.48]), P('ball', '#ffffff', 0.018, [k * 0.15 + 0.02, 0.06, 0.53])]), P('ball', '#3a2a22', [0.09, 0.06, 0.06], [0, -0.07, 0.48]), bent('#5a3a2a', [[-0.15, -0.14, 0.44], [-0.06, -0.19, 0.46], [0.06, -0.19, 0.46], [0.15, -0.14, 0.44]], 0.018, 0.018, 5, 10)), 'fur'); head.position.set(-1.05, 0.12, 0.38);
    arm.position.set(-0.6, 0.1, 0.45); return { body: group(body, head, arm), move: (t) => { head.rotation.set(0, Math.sin(t * 0.5) * 0.4, Math.sin(t * 0.7) * 0.15); arm.rotation.z = 0.6 + Math.sin(t * 1.2) * 0.35; } };
  },
  // A spider monkey, holding on with its tail and one hand.
  monkey() {
    const f = '#4a3428', d = '#38261d', l = '#e9b98a', hold = new THREE.Group();
    const still = bake(group(P('cyl', '#5f7a3a', [0.075, 2.6, 0.075], [0, 2.1, 0], [0, 0, 0.04]), P('ball', '#5fae4a', [0.3, 0.06, 0.16], [0.25, 2.8, 0], [0.4, 0, 0.6]), P('ball', '#6fbb52', [0.3, 0.06, 0.16], [-0.24, 1.9, 0], [0.4, 0, -0.6]), P('ball', f, [0.4, 0.55, 0.36], [0, 0.35, 0]), P('ball', '#c08a5c', [0.27, 0.4, 0.14], [0, 0.32, 0.27]),
      bent(f, [[0.26, 0.65, 0], [0.62, 1.05, 0.05], [0.35, 1.6, 0.05], [0.04, 1.86, 0.03]], 0.13, 0.09), P('ball', l, 0.13, [0.03, 1.9, 0.05]), bent(d, [[0, 0, -0.28], [-0.45, -0.35, -0.55], [-0.95, 0.2, -0.35], [-0.72, 1.1, -0.15], [-0.15, 1.25, 0.05], [0.1, 1.42, -0.08], [-0.1, 1.5, 0.05]], 0.12, 0.05, 8, 40),
      both((k) => [bent(f, [[k * 0.22, 0, 0.05], [k * 0.5, -0.35, 0.35], [k * 0.36, -0.75, 0.2]], 0.15, 0.1), P('ball', l, [0.11, 0.08, 0.17], [k * 0.36, -0.8, 0.27])])), 'fur');
    const head = bake(group(P('ball', f, [0.4, 0.38, 0.37], [0, 0, 0]), P('ball', l, [0.3, 0.27, 0.16], [0, -0.03, 0.27]), P('ball', l, [0.2, 0.14, 0.14], [0, -0.13, 0.36]), both((k) => [P('ball', l, [0.11, 0.13, 0.06], [k * 0.4, 0.02, 0.02]), P('ball', '#ffffff', 0.085, [k * 0.13, 0.07, 0.38]), P('ball', '#17202e', 0.058, [k * 0.13, 0.07, 0.44])]), P('ball', d, [0.2, 0.14, 0.2], [0, 0.34, 0.02]), bent('#7a2f2a', [[-0.12, -0.14, 0.47], [-0.05, -0.19, 0.5], [0.05, -0.19, 0.5], [0.12, -0.14, 0.47]], 0.018, 0.018, 5, 10)), 'fur'); head.position.set(0, 1.12, 0.12);
    const wave = bake(group(bent(f, [[0, 0, 0], [-0.4, 0.1, 0.1], [-0.72, 0.5, 0.15]], 0.13, 0.09), P('ball', l, 0.13, [-0.78, 0.6, 0.16])), 'fur'); wave.position.set(-0.28, 0.65, 0.05);
    hold.add(still, head, wave); hold.position.y = -3.2; const swing = group(hold); swing.position.y = 3.2;
    return { body: group(swing), move: (t) => { swing.rotation.z = Math.sin(t * 1.5) * 0.22; hold.rotation.y = Math.sin(t * 0.75) * 0.35; head.rotation.set(0, Math.sin(t * 1.1) * 0.3, Math.sin(t * 1.5) * -0.15); wave.rotation.z = Math.sin(t * 5) * 0.3; } };
  },
  riverdolphin() {
    const f = '#f29bb4', d = '#e07f9f', l = '#fcd3dc';
    const tail = bake(group(P('ball', f, [0.27, 0.27, 0.75], [0, 0, -0.4]), both((k) => P('ball', d, [0.42, 0.06, 0.22], [k * 0.32, 0, -1.12], [0, k * 0.5, 0]))), 'paint'); tail.position.z = -0.85;
    const front = bake(group(P('ball', f, [0.5, 0.5, 1.3], [0, 0, 0.1]), P('ball', l, [0.4, 0.34, 1.05], [0, -0.2, 0.2]), P('ball', f, [0.37, 0.38, 0.4], [0, 0.17, 1.05]), P('ball', f, [0.12, 0.1, 0.55], [0, -0.05, 1.7]), P('ball', l, [0.1, 0.06, 0.5], [0, -0.13, 1.66]), eyes(0.13, 1.28, 0.31, 0.06), both((k) => P('ball', '#ffb8c8', [0.05, 0.07, 0.09], [k * 0.33, 0, 1.22])), P('ball', d, [0.09, 0.2, 0.55], [0, 0.48, -0.25]), both((k) => P('ball', d, [0.62, 0.07, 0.27], [k * 0.65, -0.22, 0.55], [0, k * 0.5, -k * 0.45]))), 'paint');
    const jump = group(front, tail), body = group(jump);
    return { body, move: (t) => { const k = (t * 0.42) % 1, up = Math.sin(Math.min(1, k / 0.62) * Math.PI); jump.position.y = k < 0.62 ? up * 3.1 - 0.35 : -1.5; jump.rotation.x = k < 0.62 ? -Math.cos(k / 0.62 * Math.PI) * 0.95 : 0; tail.rotation.x = Math.sin(t * 6) * 0.35; } };
  },
  macaw() {
    const w = flapWings('#e5322d', '#ffc42e', '#2468d8', 1.75, 0.72, 0.12);
    return { body: group(bake(group(macawParts('#e5322d', '#e5322d', '#2468d8')), 'fur'), w), move: (t) => w.forEach((q) => { q.rotation.z = q.userData.k * (Math.sin(t * 7) * 0.5 + 0.12); }) };
  },
};
Object.assign(ANIMALS, more);

// --- the ones without a fact: seen all along the way ------------------------------------------------------------------
// Each kind is made once. `move` is called every frame with the time, the entry and the trip. They look toward +z.
const kept = (key, make) => shape('wild:' + key, make).clone();
const swayer = (key, make, much, speed, axis = 'z') => { const m = kept(key, make), o = group(m); o.userData.move = (t, e) => { m.rotation[axis] = Math.sin(t * speed + e.D) * much; }; return o; };
function hull(L, W, H, color, inside) {        // a boat's body, pointed at both ends. It is open on top
  const A = 14, B = 8, pos = [], idx = [], top = [], ti = []; for (let i = 0; i <= A; i++) { const u = i / A * 2 - 1, w = W * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 2.6)) + 0.02, up = 0.35 * H * u * u; for (let j = 0; j <= B; j++) { const a = j / B * Math.PI; pos.push(-Math.cos(a) * w, H + up - Math.sin(a) * (H + up * 0.6), u * L); if (i < A && j < B) { const k = i * (B + 1) + j; idx.push(k, k + 1, k + B + 1, k + 1, k + B + 2, k + B + 1); } } for (const k of [-1, 1]) top.push(k * w * 0.93, H + up - 0.13, u * L * 0.97); if (i < A) { const k = i * 2; ti.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
  return [[build(pos, null, null, null, idx), color], [build(top, null, null, null, ti), inside]].map(([g, c]) => { const m = new THREE.Mesh(g, mat(c)); m.userData = { shape: 'hull', reach: [0.01, 0.01, 0.01] }; return m; });
}
const rower = (shirt, hat, z, skin = '#b9794f') => [P('taper', shirt, [0.27, 0.72, 0.22], [0, 0.95, z], [Math.PI, 0, 0]), P('ball', skin, 0.23, [0, 1.5, z]), P('ball', '#2a1d18', [0.24, 0.17, 0.24], [0, 1.6, z - 0.03]), hat ? [P('cyl', '#e8cf8f', [0.42, 0.05, 0.42], [0, 1.64, z]), P('ball', '#e8cf8f', [0.22, 0.18, 0.22], [0, 1.7, z])] : [], eyes(1.52, z + 0.21, 0.08, 0.03)];
const paddle = (shirt, z) => { const m = kept('paddle' + shirt, () => bake(group(P('cyl', '#c89a5c', [0.035, 1.9, 0.035], [0, 0, 0]), P('ball', '#b5823f', [0.14, 0.32, 0.04], [0, -1.05, 0]), P('ball', '#b9794f', 0.09, [0, 0.75, 0]), P('ball', '#b9794f', 0.09, [0, 0.1, 0]), bent(shirt, [[-0.1, 0.75, 0], [-0.35, 0.65, 0], [-0.5, 0.35, 0]], 0.08, 0.08), bent('#b9794f', [[0, 0.1, 0], [-0.25, 0.15, 0], [-0.5, 0.3, 0]], 0.06, 0.07)), 'paint')); m.position.set(0.55, 0.95, z); return m; };
const WATCH = {
  toucan: () => { const m = kept('toucan', () => bake(group(P('ball', '#1f2026', [0.4, 0.55, 0.42], [0, 0.65, -0.05], [0.25, 0, 0]), P('ball', '#fff7ea', [0.29, 0.34, 0.2], [0, 0.86, 0.24]), P('ball', '#1f2026', [0.33, 0.32, 0.33], [0, 1.22, 0.1]), P('ball', '#ff9a2e', [0.13, 0.17, 0.5], [0, 1.2, 0.68], [0.15, 0, 0]), P('ball', '#ffcf3a', [0.1, 0.07, 0.46], [0, 1.32, 0.66], [0.15, 0, 0]), P('ball', '#1f2026', [0.09, 0.12, 0.1], [0, 1.12, 1.12]), both((k) => [P('ball', '#4fb7f0', [0.05, 0.12, 0.12], [k * 0.29, 1.28, 0.24]), P('ball', '#17202e', 0.055, [k * 0.33, 1.28, 0.26])]), P('box', '#1f2026', [0.3, 0.07, 0.8], [0, 0.15, -0.5], [-0.6, 0, 0]), P('ball', '#e5322d', [0.2, 0.1, 0.14], [0, 0.24, -0.25])), 'fur')), o = group(m); o.userData.move = (t, e) => { m.rotation.y = Math.sin(t * 0.8 + e.D) * 0.5; m.rotation.x = Math.max(0, Math.sin(t * 1.7 + e.D)) * -0.18; }; return o; },
  snake: () => { const a = more.boa(), o = group(a.body); o.userData.move = a.move; return o; },
  // a long orange-and-brown snake hanging in loops
  hanger: () => swayer('hanger', () => bake(group(bent('#d98b3a', [[-2.4, 0.15, 0], [-1.9, 0.32, 0.12], [-1.3, 0.2, 0.2], [-0.9, -0.9, 0.15], [-0.35, -1.5, 0.1], [0.2, -0.9, 0.12], [0.55, 0.3, 0.15], [1, 0.28, -0.1], [1.25, -0.6, 0.1], [1.35, -1.7, 0.15], [1.7, -2.1, 0.4]], 0.09, 0.2, 9, 70), [[-1.9, 0.44], [-1.05, -0.5], [-0.35, -1.36], [0.3, -0.7], [0.75, 0.46], [1.3, -0.9], [1.38, -1.5]].map(([x, y]) => P('ball', '#7a4524', [0.15, 0.13, 0.13], [x, y, 0.24])), P('ball', '#d98b3a', [0.27, 0.21, 0.36], [1.78, -2.12, 0.6]), P('ball', '#ffe9b8', [0.22, 0.1, 0.3], [1.78, -2.22, 0.63]), both((k) => [P('ball', '#ffffff', 0.095, [1.78 + k * 0.17, -1.98, 0.72]), P('ball', '#17202e', 0.058, [1.78 + k * 0.18, -1.98, 0.79])]), bent('#8a2a3a', [[1.62, -2.13, 0.86], [1.72, -2.18, 0.93], [1.84, -2.18, 0.93], [1.94, -2.13, 0.86]], 0.018, 0.018, 5, 10)), 'paint'), 0.06, 1),
  swinger: () => { const a = more.monkey(), o = group(a.body); o.userData.move = (t, e) => { a.move(t + e.D); a.body.children[0].rotation.z *= 2.1; }; return o; },
  lazy: () => { const a = more.sloth(), o = group(a.body); o.userData.move = a.move; return o; },
  frog: () => swayer('frog', () => bake(group(P('ball', '#4fd04a', [0.42, 0.34, 0.5], [0, 0.34, 0]), P('ball', '#f7fff0', [0.36, 0.24, 0.42], [0, 0.24, 0.08]), both((k) => [P('ball', '#ef2f2a', 0.17, [k * 0.24, 0.66, 0.24]), P('ball', '#17202e', [0.05, 0.13, 0.05], [k * 0.27, 0.66, 0.39]), P('ball', '#2f7fe8', [0.13, 0.13, 0.36], [k * 0.44, 0.22, -0.14]), P('ball', '#ff8a2a', [0.17, 0.05, 0.2], [k * 0.5, 0.05, 0.12]), P('ball', '#ff8a2a', [0.14, 0.05, 0.16], [k * 0.32, 0.05, 0.5])]), bent('#1f6a2a', [[-0.26, 0.38, 0.42], [-0.1, 0.3, 0.52], [0.1, 0.3, 0.52], [0.26, 0.38, 0.42]], 0.018, 0.018, 5, 10)), 'paint'), 0.08, 3, 'x'),
  capybara: () => swayer('capybara', () => bake(group([[0, 0, 1], [1.7, -0.7, 0.62], [2.4, 0.5, 0.55]].map(([x, z, s]) => { const f = '#a8713f', d = '#7d4f2a', g = group(P('ball', f, [0.62, 0.62, 1], [0, 0.85, 0]), P('ball', f, [0.38, 0.4, 0.52], [0, 1.28, 0.95]), P('box', d, [0.44, 0.36, 0.3], [0, 1.2, 1.36]), eyes(1.42, 1.18, 0.3, 0.06), both((k) => [P('ball', d, [0.1, 0.12, 0.07], [k * 0.27, 1.62, 0.72]), P('cyl', d, [0.14, 0.5, 0.14], [k * 0.36, 0.22, 0.55]), P('cyl', d, [0.14, 0.5, 0.14], [k * 0.36, 0.22, -0.55]), P('ball', '#5a3820', 0.045, [k * 0.09, 1.28, 1.52])])); g.position.set(x, 0, z); g.scale.setScalar(s); return g; })), 'fur'), 0.02, 1.4),
  jaguar: () => { const o = new THREE.Group(), m = kept('jaguar', () => { const f = '#f0b04a', d = '#4a2f1a'; return bake(group(P('cyl', '#6e5440', [0.5, 6, 0.5], [0, -0.25, 0], [0, 0, 1.571]), P('ball', '#6fa04a', [1.6, 0.16, 0.5], [-1.6, 0.18, 0]), P('ball', f, [1.15, 0.45, 0.48], [0, 0.62, 0]), P('ball', '#fdeccb', [0.8, 0.2, 0.36], [0, 0.4, 0.14]), P('ball', f, [0.42, 0.4, 0.4], [1.15, 1, 0.28]), P('ball', '#fdeccb', [0.24, 0.18, 0.18], [1.2, 0.88, 0.6]), P('ball', '#3a2226', [0.08, 0.06, 0.05], [1.21, 0.96, 0.76]), both((k) => [P('ball', f, [0.13, 0.14, 0.07], [1.15 + k * 0.27, 1.36, 0.22]), P('ball', '#8fd07a', 0.07, [1.18 + k * 0.17, 1.08, 0.6]), P('ball', '#17202e', 0.045, [1.18 + k * 0.17, 1.08, 0.65])]), P('ball', f, [0.5, 0.15, 0.16], [0.95, 0.4, 0.5], [0, 0, -0.1]), P('ball', f, [0.17, 0.42, 0.16], [-0.3, 0.05, 0.5]), Array.from({ length: 13 }, (_, i) => P('ball', d, [0.1, 0.07, 0.05], [-0.95 + (i * 0.37) % 1.9, 0.5 + ((i * 0.29) % 0.42), 0.4 + Math.sin(i) * 0.03]))), 'fur'); }), tail = kept('jagtail', () => bake(group(bent('#f0b04a', [[0, 0, 0], [-0.25, -0.5, 0.1], [-0.1, -1.1, 0.15], [-0.35, -1.5, 0.15]], 0.12, 0.09), P('ball', '#4a2f1a', 0.12, [-0.36, -1.52, 0.15])), 'fur')); tail.position.set(-1.05, 0.6, 0.35); o.add(m, tail); o.userData.move = (t) => { tail.rotation.z = Math.sin(t * 1.6) * 0.4; }; return o; },
  // a caiman, mostly under the water, going along with its tail
  caiman: () => { const f = '#5f7440', d = '#48592f', m = kept('caiman', () => bake(group(P('ball', f, [0.5, 0.26, 1.25], [0, 0, 0]), P('ball', f, [0.36, 0.2, 0.42], [0, 0.08, 1.35]), P('ball', f, [0.26, 0.12, 0.62], [0, 0.04, 1.9]), P('ball', '#d8d9a0', [0.24, 0.06, 0.58], [0, -0.06, 1.9]), both((k) => [P('ball', f, 0.13, [k * 0.19, 0.27, 1.45]), P('ball', '#ffd84a', 0.075, [k * 0.22, 0.31, 1.53]), P('ball', '#17202e', 0.042, [k * 0.23, 0.32, 1.59]), P('ball', d, 0.055, [k * 0.09, 0.15, 2.44])]), Array.from({ length: 8 }, (_, i) => both((k) => P('cone', d, [0.08, 0.17, 0.12], [k * 0.15, 0.27 - Math.abs(i - 4) * 0.012, 0.85 - i * 0.27]))), bent('#8a4a3a', [[-0.26, 0, 1.6], [-0.2, 0.03, 2.2], [0, 0.02, 2.5], [0.2, 0.03, 2.2], [0.26, 0, 1.6]], 0.02, 0.02, 5, 16)), 'paint')), tail = kept('caimantail', () => bake(group(P('ball', f, [0.32, 0.2, 0.9], [0, 0, -0.6]), P('ball', d, [0.12, 0.2, 0.8], [0, 0.1, -1.3])), 'paint')), o = group(m, tail); tail.position.z = -0.8; o.scale.setScalar(1.25); o.userData.move = (t, e) => { tail.rotation.y = Math.sin(t * 2.4 + e.D) * 0.4; o.position.y = e.y + Math.sin(t * 0.9 + e.D) * 0.05; if (e.swims) o.position.x += Math.sin(o.rotation.y) * 0.012; }; return o; },
  dolphins: () => { const pair = [0, 1].map(() => more.riverdolphin()), o = group(pair.map((a, i) => { a.body.position.set(i * 2.4, 0, -i * 2); a.body.scale.setScalar(i ? 0.85 : 1.15); return a.body; })); o.userData.move = (t, e) => pair.forEach((a, i) => a.move(t + e.D * 0.37 + i * 0.5)); return o; },
  heron: () => swayer('heron', () => bake(group(both((k) => P('cyl', '#3f4650', [0.035, 1.5, 0.035], [k * 0.13, 0.75, 0])), P('ball', '#ffffff', [0.32, 0.36, 0.62], [0, 1.7, 0], [-0.3, 0, 0]), bent('#ffffff', [[0, 1.85, 0.4], [0, 2.3, 0.75], [0, 2.75, 0.45], [0, 3.15, 0.62]], 0.13, 0.09), P('ball', '#ffffff', [0.14, 0.14, 0.22], [0, 3.2, 0.72]), P('cone', '#ffb52e', [0.055, 0.7, 0.055], [0, 3.17, 1.2], [1.6, 0, 0]), eyes(3.25, 0.82, 0.12, 0.035), P('box', '#ffffff', [0.3, 0.06, 0.6], [0, 1.5, -0.65], [-0.4, 0, 0])), 'fur'), 0.05, 0.8, 'x'),
  turtles: () => swayer('turtles', () => bake(group(P('cyl', '#7d6248', [0.36, 6.4, 0.36], [0, -0.05, 0], [0, 0, 1.6]), P('cyl', '#7d6248', [0.12, 1.4, 0.12], [2.4, 0.6, 0], [0.2, 0, -0.5]), [-1.7, -0.6, 0.6, 1.6].map((x, i) => { const s = [0.9, 0.7, 1, 0.75][i]; return [P('ball', '#55683a', [0.42 * s, 0.27 * s, 0.5 * s], [x, 0.45, 0]), P('ball', '#e8b03a', [0.38 * s, 0.1 * s, 0.46 * s], [x, 0.34, 0]), P('ball', '#6f8a45', [0.13, 0.13, 0.18], [x, 0.58, 0.52 * s]), P('ball', '#ffd84a', [0.135, 0.04, 0.12], [x, 0.56, 0.55 * s]), both((k) => P('ball', '#17202e', 0.03, [x + k * 0.1, 0.63, 0.52 * s + 0.12]))]; })), 'paint'), 0.015, 1),
  canoe: () => { const m = kept('canoe', () => bake(group(hull(2.9, 0.62, 0.55, '#9a6236', '#5f3a20'), P('box', '#d9b36c', [0.8, 0.08, 0.3], [0, 0.5, -1.2]), P('ball', '#ffcf3a', [0.3, 0.2, 0.3], [0, 0.58, 0.1]), P('ball', '#ff8a2a', [0.18, 0.16, 0.18], [0.14, 0.72, 0.2]), P('ball', '#7bc142', [0.2, 0.17, 0.2], [-0.12, 0.7, 0]), rower('#e2483d', true, -1.15), rower('#2f8fd6', false, 1.05)), 'paint')), a = paddle('#e2483d', -0.95), b = paddle('#2f8fd6', 1.25), o = group(m, a, b); a.position.x = 0.62; b.rotation.y = Math.PI; b.position.x = -0.62; o.userData.move = (t, e) => { const k = t * 2.6 + e.D; a.rotation.x = Math.sin(k) * 0.55; b.rotation.x = -Math.sin(k + 0.5) * 0.55; o.position.y = e.y + Math.sin(t * 1.2 + e.D) * 0.06; o.rotation.z = Math.sin(t * 1.3 + e.D) * 0.04; }; return o; },
  riverboat: () => { const m = kept('riverboat', () => bake(group(hull(8.4, 2.3, 1.5, '#f7f4ea', '#a5764a'), hull(8.5, 2.36, 0.62, '#d8432f', '#d8432f'), P('box', '#f3efe2', [3.6, 0.16, 12.4], [0, 3.5, -0.6]), P('box', '#2f8f6a', [4.1, 0.2, 13], [0, 5.7, -0.6]), P('box', '#fffdf6', [2.9, 1.9, 4.4], [0, 2.5, -3.8]), P('box', '#fffdf6', [2.7, 1.8, 2.6], [0, 4.5, 3.2]), P('box', '#8fd0ea', [2.3, 0.7, 0.1], [0, 4.8, 4.52]), both((k) => [Array.from({ length: 7 }, (_, i) => P('box', '#2f6f8f', [0.12, 4.1, 0.12], [k * 1.75, 3.6, 5 - i * 1.9])), P('box', '#2f6f8f', [0.08, 0.08, 11.6], [k * 1.75, 4.15, -0.7]), P('box', '#2f6f8f', [0.08, 0.08, 11.6], [k * 1.75, 2.1, -0.7]), [0, 1, 2].map((i) => P('box', '#8fd0ea', [0.1, 0.7, 0.8], [k * 1.46, 2.7, -2.4 - i * 1.35])), [0, 1, 2, 3].map((i) => P('ball', ['#ff8a2a', '#e2483d', '#ffcf3a', '#7a5bd0'][i], [0.35, 0.24, 0.95], [k * 0.75, 4.15, 0.4 - i * 1.5]))]), [[-0.9, 2.2, '#ffcf3a'], [0.8, 3.1, '#e2483d'], [0.2, 0.9, '#2f8fd6']].map(([x, z, c]) => { const g = group(rower(c, false, 0)); g.position.set(x, 0.9, z); return g; }), P('cyl', '#d8432f', [0.32, 1.5, 0.32], [0, 6.5, -3.4]), P('cyl', '#fffdf6', [0.34, 0.3, 0.34], [0, 6.9, -3.4]), P('cyl', '#59626c', [0.04, 2, 0.04], [0, 6.7, 4]), P('box', '#ffcf3a', [0.9, 0.5, 0.05], [0.48, 7.3, 4])), 'paint')), o = group(m); o.userData.move = (t, e, trip, dt) => { o.position.y = e.y + Math.sin(t * 0.8 + e.D) * 0.07; o.rotation.z = Math.sin(t * 0.7 + e.D) * 0.02; if (e.goes) { e.D += e.goes * dt; o.position.z = -e.D; } if (Math.random() < dt * 9) trip.puff(e.x, 6.6, trip.d - e.D + 3.4 * Math.cos(o.rotation.y), '#e9ece6', { n: 1, size: 1.1, push: 0.4, rise: 1.4, life: 1.6, alpha: 0.3, lift: 0.5 }); }; return o; },
  // houses on legs at the edge of the water
  village: () => kept('village', () => bake(group([[0, 0, '#b98a5c', 0], [0.6, -8.5, '#c79a68', 0.12], [-0.4, 8.2, '#a87a50', -0.1]].map(([x, z, c, a], i) => { const g = group(both((k) => [-1.5, 1.5].map((q) => P('cyl', '#6e5038', [0.13, 5.4, 0.13], [k * 1.9, 0.6, q]))), P('box', '#94704a', [5.4, 0.2, 4.6], [0.3, 2, 0]), P('box', c, [3.7, 2.1, 3.3], [0, 3.1, 0]), both((k) => P('box', '#c9a85e', [3.2, 0.26, 5], [k * 1.3, 4.85, 0], [0, 0, -k * 0.62])), P('box', '#6e4a2e', [0.12, 1.5, 0.9], [1.87, 2.85, 0.5]), P('box', ['#3fa7c9', '#ffb52e', '#e2607d'][i], [0.14, 0.8, 0.8], [1.87, 3.2, -0.9]), [-1.7, -0.6, 0.6, 1.7].map((q) => P('box', '#7a5a3c', [0.08, 0.7, 0.08], [2.85, 2.45, q])), P('box', '#7a5a3c', [0.08, 0.08, 4.3], [2.85, 2.8, 0]), [0, 1, 2, 3, 4].map((q) => P('box', '#7a5a3c', [0.6, 0.07, 0.08], [3.1 + q * 0.12, 1.7 - q * 0.45, 0])), rower(['#ffcf3a', '#e2483d', '#7bc142'][i], false, 0).flat(3).map((m) => { m.position.x += 2.4; m.position.y += 1.55; m.position.z += -1.3; return m; })); g.position.set(x, 0, z); g.rotation.y = a; return g; })), 'wood')),
  // a branch reaching in from the side, for others to sit on. `long` is how far
  bough: () => { const m = new THREE.Mesh(shape('bough', () => tube([[-1, 0.2, 0], [3, 0.1, 0.2], [6, -0.5, 0], [9, -0.6, -0.3], [12.5, -2, 0]], 0.13, 0.5, 9, 26)), bark()); m.castShadow = true; const o = group(m); scatter(o, bigleaf(), leaves('jungle', 0.16, 0.03), [[-0.6, 0.6], [1.7, 0], [4.5, 0.3], [7.2, -0.3]].map(([x, z], i) => ({ x, y: 0.1, z, s: 1.1 + (i % 2) * 0.5, turn: i * 2 })), { small: true }); return drop(o); },
  // one long vine from the leaves down to someone hanging on it
  line: (e) => { const m = new THREE.Mesh(shape('line', () => tube([[0, 0, 0], [0.05, 0.33, 0.03], [-0.05, 0.66, 0], [0, 1, 0]], 1, 1, 6, 6)), once('am:linemat', () => standard({ color: '#5f7a3a' }))); m.scale.set(0.08, e.long, 0.08); return group(m); },
  // Birds flying together. They set off when you come near, and stay beside you for a while.
  flock: (e) => {
    const white = e.look === 'white', make = (key, parts, w) => shape('wild:' + key, () => bake(group(parts, both((k) => w.map(([c, x, l, z, d]) => P('box', c, [l, 0.05, d], [k * x, 0.08, z])))), 'paint').geometry), list = white ? [make('egret', [P('ball', '#ffffff', [0.22, 0.2, 0.6], [0, 0, 0]), P('ball', '#ffffff', [0.13, 0.13, 0.2], [0, 0.12, 0.62]), P('cone', '#ffb52e', [0.05, 0.4, 0.05], [0, 0.1, 0.95], [1.6, 0, 0]), P('box', '#4a4a50', [0.08, 0.04, 0.6], [0, 0, -0.8])], [['#ffffff', 0.45, 0.62, 0, 0.5], ['#f3f6f8', 1.05, 0.7, -0.08, 0.4]])] : [make('redmacaw', macawParts('#e5322d', '#e5322d', '#2468d8'), [['#e5322d', 0.42, 0.55, 0.02, 0.66], ['#ffc42e', 0.85, 0.4, -0.03, 0.6], ['#2468d8', 1.25, 0.5, -0.1, 0.45]]), make('bluemacaw', macawParts('#2f8fe0', '#2f8fe0', '#2f8fe0'), [['#2f8fe0', 0.42, 0.55, 0.02, 0.66], ['#ffc42e', 0.85, 0.4, -0.03, 0.6], ['#1f5fc0', 1.25, 0.5, -0.1, 0.45]])];
    const o = new THREE.Group(), n = e.n ?? 5; list.forEach((g, k) => { const mine = Array.from({ length: n }, (_, i) => i).filter((i) => i % list.length === k); scatter(o, g, winged(), mine.map((i) => ({ x: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 2.1, y: Math.sin(i * 2.1) * 0.8, z: Math.ceil(i / 2) * 2.3, turn: Math.PI, s: 0.85 + (i % 3) * 0.1 })), { few: 1, small: true }); });
    o.userData.move = (t, q, trip, dt) => {
      if (q.s !== undefined) { if (trip.falling && trip.went - q.s > -34) { q.s += dt * trip.v * 0.86; q.x += Math.sign(q.x) * dt * 0.25; trip.onPath(o, q); o.visible = q.s < trip.path.length - 4; } return; }
      if (trip.d - q.D > -(q.near ?? 46) && trip.state === 'play') { q.D += dt * trip.v * (q.fast ?? 0.84); o.position.z = -q.D; o.position.x += (q.drift ?? 0) * dt; } o.position.y = q.y + Math.sin(t * 0.9 + q.x) * 0.7 + (1 - smooth(-4, 24, q.D - trip.d)) * 11;        // when you catch up they climb out of the way
    };
    return drop(o);
  },
};
const winged = () => once('am:winged', () => { const m = standard({ vertexColors: true, roughness: 0.7, emissive: '#ffffff', emissiveIntensity: 0.05 }); m.onBeforeCompile = (s) => { s.uniforms.uTime = shared.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat reach_ = max(0., abs(position.x) - .2); transformed.y += reach_ * (sin(uTime * 8. + instanceMatrix[3].x * 2. + instanceMatrix[3].z) * .62 + .12); transformed.x *= 1. - .1 * abs(sin(uTime * 8. + instanceMatrix[3].x * 2. + instanceMatrix[3].z));'); }; return m; });
export const wild = (e) => WATCH[e.name](e);

// --- things in the way --------------------------------------------------------------------------------------------------------
Object.assign(PILLARS, { trunk: ['#7a5f48', '#8b7058', '#5a9a48'], mossy: ['#5b5a4c', '#747160', '#5f9f48'] });
const treetop = (x, y) => [0, 1, 2, 3, 4].map((i) => ({ x: x + Math.cos(i * 1.3) * 3.6, y: y + (i % 3) * 1.4, z: Math.sin(i * 1.3) * 3.6, s: 6.5, turn: i * 2, c: TINTS[i] }));
// Trees to steer round, a mossy trunk to fly under, and logs to hop. Returns null for anything that is not from here.
export function amazonThing(e, rnd) {
  if (e.kind === 'pillar' && e.style === 'trunk') {
    const o = new THREE.Group(), s = e.r * 0.82, m = new THREE.Mesh(trunk(4, 0.75), wood()); m.scale.set(s, 0.72, s); m.rotation.y = rnd() * 6; m.castShadow = m.receiveShadow = true; o.add(m);
    const turns = Array.from({ length: 34 }, (_, i) => { const a = i * 0.62; return [Math.cos(a) * s * 1.05, i * 0.62, Math.sin(a) * s * 1.05]; }), v = new THREE.Mesh(tube(turns, 0.17, 0.1, 6, 130), once('am:creeper', () => standard({ color: '#6f9a3c' }))); v.castShadow = v.userData.mine = true; o.add(v);
    scatter(o, bigleaf(), leaves('jungle', 0.16, 0.03), turns.filter((_, i) => i % 4 === 1).map(([x, y, z], i) => ({ x: x * 1.12, y: y + 0.7, z: z * 1.12, s: 1.25, turn: i * 2.4 })), { few: 1 });
    scatter(o, crown(), leaves('tree', 0.34, 0.03), treetop(0, 24), { few: 1 }); return drop(o);
  }
  if (e.kind === 'arch' && e.style === 'trunk') {
    const o = new THREE.Group(), w = e.w + 1.7, y = e.h + 1.15, log = new THREE.Mesh(tube([[-w - 7, y - 1.2, 0.4], [-w, y - 0.1, 0], [-3, y + 0.15, 0.1], [4, y, -0.1], [w, y + 0.25, 0], [w + 6, y + 1.4, -0.4]], 1.25, 0.95, plain.on ? 9 : 16, 30), bark()); log.castShadow = log.receiveShadow = log.userData.mine = true; o.add(log);
    for (const k of [-1, 1]) { const m = new THREE.Mesh(trunk(4, 0.75), wood()); m.position.set(k * w, 0, 0.6); m.scale.set(1.15, 0.7, 1.15); m.castShadow = m.receiveShadow = true; o.add(m); }
    scatter(o, crown(), leaves('tree', 0.34, 0.03), [...treetop(-w, 24), ...treetop(w, 25)], { few: 1 });
    const r = seeded(Math.round(e.D)); scatter(o, bush(), leaves('jungle', 0.16, 0.03), Array.from({ length: 9 }, (_, i) => ({ x: (i / 8 * 2 - 1) * w, y: y + 0.75, z: (r() - 0.5) * 0.8, s: 0.75 + r() * 0.6, turn: r() * 6, c: pick(r, TINTS) })), { few: 1 }); scatter(o, mushroom(), green(), [-5, -1.5, 3, 6.5].map((x) => ({ x, y: y + 0.95, z: 0.5, s: 1.1 })), { few: 1 });
    const s = WATCH.snake(); s.position.set(r() < 0.5 ? -4.6 : 4.6, y + 1.75, 0.9); s.scale.setScalar(0.85); o.add(s); o.userData.move = s.userData.move; return drop(o);
  }
  if (e.kind === 'hurdle' && e.style === 'mosslog') {
    const o = new THREE.Group(), w = e.w, m = new THREE.Mesh(tube([[-w / 2, 0.42, 0], [-w / 5, 0.5, 0.06], [w / 5, 0.44, -0.05], [w / 2, 0.5, 0]], 0.5, 0.46, 12, 16), bark()); m.castShadow = m.receiveShadow = m.userData.mine = true;
    const top = shape('moss' + w, () => bake(group(Array.from({ length: Math.round(w / 1.1) }, (_, i) => { const x = -w / 2 + 0.6 + i * 1.1; return [P('ball', i % 2 ? '#6fae45' : '#5c9a3c', [0.75, 0.16, 0.42], [x, 0.9, 0]), i % 3 === 1 ? [P('cyl', '#f4ead2', [0.05, 0.3, 0.05], [x, 1.05, 0.25]), P('ball', '#ff6a45', [0.2, 0.11, 0.2], [x, 1.2, 0.25])] : []]; }), both((k) => P('cyl', '#d8b98a', [0.42, 0.08, 0.42], [k * w / 2, 0.47, 0], [0, 0, 1.571]))), 'paint')).clone(); o.add(m, top); return drop(o);
  }
  return null;
}

// --- who is where --------------------------------------------------------------------------------------------------------------
// Fills the trip with life. `add` puts something on the list (see plan() in world.js); heights are from the ground of the leg.
export function amazonLife(trip, add, r) {
  const [woods, path, water, gorge] = trip.legs, at = (leg, u) => leg.from + leg.len * u, put = (D, name, o = {}) => add(D, 'wild', { name, x: 0, y: 0, v: 0, ...o }), sides = (fn) => both((k) => { fn(k); return []; });
  const ground = (x, D) => trip.height(x, D), shore = (D, k, out = 0) => { const { mid, half } = river(trip, D); return mid + k * (half + out); };
  // Someone on a branch that reaches in from the trees beside the way.
  const perched = (D, k, y, name, o = {}) => { put(D, 'bough', { x: k * 10.6, y, turn: k > 0 ? 0 : Math.PI }); put(D, name, { x: k * 11.3, y: y + (o.up ?? 0.2), turn: -k * 0.45, size: o.size }); };
  const swings = (D, k, y) => { put(D, 'line', { x: k * 11.4, y: y + 4.6, long: 26 - y }); put(D, 'swinger', { x: k * 11.4, y: y + 0.4, turn: -k * 0.6, size: 1.25 }); };
  // in the trees
  perched(at(woods, 0.13), 1, 7.4, 'toucan', { size: 1.5 }); swings(at(woods, 0.2), -1, 8.4); perched(at(woods, 0.27), 1, 10, 'hanger', { up: 0, size: 1.2 }); put(at(woods, 0.33), 'flock', { x: 5, y: 11.5, n: 5, fast: 0.8 });
  swings(at(woods, 0.45), 1, 9); swings(at(woods, 0.47), -1, 7); perched(at(woods, 0.55), -1, 6.6, 'toucan', { size: 1.5 }); perched(at(woods, 0.62), 1, 5.4, 'jaguar', { up: 0.4, size: 1.25 }); perched(at(woods, 0.68), -1, 9.4, 'snake', { size: 1.15 }); swings(at(woods, 0.82), 1, 8); perched(at(woods, 0.9), -1, 5, 'toucan', { size: 1.5 });
  const boa = trip.country.animals.find((a) => a.kind === 'boa'), sloth = trip.country.animals.find((a) => a.kind === 'sloth'), monkey = trip.country.animals.find((a) => a.kind === 'monkey');
  for (const a of [boa, sloth]) if (a) put(at(trip.legs[a.leg], a.at), 'bough', { x: a.x + Math.sign(a.x) * 1.5, y: a.y + (a === sloth ? 1.6 : -0.1), turn: a.x > 0 ? 0 : Math.PI }); if (monkey) put(at(trip.legs[monkey.leg], monkey.at), 'line', { x: monkey.x, y: monkey.y + 4, long: 22 });
  // on foot
  for (const [u, k, name, x, size] of [[0.1, 1, 'frog', 8.8, 1.5], [0.2, -1, 'capybara', 11, 1.1], [0.36, 1, 'frog', 9, 1.4], [0.66, -1, 'frog', 8.8, 1.5], [0.78, 1, 'capybara', 11, 1.1], [0.9, -1, 'frog', 9, 1.3]]) { const D = at(path, u); put(D, name, { x: k * x, y: ground(k * x, D), turn: -k * 0.8, size }); }
  swings(at(path, 0.3), 1, 4.6); perched(at(path, 0.62), 1, 4.6, 'snake', { size: 1.1 }); perched(at(path, 0.86), -1, 5, 'toucan', { size: 1.5 }); put(at(path, 0.45), 'flock', { x: -6, y: 10, n: 4, fast: 0.9 });
  // on the river
  for (const [u, k, name, inn, o] of [[0.1, 1, 'canoe', 5.5, { turn: 0.25 }], [0.17, -1, 'heron', 1.5, { size: 1.15 }], [0.2, 1, 'caiman', 3.5, { swims: true, turn: 2.4 }], [0.27, -1, 'riverboat', 5.5, { turn: 0.06, goes: -1.5 }], [0.36, 1, 'turtles', 4, { turn: -0.5 }], [0.4, -1, 'caiman', 3, { swims: true, turn: 0.6 }], [0.52, 1, 'village', -0.5, {}], [0.53, 1, 'canoe', 6.5, { turn: 2.7 }], [0.6, -1, 'dolphins', 6.5, { turn: Math.PI }], [0.64, 1, 'heron', 1.5, { size: 1.1 }], [0.68, -1, 'canoe', 5, { turn: 0.4 }], [0.74, 1, 'dolphins', 7, { turn: Math.PI }], [0.8, -1, 'turtles', 3.5, { turn: 0.5 }]]) {
    const D = at(water, u); let x = shore(D, k, -inn); if (Math.abs(x) < 10.8 && name !== 'village') x = k * 10.8; put(D, name, { x, y: name === 'village' ? WATER + 0.3 : name === 'heron' ? Math.max(ground(x, D), WATER - 0.7) : WATER + (name === 'caiman' ? 0.12 : name === 'turtles' ? 0.25 : name === 'dolphins' ? 0 : -0.12), turn: name === 'village' ? Math.PI : -k * 0.6, size: { canoe: 1.35, caiman: 1.3, turtles: 1.3 }[name], ...o });
  }
  put(at(water, 0.06), 'flock', { x: -7, y: 11, n: 6, fast: 0.88 }); put(at(water, 0.32), 'flock', { x: 9, y: 8, n: 7, look: 'white', fast: 0.75 }); put(at(water, 0.56), 'flock', { x: 8, y: 10.5, n: 6, fast: 0.9 }); put(at(water, 0.8), 'flock', { x: -9, y: 12, n: 7, look: 'white', fast: 0.8 });
  // down the falls and along the gorge
  if (trip.path) for (const [s, x, look] of [[34, -10.5, 'red'], [52, 11, 'white']]) add(trip.path.at(s).D, 'wild', { name: 'flock', s, x, y: 5, n: 4, look, v: 0 });
  for (const [u, k, name, inn, o] of [[0.3, -1, 'heron', 1.2, { size: 1.15 }], [0.38, 1, 'turtles', 3, { turn: -0.5 }], [0.5, -1, 'caiman', 2.5, { swims: true, turn: 0.7 }], [0.58, 1, 'canoe', 5, { turn: 0.3 }], [0.7, -1, 'capybara', -2, {}], [0.76, 1, 'heron', 1.2, { size: 1.1 }]]) { const D = at(gorge, u); let x = shore(D, k, -inn); if (Math.abs(x) < 10.8) x = k * 10.8; put(D, name, { x, y: /heron|capy/.test(name) ? Math.max(ground(x, D), WATER - 0.7) : WATER + 0.1, turn: -k * 0.6, ...o }); }
  put(at(gorge, 0.3), 'flock', { x: 8, y: 11, n: 7, fast: 0.86 }); put(at(gorge, 0.6), 'flock', { x: -9, y: 9, n: 7, look: 'white', fast: 0.8 }); sides((k) => { const D = at(gorge, 0.93), x = k * 8.5; put(D + (k > 0 ? 6 : 0), k > 0 ? 'frog' : 'capybara', { x: k > 0 ? 9 : -11, y: ground(x * 1.2, D), turn: -k * 0.7, size: 1.4 }); });
}
