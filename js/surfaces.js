// What things are made of. One small noise picture, made when the game loads, gives every surface its
// grain, bumps and shine, so there are no texture files to download.
import * as THREE from 'three';
import { plain } from './power.js';

export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash3 = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j), w = smooth(0, 1, z - k);
  const row = (b, c) => mix(hash3(i, b, c), hash3(i + 1, b, c), u);
  return mix(mix(row(j, k), row(j + 1, k), v), mix(row(j, k + 1), row(j + 1, k + 1), v), w);
}

// Red and green: two cloudy height maps. Blue and alpha: which way the first one slopes (a normal map).
const SIZE = 256;
function makeGrain() {
  const layer = (seed) => {
    const h = new Float32Array(SIZE * SIZE); let lo = 9, hi = -9;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      let s = 0;
      for (let o = 0, n = 4, a = 0.5; o < 6; o++, n *= 2, a *= 0.56) {       // each octave wraps, so the picture tiles
        const px = x / SIZE * n, py = y / SIZE * n, i = Math.floor(px), j = Math.floor(py), u = smooth(0, 1, px - i), v = smooth(0, 1, py - j), q = seed + o;
        s += a * mix(mix(hash3(i, j, q), hash3((i + 1) % n, j, q), u), mix(hash3(i, (j + 1) % n, q), hash3((i + 1) % n, (j + 1) % n, q), u), v);
      }
      h[y * SIZE + x] = s; lo = Math.min(lo, s); hi = Math.max(hi, s);
    }
    return h.map((s) => (s - lo) / (hi - lo));
  };
  const a = layer(11), b = layer(47), px = new Uint8Array(SIZE * SIZE * 4), at = (x, y) => a[((y + SIZE) % SIZE) * SIZE + (x + SIZE) % SIZE], byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++)
    px.set([byte(at(x, y)), byte(b[y * SIZE + x]), byte(0.5 + (at(x + 1, y) - at(x - 1, y)) * 4), byte(0.5 + (at(x, y + 1) - at(x, y - 1)) * 4)], (y * SIZE + x) * 4);
  const t = new THREE.DataTexture(px, SIZE, SIZE);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
export const grain = makeGrain();

// A second picture: a honeycomb of plates, for cracked mud and cooled lava. Red: how far to the nearest crack.
// Green: a number of the plate's own. Blue and alpha: which way the plate's edge slopes.
function makeCells(n = 7) {
  const at = (i, j, s) => hash3(((i % n) + n) % n, ((j % n) + n) % n, s), edge = new Float32Array(SIZE * SIZE), own = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const u = x / SIZE * n, v = y / SIZE * n, ci = Math.floor(u), cj = Math.floor(v); let best = 9, ax = 0, ay = 0, ai = 0, aj = 0;
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
      const dx = i + 0.12 + 0.76 * at(i, j, 91) - u, dy = j + 0.12 + 0.76 * at(i, j, 92) - v, d = dx * dx + dy * dy;
      if (d < best) { best = d; ax = dx; ay = dy; ai = i; aj = j; }
    }
    let e = 9;                                              // the true distance to the plate's border, not just to its middle
    for (let j = aj - 2; j <= aj + 2; j++) for (let i = ai - 2; i <= ai + 2; i++) {
      if (i === ai && j === aj) continue;
      const dx = i + 0.12 + 0.76 * at(i, j, 91) - u, dy = j + 0.12 + 0.76 * at(i, j, 92) - v, ex = dx - ax, ey = dy - ay;
      e = Math.min(e, ((ax + dx) * ex + (ay + dy) * ey) / (2 * Math.hypot(ex, ey)));
    }
    edge[y * SIZE + x] = Math.min(1, e * 2.2); own[y * SIZE + x] = at(ai, aj, 93);
  }
  const px = new Uint8Array(SIZE * SIZE * 4), E = (x, y) => edge[((y + SIZE) % SIZE) * SIZE + (x + SIZE) % SIZE], byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++)
    px.set([byte(E(x, y)), byte(own[y * SIZE + x]), byte(0.5 + (E(x + 1, y) - E(x - 1, y)) * 2.5), byte(0.5 + (E(x, y + 1) - E(x, y - 1)) * 2.5)], (y * SIZE + x) * 4);
  const t = new THREE.DataTexture(px, SIZE, SIZE);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
export const cells = makeCells();
export const WATER = -0.7;
// uTravel: how far the trip has gone. uLap: how much white foam washes the shore (the sea has it, a river does not). uAir: how dark the cloud shadows are, and how high the sea comes (far below everything when there is none).
export const shared = { uGrain: { value: grain }, uCells: { value: cells }, uTime: { value: 0 }, uDeep: { value: new THREE.Color('#1fbfc6') }, uRock: { value: new THREE.Color('#8a8a92') }, uTravel: { value: 0 }, uLap: { value: 1 }, uAir: { value: new THREE.Vector2(0, -1000) } };
// Shadows of clouds, drifting over the land and the sea. `at` is a place on the map: across, and how far along the trip.
export const cloudShade = `
  float cloudShade(vec2 at) { vec2 p = at * .0045 + uTime * vec2(.011, .0055); return smoothstep(.5, .68, texture2D(uGrain, p).r * .68 + texture2D(uGrain, p * 2.3 + .31).g * .32); }`;

// roughness, bumpiness, how much light glows through, metal
// (The ground has no metal: there the fourth number says what the soil is. Above zero is loose sand, below zero is dried mud. See world.js.)
export const KINDS = {
  paint: [0.5, 0.22, 0.05, 0], cloth: [0.72, 0.3, 0.15, 0], fur: [0.88, 0.45, 0.25, 0], leaf: [0.72, 0.6, 0.7, 0], bark: [0.95, 0.7, 0, 0], wood: [0.7, 0.65, 0, 0],
  rock: [0.9, 1, 0, 0], ice: [0.16, 0.35, 0.6, 0], snow: [0.7, 0.3, 0.9, 0], cloud: [1, 0.12, 0.8, 0], gold: [0.27, 0.08, 0, 1], shiny: [0.08, 0, 0, 0],
};
// How far each kind of surface is pushed out of shape, and how big the lumps are.
export const LUMPS = { rock: [0.55, 0.75], ice: [0.4, 0.6], leaf: [0.75, 1.9], snow: [0.35, 0.6], cloud: [0.6, 0.7], bark: [0.08, 1.6] };

// Simple surfaces, for older computers: the same colors, with far less work for every dot on the screen.
const made = new Set();
export function setPlain(on) {
  if (plain.on === on) return; plain.on = on;
  for (const m of made) { if (on) m.defines.PLAIN = 1; else delete m.defines.PLAIN; m.needsUpdate = true; }
}

// The one material nearly everything uses. Color and KINDS travel with each corner of the shape.
// `rides`: it keeps up with the camera (travellers, animals), so under the sea the dancing light drifts over it gently instead of racing by.
export function surface({ ground = false, rim = 0, rides = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 surf; uniform float uTravel; varying vec4 vSurf; varying vec3 vAt, vFacing, vOver;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSurf = surf; vAt = position; vFacing = normal; vec4 out4 = vec4(position, 1.);
        #ifdef USE_INSTANCING
          out4 = instanceMatrix * out4;
        #endif
        out4 = modelMatrix * out4; vOver = vec3(out4.x, uTravel - out4.z, out4.y);          // where on the map, and how high`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uGrain, uCells; uniform float uTime, uTravel, uLap; uniform vec3 uDeep, uRock; uniform vec2 uAir; uniform mat3 normalMatrix;
        varying vec4 vSurf; varying vec3 vAt, vFacing, vOver; vec3 slope; float wet, sparkle; ${cloudShade}
        // One look at the grain from three sides: how high it stands, and (in 'tilt') which way it slopes.
        vec4 wrap(vec3 p, vec3 w, out vec3 tilt) {
          #ifdef PLAIN
            tilt = vec3(0.); return texture2D(uGrain, w.y > .5 ? p.xz : w.x > w.z ? p.zy : p.xy);        // simple surfaces look once, from one side
          #else
          vec4 a = texture2D(uGrain, p.zy), b = texture2D(uGrain, p.xz), c = texture2D(uGrain, p.xy); vec2 A = a.ba - .5, B = b.ba - .5, C = c.ba - .5;
          tilt = vec3(0., A.y, A.x) * w.x + vec3(B.x, 0., B.y) * w.y + vec3(C.x, C.y, 0.) * w.z; return a * w.x + b * w.y + c * w.z;
          #endif
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 side = pow(abs(normalize(vFacing)), vec3(4.)); side /= side.x + side.y + side.z;
        vec3 tiltFine, tiltBroad; vec4 fine = wrap(vAt * .5, side, tiltFine); 
        #ifdef PLAIN
          vec4 broad = fine; tiltBroad = vec3(0.);
        #else
          vec4 broad = wrap(vAt * .125, side, tiltBroad);
        #endif
        float bumpy = vSurf.y, rocky = smoothstep(.8, 1., bumpy); wet = 0.; sparkle = 0.;
        slope = tiltFine * 1.1 + tiltBroad * 1.6;
        diffuseColor.rgb *= 1. + bumpy * ((fine.r - .5) * .55 + (broad.g - .5) * .5);
        #ifdef PLAIN
          float band = .5;
        #else
          float band = texture2D(uGrain, vec2(vAt.y * .11 + broad.r * .12, .37)).r;
        #endif
                   // layers in the rock
        diffuseColor.rgb *= mix(1., .74 + band * .56, rocky);
        float snowy = smoothstep(.8, .9, vSurf.z) * (1. - smoothstep(.75, .95, vSurf.x));
        #ifdef GROUND
          // Big patches of lighter and darker, warmer and cooler ground. They are laid by the map, so the same ones never come round again.
          float macro = texture2D(uGrain, vOver.xy * .0137).g, patchy = smoothstep(.3, .7, texture2D(uGrain, mat2(.8, -.6, .6, .8) * vOver.xy * .0041 + .37).r);
          diffuseColor.rgb *= mix((.84 + macro * .32) * mix(vec3(1.045, 1., .93), vec3(.965, 1., 1.045), patchy), vec3(.95 + macro * .08), snowy);
          float under = ${WATER.toFixed(2)} - vAt.y; wet = smoothstep(-.7, -.1, under + (fine.g - .5) * .5);
          diffuseColor.rgb *= 1. - wet * .28 * (1. - snowy);
          if (under > 0.) {                                                                  // seen through the water
            float net = 1. - abs(texture2D(uGrain, vOver.xy * .11 + uTime * .012).r - texture2D(uGrain, vOver.yx * .13 - uTime * .015).g) * 5.;      // by the map, so it never shows a join
            diffuseColor.rgb = mix(diffuseColor.rgb, uDeep * .75, 1. - exp(-under * .62)) + uDeep * max(0., net) * .35 * exp(-under * .5);
          }
          float lap = under + sin(uTime * 1.1 + macro * 36.) * .12;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), smoothstep(-.12, .06, lap) * (1. - smoothstep(.12, .55, lap)) * smoothstep(.35, .6, fine.r + .12) * .85 * uLap);
          #ifndef PLAIN
          // What the land is made of. The last number of 'surf' says: above zero is loose sand, below zero is dried mud.
          float dry = 1. - smoothstep(-.5, .1, under), sandy = max(0., vSurf.w) * (1. - snowy) * max(dry, smoothstep(1.5, 4., under) * .85), cracked = max(0., -vSurf.w) * dry;        // the sea floor ripples too, but not where waves wash the beach
          float crag = smoothstep(.05, .2, 1. - normalize(vFacing).y + (fine.g - .5) * .07 + (broad.r - .5) * .06) * (1. - snowy) * dry;
          if (crag > .01) {                                                                  // bare rock wherever it is too steep for anything to grow
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * .85, uRock, .42) * (.66 + band * .5 + (fine.r - .5) * .3), crag * .8); bumpy = mix(bumpy, 1., crag);
          }
          if (sandy > .01) {                                                                 // ripples the wind leaves in sand
            float ph = vAt.x * 5.4 + vAt.z * 2.19911 + (broad.r - .5) * 7. + (macro - .5) * 28.;
            float keep = sandy * (1. - crag) * (1. - smoothstep(.45, 1.4, fwidth(ph)));
            diffuseColor.rgb *= 1. + keep * sin(ph + .5 * sin(ph)) * .075; slope += vec3(.93, 0., .38) * cos(ph) * keep * .5;
          }
          if (cracked > .01) {                                                               // dried mud, split into plates
            vec4 cell = texture2D(uCells, vAt.xz * .2 + (broad.rg - .5) * .05); float split = (1. - smoothstep(.02, .16, cell.r)) * cracked;
            diffuseColor.rgb *= (1. - split * .5) * (1. + (cell.g - .5) * .18 * cracked); slope += vec3(cell.b - .5, 0., cell.a - .5) * cracked * (1. - smoothstep(.1, .5, cell.r)) * 2.2;
          }
          if (snowy > .01) {                                                                 // long drifts the wind carves in snow
            vec4 drift = texture2D(uGrain, vec2(vAt.x * .21 + macro * 2.7, vAt.z * .05));
            diffuseColor.rgb *= 1. - snowy * (1. - drift.r) * vec3(.13, .09, .04); slope += vec3(drift.b - .5, 0., (drift.a - .5) * .25) * snowy * (2.4 - 1.5 * max(0., vSurf.w));
            float comb = max(0., vSurf.w) * snowy * (1. - smoothstep(.5, 1.6, fwidth(vAt.x * 16.)));        // a freshly combed piste: fine lines running down the mountain
            diffuseColor.rgb *= 1. - comb * (.5 + .5 * sin(vAt.x * 16.)) * vec3(.13, .09, .04); slope += vec3(cos(vAt.x * 16.), 0., 0.) * comb * .5;
          }
          #endif
        #endif
        #ifndef PLAIN
        if (snowy > .01) {
          vec3 cell = floor(vAt * 9.); float pick = fract(sin(dot(cell, vec3(12.99, 78.23, 37.72))) * 43758.5);
          sparkle = snowy * step(.988, pick) * pow(max(0., sin(pick * 900. + dot(vViewPosition, vec3(.9, .7, .3)))), 8.) * (1. - smoothstep(12., 45., length(vViewPosition)));
        }
        #endif`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(vSurf.x + (fine.g - .5) * .35 * step(.01, bumpy), .16, wet), .05, 1.);')
      .replace('#include <metalnessmap_fragment>', `
        #if defined(GROUND) || defined(PLAIN)
          float metalnessFactor = 0.;
        #else
          float metalnessFactor = vSurf.w;
        #endif`)
      .replace('#include <normal_fragment_maps>', `
        vec3 flatN = normalize(vFacing); slope *= bumpy * (1. - wet * .7); normal = normalize(normalMatrix * (flatN - (slope - flatN * dot(slope, flatN))));`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        #ifdef PLAIN
          float cloud = 1.;
        #else
          float cloud = 1. - uAir.x * cloudShade(vOver.xy);
        #endif
                                         // a cloud going over dims the sun, not the sky
        reflectedLight.directDiffuse *= cloud; reflectedLight.directSpecular *= cloud;
        #if NUM_DIR_LIGHTS > 0
          vec3 sunV = directionalLights[0].direction; float facing = dot(normal, sunV);
          float through = pow(saturate(dot(geometryViewDir, -normalize(sunV + normal * .45))), 3.) + .35 * (saturate((facing + .7) / 1.7) - saturate(facing));
          reflectedLight.directDiffuse += (directionalLights[0].color * diffuseColor.rgb * through * vSurf.z * .3 + directionalLights[0].color * sparkle * 1.6) * cloud;
          #ifndef GROUND
            float sunk = uAir.y - vOver.z;
            if (sunk > 0.) {                                                                 // under the sea, light dances over everything
              #ifdef RIDES
                vec2 lit = vec2(vOver.x, vOver.y - uTravel + uTime * 2.);                      // by where it is in the picture, drifting slowly from front to back at any swimming speed
              #else
                vec2 lit = vOver.xy;
              #endif
              float net = 1. - abs(texture2D(uGrain, lit * .11 + uTime * .012).r - texture2D(uGrain, lit.yx * .13 - uTime * .015).g) * 5.;
              reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * max(0., net) * smoothstep(0., .5, sunk) * exp(-min(sunk, 6.) * .12) * (.35 + .65 * saturate(normalize(vFacing).y * .5 + .5)) * .55;
            }
          #endif
        #endif
        if (vSurf.x > .99) reflectedLight.directDiffuse += diffuseColor.rgb * vec3(.42, .44, .5);          // clouds glow softly
        #ifdef RIM
          reflectedLight.directDiffuse += (vec3(.35) + diffuseColor.rgb) * pow(1. - saturate(dot(normal, geometryViewDir)), 3.) * RIM;
        #endif`);
  };
  m.defines = { ...m.defines, ...(ground && { GROUND: 1 }), ...(rim && { RIM: rim.toFixed(2) }), ...(rides && { RIDES: 1 }) };
  m.customProgramCacheKey = () => `surface${ground}${rim}${rides}${!!m.defines.PLAIN}`;
  made.add(m); if (plain.on) m.defines.PLAIN = 1; return m;
}

// Grass: thousands of copies of one tuft, bending in the wind.
export const tuft = (() => {
  const pos = [], col = [], nor = [];
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4, r = 0.05 + (i % 3) * 0.07, x = Math.cos(a) * r, z = Math.sin(a) * r, w = 0.05, h = 0.75 + (i % 3) * 0.22, bx = Math.cos(a) * 0.28, bz = Math.sin(a) * 0.28, sx = -Math.sin(a) * w, sz = Math.cos(a) * w;
    const A = [x - sx, 0, z - sz], B = [x + sx, 0, z + sz], C = [x + bx * 0.35 - sx * 0.7, h * 0.6, z + bz * 0.35 - sz * 0.7], D = [x + bx * 0.35 + sx * 0.7, h * 0.6, z + bz * 0.35 + sz * 0.7], T = [x + bx, h, z + bz];
    for (const p of [A, B, C, C, B, D, C, D, T]) { pos.push(...p); const k = 0.5 + 0.6 * p[1]; col.push(k, k, k); nor.push(0, 1, 0); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
})();
export const grassMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 });
grassMaterial.onBeforeCompile = (s) => {
  s.uniforms.uTime = shared.uTime;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
      vec2 root = instanceMatrix[3].xz; float gust = sin(uTime * 1.9 + root.x * .25 + root.y * .16) + .5 * sin(uTime * 4.3 + root.x * .9);
      vec3 wind = vec3(.13, 0., .06) * mat3(instanceMatrix) / length(instanceMatrix[0].xyz);        // one wind for the whole field, whichever way each tuft is turned
      transformed.xz += wind.xz * gust * position.y * position.y;
    #endif`);
  s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
};

// A soft round dot, for snow and dust.
export const softDot = (() => {
  const n = 32, px = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) px.set([255, 255, 255, Math.round(255 * smooth(1, 0.1, Math.hypot(x - 15.5, y - 15.5) / 16))], (y * n + x) * 4);
  const t = new THREE.DataTexture(px, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
})();
