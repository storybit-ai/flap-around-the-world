import { Crowd } from './gestures.js';
import { actor } from './synth.js';
import { Tuner } from './power.js';

// The best camera to start with. Any other camera can be picked on the setup screen.
const score = (label) => {
  const s = label.toLowerCase();
  if (/pocket|osmo|dji/.test(s)) return 5;
  if (/realsense/.test(s)) return /rgb|color/.test(s) ? 4 : /depth|infrared|stereo/.test(s) ? -1 : 3;
  if (/virtual|obs|ndi/.test(s)) return -2;
  if (/^front|front camera|facing front/.test(s)) return 3;          // on a phone, the side with the screen
  if (/back|rear|facing back/.test(s)) return 1;
  if (/iphone|continuity|desk view/.test(s)) return 1;
  return 2;
};

// For talking to a friend, without sending their own voice back to them. (Chrome also knows `echoCancellation: 'all'`, but with that the
// microphone can switch itself off again right away.)
export const MIC = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };

// Opens a stream, but gives up if a camera that is already allowed sends no picture for 15 seconds.
async function openStream(want) {
  const allowed = await navigator.permissions?.query({ name: 'camera' }).then((p) => p.state === 'granted', () => false);
  const asked = navigator.mediaDevices.getUserMedia(want);
  if (!allowed) return asked;
  let timer;
  const late = new Promise((_, fail) => { timer = setTimeout(() => {
    asked.then((s) => s.getTracks().forEach((t) => t.stop()), () => {});
    fail(new Error('The camera is connected but sent no picture. Unplug it, plug it back in, choose Webcam on its screen, then reload this page.'));
  }, 15000); });
  try { return await Promise.race([asked, late]); } finally { clearTimeout(timer); }
}

const ROOM = 5;      // how many people to follow while names are being called

export class Camera {
  constructor(video) {
    this.video = video; this.crowd = new Crowd(1); this.room = new Crowd(ROOM); this.people = []; this.wide = false; this.heard = 0; this.controls = []; this.poses = [];
    this.on = false; this.mirror = true; this.status = 'off'; this.fps = 0; this.ms = 0;
    this.busy = false; this.stream = null; this.lastPose = 0;
  }

  setPeople(n) { this.crowd.setCount(n); this.controls = this.crowd.slots.map((s) => s.body.c); this.ask(); }
  ask() { this.worker?.postMessage({ type: 'people', people: this.wide ? ROOM : this.crowd.count }); this.tuner?.restart(); }

  // Watch everyone in the room, not just as many people as there are players, so someone on the couch cannot take a player's place.
  watch(wide) { if (wide === this.wide) return; this.wide = wide; if (wide) { this.room.setCount(ROOM); this.people = this.room.slots.map((s) => s.body.c); } this.ask(); }
  // Where each player is standing in the picture, left to right, and a way to give them new seats without losing track of them.
  spots() { return this.crowd.slots.map((s) => (s.x !== null && this.lastPose - s.last < 1.5 ? s.x : null)); }
  reseat(order) { this.crowd.slots = order.map((k) => this.crowd.slots[k]); this.controls = this.crowd.slots.map((s) => s.body.c); }
  // who[i]: which person in the room sits in seat i.
  place(who) { this.crowd.place(who.map((k) => { const s = this.room.slots[k]; return s && s.x !== null ? { x: s.x, S: s.S } : null; }), this.lastPose); this.controls = this.crowd.slots.map((s) => s.body.c); }
  // If the tracker goes quiet, nobody is "seen" any more, and it is asked again. Without this, the last picture would seem to last forever.
  check() {
    if (!this.on || this.status !== 'ready' || !this.heard) return; const quiet = performance.now() - this.heard;
    if (quiet > 2000) for (const c of [...this.controls, ...this.people]) { c.seen = false; c.hand = null; }
    if (quiet > 6000 && this.busy) { this.busy = false; this.heard = performance.now() - 2001; }
  }

  static async list() {
    const all = await navigator.mediaDevices.enumerateDevices();
    return all.filter((d) => d.kind === 'videoinput').sort((a, b) => score(b.label) - score(a.label));
  }

  // Opens a camera. With no id, asks for permission and then picks the best one attached. mic: ask for the microphone in the same
  // question, and hand it over as `voice`. No microphone, or not allowed? Then there is a picture and no voice.
  async open(id, { mic = false } = {}) {
    this.close();
    // Keep this at 30 frames a second. Asking for 60 makes the Pocket 3 send 4K H.264, which macOS cannot decode.
    const size = { width: { ideal: this.light ? 640 : 1280, max: 1920 }, height: { ideal: this.light ? 360 : 720, max: 1080 }, frameRate: { ideal: 30, max: 30 } };
    // When the camera is already allowed, go straight to the best one instead of opening the default first.
    if (!id) { const best = (await Camera.list())[0]; if (best?.label) id = best.deviceId; }
    const get = (video, audio = false) => openStream({ video, audio }), first = id ? { ...size, deviceId: { exact: id } } : size;
    let stream = mic ? await get(first, MIC).catch(() => null) : null; stream ??= await get(first);
    const voice = stream.getAudioTracks()[0] ?? null; if (voice) stream.removeTrack(voice); let devices;
    try {
      devices = await Camera.list(); const using = stream.getVideoTracks()[0].getSettings().deviceId;
      if (!id && devices[0] && devices[0].deviceId !== using) {
        stream.getTracks().forEach((t) => t.stop());
        stream = await get({ ...size, deviceId: { exact: devices[0].deviceId } });
      }
      this.close(); this.stream = stream; this.video.srcObject = stream;        // never two at a time, also when somebody asked twice
      await this.video.play();
    } catch (e) { voice?.stop(); throw e; }        // no picture after all? Then the microphone does not stay on either
    this.on = true;
    const track = stream.getVideoTracks()[0];
    track.addEventListener('ended', () => { this.on = false; this.status = 'unplugged'; });
    this.loop();
    return { devices, id: track.getSettings().deviceId, label: track.label, voice };
  }

  close() { this.stream?.getTracks().forEach((t) => t.stop()); this.stream = null; this.on = false; this.poses = []; }

  // Starts one tracker in a worker of its own.
  startWorker([kind, on]) {
    return new Promise((done, fail) => {
      const w = new Worker(new URL('./pose-worker.js', import.meta.url), { type: 'module' });
      const stop = (message) => { w.terminate(); fail(new Error(message)); };
      w.onerror = (e) => stop(e.message || 'The body tracker could not load. Check the internet connection.');
      w.onmessage = ({ data }) => { if (data.type === 'ready') done(w); if (data.type === 'error') stop(data.message); };
      w.postMessage({ type: 'load', people: this.wide ? ROOM : this.crowd.count, kind, on });
    });
  }
  // Puts a tracker to work. The old one keeps going until this moment, so nobody is lost while a new one loads.
  use(worker, [kind, on]) {
    this.worker?.terminate(); this.worker = worker; this.busy = false; this.delegate = on; this.kind = kind; this.tuner.restart();
    worker.onerror = (e) => { console.warn('tracker:', e.message); this.busy = false; };
    worker.onmessage = ({ data }) => {
      if (worker !== this.worker) return;
      if (data.type === 'poses') { this.receive(data); if (!this.wide && !this.swapping) { const way = this.tuner.time(data.ms); if (way) this.swap(way); } }      // looking for a whole roomful is always slower, so that does not count
      if (data.type === 'error') { this.busy = false; console.warn('tracker:', data.message); }
    };
    this.ask();
  }
  async swap(way) {
    this.swapping = true;
    try { this.use(await this.startWorker(way), way); if (this.tuner.done) this.onSettled?.(way); }
    catch (e) { console.warn('That tracker would not start, so the old one stays.', e); this.tuner.done = true; }
    this.swapping = false;
  }
  // ways: which trackers to try, best first. See power.js.
  loadTracker(ways) {
    return (this.loading ??= (async () => {
      this.status = 'loading'; this.tuner = new Tuner(ways); let last;
      for (const way of ways) {
        try { this.use(await this.startWorker(way), way); this.tuner.at = ways.indexOf(way); this.status = 'ready'; this.setPeople(this.crowd.count); return; }
        catch (e) { last = e; console.warn('This tracker would not start:', way.join(' '), e.message); }
      }
      this.status = 'failed'; this.loading = null; throw last;
    })());
  }

  loop() {
    const stream = this.stream; let sent = 0;
    const tick = async () => {
      if (this.stream !== stream || !stream) return;
      const now = performance.now(), rest = this.light ? Math.max(40, this.ms * 1.3) : 0;       // on an older computer, leave time to draw the game too
      if (this.busy && now - sent > 5000 && !this.swapping) { const way = this.tuner.stuck(); if (way) this.swap(way); else { this.busy = false; sent = now; } }      // the first frame can take a few seconds, but not this long
      if (!this.busy && this.status === 'ready' && this.video.readyState >= 2 && now - sent >= rest) {
        this.busy = true; sent = now;
        try {
          const small = this.light && this.video.videoWidth > 640;
          const bitmap = await (small ? createImageBitmap(this.video, { resizeWidth: 640, resizeHeight: Math.round(640 * this.video.videoHeight / this.video.videoWidth), resizeQuality: 'low' }) : createImageBitmap(this.video));
          this.worker.postMessage({ type: 'frame', bitmap, t: performance.now() }, [bitmap]);
        } catch { this.busy = false; }
      }
      this.video.requestVideoFrameCallback(tick);
    };
    this.video.requestVideoFrameCallback(tick);
  }

  receive({ poses, t, ms }) {
    this.busy = false; this.heard = performance.now();
    const now = t / 1000, gap = now - this.lastPose;
    this.lastPose = now; this.ms += 0.1 * (ms - this.ms);
    if (gap > 0 && gap < 1) this.fps += 0.1 * (1 / gap - this.fps);
    this.poses = poses;
    const aspect = (this.video.videoWidth || 16) / (this.video.videoHeight || 9);
    this.aspect = aspect;
    this.controls = this.crowd.update(poses, now, { aspect, mirror: this.mirror });
    if (this.wide) this.people = this.room.update(poses, now, { aspect, mirror: this.mirror });
  }

  // Feeds pretend players through the same path as the real tracker (?sim=N).
  simulate(t, wants) {
    this.receive({ poses: this.crowd.slots.map((_, i) => actor(i, this.crowd.count, t, wants(i), this.mirror)), t: t * 1000, ms: 0 });
  }
}
