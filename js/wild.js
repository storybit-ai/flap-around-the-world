// Hawaii's big nature: the coral reef, the volcanoes and the lava river. Photographs from art/ on real shapes.
// Importing this file adds them to PLACES (see places.js), so a leg in countries.js can lay them along the way.
import * as THREE from 'three';
import { P, group, bake, PROPS, MADE_OF } from './models.js';
import { noise3, mix, smooth, shared, softDot } from './surfaces.js';
import { PLACES, WHOLE, LONG, photo, once, standard, stretch } from './places.js';

const pick = (r, a) => a[Math.floor(r() * a.length)];

// --- the reef ---------------------------------------------------------------------
const CORALS = [['coral1', 1.35], ['coral2', 0.95], ['coral3', 1.12], ['coral4', 1.51]];      // picture, and how wide it is for its height
// Two crossed pictures. The top sways a little, as if a wave were passing over.
const crossed = (wide) => once('crossed' + wide, () => {
  const pos = [], nor = [], uv = [], idx = [];
  for (const a of [0.3, 0.3 + Math.PI / 2]) { const k = pos.length / 3, c = Math.cos(a) * wide / 2, s = Math.sin(a) * wide / 2; pos.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s); for (let i = 0; i < 4; i++) nor.push(0, 0.8, 0.6); uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
});
const living = (name) => once('living:' + name, () => {
  const m = standard({ map: photo(name), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9, emissiveMap: photo(name), emissive: '#ffffff', emissiveIntensity: 0.3 }), sway = name === 'coral2' ? 0.09 : 0.02;
  m.onBeforeCompile = (s) => { s.uniforms.uTime = shared.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
      transformed.x += sin(uTime * 1.3 + instanceMatrix[3].x + instanceMatrix[3].z * .4) * position.y * position.y * ${sway.toFixed(3)};
    #endif`); };
  return m;
});
const crust = () => once('crust', () => standard({ map: photo('reefwall'), side: THREE.DoubleSide, emissiveMap: photo('reefwall'), emissive: '#ffffff', emissiveIntensity: 0.22 }));
// Pushes the points of a shape in and out, so it looks grown and not made.
function lumpy(g, much, size = 0.4) {
  const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const k = (noise3(p.getX(i) * size + 40, p.getY(i) * size + 40, p.getZ(i) * size + 40) - 0.5) * 2 * much; p.setXYZ(i, p.getX(i) + n.getX(i) * k, p.getY(i) + n.getY(i) * k, p.getZ(i) + n.getZ(i) * k); }
  g.computeVertexNormals(); return g;
}
const wrap = (g, u, v) => { const t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) * u, t.getY(i) * v); return g; };

const starfish = (c, x, y, z, s) => [0, 1, 2, 3, 4].map((i) => P('ball', c, [0.5 * s, 0.12 * s, 0.17 * s], [x + Math.cos(i * 1.257) * 0.42 * s, y, z + Math.sin(i * 1.257) * 0.42 * s], [0, -i * 1.257, 0]));
const clam = (c, x, y, z, s, a) => group(P('ball', '#e9e2d2', [0.9 * s, 0.35 * s, 0.6 * s], [0, 0, 0]), P('ball', c, [0.82 * s, 0.2 * s, 0.5 * s], [0, 0.26 * s, 0]), P('ball', '#e9e2d2', [0.9 * s, 0.5 * s, 0.16 * s], [0, 0.42 * s, -0.42 * s], [-0.5, 0, 0])).translateX(x).translateY(y).translateZ(z).rotateY(a);
const anemone = (c, x, y, z, s) => [P('ball', '#7a5670', [0.6 * s, 0.4 * s, 0.6 * s], [x, y, z]), Array.from({ length: 14 }, (_, i) => { const a = i * 2.4, q = Math.sqrt(i / 14) * 0.6; return P('cyl', c, [0.07 * s, 0.9 * s, 0.07 * s], [x + Math.cos(a) * q * s, y + 0.55 * s, z + Math.sin(a) * q * s], [Math.sin(a) * q * 0.9, 0, -Math.cos(a) * q * 0.9]); })];

function wreck() {        // an old wooden ship, resting on its side
  const parts = [], wood = ['#7a5a3e', '#6a4c35', '#8a6a48'], width = (z) => 2.9 * Math.sqrt(Math.max(0.05, 1 - (z / 9.2) ** 2));
  for (let i = 0; i < 9; i++) for (const k of [-1, 1]) for (let z = -8; z < 8; z += 2) {
    if ((i * 7 + z * 3 + k) % 11 === 0) continue;        // missing planks
    const a = 0.12 + i / 9 * 1.45, w = (width(z) + width(z + 2)) / 2; parts.push(P('box', wood[(i + z / 2 + 20) % 3], [0.16, 0.52, 2.08], [k * Math.sin(a) * w, 3 - Math.cos(a) * 3, z + 1], [0, k * Math.atan2(width(z + 2) - width(z), 2) * 0.9, k * (a - 1.57)]));
  }
  for (let z = -7; z <= 7; z += 2.8) parts.push(P('box', '#4f3826', [width(z) * 1.9, 0.2, 0.24], [0, 2.7, z]));
  parts.push(P('cyl', '#6a4c35', [0.24, 9, 0.24], [0, 6, 1], [0.16, 0, 0.1]), P('cyl', '#6a4c35', [0.13, 5, 0.13], [0, 8, 1.4], [0, 0, 1.62]), P('box', '#6a4c35', [0.2, 0.2, 4], [0, 4, -9.6], [0.5, 0, 0]), P('ball', '#ffc62e', [0.8, 0.4, 0.8], [3.8, 0, 3]), P('box', '#8a4f2a', [1.4, 0.8, 0.9], [3.8, 0.1, 3.9], [0.2, 0.4, 0]));
  return bake(group(parts), 'wood');
}
const reefTop = (x, z, side, seed) => { const a = Math.abs(x), join = Math.cos(z / LONG * Math.PI) ** 0.6; return -4.6 + smooth(9, 17, a) * 3.6 + smooth(17, 36, a) * 9 + (noise3(x * 0.16, z * 0.16 + 50, seed + side * 3) - 0.35) * 5.5 * join * smooth(9, 16, a); };
function reef(r) {
  const o = new THREE.Group(), seed = r() * 90 + 5, at = [[], [], [], []], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), parts = [];
  for (const side of [-1, 1]) {
    const g = new THREE.PlaneGeometry(1, 1, 22, 26), p = g.attributes.position, t = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const a = 8 + (p.getX(i) + 0.5) * 44, z = -p.getY(i) * LONG, x = side * a, y = reefTop(x, z, side, seed); p.setXYZ(i, x, y, z); t.setXY(i, (a + y * 0.7) / 11, z / 11); }
    if (side < 0) { const q = g.index.array; for (let i = 0; i < q.length; i += 3) [q[i], q[i + 1]] = [q[i + 1], q[i]]; }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, crust()); m.receiveShadow = true; o.add(m);
    for (let i = 0; i < 74; i++) { const x = side * (9.8 + r() ** 1.35 * 27), z = (r() - 0.5) * (LONG - 1), s = 1.9 + r() ** 2 * 4.4; at[Math.floor(r() * 4)].push([x, reefTop(x, z, side, seed) - 0.25, z, s, r()]); }
    for (let i = 0; i < 9; i++) {
      const x = side * (9 + r() * 15), z = (r() - 0.5) * 40, y = reefTop(x, z, side, seed) + 0.15, kind = i % 3, c = pick(r, ['#ff7f6b', '#ffb648', '#7fe0c0', '#d58cff', '#ff8fc8']);
      parts.push(kind === 0 ? anemone(c, x, y, z, 1.2 + r()) : kind === 1 ? clam(pick(r, ['#2fb8d8', '#7a6bf0', '#3fc48a']), x, y, z, 1 + r() * 0.7, r() * 6) : starfish(pick(r, ['#ff6a3a', '#3f7fe8', '#ffc62e']), x, y + 0.1, z, 1.1 + r() * 0.6));
    }
  }
  for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 21; at[Math.floor(r() * 4)].push([x, -3.7, (r() - 0.5) * LONG, 1.1 + r() * 1.5, r()]); }        // low ones on the sand you swim over
  for (let i = 0; i < 5; i++) parts.push(starfish(pick(r, ['#ff6a3a', '#3f7fe8', '#ffc62e', '#e0508f']), (r() - 0.5) * 16, -3.1, (r() - 0.5) * 40, 1.3));
  at.forEach((list, k) => {
    const m = new THREE.InstancedMesh(crossed(CORALS[k][1]), living(CORALS[k][0]), list.length), c = new THREE.Color();
    list.forEach(([x, y, z, s, a], i) => { m.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromAxisAngle(up, a * 1.2 - 0.6), S.set(a < 0.5 ? -s : s, s, s))); m.setColorAt(i, c.setHSL(a * 7 % 1, 0.45, 0.82)); }); m.frustumCulled = false; o.add(m);
  });
  o.add(bake(group(parts), 'paint'));
  for (let i = 0; i < 5; i++) { const s = 1.3 + r() * 1.8, side = i % 2 ? 1 : -1, x = side * (10 + r() * 12), z = (r() - 0.5) * 38, m = new THREE.Mesh(once('dome', () => lumpy(new THREE.SphereGeometry(1, 20, 14), 0.12, 1.5)), once('brain' + (i % 3), () => { const q = crust().clone(); q.color.set(['#ffd98a', '#a8f0c8', '#ffb0d8'][i % 3]); return q; })); m.position.set(x, reefTop(x, z, side, seed), z); m.scale.set(s * 1.2, s * 0.85, s * 1.2); m.rotation.y = r() * 6; o.add(m); }
  return o;
}
function reefArch() {        // a gate of living rock, wide enough for everyone to swim through
  const o = new THREE.Group(), m = new THREE.Mesh(wrap(lumpy(new THREE.TorusGeometry(17.5, 3, 14, 40, Math.PI), 1.1, 0.33), 6, 2), crust()); m.position.y = -4; o.add(m);
  CORALS.forEach(([name, wide], k) => { const q = new THREE.InstancedMesh(crossed(wide), living(name), 5), M = new THREE.Matrix4(); for (let i = 0; i < 5; i++) { const a = 0.25 + (i * 4 + k) / 19 * 2.64, s = 2.2 + (i * 7 + k * 3) % 4 * 0.6; q.setMatrixAt(i, M.makeRotationZ(a - Math.PI / 2).scale(new THREE.Vector3(s, s, s)).setPosition(Math.cos(a) * 20, Math.sin(a) * 20 - 4, (k - 1.5) * 0.9)); } q.frustumCulled = false; o.add(q); });
  return o;
}
export function reefPillar(r, h) {
  const o = new THREE.Group(), m = new THREE.Mesh(wrap(lumpy(new THREE.CylinderGeometry(r * 0.85, r * 1.25, h + 5, 22, 16), 0.8, 0.55), 2, 2), crust()); m.position.y = h / 2 - 2.5; m.castShadow = true; o.add(m);
  for (let i = 0; i < 4; i++) { const [name, wide] = CORALS[i], q = new THREE.InstancedMesh(crossed(wide), living(name), 1); q.setMatrixAt(0, new THREE.Matrix4().makeScale(2.6, 2.6, 2.6).setPosition(Math.cos(i * 1.6) * r * 0.6, h - 0.5 - (i % 2) * 0.5, Math.sin(i * 1.6) * r * 0.6)); q.frustumCulled = false; o.add(q); }
  return o;
}

// --- fire ----------------------------------------------------------------------------
const GLOW = 'vec3 hot = texture2D(uLava, at).rgb; float heat = smoothstep(.03, .6, max(hot.r * .7, hot.g)); hot = mix(vec3(.55, .07, .008), mix(vec3(1.9, .5, .03), vec3(2.8, 1.7, .32), smoothstep(.45, 1., heat)), smoothstep(.05, .8, heat));';
const lavaMap = () => once('lavamap', () => { const t = photo('lava'); return t; });
// Far away things dissolve into view, and the haze never quite hides something this big.
const farOff = (s, from, to, most) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `if (vFogDepth > ${from}. + ${to - from}. * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453)) discard;\n#include <map_fragment>`).replace('#include <fog_fragment>', `gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vFogDepth) * ${most});`); };
const mountain = () => once('mountain', () => {
  const m = standard({ map: photo('basalt'), vertexColors: true, roughness: 0.95 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = shared.uTime; s.uniforms.uLava = { value: lavaMap() }; farOff(s, 285, 328, '.42');
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 slope; varying vec2 vSlope;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSlope = slope;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uLava; uniform float uTime; varying vec2 vSlope;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float run = 0.;
      for (int i = 0; i < 6; i++) { float n = float(i), a = n * 1.047 + .25 * sin(n * 5.) + sin(vSlope.y * 9. + n * 2.) * .07 + sin(vSlope.y * 23. + n) * .025, d = abs(mod(vSlope.x - a + 3.14159, 6.28318) - 3.14159), w = mix(.06, .11, vSlope.y) * step(fract(n * .37) * .55, vSlope.y); run = max(run, smoothstep(w, w * .35, d)); }
      run = max(run, smoothstep(.965, .985, vSlope.y));
      vec2 at = vec2(vSlope.x * 3.2, vSlope.y * 7. + uTime * .07); ${GLOW}
      totalEmissiveRadiance += (hot * 1.2 + vec3(.5, .1, .01)) * run;`);
  };
  return m;
});
const smokes = () => once('smokes', () => Array.from({ length: 11 }, () => new THREE.SpriteMaterial({ map: softDot, color: '#6d6068', transparent: true, depthWrite: false, opacity: 0 })));
const sparks = () => once('sparks', () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.uTime },
  vertexShader: 'attribute vec4 toss; uniform float uTime; varying float vA; void main() { float k = fract(uTime * toss.w + toss.x * 3.); vec3 p = position + vec3(sin(toss.x * 6.283) * toss.y * k, toss.z * k - toss.z * 1.15 * k * k, cos(toss.x * 6.283) * toss.y * k); vA = 1. - k * k; vec4 v = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = clamp(1500. / -v.z, 2., 26.) * (1. - k * .5); }',
  fragmentShader: 'varying float vA; void main() { float r = length(gl_PointCoord - .5); if (r > .5) discard; gl_FragColor = vec4(vec3(4., 1.3, .2) * vA, (1. - r * 2.) * vA); }' }));
function fountain(n, wide, high, spread = 2) {
  const g = new THREE.BufferGeometry(), pos = [], toss = []; for (let i = 0; i < n; i++) { const a = noise3(i * 3.7, 2, 8) * 40; pos.push(Math.sin(a) * spread, 0, Math.cos(a) * spread); toss.push((i * 0.618) % 1, wide * (0.3 + (i * 0.37) % 0.7), high * (0.5 + (i * 0.71) % 0.5), 0.22 + (i * 0.13) % 0.2); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('toss', new THREE.Float32BufferAttribute(toss, 4)); const m = new THREE.Points(g, sparks()); m.frustumCulled = false; return m;
}
function volcano(e) {
  const o = new THREE.Group(), body = new THREE.Group(), R = e.wide ?? 95, H = e.high ?? 82, top = R * 0.11; body.position.z = -(e.ahead ?? 0); o.add(body);
  const cone = new THREE.Mesh(once(`cone${R},${H}`, () => {
    const A = 96, B = 30, pos = [], uv = [], col = [], slope = [], idx = [];
    for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) {
      const v = j / B, a = i / A * Math.PI * 2, inside = j === B, q = Math.min(1, j / (B - 1)), ca = Math.cos(a), sa = Math.sin(a), gully = (noise3(ca * 4 + 9, sa * 4 + 9, q * 1.2) - 0.5) * 0.34 + (Math.abs(noise3(ca * 13 + 20, sa * 13 + 20, q * 2) * 2 - 1) - 0.4) * 0.14, rad = inside ? top * 0.35 : (top + (R - top) * (1 - q) ** 1.75) * (1 + gully * (1 - q * 0.75)), y = inside ? H - 5 : q * H - 4 + (q > 0.95 ? (noise3(ca * 3 + 5, sa * 3 + 5, 1) - 0.5) * 6 : 0);
      pos.push(ca * rad, y, sa * rad); uv.push(i / A * 34, q * 12); slope.push(a, inside ? 1 : q * 0.965);
      const green = 0.75 * smooth(0.26, 0.05, q + gully * 0.6), c = 0.95 + gully; col.push(mix(1.15, 0.75, green) * c, mix(1, 1.75, green) * c, mix(1.02, 0.6, green) * c);
      if (i < A && j < B) { const k = j * (A + 1) + i; idx.push(k, k + A + 1, k + 1, k + 1, k + A + 1, k + A + 2); }
    }
    const g = new THREE.BufferGeometry(); for (const [n, l, w] of [['position', pos, 3], ['uv', uv, 2], ['color', col, 3], ['slope', slope, 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(l, w)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }), mountain());
  cone.frustumCulled = false; body.add(cone); body.rotation.y = e.turn ?? 0;
  const puffs = smokes().map((m) => { const s = new THREE.Sprite(m); body.add(s); return s; }), spray = fountain(110, 15, 34, top * 0.4); spray.position.y = H - 4; body.add(spray);
  cone.onBeforeRender = () => { const t = performance.now() / 1000; puffs.forEach((s, i) => { const k = (t * 0.035 + i / puffs.length) % 1; s.position.set(Math.sin(i * 2.4) * 5 + k * k * 46, H + k * 62, Math.cos(i * 2.4) * 5); s.scale.setScalar(22 + k * 64); s.material.opacity = Math.min(1, k * 6) * (1 - k) * 0.75; s.material.color.setRGB(mix(0.75, 0.3, smooth(0, 0.2, k)), mix(0.34, 0.27, smooth(0, 0.2, k)), mix(0.24, 0.3, smooth(0, 0.2, k))); }); };
  return o;
}
// The lava river winds down the middle. Fly over it!
export const riverAt = (D) => Math.sin(D * 0.034) * 4.6;
const molten = () => once('molten', () => {
  const m = standard({ color: '#241f22', roughness: 0.8, transparent: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = shared.uTime; s.uniforms.uLava = { value: lavaMap() }; s.uniforms.uGrain = shared.uGrain;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 bed; varying vec3 vBed;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBed = bed;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uLava, uGrain; uniform float uTime; varying vec3 vBed;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float edge = abs(vBed.x) + (texture2D(uGrain, vBed.yz * .06).r - .5) * .3; vec2 at = vec2(vBed.y / 10., vBed.z / 16. + uTime * .055 * (1.3 - vBed.x * vBed.x * .6)); ${GLOW}
      totalEmissiveRadiance += hot * smoothstep(.95, .72, edge); diffuseColor.a *= smoothstep(1., .9, edge);`);
  };
  return m;
});
function lavariver(e) {
  const A = 30, B = 8, pos = [], bed = [], uv = [], nor = [], idx = [], o = new THREE.Group();
  for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) { const z = (0.5 - i / A) * LONG, D = e.D - z, u = j / B * 2 - 1, wide = (6.6 + noise3(D * 0.05, 4, 4) * 2.4) * smooth(e.start, e.start + 26, D) * (1 - smooth(e.stop - 30, e.stop, D)) + 0.01, x = riverAt(D) + u * wide; pos.push(x, 0.22, z); bed.push(u, x, D); uv.push(u, D); nor.push(0, 1, 0); if (i < A && j < B) { const k = i * (B + 1) + j; idx.push(k, k + 1, k + B + 1, k + 1, k + B + 2, k + B + 1); } }
  const g = new THREE.BufferGeometry(); for (const [n, l, w] of [['position', pos, 3], ['bed', bed, 3], ['uv', uv, 2], ['normal', nor, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(l, w)); g.setIndex(idx);
  o.add(new THREE.Mesh(g, molten())); for (const z of [-12, 9]) { const f = fountain(16, 5, 6, 3); f.position.set(riverAt(e.D - z), 0.3, z); o.add(f); }
  return o;
}

Object.assign(PLACES, { reef: (e) => stretch('reef', e, reef), reefarch: () => once('reefarch', reefArch).clone(), wreck: (e) => { const o = new THREE.Group(), m = once('wreck', wreck).clone(); m.position.set(e.side * 15.5, -2.2, 0); m.rotation.set(0, e.side * 0.5, -e.side * 0.3); m.scale.setScalar(1.25); o.add(m); return o; }, volcano, lavariver });
Object.assign(PROPS, {
  school: () => { const m = new THREE.Mesh(once('schoolplane', () => { const g = new THREE.PlaneGeometry(6.4, 3.2, 12, 1), n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0.7, 0.7); return g; }), once('schoolmat', () => { const q = standard({ map: photo('school'), alphaTest: 0.4, side: THREE.DoubleSide, emissiveMap: photo('school'), emissive: '#ffffff', emissiveIntensity: 0.35 }); q.onBeforeCompile = (s) => { s.uniforms.uTime = shared.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z += sin(position.x * 1.6 - uTime * 5.) * .22; transformed.y += sin(position.x * .9 - uTime * 2.) * .14;'); }; return q; })); return m; },
  manta: () => group(P('ball', '#2d4468', [0.9, 0.3, 1.3], [0, 0, 0]), P('ball', '#e8f0f6', [0.7, 0.2, 1.1], [0, -0.14, 0.1]), [-1, 1].map((k) => [P('cone', '#2d4468', [0.95, 3, 0.2], [k * 1.9, 0.15, -0.1], [0, 0, -k * 1.45]), P('box', '#2d4468', [0.14, 0.14, 0.7], [k * 0.4, 0, 1.4])]), P('cyl', '#2d4468', [0.05, 2.6, 0.05], [0, 0, -2.3], [1.57, 0, 0])),
  seahorse: (r) => { const c = pick(r, ['#ffb648', '#ff7fae', '#b58cff']); return group(P('ball', c, [0.32, 0.4, 0.36], [0, 1.1, 0]), P('cyl', c, [0.09, 0.5, 0.09], [0, 1.08, 0.45], [1.57, 0, 0]), P('ball', c, [0.34, 0.6, 0.38], [0, 0.35, 0.05]), [0, 1, 2, 3, 4].map((i) => P('ball', c, [0.24 - i * 0.03, 0.24, 0.24 - i * 0.03], [0, -0.25 - i * 0.24, -0.05 + (i > 2 ? (i - 2) * 0.17 : 0)])), P('cone', '#fff0b8', [0.14, 0.35, 0.14], [0, 1.6, 0]), P('ball', '#17202e', 0.06, [0.24, 1.2, 0.24]), P('ball', '#17202e', 0.06, [-0.24, 1.2, 0.24]), P('box', '#fff0b8', [0.05, 0.4, 0.3], [0, 0.4, -0.42])); },
});
Object.assign(MADE_OF, { manta: 'paint', seahorse: 'paint' }); WHOLE.add('school');
