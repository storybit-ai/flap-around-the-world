// Pictures, prompts, and pointing. Every instruction is shown as a moving figure and read aloud,
// because the players may not read yet.
import * as THREE from 'three';
import { ANIMALS, PLAYER_COLORS, group } from './models.js';
import { sfx } from './sound.js';

export const $ = (q, root = document) => root.querySelector(q);

// A little figure acting out a move.
export function figure(kind) {
  const limb = (cls, d) => `<g class="${cls}"><path d="${d}"/></g>`;
  const legs = kind === 'run'
    ? limb('legA', 'M100 122 L112 146 L104 172') + limb('legB', 'M100 122 L112 146 L104 172')
    : limb('legA', 'M100 122 L84 172') + limb('legB', 'M100 122 L116 172');
  return `<svg class="fig fig-${kind}" viewBox="0 0 200 200" role="img" aria-label="${kind}"><g class="whole"><circle cx="100" cy="38" r="18"/>
    <path d="M100 62 L100 122"/>${legs}<g class="arms">${limb('armL', 'M100 76 L38 76')}${limb('armR', 'M100 76 L162 76')}</g></g></svg>`;
}

// A player, from the front. p: their colors.
export const face = (p) => `<svg viewBox="0 0 100 100"><path d="M50 34 6 22 14 62 40 66Z" fill="${p.wing[0]}"/><path d="M50 34 94 22 86 62 60 66Z" fill="${p.wing[0]}"/><path d="M50 40 12 34 20 58 42 62ZM50 40 88 34 80 58 58 62Z" fill="${p.wing[1]}"/><rect x="36" y="44" width="28" height="42" rx="13" fill="${p.main}"/><circle cx="50" cy="34" r="17" fill="${p.skin}"/><path d="M32 33a18 18 0 0 1 36 0Z" fill="${p.dark}"/></svg>`;

// Snapshots of the 3D animals, used on cards and in puzzles.
export function portraits() {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setSize(320, 320, false);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 100), out = {};
  scene.add(new THREE.HemisphereLight('#ffffff', '#c9d6e8', 2.4)); const s = new THREE.DirectionalLight('#fff4dc', 2.4); s.position.set(-3, 5, 6); scene.add(s);
  for (const [k, make] of Object.entries(ANIMALS)) {
    const a = make(), g = group(a.body); if (k !== 'whale') a.move(0.35);
    a.body.rotation.set(/cockatoo|albatross|condor|pigeon|nene|macaw|eagle/.test(k) ? 0.75 : 0.06, -0.62, 0); scene.add(g);
    const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    const wide = k === 'whale' ? 0.4 : /cockatoo|albatross|condor|pigeon|nene|macaw|eagle/.test(k) ? 0.46 : 0.52, span = Math.max(size.x, size.y) * wide / Math.tan(13 * Math.PI / 180);
    cam.position.set(c.x, c.y + span * 0.12, c.z + span); cam.lookAt(c); r.render(scene, cam);
    out[k] = r.domElement.toDataURL(); scene.remove(g);
  }
  r.dispose(); r.forceContextLoss();
  return out;
}

// Hands as cursors: point at something and hold still to pick it.
export class Hands {
  constructor(layer) { this.layer = layer; this.dots = []; this.hold = 1.15; this.by = null; }      // by: which player made the pick that is happening now
  update(dt, controls, on) {
    while (this.dots.length < controls.length) {
      const el = document.createElement('div'); el.className = 'hand';
      el.innerHTML = '<svg viewBox="0 0 100 100"><circle class="track" cx="50" cy="50" r="42"/><circle class="fill" cx="50" cy="50" r="42" pathLength="100"/><circle class="dot" cx="50" cy="50" r="20"/></svg>';
      this.layer.append(el); this.dots.push({ el, x: 0.5, y: 0.5, on: null, t: 0, cool: 0 });
    }
    document.querySelectorAll('.aimed').forEach((q) => q.classList.remove('aimed'));
    this.dots.forEach((d, i) => {
      d.el.style.setProperty('--c', PLAYER_COLORS[i].main);
      const h = on && controls[i]?.seen ? controls[i].hand : null;
      d.el.classList.toggle('show', !!h); d.cool = Math.max(0, d.cool - dt);
      if (!h) { d.on = null; d.t = 0; return; }
      const k = 1 - Math.exp(-dt / 0.09); d.x += (h.x - d.x) * k; d.y += (h.y - d.y) * k;
      const px = (0.03 + d.x * 0.94) * innerWidth, py = (0.05 + d.y * 0.9) * innerHeight;
      d.el.style.transform = `translate(${px}px, ${py}px)`;
      const hit = document.elementsFromPoint(px, py).map((q) => q.closest?.('[data-pick], [data-vote]')).find((q) => q && !q.disabled) ?? null;
      if (hit !== d.on) { d.on = hit; d.t = 0; if (hit) { sfx.tick(); hit.dispatchEvent(new CustomEvent('aim', { bubbles: true })); } }
      if (hit) { hit.classList.add('aimed'); if (!d.cool && 'pick' in hit.dataset) d.t += dt; }
      if (hit && d.t > this.hold) { d.t = 0; d.cool = 0.9; sfx.pick(); this.by = i; hit.click(); this.by = null; }
      d.el.style.setProperty('--p', Math.min(100, d.t / this.hold * 100));
    });
  }
}

// Draws who the camera sees, as stick figures only.
export function drawBodies(canvas, controls, aspect = 16 / 9, video = null, mirror = true, paint = (i) => PLAYER_COLORS[i]?.main) {
  const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  g.clearRect(0, 0, W, H);
  const s = Math.min(W / aspect, H), w = s * aspect, ox = (W - w) / 2, oy = (H - s) / 2;
  if (video?.videoWidth) { g.save(); g.globalAlpha = 0.55; if (mirror) { g.translate(W, 0); g.scale(-1, 1); } g.drawImage(video, ox, oy, w, s); g.restore(); }
  g.lineCap = g.lineJoin = 'round';
  controls.forEach((c, i) => {
    if (!c.seen || !c.points) return;
    const { a, b, nose, sh, hip } = c.points, X = (p) => ox + p.x * s, Y = (p) => oy + p.y * s;
    const line = (...pts) => { g.beginPath(); pts.forEach((p, k) => g[k ? 'lineTo' : 'moveTo'](X(p), Y(p))); g.stroke(); };
    for (const [col, lw] of [['#16274a', c.S * s * 0.3], [paint(i) ?? '#aab6c8', c.S * s * 0.17]]) {
      g.strokeStyle = g.fillStyle = col; g.lineWidth = lw;
      line(a.wr, a.el, a.sh, b.sh, b.el, b.wr); line(sh, hip); line(a.hip, b.hip);
      if (a.kn.v > 0.35) line(a.hip, a.kn, a.an); if (b.kn.v > 0.35) line(b.hip, b.kn, b.an);
      g.beginPath(); g.arc(X(nose), Y(nose), c.S * s * 0.2 + lw * 0.4, 0, 7); g.fill();
    }
  });
}
