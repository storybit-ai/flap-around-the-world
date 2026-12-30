// The spinning globe where you choose a country. Continents are rough cut-outs, [longitude, latitude].
import * as THREE from 'three';
import { COUNTRIES } from './countries.js';
import { grain, shared } from './surfaces.js';

const LANDS = {
  '#e9b44c': [[[-77, 8], [-72, 12], [-62, 10], [-52, 5], [-50, 0], [-35, -6], [-39, -14], [-41, -22], [-48, -27], [-54, -34], [-58, -38], [-65, -42], [-66, -47], [-69, -52], [-70, -55], [-74, -51], [-75, -45], [-73, -37], [-71, -30], [-70, -19], [-76, -14], [-81, -5], [-80, 1]]],
  '#7bbf6a': [[[-168, 66], [-156, 71], [-130, 70], [-110, 73], [-95, 72], [-82, 73], [-94, 60], [-85, 55], [-80, 52], [-78, 60], [-65, 59], [-56, 52], [-66, 45], [-70, 42], [-76, 35], [-81, 31], [-80, 25], [-84, 30], [-90, 29], [-97, 27], [-97, 20], [-91, 18], [-87, 21], [-88, 16], [-83, 14], [-83, 9], [-78, 8], [-85, 10], [-95, 16], [-105, 20], [-110, 25], [-117, 33], [-124, 41], [-125, 49], [-135, 58], [-150, 60], [-160, 56], [-165, 61]]],
  '#e8894f': [[[-17, 15], [-16, 22], [-9, 32], [-5, 36], [10, 37], [20, 32], [32, 31], [37, 20], [43, 12], [51, 12], [41, -2], [40, -15], [35, -22], [32, -29], [26, -34], [18, -34], [14, -22], [12, -14], [9, -1], [9, 4], [-4, 5], [-12, 8]], [[49, -12], [50, -16], [47, -25], [44, -22]]],
  '#8fb95c': [[[-9, 37], [-9, 43], [-1, 44], [-4, 48], [5, 52], [8, 57], [5, 61], [14, 68], [28, 71], [42, 67], [60, 69], [75, 73], [105, 78], [140, 73], [170, 70], [180, 68], [180, 65], [163, 60], [160, 52], [155, 58], [140, 54], [135, 44], [129, 36], [126, 38], [122, 40], [119, 36], [122, 30], [117, 23], [108, 20], [109, 12], [105, 9], [100, 13], [103, 2], [98, 9], [94, 18], [89, 22], [80, 15], [78, 8], [73, 18], [67, 25], [57, 26], [59, 22], [52, 16], [43, 13], [35, 28], [35, 36], [27, 37], [23, 38], [19, 42], [13, 45], [18, 40], [16, 38], [9, 44], [3, 43], [-1, 37]], [[-5, 50], [1, 51], [-2, 57], [-5, 58], [-6, 55]], [[131, 31], [140, 35], [145, 43], [141, 45], [140, 38], [133, 34]], [[109, 1], [117, 7], [118, 1], [115, -4], [110, -3]], [[95, 5], [104, -2], [106, -6], [101, -2]], [[131, -1], [141, -3], [150, -10], [143, -9], [138, -8]]],
  '#e2683a': [[[114, -22], [122, -18], [130, -12], [136, -12], [136, -16], [140, -17], [142, -11], [146, -19], [153, -26], [150, -37], [144, -39], [138, -35], [131, -32], [123, -34], [115, -34]]],
  '#6fb560': [[[173, -35], [178, -38], [174, -42], [168, -47], [167, -45], [172, -41]]],
  '#ffffff': [[[-55, 60], [-43, 60], [-22, 70], [-20, 80], [-35, 83], [-60, 80], [-68, 76], [-54, 70]], [[-180, -78], [-150, -76], [-120, -74], [-100, -73], [-75, -73], [-60, -64], [-58, -66], [-62, -75], [-40, -78], [-20, -73], [0, -70], [30, -69], [55, -66], [80, -67], [110, -66], [140, -66], [165, -71], [165, -78], [180, -78], [180, -90], [-180, -90]]],
};

export class Globe {
  constructor() {
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#8ed4f2');
    this.camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 100); this.camera.position.set(0, 0, 9.4);
    const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024;
    const g = cv.getContext('2d'); g.fillStyle = '#2f8fd6'; g.fillRect(0, 0, 2048, 1024);
    g.strokeStyle = '#4aa3e2'; g.lineWidth = 3;
    for (let i = 1; i < 12; i++) { g.beginPath(); g.moveTo(i * 2048 / 12, 0); g.lineTo(i * 2048 / 12, 1024); g.stroke(); if (i < 6) { g.beginPath(); g.moveTo(0, i * 1024 / 6); g.lineTo(2048, i * 1024 / 6); g.stroke(); } }
    const speck = document.createElement('canvas'); speck.width = speck.height = 256;       // the same grain the world is made of
    const sg = speck.getContext('2d'), spot = sg.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const v = grain.image.data[i * 4]; spot.data.set([v, v, v, 255], i * 4); } sg.putImageData(spot, 0, 0);
    // A second picture says where it is high and rough (land) or low and shiny (sea).
    const cv2 = document.createElement('canvas'); cv2.width = 2048; cv2.height = 1024; const h = cv2.getContext('2d'); h.fillStyle = '#404040'; h.fillRect(0, 0, 2048, 1024);
    const trace = (q, ring) => { q.beginPath(); ring.forEach(([x, y], i) => q[i ? 'lineTo' : 'moveTo']((x + 180) / 360 * 2048, (90 - y) / 180 * 1024)); q.closePath(); };
    for (const [color, rings] of Object.entries(LANDS)) for (const ring of rings) {
      trace(g, ring); g.lineJoin = 'round'; g.strokeStyle = 'rgb(150 232 240 / .55)'; g.lineWidth = 26; g.stroke(); g.strokeStyle = '#fff3d0'; g.lineWidth = 9; g.stroke(); g.fillStyle = color === '#ffffff' ? '#eef8ff' : color; g.fill();
      trace(h, ring); h.lineJoin = 'round'; h.strokeStyle = '#a8a8a8'; h.lineWidth = 9; h.stroke(); h.fillStyle = '#e4e4e4'; h.fill();
    }
    // Chile's long thin strip, so the marker has something to point at.
    trace(g, [[-70, -18], [-68, -24], [-70, -34], [-71, -42], [-73, -50], [-69, -55], [-75, -51], [-75, -44], [-73, -36], [-71.5, -28]]); g.fillStyle = '#7a4fc0'; g.fill();
    g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.38; g.fillStyle = g.createPattern(speck, 'repeat'); g.fillRect(0, 0, 2048, 1024);
    h.globalCompositeOperation = 'multiply'; h.globalAlpha = 0.6; h.fillStyle = h.createPattern(speck, 'repeat'); h.fillRect(0, 0, 2048, 1024);
    const tex = new THREE.CanvasTexture(cv), relief = new THREE.CanvasTexture(cv2); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = relief.anisotropy = 8;
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(2, 96, 64), new THREE.MeshStandardMaterial({ map: tex, bumpMap: relief, bumpScale: 5, roughnessMap: relief, roughness: 1 }));
    // Drifting clouds, and a rim of air.
    const shell = (r, fragment, extra = {}) => new THREE.Mesh(new THREE.SphereGeometry(r, 64, 48), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uGrain: { value: grain }, uTime: shared.uTime }, ...extra,
      vertexShader: 'varying vec3 vP, vN, vV; void main() { vP = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform sampler2D uGrain; uniform float uTime; varying vec3 vP, vN, vV; void main() { ${fragment}\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
    this.ball.add(shell(2.05, `vec3 w = pow(abs(vP), vec3(4.)); w /= w.x + w.y + w.z; vec3 q = vP * .42 + uTime * .002; float c = texture2D(uGrain, q.zy).r * w.x + texture2D(uGrain, q.xz).r * w.y + texture2D(uGrain, q.xy).r * w.z;
      float lit = .75 + .35 * max(0., dot(vN, normalize(vec3(-.4, .5, .7)))); gl_FragColor = vec4(vec3(lit), smoothstep(.58, .78, c) * .8);`));
    const air = shell(2.32, 'float e = 1. - abs(dot(vN, vV)); gl_FragColor = vec4(vec3(.93, .98, 1.), pow(1. - e, 2.2) * 1.5);', { side: THREE.BackSide });
    this.spin = new THREE.Group(); this.spin.add(air, this.ball); this.scene.add(this.spin);
    this.pins = {};
    for (const [key, c] of Object.entries(COUNTRIES)) {
      const pin = new THREE.Group(), cone = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.42, 10), new THREE.MeshStandardMaterial({ color: '#e2483d', roughness: 0.35 })), knob = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), new THREE.MeshStandardMaterial({ color: '#ffc62e', roughness: 0.2, emissive: '#ff9a00', emissiveIntensity: 0.25 }));
      cone.rotation.x = Math.PI; cone.position.y = 0.21; knob.position.y = 0.46; pin.add(cone, knob);
      const n = Globe.point(c.lat, c.lon); pin.position.copy(n).multiplyScalar(2); pin.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
      this.ball.add(pin); this.pins[key] = pin;
    }
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#9fd0ee', 1.1));
    const sun = new THREE.DirectionalLight('#fff4d8', 2.6); sun.position.set(-4, 5, 7); this.scene.add(sun);
    this.want = new THREE.Quaternion(); this.t = 0; this.focused = null; this.rush = 0;
  }
  static point(lat, lon) { const a = lat * Math.PI / 180, o = lon * Math.PI / 180; return new THREE.Vector3(Math.cos(a) * Math.cos(o), Math.sin(a), -Math.cos(a) * Math.sin(o)); }
  focus(key) { this.focused = key; }
  layout(x, y, z) { this.at = [x, y, z]; }
  update(dt) {
    this.t += dt; shared.uTime.value = this.t;
    const c = COUNTRIES[this.focused], lon = c ? c.lon : this.t * 14, lat = c ? Math.max(-58, Math.min(62, c.lat)) : -12;
    const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -(lon + 90) * Math.PI / 180), tip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), lat * Math.PI / 180);
    this.want.copy(tip.multiply(yaw)); this.ball.quaternion.slerp(this.want, 1 - Math.exp(-dt / 0.35));
    for (const [k, p] of Object.entries(this.pins)) p.scale.setScalar(k === this.focused ? 1.5 + Math.sin(this.t * 6) * 0.2 : 1);
    const [x, y, z] = this.at ?? [0, 0.5, 0]; this.spin.position.set(x, y + Math.sin(this.t) * 0.04, z);
  }
}
