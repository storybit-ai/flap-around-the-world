// The sky, the far-off mountains, and the light they throw on everything (a sky made here, used like an HDRI photo).
import * as THREE from 'three';
import { horizon } from './places.js';
import { panorama } from './alps.js';
import { grain, shared, noise3, mix, smooth } from './surfaces.js';

export const SUN = new THREE.Vector3(-120, 112, -330).normalize();          // where you see it
export const SUNLIGHT = new THREE.Vector3(-0.46, 0.66, -0.6).normalize();   // where shadows come from: same side, a little higher
export const skyColor = `
  vec3 skyAt(vec3 d, vec3 top, vec3 low, vec3 sun, vec3 sunAt) {
    vec3 c = mix(low, top, pow(smoothstep(-.01, .62, d.y), .75)); float s = max(dot(d, sunAt), 0.);
    return c + sun * (pow(s, 5.) * .16 + pow(s, 40.) * .35);
  }`;
export const skyUniforms = (c) => ({ uTop: { value: new THREE.Color(c.sky.top) }, uLow: { value: new THREE.Color(c.sky.low) }, uSun: { value: new THREE.Color(c.sky.sun) }, uSunAt: { value: SUN } });

function dome(country, forLight) {
  return new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, defines: forLight ? { LIGHT: 1 } : {},
    uniforms: { ...skyUniforms(country), uGrain: { value: grain }, uTime: shared.uTime, uGround: { value: new THREE.Color(country.legs[0].colors[0]).lerp(new THREE.Color(country.water), country.legs[0].ground === 'sea' ? 0.6 : 0).multiplyScalar(0.55) } },
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uTop, uLow, uSun, uSunAt, uGround; uniform sampler2D uGrain; uniform float uTime; varying vec3 vD; ${skyColor}
      void main() {
        vec3 d = normalize(vD), c = skyAt(d, uTop, uLow, uSun, uSunAt); float s = max(dot(d, uSunAt), 0.);
        vec2 p = d.xz / (max(d.y, 0.) + .16) * .1 + uTime * .0006;                          // thin high clouds
        float wisp = smoothstep(.5, .85, texture2D(uGrain, p * vec2(1., 2.2)).r * .65 + texture2D(uGrain, p * 2.7).g * .4) * smoothstep(.04, .3, d.y);
        c = mix(c, mix(vec3(1.), uLow, .25) * (1. + pow(s, 8.) * .5), wisp * .6);
        #ifdef LIGHT
          c = mix(uGround, c, smoothstep(-.08, .04, d.y)) + uSun * pow(s, 24.) * 1.5;
        #else
          c += uSun * smoothstep(.9972, .9982, s) * 7.;
        #endif
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
}

// Ridges, folded from real slopes and shaded by the sun, paler the farther away they are.
// A country marked `city` gets a skyline instead: flat-roofed towers of many heights, standing in three rows.
function ridge(country, far, seed) {
  const R = 350 - (2 - far) * 32, tall = [30, 46, 72][far], wide = 260, up = 12, pos = [], idx = [], city = !!country.city, roofs = [];
  const base = new THREE.Color(country.peaks), low = new THREE.Color(country.sky.low), col = [], c = new THREE.Color(), n = new THREE.Vector3();
  if (city) { let s = seed * 7919 + 13; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; while (roofs.length <= wide / 2) { const lots = 1 + Math.floor(rnd() * 2.4), top = rnd() < 0.3 ? 0.08 + rnd() * 0.12 : 0.2 + rnd() ** 2 * 0.8; for (let k = 0; k < lots; k++) roofs.push(top); } }
  for (let i = 0; i <= wide; i++) {
    // In a skyline the points come in pairs that share a place, so each wall stands straight up.
    const lot = Math.floor(i / 2), a = ((city ? Math.floor((i + 1) / 2) * 2 : i) / wide - 0.5) * 2.7, q = a * 11 + seed * 31;
    let h = 0; for (let o = 0, f = 0.55, g = 0.62; o < 5; o++, f *= 2.1, g *= 0.47) h += g * (1 - Math.abs(noise3(q * f, seed, o) * 2 - 1));
    h = tall * h * h * 1.15 * mix(0.35, 1, smooth(0.02, 0.32, Math.abs(a))) + 6;
    if (city) h = tall * 0.8 * roofs[lot] * mix(0.3, 1, smooth(0.02, 0.3, Math.abs(((lot * 2 + 1) / wide - 0.5) * 2.7))) + 5;
    for (let j = 0; j <= up; j++) {
      const v = j / up, r = city ? R : R - (1 - v) * h * 0.8 - noise3(q * 3, v * 5, seed + 9) * h * 0.22 * (1 - v * 0.6);
      pos.push(Math.sin(a) * r, h * v - 9, -Math.cos(a) * r);
      if (i < wide && j < up) { const k = i * (up + 1) + j; idx.push(k, k + up + 1, k + 1, k + 1, k + up + 1, k + up + 2); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal, white = new THREE.Color('#ffffff');
  for (let i = 0; i < N.count; i++) {
    n.fromBufferAttribute(N, i); const y = pos[i * 3 + 1], lit = 0.72 + 0.5 * Math.max(0, n.x * -0.75 + n.y * 0.5 + n.z * 0.1);
    c.copy(base); if (country.caps) c.lerp(white, smooth(tall * 0.42, tall * 0.62, y + n.y * 9) * 0.85);
    if (city) { const lot = Math.floor(Math.floor(i / (up + 1)) / 2), floor = i % (up + 1); c.multiplyScalar((0.84 + 0.3 * roofs[(lot * 7 + 3) % roofs.length]) * (floor % 2 ? 1.05 : 0.95)); }      // each tower its own shade, and a hint of floors
    c.multiplyScalar(lit).lerp(low, mix(0.2 + far * 0.2, 1, smooth(16, -6, y))); col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
}

export function makeSky(country) {
  const g = new THREE.Group(), seed = country.ridge ?? country.name.length;
  g.add(dome(country, false)); if (country.horizon) { g.add(horizon(country.horizon, country.sky.low)); return g; }
  if (country.slope) { g.add(panorama(country)); return g; }
  for (const far of [2, 1, 0]) g.add(ridge(country, far, seed + far * 5));
  return g;
}

const lights = new Map();
export function skyLight(renderer, country) {
  if (!lights.has(country)) {
    const scene = new THREE.Scene(), d = dome(country, true), maker = new THREE.PMREMGenerator(renderer);
    scene.add(d); lights.set(country, maker.fromScene(scene, 0, 1, 900).texture); d.geometry.dispose(); d.material.dispose(); maker.dispose();
  }
  return lights.get(country);
}
