// New York from above: roofs to run on, things in the way, swinging cranes, and the skyscraper you dive down.
// Importing this file adds them to PLACES (see places.js). Where the roofs and gaps are is worked out in plunge.js.
import * as THREE from 'three';
import { P, group, bake } from './models.js';
import { PLACES, LOOKS, LONG, Pile, once, standard, stretch, drawn, speckle, tower, car, tank, plant, seeded } from './places.js';

const pick = (r, a) => a[Math.floor(r() * a.length)], both = (fn) => [fn(-1), fn(1)].flat();
const ink = (c, w, x, y, a, b) => { c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(a, b); c.stroke(); };

// --- what roofs are covered with. Each picture is laid once over the whole roof, unless it repeats.
const cover = (paint, w = 512, h = 1024) => () => standard({ map: drawn(w, h, paint), roughness: 0.92 });
Object.assign(LOOKS, {
  tar: cover((g, w, h) => { g.fillStyle = '#8d8a86'; g.fillRect(0, 0, w, h); speckle(g, w, h, 22000, ['rgb(255 255 255 / .1)', 'rgb(0 0 0 / .12)', 'rgb(0 0 0 / .06)']); g.strokeStyle = 'rgb(40 38 40 / .4)'; for (let y = 0; y < h; y += 128) ink(g, 4, 0, y, w, y); for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? 'rgb(60 58 60 / .16)' : 'rgb(255 255 255 / .12)'; g.fillRect((i * 157) % (w - 120), (i * 263) % (h - 130), 70 + i * 9, 60 + i * 8); } }),
  planks: cover((g, w, h) => { for (let y = 0, i = 0; y < h; y += 32, i++) { g.fillStyle = ['#b5835a', '#a87750', '#bd8d63', '#9f6f49'][(i * 7) % 4]; g.fillRect(0, y, w, 32); g.fillStyle = 'rgb(50 28 14 / .5)'; g.fillRect(0, y, w, 3); g.fillRect((i * 211) % w, y, 3, 32); } speckle(g, w, h, 9000, ['rgb(60 30 10 / .16)', 'rgb(255 230 200 / .1)']); }),
  lawn: cover((g, w, h) => { g.fillStyle = '#6fae4a'; g.fillRect(0, 0, w, h); speckle(g, w, h, 40000, ['rgb(30 80 20 / .3)', 'rgb(190 230 110 / .25)', 'rgb(60 120 40 / .3)']); g.fillStyle = '#d8c9a8'; g.fillRect(w * 0.42, 0, w * 0.16, h); speckle(g, w, h, 6000, ['rgb(90 70 40 / .16)']); }),
  court: cover((g, w, h) => {
    g.fillStyle = '#2f7fb5'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9713f'; g.fillRect(50, 50, w - 100, h - 100); g.fillStyle = '#2f7fb5'; for (const y of [50, h - 300]) g.fillRect(w / 2 - 85, y, 170, 250); speckle(g, w, h, 16000, ['rgb(255 255 255 / .07)', 'rgb(0 0 0 / .08)']);
    g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.strokeRect(50, 50, w - 100, h - 100); ink(g, 7, 50, h / 2, w - 50, h / 2); for (const y of [50, h - 300]) g.strokeRect(w / 2 - 85, y, 170, 250); for (const y of [300, h / 2, h - 300]) { g.beginPath(); g.arc(w / 2, y, 80, 0, 7); g.stroke(); }
  }),
  helipad: cover((g, w, h) => { g.fillStyle = '#5a5f69'; g.fillRect(0, 0, w, h); speckle(g, w, h, 16000, ['rgb(255 255 255 / .07)', 'rgb(0 0 0 / .1)']); g.strokeStyle = '#ffc62e'; g.lineWidth = 16; g.beginPath(); g.arc(w / 2, h / 2, 175, 0, 7); g.stroke(); g.strokeStyle = '#ffffff'; ink(g, 34, w / 2 - 62, h / 2 - 95, w / 2 - 62, h / 2 + 95); ink(g, 34, w / 2 + 62, h / 2 - 95, w / 2 + 62, h / 2 + 95); ink(g, 34, w / 2 - 62, h / 2, w / 2 + 62, h / 2); }, 512, 512),
  hazard: cover((g, w, h) => { g.fillStyle = '#ffc62e'; g.fillRect(0, 0, w, h); g.fillStyle = '#23262e'; for (let x = -h; x < w; x += 64) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 32, h); g.lineTo(x + 32 + h, 0); g.lineTo(x + h, 0); g.fill(); } }, 256, 64),
  arrows: () => standard({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, map: drawn(256, 256, (g, w) => { g.clearRect(0, 0, w, w); g.strokeStyle = 'rgb(255 255 255 / .9)'; g.lineJoin = 'miter'; for (const y of [120, 220]) { g.lineWidth = 34; g.beginPath(); g.moveTo(40, y); g.lineTo(w / 2, y - 80); g.lineTo(w - 40, y); g.stroke(); } }) }),
});

// --- things on the roofs -------------------------------------------------------------
const thing = (name, make, kind = 'paint') => once('roof:' + name, () => bake(group(make()), kind)).clone();
const THINGS = {
  ac: () => [P('box', '#cfd4d8', [2.3, 1.2, 2.3], [0, 0.72, 0]), P('box', '#8d959d', [2.4, 0.14, 2.4], [0, 0.1, 0]), P('cyl', '#59626c', [0.85, 0.12, 0.85], [0, 1.36, 0]), P('cyl', '#2c333b', [0.72, 0.14, 0.72], [0, 1.38, 0]), [0, 1, 2, 3].map((i) => P('box', '#aab2ba', [1.36, 0.05, 0.24], [0, 1.46, 0], [0.2, i * 0.785, 0])), both((k) => [0, 1, 2, 3].map((i) => P('box', '#7e8790', [1.8, 0.09, 0.06], [0, 0.4 + i * 0.22, k * 1.17])))],
  vent: () => [P('cyl', '#b9c0c6', [0.62, 1.3, 0.62], [0, 0.65, 0]), P('ball', '#d5dade', [0.98, 0.55, 0.98], [0, 1.5, 0]), P('cyl', '#7e8790', [0.7, 0.12, 0.7], [0, 1.2, 0]), P('box', '#8d959d', [1.7, 0.2, 1.7], [0, 0.1, 0]), [0, 1, 2, 3, 4, 5].map((i) => P('box', '#98a1a9', [0.07, 0.5, 0.3], [Math.cos(i * 1.047) * 0.86, 1.45, Math.sin(i * 1.047) * 0.86], [0, -i * 1.047, 0]))],
  skylight: () => [P('box', '#e4e7ea', [2.6, 0.5, 2.6], [0, 0.25, 0]), both((k) => P('box', '#8fd0ea', [1.5, 0.12, 2.3], [k * 0.6, 0.86, 0], [0, 0, -k * 0.55])), P('box', '#e4e7ea', [0.16, 0.16, 2.5], [0, 1.24, 0])],
  pipe: () => [P('cyl', '#c7772f', [0.34, 17, 0.34], [0, 0.62, 0], [0, 0, 1.571]), P('cyl', '#9aa3ab', [0.2, 17, 0.2], [0, 0.3, 0.55], [0, 0, 1.571]), [-7, -3.5, 0, 3.5, 7].map((x) => [P('box', '#5d656e', [0.3, 0.6, 1.2], [x, 0.2, 0.15]), P('cyl', '#e08a3c', [0.42, 0.24, 0.42], [x + 1.7, 0.62, 0], [0, 0, 1.571])])],
  antenna: () => [P('cyl', '#9aa3ab', [0.07, 5.5, 0.07], [0, 2.75, 0]), [0, 1, 2].map((i) => P('box', '#9aa3ab', [1.7 - i * 0.4, 0.06, 0.06], [0, 3.6 + i * 0.7, 0])), P('ball', '#ff4a3a', 0.16, [0, 5.55, 0])],
  dish: () => [P('cyl', '#9aa3ab', [0.09, 1.3, 0.09], [0, 0.65, 0]), P('ball', '#eceff1', [0.95, 0.95, 0.25], [0, 1.6, 0.1], [-0.6, 0, 0]), P('cyl', '#59626c', [0.04, 0.9, 0.04], [0, 1.9, 0.5], [1, 0, 0])],
  hut: () => [P('box', '#b5654a', [3, 3, 3.4], [0, 1.5, 0]), P('box', '#8a4a36', [3.4, 0.24, 3.8], [0, 3.05, 0]), P('box', '#3f7f6a', [0.1, 2.1, 1.1], [-1.5, 1.05, 0]), P('box', '#3f7f6a', [0.1, 2.1, 1.1], [1.5, 1.05, 0])],
  hoop: () => [P('cyl', '#59626c', [0.12, 3.6, 0.12], [0, 1.8, 0.4]), P('box', '#ffffff', [2, 1.3, 0.1], [0, 3.6, 0]), P('box', '#e2483d', [0.7, 0.5, 0.12], [0, 3.45, 0.02]), Array.from({ length: 10 }, (_, i) => P('box', '#ff7a2a', [0.24, 0.07, 0.07], [Math.cos(i * 0.628) * 0.36, 3.05, 0.42 + Math.sin(i * 0.628) * 0.36], [0, -i * 0.628 + 1.571, 0]))],
  planter: () => [P('box', '#8a5b3c', [1.2, 0.7, 4], [0, 0.35, 0]), [0, 1, 2, 3, 4].map((i) => [P('ball', i % 2 ? '#4f9a45' : '#63b04f', [0.62, 0.55, 0.55], [0, 0.95, -1.5 + i * 0.75]), P('ball', ['#ff6f91', '#ffd23f', '#ff8a3a', '#d58cff', '#ffffff'][i], 0.16, [0.2 - (i % 2) * 0.5, 1.4, -1.5 + i * 0.75])])],
  laundry: () => [both((k) => P('cyl', '#8d959d', [0.07, 2.8, 0.07], [0, 1.4, k * 3])), P('box', '#f4f1ea', [0.03, 0.03, 6], [0, 2.7, 0]), ['#ff6f91', '#ffffff', '#3f8fe8', '#ffd23f', '#7bd14a'].map((c, i) => P('box', c, [0.06, 1.1 + (i % 2) * 0.4, 0.8], [0, 2.1 - (i % 2) * 0.2, -2.2 + i * 1.1]))],
};
const put = (o, name, x, y, z, turn = 0, size = 1) => { const m = name === 'tank' ? tank().clone() : thing(name, THINGS[name]); m.position.set(x, y, z); m.rotation.y = turn; m.scale.setScalar(size); o.add(m); return m; };

const COVERS = ['tar', 'court', 'lawn', 'tar', 'planks', 'tar', 'lawn'], WALLS = ['brick', 'deco', 'brown', 'glass', 'brick', 'deco', 'glass'];
// One roof to run along, with the whole building under it and the street in the gap behind it.
function rooftop(e) {
  const p = new Pile(), o = new THREE.Group(), long = e.to - e.from, r = seeded(e.i * 7919 + 77), W = e.last ? 34 : 21, H = e.high, wall = e.last ? 'glass' : WALLS[e.i % WALLS.length], floor = e.last ? 'tar' : COVERS[e.i % COVERS.length], Z = long / 2;
  p.box(wall, 0, 0, 0, W, H, long, { top: 'roof' });
  if (/tar/.test(floor)) p.flat('tar', 0, H + 0.02, 0, W, long, W / 10, long / 20); else if (floor === 'planks') p.flat('planks', 0, H + 0.02, 0, W, long, 1, long / 14); else p.flat(floor, 0, H + 0.02, 0, W, long, 1, 1);
  if (e.last) p.flat('helipad', 0, H + 0.05, Z - 25, 18, 18, 1, 1);
  for (const k of [-1, 1]) p.box('stone', k * (W / 2 - 0.35), H, 0, 0.7, 1, long, { top: 'stone' });        // low walls along the sides only: the ends are open, to jump from
  for (const k of [-1, 1]) p.box('stone', 0, H - 1.1, k * (Z + 0.12), W + 0.5, 0.95, 0.5, { top: 'stone' });
  p.flat('hazard', 0, H + 0.06, -Z + 0.75, W - 1.4, 1.5, (W - 1.4) / 5, 1); p.flat('arrows', -4.2, H + 0.06, -Z + 5, 2.6, 3.4, 1, 1); p.flat('arrows', 4.2, H + 0.06, -Z + 5, 2.6, 3.4, 1, 1); p.flat('arrows', 0, H + 0.06, -Z + 5, 2.6, 3.4, 1, 1);
  o.add(p.done());
  const edge = W / 2 - 1.9, spots = []; for (let z = Z - 5; z > -Z + 5; z -= 9) spots.push(z);
  spots.forEach((z, i) => both((k) => {
    const x = k * edge, n = (i * 3 + (k > 0 ? 1 : 0) + e.i) % 6;
    if (floor === 'lawn') { if (n % 2) put(o, 'planter', x, H, z); else { const t = plant('tree', 3.6, 4.6); t.position.set(x, H, z); t.rotation.y = r() * 3; o.add(t); } }
    else if (floor === 'planks') put(o, n % 3 === 0 ? 'laundry' : 'planter', x, H, z);
    else if (n === 0 && !e.last) put(o, 'tank', x, H, z, 0, 0.95); else if (n === 2) put(o, 'antenna', x, H, z, r()); else if (n === 3) put(o, 'dish', x, H, z, r() * 2 - 1); else if (n === 4 && floor !== 'court') put(o, 'hut', x + k * 0.1, H, z); else if (n === 5) put(o, 'vent', x, H, z);
    return [];
  }));
  if (floor === 'court') for (const k of [-1, 1]) put(o, 'hoop', k * 8.6, H, 0, -k * 1.571);
  if (!e.last) for (let i = 0; i < 4; i++) { const m = car(Math.floor(r() * 5)).clone(); m.position.set(-24 + i * 15 + r() * 6, 0.06, -Z - 3.4 + (i % 2 ? 1.6 : -1.4)); m.rotation.y = i % 2 ? 1.571 : -1.571; o.add(m); }
  else for (const [x, up] of [[-9.5, 0.72], [9.5, 0.5], [-8, 0.27]]) {        // window washers on the face you dive down, waving
    const w = once('washer', () => bake(group(P('box', '#ffb51f', [5, 0.25, 1.5], [0, 0, 0]), P('box', '#e08a2a', [5, 0.12, 0.12], [0, 1.1, -0.7]), both((k) => [P('box', '#59626c', [0.08, 1.2, 0.08], [k * 2.4, 0.6, -0.7]), P('box', '#59626c', [0.05, 34, 0.05], [k * 2.2, 17, 0.4]), P('ball', '#e2a67a', 0.3, [k * 1.1, 1.75, 0]), P('ball', '#ffc62e', [0.36, 0.22, 0.36], [k * 1.1, 1.95, 0]), P('taper', k > 0 ? '#3f8fe8' : '#e2483d', [0.36, 1.1, 0.3], [k * 1.1, 0.9, 0], [Math.PI, 0, 0]), P('box', '#e2a67a', [0.13, 0.8, 0.13], [k * 1.5, 1.8, -0.1], [0, 0, -k * 0.5])]), P('cyl', '#3f8fe8', [0.28, 0.4, 0.28], [0, 0.32, 0.1])), 'paint')).clone();
    w.position.set(x, H * up, -Z - 1); o.add(w);
  }
  return o;
}
// The city on both sides of the roofs, some of it higher than you are.
function heights(r) {
  const p = new Pile(), more = [];
  p.flat('asphalt', 0, 0.04, 0, 190, LONG);
  for (const k of [-1, 1]) for (let q = 0; q < 2; q++) {
    const z = LONG / 4 - q * LONG / 2, tall = r() < 0.22, h = tall ? 112 + r() * 26 : 58 + r() * 34, x = k * (29 + r() * 3);
    tower(p, r, x, z, 16, 18, h, pick(r, ['glass', 'deco', 'brick', 'brown'])); if (!tall && r() < 0.7) { const t = tank().clone(); t.position.set(x + k * 3, h + 0.2, z + 5); more.push(t); }
    tower(p, r, k * (55 + r() * 5), z, 19, 19, 62 + r() ** 1.6 * 92, pick(r, ['glass', 'deco', 'glass'])); tower(p, r, k * (84 + r() * 5), z, 20, 19, 70 + r() * 80, pick(r, ['deco', 'glass']));
  }
  return group(p.done(), more);
}
// A tower crane standing beside the roofs. Its load swings across the way on a long cable.
export const CABLE = 21;
function crane(e) {
  const o = new THREE.Group(), side = e.side, H = e.high, UPTO = 26;
  const still = once(`crane${side}`, () => {
    const y = '#ffb51f', d = '#d98f12', parts = [], X = side * 15.6;
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (let q = 0; q < 3; q++) parts.push(P('box', y, [0.24, 24, 0.24], [X + a * 0.9, UPTO - 12 - q * 24, b * 0.9]));
    for (let q = 0; q < 16; q++) for (const b of [-1, 1]) parts.push(P('box', d, [0.14, 3.2, 0.14], [X, UPTO - 2 - q * 2.6, b * 0.9], [0, 0, (q % 2 ? 1 : -1) * 0.62]));
    const x0 = X + side * 11, x1 = -side * 11, mid = (x0 + x1) / 2, wide = Math.abs(x0 - x1); for (const [yy, zz] of [[0, -0.7], [0, 0.7], [1.5, 0]]) parts.push(P('box', y, [wide, 0.2, 0.2], [mid, CABLE + 1.6 + yy, zz]));
    for (let q = 0; q < 15; q++) for (const b of [-1, 1]) parts.push(P('box', d, [0.12, 2.2, 0.12], [x1 - (x1 - x0) * (q + 0.5) / 15, CABLE + 2.3, b * 0.35], [b * 0.42, 0, (q % 2 ? 1 : -1) * 0.7]));
    parts.push(P('box', '#6c737c', [3.4, 2.6, 2.2], [X + side * 9, CABLE + 0.6, 0]), P('box', '#ffffff', [2, 2.2, 2], [X - side * 1.4, CABLE + 0.2, 1.4]), P('box', '#8fd0ea', [1.7, 1.1, 0.1], [X - side * 1.4, CABLE + 0.5, 2.44]), P('box', y, [0.2, 6, 0.2], [X, CABLE + 5, 0]), P('ball', '#ff4a3a', 0.3, [X, CABLE + 8.1, 0]), P('box', '#59626c', [1.6, 0.5, 1.4], [0, CABLE + 1.1, 0]));
    return bake(group(parts), 'paint');
  }).clone();
  still.position.y = H; o.add(still);
  const swing = new THREE.Group(); swing.position.y = H + CABLE + 1; swing.add(once('load' + (e.v % 3), () => {
    const y = -CABLE, hook = [P('cyl', '#23262e', [0.07, CABLE - 2.4, 0.07], [0, -(CABLE - 2.4) / 2, 0]), P('ball', '#ffb51f', [0.4, 0.5, 0.3], [0, y + 2.3, 0]), both((k) => P('box', '#23262e', [0.06, 1.5, 0.06], [k * 0.65, y + 1.7, 0], [0, 0, k * 0.95]))];
    const load = [() => [-1, 0, 1].map((i) => [0, 1].map((j) => [P('box', '#d8432f', [3.3, 0.1, 0.5], [0, y + 0.42 + j * 0.62, i * 0.56]), P('box', '#c23a28', [3.3, 0.42, 0.12], [0, y + 0.68 + j * 0.62, i * 0.56]), P('box', '#d8432f', [3.3, 0.1, 0.5], [0, y + 0.92 + j * 0.62, i * 0.56])])),
      () => [P('box', '#c08a55', [2.7, 1.7, 1.9], [0, y + 0.95, 0]), both((k) => [P('box', '#8a5b34', [2.85, 0.24, 0.12], [0, y + 0.95 + k * 0.72, 0.96]), P('box', '#8a5b34', [2.85, 0.24, 0.12], [0, y + 0.95 + k * 0.72, -0.96]), P('box', '#8a5b34', [0.24, 1.7, 0.12], [k * 1.24, y + 0.95, 0.97])]), P('box', '#8a5b34', [0.2, 2.6, 0.1], [0, y + 0.95, 0.96], [0, 0, 1.02])],
      () => [P('ball', '#3b4350', 1.25, [0, y + 0.95, 0]), P('box', '#ffc62e', [2.52, 0.3, 0.4], [0, y + 0.95, 1.05]), P('cyl', '#59626c', [0.3, 0.5, 0.3], [0, y + 2.1, 0])]][e.v % 3]();
    return bake(group(hook, load), 'paint');
  }).clone()); o.add(swing); o.userData.swing = swing; return o;
}

Object.assign(PLACES, {
  rooftop, crane, heights: (e) => stretch('heights', e, heights),
  empire: () => once('empire', () => { const p = new Pile(); tower(p, seeded(9), 0, 0, 24, 24, 172, 'deco'); return p.done(); }).clone(),
});
// Something in the way on a roof: hop over it or go round.
export const BLOCKS = { ac: { w: 2.4, h: 1.5 }, vent: { w: 1.9, h: 1.7 }, skylight: { w: 2.6, h: 1.2 } };
export const block = (style) => thing(style, THINGS[style]);
