// Sound effects and music are made on the spot. Speech uses recorded clips from voice/ when there are any
// (see tools/make-voices.mjs), and the computer's own voice for everything else.
let ctx = null, out, musicBus, noise, timer = null;
let level = 0.32;                    // how loud the music is when nobody is speaking
export const audio = { music: true, voice: true };
const hz = (n) => 440 * 2 ** ((n - 69) / 12);

export function wake() {
  if ('speechSynthesis' in window) speechSynthesis.getVoices();
  if (!ctx) {
    ctx = new AudioContext();
    out = ctx.createDynamicsCompressor(); out.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = level; musicBus.connect(out);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  ctx.resume();
}

function tone(freq, { at = 0, dur = 0.25, type = 'triangle', vol = 0.3, to = null, bus = out } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.02);
}
function hiss({ at = 0, dur = 0.25, from = 900, to = 300, vol = 0.25, bus = out } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = 'bandpass'; f.Q.value = 0.8;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(out === bus ? out : bus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}

const climb = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
let streak = 0, lastCoin = 0;
export const sfx = {
  coin() { const now = ctx?.currentTime ?? 0; streak = now - lastCoin < 1 ? Math.min(streak + 1, climb.length - 1) : 0; lastCoin = now; const n = 76 + climb[streak]; tone(hz(n), { dur: 0.16, vol: 0.2 }); tone(hz(n + 7), { at: 0.05, dur: 0.22, vol: 0.14 }); },
  gem() { [0, 4, 7, 12, 16].forEach((n, i) => tone(hz(79 + n), { at: i * 0.06, dur: 0.4, vol: 0.2, type: 'sine' })); },
  flap() { hiss({ dur: 0.3, from: 1100, to: 260, vol: 0.4 }); },
  jump() { tone(260, { to: 620, dur: 0.22, vol: 0.25, type: 'sine' }); },
  land() { tone(130, { to: 60, dur: 0.18, vol: 0.4, type: 'sine' }); hiss({ dur: 0.15, from: 500, to: 150, vol: 0.2 }); },
  bump() { tone(190, { to: 80, dur: 0.35, vol: 0.4, type: 'square' }); tone(120, { at: 0.1, to: 210, dur: 0.3, vol: 0.3, type: 'sine' }); },
  tick() { tone(hz(84), { dur: 0.06, vol: 0.12, type: 'sine' }); },
  pick() { tone(hz(72), { dur: 0.14, vol: 0.28 }); tone(hz(79), { at: 0.08, dur: 0.25, vol: 0.28 }); },
  friend() { [0, 7, 12].forEach((n, i) => tone(hz(67 + n), { at: i * 0.09, dur: 0.35, vol: 0.24 })); },
  nope() { tone(hz(58), { dur: 0.2, vol: 0.22 }); tone(hz(55), { at: 0.14, dur: 0.3, vol: 0.22 }); },
  yes() { [0, 4, 7, 12].forEach((n, i) => tone(hz(72 + n), { at: i * 0.08, dur: 0.35, vol: 0.26 })); },
  fanfare() { [[0, 0], [0.16, 0], [0.32, 0], [0.48, 5], [0.8, 4], [1.0, 5], [1.2, 9], [1.44, 12]].forEach(([at, n]) => [0, 4, 7].forEach((c) => tone(hz(67 + n + c), { at, dur: 0.42, vol: 0.13, type: 'sawtooth' }))); },
  spill() { [16, 12, 9, 5, 2].forEach((n, i) => tone(hz(72 + n), { at: i * 0.06, dur: 0.14, vol: 0.2 })); },
  splash() { hiss({ dur: 0.7, from: 2600, to: 240, vol: 0.6 }); hiss({ at: 0.12, dur: 0.6, from: 900, to: 160, vol: 0.4 }); },
  stroke() { hiss({ dur: 0.35, from: 700, to: 200, vol: 0.28 }); [0, 1].forEach((i) => tone(300 + i * 160, { at: 0.08 + i * 0.09, to: 640 + i * 200, dur: 0.1, vol: 0.08, type: 'sine' })); },
  pop() { hiss({ dur: 0.08, from: 2400, to: 900, vol: 0.5 }); tone(700, { to: 220, dur: 0.1, vol: 0.25, type: 'square' }); },
  count(n) { tone(hz(n ? 67 : 79), { dur: n ? 0.14 : 0.4, vol: 0.3 }); },
  gate(n) { tone(hz(72 + climb[Math.min(n, climb.length - 1)]), { dur: 0.25, vol: 0.26 }); },
  slow() { tone(330, { to: 150, dur: 0.4, vol: 0.12, type: 'sine' }); },
  whoosh() { hiss({ dur: 0.5, from: 500, to: 3200, vol: 0.4 }); hiss({ at: 0.06, dur: 0.6, from: 2400, to: 300, vol: 0.28 }); },
  stamp() { tone(95, { to: 45, dur: 0.25, vol: 0.6, type: 'sine' }); hiss({ dur: 0.1, from: 1800, to: 500, vol: 0.35 }); },
};

// A light marimba tune that never repeats exactly, in each country's own scale and speed.
export function playTune(tune) {
  stopTune();
  if (!ctx || !audio.music) return;
  const step = 60 / tune.bpm / 2, chords = [0, 3, 4, 0];
  let n = 0, next = ctx.currentTime + 0.1, last = 4;
  const note = (deg) => tune.root + tune.scale[((deg % 5) + 5) % 5] + 12 * Math.floor(deg / 5);
  const motif = Array.from({ length: 8 }, () => Math.random() < 0.7);
  timer = setInterval(() => {
    if (ctx.currentTime - next > 1) next = ctx.currentTime + 0.05;
    while (next < ctx.currentTime + 0.25) {
      const beat = n % 8, bar = Math.floor(n / 8), chord = chords[bar % 4], at = Math.max(0, next - ctx.currentTime);
      if (beat === 0 || beat === 5) tone(hz(note(chord) - 12), { at, dur: 0.5, vol: 0.5, bus: musicBus });
      if (beat % 2 === 0) { tone(hz(note(chord + 2)), { at, dur: 0.18, vol: 0.13, bus: musicBus }); tone(hz(note(chord + 4)), { at, dur: 0.18, vol: 0.13, bus: musicBus }); }
      if (motif[beat] && bar % 8 < 7) { last = Math.max(4, Math.min(11, last + Math.round((Math.random() - 0.5) * 4))); tone(hz(note(last) + 12), { at, dur: 0.3, vol: 0.3, bus: musicBus }); }
      hiss({ at, dur: 0.05, from: 5200, to: 4200, vol: beat % 2 ? 0.05 : 0.09, bus: musicBus });
      n++; next += step;
    }
  }, 80);
}
export function stopTune() { clearInterval(timer); timer = null; }

const voices = {};
const BEST = { en: [/Premium|Enhanced|Siri/, /Ava|Zoe|Evan/, /Google US English/, /Samantha/], es: [/(Premium|Enhanced)/, /Paulina/, /Google español de Estados Unidos/, /Mónica|Google español/] };
function pickVoice(lang) {
  const all = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(lang));
  for (const want of BEST[lang]) { const v = all.find((q) => want.test(q.name)); if (v) return v; }
  return all.find((v) => /en-US|es-MX|es-US/.test(v.lang)) ?? all[0] ?? null;
}

let clips = {}, clip = null, line = [], turn = 0;
fetch('voice/manifest.json').then((r) => (r.ok ? r.json() : {})).then((m) => { clips = m; }, () => {});
const duck = (v) => { if (musicBus) musicBus.gain.setTargetAtTime(v, ctx.currentTime, 0.15); };
const quiet = () => { turn++; line = []; if (clip) { clip.pause(); clip = null; } if ('speechSynthesis' in window) speechSynthesis.cancel(); duck(level); };
let talking = false;

// On a call with a friend: softer music, so they can hear each other. A phone also plays sound in a different way once its microphone
// is on, and can go very quiet. Saying what the sound is for, and starting it again, helps.
export async function calling(on, mic = false) {
  level = on ? 0.15 : 0.32; if (!talking) duck(level); if (!navigator.audioSession) return;
  try { navigator.audioSession.type = mic ? 'play-and-record' : 'auto'; if (ctx && mic) { await ctx.suspend(); await ctx.resume(); } } catch { /* an older phone */ }
}

function next() {
  const it = line.shift(), mine = turn; talking = !!it;
  if (!it) return duck(level);
  let over = false; const done = () => { if (!over && mine === turn) { over = true; next(); } };
  duck(0.12);
  const synth = () => {
    if (!('speechSynthesis' in window)) return done();
    const u = new SpeechSynthesisUtterance(it.text); u.lang = it.lang === 'es' ? 'es-MX' : 'en-US';
    const v = (voices[it.lang] ??= pickVoice(it.lang)); if (v) u.voice = v;
    u.rate = it.lang === 'es' ? 0.85 : 0.95; u.pitch = 1.1; u.onend = u.onerror = done; speechSynthesis.speak(u);
    setTimeout(done, 2500 + it.text.length * 110);          // some browsers forget to say when they finish
  };
  const file = clips[it.text];
  if (!file) return synth();
  clip = new Audio(`voice/${file}`); clip.onended = done; clip.onerror = () => { if (mine === turn) synth(); }; clip.play().catch(() => { if (mine === turn) synth(); });
}
// Reads aloud. `now` cuts off whatever is being said; `wait` lines up behind it; otherwise short hints are skipped while talking.
export function say(text, { now = false, wait = false, lang = 'en' } = {}) {
  if (!audio.voice || !text) return;
  if (now) { quiet(); talking = false; } else if (talking && !wait) return;
  line.push({ text, lang }); if (!talking) next();
}
export const speaking = () => talking;
export const hush = () => { quiet(); talking = false; };
