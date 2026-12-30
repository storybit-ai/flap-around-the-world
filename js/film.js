// The camera lens: glow around bright things, sunbeams, a rush of speed, and color grading.
import * as THREE from 'three';

const quad = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, ...extra, vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 vUv;\n' + fragmentShader });
const LEVELS = 5;

export class Film {
  constructor(renderer) {
    this.r = renderer; const half = { type: THREE.HalfFloatType, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.glow = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(4, 4, half)); this.beams = new THREE.WebGLRenderTarget(4, 4, half);
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.mesh = new THREE.Mesh(tri); this.mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh); this.cam = new THREE.Camera();
    const v = (value) => ({ value });
    this.down = quad(`uniform sampler2D uTex; uniform vec2 uPx; uniform float uFirst;
      vec3 s(vec2 o) { return min(texture2D(uTex, vUv + o * uPx).rgb, vec3(12.)); }
      void main() { vec3 c = s(vec2(0.)) * .25 + (s(vec2(1.)) + s(vec2(-1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.))) * .1875;
        if (uFirst > .5) { float b = max(c.r, max(c.g, c.b)); c *= smoothstep(1.15, 2.2, b); } gl_FragColor = vec4(c, 1.); }`, { uTex: v(null), uPx: v(new THREE.Vector2()), uFirst: v(0) });
    this.up = quad(`uniform sampler2D uTex; uniform vec2 uPx;
      void main() { vec3 c = texture2D(uTex, vUv).rgb * .25; for (int i = 0; i < 8; i++) { float a = float(i) * .7854; c += texture2D(uTex, vUv + vec2(cos(a), sin(a)) * uPx * 1.4).rgb * .09375; } gl_FragColor = vec4(c * .8, 1.); }`, { uTex: v(null), uPx: v(new THREE.Vector2()) }, { blending: THREE.AdditiveBlending, transparent: true });
    this.ray = quad(`uniform sampler2D uTex; uniform vec2 uSun; uniform float uShape;
      void main() { vec2 p = vUv, step_ = (uSun - vUv) / 40.; vec3 c = vec3(0.); float k = 1.; p += step_ * fract(sin(dot(gl_FragCoord.xy, vec2(12.98, 78.23))) * 43758.5);
        for (int i = 0; i < 40; i++) { vec2 q = clamp(p, .001, .999); float near = 1. - smoothstep(.0, .2, length((p - uSun) * vec2(uShape, 1.))); c += min(texture2D(uTex, q).rgb, vec3(4.)) * near * k; k *= .97; p += step_; } gl_FragColor = vec4(c / 40., 1.); }`, { uTex: v(null), uSun: v(new THREE.Vector2()), uShape: v(1.8) });
    this.last = quad(`uniform sampler2D uTex, uGlow, uBeams; uniform float uRush, uGlowUp, uBeam, uShape; uniform vec3 uShade, uShine; uniform vec2 uMood;
      void main() {
        vec2 off = vUv - vec2(.5, .48); vec3 c = texture2D(uTex, vUv).rgb;
        float edge = smoothstep(.24, .62, length(off * vec2(1.15, 1.))) * uRush;                 // only the edges of the picture rush by
        if (edge > .004) { float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.98, 78.23))) * 43758.5); for (int i = 1; i < 9; i++) c += texture2D(uTex, vUv - off * edge * (float(i) - j) * .013).rgb; c /= 9.; }
        c += texture2D(uGlow, vUv).rgb * uGlowUp + texture2D(uBeams, vUv).rgb * uBeam;
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        c = gl_FragColor.rgb; float l = dot(c, vec3(.3, .59, .11));
        c = mix(vec3(l), c, uMood.x); c *= mix(uShade, uShine, smoothstep(.1, .8, l));
        c = mix(c, c * c * (3. - 2. * c), uMood.y);
        c *= 1. - .2 * smoothstep(.4, .95, length(off * vec2(1.1, 1.)));
        gl_FragColor = vec4(c + (fract(sin(dot(gl_FragCoord.xy, vec2(41.3, 289.1))) * 43758.5) - .5) / 200., 1.);
      }`, { uTex: v(this.main.texture), uGlow: v(this.glow[0].texture), uBeams: v(this.beams.texture), uRush: v(0), uGlowUp: v(0.3), uBeam: v(0), uShape: v(1.8), uShade: v(new THREE.Vector3(1, 1, 1)), uShine: v(new THREE.Vector3(1, 1, 1)), uMood: v(new THREE.Vector2(1.08, 0.2)) });
  }
  pass(material, target) { this.mesh.material = material; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  // mood: { shade, shine, color, contrast }.  sun: a direction, if the view has one.
  render(scene, camera, { rush = 0, mood = {}, sun = null } = {}) {
    const r = this.r, size = r.getDrawingBufferSize(new THREE.Vector2());
    if (this.main.width !== size.x || this.main.height !== size.y) {
      this.main.setSize(size.x, size.y); this.glow.forEach((g, i) => g.setSize(Math.max(2, size.x >> (i + 1)), Math.max(2, size.y >> (i + 1)))); this.beams.setSize(Math.max(2, size.x >> 2), Math.max(2, size.y >> 2));
    }
    r.setRenderTarget(this.main); r.render(scene, camera);
    const auto = r.autoClear; r.autoClear = false; const px = (m, t) => m.uniforms.uPx.value.set(1 / t.width, 1 / t.height);
    this.glow.forEach((g, i) => { const from = i ? this.glow[i - 1] : this.main; this.down.uniforms.uTex.value = from.texture; px(this.down, from); this.down.uniforms.uFirst.value = i ? 0 : 1; this.pass(this.down, g); });
    const u = this.last.uniforms; let beam = 0;
    if (sun) {
      const p = sun.clone().multiplyScalar(300).add(camera.position).project(camera), ahead = camera.getWorldDirection(new THREE.Vector3()).dot(sun);
      beam = ahead > 0 ? Math.max(0, 1 - Math.max(0, Math.max(Math.abs(p.x), Math.abs(p.y)) - 1) * 4) : 0;
      if (beam) { const b = this.ray.uniforms; b.uTex.value = this.glow[1].texture; b.uSun.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5); b.uShape.value = size.x / size.y; this.pass(this.ray, this.beams); }
    }
    for (let i = LEVELS - 1; i > 0; i--) { this.up.uniforms.uTex.value = this.glow[i].texture; px(this.up, this.glow[i]); this.pass(this.up, this.glow[i - 1]); }
    u.uBeam.value = beam * 0.28; u.uRush.value = rush;
    u.uShade.value.set(...(mood.shade ?? [1, 1, 1])); u.uShine.value.set(...(mood.shine ?? [1, 1, 1])); u.uMood.value.set(mood.color ?? 1.08, mood.contrast ?? 0.2);
    this.pass(this.last, null); r.autoClear = auto;
  }
}
