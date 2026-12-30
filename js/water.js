// Water that mirrors the world. The scene is drawn a second time from under the surface, then rippled.
import * as THREE from 'three';
import { grain, shared, cloudShade, WATER } from './surfaces.js';
import { skyColor, skyUniforms } from './sky.js';

export class Water {
  constructor(country, fog, wide) {
    this.uniforms = { ...skyUniforms(country), uGrain: { value: grain }, uTime: shared.uTime, uAir: shared.uAir, uTint: { value: new THREE.Color(country.water) }, uMirror: { value: null }, uOn: { value: 0 }, uView: { value: new THREE.Matrix4() }, uD: { value: 0 }, uFresh: { value: country.fresh ? 1 : 0 }, uSpan: { value: new THREE.Vector2(-1e6, 1e6) }, uFog: { value: new THREE.Vector2(fog.near, fog.far) } };
    const geo = new THREE.PlaneGeometry(wide, 288, 60, 96); geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, premultipliedAlpha: true, depthWrite: false,
      vertexShader: `uniform mat4 uView; uniform float uTime, uD; varying vec4 vMirror; varying vec3 vW; varying float vH;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.); float D = uD - w.z;
          vH = sin(w.x * .31 + uTime * 1.3 + D * .11) * .5 + sin(D * .37 - uTime * 1.1 + w.x * .17) * .5; vMirror = uView * w; w.y += vH * .16; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `uniform sampler2D uGrain, uMirror; uniform vec3 uTop, uLow, uSun, uSunAt, uTint; uniform float uTime, uD, uOn, uFresh; uniform vec2 uFog, uAir, uSpan; varying vec4 vMirror; varying vec3 vW; varying float vH; ${skyColor} ${cloudShade}
        void main() {
          if (uD - vW.z < uSpan.x || uD - vW.z > uSpan.y) discard;                       // a river that ends at a waterfall
          vec2 p = vec2(vW.x, vW.z - uD + uFresh * uTime * 2.2); vec3 toEye = cameraPosition - vW; float far = length(toEye); vec3 V = toEye / far;
          vec2 r = (texture2D(uGrain, p * .035 + uTime * vec2(.006, .011)).ba - .5) + (texture2D(uGrain, p.yx * .09 - uTime * vec2(.013, .009)).ba - .5) * .8 + (texture2D(uGrain, p * .27 + uTime * vec2(-.02, .03)).ba - .5) * .45;
          vec3 N = normalize(vec3(r.x, 1.6 + far * .02, r.y)), R = reflect(-V, N); R.y = abs(R.y);
          float F = .03 + .97 * pow(1. - max(dot(N, V), 0.), 4.);
          vec3 seen = skyAt(R, uTop, uLow, uSun, uSunAt);
          if (uFresh > .5) seen *= vec3(.72, .84, .52);                                   // without the mirror, a river shows the green of its banks
          if (uOn > .5) seen = texture2D(uMirror, clamp(vMirror.xy / vMirror.w + N.xz * vec2(.09, .16), .002, .998)).rgb;
          float cloud = 1. - uAir.x * cloudShade(vec2(vW.x, uD - vW.z));                      // a cloud's shadow takes the sparkle off the sea
          float glint = pow(max(dot(R, uSunAt), 0.), 620.) * 6. * cloud * cloud;
          vec3 body = uTint * (.62 + vH * .1) * (.45 + .55 * cloud); float solid = mix(.4, .74, uFresh);                  // a river flows along, and you cannot see the bottom
          float a = solid + F * (1. - solid); vec3 c = body * solid * (1. - F) + min(seen, vec3(1.6)) * F + uSun * glint;
          float fog = smoothstep(uFog.x, uFog.y, far); c = mix(c, uLow, fog); a = mix(a, 1., fog);
          gl_FragColor = vec4(c, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.position.set(0, WATER, -110); this.mesh.frustumCulled = false; this.mesh.layers.set(1);
    this.eye = new THREE.PerspectiveCamera(); this.size = 0;
  }
  // share: how big the mirror picture is next to the screen. 0 turns the mirror off and shows plain sky instead.
  mirror(renderer, scene, camera, share) {
    this.uniforms.uOn.value = share ? 1 : 0; if (!share) return;
    const s = renderer.getDrawingBufferSize(new THREE.Vector2()).multiplyScalar(share).floor(), e = this.eye, clip = new THREE.Vector4();
    if (!this.target) { this.target = new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType }); this.uniforms.uMirror.value = this.target.texture; }
    this.target.setSize(s.x, s.y);
    const at = camera.position, ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const level = this.mesh.position.y; e.position.set(at.x, 2 * level - at.y, at.z); e.up.set(-up.x, up.y, -up.z); e.lookAt(at.x + ahead.x, e.position.y - ahead.y, at.z + ahead.z);
    e.updateMatrixWorld(); e.projectionMatrix.copy(camera.projectionMatrix);
    this.uniforms.uView.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(e.projectionMatrix).multiply(e.matrixWorldInverse);
    // Tilt the near edge of the view so nothing below the water sneaks into the mirror.
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -level + 0.05).applyMatrix4(e.matrixWorldInverse), P = e.projectionMatrix.elements;
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const q = new THREE.Vector4((Math.sign(clip.x) + P[8]) / P[0], (Math.sign(clip.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]);
    clip.multiplyScalar(2 / clip.dot(q)); P[2] = clip.x; P[6] = clip.y; P[10] = clip.z + 1; P[14] = clip.w; e.projectionMatrixInverse.copy(e.projectionMatrix).invert();
    const old = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.target); renderer.clear(); renderer.render(scene, e); renderer.setRenderTarget(old); renderer.shadowMap.autoUpdate = auto;
  }
  dispose() { this.target?.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
