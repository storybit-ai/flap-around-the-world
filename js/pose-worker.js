// Finds people in camera frames, off the main thread so the game stays smooth.
// Everything here runs on this computer. No picture is ever sent anywhere.
// Each worker loads one model, once: the tracking code cannot be loaded a second time in the same worker. To change models, camera.js starts a new worker.
import { FilesetResolver, PoseLandmarker } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/vision_bundle.mjs';

const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const MODEL = (kind) => `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_${kind}/float16/latest/pose_landmarker_${kind}.task`;
let finder = null, lastT = 0;

async function load({ people, kind, on, conf = 0.35 }) {      // a low bar finds small kids and second players sooner
  finder = await PoseLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(WASM, true), {
    baseOptions: { modelAssetPath: MODEL(kind), delegate: on },
    runningMode: 'VIDEO', numPoses: people,
    minPoseDetectionConfidence: conf, minPosePresenceConfidence: conf, minTrackingConfidence: 0.5,
  });
}

onmessage = async ({ data }) => {
  try {
    if (data.type === 'load') { await load(data); postMessage({ type: 'ready' }); }
    else if (data.type === 'people') await finder?.setOptions({ numPoses: data.people });
    else if (data.type === 'frame') {
      const start = performance.now();
      lastT = Math.max(lastT + 1, Math.round(data.t));
      let poses = [];
      if (finder) {
        const r = finder.detectForVideo(data.bitmap, lastT);
        poses = r.landmarks.map((lm) => lm.map(({ x, y, z, visibility }) => ({ x, y, z, visibility })));
      }
      data.bitmap.close();
      postMessage({ type: 'poses', poses, t: data.t, ms: performance.now() - start });
    }
  } catch (e) {
    data.bitmap?.close?.();
    postMessage({ type: 'error', message: String(e?.message ?? e), fatal: data.type === 'load' });
  }
};
