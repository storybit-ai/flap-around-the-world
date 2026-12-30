// Everything in the world is built from simple rounded shapes, then given a surface: fur, rock, leaf, ice...
import * as THREE from 'three';
import { plain } from './power.js';
import { surface, KINDS, LUMPS, noise3, mix, smooth } from './surfaces.js';

const G = {
  ball: new THREE.IcosahedronGeometry(1, 3), lump: new THREE.IcosahedronGeometry(1, 5),
  rock: chiselled(),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 20, 3), taper: new THREE.CylinderGeometry(0.55, 1, 1, 20, 6), cone: new THREE.ConeGeometry(1, 1, 18, 5),
};
// The same shapes with fewer corners, for older computers.
const LOW = { ...G, ball: new THREE.IcosahedronGeometry(1, 2), lump: new THREE.IcosahedronGeometry(1, 2), rock: chiselled(2), cyl: new THREE.CylinderGeometry(1, 1, 1, 12, 1), taper: new THREE.CylinderGeometry(0.55, 1, 1, 12, 2), cone: new THREE.ConeGeometry(1, 1, 12, 2) };
const shapes = () => (plain.on ? LOW : G);
// A ball with flat facets and worn edges.
function chiselled(detail = 6) {
  const faces = [], flat = new THREE.IcosahedronGeometry(1, 0).attributes.position, v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < flat.count; i += 3) { a.fromBufferAttribute(flat, i); b.fromBufferAttribute(flat, i + 1); c.fromBufferAttribute(flat, i + 2); faces.push(a.clone().add(b).add(c).normalize()); }
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const r = 0.7947 / Math.max(...faces.map((f) => f.dot(v))); v.multiplyScalar(mix(r, 0.92, 0.2)); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
// A box with soft edges, and enough corners inside it to be bent out of shape.
const boxes = new Map();
function softBox(w, h, d) {
  const key = [w, h, d].map((n) => n.toFixed(3)).join() + plain.on;
  if (!boxes.has(key)) {
    const size = [w, h, d], n = size.map((k) => 3 + (plain.on ? Math.min(3, Math.floor(k / 4)) : Math.min(12, Math.floor(k / 1.1)))), r = Math.min(0.12, Math.min(w, h, d) * 0.36), g = new THREE.BoxGeometry(1, 1, 1, ...n), p = g.attributes.position, N = g.attributes.normal, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const at = [p.getX(i), p.getY(i), p.getZ(i)], core = at.map((q, k) => { const j = Math.round((q + 0.5) * n[k]), e = size[k] / 2 - r; return j <= 1 ? -e : j >= n[k] - 1 ? e : mix(-e, e, (j - 1) / (n[k] - 2)); });
      v.set(...at.map((q) => (Math.abs(q) > 0.499 ? Math.sign(q) : 0))).normalize(); N.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, core[0] + v.x * r, core[1] + v.y * r, core[2] + v.z * r);
    }
    if (boxes.size > 400) boxes.clear();          // the tunnels ask for a new size at every gate
    boxes.set(key, g);
  }
  return boxes.get(key);
}
const mats = new Map();
export const mat = (color, extra = {}) => {
  const key = color + JSON.stringify(extra);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra }));
  return mats.get(key);
};
const painted = surface(), hero = surface({ rim: 0.55, rides: true }), furry = surface({ rim: 0.5, rides: true });

// One piece: shape, color, size, position, rotation.
export function P(shape, color, s, p = [0, 0, 0], r = [0, 0, 0]) {
  const size = Array.isArray(s) ? s : [s, s, s], m = new THREE.Mesh(shape === 'box' ? softBox(...size) : shapes()[shape], mat(color));
  if (shape !== 'box') m.scale.set(...size);
  m.userData = { shape, reach: shape === 'box' ? size.map((k) => k / 1.7) : /cyl|taper|cone/.test(shape) ? [1, 0.6, 1] : [1, 1, 1] };
  m.position.set(...p); m.rotation.set(...r);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
export const group = (...kids) => { const g = new THREE.Group(); g.add(...kids.flat(Infinity)); return g; };
const both = (fn) => [fn(-1), fn(1)].flat();

// Glues a group of pieces into one mesh, so a whole animal draws as a single object.
// `kind` is what it is made of. Creases between pieces are darkened, the way real corners catch less light.
export function bake(g, kind = 'fur', glow = false) {
  g.updateMatrixWorld(true);
  const parts = []; g.traverse((o) => { if (!o.isMesh) return; const reach = o.userData.reach ?? [1, 1, 1]; parts.push({ o, inv: o.matrixWorld.clone().invert(), reach, at: new THREE.Vector3().setFromMatrixPosition(o.matrixWorld), near: (1.36 * Math.max(...reach) * Math.hypot(...o.matrixWorld.elements.filter((_, i) => i < 11 && i % 4 < 3))) ** 2 }); });        // `near`: beyond this it darkens nothing, however the piece is stretched or turned
  const pos = [], nor = [], col = [], surf = [], v = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Vector3(), c = new THREE.Color(), turn = new THREE.Matrix3();
  let lumpy = false;
  for (const part of parts) {
    const o = part.o, shape = o.userData.shape, tint = '#' + o.material.color.getHexString();
    const made = tint === '#17202e' ? 'shiny' : tint === '#f7e2ae' ? 'bark' : kind === 'rock' && shape === 'ball' ? 'cloud' : kind === 'plant' ? (/ball/.test(shape) ? 'leaf' : 'bark') : kind === 'chest' ? (tint === '#ffc62e' ? 'gold' : /rock/.test(shape) ? 'shiny' : 'wood') : kind;
    const lump = LUMPS[made], geo = lump && shape === 'ball' ? shapes().lump : o.geometry, src = geo.index ? geo.toNonIndexed() : geo, a = src.attributes.position, b = src.attributes.normal;
    turn.getNormalMatrix(o.matrixWorld); c.copy(o.material.color);
    const s = KINDS[made], big = Math.max(...o.scale.toArray()), amp = lump ? lump[0] * Math.min(1, (shape === 'box' ? 1 : Math.min(...o.scale.toArray())) * 0.6) : 0; lumpy ||= !!lump;
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); n.fromBufferAttribute(b, i).applyMatrix3(turn).normalize();
      let shade = 1;
      for (const other of parts) if (other !== part && other.at.distanceToSquared(v) < other.near) { q.copy(v).applyMatrix4(other.inv); q.set(q.x / other.reach[0], q.y / other.reach[1], q.z / other.reach[2]); shade *= 1 - 0.38 * smooth(1.35, 0.95, q.length()); }
      shade = Math.max(0.68, shade);
      if (/rock|leaf|bark|snow|ice/.test(made) && !glow) shade *= mix(0.66, 1, smooth(-0.3, 1.3, v.y));
      if (made === 'leaf') shade *= 0.72 + 0.4 * noise3(v.x * 2.6, v.y * 2.6, v.z * 2.6);
      if (lump) { const f = lump[1], d = (k) => (noise3(v.x * f + k, v.y * f + 7, v.z * f - k) - 0.5) * 1.5 + (noise3(v.x * f * 2.7 - k, v.y * f * 2.7, v.z * f * 2.7 + k) - 0.5) * 0.7; const [dx, dy, dz] = [d(3), d(31), d(67)]; v.x += dx * amp; v.y += dy * amp * 0.7; v.z += dz * amp; }
      pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); col.push(c.r * shade, c.g * shade, c.b * shade); surf.push(...s);
    }
  }
  if (lumpy) soften(pos, nor);
  const geo = new THREE.BufferGeometry();
  for (const [name, list, w] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['surf', surf, 4]]) geo.setAttribute(name, new THREE.Float32BufferAttribute(list, w));
  const m = new THREE.Mesh(geo, glow === 'hero' ? hero : kind === 'fur' ? furry : painted);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
// Works out fresh normals after a shape has been pushed around, sharing them between touching corners.
function soften(pos, nor) {
  const sums = new Map(), keys = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < pos.length; i += 9) {
    a.set(pos[i], pos[i + 1], pos[i + 2]); b.set(pos[i + 3], pos[i + 4], pos[i + 5]).sub(a); c.set(pos[i + 6], pos[i + 7], pos[i + 8]).sub(a); b.cross(c);
    for (let j = 0; j < 9; j += 3) { const k = Math.round(pos[i + j] * 500) * 73856093 + Math.round(pos[i + j + 1] * 500) * 19349663 + Math.round(pos[i + j + 2] * 500) * 83492791; let s = sums.get(k); if (!s) sums.set(k, s = [0, 0, 0]); s[0] += b.x; s[1] += b.y; s[2] += b.z; keys.push(s); }
  }
  keys.forEach((s, i) => { const l = Math.hypot(...s) || 1; nor[i * 3] = s[0] / l; nor[i * 3 + 1] = s[1] / l; nor[i * 3 + 2] = s[2] / l; });
}

const eyes = (y, z, w, s = 0.05) => both((k) => P('ball', '#17202e', s, [k * w, y, z]));

// Animals stand on y = 0 and look toward +z.
// Each returns { body, move(t) } where move() makes it hop, flap, or waddle.
const wingPair = (color, tip, span, chord, y, z) => both((k) => {
  const g = group(
    P('box', color, [span * 0.6, 0.06, chord], [k * span * 0.3, 0, 0]),
    P('box', tip, [span * 0.45, 0.05, chord * 0.7], [k * span * 0.78, 0, -chord * 0.1]));
  g.position.set(0, y, z); g.userData.k = k; return g;
});
const flapper = (still, wings, speed = 5, reach = 0.45) => {
  const body = group(bake(group(still)), wings);
  return { body, move: (t) => wings.forEach((w) => { w.rotation.z = w.userData.k * (Math.sin(t * speed) * reach + 0.1); }) };
};
const hopper = (g, speed, height) => { const inner = bake(g), body = group(inner); return { body, move: (t) => { inner.position.y = Math.abs(Math.sin(t * speed)) * height; } }; };

export const ANIMALS = {
  kangaroo() {
    const f = '#c4703a', d = '#a85a2c', l = '#f0c79a';
    return hopper(group(
      P('ball', f, [0.55, 0.8, 0.6], [0, 1.05, -0.05], [0.25, 0, 0]), P('ball', f, [0.36, 0.55, 0.36], [0, 1.75, 0.18]),
      P('ball', l, [0.38, 0.55, 0.2], [0, 1.05, 0.45]), P('ball', f, [0.25, 0.27, 0.36], [0, 2.35, 0.34]),
      P('ball', d, [0.13, 0.12, 0.14], [0, 2.28, 0.68]), eyes(2.44, 0.56, 0.19),
      both((k) => [P('cone', d, [0.1, 0.5, 0.06], [k * 0.17, 2.8, 0.22], [0, 0, -k * 0.2]), P('ball', d, [0.24, 0.46, 0.5], [k * 0.45, 0.62, -0.05]),
        P('box', d, [0.18, 0.13, 0.85], [k * 0.45, 0.07, 0.25]), P('box', d, [0.1, 0.5, 0.1], [k * 0.34, 1.5, 0.45], [-0.7, 0, 0])]),
      P('cone', d, [0.2, 1.7, 0.2], [0, 0.42, -1.1], [-1.75, 0, 0]),
      P('ball', f, [0.17, 0.18, 0.17], [0, 1.35, 0.68]), both((k) => P('cone', d, [0.05, 0.2, 0.04], [k * 0.09, 1.58, 0.66])), eyes(1.39, 0.83, 0.08, 0.03)), 5, 0.9);
  },
  koala() {
    const f = '#8f9bad', l = '#e4e9f0';
    const g = group(
      P('cyl', '#d9c4a5', [0.3, 5.2, 0.3], [0, 2.6, -0.45]), P('cyl', '#d9c4a5', [0.16, 1.8, 0.16], [0.7, 4.5, -0.45], [0, 0, -0.9]),
      P('ball', '#4f8f4a', [1.3, 0.8, 1.1], [0.2, 5.5, -0.5]), P('ball', '#66a657', [0.9, 0.6, 0.8], [1.4, 5.1, -0.4]),
      P('ball', f, [0.62, 0.72, 0.5], [0, 2.7, 0]), P('ball', l, [0.4, 0.5, 0.2], [0, 2.6, 0.38]),
      P('ball', f, [0.56, 0.5, 0.45], [0, 3.55, 0.12]), P('ball', '#2a3140', [0.13, 0.2, 0.13], [0, 3.5, 0.58]), eyes(3.66, 0.5, 0.24, 0.06),
      both((k) => [P('ball', f, [0.32, 0.32, 0.14], [k * 0.6, 3.9, 0.05]), P('ball', l, [0.18, 0.18, 0.1], [k * 0.6, 3.88, 0.15]),
        P('box', f, [0.24, 0.24, 0.75], [k * 0.5, 2.95, -0.2], [0, k * 0.5, 0]), P('ball', f, [0.25, 0.25, 0.35], [k * 0.46, 2.15, 0.1])]));
    const inner = bake(g), body = group(inner);
    return { body, move: (t) => { inner.rotation.z = Math.sin(t * 1.4) * 0.03; } };
  },
  emu() {
    const f = '#8a6c55', d = '#6b5243';
    const neck = group(P('cyl', '#7f9fb5', [0.11, 1.3, 0.11], [0, 0.6, 0.1], [0.12, 0, 0]), P('ball', d, [0.2, 0.2, 0.26], [0, 1.32, 0.22]),
      P('cone', '#2f2a28', [0.09, 0.32, 0.06], [0, 1.28, 0.55], [1.6, 0, 0]), eyes(1.38, 0.34, 0.16, 0.05), P('cone', d, [0.14, 0.3, 0.14], [0, 1.55, 0.12]));
    const head = bake(neck); head.position.set(0, 1.9, 0.6);
    const legs = both((k) => { const g = bake(group(P('box', '#8a7660', [0.12, 1.25, 0.12], [0, -0.6, 0]), P('box', '#8a7660', [0.28, 0.08, 0.42], [0, -1.22, 0.12]))); g.position.set(k * 0.28, 1.28, 0); g.userData.k = k; return g; });
    const body = group(bake(group(P('ball', f, [0.7, 0.65, 1.0], [0, 1.75, 0]), P('ball', d, [0.6, 0.55, 0.6], [0, 1.7, -0.65]), P('cone', d, [0.45, 0.8, 0.35], [0, 1.45, -1.15], [-2.3, 0, 0]))), head, legs);
    return { body, move: (t) => { legs.forEach((l) => { l.rotation.x = Math.sin(t * 11) * 0.7 * l.userData.k; }); head.rotation.x = Math.sin(t * 11) * 0.1; } };
  },
  cockatoo() {
    return flapper([P('ball', '#ffffff', [0.36, 0.36, 0.65], [0, 0, 0]), P('ball', '#ffffff', [0.3, 0.3, 0.3], [0, 0.26, 0.6]),
      P('cone', '#39424f', [0.1, 0.24, 0.1], [0, 0.2, 0.92], [1.9, 0, 0]), eyes(0.32, 0.8, 0.2, 0.045),
      [0, 1, 2].map((i) => P('cone', '#ffd21f', [0.09, 0.55, 0.05], [0, 0.62 - i * 0.02, 0.52 - i * 0.16], [-0.35 - i * 0.4, 0, 0])),
      P('box', '#fdf3c4', [0.4, 0.05, 0.75], [0, -0.02, -0.85])], wingPair('#ffffff', '#fff1a8', 1.35, 0.7, 0.1, 0), 8, 0.6);
  },
  penguin() {
    const g = group(P('ball', '#1f2c46', [0.6, 1.05, 0.55], [0, 1.1, 0]), P('ball', '#ffffff', [0.47, 0.85, 0.3], [0, 1.02, 0.32]),
      P('ball', '#1f2c46', [0.38, 0.38, 0.38], [0, 2.25, 0]), P('cone', '#f08a24', [0.08, 0.42, 0.08], [0, 2.22, 0.5], [1.6, 0, 0]),
      both((k) => [P('ball', '#ffc62e', [0.1, 0.2, 0.16], [k * 0.32, 2.05, 0.1]), P('box', '#1f2c46', [0.1, 0.95, 0.36], [k * 0.66, 1.2, 0], [0, 0, k * 0.28]), P('box', '#f08a24', [0.28, 0.1, 0.45], [k * 0.25, 0.05, 0.2])]),
      both((k) => P('ball', '#ffffff', 0.075, [k * 0.17, 2.36, 0.31])), eyes(2.36, 0.37, 0.17, 0.045),
      P('ball', '#a9b4c4', [0.24, 0.3, 0.2], [0, 0.42, 0.55]), P('ball', '#ffffff', [0.13, 0.13, 0.08], [0, 0.6, 0.7]), eyes(0.63, 0.77, 0.05, 0.022));
    const inner = bake(g), body = group(inner);
    return { body, move: (t) => { inner.rotation.z = Math.sin(t * 5) * 0.13; } };
  },
  seal() {
    const f = '#7d8a9c', d = '#5f6c80';
    const g = group(P('ball', f, [0.75, 0.6, 1.4], [0, 0.55, -0.2]), P('ball', '#c3ccd8', [0.6, 0.45, 1.15], [0, 0.42, -0.1]), P('ball', f, [0.46, 0.44, 0.48], [0, 1.02, 1.05]),
      P('ball', '#d8dee7', [0.24, 0.17, 0.16], [0, 0.92, 1.45]), P('ball', '#17202e', [0.08, 0.06, 0.06], [0, 1.02, 1.6]), eyes(1.16, 1.42, 0.2, 0.075),
      both((k) => [P('box', d, [0.75, 0.1, 0.36], [k * 0.85, 0.2, 0.35], [0, k * 0.5, 0]), P('box', d, [0.3, 0.1, 0.65], [k * 0.22, 0.35, -1.75], [0, -k * 0.35, 0])]));
    const inner = bake(g), body = group(inner);
    return { body, move: (t) => { inner.rotation.x = Math.sin(t * 1.8) * 0.06; } };
  },
  whale() {
    const f = '#3f6ea8', l = '#b9d2ea';
    const g = group(P('ball', f, [1.7, 1.35, 4.2], [0, 0, 0]), P('ball', l, [1.45, 1.0, 3.4], [0, -0.5, 0.5]), P('ball', f, [1.1, 0.8, 2.2], [0, 0.1, -3.6]),
      eyes(0.1, 2.9, 1.1, 0.13), both((k) => [P('box', '#335c90', [2.0, 0.16, 0.8], [k * 2.1, -0.6, 1.2], [0, k * 0.4, k * -0.35]), P('box', '#335c90', [1.6, 0.14, 0.9], [k * 0.8, 0.2, -5.8], [0, -k * 0.5, 0])]),
      P('cone', '#335c90', [0.2, 0.6, 0.6], [0, 1.3, -2.6]));
    const inner = bake(g), body = group(inner);
    return { body, move: (t) => { const k = Math.sin(t * 0.9); inner.position.y = k * 3.6 - 1.2; inner.rotation.x = -Math.cos(t * 0.9) * 0.55; } };
  },
  albatross() {
    return flapper([P('ball', '#ffffff', [0.38, 0.36, 0.9], [0, 0, 0]), P('ball', '#ffffff', [0.28, 0.28, 0.32], [0, 0.18, 0.88]), P('cone', '#f3a765', [0.09, 0.45, 0.09], [0, 0.14, 1.3], [1.7, 0, 0]),
      eyes(0.26, 1.06, 0.18, 0.045), P('box', '#ffffff', [0.36, 0.06, 0.5], [0, 0, -1.0])], wingPair('#ffffff', '#2c3a52', 3.1, 0.55, 0.12, 0.1), 1.6, 0.14);
  },
  condor() {
    return flapper([P('ball', '#3c465c', [0.45, 0.42, 0.95], [0, 0, 0]), P('ball', '#ffffff', [0.36, 0.34, 0.2], [0, 0.12, 0.72]), P('ball', '#d98a7a', [0.2, 0.2, 0.28], [0, 0.18, 1.0]),
      P('cone', '#f2e6d0', [0.08, 0.26, 0.08], [0, 0.12, 1.32], [1.9, 0, 0]), eyes(0.24, 1.12, 0.15, 0.04), P('box', '#3c465c', [0.7, 0.06, 0.8], [0, 0, -1.1]),
      both((k) => P('box', '#f4f6f8', [1.0, 0.05, 0.35], [k * 0.95, 0.17, 0.05]))], wingPair('#465270', '#2c3548', 2.7, 0.95, 0.12, 0), 1.7, 0.13);
  },
  flamingo() {
    const f = '#ff86a5', d = '#f25f88';
    const g = group(both((k) => P('box', '#f7a3b6', [0.08, 1.7, 0.08], [k * 0.18, 0.85, 0])), P('ball', f, [0.5, 0.48, 0.8], [0, 1.95, 0]), P('cone', d, [0.4, 0.7, 0.3], [0, 1.95, -0.85], [-1.7, 0, 0]),
      P('cyl', f, [0.11, 0.9, 0.11], [0, 2.5, 0.7], [0.5, 0, 0]), P('cyl', f, [0.1, 0.85, 0.1], [0, 3.2, 0.72], [-0.4, 0, 0]), P('ball', f, [0.2, 0.2, 0.26], [0, 3.62, 0.68]),
      P('cone', '#ffffff', [0.1, 0.3, 0.09], [0, 3.52, 0.98], [2.1, 0, 0]), P('cone', '#1f2632', [0.07, 0.22, 0.07], [0, 3.36, 1.08], [2.7, 0, 0]), eyes(3.68, 0.82, 0.16, 0.045), both((k) => P('ball', d, [0.14, 0.34, 0.62], [k * 0.45, 2.0, -0.1])));
    const inner = bake(g), body = group(inner);
    return { body, move: (t) => { inner.rotation.x = Math.sin(t * 1.5) * 0.05; inner.rotation.z = Math.sin(t * 1.1) * 0.04; } };
  },
  guanaco() {
    const f = '#cf8d4f', l = '#fbead2';
    const neck = bake(group(P('taper', f, [0.24, 1.35, 0.24], [0, 0.6, 0], [0.15, 0, 0]), P('ball', '#8c8f98', [0.22, 0.24, 0.36], [0, 1.4, 0.22]), P('ball', '#6f727c', [0.12, 0.12, 0.12], [0, 1.33, 0.54]),
      both((k) => P('cone', f, [0.08, 0.38, 0.05], [k * 0.13, 1.78, 0.08])), eyes(1.48, 0.42, 0.18, 0.055)));
    neck.position.set(0, 1.75, 0.75);
    const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([k, e]) => { const g = bake(group(P('box', l, [0.17, 1.25, 0.17], [0, -0.6, 0]))); g.position.set(k * 0.32, 1.25, e * 0.65); g.userData.k = k * e; return g; });
    const body = group(bake(group(P('ball', f, [0.6, 0.6, 1.1], [0, 1.65, 0]), P('ball', l, [0.5, 0.42, 0.95], [0, 1.42, 0]), P('cone', f, [0.14, 0.45, 0.14], [0, 1.85, -1.15], [-2.2, 0, 0]))), neck, legs);
    return { body, move: (t) => { legs.forEach((q) => { q.rotation.x = Math.sin(t * 9) * 0.55 * q.userData.k; }); neck.rotation.x = Math.sin(t * 9) * 0.06; } };
  },
  pudu() {
    const f = '#a5532e', d = '#7f3d20';
    return hopper(group(P('ball', f, [0.45, 0.45, 0.75], [0, 0.95, 0]), [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([k, e]) => P('box', d, [0.12, 0.65, 0.12], [k * 0.24, 0.32, e * 0.42])),
      P('ball', f, [0.22, 0.4, 0.24], [0, 1.3, 0.6], [0.4, 0, 0]), P('ball', f, [0.28, 0.27, 0.36], [0, 1.68, 0.85]), P('ball', '#2a1a14', [0.1, 0.08, 0.08], [0, 1.62, 1.2]),
      both((k) => [P('ball', d, [0.17, 0.2, 0.07], [k * 0.33, 1.85, 0.7], [0, 0, -k * 0.5]), P('cone', '#e8d3b0', [0.05, 0.22, 0.05], [k * 0.1, 2.0, 0.78])]), eyes(1.76, 1.08, 0.2, 0.07)), 4, 0.22);
  },
};

// Scenery. Each maker takes a 0..1 random function.
export const PROPS = {
  redrock: (r) => group(P('rock', '#c8502c', [2.6 + r() * 2, 1.8 + r() * 2.2, 2.4], [0, 1, 0], [0, r() * 3, 0]), P('rock', '#dd6a3a', [1.6, 1.2 + r(), 1.7], [2, 0.6, 0.6], [0, r() * 3, 0])),
  gumtree: (r) => { const h = 4 + r() * 2.5; return group(P('cyl', '#efe2cf', [0.24, h, 0.24], [0, h / 2, 0], [0, 0, 0.06]), P('cyl', '#e2d1b8', [0.13, 2.2, 0.13], [0.8, h * 0.75, 0], [0, 0, -0.8]),
    P('ball', '#5d9a55', [1.9, 1.1, 1.7], [-0.3, h + 0.4, 0]), P('ball', '#77ad5c', [1.3, 0.8, 1.2], [1.5, h * 0.95, 0.3]), P('ball', '#4c8650', [1.1, 0.8, 1.2], [-1.5, h - 0.2, 0.2])); },
  bush: (r) => group(P('ball', '#8fa552', [0.9, 0.6, 0.8], [0, 0.4, 0]), P('ball', '#a6b45c', [0.6, 0.45, 0.6], [0.7, 0.3, 0.2], [0, r(), 0])),
  termite: (r) => group(P('cone', '#b5532f', [0.7, 2 + r() * 1.6, 0.7], [0, 1.2, 0]), P('cone', '#a54827', [0.45, 1.3, 0.45], [0.6, 0.6, 0.1])),
  island: (r) => group(P('ball', '#f7e2ae', [4.2, 0.9, 3.4], [0, 0, 0]), P('ball', '#6fb560', [2.6, 1.2, 2.1], [0, 0.6, 0]), P('taper', '#a8784d', [0.2, 3.4, 0.2], [0.8, 2.2, 0], [0, 0, -0.16]),
    [0, 1, 2, 3, 4].map((i) => P('box', i % 2 ? '#4fa05a' : '#65b562', [1.9, 0.08, 0.5], [1.1 + Math.cos(i * 1.257) * 0.8, 3.85, Math.sin(i * 1.257) * 0.8], [0, -i * 1.257, -0.3]))),
  coral: (r) => group(P('taper', '#ff7f6b', [0.3, 1.8, 0.3], [0, 0.3, 0], [0.2, 0, 0.3]), P('taper', '#ffb648', [0.26, 1.4, 0.26], [0.7, 0.2, 0.3], [0, 0, -0.4]), P('ball', '#f0609a', [0.7, 0.5, 0.7], [-0.7, 0.1, 0.3])),
  sailboat: () => group(P('box', '#e2483d', [1.1, 0.6, 2.8], [0, 0.3, 0]), P('cyl', '#7a5a3c', [0.08, 4, 0.08], [0, 2.4, 0]), P('cone', '#ffffff', [0.1, 3.2, 1.3], [0, 2.7, -0.7])),
  iceberg: (r) => group(P('rock', '#e9f6ff', [3 + r() * 2.5, 3 + r() * 4, 3], [0, 0.8, 0], [r(), r() * 3, 0]), P('rock', '#bfe3fa', [2.2, 1.5 + r() * 2, 2], [2.4, 0.3, 0.8], [0, r() * 3, r()])),
  floe: (r) => group(P('cyl', '#f4fbff', [2.6 + r() * 2, 0.5, 2.2 + r()], [0, 0, 0], [0, r() * 3, 0])),
  snowmound: (r) => group(P('ball', '#ffffff', [2.4 + r() * 1.5, 1 + r(), 2], [0, 0.2, 0]), P('ball', '#dcefff', [1.4, 0.7, 1.4], [1.9, 0.1, 0.5])),
  flag: () => group(P('cyl', '#e2483d', [0.07, 2.6, 0.07], [0, 1.3, 0]), P('box', '#ff9d2e', [1.0, 0.6, 0.05], [0.5, 2.2, 0])),
  icespike: (r) => group(P('cone', '#cfeaff', [1.3, 4 + r() * 4, 1.2], [0, 2, 0], [0, 0, 0.08]), P('cone', '#a9d6f5', [0.9, 2.6 + r() * 2, 0.9], [1.2, 1.2, 0.4], [0, 0, -0.15])),
  tower: (r) => { const h = 12 + r() * 9; return group(P('taper', '#8b86a6', [3, h, 2.6], [0, h / 2 - 1, 0], [0, r() * 3, 0.04]), P('taper', '#a39dbb', [2.1, h * 0.72, 2], [3.2, h * 0.32, 1], [0, r() * 3, -0.05]), P('taper', '#f3f6fc', [1.72, h * 0.12, 1.5], [-0.45, h * 0.99 - 1, 0], [0, 0, 0.04])); },
  lenga: (r) => { const h = 2.4 + r() * 1.4; return group(P('cyl', '#7a5a45', [0.17, h, 0.17], [0, h / 2, 0]), P('ball', '#e2703a', [1.2, 1, 1.1], [0, h + 0.4, 0]), P('ball', '#f0a13c', [0.8, 0.7, 0.8], [0.8, h + 0.1, 0.3])); },
  tussock: () => group([0, 1, 2, 3, 4].map((i) => P('cone', i % 2 ? '#e9c65a' : '#d6ab42', [0.16, 1.1, 0.16], [Math.cos(i * 1.26) * 0.3, 0.45, Math.sin(i * 1.26) * 0.3], [Math.sin(i * 1.26) * 0.4, 0, -Math.cos(i * 1.26) * 0.4]))),
  cactus: (r) => { const h = 2.6 + r() * 1.8; return group(P('cyl', '#4f9b63', [0.36, h, 0.36], [0, h / 2, 0]), P('ball', '#5fae70', 0.36, [0, h, 0]), both((k) => [P('box', '#4f9b63', [0.6, 0.3, 0.3], [k * 0.55, h * 0.5, 0]), P('cyl', '#5fae70', [0.2, 1.1, 0.2], [k * 0.85, h * 0.5 + 0.5, 0])]), P('ball', '#ff7aa0', 0.16, [0, h + 0.38, 0])); },
  saltrock: (r) => group(P('rock', '#f6e9ee', [1.5 + r(), 0.8 + r() * 0.6, 1.3], [0, 0.2, 0], [0, r() * 3, 0]), P('rock', '#ffd5df', [0.9, 0.5, 0.8], [1.3, 0.1, 0.4])),
  volcano: () => group(P('taper', '#9a6a72', [9, 13, 9], [0, 5, 0]), P('taper', '#f7f7fb', [5.7, 2.4, 5.7], [0, 11, 0]), P('ball', '#ffffff', [2.2, 1.4, 2], [1.2, 14.5, 0]), P('ball', '#f1f1f6', [1.6, 1, 1.5], [3.4, 16.4, 0])),
};

export const MADE_OF = { redrock: 'rock', termite: 'rock', tower: 'rock', saltrock: 'rock', volcano: 'rock', gumtree: 'plant', bush: 'plant', island: 'plant', lenga: 'plant', tussock: 'plant', coral: 'paint', cactus: 'paint', sailboat: 'paint', flag: 'cloth', iceberg: 'ice', icespike: 'ice', floe: 'snow', snowmound: 'snow' };

// Things to fly around, built 1 unit wide and 1 tall so they can be stretched.
export const PILLARS = {
  outback: ['#c04a28', '#d9653a', '#e88950'], reef: ['#b98d62', '#d3a875', '#7dbb68'], ice: ['#a9d6f5', '#cfeaff', '#ffffff'],
  peaks: ['#93b9dd', '#c6e1f6', '#ffffff'], granite: ['#77728f', '#938eac', '#f3f6fc'], desert: ['#c0705a', '#d98d6b', '#f0b483'],
};
const icy = (style) => (/ice|peaks/.test(style) ? 'ice' : style === 'candy' ? 'paint' : 'rock');
export function pillar(style, r, h, rnd) {
  if (style === 'city') {        // a small skyscraper that steps in toward the top
    const wall = ['#c0573f', '#d9a441', '#3f8f9c'][Math.floor(rnd() * 3)], bits = [], tall = h + 1;
    [[1.9, 0, 0.7], [1.5, 0.7, 0.9], [1.05, 0.9, 1]].forEach(([w, from, to]) => {
      const lo = from * tall - 1, up = (to - from) * tall, side = w * r; bits.push(P('box', wall, [side, up, side], [0, lo + up / 2, 0]), P('box', '#fff3dc', [side * 1.08, 0.24, side * 1.08], [0, lo + up, 0]));
      for (let y = lo + 1.5; y < lo + up - 0.6; y += 1.25) bits.push(P('box', '#ffe9a0', [side * 0.74, 0.55, side * 1.03], [0, y, 0]), P('box', '#ffe9a0', [side * 1.03, 0.55, side * 0.74], [0, y, 0]));
    });
    return bake(group(...bits), 'paint');
  }
  const cols = PILLARS[style], n = Math.max(4, Math.round(h / 2.4)), step = (h + 1.5) / n;      // a stack of weathered layers
  return bake(group(Array.from({ length: n }, (_, i) => {
    const u = i / (n - 1), wide = r * (1.35 - 0.55 * u + (rnd() - 0.5) * 0.3) * (i === n - 1 ? 1.15 : 1);
    return P('cyl', cols[Math.min(2, Math.floor(u * 2.6 + rnd() * 0.5))], [wide, step * 1.06, wide * (0.85 + rnd() * 0.3)], [(rnd() - 0.5) * r * 0.22, (i + 0.5) * step - 1.5, 0], [(rnd() - 0.5) * 0.08, rnd() * 3, (rnd() - 0.5) * 0.08]);
  })), icy(style));
}
export function arch(style, w, h) {
  const [a, b, c] = PILLARS[style];
  if (style === 'city') return bake(group(both((k) => P('box', '#8a94a6', [1.5, h + 2, 1.8], [k * (w + 1.3), h / 2 - 1, 0])), P('box', '#e0982f', [w * 2 + 5.4, 1.3, 2.4], [0, h + 0.7, 0]), ...[-0.75, -0.25, 0.25, 0.75].map((k) => P('box', '#20304f', [w * 0.24, 0.6, 2.5], [k * w, h + 0.7, 0])), both((k) => P('box', '#fff3dc', [1.9, 0.5, 2.2], [k * (w + 1.3), h + 1.8, 0]))), 'paint');
  return bake(group(both((k) => P('taper', a, [1.7, h + 2, 1.7], [k * (w + 1.3), h / 2 - 1, 0])), P('box', b, [w * 2 + 5.4, 1.7, 2.6], [0, h + 0.7, 0], [0, 0, 0.02]), P('box', c, [w * 2 + 3.6, 0.7, 2.2], [0, h + 1.8, 0], [0, 0, 0.02])), icy(style));
}
export function hurdle(kind, w) {
  if (kind === 'ice') return bake(group(P('box', '#a9d6f5', [w, 0.9, 0.9], [0, 0.45, 0], [0, 0.03, 0]), P('box', '#ffffff', [w * 0.96, 0.22, 1.0], [0, 0.95, 0], [0, 0.03, 0])), 'ice');
  const c = kind === 'stone' ? ['#8c8a8e', '#aaa7ab'] : ['#8b5a3a', '#e0b98a'];
  return bake(group(P('cyl', c[0], [0.5, w, 0.5], [0, 0.5, 0], [0, 0, Math.PI / 2]), both((k) => P('cyl', c[1], [0.42, 0.06, 0.42], [k * w / 2, 0.5, 0], [0, 0, Math.PI / 2]))), kind === 'stone' ? 'rock' : 'bark');
}

export const coinModel = () => {
  const round = plain.on ? 16 : 36;
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.2 : 0.44, a = i * Math.PI / 5 + Math.PI / 2; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const glow = (color, emissive, up) => new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: up, metalness: 0.35, roughness: 0.22 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.16, round), glow('#ffc21a', '#ffb000', 0.3)); disc.rotation.x = Math.PI / 2;
  const mark = new THREE.Mesh(new THREE.ExtrudeGeometry(star, { depth: 0.24, bevelEnabled: false }), glow('#fff3b0', '#ffd75a', 0.75)); mark.position.z = -0.12;
  const edge = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.09, plain.on ? 5 : 10, round), disc.material); [disc, mark, edge].forEach((m) => { m.castShadow = true; });
  return group(disc, mark, edge);
};
export const gemModel = () => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), new THREE.MeshStandardMaterial({ color: '#ff4fa0', emissive: '#ff1f86', emissiveIntensity: 0.75, metalness: 0.1, roughness: 0.06, flatShading: true })); m.scale.y = 1.25; return group(m); };

export function chestModel() {
  const wood = '#a5642f', gold = '#ffc62e';
  const base = bake(group(P('box', wood, [3.4, 1.7, 2.2], [0, 0.85, 0]), P('box', gold, [3.55, 0.22, 2.35], [0, 1.6, 0]), both((k) => P('box', gold, [0.3, 1.72, 2.32], [k * 1.2, 0.86, 0])), P('box', gold, [0.6, 0.75, 0.2], [0, 1.35, 1.15])), 'chest');
  const lid = bake(group(P('box', '#b87339', [3.4, 0.55, 2.2], [0, 0.28, 1.1]), P('box', '#c5834a', [3.4, 0.4, 1.5], [0, 0.72, 1.1]), both((k) => P('box', gold, [0.3, 0.98, 2.3], [k * 1.2, 0.46, 1.1]))), 'chest');
  const hinge = group(lid); hinge.position.set(0, 1.7, -1.1);
  const loot = bake(group(P('ball', gold, [1.4, 0.7, 0.85], [0, 1.65, 0]), P('rock', '#ff4fa0', 0.35, [0.5, 2.3, 0.3]), P('rock', '#31c4d8', 0.3, [-0.6, 2.2, 0.2]), P('rock', '#7bd14a', 0.26, [0.05, 2.45, -0.2])), 'chest');
  loot.visible = false;
  const g = group(base, hinge, loot);
  g.userData = { hinge, loot };
  return g;
}

export const cloudModel = (r) => bake(group(Array.from({ length: 9 }, (_, i) => { const u = i / 8 * 2 - 1, k = 1 - u * u * 0.7; return P('ball', '#ffffff', [1.9 * k + 0.5, (1.1 + r() * 0.7) * k + 0.35, 1.5 * k + 0.4], [u * 4.4 + r() * 0.5, (r() * 0.7 - 0.1) * k, (r() - 0.5) * 1.8]); })), 'cloud', true);

// The players. Wings are strapped to real arms, so the character's arms copy the player's arms exactly.
export const PLAYER_COLORS = [
  { name: 'Yellow', main: '#ffb51f', dark: '#e07c00', wing: ['#ffd23f', '#ff9f1c', '#ff6b35'] },
  { name: 'Pink', main: '#f0408c', dark: '#b51e68', wing: ['#ff8fc0', '#f0408c', '#a53cc0'] },
  { name: 'Green', main: '#2fb86a', dark: '#12824a', wing: ['#a8e05f', '#2fb86a', '#118a8f'] },
  { name: 'Blue', main: '#2f7fe8', dark: '#174fa3', wing: ['#8cc6ff', '#2f7fe8', '#2346b8'] },
];

export class Flyer {
  constructor(i) {
    const c = PLAYER_COLORS[i], skin = c.skin ?? '#e2a67a';
    this.g = new THREE.Group(); this.lean = new THREE.Group(); this.g.add(this.lean);
    this.torso = new THREE.Group(); this.lean.add(this.torso);
    const still = bake(group(P('taper', c.main, [0.44, 0.95, 0.3], [0, -0.42, 0], [Math.PI, 0, 0]), P('box', '#fff4dc', [0.5, 0.52, 0.2], [0, -0.3, 0.32]), P('box', c.dark, [0.56, 0.12, 0.24], [0, -0.32, 0.33]), P('box', '#33415c', [0.62, 0.2, 0.44], [0, -0.92, 0])), 'cloth', 'hero');
    const head = bake(group(P('ball', skin, 0.36, [0, 0.48, 0]), P('ball', c.dark, [0.4, 0.36, 0.4], [0, 0.56, 0.04]), P('ball', '#fff4dc', 0.1, [0, 0.95, 0.04]), both((k) => P('ball', c.main, [0.1, 0.16, 0.14], [k * 0.38, 0.46, 0.02])),
      P('box', '#33415c', [0.6, 0.14, 0.1], [0, 0.6, -0.34]), both((k) => P('ball', '#bfeaff', [0.13, 0.12, 0.08], [k * 0.15, 0.6, -0.38]))), 'cloth', 'hero');
    this.head = head; this.torso.add(still, head);
    this.legs = both((k) => {
      const hip = new THREE.Group(); hip.position.set(k * 0.18, -0.98, 0);
      const knee = new THREE.Group(); knee.position.y = -0.46;
      hip.add(bake(group(P('box', '#33415c', [0.22, 0.5, 0.24], [0, -0.23, 0])), 'cloth', 'hero'), knee);
      knee.add(bake(group(P('box', '#33415c', [0.18, 0.42, 0.2], [0, -0.2, 0]), P('box', c.main, [0.26, 0.2, 0.44], [0, -0.45, -0.07])), 'cloth', 'hero'));
      this.torso.add(hip); hip.userData = { k, knee }; return hip;
    });
    this.scarf = [0, 1, 2].map((j) => { const s = P('box', j % 2 ? '#ffffff' : '#e2483d', [0.24 - j * 0.03, 0.05, 0.46], [0, 0.12, 0.42 + j * 0.44]); this.lean.add(s); return s; });
    this.arms = both((k) => {
      const up = new THREE.Group(); up.position.set(k * 0.42, 0, 0);
      const fore = new THREE.Group(); fore.position.x = k * 0.62;
      const wingU = new THREE.Group(), wingF = new THREE.Group();
      let layer = 0;
      const feather = (x, len, col, w = 0.3) => P('box', col, [w, len, 0.05], [k * x, -len / 2 - 0.05, (layer++ % 2) * 0.07 - 0.035], [0, 0, k * 0.08]);
      wingU.add(bake(group(P('box', c.main, [0.66, 0.2, 0.2], [k * 0.3, 0, 0]), feather(0.1, 0.95, c.wing[0]), feather(0.36, 1.1, c.wing[1]), feather(0.6, 1.2, c.wing[0])), 'cloth', 'hero'));
      wingF.add(bake(group(P('box', c.main, [0.62, 0.17, 0.17], [k * 0.3, 0, 0]), P('ball', skin, 0.13, [k * 0.68, 0, 0]), feather(0.18, 1.22, c.wing[1]), feather(0.42, 1.12, c.wing[0]), feather(0.66, 0.92, c.wing[1]), feather(0.88, 0.62, c.wing[2], 0.26)), 'cloth', 'hero'));
      up.add(wingU, fore); fore.add(wingF); this.lean.add(up);
      return { k, up, fore, wingU, wingF };
    });
    this.g.traverse((o) => { o.receiveShadow = false; });
    this.phase = 0; this.prone = 0; this.a = [[-1.2, -1.2], [-1.2, -1.2]];
  }

  // mode: 'fly' or 'run'.  c: the player's controls.
  update(dt, t, { mode, c, roll = 0, dive = 0, air = 0, pace = 0 }) {
    const k = (tau) => 1 - Math.exp(-dt / tau);
    this.prone += k(0.25) * ((mode === 'fly' ? 0.95 + dive * 0.4 : 0.06 + pace * 0.16) - this.prone);
    this.torso.rotation.x = -this.prone;
    this.head.rotation.x = this.prone * 0.6;
    this.lean.rotation.z += k(0.12) * (-roll * 0.5 - this.lean.rotation.z);
    this.arms.forEach((arm, i) => {
      const w = i ? c.armR : c.armL, a = this.a[i];
      const turn = (from, to) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k(0.05);
      a[0] = turn(a[0], w.up); a[1] = turn(a[1], w.fore);
      arm.up.rotation.z = arm.k * a[0]; arm.fore.rotation.z = arm.k * (a[1] - a[0]);
      arm.wingU.rotation.x = arm.wingF.rotation.x = -this.prone * 0.92;
    });
    this.phase += dt * (4 + pace * 12) * (pace > 0.04 ? 1 : 0);
    this.legs.forEach((leg) => {
      const s = Math.sin(this.phase) * leg.userData.k, move = Math.min(1, pace * 2);
      const thigh = mode === 'fly' ? 0.08 * Math.sin(t * 7) * leg.userData.k : air > 0.1 ? 0.7 : s * 0.95 * move;
      const shin = mode === 'fly' ? -0.1 : air > 0.1 ? -1.2 : -(0.15 + Math.max(0, -s) * 1.3) * move;
      leg.rotation.x += k(0.05) * (thigh - leg.rotation.x);
      leg.userData.knee.rotation.x += k(0.05) * (shin - leg.userData.knee.rotation.x);
    });
    this.scarf.forEach((s, j) => { s.position.y = 0.16 + Math.sin(t * 9 - j * 1.2) * 0.07 * (j + 1); s.rotation.x = Math.sin(t * 9 - j * 1.2) * 0.25; });
  }
}
