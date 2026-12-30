// The Swiss Alps: mountains, forest, ramps, the lift, the ice cave, the village and its animals, and how a snowboard is ridden.
// Importing this file adds the animals to ANIMALS. Where everything goes, and the shape of the mountain, is worked out in slope.js.
import * as THREE from 'three';
import { plain } from './power.js';
import { surface, KINDS, noise3, mix, smooth } from './surfaces.js';
import { P, group, bake, ANIMALS, PROPS, PLAYER_COLORS } from './models.js';
import { once, drawn, seeded, LONG } from './places.js';

const both = (fn) => [fn(-1), fn(1)].flat(), stuff = surface(), V = THREE.Vector3;
const hues = new Map(), hue = (c) => { if (!hues.has(c)) hues.set(c, new THREE.Color(c)); return hues.get(c); };
const SNOW = '#f6faff', BLUE = '#cfe0f6', ROCK = ['#6e6a76', '#8b8486', '#58545f'], RED = '#d8322c', DYE = '#2f7fe8';
// Something bright enough to glow, like a window in the evening.
const hot = (shape, rgb, ...rest) => { const m = P(shape, '#ffd28a', ...rest); m.material = new THREE.MeshStandardMaterial(); m.material.color.setRGB(...rgb); return m; };
const LAMP = [3.2, 1.9, 0.7];

// Collects triangles, each corner with its own color and kind of surface (see KINDS in surfaces.js).
class Shape {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.surf = []; this.idx = []; }
  dot(p, n, c, kind = 'snow') { this.pos.push(...p); this.nor.push(...n); this.col.push(c.r, c.g, c.b); this.surf.push(...(Array.isArray(kind) ? kind : KINDS[kind])); return this.pos.length / 3 - 1; }
  face(...i) { for (let k = 2; k < i.length; k++) this.idx.push(i[0], i[k - 1], i[k]); }
  // A sheet of nu by nv squares. at(u, v) says where, paint(point, normal, u, v) gives [color, kind].
  sheet(nu, nv, at, paint, flip = false) {
    const W = nv + 1, pts = [], a = new V(), b = new V(), n = new V(), first = this.pos.length / 3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) pts.push(at(i / nu, j / nv));
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const p = pts[i * W + j], q = (x, y) => pts[Math.max(0, Math.min(nu, x)) * W + Math.max(0, Math.min(nv, y))], u0 = q(i - 1, j), u1 = q(i + 1, j), v0 = q(i, j - 1), v1 = q(i, j + 1);
      a.set(u1[0] - u0[0], u1[1] - u0[1], u1[2] - u0[2]); b.set(v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]); n.crossVectors(a, b).multiplyScalar(flip ? -1 : 1).normalize(); if (!n.lengthSq()) n.set(0, 1, 0);
      const [c, kind] = paint(p, n, i / nu, j / nv); this.dot(p, [n.x, n.y, n.z], c, kind);
      if (i < nu && j < nv) { const k = first + i * W + j; flip ? this.idx.push(k, k + 1, k + W, k + 1, k + W + 1, k + W) : this.idx.push(k, k + W, k + 1, k + 1, k + W, k + W + 1); }
    }
  }
  geometry() { const g = new THREE.BufferGeometry(); for (const [k, l, w] of [['position', this.pos, 3], ['normal', this.nor, 3], ['color', this.col, 3], ['surf', this.surf, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(l, w)); g.setIndex(this.idx); return g; }
  mesh(shadow = true) { const m = new THREE.Mesh(this.geometry(), stuff); m.castShadow = shadow; m.receiveShadow = true; return m; }
}
// Snow lies wherever rock is flat enough to hold it.
const crust = (p, n, k = 1) => { const lies = smooth(0.42, 0.68, n.y + (noise3(p[0] * 0.5, p[1] * 0.5, p[2] * 0.5) - 0.5) * 0.4), t = noise3(p[0] * 0.23 + 9, p[1] * 0.6, p[2] * 0.23), c = new THREE.Color().copy(hue(ROCK[0])).lerp(hue(t > 0.5 ? ROCK[1] : ROCK[2]), Math.abs(t - 0.5) * 1.8).multiplyScalar(k).lerp(hue(SNOW), lies); return [c, KINDS.rock.map((v, i) => mix(v, KINDS.snow[i], lies))]; };

// --- the snow underfoot -----------------------------------------------------------------
// Colors one spot of ground, and says what it is made of. `steep` is how fast it slopes.
export function snowPaint(trip, x, D, steep, out, surf) {
  const a = Math.abs(x), wob = noise3(x * 0.07, D * 0.07, 3), fine = noise3(x * 0.25, D * 0.25, 8), piste = (1 - smooth(8.2, 9.6, a)) * (trip.hill.jumpAt(D) ? 0 : 1), rock = smooth(0.82, 1.15, steep + (wob - 0.5) * 0.9 + (fine - 0.5) * 0.4) * (1 - piste) * smooth(11, 17, a + (trip.hill.jumpAt(D) ? 20 : 0));
  out.copy(hue(SNOW)).lerp(hue(BLUE), 0.25 + 0.55 * smooth(0.3, 0.75, wob * 0.6 + fine * 0.4)).lerp(hue(SNOW), piste * 0.55);
  if (rock) out.lerp(new THREE.Color().copy(hue(ROCK[0])).lerp(hue(fine > 0.5 ? ROCK[1] : ROCK[2]), Math.abs(fine - 0.5) * 1.8), rock);
  surf[0] = mix(0.7, 0.92, rock); surf[1] = mix(0.4, 1, rock); surf[2] = mix(0.95, 0, rock); surf[3] = piste; return out;         // the last number is how freshly combed the piste is
}

// --- trees ------------------------------------------------------------------------------
// A snow-laden fir, about 8 meters tall. Three of them, from lightly dusted to buried.
const fir = (v) => once(`fir${v}${plain.on}`, () => {
  const s = new Shape(), r = seeded(v * 331 + 7), H = 8.4, T = plain.on ? 4 : 6, m = plain.on ? 7 : 11, heavy = [0.35, 0.7, 1][v], green = ['#2c6350', '#356f56', '#2a5a50'][v], dark = '#173a34', C = (c, k = 1) => new THREE.Color(c).multiplyScalar(k);
  const ring = (y, R, c, n, k) => Array.from({ length: k }, (_, i) => { const a = i / k * 6.283; return s.dot([Math.cos(a) * R, y, Math.sin(a) * R], [Math.cos(a) * n, 1 - n, Math.sin(a) * n], c, 'bark'); });
  const lo = ring(-1.5, 0.3, C('#5a4336'), 1, 6), up = ring(1.6, 0.22, C('#5a4336'), 1, 6); lo.forEach((_, i) => s.face(lo[i], up[i], up[(i + 1) % 6], lo[(i + 1) % 6]));
  for (let t = 0; t < T; t++) {
    const u = t / T, y0 = 0.9 + u * (H - 1.7), R = 2.15 * (1 - u) ** 0.8 + 0.22, top = y0 + H / T * 1.55, turn = r() * 6, tip = s.dot([0, top, 0], [0, 1, 0], C(SNOW), 'snow'), under = s.dot([0, y0 + 0.35, 0], [0, -1, 0], C(dark, 0.7), 'leaf'), mid = [], out = [], low = [];
    for (let i = 0; i < m; i++) {
      const a = turn + i / m * 6.283, c = Math.cos(a), z = Math.sin(a), far = R * (i % 2 ? 1 : 0.74) * (0.9 + r() * 0.2), y = y0 - (i % 2 ? 0.3 : 0) - r() * 0.12, laden = r() < heavy;
      mid.push(s.dot([c * far * 0.56, mix(y, top, 0.42), z * far * 0.56], [c * 0.55, 0.8, z * 0.55], laden || i % 2 ? C(SNOW, 0.98) : C(green, 1.25), laden || i % 2 ? 'snow' : 'leaf'));
      out.push(s.dot([c * far, y, z * far], [c * 0.8, 0.5, z * 0.8], heavy > 0.9 && i % 2 ? C(BLUE) : C(green, 0.9 + r() * 0.4), 'leaf')); low.push(s.dot([c * far, y, z * far], [c * 0.5, -0.8, z * 0.5], C(dark), 'leaf'));
    }
    for (let i = 0; i < m; i++) { const j = (i + 1) % m; s.face(tip, mid[j], mid[i]); s.face(mid[i], mid[j], out[j], out[i]); s.face(under, low[i], low[j]); }
  }
  return s.geometry();
});
// Copies of one shape, drawn in one go.
function many(geometry, spots, shadow, material = stuff) {
  const m = new THREE.InstancedMesh(geometry, material, spots.length), o = new THREE.Object3D(), c = new THREE.Color(); m.castShadow = shadow; m.receiveShadow = true; if (!shadow) m.layers.set(0);
  spots.forEach((q, i) => { o.position.set(q.x, q.y, q.z); o.rotation.set(0, q.turn ?? 0, q.tip ?? 0); o.scale.set(q.wide ?? q.size ?? 1, q.size ?? 1, q.wide ?? q.size ?? 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setScalar(q.shade ?? 1)); }); m.computeBoundingSphere(); return m;
}
// How thick the forest is: nothing grows by the summit, and the village has its own trees.
const thick = (e, D) => { const [top, valley, , home] = e.legs; return D < valley.from ? 0.22 * smooth(top.from + 270, top.from + 400, D) : D < valley.to ? mix(0.55, 1, smooth(valley.from, valley.to, D)) : D < home.from ? 1 : mix(0.85, 0.45, smooth(home.from + 150, home.from + 260, D)); };
function woods(e) {
  const { hill } = e, r = seeded(Math.floor(e.D) * 131 + 7), by = {}, g = new THREE.Group(), home = e.legs[3].from + 200, tries = plain.on ? 70 : 190;
  for (let q = 0; q < tries; q++) {
    const D = e.D + (r() - 0.5) * LONG, a = r() ** 1.35 * 74, x = (r() < 0.5 ? -1 : 1) * a, v = Math.floor(r() * 3), size = 0.6 + r() * 0.75, wide = size * (0.85 + r() * 0.35), turn = r() * 6, shade = 0.82 + r() * 0.3, pass = r(), y = hill.ground(x, D), high = hill.way(D) - y;
    if (pass > thick(e, D) || D > hill.total + 150) continue;
    if (a < 11.5 + size * 2 && high < 19 || D > home && a < 30 + 22 * smooth(home, home + 30, D)) continue;                                  // clear of the piste, and of the houses
    if (Math.abs(hill.ground(x + 1.2, D) - hill.ground(x - 1.2, D)) > 2.9 || high < 24 && Math.abs(x - hill.cable(D).x) < 5.5) continue;       // not on cliffs, and not under the lift
    if (hill.pipe.from - 5 < D && D < hill.pipe.to + 5 && a < 17 || hill.cave.from - 6 < D && D < hill.cave.to + 6 && a < 20) continue;
    (by[`${v}${a < 36 && high < 24 ? 'near' : 'far'}`] ??= []).push({ x, y: y - 0.25, z: e.D - D, size, wide, turn, shade });
  }
  for (const [k, spots] of Object.entries(by)) g.add(many(fir(+k[0]), spots, k.endsWith('near'))); return g;
}
// The poles that mark the edges of the piste, and small rocks poking through beyond them.
function marks(e) {
  const { hill } = e, spots = [], g = new THREE.Group(), rocks = [], r = seeded(Math.floor(e.D) * 17 + 3); for (let D = e.D - LONG / 2 + 5.5; D < e.D + LONG / 2; D += 11) if (!hill.jumpAt(D) && !(D > hill.cave.from - 3 && D < hill.cave.to + 3)) for (const k of [-1, 1]) spots.push({ x: k * 9.4, y: hill.ground(k * 9.4, D) - 0.2, z: e.D - D });
  const pole = once('pistepole', () => bake(group(P('cyl', '#ff5a1f', [0.075, 2.1, 0.075], [0, 1.05, 0]), P('cyl', '#1f2a44', [0.085, 0.3, 0.085], [0, 1.75, 0]), P('ball', '#ff5a1f', 0.12, [0, 2.12, 0])), 'paint').geometry);
  if (spots.length) g.add(many(pole, spots, true));
  for (let i = 0; i < 16; i++) { const D = e.D + (r() - 0.5) * LONG, x = (r() < 0.5 ? -1 : 1) * (13 + r() * 34), s = 0.5 + r() ** 3 * 2.4; if (!hill.jumpAt(D) || hill.way(D) - hill.ground(x, D) < 30) rocks.push({ x, y: hill.ground(x, D) - s * 0.2, z: e.D - D, size: s, wide: s * (0.8 + r() * 0.6), turn: r() * 6 }); }
  g.add(many(stone(1), rocks, true)); return g;
}
const stone = (v) => once('alpstone' + v, () => { const s = new Shape(); s.sheet(10, 14, (u, w) => { const a = w * 6.283, t = u * 3.1416, n = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)], k = 0.78 + noise3(n[0] * 1.4 + v * 9, n[1] * 1.4, n[2] * 1.4) * 0.5; return n.map((q, i) => q * k * [1.15, 0.85, 1][i]); }, (p, n, u) => { if (u < 0.02) n.set(0, 1, 0); return crust(p.map((q) => q * 3), n); }, true); return s.geometry(); });

// --- rock ---------------------------------------------------------------------------------
// A thick, craggy rope of rock along a line: a needle, or an arch.
function rope(line, radius, long, seed, around = 16) {
  const s = new Shape(), at = (u) => new V(...line(u));
  s.sheet(long, around, (u, w) => {
    const c = at(u), t = at(Math.min(1, u + 0.02)).sub(at(Math.max(0, u - 0.02))).normalize(), side = new V(0, 0, 1), up = new V().crossVectors(side, t).normalize(), a = w * 6.283, x = Math.cos(a), y = Math.sin(a), h = c.y;
    const step = ((h + noise3(x * 1.7, y * 1.7, seed) * 9) / 5.5 % 1 + 1) % 1;        // ledges, where the snow can lie
    const k = radius(u) * (0.62 + noise3(x * 1.3 + seed, y * 1.3 + 5, h * 0.09) * 0.5 + (1 - Math.abs(noise3(x * 2.4 + seed, y * 2.4, h * 0.22) * 2 - 1)) * 0.3 + (1 - step) * 0.3);
    return [c.x + up.x * x * k, c.y + up.y * x * k, c.z + y * k];
  }, (p, n) => crust(p, n, 0.95 + noise3(p[0], p[1] * 0.2, p[2]) * 0.25), true); return s.mesh();
}
export const needle = (v, r, up, down) => rope((u) => [Math.sin(u * 3 + v) * r * 0.35 - Math.sin(v) * r * 0.35, mix(-down, up, u), 0], (u) => r * mix(3.6, 1, smooth(0, down / (down + up), u)) * (1 - smooth(0.93, 1.02, u) * 0.97), plain.on ? 26 : 64, v * 7 + 3);
const archway = (w, h, down) => rope((u) => { const a = (1 - u) * Math.PI, x = Math.cos(a), y = Math.sin(a), leg = Math.max(0, 0.16 - u, u - 0.84) / 0.16; return [x * (w + 3.2) * (1 + leg * 0.35), mix(-3, h + 2.6, y ** 0.75) - leg * down, 0]; }, (u) => 1.95 + Math.max(0, Math.abs(u - 0.5) - 0.2) * 5, plain.on ? 26 : 46, 11);

// --- ramps, gates and things in the way ------------------------------------------------------
const flag = (x, y, z, c, k = 1) => [P('cyl', '#e9eef5', [0.05, 3.4, 0.05], [x, y + 1.7, z]), P('box', c, [0.95, 0.62, 0.05], [x + k * 0.5, y + 3, z]), P('box', '#ffffff', [0.5, 0.13, 0.07], [x + k * 0.5, y + 3, z]), P('box', '#ffffff', [0.13, 0.4, 0.07], [x + k * 0.5, y + 3, z])];
function kicker(e) {
  const { hill } = e, j = hill.jumps[e.jump], W = 8.5, s = new Shape(), long = j.long + 2, y0 = hill.way(j.lip), at = (d, x, h) => [x, h - y0, j.lip - d], D = (u) => j.lip - long + u * long;
  const dye = (p, n) => { const back = j.lip - (j.lip - p[2]), d = p[2], a = Math.abs(p[0]), v = ((d + a * 0.75) % 5 + 5) % 5; return [new THREE.Color(back >= 0 && ((v > 3.3 && a < 6.2 && d < j.long - 2 && d > 0.8) || (a > 7.3 && a < 8) || d < 0.45) ? DYE : SNOW), 'snow']; };
  s.sheet(long * 3, 36, (u, w) => at(D(u), (w * 2 - 1) * W, hill.way(Math.min(j.lip, D(u))) + 0.03), dye, true);
  for (const k of [-1, 1]) s.sheet(20, 3, (u, w) => at(D(u), k * (W + w * w * 2.2), mix(hill.way(Math.min(j.lip, D(u))) + 0.03, hill.read(hill.main, D(u)) - 0.6, w)), () => [new THREE.Color(BLUE), 'snow'], k > 0);
  s.sheet(24, 6, (u, w) => { const x = (u * 2 - 1) * (W + 2 * w); return at(j.lip + 0.02 - w * 0.9, x * (Math.abs(x) > W ? 1 : 1), mix(y0 + 0.03, hill.read(hill.main, j.lip) - 2, w)); }, (p) => [new THREE.Color(BLUE).lerp(new THREE.Color('#8fb6e6'), noise3(p[0] * 0.8, p[1] * 1.6, 1) * 0.8), 'ice']);
  return group(s.mesh(), bake(group(both((k) => [flag(k * 8.9, -1.2, 0.6, RED, k), flag(k * 8.9, -2.6, 6, DYE, k), flag(k * 8.9, -4, 11.5, RED, k)])), 'cloth'));
}
const gate = (e) => once(`slalom${e.v}${e.w}`, () => { const c = e.v ? DYE : RED; return bake(group(both((k) => [both((q) => P('cyl', c, [0.06, 2.3, 0.06], [k * e.w / 2 + q * 0.62, 1.15, 0])), P('box', c, [1.2, 0.85, 0.05], [k * e.w / 2, 1.5, 0]), P('box', '#ffffff', [1.2, 0.16, 0.07], [k * e.w / 2, 1.5, 0])])), 'cloth'); }).clone();
const SNAG = {
  pine: (v) => { const t = new THREE.Mesh(fir(v), stuff); t.scale.setScalar(0.62); t.position.y = 0.1; t.castShadow = t.receiveShadow = true; return group(t, bake(group(P('cyl', '#ff5a1f', [0.42, 1.1, 0.42], [0, 0.45, 0]), P('cyl', '#ffffff', [0.44, 0.24, 0.44], [0, 0.5, 0]), P('ball', SNOW, [1.3, 0.35, 1.3], [0, 0, 0])), 'cloth')); },
  boulder: (v) => { const m = new THREE.Mesh(stone(v), stuff); m.scale.set(1.45, 1.35, 1.2); m.position.y = 0.35; m.castShadow = m.receiveShadow = true; return group(m); },
  snowman: () => once('alpsnowman', () => group(bake(PROPS.snowman(), 'snow'))).clone(),
};
const trunk = (w, y, R) => [P('cyl', '#7d563a', [R, w, R], [0, y, 0], [0, 0, 1.571]), P('ball', SNOW, [w * 0.47, R * 0.55, R * 0.85], [0, y + R * 0.72, 0]), both((k) => [P('cyl', '#e6c294', [R * 0.86, 0.06, R * 0.86], [k * w / 2, y, 0], [0, 0, 1.571]), P('cyl', '#6b4730', [0.1, 1, 0.1], [k * w * 0.27, y + 0.3, 0.4], [0.9, 0, k * 0.4])])];
const snowlog = () => once('snowlog', () => bake(group(trunk(15.5, 0.42, 0.46)), 'bark')).clone();
// A trunk that has fallen across the piste, just high enough to slide under.
const beam = () => once('beam', () => group(bake(group(trunk(20, 2.75, 0.44), [-3, 0, 3].map((x) => [P('box', '#ffc62e', [1.5, 0.5, 0.06], [x, 2.75, 0.5]), P('box', '#1f2a44', [0.3, 0.52, 0.08], [x - 0.35, 2.75, 0.5], [0, 0, 0.5]), P('box', '#1f2a44', [0.3, 0.52, 0.08], [x + 0.35, 2.75, 0.5], [0, 0, 0.5])]), [-6.5, -4.6, -1.5, 1.5, 4.6, 6.5].map((x, i) => P('cone', '#bfe0fa', [0.07, 0.5 + (i % 3) * 0.16, 0.07], [x, 2.12, 0.1], [3.14, 0, 0]))), 'bark'), both((k) => { const m = new THREE.Mesh(stone(k + 1), stuff); m.position.set(k * 10, 1, 0); m.scale.set(1.9, 2.2, 1.9); m.castShadow = true; return m; }))).clone();

// --- people ----------------------------------------------------------------------------------
const COATS = [['#e2483d', '#ffd23f'], ['#2f7fe8', '#ff8a2a'], ['#8a55d8', '#7be0c0'], ['#ff7ab0', '#2f7fe8'], ['#ffb51f', '#d8322c'], ['#1fa58a', '#ffffff']], FACES = ['#e2a67a', '#8d5a3c', '#f1c7a0', '#b97a54'];
function person(i, skis = true) {
  const [c, h] = COATS[i % 6], face = FACES[i % 4], body = once(`skier${i % 12}${skis}`, () => bake(group(P('taper', c, [0.42, 1.15, 0.34], [0, 1.45, 0]), P('ball', face, 0.3, [0, 2.3, 0]), P('ball', h, [0.33, 0.24, 0.33], [0, 2.46, -0.02]), P('ball', '#ffffff', 0.1, [0, 2.74, 0]), P('box', '#33415c', [0.46, 0.13, 0.1], [0, 2.34, 0.25]), both((k) => [P('box', '#33415c', [0.24, 0.9, 0.28], [k * 0.19, 0.45, 0]), skis ? P('box', h, [0.17, 0.05, 2.3], [k * 0.22, 0.03, 0.2]) : P('box', '#4a3a34', [0.26, 0.18, 0.46], [k * 0.19, 0.08, 0.06])]), P('box', c, [0.2, 0.8, 0.2], [0.5, 1.45, 0.05], [0, 0, 0.3])), 'cloth')).clone();
  const arm = once(`wave${i % 6}`, () => bake(group(P('box', c, [0.2, 0.85, 0.2], [0, 0.42, 0]), P('ball', h, 0.16, [0, 0.92, 0])), 'cloth')).clone(); arm.position.set(-0.4, 1.85, 0); const o = group(body, arm); o.userData.move = (t) => { arm.rotation.z = 0.55 + Math.sin(t * 6 + i * 1.7) * 0.45; o.position.y = (o.userData.y ??= o.position.y) + Math.abs(Math.sin(t * 5 + i)) * 0.16; }; return o;
}
// A few people beside the way, cheering you on.
function cheer(e) {
  const o = new THREE.Group(), all = [], y0 = e.hill.way(e.D); for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { const p = person(e.v * 5 + i * 2 + (k > 0 ? 1 : 0)), x = k * (11.4 + i * 1.5), D = e.D - 4 + i * 2.4; p.position.set(x, e.hill.ground(x, D) - y0, e.D - D); p.rotation.y = -k * 0.75; o.add(p); all.push(p); }
  o.userData.move = (t) => all.forEach((p) => p.userData.move(t)); return o;
}

// --- the lift ----------------------------------------------------------------------------------
export const SPAN = 58;
function lift(e) {
  const { hill } = e, o = new THREE.Group(), seats = !!e.chairs, at = (d) => { const c = hill.cable(d); return [c.x, c.y, e.D - d]; }, foot = at(e.D - SPAN / 2), low = hill.ground(foot[0], e.D - SPAN / 2) - 3, tall = foot[1] - low, steel = '#5d6b80';
  const s = new Shape(), pole = bake(group(P('taper', steel, [0.85, tall, 0.85], [0, low + tall / 2 - foot[1], 0]), P('box', steel, [6.6, 0.42, 0.6], [0, 0.55, 0]), both((k) => [P('box', '#ffc62e', [0.4, 0.4, 2.4], [k * 2.7, 0.24, 0]), P('ball', SNOW, [1.4, 0.16, 0.36], [k * 1.7, 0.8, 0])])), 'paint'); pole.position.set(...foot); o.add(pole);
  for (const k of [-1, 1]) for (const q of [0, 1]) s.sheet(14, 1, (u, w) => { const p = at(e.D + (u - 0.5) * SPAN), sag = Math.sin(u * 3.1416) * -0.7; return [p[0] + k * 2.7 + (q ? 0 : (w - 0.5) * 0.12), p[1] + sag + (q ? (w - 0.5) * 0.12 : 0), p[2]]; }, () => [new THREE.Color('#2c3648'), 'paint'], q === 0);
  const wire = s.mesh(false); wire.material = once('wire', () => { const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); return m; }); o.add(wire);
  const cabin = (c) => once('cabin' + c, () => bake(group(P('box', c, [2.3, 1, 2.6], [0, -3.1, 0]), P('box', '#9fd6f2', [2.36, 1, 2.3], [0, -2.2, 0]), P('box', c, [2.5, 0.34, 2.8], [0, -1.6, 0]), P('ball', SNOW, [1.2, 0.22, 1.35], [0, -1.4, 0]), both((k) => both((q) => P('box', c, [0.16, 1.1, 0.16], [k * 1.1, -2.2, q * 1.1]))), P('box', '#ffffff', [0.7, 0.2, 2.64], [0, -3.1, 0]), P('box', '#ffffff', [0.22, 0.66, 2.66], [0, -3.1, 0]), P('box', '#3b4658', [0.14, 1.5, 0.14], [0, -0.7, 0]), both((k) => P('ball', FACES[k + 1], 0.24, [k * 0.5, -2.25, 0.4]))), 'paint')).clone();
  const chair = () => once('chair', () => bake(group(P('box', '#3b4658', [0.12, 2.1, 0.12], [0, -1, 0]), P('box', '#3b4658', [2.4, 0.12, 0.12], [0, -2, 0]), both((k) => P('box', '#3b4658', [0.1, 1.2, 0.1], [k * 1.15, -2.5, 0])), P('box', RED, [2.3, 0.14, 0.7], [0, -3, 0.15]), P('box', RED, [2.3, 0.8, 0.12], [0, -2.6, -0.2]), both((k) => { const [c, h] = COATS[k + 2]; return [P('taper', c, [0.32, 0.85, 0.3], [k * 0.55, -2.5, 0.12]), P('ball', FACES[k + 1], 0.24, [k * 0.55, -1.9, 0.14]), P('ball', h, [0.27, 0.19, 0.27], [k * 0.55, -1.76, 0.12]), both((q) => [P('box', '#33415c', [0.18, 0.7, 0.18], [k * 0.55 + q * 0.14, -3.25, 0.5], [0.3, 0, 0]), P('box', h, [0.13, 0.05, 1.7], [k * 0.55 + q * 0.14, -3.62, 0.75])])]; })), 'paint')).clone();
  const all = []; for (const k of [-1, 1]) for (let i = 0; i < (seats ? 2 : 1); i++) { const c = seats ? chair() : cabin((Math.floor(e.D / SPAN) + (k > 0 ? 1 : 0)) % 2 ? RED : '#ffc62e'); c.castShadow = true; c.traverse((q) => { q.userData.keep = true; }); o.add(c); all.push({ c, k, i }); }
  // Each stretch of cable has its own cabins. As one leaves at the end, the next stretch's comes in, so they seem to go all the way.
  o.userData.move = (t) => { const n = seats ? 2 : 1; for (const { c, k, i } of all) { const u = (((t * 0.085 * k + i / n) % 1) + 1) % 1, p = at(e.D + (u - 0.5) * SPAN); c.position.set(p[0] + k * 2.7, p[1] - Math.sin(u * 3.1416) * 0.7, p[2]); c.rotation.z = Math.sin(t * 1.3 + e.D + i * 2) * 0.05; } }; o.userData.move(0); return o;
}

// --- the ice cave ----------------------------------------------------------------------------------
// Drawn at the height of the snow where it begins.
function cave(e) {
  const { hill } = e, { from, to } = hill.cave, long = to - from, y0 = hill.way(e.D), s = new Shape(), n = plain.on ? 18 : 40, m = plain.on ? 14 : 26, C = new THREE.Color();
  const wall = (u, w, out) => { const D = from + u * long, a = (w * 1.16 - 0.08) * Math.PI, end = Math.sin(u * Math.PI) ** 0.35, k = 1 + (noise3(Math.cos(a) * 2 + 4, Math.sin(a) * 2, D * 0.16) - 0.5) * 0.3 + (noise3(Math.cos(a) * 6, Math.sin(a) * 6, D * 0.4) - 0.5) * 0.1, R = out ? 15.5 + end * 2.5 : 11.4 * k, H = out ? 12.6 + end * 3 : 9.6 * k; return [Math.cos(a) * R, hill.way(D) - y0 + Math.sin(a) * H - 0.1, e.D - D]; };
  s.sheet(n, m, (u, w) => wall(u, w), (p, q, u, w) => { const f = noise3(p[0] * 0.4, p[1] * 0.4, p[2] * 0.3), up = Math.sin(w * Math.PI); return [C.clone().copy(hue('#2f86d8')).lerp(hue('#8fe0ff'), smooth(0.25, 0.75, f) * 0.8).lerp(hue('#e6fbff'), up ** 6 * 0.35).multiplyScalar(1.05), 'ice']; }, true);
  s.sheet(plain.on ? 8 : 16, m, (u, w) => { const p = wall(u, w, true); p[1] += (noise3(p[0] * 0.2, p[2] * 0.2, 3) - 0.5) * 2; return p; }, (p, q) => crust(p, q));
  for (const [u, flip] of [[0, false], [1, true]]) s.sheet(3, m, (v, w) => { const a = wall(u, w), b = wall(u, w, true); return a.map((q, i) => mix(q, b[i], v) + (i === 2 ? Math.sin(v * 3.14) * (u ? -1.1 : 1.1) : 0)); }, (p, q, v) => [C.clone().copy(hue('#a9dcfb')).lerp(hue(SNOW), smooth(0.1, 0.6, v)), v < 0.4 ? 'ice' : 'snow'], flip);
  const bits = []; for (let i = 0; i < 15; i++) { const u = i % 5 / 4 * 0.94 + 0.03, a = 0.9 + (i * 0.37) % 1.35, p = wall(u, a / Math.PI); bits.push(P('cone', '#d8f3ff', [0.22, 1.3 + (i % 4) * 0.55, 0.22], [p[0], p[1] - 0.9, p[2]], [3.14, 0, 0])); }
  const glow = []; for (let i = 0; i < 16; i++) { const u = (i + 0.5) / 16, k = i % 2 ? 1 : -1, D = from + u * long, tint = [[0.5, 2.4, 3.6], [2.6, 0.9, 3.4], [0.5, 3.2, 2.2]][i % 3]; glow.push(hot('cone', tint, [0.42, 1.9 + (i % 3) * 0.5, 0.42], [k * 9.9, hill.way(D) - y0 + 0.7, e.D - D], [0, 0, k * 0.35]), hot('cone', tint, [0.3, 1.2, 0.3], [k * 9.2, hill.way(D) - y0 + 0.4, e.D - D + 0.5], [0.3, 0, -k * 0.3])); }
  return group(s.mesh(), bake(group(bits), 'ice'), bake(group(glow), 'paint', true));
}

// --- buildings -----------------------------------------------------------------------------------
const chalet = (v) => once('chalet' + v, () => {
  const wood = ['#8a5432', '#a0673c', '#6f4329'][v], W = 9 + v, D = 8, y = 2.4, H = 4.6, tilt = 0.42, half = W / 2 + 1.7, up = y + H, rise = Math.tan(tilt) * half;
  const pane = (x, h) => [hot('box', LAMP, [1.15, 1.2, 0.12], [x, h, D / 2 + 0.06]), P('box', '#f3ead8', [1.3, 0.12, 0.2], [x, h - 0.64, D / 2 + 0.1]), P('box', '#f3ead8', [0.1, 1.2, 0.18], [x, h, D / 2 + 0.08]), both((k) => P('box', v === 1 ? '#2f8a5a' : RED, [0.42, 1.25, 0.1], [x + k * 0.86, h, D / 2 + 0.07]))];
  return bake(group(P('box', '#cfc8bd', [W, y + 1.6, D], [0, y / 2 - 0.8, 0]), P('box', wood, [W, H, D], [0, y + H / 2, 0]), P('box', wood, [W * 0.62, rise * 0.62, D - 0.1], [0, up + rise * 0.26, 0]), P('box', wood, [W * 0.3, rise * 0.4, D - 0.1], [0, up + rise * 0.62, 0]),
    both((k) => [P('box', '#5b3824', [half / Math.cos(tilt) + 0.2, 0.26, D + 3], [k * half / 2, up + rise / 2 - 0.2, 0], [0, 0, -k * tilt]), P('box', SNOW, [half / Math.cos(tilt) + 0.3, 0.75, D + 3.2], [k * half / 2, up + rise / 2 + 0.25, 0], [0, 0, -k * tilt])]),
    P('box', '#5b3824', [W + 0.8, 0.2, 1.5], [0, y + 1.7, D / 2 + 0.7]), P('box', '#6f4329', [W + 0.8, 0.14, 0.14], [0, y + 2.6, D / 2 + 1.35]), Array.from({ length: 9 }, (_, i) => P('box', '#6f4329', [0.26, 0.8, 0.08], [(i - 4) * W / 9, y + 2.15, D / 2 + 1.35])), Array.from({ length: 6 }, (_, i) => P('ball', ['#ff5a5a', '#ffffff', '#ffc62e'][i % 3], [0.4, 0.24, 0.24], [(i - 2.5) * W / 6.4, y + 2.75, D / 2 + 1.45])),
    pane(-W * 0.3, y + 3), pane(0, y + 3), pane(W * 0.3, y + 3), pane(-W * 0.28, 1.3), pane(W * 0.28, 1.3), P('box', '#5b3824', [1.3, 2.1, 0.16], [0, 1, D / 2 + 0.08]), hot('box', LAMP, [0.9, 0.8, 0.1], [0, up + rise * 0.3, D / 2 + 0.06]), both((k) => [-1.8, 1.6].map((z) => hot('box', LAMP, [0.12, 1.1, 1.1], [k * (W / 2 + 0.05), y + 2.6, z]))),
    P('box', '#cfc8bd', [1.1, 2.6, 1.1], [W * 0.24, up + rise * 0.75, -1.6]), P('ball', SNOW, [0.75, 0.25, 0.75], [W * 0.24, up + rise * 0.75 + 1.4, -1.6])), 'wood');
});
const church = () => once('church', () => bake(group(P('box', '#f4efe4', [8, 8, 14], [0, 3, -9]), both((k) => [P('box', '#5b3824', [6.1, 0.3, 15.4], [k * 2.4, 9, -9], [0, 0, -k * 0.72]), P('box', SNOW, [6.2, 0.6, 15.6], [k * 2.4, 9.4, -9], [0, 0, -k * 0.72])]), P('box', '#f4efe4', [5, 18, 5], [0, 8, 0]), P('box', '#d9cdb6', [5.5, 0.5, 5.5], [0, 17.1, 0]), P('cone', '#a53a34', [3.7, 13, 3.7], [0, 23.6, 0], [0, 0.4, 0]), P('ball', '#ffc62e', 0.4, [0, 30.3, 0]), P('box', '#ffc62e', [0.18, 1.8, 0.18], [0, 31.4, 0]), P('box', '#ffc62e', [1, 0.18, 0.18], [0, 31.7, 0]), P('cyl', '#ffffff', [1.5, 0.2, 1.5], [0, 14.4, 2.5], [1.571, 0, 0]), P('box', '#22304c', [0.16, 1.1, 0.1], [0, 14.8, 2.7]), P('box', '#22304c', [0.8, 0.16, 0.1], [0.35, 14.4, 2.7]), hot('box', LAMP, [1.1, 2.6, 0.12], [0, 7, 2.54]), P('box', '#5b3824', [1.8, 3, 0.2], [0, 1.4, 2.54]), both((k) => [-5, -9, -13].map((z) => hot('box', LAMP, [0.12, 3, 1.1], [k * 4.03, 4, z])))), 'cloth'));
const station = () => once('topstation', () => { const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshBasicMaterial({ map: once('stationsign', () => drawn(512, 256, (g, w, h) => { g.fillStyle = '#d8322c'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(40, 220); g.lineTo(170, 50); g.lineTo(235, 135); g.lineTo(290, 80); g.lineTo(400, 220); g.fill(); g.fillRect(430, 60, 24, 84); g.fillRect(400, 90, 84, 24); })) })); sign.position.set(0, 6.4, 5.4); sign.layers.set(0);
  return group(bake(group(P('box', '#b9b4ac', [15, 9, 10], [0, 0, 0]), P('box', '#8a5432', [15.4, 4, 10.4], [0, 6.2, 0]), Array.from({ length: 5 }, (_, i) => hot('box', [2.2, 1.7, 0.9], [2, 2, 0.14], [-6 + i * 3, 2.6, 5.02])), P('box', '#5b3824', [18.4, 0.4, 13.4], [0, 8.6, 0], [0, 0, 0.1]), P('box', SNOW, [18.6, 0.9, 13.6], [0, 9.1, 0], [0, 0, 0.1]), P('cyl', '#5d6b80', [2.6, 0.4, 2.6], [8.6, 7, 0], [0, 0, 0]), P('cyl', '#ffc62e', [2.2, 0.46, 2.2], [8.6, 7, 0]), P('box', '#5d6b80', [0.7, 8, 0.7], [8.6, 3, 0]), flag(-7, 9, 0, RED), flag(-3, 9.4, 0, RED)), 'wood'), sign); });
// A banner over the way, on two tall posts. `v` 1 is the finish.
function banner(e) {
  const W = e.wide ?? 11, H = e.high ?? 7.5, pic = once('banner' + e.v, () => drawn(1024, 128, (g, w, h) => { if (e.v) { for (let y = 0; y < 4; y++) for (let x = 0; x < 32; x++) { g.fillStyle = (x + y) % 2 ? '#ffffff' : '#1c2438'; g.fillRect(x * 32, y * 32, 32, 32); } g.fillStyle = '#d8322c'; g.fillRect(330, 0, 364, h); g.fillStyle = '#ffd23f'; for (const x of [400, 512, 624]) { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 19 : 46, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(x + Math.cos(a) * r, 66 + Math.sin(a) * r); } g.fill(); } } else { g.fillStyle = '#d8322c'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; for (let x = -40; x < w; x += 150) { g.beginPath(); g.moveTo(x, 128); g.lineTo(x + 62, 34); g.lineTo(x + 90, 74); g.lineTo(x + 108, 52); g.lineTo(x + 150, 128); g.fill(); } } }));
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, W / 4), new THREE.MeshBasicMaterial({ map: pic, side: THREE.DoubleSide })); cloth.position.y = H; cloth.castShadow = true; const lights = Array.from({ length: 12 }, (_, i) => hot('ball', [LAMP, [3, 0.6, 0.5], [0.6, 1.6, 3.4]][i % 3], 0.2, [(i - 5.5) * W / 6, H + W / 8 + 0.35, 0]));
  return group(cloth, bake(group(both((k) => [P('cyl', '#e9eef5', [0.24, H + 3, 0.24], [k * W, H / 2, 0]), P('ball', '#ffc62e', 0.4, [k * W, H + W / 8 + 0.4, 0])]), e.v ? lights : []), 'paint', true));
}
// One stretch of the village: houses down both sides, lamps, snowy firs with lights, and people out for a walk.
const hung = () => once('lightfir', () => { const r = seeded(5), t = new THREE.Mesh(fir(1), stuff); t.castShadow = true; return group(t, bake(group(Array.from({ length: 30 }, (_, i) => { const u = i / 30, a = i * 2.4, R = 2.15 * (1 - u) ** 0.8 + 0.1; return hot('ball', [LAMP, [3.4, 0.7, 0.5], [0.7, 1.7, 3.6]][i % 3], 0.13, [Math.cos(a) * R, 1.1 + u * 7, Math.sin(a) * R]); }), hot('ball', [4, 3, 1], 0.35, [0, 9.6 + r() * 0, 0])), 'paint', true)); }).clone();
const lantern = () => once('lantern', () => bake(group(P('cyl', '#2b3346', [0.09, 4, 0.09], [0, 2, 0]), P('box', '#2b3346', [0.7, 0.12, 0.7], [0, 4.7, 0]), hot('box', LAMP, [0.42, 0.6, 0.42], [0, 4.3, 0]), P('ball', SNOW, [0.42, 0.16, 0.42], [0, 4.85, 0])), 'paint')).clone();
function village(e) {
  const { hill } = e, o = new THREE.Group(), r = seeded(Math.floor(e.D) * 7 + 5), move = [], put = (m, x, D, turn = 0, size = 1, sink = 0) => { m.position.set(x, hill.ground(x, D) - sink, e.D - D); m.rotation.y = turn; m.scale.setScalar(size); o.add(m); return m; };
  for (const k of [-1, 1]) {
    for (let q = 0; q < 2; q++) { const D = e.D - 11 + q * 22 + r() * 4; if (!(e.church && k > 0 && q)) put(chalet(Math.floor(r() * 3)).clone(), k * (19.5 + r() * 2), D, -k * (1.1 + r() * 0.4), 0.95 + r() * 0.2, 0.3); put(chalet(Math.floor(r() * 3)).clone(), k * (36 + r() * 5), D + 9, -k * (0.9 + r() * 0.5), 1 + r() * 0.2, 0.4); }
    put(lantern(), k * 11.2, e.D - 16); put(lantern(), k * 11.2, e.D + 6); if (r() < 0.7) put(hung(), k * 13, e.D + 17, 0, 0.62);
    for (let q = 0; q < 2; q++) { const D = e.D - 9 + q * 16 + r() * 5, p = put(person(Math.floor(r() * 12), false), k * (10.4 + r() * 1.6), D, -k * 0.9 - 0.2); move.push(p); }
  }
  if (e.church) put(church().clone(), 25, e.D + 12, -0.8, 1.05, 0.4);
  o.userData.move = (t) => move.forEach((p) => p.userData.move(t)); return o;
}
// The barn under the second jump, with smoke coming out of its chimney.
const barn = (e) => { const m = chalet(2).clone(), o = group(m); m.position.y = e.hill.ground(e.x, e.D) - e.hill.way(e.D) - 0.4; m.rotation.y = 0.5; return o; };
const balloon = (v) => once('hotair' + v, () => { const s = new Shape(), tint = [['#e2483d', '#ffd23f'], ['#2f7fe8', '#ffffff'], ['#ff8a2a', '#8a55d8']][v]; s.sheet(16, 24, (u, w) => { const t = u * 2.75, a = w * 6.283, R = Math.sin(t) * 5.2 * (t > 1.571 ? 1 - (t - 1.571) * 0.12 : 1); return [Math.cos(a) * R, Math.cos(t) * 6 + 6, Math.sin(a) * R]; }, (p, n, u, w) => { if (u < 0.02) n.set(0, 1, 0); return [new THREE.Color(tint[Math.floor(w * 11.99) % 2]).multiplyScalar(u > 0.55 && u < 0.62 ? 1.4 : 1), 'cloth']; }, true); return group(s.mesh(), bake(group(P('box', '#a5703f', [1.5, 1.1, 1.5], [0, -2.6, 0]), both((k) => both((q) => P('box', '#4a3a34', [0.06, 2.8, 0.06], [k * 0.66, -0.9, q * 0.66]))), both((k) => P('ball', FACES[k + 1], 0.26, [k * 0.35, -1.75, 0]))), 'wood')); }).clone();
const drifting = (e) => { const b = balloon(e.v), o = group(b); o.userData.move = (t) => { b.position.set(Math.sin(t * 0.2 + e.D) * 2, Math.sin(t * 0.45 + e.D) * 1.2, 0); }; return o; };

// Makes one thing for the mountain. `e.hill` is the shape of it all; anything placed by `rides` stands at the height of the way.
const MAKE = {
  woods, marks, kicker, gate, cheer, lift, cave, banner, village, barn, balloon: drifting, beam, station: () => station().clone(),
  block: (e) => { const m = SNAG[e.style](e.v); m.rotation.y = e.turn; return m; }, hurdle: snowlog, arch: (e) => archway(e.w, e.h, 34),
  pillar: (e) => needle(e.v, e.r, e.h, Math.max(12, e.hill.way(e.D) - e.hill.ground(e.x, e.D) + 8)),
};
// Things made for one place only are thrown away once they are behind everyone (`drop`).
const ONCE = new Set(['woods', 'marks', 'kicker', 'lift', 'cave']);
export function alpine(e) {
  const name = e.kind === 'scene' ? e.name : e.kind, o = MAKE[name]?.(e) ?? null;
  if (o && ONCE.has(name)) o.userData.drop = () => o.traverse((q) => { if (q.isInstancedMesh) q.dispose(); else if (q.geometry && !q.userData.keep) q.geometry.dispose(); }); return o;
}
// The big scenery, laid along the whole mountain.
export function scenery(hill, legs, add) {
  const [top, , woodland, home] = legs, scene = (D, name, o) => add(D, 'scene', { name, x: 0, y: 0, rides: true, ...o });
  scene(-7, 'station', { x: -17, warm: 'station' }); scene(15, 'banner', { v: 0 });
  for (let D = 270 + LONG / 2; D < hill.total + 170; D += LONG) scene(D, 'woods', { rides: false, legs });
  for (const l of [top, woodland]) for (let D = l.from + LONG / 2; D < l.to - LONG / 3; D += LONG) scene(D, 'marks', { rides: false });
  for (let D = 24, i = 0; D < home.from - 60; D += SPAN, i++) scene(D, 'lift', { rides: false, chairs: D > woodland.from - 40, wide: 20, warm: D < 30 ? 'lift' : D > woodland.from && D < woodland.from + SPAN ? 'chairs' : undefined });
  scene((hill.cave.from + hill.cave.to) / 2, 'cave', { wide: 90, ahead: 34, warm: 'cave' }); scene(hill.jumps[2].lip + 40, 'barn', { x: 2, warm: 'barn' });
  for (let D = home.from + 206 + LONG / 2, i = 0; D < hill.total + 90; D += LONG, i++) scene(D, 'village', { rides: false, church: i === 2, warm: i ? undefined : 'village' });
  scene(hill.total + 19, 'banner', { v: 1, wide: 10, high: 8.6, warm: 'finish' });
  [[legs[1].from + 120, 44, 16, 0], [legs[1].from + 235, -40, 20, 1], [home.from + 96, -26, 12, 2], [home.from + 150, 30, 20, 0], [home.from + 215, -40, 26, 1], [home.from + 330, 46, 34, 2]].forEach(([D, x, y, v]) => scene(D, 'balloon', { x, y, v, warm: 'balloon' }));
}

// --- the view ------------------------------------------------------------------------------------------
// Range behind range of sharp, snowy peaks, all the way round, rising out of the haze. One stands taller than the rest.
export function panorama(country) {
  const g = new THREE.Group(), base = new THREE.Color(country.peaks), low = new THREE.Color(country.sky.low), white = new THREE.Color('#ffffff'), shade = new THREE.Color('#7f9fd2'), wood = new THREE.Color('#3c5a5c'), n = new V(), c = new THREE.Color();
  [[352, 118, 0.3, 5], [322, 84, 0.17, 21], [292, 50, 0.05, 40]].forEach(([R, tall, haze, seed]) => {
    const wide = plain.on ? 170 : 340, up = plain.on ? 10 : 20, pos = [], idx = [], col = [], arc = 3.5;
    for (let i = 0; i <= wide; i++) {
      const a = (i / wide - 0.5) * arc, q = a * 7 + seed; let h = 0; for (let o = 0, f = 0.8, k = 0.6; o < 5; o++, f *= 2.05, k *= 0.46) h += k * (1 - Math.abs(noise3(q * f, seed, o) * 2 - 1)) ** 1.5;
      h = tall * (0.18 + h * 0.82); if (R === 352) { const m = Math.max(0, 1 - Math.abs(a - 0.24 + (a > 0.24 ? -0.012 : 0)) / 0.2); h = Math.max(h * (1 - m * 0.5), 176 * m ** 1.25 * (0.94 + noise3(a * 60, 1, 1) * 0.1)); }        // the tall one, with a crooked top
      for (let j = 0; j <= up; j++) { const v = j / up, rib = noise3(q * 2.6 + v * 1.4, v * 2.2, seed) * 0.6 + (1 - Math.abs(noise3(q * 6 - v * 2, v * 4, seed + 4) * 2 - 1)) * 0.4, r = R - (1 - v) * h * 0.5 - (rib - 0.4) * h * 0.34 * (1 - v * 0.75); pos.push(Math.sin(a) * r, h * v ** 1.12 * 1 - 46 * (1 - v), -Math.cos(a) * r); if (i < wide && j < up) { const k = i * (up + 1) + j; idx.push(k, k + up + 1, k + 1, k + 1, k + up + 1, k + up + 2); } }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); const N = geo.attributes.normal;
    for (let i = 0; i < N.count; i++) {
      n.fromBufferAttribute(N, i); const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], f = noise3(x * 0.12, y * 0.16, z * 0.12), lit = smooth(-0.35, 0.65, n.x * -0.8 + n.y * 0.45 + n.z * 0.25), snow = smooth(0.36, 0.56, n.y + (f - 0.5) * 0.7 + smooth(10, 90, y) * 0.16);
      c.copy(base).multiplyScalar(mix(0.6, 1.12, lit)); if (y < 14) c.lerp(wood, (1 - smooth(-6, 14, y + f * 14)) * 0.8 * (1 - snow * 0.4)); c.lerp(shade.clone().lerp(white, lit), snow * smooth(-14, 12, y + f * 12)); c.lerp(low, mix(haze, 1, smooth(16, -34, y))); col.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })));
  });
  return g;
}
// The day turns to golden evening on the way down.
export class Dusk {
  constructor(trip) {
    const { sky, dusk } = trip.country, C = (h) => new THREE.Color(h), dome = trip.sky.children[0].material.uniforms, peaks = []; trip.sky.traverse((o) => { if (o.material?.isMeshBasicMaterial) peaks.push(o.material); });
    Object.assign(this, { trip, dusk, dome, peaks, from: { top: C(sky.top), low: C(sky.low), sun: C(sky.sun) }, to: { top: C(dusk.top), low: C(dusk.low), sun: C(dusk.sun) }, k: -1 });
  }
  move() {
    const t = this.trip, k = smooth(this.dusk.from, this.dusk.to, t.d / t.total); if (Math.abs(k - this.k) < 0.002) return; this.k = k; const a = this.from, b = this.to;
    this.dome.uTop.value.copy(a.top).lerp(b.top, k); this.dome.uLow.value.copy(a.low).lerp(b.low, k); this.dome.uSun.value.copy(a.sun).lerp(b.sun, k); t.scene.fog.color.copy(a.low).lerp(b.low, k); t.sun.color.copy(a.sun).lerp(b.sun, k); t.sun.intensity = mix(3.3, 2.9, k);
    const now = t.scene.fog.color; for (const m of this.peaks) m.color.setRGB(now.r / a.low.r, now.g / a.low.g, now.b / a.low.b);        // the feet of the mountains must fade into the same haze as everything else
  }
}

// --- riding ------------------------------------------------------------------------------------------------
const snowboard = (i) => { const c = PLAYER_COLORS[i]; return bake(group(P('box', c.main, [0.52, 0.09, 1.9], [0, 0, 0]), both((k) => [P('ball', c.main, [0.26, 0.05, 0.34], [0, 0.05, k * 0.98], [-k * 0.35, 0, 0]), P('box', '#26324c', [0.5, 0.1, 0.3], [0, 0.09, k * 0.52]), P('ball', '#ffffff', [0.17, 0.02, 0.2], [0, -0.05, k * 0.52])]), P('box', '#ffffff', [0.53, 0.1, 0.16], [0, 0, 0]), P('ball', c.wing[0], [0.2, 0.02, 0.2], [0, -0.05, 0])), 'paint'); };
const LINE = 64, STEP = 0.5, SIZE = 1.12;
const cut = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
export class Riders {
  constructor(trip) {
    this.trip = trip; const n = trip.players.length;
    trip.players.forEach((p) => { p.board = snowboard(p.i); p.fig.lean.add(p.board); p.ride = 1; p.tuck = 0; p.squash = 0; p.wasUp = false; });
    // The lines their boards cut in the snow: a dark groove with a bright edge, that stays behind on the mountain.
    const g = new THREE.BufferGeometry(), idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * LINE * 9), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * LINE * 12), 4));
    for (let q = 0; q < n; q++) for (let i = 0; i < LINE - 1; i++) { const a = (q * LINE + i) * 3; for (const k of [0, 1]) idx.push(a + k, a + k + 1, a + k + 3, a + k + 1, a + k + 4, a + k + 3); }
    g.setIndex(idx); this.lines = new THREE.Mesh(g, cut); this.lines.frustumCulled = false; this.lines.layers.set(1); trip.track.add(this.lines); this.pts = trip.players.map(() => []);
  }
  move(p, c, dt, snow) {
    const { hill } = this.trip, f = p.fig, ease = (t) => 1 - Math.exp(-dt / t), at = this.trip.d + p.ahead, up = p.air > 0.05;
    p.ride += ((snow ? 1 : 0) - p.ride) * ease(snow ? 0.08 : 0.16); p.tuck += ((snow && c.seen ? Math.max(c.crouch ?? 0, c.duck > 0 ? 0.5 : 0) : 0) - p.tuck) * ease(0.09);
    if (snow && !up && p.wasUp) p.squash = 1; p.wasUp = up || !snow; p.squash *= Math.exp(-dt / 0.2);
    // Sideways on the board: feet apart, knees bent, and the head and wings facing forward.
    const w = p.ride, low = Math.min(1, p.tuck + p.squash * 0.45), thigh = 0.42 + low * 0.85 + (up ? 0.25 : 0), knee = -(0.75 + low * 1.45 + (up ? 0.35 : 0)), lean = 0.14 + low * 0.62, turn = 0.8 * w;
    f.torso.rotation.x = mix(f.torso.rotation.x, -lean, w); f.torso.rotation.y = turn; f.head.rotation.y = -turn; f.head.rotation.x = mix(f.head.rotation.x, lean * 0.7, w);
    f.legs.forEach((leg) => { leg.rotation.z = leg.userData.k * 0.44 * w; if (w > 0.02) { leg.rotation.x = mix(leg.rotation.x, thigh, w); leg.userData.knee.rotation.x = mix(leg.userData.knee.rotation.x, knee, w); } });
    const down = 0.98 * Math.cos(lean) + 0.9 * (0.46 * Math.cos(thigh) + 0.55 * Math.cos(thigh + knee)) + 0.03, back = 0.98 * Math.sin(lean) + 0.9 * (-0.46 * Math.sin(thigh) - 0.55 * Math.sin(thigh + knee)) * 0.7, tail = -f.torso.rotation.x;
    f.lean.rotation.z *= 1 - w; p.board.position.set(0, mix(-1.96 * Math.cos(tail), -down, w), mix(1.96 * Math.sin(tail), back, w)); p.board.rotation.set(mix(-tail, 0, w), mix(0.35, -p.roll * 0.55, w), -p.roll * 0.28 * w);
    if (w > 0.02) {        // stand the figure on the snow: the board stays under `p`, and the body leans in over it
      const bank = -p.roll * 0.34 + Math.atan(hill.wallSlope(p.x, at)) * (up ? 0.3 : 0.75), h = (down + 0.05) * SIZE, y = p.y - 1.55; f.g.rotation.z = mix(f.g.rotation.z, bank + f.g.rotation.z * 0.6, w); f.g.position.x = mix(p.x, p.x - h * Math.sin(bank), w); f.g.position.y = mix(p.y, y + 0.05 + h * Math.cos(bank), w);
    }
    if (snow && !up && this.trip.state === 'play' && this.trip.v > 5) {        // snow flies off the edge that is carving
      const hard = Math.abs(p.roll); if (Math.random() < dt * (12 + hard * 60)) this.trip.puff(p.x - Math.sign(p.roll) * 0.35, p.y - 1.4, 0.8 - p.ahead, hard > 0.3 ? '#ffffff' : '#e8f1ff', { n: hard > 0.3 ? 3 : 1, size: 0.5 + hard * 0.55, push: 0.7 + hard * 2.2, rise: 0.8 + hard * 2.6, life: 0.7, alpha: 0.5, lift: -4 });
      if (hard > 0.55 && Math.random() < dt * 9) this.trip.burst(p.x, p.y - 1.4, 0.8 - p.ahead, ['#ffffff', '#cfe6ff'], 2, 2.4);
    }
    const line = this.pts[p.i], D = at - 0.9, end = line[0]; if (!end || Math.abs(D - end.D) > STEP) { line.unshift({ D, x: p.x, y: hill.way(D) + hill.wall(p.x, D) + 0.05, a: snow && !up && !hill.jumpAt(D) ? 0.75 : 0, w: 0.2 + Math.abs(p.roll) * 0.16 }); if (line.length > LINE) line.pop(); this.fresh = true; }

  }
  // What a pretend player would do: hop over logs, bend under trunks, and steer for coins but round the trees.
  wants(p) {
    const t = this.trip, at = t.d + p.ahead, soon = (e, far) => e.D - at < far && e.D - at > -1; if (t.jumpSoon(p)) return 'jump';
    const low = t.live.some((e) => e.kind === 'beam' && soon(e, Math.max(9, t.v * 0.8))), wall = t.live.filter((e) => e.kind === 'block' && soon(e, 26) && Math.abs(e.x - p.x) < e.w / 2 + 1.3).sort((a, b) => a.D - b.D)[0], coin = t.live.find((e) => e.kind === 'coin' && e.owner === p.i && !e.gone && e.D - at > 2 && e.D - at < 26);
    const dx = wall ? (Math.sign(p.x - wall.x) || 1) * (Math.abs(p.x) > 6 && Math.sign(p.x) === Math.sign(p.x - wall.x) ? -9 : 9) : (coin ? coin.x : p.home) - p.x - p.vx * 0.25; return { crouch: low ? 1 : t.d % 90 < 26 ? 0.8 : 0, turn: dx > 0.9 ? 'right' : dx < -0.9 ? 'left' : null };
  }
  draw() {
    if (!this.fresh) return; this.fresh = false; const { position: P3, color: C4 } = this.lines.geometry.attributes;
    this.pts.forEach((line, q) => { for (let i = 0; i < LINE; i++) { const p = line[Math.min(i, line.length - 1)], fade = p && i < line.length ? p.a * (1 - i / LINE) : 0; for (let k = 0; k < 3; k++) { const at = (q * LINE + i) * 3 + k; if (p) P3.setXYZ(at, p.x + (k - 1) * p.w, p.y, -p.D); if (k === 1) C4.setXYZW(at, 0.2, 0.34, 0.62, fade); else C4.setXYZW(at, 0.62, 0.76, 0.98, fade * 0.35); } } }); P3.needsUpdate = C4.needsUpdate = true;
  }
}

// --- animals --------------------------------------------------------------------------------------------------
const eyes = (y, z, w, s = 0.05) => both((k) => P('ball', '#17202e', s, [k * w, y, z]));
Object.assign(ANIMALS, {
  ibex() {
    const f = '#8d735c', d = '#5f4a3b', l = '#cbb79d', horn = '#4a3d36';
    const horns = both((k) => Array.from({ length: 8 }, (_, i) => { const a = i * 0.27; return P('box', i % 2 ? '#6a584c' : horn, [0.2 - i * 0.013, 0.32, 0.24 - i * 0.014], [k * (0.15 + i * 0.05), 3.1 + Math.sin(a) * 1.45, 1.02 - (1 - Math.cos(a)) * 1.5], [-a, 0, -k * 0.12]); }));
    const head = bake(group(P('taper', f, [0.26, 1, 0.3], [0, 2.3, 0.9], [0.55, 0, 0]), P('ball', f, [0.26, 0.27, 0.46], [0, 2.88, 1.3]), P('ball', l, [0.18, 0.16, 0.2], [0, 2.78, 1.66]), P('ball', '#2a211d', [0.09, 0.07, 0.06], [0, 2.84, 1.84]), P('cone', d, [0.1, 0.45, 0.1], [0, 2.45, 1.5], [3.14, 0, 0]), eyes(2.98, 1.44, 0.22, 0.06), both((k) => P('ball', f, [0.2, 0.09, 0.1], [k * 0.36, 2.96, 1.05], [0, 0, k * 0.3])), horns));
    const body = group(bake(group(P('ball', f, [0.58, 0.62, 1.08], [0, 1.75, 0]), P('ball', l, [0.46, 0.4, 0.85], [0, 1.45, 0]), P('ball', d, [0.12, 0.2, 0.12], [0, 2, -1.05]), [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([k, e]) => [P('box', f, [0.22, 0.75, 0.26], [k * 0.3, 1.1, e * 0.62]), P('box', d, [0.16, 0.75, 0.18], [k * 0.3, 0.42, e * 0.62])]))), bake(group(P('rock', '#77727c', [1.8, 0.75, 1.9], [0, -0.35, 0]), P('ball', SNOW, [1.2, 0.16, 1.2], [0.2, 0.28, -0.2])), 'rock'), head);
    return { body, move: (t) => { head.rotation.x = Math.sin(t * 1.3) * 0.05; head.rotation.y = Math.sin(t * 0.8) * 0.14; } };
  },
  marmot() {
    const f = '#a97f52', d = '#6b4e35', l = '#dcc299', arm = bake(group(P('ball', d, [0.1, 0.32, 0.1], [0, 0.26, 0]))); arm.position.set(-0.36, 1.25, 0.16);
    const inner = group(bake(group(P('ball', f, [0.52, 0.78, 0.48], [0, 0.78, 0]), P('ball', l, [0.36, 0.56, 0.2], [0, 0.72, 0.34]), P('ball', f, [0.38, 0.34, 0.4], [0, 1.68, 0.08]), P('ball', d, [0.34, 0.16, 0.34], [0, 1.9, 0.02]), P('ball', l, [0.22, 0.16, 0.16], [0, 1.58, 0.42]), P('ball', '#231a16', [0.08, 0.06, 0.05], [0, 1.66, 0.57]), P('box', '#fffbe9', [0.12, 0.13, 0.04], [0, 1.45, 0.52]), eyes(1.78, 0.4, 0.19, 0.055), both((k) => [P('ball', d, [0.1, 0.1, 0.06], [k * 0.32, 1.9, 0.02]), P('ball', d, [0.16, 0.1, 0.3], [k * 0.26, 0.08, 0.3])]), P('ball', d, [0.1, 0.3, 0.1], [0.36, 1.2, 0.25], [-0.6, 0, 0]), P('ball', d, [0.18, 0.14, 0.5], [0, 0.2, -0.6]))), arm);
    return { body: group(inner, bake(group(P('ball', SNOW, [1.2, 0.3, 1.1], [0, -0.05, 0])), 'snow')), move: (t) => { arm.rotation.z = 0.7 + Math.sin(t * 7) * 0.45; inner.position.y = Math.abs(Math.sin(t * 2.4)) * 0.12; } };
  },
  eagle() {
    const f = '#7a5230', d = '#4c3220', gold = '#d29a44', wing = both((k) => { const g = bake(group(P('box', f, [1.3, 0.08, 0.95], [k * 0.65, 0, 0]), P('box', d, [1, 0.07, 0.75], [k * 1.7, 0, -0.08]), [0, 1, 2, 3].map((i) => P('box', d, [0.85, 0.05, 0.15], [k * 2.45, 0, 0.2 - i * 0.2], [0, k * (0.1 + i * 0.13), 0])), P('box', gold, [1.3, 0.09, 0.2], [k * 0.65, 0.02, 0.4]))); g.position.y = 0.12; g.userData.k = k; return g; });
    return { body: group(bake(group(P('ball', f, [0.42, 0.4, 0.9], [0, 0, 0]), P('ball', gold, [0.3, 0.3, 0.36], [0, 0.18, 0.78]), P('cone', '#ffc62e', [0.11, 0.3, 0.11], [0, 0.14, 1.18], [1.9, 0, 0]), P('ball', '#3a3230', [0.06, 0.06, 0.1], [0, 0.08, 1.32]), eyes(0.27, 1, 0.19, 0.05), P('box', f, [0.7, 0.06, 0.75], [0, 0, -1.05]), P('box', '#f0e2c4', [0.72, 0.07, 0.2], [0, 0, -0.95]), P('box', d, [0.8, 0.07, 0.25], [0, 0, -1.42]))), wing), move: (t) => wing.forEach((w) => { w.rotation.z = w.userData.k * (0.12 + Math.sin(t * 2.6) * 0.24); }) };
  },
  snowhare() {
    const f = '#ffffff', d = '#d6e2f2', inner = bake(group(P('ball', f, [0.5, 0.55, 0.75], [0, 0.65, -0.1]), P('ball', d, [0.36, 0.4, 0.42], [0, 0.5, -0.45]), P('ball', f, [0.36, 0.34, 0.4], [0, 1.28, 0.5]), P('ball', '#e88f9c', [0.06, 0.05, 0.04], [0, 1.27, 0.9]), eyes(1.38, 0.76, 0.24, 0.075), both((k) => [P('ball', f, [0.11, 0.55, 0.14], [k * 0.17, 1.95, 0.35], [-0.2, 0, -k * 0.14]), P('ball', '#f2b9c2', [0.05, 0.36, 0.06], [k * 0.17, 1.92, 0.46], [-0.2, 0, -k * 0.14]), P('ball', '#2a2a33', [0.09, 0.14, 0.12], [k * 0.24, 2.42, 0.24]), P('ball', d, [0.18, 0.12, 0.4], [k * 0.28, 0.1, 0.15]), P('ball', d, [0.12, 0.3, 0.13], [k * 0.16, 0.45, 0.48])]), P('ball', f, 0.22, [0, 0.72, -0.85]))), body = group(inner);
    return { body, move: (t) => { inner.position.y = Math.abs(Math.sin(t * 4)) * 0.45; inner.rotation.x = Math.cos(t * 4) * Math.sign(Math.sin(t * 4)) * -0.12; } };
  },
  stbernard() {
    const w = '#fbf5ec', b = '#b0622f', d = '#5a3322', legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([k, e]) => { const g = bake(group(P('box', w, [0.27, 0.85, 0.3], [0, -0.4, 0]), P('ball', w, [0.2, 0.12, 0.26], [0, -0.82, 0.08]))); g.position.set(k * 0.34, 0.95, e * 0.68); g.userData.k = k * e; return g; });
    const tail = bake(group(P('ball', b, [0.14, 0.14, 0.45], [0, 0.1, -0.4], [0.5, 0, 0]), P('ball', w, [0.12, 0.12, 0.2], [0, 0.34, -0.78]))); tail.position.set(0, 1.55, -1.05);
    const head = bake(group(P('ball', b, [0.48, 0.46, 0.46], [0, 0, 0]), P('ball', w, [0.16, 0.42, 0.3], [0, 0.12, 0.22]), P('ball', w, [0.34, 0.27, 0.32], [0, -0.14, 0.42]), P('ball', '#1c1614', [0.13, 0.1, 0.09], [0, -0.02, 0.74]), P('ball', '#ff8f9c', [0.13, 0.24, 0.05], [0.04, -0.42, 0.6]), eyes(0.13, 0.41, 0.2, 0.065), both((k) => P('ball', d, [0.14, 0.34, 0.22], [k * 0.47, -0.06, -0.02], [0, 0, k * 0.25])))); head.position.set(0, 2.12, 1.18);
    return { body: group(bake(group(P('ball', w, [0.58, 0.58, 1.15], [0, 1.4, 0]), P('ball', b, [0.6, 0.45, 0.75], [0, 1.62, -0.3]), P('ball', w, [0.46, 0.55, 0.5], [0, 1.6, 0.8]), P('box', RED, [0.9, 0.15, 0.5], [0, 1.74, 0.98], [0.5, 0, 0]))), bake(group(P('cyl', '#a5703f', [0.21, 0.5, 0.21], [0, 1.24, 1.42], [0, 0, 1.571]), both((k) => P('cyl', '#ffc62e', [0.225, 0.07, 0.225], [k * 0.15, 1.24, 1.42], [0, 0, 1.571]))), 'wood'), legs, head, tail), move: (t) => { legs.forEach((q) => { q.rotation.x = Math.sin(t * 11) * 0.7 * q.userData.k; }); head.rotation.x = Math.sin(t * 11) * 0.06; tail.rotation.y = Math.sin(t * 9) * 0.5; } };
  },
});
