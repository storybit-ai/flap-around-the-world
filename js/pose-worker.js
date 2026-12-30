// Finds people in camera frames, off the main thread so the game stays smooth.
// Everything here runs on this computer. No picture is ever sent anywhere.
import { FilesetResolver, PoseLandmarker } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/vision_bundle.mjs';

const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const MODEL = (kind) => `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_${kind}/float16/latest/pose_landmarker_${kind}.task`;
let finder = null, lastT = 0, now = null, slow = 0, count = 0;

async function load({ people, kind, conf = 0.35 }) {      // a low bar finds small kids and second players sooner
  now = { people, kind, conf }; slow = count = 0;
  const files = await FilesetResolver.forVisionTasks(WASM, true);
  const make = (delegate) => PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: MODEL(kind), delegate },
    runningMode: 'VIDEO', numPoses: people,
    minPoseDetectionConfidence: conf, minPosePresenceConfidence: conf, minTrackingConfidence: 0.5,
  });
  try { finder = await make('GPU'); return 'GPU'; }
  catch (e) { console.warn('GPU tracking unavailable, using CPU', e); finder = await make('CPU'); return 'CPU'; }
}

onmessage = async ({ data }) => {
  try {
    if (data.type === 'load') postMessage({ type: 'ready', on: await load(data) });
    else if (data.type === 'people') { if (now) { now.people = data.people; now.wide = data.wide; } await finder?.setOptions({ numPoses: data.people }); }
    else if (data.type === 'frame') {
      const start = performance.now();
      lastT = Math.max(lastT + 1, Math.round(data.t));
      let poses = [];
      if (finder) {
        const r = finder.detectForVideo(data.bitmap, lastT);
        poses = r.landmarks.map((lm) => lm.map(({ x, y, z, visibility }) => ({ x, y, z, visibility })));
      }
      data.bitmap.close();
      const ms = performance.now() - start;
      postMessage({ type: 'poses', poses, t: data.t, ms });
      // On an older computer, swap to the smaller, quicker model. The first frames are always slow, so skip those.
      if (now.kind === 'full' && !now.wide && ++count > 20) { slow += ms > 42 ? 1 : -1; slow = Math.max(0, slow); if (slow > 25) { const old = finder; await load({ ...now, kind: 'lite' }); old.close(); postMessage({ type: 'lighter' }); } }
    }
  } catch (e) {
    data.bitmap?.close?.();
    postMessage({ type: 'error', message: String(e?.message ?? e), fatal: data.type === 'load' });
  }
};
