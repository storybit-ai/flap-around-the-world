// The big scenery of real places, made from photographs on real shapes: New York blocks and streets, and Hawaiian sea cliffs.
// The pictures are in art/. Buildings and cliffs are laid in stretches of LONG meters that join up end to end.
import * as THREE from 'three';
import { P, group, bake, PROPS, MADE_OF } from './models.js';
import { noise3, mix, smooth, WATER, softDot } from './surfaces.js';

export const LONG = 44;
const loader = new THREE.TextureLoader(), files = new Map();
export function photo(name) {
  if (!files.has(name)) { const t = loader.load(new URL(`../art/${name}.webp`, import.meta.url).href); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; files.set(name, t); }
  return files.get(name);
}
// A picture drawn here instead of photographed.
export function drawn(w, h, paint) { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
export const speckle = (g, w, h, n, tones) => { for (let i = 0; i < n; i++) { g.fillStyle = tones[i % tones.length]; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); } };
const road = () => drawn(512, 1024, (g, w, h) => {
  g.fillStyle = '#4b4f57'; g.fillRect(0, 0, w, h); speckle(g, w, h, 26000, ['rgb(255 255 255 / .06)', 'rgb(0 0 0 / .12)', 'rgb(0 0 0 / .07)']);
  g.fillStyle = 'rgb(0 0 0 / .1)'; for (const x of [0.2, 0.3, 0.7, 0.8, 0.43, 0.57]) g.fillRect(w * x - 13, 0, 26, h);                    // worn by wheels
  g.fillStyle = '#e9b93a'; g.fillRect(w / 2 - 9, 190, 6, h); g.fillRect(w / 2 + 3, 190, 6, h);
  g.fillStyle = '#e8eaee'; for (const x of [0.25, 0.75]) for (let y = 210; y < h; y += 116) g.fillRect(w * x - 3, y, 6, 62);
  for (let x = 18; x < w - 20; x += 40) g.fillRect(x, 40, 22, 96); g.fillRect(0, 158, w, 10);                                          // a crossing at the corner
});
const paving = () => drawn(256, 256, (g, w, h) => { g.fillStyle = '#b4b2ac'; g.fillRect(0, 0, w, h); speckle(g, w, h, 5000, ['rgb(255 255 255 / .1)', 'rgb(0 0 0 / .08)']); g.strokeStyle = 'rgb(60 60 66 / .5)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); g.strokeRect(0, 0, w / 2, h / 2); g.strokeRect(w / 2, h / 2, w / 2, h / 2); });
const falls = () => { const t = drawn(128, 512, (g, w, h) => { g.clearRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const x = w * (0.5 + (Math.random() + Math.random() - 1) * 0.45), y = Math.random() * h, l = 60 + Math.random() * 160; g.fillStyle = `rgb(255 255 255 / ${0.12 + Math.random() * 0.3})`; for (const o of [0, -h]) g.fillRect(x, y + o, 1 + Math.random() * 4, l); } }); return t; };

// How each kind of wall repeats: how many meters one picture covers, and how many windows across and floors up it shows.
const WALLS = { glass: [22, 24, 8, 8], deco: [19, 24, 8, 8], brick: [14, 12, 5, 4], brown: [15, 12.5, 6, 4], shops: [28, 5.4, 6, 1] };
const made = new Map();
export const once = (k, make) => { if (!made.has(k)) made.set(k, make()); return made.get(k); };
export const standard = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
export const LOOKS = {
  glass: () => standard({ map: photo('glass'), roughness: 0.16, metalness: 0.35, envMapIntensity: 1.5 }), deco: () => standard({ map: photo('deco') }), brick: () => standard({ map: photo('brick') }), brown: () => standard({ map: photo('brown') }),
  shops: () => standard({ map: photo('shops'), roughness: 0.6, emissiveMap: photo('shops'), emissive: '#ffffff', emissiveIntensity: 0.16 }),
  roof: () => standard({ color: '#77736e' }), stone: () => standard({ color: '#d8ccb4' }), road: () => standard({ map: once('roadmap', road), roughness: 0.9 }), paving: () => standard({ map: once('pavemap', paving) }), asphalt: () => standard({ color: '#4b4f57' }),
  cliff: () => {        // never quite lost in the haze, and it dissolves into view far away instead of popping up
    const m = standard({ map: photo('cliff'), roughness: 0.95, vertexColors: true, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'if (vFogDepth > 190. + 62. * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453)) discard;\n#include <map_fragment>').replace('#include <fog_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vFogDepth) * .62);'); };
    return m;
  },
  falls: () => { const m = new THREE.MeshStandardMaterial({ map: falls(), transparent: true, depthWrite: false, side: THREE.DoubleSide, emissive: '#dff4ff', emissiveIntensity: 0.25 }); return m; },
};
export const look = (k) => once('look:' + k, LOOKS[k]);
const leafy = (name) => once('leaf:' + name, () => standard({ map: photo(name), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.9, emissiveMap: photo(name), emissive: '#ffffff', emissiveIntensity: 0.12 }));

// Collects boxes and flat pieces, then makes one mesh for each kind of surface.
export class Pile {
  constructor() { this.by = {}; }
  quad(kind, a, b, c, d, n, uv) { const q = (this.by[kind] ??= { pos: [], nor: [], uv: [] }); for (const [p, t] of [[a, 0], [b, 1], [c, 2], [a, 0], [c, 2], [d, 3]]) { q.pos.push(...p); q.nor.push(...n); q.uv.push(...uv[t]); } }
  // A building's four walls and roof. Whole windows only, so none is cut in half at a corner.
  box(kind, x, y, z, w, h, d, { top = 'roof', slip = 0 } = {}) {
    const [tw, th, cols, rows] = WALLS[kind] ?? [6, 6, 1, 1], X = w / 2, Z = d / 2, u0 = slip / cols, V = WALLS[kind] ? Math.max(1, Math.round(h / th * rows)) / rows : h / th;
    const wall = (a, b, n, long) => { const U = Math.max(1, Math.round(long / tw * cols)) / cols; this.quad(kind, [...a, 0], [...b, 0], [...b, 1], [...a, 1], n, [[u0, 0], [u0 + U, 0], [u0 + U, V], [u0, V]]); };
    const at = (px, pz) => [px, pz], start = this.by[kind]?.pos.length ?? 0;
    wall(at(-X, Z), at(X, Z), [0, 0, 1], w); wall(at(X, Z), at(X, -Z), [1, 0, 0], d); wall(at(X, -Z), at(-X, -Z), [0, 0, -1], w); wall(at(-X, -Z), at(-X, Z), [-1, 0, 0], d);
    const p = this.by[kind].pos; for (let i = start; i < p.length; i += 3) { const px = p[i], pz = p[i + 1], up = p[i + 2]; p[i] = x + px; p[i + 1] = y + up * h; p[i + 2] = z + pz; }
    this.flat(top, x, y + h, z, w, d);
  }
  flat(kind, x, y, z, w, d, U = w / 4, V = d / 4) { const X = w / 2, Z = d / 2; this.quad(kind, [x - X, y, z + Z], [x + X, y, z + Z], [x + X, y, z - Z], [x - X, y, z - Z], [0, 1, 0], [[0, 0], [U, 0], [U, V], [0, V]]); }
  done() {
    return group(Object.entries(this.by).map(([k, q]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q.uv, 2)); const m = new THREE.Mesh(g, look(k)); m.receiveShadow = true; return m; }));
  }
}
// A flat photograph of a plant standing up, twice, crossed. Its foot is at y = 0.
export function plant(name, w, h, sheets = 2) {
  const g = once(`sheet${w}${h}`, () => { const q = new THREE.PlaneGeometry(w, h); q.translate(0, h / 2, 0); const n = q.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0.75, 0.66); return q; });
  return group(Array.from({ length: sheets }, (_, i) => { const m = new THREE.Mesh(g, leafy(name)); m.rotation.y = i * Math.PI / sheets + 0.35; m.castShadow = true; return m; }));
}

const pick = (r, a) => a[Math.floor(r() * a.length)];
export function tower(p, r, x, z, w, d, h, kind) {
  if (kind === 'deco' && h > 34) {        // steps in as it climbs, with a crown and a mast
    const a = h * 0.5, b = h * 0.28, c = h * 0.16; p.box('deco', x, 0, z, w, a, d); p.box('deco', x, a, z, w * 0.76, b, d * 0.76); p.box('deco', x, a + b, z, w * 0.5, c, d * 0.5); p.box('stone', x, a + b + c, z, w * 0.26, 3.4, d * 0.26); p.box('stone', x, a + b + c + 3.4, z, 0.6, h * 0.12, 0.6);
  } else { p.box(kind, x, 0, z, w, h, d, { slip: Math.floor(r() * 4) }); p.box('roof', x + w * 0.12, h, z, w * 0.4, 2.6, d * 0.4); if (kind !== 'glass') p.box('stone', x, h - 0.2, z, w + 0.8, 0.7, d + 0.8); }
}
const cars = [['#ffc62e', '#ffd65c'], ['#ffc62e', '#ffd65c'], ['#c23b34', '#cf5a52'], ['#e9ecef', '#f7f8f9'], ['#31435e', '#425a7d']];
export const car = (i) => once('car' + i, () => { const [a, b] = cars[i], taxi = i < 2; return bake(group(P('box', a, [1.85, 0.62, 4.3], [0, 0.72, 0]), P('box', b, [1.6, 0.6, 2.2], [0, 1.28, -0.15]), P('box', '#1d2a3c', [1.64, 0.42, 2.24], [0, 1.29, -0.15]), P('box', '#1d2a3c', [1.88, 0.14, 4.34], [0, 0.45, 0]), taxi ? P('box', '#ffffff', [0.8, 0.22, 0.3], [0, 1.72, -0.15]) : [], [-1, 1].map((k) => [[1.35, -1.35].map((z) => P('cyl', '#17181c', [0.38, 0.24, 0.38], [k * 0.86, 0.38, z], [0, 0, Math.PI / 2])), P('ball', '#fff6cf', [0.2, 0.13, 0.08], [k * 0.62, 0.8, 2.14]), P('ball', '#d8302a', [0.2, 0.12, 0.08], [k * 0.62, 0.8, -2.14])])), 'paint'); });
const lamp = () => once('lamp', () => bake(group(P('cyl', '#2f3b3a', [0.09, 6, 0.09], [0, 3, 0]), P('box', '#2f3b3a', [1.7, 0.1, 0.12], [0.75, 5.95, 0]), P('ball', '#fff3c4', [0.34, 0.12, 0.2], [1.5, 5.85, 0])), 'paint'));
export const tank = () => once('tank', () => bake(group(P('cyl', '#8a5b3c', [1.3, 2.4, 1.3], [0, 2.6, 0]), P('cone', '#5e4030', [1.5, 1.2, 1.5], [0, 4.4, 0]), [-1, 1].map((k) => [-1, 1].map((q) => P('box', '#4a4038', [0.16, 1.6, 0.16], [k * 0.8, 0.7, q * 0.8])))), 'wood'));

// One block of a street: road, pavements, parked cars, trees, and buildings on both sides. tall: 0 is a neighborhood, 1 is midtown.
function street(r, tall) {
  const p = new Pile(), more = [];
  p.flat('road', 0, 0, 0, 20.4, LONG, 1, 1); p.flat('asphalt', 0, -0.06, LONG / 2 - 4, 150, 8.4);
  for (const k of [-1, 1]) {
    p.box('paving', k * 13.6, -0.3, -4, 6.8, 0.48, LONG - 8, { top: 'paving' });
    let z = LONG / 2 - 8; const end = -LONG / 2;
    while (z - end > 0.5) {
      let w = tall ? 11 + r() * 9 : 8 + r() * 5; if (z - end - w < 7.5) w = z - end; const mid = z - w / 2, x = k * (17 + 7), h = tall ? 34 + r() ** 1.5 * 54 : 13 + r() * 9, kind = tall ? pick(r, ['glass', 'deco', 'glass', 'deco', 'brick']) : pick(r, ['brick', 'brown', 'brick']);
      p.box('shops', x, 0, mid, 14.5, 5.4, w, { slip: Math.floor(r() * 6) });
      const q = new Pile(); tower(q, r, 0, 0, 14, w - 0.2, h, kind);
      for (const [name, s] of Object.entries(q.by)) { const t = (p.by[name] ??= { pos: [], nor: [], uv: [] }); for (let i = 0; i < s.pos.length; i += 3) t.pos.push(s.pos[i] + x, s.pos[i + 1] + 5.4, s.pos[i + 2] + mid); t.nor.push(...s.nor); t.uv.push(...s.uv); }
      if (!tall && r() < 0.6) { const m = tank().clone(); m.position.set(x + k * 1.5, h + 5.6, mid); more.push(m); }
      z -= w;
    }
    for (let q = 0; q < 2; q++) tower(p, r, k * (45 + r() * 5), -LONG / 2 + 10 + q * 21, 18, 17, (tall ? 58 : 30) + r() * 44, pick(r, ['glass', 'deco']));        // the next street over
    for (let q = 0; q < 3; q++) { const m = car(Math.floor(r() * cars.length)).clone(); m.position.set(k * 9.1, 0, 11 - q * 12 - r() * 4); m.rotation.y = k > 0 ? Math.PI : 0; more.push(m); }
    for (let q = 0; q < 3; q++) { const t = plant('tree', 5.2, 6.5); t.position.set(k * 11.8, 0.1, 8 - q * 12.4); t.rotation.y = r() * 3; t.scale.setScalar(0.85 + r() * 0.35); more.push(t); }
    const l = lamp().clone(); l.position.set(k * 10.8, 0.1, 13.4); l.rotation.y = k > 0 ? Math.PI : 0; more.push(l);
  }
  return group(p.done(), more);
}
// The city standing along a river: a sea wall, trees, and towers behind it.
function bank(r) {
  const p = new Pile(), more = [];
  for (const k of [-1, 1]) {
    p.box('paving', k * 92, WATER - 2, 0, 100, 3.4, LONG, { top: 'paving' });
    for (let q = 0; q < 2; q++) { const z = LONG / 4 - q * LONG / 2; tower(p, r, k * (58 + r() * 3), z, 17, 19, 22 + r() * 40, pick(r, ['brick', 'deco', 'glass'])); tower(p, r, k * (84 + r() * 6), z, 20, 19, 48 + r() * 56, pick(r, ['glass', 'deco'])); }
    for (let q = 0; q < 4; q++) { const t = plant('tree', 5.2, 6.5); t.position.set(k * 45.5, 0.6, LONG / 2 - 5 - q * 11); t.rotation.y = r() * 3; more.push(t); }
  }
  return group(p.done(), more);
}
// A stone tower with two pointed arches, and a roadway hung from great curving cables.
function brooklyn() {
  const parts = [], stone = '#b09a80', pale = '#c8b496', steel = '#8b8f98', add = (...a) => parts.push(P(...a));
  for (const k of [-1, 1]) {
    const x = k * 25; for (const q of [-1, 0, 1]) add('box', stone, [2.6, 40, 5], [x + q * 4.6, 18, 0]);
    add('box', pale, [13.6, 5, 5.6], [x, 40, 0]); add('box', stone, [14.6, 1.3, 6.4], [x, 43, 0]); add('box', stone, [12, 2.4, 5], [x, 17, 0]);
    for (const q of [-1, 1]) for (const s of [-1, 1]) add('box', pale, [1.1, 5.4, 5.1], [x + q * 2.3 + s * 0.9, 36.6, 0], [0, 0, s * 0.42]);
  }
  add('box', '#6d6259', [190, 1.3, 8], [0, 17.2, 0]);
  for (const z of [-3.6, 3.6]) {
    const y = (x) => { const a = Math.abs(x); return a < 25 ? 20.5 + (a / 25) ** 2 * 21 : 41.5 - (a - 25) * 0.36; }; let was = null;
    for (let x = -86; x <= 86; x += 4.3) { if (was !== null) { const dy = y(x) - y(was); add('box', steel, [Math.hypot(4.3, dy) + 0.15, 0.4, 0.4], [(x + was) / 2, (y(x) + y(was)) / 2, z], [0, 0, Math.atan2(dy, 4.3)]); } was = x; if (y(x) > 19) add('box', steel, [0.1, y(x) - 17.6, 0.1], [x, (y(x) + 17.6) / 2, z]); }
  }
  return bake(group(parts), 'paint');
}

// --- Hawaii ---------------------------------------------------------------------
// Where the face of the sea cliff is, at a distance along the trip and a height from 0 to 1. Deep folds run down it.
const soft = (q) => Math.sqrt(q * q + 0.03) - 0.17;        // rounded ridges, not knife edges
export function face(D, v, side, base, e) {
  const far = D * 0.011 + side * 40, fold = soft(noise3(D * 0.062, side * 9, 2) * 2 - 1), rib = soft(noise3(D * 0.17, v * 0.6 + side * 5, 7) * 2 - 1), grow = Math.min(smooth(e.start - 10, e.start + 75, D), 1 - smooth(e.stop - 75, e.stop + 10, D)), H = (38 + noise3(far, 3, 1) * 46 - fold * 9) * grow + 1;
  const back = v ** 1.35 * 17 + fold * 13 * mix(0.45, 1, v) - rib * 3.2 + (noise3(D * 0.3, v * 7, side * 3) - 0.5) * 2.2;
  return [side * (base + back + (1 - grow) * 30), v * H - 3, H, fold, rib];
}
function cliffs(e) {
  const o = new THREE.Group();
  for (const [side, base] of [[-1, e.left], [1, e.right]]) {
    if (!base) continue;
    const A = 26, B = 14, pos = [], nor = [], uv = [], col = [], idx = [], a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i <= A; i++) for (let j = 0; j <= B + 1; j++) {
      const z = (0.5 - i / A) * LONG, D = e.D - z, v = Math.min(1, j / B), f = face(D, v, side, base, e), top = j > B;
      pos.push(f[0] + (top ? side * 60 : 0), f[1] + (top ? 5 : 0), z);
      const u = face(D + 0.8, v, side, base, e), w = face(D, v + 0.04, side, base, e); a.set(u[0] - f[0], u[1] - f[1], -0.8); b.set(w[0] - f[0], w[1] - f[1], 0); n.crossVectors(b, a).multiplyScalar(-side).normalize(); if (n.x * side > 0) n.negate(); if (top) n.set(0, 1, 0);
      nor.push(n.x, n.y, n.z); uv.push(D / 30, f[1] / 30 + (top ? 1.6 : 0)); const c = mix(1.4, 0.85, f[3] * 0.75 + (1 - v) * 0.15) * (0.9 + 0.25 * f[4]); col.push(c, c, c);
      if (i < A && j <= B) { const k = i * (B + 2) + j; idx.push(k, k + 1, k + B + 2, k + 1, k + B + 3, k + B + 2); }
    }
    const g = new THREE.BufferGeometry(); for (const [k, l, w] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(l, w)); g.setIndex(idx);
    o.add(new THREE.Mesh(g, look('cliff')));
    // Waterfalls. `pour` is how many on each side in every stretch; `falls` alone is one now and then.
    const many = e.pour ?? (e.falls && Math.sign(e.falls) === side ? 1 : 0);
    for (let q = 0; q < many; q++) {
      const luck = noise3(e.D * 0.37, q * 5 + 3, side * 7 + 20), zo = many > 1 ? ((q + 0.5) / many - 0.5) * LONG + (luck - 0.5) * 9 : (luck - 0.5) * 20 * (e.pour ? 1 : 0), D = e.D - zo, wide = 1.3 + luck ** 2 * 4.6, m = 14, p = [], t = [], ids = [];
      for (let j = 0; j <= m; j++) { const v = j / m, w = wide * mix(1.45, 0.9, v), f = face(D, v, side, base, e), near = Math.min(...[-1, -0.5, 0, 0.5, 1].map((k) => Math.abs(face(D - k * w, v, side, base, e)[0]))) - 1.1; for (const k of [-1, 1]) { p.push(side * near, f[1] + (j === m ? 0.6 : 0), zo + k * w); t.push((k / 2 + 0.5) * Math.max(1, Math.round(wide / 2)), f[1] / 34 + luck); } if (j < m) { const i = j * 2; ids.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ids); g.computeVertexNormals();
      const s = new THREE.Mesh(g, look('falls')); s.onBeforeRender = () => { s.material.map.offset.y = (performance.now() * 0.0007) % 1; }; o.add(s);
      for (let i = 0; i < 3; i++) { const c = new THREE.Sprite(once('mist', () => new THREE.SpriteMaterial({ map: softDot, color: '#f2fbff', transparent: true, depthWrite: false, opacity: 0.42 }))); c.position.set(p[0] - side * (1 + i), 0.5 + i * 1.7, zo + (i - 1) * wide); c.scale.setScalar(wide * 2 + 5 + i * 2); o.add(c); }
    }
  }
  return o;
}

// name: makes one stretch. Each kind of street comes in a few versions that are made once and used again.
export const PLACES = {
  town: (e) => stretch('town', e, (r) => street(r, 0)), avenue: (e) => stretch('avenue', e, (r) => street(r, 1)), bank: (e) => stretch('bank', e, bank), cliffs,
};
export const seeded = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
export const stretch = (name, e, make) => once(name + e.v, () => make(seeded(e.v * 7919 + name.length * 131 + 17))).clone();

Object.assign(PROPS, {
  photopalm: () => plant('palm', 6.6, 10), photojungle: () => plant('jungle', 8.6, 4.6, 3), brooklyn,
  umbrella: (r) => { const c = pick(r, ['#e2483d', '#2f8fd6', '#ffb51f']); return group(P('cyl', '#f4f1ea', [0.06, 2.9, 0.06], [0, 1.45, 0]), P('cone', c, [1.7, 0.75, 1.7], [0, 2.85, 0]), P('cone', '#ffffff', [0.8, 0.4, 0.8], [0, 3.1, 0]), P('box', pick(r, ['#ff8fc0', '#7bd14a', '#31c4d8']), [1, 0.08, 2.2], [1.7, 0.2, 0.3])); },
});
Object.assign(MADE_OF, { umbrella: 'cloth' });
export const WHOLE = new Set(['photopalm', 'photojungle', 'brooklyn']);        // these come ready made, with their own surfaces

// A small tower to steer around, with real windows.
export function cityPillar(r, h) {
  const p = new Pile(), w = r * 1.75; p.box('stone', 0, -2, 0, w + 0.8, 3.2, w + 0.8, { top: 'stone' }); p.box('deco', 0, 1.2, 0, w, h * 0.62, w); p.box('deco', 0, 1.2 + h * 0.62, 0, w * 0.72, h * 0.24, w * 0.72); p.box('stone', 0, 1.2 + h * 0.86, 0, w * 0.4, 1.4, w * 0.4); p.box('stone', 0, 2.6 + h * 0.86, 0, 0.24, 3, 0.24);
  const o = p.done(); o.traverse((m) => { m.castShadow = true; }); return o;
}

// A photograph of the far distance, wrapped around the horizon and faded into the haze.
export function horizon({ name, haze, tall }, low) {
  const R = 335, wide = 96, arc = 3.4, pos = [], uv = [], idx = [];
  for (let i = 0; i <= wide; i++) for (const v of [0, 1]) { const a = (i / wide - 0.5) * arc; pos.push(Math.sin(a) * R, -7 + v * tall, -Math.cos(a) * R); uv.push(i / wide * 3 - 0.5, v); if (i < wide && !v) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const map = photo(name); map.wrapS = THREE.MirroredRepeatWrapping; map.wrapT = THREE.ClampToEdgeWrapping;
  const m = new THREE.MeshBasicMaterial({ map, transparent: true, fog: false, side: THREE.DoubleSide, depthWrite: false });
  m.onBeforeCompile = (s) => { s.uniforms.uLow = { value: new THREE.Color(low) }; s.uniforms.uHaze = { value: haze }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uLow; uniform float uHaze;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb * 1.15, uLow, mix(1., uHaze, smoothstep(0., .4, vMapUv.y)));'); };
  return new THREE.Mesh(g, m);
}
