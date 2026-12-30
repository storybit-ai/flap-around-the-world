// Animals, scenery and obstacles for the North Pole, New York, Egypt and Hawaii.
// Importing this file adds them to the lists in models.js.
import * as THREE from 'three';
import { plain } from './power.js';
import { shared, WATER } from './surfaces.js';
import { P, group, bake as glue, ANIMALS, PROPS, PILLARS, MADE_OF, coinModel } from './models.js';

// What each animal is made of. Anything not listed is furry.
const SKIN = { santa: 'cloth', liberty: 'paint', dolphin: 'paint', turtle: 'paint', whaleshark: 'paint', gecko: 'paint' };
let skin = 'fur';
const bake = (g, kind = skin) => glue(g, kind);
// Something hot enough to glow, like lava or a lamp.
const hot = (shape, rgb, ...rest) => { const m = P(shape, '#ff5a1f', ...rest); m.material = new THREE.MeshStandardMaterial(); m.material.color.setRGB(...rgb); return m; };
const LAVA = [3.4, 0.7, 0.08], EMBER = [4, 1.9, 0.25];

const both = (fn) => [fn(-1), fn(1)].flat();
const eyes = (y, z, w, s = 0.05) => both((k) => P('ball', '#17202e', s, [k * w, y, z]));
const sway = (g, speed, tilt, axis = 'z') => { const inner = bake(g), body = group(inner); return { body, move: (t) => { inner.rotation[axis] = Math.sin(t * speed) * tilt; } }; };
const legs4 = (color, y, w, l, thick = 0.16) => [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([k, e]) => { const g = bake(group(P('box', color, [thick, y, thick], [0, -y / 2, 0]))); g.position.set(k * w, y, e * l); g.userData.k = k * e; return g; });
const walker = (still, legs, speed, reach) => ({ body: group(bake(group(still)), legs), move: (t) => legs.forEach((q) => { q.rotation.x = Math.sin(t * speed) * reach * q.userData.k; }) });
const wings = (color, tip, span, chord, y) => both((k) => { const g = bake(group(P('box', color, [span * 0.6, 0.06, chord], [k * span * 0.3, 0, 0]), P('box', tip, [span * 0.45, 0.05, chord * 0.7], [k * span * 0.78, 0, -chord * 0.1]))); g.position.y = y; g.userData.k = k; return g; });
const flapper = (still, w, speed, reach) => ({ body: group(bake(group(still)), w), move: (t) => w.forEach((q) => { q.rotation.z = q.userData.k * (Math.sin(t * speed) * reach + 0.1); }) });
// Swimmers wag their tails.
const swimmer = (front, tail, z, speed, reach, axis = 'y') => { const t0 = bake(group(tail)); t0.position.z = z; const body = group(bake(group(front)), t0); return { body, move: (t) => { t0.rotation[axis] = Math.sin(t * speed) * reach; } }; };

const xmas = (h, snowy = false) => [P('cyl', '#7a5238', [0.22, 0.9, 0.22], [0, 0.4, 0]), [0, 1, 2].map((i) => P('cone', snowy && i === 2 ? '#ffffff' : ['#1f7a4c', '#2a8f58', '#36a466'][i], [h * (0.42 - i * 0.1), h * 0.44, h * (0.42 - i * 0.1)], [0, 0.8 + h * (0.2 + i * 0.23), 0]))];

const more = {
  polarbear() {
    const f = '#fbfaf4', d = '#e3e4e2';
    const tree = group(xmas(3.4), P('ball', '#ffd21f', 0.24, [0, 3.75, 0]), Array.from({ length: 9 }, (_, i) => P('ball', ['#e2483d', '#ffc62e', '#3f8fe0'][i % 3], 0.13, [Math.cos(i * 2.4) * (1.3 - i * 0.12), 1.1 + i * 0.24, Math.sin(i * 2.4) * (1.3 - i * 0.12)])));
    tree.position.set(1.9, 0, 0.2);
    const arm = bake(group(P('ball', d, [0.5, 0.24, 0.26], [0.45, 0, 0]), P('ball', '#e2483d', 0.17, [0.98, 0.1, 0]))); arm.position.set(0.5, 1.9, 0.1);
    const body = group(bake(group(P('ball', f, [0.8, 1.05, 0.7], [0, 1.15, 0]), P('ball', f, [0.52, 0.46, 0.48], [0, 2.45, 0.12]), P('ball', d, [0.24, 0.2, 0.26], [0, 2.34, 0.56]), P('ball', '#17202e', [0.1, 0.08, 0.07], [0, 2.42, 0.8]), eyes(2.58, 0.52, 0.19, 0.06),
      both((k) => [P('ball', d, [0.16, 0.16, 0.1], [k * 0.38, 2.84, 0.05]), P('ball', d, [0.36, 0.3, 0.5], [k * 0.45, 0.25, 0.3])]), P('ball', d, [0.24, 0.55, 0.26], [-0.78, 1.4, 0.2]), P('box', '#e2483d', [0.9, 0.2, 0.8], [0, 2.02, 0.05]), tree)), arm);
    return { body, move: (t) => { arm.rotation.z = 0.25 + Math.sin(t * 3) * 0.35; } };
  },
  reindeer() {
    const f = '#9a6540', l = '#d9b48f', horn = '#e8d3b0', legs = legs4('#7a4c2e', 1.2, 0.28, 0.6);
    return walker([P('ball', f, [0.5, 0.5, 1.0], [0, 1.6, 0]), P('ball', l, [0.42, 0.36, 0.6], [0, 1.48, 0.45]), P('taper', f, [0.24, 1, 0.24], [0, 2.1, 0.85], [0.4, 0, 0]), P('ball', f, [0.25, 0.26, 0.42], [0, 2.62, 1.15]), P('ball', '#ff3b30', 0.14, [0, 2.58, 1.56]), eyes(2.72, 1.32, 0.2, 0.055), P('ball', l, 0.16, [0, 1.8, -1]), P('box', '#e2483d', [0.66, 0.2, 0.5], [0, 2, 0.75], [0.4, 0, 0]),
      both((k) => [P('box', horn, [0.08, 0.8, 0.08], [k * 0.3, 3.15, 0.95], [0, 0, -k * 0.5]), P('box', horn, [0.07, 0.45, 0.07], [k * 0.55, 3.35, 0.98], [0, 0, k * 0.5]), P('box', horn, [0.07, 0.4, 0.07], [k * 0.36, 3.1, 1.15], [0.8, 0, 0])])], legs, 9, 0.6);
  },
  santa() {
    const red = '#d8322c', rod = bake(group(P('cyl', '#7a5238', [0.04, 2.4, 0.04], [0, 0.6, 1], [1, 0, 0]), P('box', '#ffffff', [0.02, 2, 0.02], [0, 0.3, 2]), P('ball', '#3f9fe0', [0.12, 0.2, 0.3], [0, -0.75, 2]))); rod.position.set(0.7, 1.7, 0.3);
    return { body: group(bake(group(P('ball', red, [0.85, 0.95, 0.75], [0, 1.25, 0]), P('box', '#2a2230', [1.5, 0.2, 1.4], [0, 1.05, 0]), P('box', '#ffc62e', [0.32, 0.28, 0.1], [0, 1.05, 0.74]), P('ball', '#f1c7a0', [0.42, 0.42, 0.4], [0, 2.4, 0.06]), P('ball', '#ffffff', [0.46, 0.5, 0.3], [0, 2.08, 0.24]), P('ball', '#e59a82', 0.09, [0, 2.42, 0.46]), eyes(2.52, 0.4, 0.15, 0.05),
      P('cone', red, [0.42, 0.75, 0.42], [0.08, 3.0, 0], [0, 0, -0.2]), P('ball', '#ffffff', [0.47, 0.12, 0.45], [0, 2.7, 0.02]), P('ball', '#ffffff', 0.13, [0.2, 3.4, 0]), both((k) => [P('ball', red, [0.24, 0.24, 0.6], [k * 0.72, 1.6, 0.35]), P('box', '#2a2230', [0.32, 0.4, 0.6], [k * 0.38, 0.2, 0.2])]), P('cyl', '#2a78b8', [0.8, 0.06, 0.8], [0.7, 0.05, 2.3]))), rod), move: (t) => { rod.rotation.x = Math.sin(t * 2) * 0.12; } };
  },
  yeti() {
    const f = '#e9f5ff', d = '#b9d9f2', arm = both((k) => { const g = bake(group(P('ball', f, [0.32, 0.85, 0.34], [k * 0.2, 0.6, 0]), P('ball', '#7fb2dc', 0.24, [k * 0.3, 1.35, 0]))); g.position.set(k * 0.85, 2.0, 0); g.userData.k = k; return g; });
    return { body: group(bake(group(P('ball', f, [1.05, 1.3, 0.85], [0, 1.5, 0]), P('ball', d, [0.7, 0.85, 0.3], [0, 1.4, 0.65]), P('ball', f, [0.72, 0.65, 0.6], [0, 2.95, 0.1]), P('ball', '#7fb2dc', [0.5, 0.42, 0.2], [0, 2.9, 0.58]), P('ball', '#ffffff', 0.13, [-0.2, 3.02, 0.72]), P('ball', '#ffffff', 0.13, [0.2, 3.02, 0.72]), eyes(3.02, 0.83, 0.2, 0.055), P('box', '#ffffff', [0.36, 0.1, 0.08], [0, 2.7, 0.78]), both((k) => [P('ball', d, [0.42, 0.3, 0.6], [k * 0.5, 0.25, 0.2]), P('cone', '#8fa3b8', [0.12, 0.4, 0.12], [k * 0.45, 3.6, 0.1], [0, 0, -k * 0.4])]))), arm), move: (t) => arm.forEach((a) => { a.rotation.z = -a.userData.k * (0.5 + Math.sin(t * 6) * 0.35); }) };
  },
  pigeon() {
    return flapper([P('ball', '#8b97ab', [0.32, 0.32, 0.6], [0, 0, 0]), P('ball', '#5b9a8c', [0.24, 0.26, 0.22], [0, 0.18, 0.44]), P('ball', '#77839a', 0.22, [0, 0.38, 0.6]), P('cone', '#f0b27a', [0.06, 0.2, 0.06], [0, 0.34, 0.86], [1.6, 0, 0]), both((k) => P('ball', '#ff8a2a', 0.05, [k * 0.16, 0.44, 0.7])), P('box', '#5f6b82', [0.36, 0.05, 0.6], [0, 0, -0.75])], wings('#a4afc0', '#5f6b82', 1.15, 0.6, 0.1), 10, 0.65);
  },
  falcon() {
    return flapper([P('ball', '#4a566b', [0.36, 0.34, 0.75], [0, 0, 0]), P('ball', '#f3ead8', [0.3, 0.26, 0.6], [0, -0.12, 0.14]), P('ball', '#38435a', [0.28, 0.27, 0.3], [0, 0.2, 0.68]), P('ball', '#f7f1e4', [0.2, 0.14, 0.2], [0, 0.08, 0.84]), P('cone', '#ffc62e', [0.08, 0.22, 0.08], [0, 0.17, 1.02], [2, 0, 0]), both((k) => [P('ball', '#ffc62e', 0.075, [k * 0.18, 0.28, 0.84]), P('ball', '#17202e', 0.05, [k * 0.2, 0.28, 0.89])]), P('box', '#4a566b', [0.4, 0.06, 0.8], [0, 0, -0.95])], wings('#5a677e', '#38435a', 1.9, 0.6, 0.1), 5, 0.4);
  },
  liberty() {
    const g = '#7fc4ae', d = '#5da892';
    return sway(group(P('box', '#c9b48e', [2.6, 1.6, 2.6], [0, 0.8, 0]), P('box', '#ddcaa6', [1.9, 2.4, 1.9], [0, 2.6, 0]), P('taper', g, [1.05, 3.6, 0.9], [0, 5.5, 0]), P('box', d, [0.2, 3.2, 0.2], [0.35, 5.3, 0.72], [0.1, 0, 0.15]), P('ball', g, [0.42, 0.5, 0.42], [0, 7.75, 0]), eyes(7.8, 0.4, 0.15, 0.045), [-2, -1, 0, 1, 2].map((i) => P('cone', d, [0.07, 0.7, 0.07], [i * 0.24, 8.4 - Math.abs(i) * 0.1, 0.05], [0, 0, -i * 0.35])),
      P('cyl', g, [0.2, 2.1, 0.2], [-0.85, 8, 0], [0, 0, 0.2]), P('taper', d, [0.24, 0.4, 0.24], [-1.08, 9.1, 0], [Math.PI, 0, 0]), P('cone', '#ffc62e', [0.26, 0.7, 0.26], [-1.1, 9.65, 0]), P('box', d, [0.2, 0.9, 0.65], [0.85, 6.5, 0.4], [0, 0, -0.2])), 0.5, 0);
  },
  squirrel() {
    const f = '#a8693a', tail = bake(group(P('ball', '#c07f4a', [0.3, 0.7, 0.36], [0, 0.6, -0.1]), P('ball', '#d59a63', [0.26, 0.36, 0.34], [0, 1.2, -0.3]))); tail.position.set(0, 0.4, -0.5);
    return { body: group(bake(group(P('ball', f, [0.4, 0.55, 0.42], [0, 0.6, 0]), P('ball', '#f3dcc0', [0.26, 0.4, 0.16], [0, 0.55, 0.34]), P('ball', f, [0.32, 0.3, 0.34], [0, 1.25, 0.14]), eyes(1.32, 0.42, 0.18, 0.06), P('ball', '#3a2417', 0.05, [0, 1.22, 0.5]), both((k) => [P('cone', f, [0.09, 0.26, 0.06], [k * 0.2, 1.6, 0.08]), P('box', f, [0.1, 0.1, 0.34], [k * 0.17, 0.8, 0.4]), P('ball', '#8a5228', [0.18, 0.12, 0.32], [k * 0.26, 0.1, 0.16])]), P('ball', '#8b5a2b', [0.13, 0.16, 0.13], [0, 0.82, 0.6]))), tail), move: (t) => { tail.rotation.x = Math.sin(t * 5) * 0.2; } };
  },
  camel() {
    const f = '#d9a45c', d = '#b98240', legs = legs4(d, 1.5, 0.34, 0.75, 0.2);
    return walker([P('ball', f, [0.6, 0.62, 1.2], [0, 1.95, 0]), P('ball', f, [0.42, 0.6, 0.5], [0, 2.6, -0.1]), P('box', '#e2483d', [1.24, 0.16, 0.9], [0, 2.32, -0.1]), P('box', '#ffc62e', [1.28, 0.12, 0.3], [0, 2.36, -0.1]), P('taper', f, [0.26, 1.3, 0.26], [0, 2.4, 1.3], [0.6, 0, 0]), P('ball', f, [0.25, 0.27, 0.46], [0, 3.1, 1.75]), P('ball', '#e9c48c', [0.2, 0.17, 0.2], [0, 3.0, 2.1]), eyes(3.2, 1.92, 0.2, 0.06), both((k) => P('ball', d, [0.08, 0.14, 0.06], [k * 0.2, 3.35, 1.5])), P('box', d, [0.07, 0.8, 0.07], [0, 1.7, -1.2], [0.2, 0, 0])], legs, 6, 0.4);
  },
  donkey() {
    const f = '#8d8794', l = '#e6e0da', legs = legs4('#77717e', 1.1, 0.28, 0.6);
    return walker([P('ball', f, [0.5, 0.5, 0.95], [0, 1.45, 0]), P('ball', l, [0.4, 0.3, 0.75], [0, 1.25, 0]), P('taper', f, [0.24, 0.9, 0.26], [0, 1.95, 0.85], [0.6, 0, 0]), P('ball', f, [0.25, 0.27, 0.42], [0, 2.4, 1.2]), P('ball', l, [0.2, 0.18, 0.2], [0, 2.3, 1.52]), eyes(2.5, 1.36, 0.2, 0.06), both((k) => P('cone', f, [0.1, 0.72, 0.07], [k * 0.17, 2.95, 1.0], [0, 0, -k * 0.2])), P('box', '#4f4a58', [0.1, 0.7, 0.2], [0, 2.3, 0.72], [0.6, 0, 0]), both((k) => P('box', k > 0 ? '#e2483d' : '#2f8fd6', [0.3, 0.55, 0.7], [k * 0.6, 1.45, -0.1])), P('box', f, [0.06, 0.7, 0.06], [0, 1.3, -0.95], [0.2, 0, 0])], legs, 7, 0.45);
  },
  dolphin() {
    const f = '#5f8fc0', l = '#dcebf7';
    return swimmer([P('ball', f, [0.48, 0.5, 1.3], [0, 0, 0.2]), P('ball', l, [0.38, 0.36, 1.05], [0, -0.2, 0.3]), P('ball', f, [0.16, 0.13, 0.4], [0, -0.05, 1.6]), eyes(0.1, 1.05, 0.34, 0.06), P('cone', '#4b78a8', [0.1, 0.65, 0.32], [0, 0.6, 0], [-0.4, 0, 0]), both((k) => P('box', '#4b78a8', [0.65, 0.07, 0.3], [k * 0.6, -0.2, 0.5], [0, k * 0.4, -k * 0.4]))], [P('ball', f, [0.26, 0.26, 0.7], [0, 0, -0.4]), both((k) => P('box', '#4b78a8', [0.6, 0.06, 0.34], [k * 0.3, 0, -1.05], [0, -k * 0.5, 0]))], -0.8, 6, 0.35, 'x');
  },
  turtle() {
    const s = '#8fbf6a', fl = both((k) => { const g = bake(group(P('ball', s, [0.75, 0.08, 0.3], [k * 0.65, 0, 0], [0, k * 0.5, 0]))); g.position.set(k * 0.5, 0, 0.5); g.userData.k = k; return g; });
    return { body: group(bake(group(P('ball', '#5f7f3e', [0.8, 0.4, 0.95], [0, 0.1, 0]), P('ball', '#f0e0a8', [0.7, 0.24, 0.85], [0, -0.06, 0]), [[0, 0], [0.38, 0.35], [-0.38, 0.35], [0.38, -0.35], [-0.38, -0.35]].map(([x, z]) => P('ball', '#a5873f', [0.24, 0.1, 0.26], [x, 0.44 - Math.abs(x) * 0.25, z])), P('ball', s, [0.28, 0.25, 0.36], [0, 0.12, 1.15]), eyes(0.2, 1.34, 0.18, 0.06), both((k) => P('ball', s, [0.34, 0.07, 0.2], [k * 0.55, 0, -0.85], [0, -k * 0.6, 0])))), fl), move: (t) => fl.forEach((q) => { q.rotation.z = q.userData.k * Math.sin(t * 2.4) * 0.5; }) };
  },
  whaleshark() {
    const f = '#4a6f94', l = '#dfeaf2';
    return swimmer([P('ball', f, [1.0, 0.72, 2.3], [0, 0, 0]), P('ball', l, [0.85, 0.5, 2.0], [0, -0.28, 0.1]), P('box', '#2a4058', [1.2, 0.1, 0.2], [0, -0.05, 2.12]), eyes(0.05, 1.75, 0.72, 0.08), Array.from({ length: 16 }, (_, i) => P('ball', '#ffffff', 0.09, [((i % 4) - 1.5) * 0.36, 0.7 - Math.abs((i % 4) - 1.5) * 0.12, 1.1 - Math.floor(i / 4) * 0.62])), P('cone', '#3c5d7f', [0.12, 0.8, 0.5], [0, 0.9, -0.6], [-0.3, 0, 0]), both((k) => P('box', '#3c5d7f', [1.2, 0.1, 0.5], [k * 1.2, -0.2, 0.7], [0, k * 0.5, -k * 0.2]))], [P('ball', f, [0.4, 0.36, 1.0], [0, 0, -0.6]), P('box', '#3c5d7f', [0.1, 1.7, 0.5], [0, 0.2, -1.6], [-0.3, 0, 0])], -1.7, 2.6, 0.3);
  },
  gecko() {
    const f = '#4fc46a', d = '#2f9e52', r = '#e2483d';
    return swimmer([P('ball', f, [0.42, 0.28, 0.85], [0, 0.42, 0]), P('ball', f, [0.42, 0.32, 0.46], [0, 0.55, 1.0]), both((k) => P('ball', '#ffffff', 0.16, [k * 0.28, 0.82, 1.1])), eyes(0.84, 1.23, 0.3, 0.075), [0, 1, 2].map((i) => P('ball', r, [0.15, 0.08, 0.17], [0, 0.7, 0.4 - i * 0.42])), [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([k, e]) => [P('box', d, [0.6, 0.12, 0.16], [k * 0.55, 0.24, e * 0.5], [0, -k * e * 0.4, 0]), P('ball', d, [0.18, 0.07, 0.18], [k * 0.85, 0.08, e * 0.6])])], [P('ball', f, [0.22, 0.18, 0.7], [0, 0.35, -0.5]), P('ball', d, [0.12, 0.12, 0.45], [0, 0.32, -1.3])], -0.6, 4, 0.5);
  },
  nene() {
    return flapper([P('ball', '#9a8468', [0.4, 0.4, 0.8], [0, 0, 0]), P('cyl', '#e3cfa2', [0.13, 0.75, 0.13], [0, 0.3, 0.8], [0.9, 0, 0]), P('ball', '#26242a', [0.2, 0.22, 0.28], [0, 0.55, 1.15]), P('ball', '#e8c98a', [0.21, 0.13, 0.14], [0, 0.47, 1.1]), P('cone', '#1b1b20', [0.08, 0.24, 0.08], [0, 0.52, 1.5], [1.6, 0, 0]), eyes(0.62, 1.32, 0.15, 0.04), P('box', '#26242a', [0.42, 0.06, 0.5], [0, 0, -0.95])], wings('#8a745a', '#4a3d33', 1.7, 0.75, 0.12), 5, 0.5);
  },
};
for (const [k, make] of Object.entries(more)) ANIMALS[k] = () => { skin = SKIN[k] ?? 'fur'; try { return make(); } finally { skin = 'fur'; } };

const palmTop = (y, x, green = ['#4fa05a', '#65b562']) => [0, 1, 2, 3, 4, 5].map((i) => P('box', green[i % 2], [2.3, 0.08, 0.55], [x + Math.cos(i * 1.047) * 1, y - 0.15, Math.sin(i * 1.047) * 1], [0, -i * 1.047, -0.35]));
const windows = (w, h, d, lit) => Array.from({ length: Math.floor(h / 2) }, (_, i) => P('box', i % 3 ? '#ffe9a8' : lit, [w * 1.01, 0.55, d * 1.01], [0, 1.4 + i * 2, 0]));

Object.assign(PROPS, {
  pine: (r) => group(xmas(3 + r() * 2.5, true)),
  xmastree: (r) => { const h = 4 + r() * 2; return group(xmas(h), P('ball', '#ffd21f', 0.3, [0, h * 1.08 + 0.7, 0]), Array.from({ length: 12 }, (_, i) => P('ball', ['#e2483d', '#ffc62e', '#3f8fe0', '#ff7ac0'][i % 4], 0.17, [Math.cos(i * 2.4) * h * (0.38 - i * 0.025), 1.1 + i * h * 0.066, Math.sin(i * 2.4) * h * (0.38 - i * 0.025)]))); },
  candycane: () => group([0, 1, 2, 3, 4, 5].map((i) => P('cyl', i % 2 ? '#ffffff' : '#e2483d', [0.2, 0.56, 0.2], [0, 0.3 + i * 0.55, 0])), [0, 1, 2, 3].map((i) => P('ball', i % 2 ? '#ffffff' : '#e2483d', 0.24, [0.5 - Math.cos(i * 0.9) * 0.5, 3.4 + Math.sin(i * 0.9) * 0.5, 0]))),
  gifts: (r) => group([['#e2483d', '#ffffff', 0, 1.3], ['#2f8fd6', '#ffc62e', 1.4, 0.95], ['#3aa35c', '#ffffff', -1.2, 0.8]].map(([a, b, x, s]) => [P('box', a, s, [x, s / 2, 0]), P('box', b, [s * 1.03, s * 1.02, s * 0.2], [x, s / 2, 0]), P('box', b, [s * 0.2, s * 1.02, s * 1.03], [x, s / 2, 0]), P('ball', b, [s * 0.28, s * 0.16, s * 0.16], [x, s * 1.06, 0], [0, r(), 0])])),
  snowman: () => group(P('ball', '#ffffff', 0.95, [0, 0.8, 0]), P('ball', '#ffffff', 0.68, [0, 2, 0]), P('ball', '#ffffff', 0.48, [0, 2.95, 0]), P('cone', '#f08a24', [0.08, 0.5, 0.08], [0, 2.95, 0.65], [1.57, 0, 0]), eyes(3.08, 0.42, 0.16), P('cyl', '#1f2632', [0.55, 0.08, 0.55], [0, 3.32, 0]), P('cyl', '#1f2632', [0.36, 0.55, 0.36], [0, 3.6, 0]), P('box', '#e2483d', [1.0, 0.2, 1.0], [0, 2.5, 0])),
  workshop: () => group(P('box', '#a5642f', [9, 5, 7], [0, 2.5, 0]), both((k) => P('box', '#c2342c', [6, 0.5, 8], [k * 2.4, 6.2, 0], [0, 0, -k * 0.62])), both((k) => P('box', '#ffffff', [6, 0.35, 8.3], [k * 2.45, 6.55, 0], [0, 0, -k * 0.62])), P('box', '#3aa35c', [1.8, 3, 0.2], [0, 1.5, 3.55]), P('ball', '#ffc62e', 0.14, [0.6, 1.5, 3.7]), both((k) => [P('box', '#ffe48a', [1.6, 1.6, 0.2], [k * 2.8, 2.7, 3.55]), P('box', '#ffffff', [0.14, 1.6, 0.26], [k * 2.8, 2.7, 3.55])]), P('box', '#c96a4a', [1.2, 3, 1.2], [2.8, 7.6, -1]), P('box', '#ffffff', [1.4, 0.4, 1.4], [2.8, 9.1, -1]), Array.from({ length: 9 }, (_, i) => P('ball', ['#e2483d', '#ffc62e', '#3f8fe0'][i % 3], 0.2, [-4 + i, 4.7 - Math.sin(i * 0.39) * 0.3, 3.7]))),
  skyscraper: (r) => { const w = 5 + r() * 3, h = 16 + r() * 20, c = ['#5f7f9f', '#b0705a', '#8c93a8', '#c9b38f'][Math.floor(r() * 4)]; return group(P('box', c, [w, h, w], [0, h / 2 - 0.5, 0]), windows(w, h - 2, w, '#bfe0f2'), P('box', c, [w * 0.6, 4, w * 0.6], [0, h + 1.4, 0]), P('cyl', '#e9eef5', [0.14, 5, 0.14], [0, h + 5, 0])); },
  brownstone: (r) => { const h = 5 + r() * 4, c = ['#a5563f', '#c57a52', '#8a4a3c'][Math.floor(r() * 3)]; return group(P('box', c, [4.6, h, 4.6], [0, h / 2 - 0.3, 0]), windows(4.6, h - 1, 4.6, '#cfe4f0'), P('box', '#e8dcc8', [5, 0.4, 5], [0, h - 0.2, 0]), P('cyl', '#8b5a3a', [0.9, 1.6, 0.9], [0.8, h + 1.5, 0]), P('cone', '#6b4430', [1.05, 0.8, 1.05], [0.8, h + 2.7, 0])); },
  taxi: () => group(P('box', '#ffc62e', [1.7, 0.7, 3.8], [0, 0.75, 0]), P('box', '#ffd65c', [1.5, 0.65, 2], [0, 1.4, -0.1]), P('box', '#28374f', [1.54, 0.42, 1.7], [0, 1.42, -0.1]), P('box', '#ffffff', [0.7, 0.25, 0.3], [0, 1.85, -0.1]), P('box', '#1f2632', [1.74, 0.16, 3], [0, 0.8, 0]), both((k) => [1.2, -1.2].map((z) => P('cyl', '#1f2632', [0.4, 0.25, 0.4], [k * 0.8, 0.4, z], [0, 0, Math.PI / 2]))), both((k) => P('ball', '#fff6cf', 0.16, [k * 0.55, 0.8, 1.9]))),
  billboard: (r) => { const c = ['#e2483d', '#2f8fd6', '#f0408c'][Math.floor(r() * 3)]; return group(both((k) => P('cyl', '#6b7688', [0.16, 5, 0.16], [k * 1.8, 2.5, 0])), P('box', '#ffffff', [6, 3.4, 0.25], [0, 6, 0]), P('box', c, [5.5, 2.9, 0.35], [0, 6, 0]), P('ball', '#ffc62e', [0.8, 0.8, 0.3], [-1.4, 6, 0]), both((k) => P('box', '#ffffff', [1.8, 0.4, 0.45], [1.1, 6 + k * 0.5, 0]))); },
  crane: () => group(P('box', '#ffb01f', [1, 24, 1], [0, 12, 0]), P('box', '#ffc62e', [20, 0.9, 0.9], [5, 23, 0]), P('box', '#6b7688', [2.4, 1.8, 1.6], [-4, 22.4, 0]), P('cone', '#ffb01f', [0.7, 3, 0.7], [0, 25, 0]), P('cyl', '#28374f', [0.05, 9, 0.05], [12, 18.2, 0]), P('box', '#e2483d', [2.4, 1, 1], [12, 13.4, 0])),
  lamp: () => group(P('cyl', '#2f4a44', [0.1, 3.8, 0.1], [0, 1.9, 0]), hot('ball', [2.4, 2.1, 1.3], 0.4, [0, 4, 0])),
  tugboat: () => group(P('box', '#e2483d', [2, 1, 5], [0, 0.4, 0]), P('box', '#ffffff', [1.5, 1.5, 2], [0, 1.6, 0.4]), P('box', '#28374f', [1.54, 0.5, 1.6], [0, 1.9, 0.4]), P('cyl', '#28374f', [0.35, 1.6, 0.35], [0, 2.7, -0.9]), P('ball', '#f1f3f7', [0.8, 0.6, 0.7], [0.2, 4, -1.3])),
  pyramid: (r) => { const n = 7, w = 11 + r() * 6; return group(Array.from({ length: n }, (_, i) => P('box', i % 2 ? '#e3bd74' : '#d6ab5f', [w * (1 - i / n) * 1.5, w * 0.14, w * (1 - i / n) * 1.5], [0, i * w * 0.14, 0]))); },
  palm: (r) => { const h = 3.6 + r() * 2; return group(P('taper', '#a8784d', [0.26, h, 0.26], [0, h / 2, 0], [0, 0, -0.1]), palmTop(h, 0.2), P('ball', '#8a5228', 0.24, [0.4, h - 0.45, 0.2])); },
  stall: (r) => { const c = ['#e2483d', '#2f8fd6', '#3aa35c'][Math.floor(r() * 3)]; return group(both((k) => P('cyl', '#8b5a3a', [0.1, 2.8, 0.1], [k * 1.6, 1.4, 1])), [0, 1, 2, 3, 4].map((i) => P('box', i % 2 ? '#ffffff' : c, [0.76, 0.14, 2.9], [-1.5 + i * 0.75, 2.95, 0], [0.2, 0, 0])), P('box', '#b98240', [3.4, 1, 1.2], [0, 0.5, 0.2]), [0, 1, 2, 3].map((i) => P('ball', ['#f08a24', '#e2483d', '#7bc142', '#ffc62e'][i], [0.4, 0.34, 0.4], [-1.2 + i * 0.8, 1.15, 0.2]))); },
  petrarock: (r) => { const h = 13 + r() * 9, c = ['#c9694a', '#dd8660', '#b8553c', '#e79f78']; return group(Array.from({ length: 6 }, (_, i) => P('taper', c[(i + Math.floor(r() * 2)) % 4], [5.5 - i * 0.4 + r(), h / 5.2, 5 - i * 0.3 + r()], [r() - 0.5, (i + 0.4) * h / 6, r() - 0.5], [0, r() * 3, 0]))); },
  treasury: () => { const a = '#dd8660', b = '#efae86', d = '#7a3626'; return group(P('box', '#c9694a', [22, 22, 5], [0, 10, -3]), P('box', d, [2.4, 5, 0.4], [0, 2.5, -0.3]), [-3, -2, -1, 1, 2, 3].map((k) => P('cyl', b, [0.55, 7, 0.55], [k * 1.9, 3.5, 0.5])), P('box', b, [13.4, 1, 2], [0, 7.4, 0.3]), P('box', a, [12, 1.2, 1.7], [0, 8.4, 0.2]), [-3, -2, 2, 3].map((k) => P('cyl', b, [0.5, 5, 0.5], [k * 1.7, 11.4, 0.4])), P('cyl', b, [1.7, 5, 1.7], [0, 11.4, 0.2]), P('cone', a, [2.2, 2.4, 2.2], [0, 15, 0.2]), P('ball', b, 0.6, [0, 16.6, 0.2]), both((k) => P('box', a, [4, 1, 1.7], [k * 4.4, 14.4, 0.3]))); },
  reefcoral: (r) => group(P('taper', '#ff7f6b', [0.4, 2.4, 0.4], [0, 1, 0], [0.2, 0, 0.3]), P('taper', '#ffb648', [0.34, 2, 0.34], [0.9, 0.9, 0.3], [0, 0, -0.4]), P('ball', '#f0609a', [1.1, 0.8, 1.1], [-1.1, 0.4, 0.3]), P('ball', '#b06fe0', [0.8, 0.9, 0.8], [0.3, 0.3, 1.2]), P('rock', '#5f7f8c', [1.6, 0.7, 1.4], [0, 0, 0], [0, r() * 3, 0])),
  kelp: (r) => group([0, 1, 2].map((i) => { const h = 4 + r() * 5; return P('box', i % 2 ? '#3f9e6a' : '#57b877', [0.5, h, 0.08], [i * 0.6 - 0.6, h / 2, r()], [0, r() * 3, (r() - 0.5) * 0.3]); })),
  fish: (r) => { const c = [['#ff8a2a', '#ffffff'], ['#ffd21f', '#2f6fd0'], ['#5f8ff0', '#ffd21f'], ['#ff5fa0', '#ffc62e']][Math.floor(r() * 4)]; return group(Array.from({ length: 5 }, (_, i) => { const x = (r() - 0.5) * 3, y = (r() - 0.5) * 2, z = (i - 2) * 1.2; return [P('ball', c[0], [0.14, 0.32, 0.5], [x, y, z]), P('box', c[1], [0.15, 0.6, 0.12], [x, y, z + 0.1]), P('cone', c[1], [0.08, 0.5, 0.36], [x, y, z - 0.62], [1.57, 0, 0]), P('ball', '#17202e', 0.05, [x + 0.12, y + 0.08, z + 0.34]), P('ball', '#17202e', 0.05, [x - 0.12, y + 0.08, z + 0.34])]; })); },
  jelly: () => group(P('ball', '#f7b3e0', [0.8, 0.6, 0.8], [0, 0, 0]), [0, 1, 2, 3, 4].map((i) => P('box', '#ffd9f2', [0.08, 1.5, 0.08], [Math.cos(i * 1.26) * 0.45, -0.9, Math.sin(i * 1.26) * 0.45]))),
  jungle: (r) => { const h = 6 + r() * 4; return group(P('cyl', '#6b4a35', [0.4, h, 0.4], [0, h / 2, 0]), P('ball', '#2f8f4a', [3, 1.6, 2.8], [0, h, 0]), P('ball', '#46ab58', [2, 1.2, 2], [1.8, h + 0.8, 0.4]), P('ball', '#258042', [1.9, 1.2, 1.8], [-1.9, h - 0.4, 0.3]), [0, 1, 2].map((i) => P('box', '#57b877', [0.1, 2.6, 0.1], [-1.4 + i * 1.5, h - 1.9, 1]))); },
  fern: (r) => group([0, 1, 2, 3, 4, 5].map((i) => P('box', i % 2 ? '#3f9e4e' : '#57b85c', [1.7, 0.07, 0.36], [Math.cos(i * 1.047) * 0.7, 0.55, Math.sin(i * 1.047) * 0.7], [0, -i * 1.047, 0.45])), P('ball', r() < 0.5 ? '#ff5f7a' : '#ffc62e', [0.3, 0.2, 0.3], [0, 0.9, 0])),
  lavavolcano: () => group(P('taper', '#4a3b44', [13, 17, 13], [0, 7, 0]), hot('taper', LAVA, [7.3, 0.7, 7.3], [0, 15.7, 0]), hot('ball', EMBER, [5, 1.4, 5], [0, 16, 0]), [0.3, 1.4, 2.4, 3.6, 5].map((a, i) => hot('box', LAVA, [1.5, 14, 0.8], [Math.cos(a) * 10, 8, Math.sin(a) * 10], [-Math.sin(a) * 0.4, -a + 1.57, Math.cos(a) * 0.4])), [0, 1, 2, 3, 4].map((i) => hot('ball', i % 2 ? LAVA : EMBER, 0.8 - i * 0.08, [Math.cos(i * 1.9) * 3, 18 + i * 1.6, Math.sin(i * 1.9) * 3])), P('ball', '#8a7f8a', [4, 2.4, 3.6], [2, 27, 0])),
  waterfall: () => group(P('box', '#5c6a4e', [16, 19, 8], [0, 8.5, -2]), P('ball', '#3f9e4e', [9, 2, 5], [0, 18, -2]), P('box', '#c9f1fb', [4.6, 18, 0.6], [0, 9, 2.2]), P('box', '#ffffff', [1.4, 18, 0.7], [-0.8, 9, 2.3]), P('box', '#8fdcf0', [0.7, 18, 0.7], [1.3, 9, 2.3]), P('ball', '#ffffff', [3.6, 1.2, 1.8], [0, 0.5, 3.2]), both((k) => P('ball', '#46ab58', [2.4, 2.6, 1.6], [k * 5.4, 6, 2]))),
  rainbow: () => { const g = new THREE.Group(); ['#e2483d', '#ff9a2e', '#ffd21f', '#4fb85c', '#3f8fe0', '#8a55d8'].forEach((c, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(24 - i * 1.1, 0.56, 5, 40, Math.PI), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.78 })); m.userData.keep = true; g.add(m); }); return g; },
  bridge: () => group(both((k) => [P('box', '#b98a66', [3.4, 26, 4], [k * 14, 11, 0]), P('box', '#c99c78', [4, 1.4, 4.6], [k * 14, 24.4, 0])]), P('box', '#6b7688', [120, 1.1, 6], [0, 16.2, 0]), [-3, -2, -1, 0, 1, 2, 3].map((i) => P('box', '#d9e0ea', [0.14, 1.4 + i * i * 0.75, 0.14], [i * 3.8, 17.2 + i * i * 0.37, 2.4])), both((k) => [0, 1, 2, 3, 4].map((i) => P('box', '#d9e0ea', [0.14, 7 - i * 1.4, 0.14], [k * (18 + i * 4), 20 - i * 0.7, 2.4])))),
});

Object.assign(PILLARS, {
  candy: ['#e2483d', '#ffffff', '#e2483d'], city: ['#6b7d97', '#8fa3bd', '#c9d6e6'], sandstone: ['#cfa055', '#e0b86c', '#f0d08c'], petra: ['#b8553c', '#d2764f', '#e79f78'],
  coralrock: ['#5f7f8c', '#c76a92', '#ff9f7a'], basalt: ['#3d3540', '#5a4c56', '#4f9e55'], lava: ['#3d3540', '#5a3a3c', '#ff6a2a'],
});

Object.assign(MADE_OF, {
  pine: 'plant', palm: 'plant', jungle: 'plant', fern: 'plant', kelp: 'paint', xmastree: 'plant', candycane: 'paint', gifts: 'paint', snowman: 'snow', workshop: 'wood', skyscraper: 'paint', brownstone: 'paint', taxi: 'paint', billboard: 'paint', crane: 'paint', lamp: 'paint', tugboat: 'paint', bridge: 'paint',
  pyramid: 'wood', stall: 'cloth', petrarock: 'rock', treasury: 'wood', reefcoral: 'paint', fish: 'paint', jelly: 'snow', lavavolcano: 'rock', waterfall: 'paint',
});

// Extra things to jump over. Returns null for the ones models.js already knows.
export function hurdleMore(kind, w) {
  if (kind === 'gift') { const n = Math.max(2, Math.round(w / 1.6)); return bake(group(Array.from({ length: n }, (_, i) => { const x = (i - (n - 1) / 2) * w / n, c = ['#e2483d', '#2f8fd6', '#3aa35c'][i % 3], b = i % 3 === 1 ? '#ffc62e' : '#ffffff'; return [P('box', c, [w / n * 0.94, 0.95, 1], [x, 0.48, 0]), P('box', b, [0.22, 0.98, 1.04], [x, 0.49, 0]), P('ball', b, [0.3, 0.14, 0.16], [x, 1.02, 0])]; })), 'paint'); }
  if (kind === 'gap') return bake(group(P('box', '#1c2740', [w, 0.06, 2.6], [0, 0.04, 0]), both((k) => P('box', '#e8dcc8', [w, 0.5, 0.35], [0, 0.25, k * 1.45])), both((k) => P('box', '#ffc62e', [w, 0.1, 0.36], [0, 0.52, k * 1.45]))), 'paint');
  if (kind === 'block') return bake(group(P('box', '#c9694a', [w, 0.9, 1], [0, 0.45, 0]), P('box', '#efae86', [w * 0.98, 0.2, 1.1], [0, 0.95, 0])), 'rock');
  if (kind === 'lavaflow') return bake(group(hot('box', LAVA, [w, 0.24, 1.8], [0, 0.08, 0]), hot('box', EMBER, [w, 0.3, 0.7], [0, 0.1, 0]), both((k) => P('box', '#3d3540', [w, 0.45, 0.4], [0, 0.2, k * 1.1]))), 'paint');
  if (kind === 'driftwood') return bake(group(P('cyl', '#a87b52', [0.4, w, 0.4], [0, 0.35, 0], [0, 0, Math.PI / 2]), P('cyl', '#8a6240', [0.16, 1.2, 0.16], [w * 0.2, 0.8, 0], [0.5, 0, 0.5])), 'bark');
  return null;
}

const bright = new THREE.MeshBasicMaterial({ vertexColors: true });        // always easy to spot, whatever the light
// A smaller coin. With more than one player, the rim shows whose coin it is.
export function trackCoin(color) {
  const g = group(coinModel());
  if (color) { const rim = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.17, plain.on ? 4 : 6, plain.on ? 14 : 20), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.5, roughness: 0.35 })); g.add(rim); }
  if (plain.on) { const one = group(glue(g, 'paint')); one.children[0].material = bright; one.scale.setScalar(0.62); return one; }        // one object to draw instead of four
  g.scale.setScalar(0.62); return g;
}
export const surfboard = (color) => bake(group(P('ball', color, [0.5, 0.09, 1.55], [0, 0, 0]), P('ball', '#ffffff', [0.14, 0.11, 1.4], [0, 0, 0]), P('cone', '#16274a', [0.06, 0.4, 0.22], [0, -0.2, 1.1], [Math.PI, 0, 0])), 'paint');

// The inside of a big curling wave, which follows the surfers.
export function barrel(color) {
  const R = 10.5, geo = new THREE.CylinderGeometry(R, R, 150, 64, 60, true, 0, Math.PI * 1.2); geo.rotateX(Math.PI / 2);
  // Glassy water: light shines through near the top, streaks are drawn up the face, and the lip breaks into foam.
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.12, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uGrain = shared.uGrain; s.uniforms.uTime = shared.uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBar;').replace('#include <begin_vertex>', `vBar = position; float lump = sin(position.z * .13 + 1.) * .5 + sin(position.z * .37) * .22; vec3 transformed = position * vec3(1. + lump * .06, 1. + lump * .09, 1.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGrain; uniform float uTime; varying vec3 vBar;').replace('#include <color_fragment>', `
      float up = vBar.y / ${R.toFixed(1)}, turn = atan(vBar.y, vBar.x);
      float streak = texture2D(uGrain, vec2(vBar.z * .05, turn * .16 - uTime * .05)).r, fine = texture2D(uGrain, vec2(vBar.z * .16 + uTime * .02, turn * .5 - uTime * .13)).g;
      vec3 water = mix(diffuse * .34, diffuse * 1.2 + vec3(.04, .16, .12), smoothstep(-.8, .75, up + (streak - .5) * .5));
      float foam = smoothstep(.62, .95, up + (fine - .5) * .7) + smoothstep(.63, .72, streak * .6 + fine * .4) * .5 + smoothstep(-.35, -.75, up + (fine - .5) * .8);
      diffuseColor.rgb = mix(water, vec3(.96, 1., 1.), clamp(foam, 0., 1.) * .88);`);
  };
  return new THREE.Mesh(geo, m);
}

// The bright underside of the sea, seen while swimming.
export function ceiling(color) {
  const g = new THREE.PlaneGeometry(260, 300); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { uGrain: shared.uGrain, uTime: shared.uTime, uTint: { value: new THREE.Color(color) } },
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D uGrain; uniform float uTime; uniform vec3 uTint; varying vec3 vW; void main() {
      float net = 1. - abs(texture2D(uGrain, vW.xz * .03 + uTime * .012).r - texture2D(uGrain, vW.zx * .037 - uTime * .015).g) * 5.; float far = length(cameraPosition - vW);
      gl_FragColor = vec4(uTint * 1.1 + vec3(.9, 1., 1.) * max(0., net) * .9, .75 * (1. - smoothstep(25., 100., far)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  m.position.set(0, WATER, -110); m.frustumCulled = false; m.layers.set(1); return m;
}
