import * as THREE from 'three';
import { COUNTRIES } from './countries.js';
import { Trip } from './world.js';
import { Globe } from './globe.js';
import { skyLight } from './sky.js';
import { Film } from './film.js';
import { Camera } from './camera.js';
import { Keys } from './keys.js';
import { Puzzles } from './puzzles.js';
import { $, figure, portraits, Hands, drawBodies } from './ui.js';
import { PLAYER_COLORS } from './models.js';
import { audio, wake, sfx, playTune, stopTune, say, hush } from './sound.js';
import { PROFILES, MAX_PLAYERS, seat } from './profiles.js';
import { Tunnels, CAVE_TOP } from './bonus.js';
import { Race, Board } from './race.js';
import { RULES as RACE } from './race-rules.js';
import { crouchFor } from './flight.js';
import { phone } from './phone.js';
import { Claim, Pilot, Tallest, leftToRight } from './pilot.js';
import { SAY, raise } from './words.js';
import { power, WAYS } from './power.js';
import { setPlain } from './surfaces.js';

const params = new URLSearchParams(location.search);
// How much the camera swoops: 0 is steady, 1 swoopy, 1.4 extra swoopy. Grown-ups choose it on the setup screen ("View");
// ?moves=0.5 in the address sets it for one visit. People who ask their computer for less motion start out steady.
const lively = () => Math.max(0, Math.min(1.5, (params.has('moves') ? +params.get('moves') : +set.moves) || 0));
const SIM = params.has('sim') ? Math.max(1, Math.min(MAX_PLAYERS, +params.get('sim') || 1)) : 0;   // pretend players, for testing
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('flap.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('flap.' + k, JSON.stringify(v)); } catch { /* private window */ } } };
const set = { spot: 'front', players: '1', pace: '0.72', moves: matchMedia('(prefers-reduced-motion: reduce)').matches ? '0' : '1', voice: true, music: true, camera: null, picture: 'auto', ...store.get('settings', {}) };
const passport = store.get('passport', {});
const records = store.get('records', {});              // per person: { coins, tunnel }
const count = () => +set.players;
let who = [];                                          // who[i] is the profile id in seat i
const save = () => store.set('settings', set);

const renderer = new THREE.WebGLRenderer({ canvas: $('#world'), antialias: power !== 'none', powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.98;
const film = new Film(renderer);
const globe = new Globe(), camera = new Camera($('#video')), keys = new Keys(), hands = new Hands($('#hands'));
globe.scene.environment = skyLight(renderer, COUNTRIES.chile); globe.scene.environmentIntensity = 0.8;
const pics = portraits(), puzzles = new Puzzles($('#puzzle'), pics);
let race = null, solo = null, trip = null, place = null, screen = 'setup', view = globe, paused = false, lonely = 0, useKeys = false, controls = [], clock = 0;

// Picture quality steps down by itself on slower computers, and the choice is remembered.
// mirror: how sharp reflections are. grass: how much of it. film: glow, sunbeams and color grading.
// plain: simple surfaces and fewer corners, drawn a steady 30 times a second, which leaves room for tracking bodies.
const LOOKS = [{ dots: 1.5, shadows: 2048, mirror: 0.5, grass: 1, film: true }, { dots: 1, shadows: 2048, mirror: 0.4, grass: 0.7, film: true }, { dots: 1, shadows: 1024, mirror: 0, grass: 0.35, film: true }, { dots: 1, shadows: 0, mirror: 0, grass: 0.15, film: false, plain: true }, { dots: 0.75, shadows: 0, mirror: 0, grass: 0, film: false, plain: true }, { dots: 0.5, shadows: 0, mirror: 0, grass: 0, film: false, plain: true }];
const PLAIN = 3, BEAT = 1000 / 30;
// Older laptops start light. Everyone starts from what suited this computer last time, unless a grown-up chose Fast or Pretty.
const firstLook = () => (params.has('look') ? +params.get('look') : set.picture === 'pretty' ? 0 : Math.max(set.picture === 'fast' ? PLAIN : 0, store.get('look3', power === 'strong' ? 0 : power === 'weak' ? PLAIN : LOOKS.length - 1)));
let look = Math.max(0, Math.min(LOOKS.length - 1, firstLook() || 0)), pace = 16, jank = 0, settle = 0;
setPlain(!!LOOKS[look].plain); camera.light = power !== 'strong' || set.picture === 'fast';
function useLook() {
  const q = LOOKS[look]; setPlain(!!q.plain); camera.light = power !== 'strong' || !!q.plain; globe.scene.environmentIntensity = q.plain ? 0.6 : 0.8; pace = 16; jank = 0; settle = 1500; renderer.shadowMap.enabled = q.shadows > 0;
  if (trip) { trip.useLook(q); trip.sun.castShadow = q.shadows > 0; if (q.shadows) { trip.sun.shadow.mapSize.set(q.shadows, q.shadows); trip.sun.shadow.map?.dispose(); trip.sun.shadow.map = null; } }
  resize();
}
function watchSpeed(ms) {
  if (document.hidden || paused || ms > 3000) { jank = 0; return; }
  if (settle > 0) { settle -= Math.min(ms, 400); return; }                    // a new place, or a new quality, is always slow for a moment
  const q = LOOKS[look], late = q.plain ? 45 : 26; pace += 0.05 * (Math.min(ms, 400) - pace); jank = pace > late ? jank + ms : 0;
  if (jank > 1800 && look < LOOKS.length - 1 && set.picture !== 'pretty') { look = look < PLAIN && pace > 45 ? PLAIN : look + 1; if (!params.has('look')) store.set('look3', look); useLook(); }
}
function resize() {
  const W = innerWidth || 1, H = innerHeight || 1; renderer.setPixelRatio(Math.min(devicePixelRatio, LOOKS[look].dots)); renderer.setSize(W, H, false);
  for (const v of [globe, trip, solo, race]) if (v) { v.camera.aspect = W / H; v.camera.updateProjectionMatrix(); }
  if (screen === 'setup') innerWidth > 900 ? globe.layout(-1.6, -0.9, 0) : globe.layout(0, -3, 0); else globe.layout(0, 0.95, -1.2);
}
addEventListener('resize', resize); visualViewport?.addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 350));        // phones slide their bars in and out
function show(name) { screen = name; document.body.dataset.screen = name; resize(); }

// --- setup ----------------------------------------------------------------
function paintSettings() {
  document.querySelectorAll('.seg').forEach((seg) => seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', seg.dataset.set === 'sound' ? !!set[b.dataset.v] : set[seg.dataset.set] === b.dataset.v)));
  camera.mirror = set.spot === 'front'; audio.voice = set.voice; audio.music = set.music;
}
document.querySelectorAll('.seg').forEach((seg) => seg.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (seg.dataset.set === 'sound') set[b.dataset.v] = !set[b.dataset.v]; else set[seg.dataset.set] = b.dataset.v;
  if (seg.dataset.set === 'players') camera.setPeople(+set.players);
  if (seg.dataset.set === 'spot') camera.crowd.slots.forEach((s) => { s.x = null; s.body.reset(); });
  if (seg.dataset.set === 'picture') { store.set('look3', undefined); look = Math.min(LOOKS.length - 1, firstLook()); useLook(); }
  save(); paintSettings();
}));
// Which body trackers to try, starting with the one that worked best on this computer before.
const trackers = () => { const ways = WAYS[camera.light ? 'weak' : 'strong'], best = store.get('tracker2', null), at = best ? ways.findIndex((w) => w.join() === best) : -1; return at > 0 ? ways.slice(at) : ways; };
if (power === 'none') $('#camMsg').textContent = 'This browser is not using the graphics chip, so the game will be slow. In Chrome, open Settings, then System, and turn on graphics acceleration.';
const camMsg = (t) => { $('#camMsg').textContent = t; };
async function openCamera(id) {
  $('#camOn').hidden = true; camMsg('Opening the camera…');
  try {
    const got = await camera.open(id);
    $('#camRow').hidden = false; $('#camPick').replaceChildren(...got.devices.map((d, i) => new Option(d.label || `Camera ${i + 1}`, d.deviceId, false, d.deviceId === got.id)));
    set.camera = got.id; save(); camMsg('Loading body tracking. The first time takes a moment…');
    camera.setPeople(+set.players); await camera.loadTracker(trackers()); $('#start').disabled = false; camMsg('Players stand 8 to 10 feet from the camera.');
  } catch (e) {
    console.warn(e); $('#camOn').hidden = false; $('#camOn').textContent = 'Try again';
    camMsg(e.name === 'NotAllowedError' ? 'The browser is not allowed to use the camera. Click the camera icon in the address bar and choose Allow.'
      : e.name === 'NotFoundError' ? 'No camera found. Plug it in, then try again.'
      : e.name === 'NotReadableError' ? 'Another app is using the camera. Close it, then try again.'
      : e.name === 'OverconstrainedError' ? 'That camera is not available any more. Try again to pick another.' : `Something went wrong: ${e.message}`);
    if (id && e.name === 'OverconstrainedError') set.camera = null;
  }
}
$('#camOn').onclick = () => openCamera(set.camera).catch(() => {});
$('#camPick').onchange = (e) => openCamera(e.target.value);
$('#start').onclick = () => { phone.start(); wake(); useKeys = false; begin(); };
$('#keysOnly').onclick = () => { phone.start(); wake(); useKeys = true; camera.close(); begin(); };

function begin() {
  document.body.classList.toggle('keys', useKeys); sfx.pick(); camera.setPeople(+set.players);
  if (useKeys) return toWho();
  show('ready'); readyFor = 0;
  $('.badges').innerHTML = [...Array(+set.players)].map((_, i) => `<div class="badge" style="--c:${PLAYER_COLORS[i].main}"></div>`).join('');
  held = Array(+set.players).fill(0); say(SAY.stand, { now: true });
}
let held = [], readyFor = 0;
function readyFrame(dt) {
  drawBodies($('#mirror'), controls, camera.aspect, null, camera.mirror);
  controls.forEach((c, i) => { held[i] = c.seen && c.armsOut ? Math.min(1, held[i] + dt) : held[i] >= 1 ? 1 : Math.max(0, held[i] - dt); $('.badges').children[i]?.style.setProperty('--p', held[i] * 100); });
  const seen = controls.filter((c) => c.seen), fits = seen.map((c) => c.fit), tip = $('.tip');
  tip.textContent = !seen.length ? 'Stand where the camera can see you.' : fits.includes('close') ? 'Too close! Take a step back.' : fits.includes('feet') ? 'Step back so I can see your feet.' : fits.includes('far') ? 'Come a little closer.' : '';
  const done = held.filter((h) => h >= 1).length;
  readyFor = done ? readyFor + dt : 0;
  if (done === held.length || readyFor > 7) { sfx.yes(); toWho(); }
}

// --- who is playing ------------------------------------------------------------
// Each player points at their own name, so the camera learns which body is which person.
let whoT = 0;
function toWho() {
  show('who'); view = globe; globe.focus(null); who = Array(count()).fill(null); whoT = 0; paintWho(); say(SAY.who, { now: true });
}
function paintWho() {
  const last = store.get('who', []), face = (p) => `<svg viewBox="0 0 100 100"><path d="M50 34 6 22 14 62 40 66Z" fill="${p.wing[0]}"/><path d="M50 34 94 22 86 62 60 66Z" fill="${p.wing[0]}"/><path d="M50 40 12 34 20 58 42 62ZM50 40 88 34 80 58 58 62Z" fill="${p.wing[1]}"/><rect x="36" y="44" width="28" height="42" rx="13" fill="${p.main}"/><circle cx="50" cy="34" r="17" fill="${p.skin}"/><path d="M32 33a18 18 0 0 1 36 0Z" fill="${p.dark}"/></svg>`;
  $('.people').innerHTML = PROFILES.map((p) => { const i = who.indexOf(p.id); return `<button type="button" class="person ${i >= 0 ? 'taken' : ''}" data-pick data-id="${p.id}" style="--c:${p.main}">${face(p)}<b>${p.name}</b></button>`; }).join('');
  const same = last.length === count() && !who.some(Boolean); $('#same').hidden = !same;
  if (same) $('#same').innerHTML = `Same as last time ${last.map((id) => `<i style="background:${PROFILES.find((p) => p.id === id)?.main}"></i>`).join('')}`;
}
function sit() {      // fill in anyone who did not choose, then go
  const last = store.get('who', []), free = [...last, ...PROFILES.map((p) => p.id)].filter((id) => !who.includes(id) && PROFILES.some((p) => p.id === id));
  who = who.map((id) => { if (id) return id; const next = free.shift(); while (free.includes(next)) free.splice(free.indexOf(next), 1); return next; });
  store.set('who', who); seat(who); rollCall().then((ok) => ok && toTravel());
}
$('.people').addEventListener('click', (e) => {
  const b = e.target.closest('[data-id]'); if (!b || screen !== 'who') return;
  const id = b.dataset.id, i = hands.by ?? Math.max(0, who.indexOf(null)); if (who[i] === id) return;
  if (who.includes(id)) { sfx.nope(); say(SAY.whoTaken, { now: true }); return; }
  who[i] = id; seat(who.filter(Boolean).length === who.length ? who : who.map((q, k) => q ?? PROFILES.filter((p) => !who.includes(p.id))[k]?.id)); whoT = 0;
  sfx.yes(); say(PROFILES.find((p) => p.id === id).name + '!', { now: true }); paintWho();
});
$('#same').onclick = () => { who = store.get('who', []).slice(0, count()); seat(who); sfx.yes(); sit(); };
function whoFrame(dt) { if (!who.some(Boolean)) return; whoT += dt; if (who.every(Boolean) ? whoT > 1.4 : whoT > 14) sit(); }
const nameOf = (i) => PROFILES.find((p) => p.id === who[i])?.name ?? PLAYER_COLORS[i].name;
const record = (i, patch) => { const id = who[i]; if (!id) return; records[id] = { coins: 0, tunnel: 0, ...records[id] }; patch(records[id]); store.set('records', records); };

// --- raise your hand ---------------------------------------------------------------
// The game calls a name, shows the camera view, and turns that person green when their hand goes up.
let call = null, mixed = false;                        // mixed: people have moved around, so ask again before the next trip
function callPlayer(i, taken = [], note = '') {
  camera.watch(true); $('#call').hidden = false; $('#call').classList.remove('got'); $('#call').style.setProperty('--c', PLAYER_COLORS[i].main);
  $('#call h2').textContent = raise(nameOf(i)); $('#call p').textContent = note; say(raise(nameOf(i)), { now: true }); if (note) say(note, { wait: true });
  return new Promise((done) => { call = { i, claim: new Claim(taken), got: -1, t: 0, asked: 0, done: (k) => { call = null; $('#call').hidden = true; done(k); } }; });
}
function callFrame(dt) {
  const c = call; c.t += dt; const people = camera.people;
  if (c.got < 0) {
    c.got = c.claim.pick(dt, people);
    if (c.got >= 0) { c.t = 0; $('#call').classList.add('got'); $('#call h2').textContent = `${nameOf(c.i)}!`; sfx.yes(); say(`${nameOf(c.i)}!`, { now: true }); }
    else if (c.t > 7 * (c.asked + 1)) { c.asked++; say(raise(nameOf(c.i)), { now: true }); }
  }
  drawBodies($('#call canvas'), people, camera.aspect, camera.on ? $('#video') : null, camera.mirror, (k) => (k === c.got ? '#2fd06f' : c.claim.held[k] > 0.05 && !c.claim.taken.includes(k) ? PLAYER_COLORS[c.i].main : PLAYER_COLORS[c.claim.taken.indexOf(k)]?.main));
  if (c.got >= 0 && c.t > 1.1) c.done(c.got);
}
// Puts the players in the order they are standing in, so the one on the left of the camera picture is on the left of the game.
function lineUp(xs) {
  if (useKeys || !who.every(Boolean)) return;
  const order = leftToRight(xs, 0.04); if (order.every((k, i) => k === i)) return;
  camera.reseat(order); who = order.map((k) => who[k]); seat(who); store.set('who', who); if (camera.on) controls = camera.controls;
}
let callAt = 0;
async function rollCall() {
  if (useKeys) return true;
  const run = ++callAt, taken = []; hush(); view = globe; show('call');
  for (let i = 0; i < count(); i++) {
    $('.roll').innerHTML = who.map((_, k) => `<i class="${k < i ? 'yes' : ''}" style="--c:${PLAYER_COLORS[k].main}">${nameOf(k)}</i>`).join('');
    const k = await callPlayer(i, taken); if (k === null || run !== callAt) return false; taken.push(k);
  }
  camera.place(taken); camera.watch(false); mixed = false; lineUp(camera.crowd.slots.map((s) => s.x)); return true;
}
function stopCall() { callAt++; call?.done(null); camera.watch(false); }

// --- picking a place --------------------------------------------------------
const stampArt = (key) => { const c = COUNTRIES[key]; return `<svg viewBox="0 0 200 200" style="--r:${{ australia: -9, antarctica: 7, chile: -5, northpole: 6, newyork: -6, egypt: 8, hawaii: -8, amazon: 7, alps: 5 }[key] ?? 0}deg"><defs><path id="arc-${key}" d="M100 100 m-57 0 a57 57 0 1 1 114 0"/></defs><circle cx="100" cy="100" r="94" fill="#fff" stroke="${c.accent}" stroke-width="8"/><circle cx="100" cy="100" r="82" fill="none" stroke="${c.accent}" stroke-width="3" stroke-dasharray="7 6"/><image href="${pics[c.badge]}" x="48" y="62" width="104" height="104"/><text fill="${c.accent}" font-size="25" font-weight="900" text-anchor="middle"><textPath href="#arc-${key}" startOffset="50%">${c.name}</textPath></text></svg>`; };
function toTravel() {
  document.body.classList.remove('games'); solo?.dispose(); solo = null; endRace(); trip?.dispose(); trip = null; view = globe; hush(); stopTune(); show('travel');
  $('.tags').innerHTML = Object.entries(COUNTRIES).map(([k, c]) => `<button type="button" class="tag" data-pick data-go="${k}"><span><img src="${pics[c.badge]}" alt="">${c.name}</span>${passport[k] ? `<div class="done">${stampArt(k)}</div>` : ''}</button>`).join('')
    + `<button type="button" class="tag extra" data-pick data-play="games"><span><svg viewBox="0 0 100 100"><g stroke="#16274a" stroke-width="5"><circle cx="30" cy="34" r="20" fill="#e2483d"/><path d="M58 14H92V48H58Z" fill="#2f7fe8"/><path d="M30 60 52 94H8Z" fill="#2fae5f"/><path d="M75 58l6 12 13 1-10 9 3 13-12-7-12 7 3-13-10-9 13-1Z" fill="#ffc62e"/></g></svg>Games</span></button><button type="button" class="tag extra" data-pick data-play="solo"><span><svg viewBox="0 0 100 100"><g stroke="#16274a" stroke-width="5"><path d="M56 4H80V34H56ZM56 66H80V96H56Z" fill="#8a55d8"/><path d="M6 52 44 34 34 66 24 56Z" fill="#ffc62e"/></g></svg>Tunnels</span></button>`
    + `<button type="button" class="tag extra" data-pick data-play="race"><span><svg viewBox="0 0 100 100"><g fill="none" stroke-width="9"><path d="M10 92C14 50 40 62 52 40 60 26 58 16 74 8" stroke="#e2483d"/><path d="M20 94C24 58 48 68 61 46 69 32 68 24 82 15" stroke="#ffc62e"/><path d="M30 96C34 66 57 74 70 52 78 39 78 32 91 22" stroke="#2f7fe8"/></g><path d="M26 6l6 13 14 1-11 9 4 14-13-8-13 8 4-14L6 20l14-1Z" fill="#ffc62e" stroke="#16274a" stroke-width="5" stroke-linejoin="round"/></svg>Race</span></button>`;
  globe.focus(null); playTune({ bpm: 104, root: 60, scale: [0, 2, 4, 7, 9] }); say(SAY.where, { now: true }); tallest = new Tallest(); chooser = null;
}
const aim = (e) => { const t = e.target.closest?.('[data-go]'); if (t && globe.focused !== t.dataset.go) { globe.focus(t.dataset.go); say(COUNTRIES[t.dataset.go].name, { now: true }); } };
$('.tags').addEventListener('aim', aim); $('.tags').addEventListener('pointerover', aim); $('.tags').addEventListener('focusin', aim);
$('.tags').addEventListener('click', (e) => { const t = e.target.closest('[data-go]'), p = e.target.closest('[data-play]'); if (screen !== 'travel') return; if (t) fly(t.dataset.go); else if (p) ({ games: playGames, solo: playSolo, race: playRace })[p.dataset.play]?.(); });
$('#again').onclick = toTravel;

// --- the trip ----------------------------------------------------------------
let hintT = 0, friendT = 0, cardMoves = 0;
// The fact card sits at the left, up high or down low: wherever the player on that side is not. It moves once at most, because
// it has to be read, and turns see-through while anybody is behind it, so they can always see themselves and their coins.
const spot = new THREE.Vector3();
function placeCard(first) {
  const card = $('.friend'), c = card.classList, at = trip.players.map((p) => { p.fig.g.getWorldPosition(spot).project(trip.camera); return { x: (spot.x + 1) / 2 * innerWidth, y: (1 - spot.y) / 2 * innerHeight }; });
  const low = at.reduce((a, b) => (b.x < a.x ? b : a)).y / innerHeight;
  if (first) c.toggle('up', low > 0.61); else { const up = low > (c.contains('up') ? 0.565 : 0.65); if (up !== c.contains('up') && cardMoves++ < 2) c.toggle('up', up); }
  const top = card.offsetTop, reach = innerHeight * 0.09; c.toggle('thin', at.some((p) => p.x - reach < card.offsetLeft + card.offsetWidth && p.y + reach > top && p.y - reach < top + card.offsetHeight));
}
function hint({ kind, words, now = false }) { const h = $('.hint'); $('.disc', h).innerHTML = figure(kind); $('strong', h).textContent = words; h.classList.add('show'); hintT = words === 'Jump!' ? 1.3 : now ? 2.6 : 4.2; say(words, { now: now && friendT < 1 }); }       // urgent hints never cut off an animal fact
const ON = {
  hint, plunge: () => { const s = $('#splash'); s.classList.remove('go'); void s.offsetWidth; s.classList.add('go'); }, flap: sfx.flap, jump: sfx.jump, land: sfx.land, bump: sfx.bump, coin: (p) => { sfx.coin(); score(p); }, gem: (p) => { sfx.gem(); score(p); }, takeoff: () => { sfx.jump(); sfx.flap(); }, leg: () => {}, stroke: sfx.stroke, splash: sfx.splash, slow: sfx.slow, snap: sfx.whoosh,
  spill({ p }) { sfx.spill(); score(p); const el = $('.scores').children[p.i]; el.classList.add('ouch'); setTimeout(() => el.classList.remove('ouch'), 500); },
  animal(a) { $('.friend img').src = pics[a.animal]; $('.friend strong').textContent = a.name; $('.friend p').textContent = a.fact; $('.friend').classList.add('show'); friendT = 8; cardMoves = 1; placeCard(true); sfx.friend(); say(`${a.name}! ${a.fact}`, { now: true }); },
  arrive,
};
function score(p) { const el = $('.scores').children[p.i]; $('b', el).textContent = p.coins; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
const scoreboard = (coins) => coins.map((n, i) => `<div class="score" style="--c:${PLAYER_COLORS[i].main}"><em>${nameOf(i)}</em><span class="coin"></span><b>${n}</b></div>`).join('');
async function fly(key) {
  if (mixed) { if (!(await rollCall())) return; } else lineUp(camera.spots());
  place = key; const c = COUNTRIES[key]; trip?.dispose();
  trip = new Trip(c, { players: +set.players, pace: +set.pace, seed: Math.floor(Math.random() * 1e6), light: skyLight(renderer, c), lively: lively(), emit: (type, data) => ON[type]?.(data) });
  view = trip; show('trip'); useLook(); lonely = 0;
  $('.way').innerHTML = trip.legs.map((l) => `<i style="flex:${l.len}"></i>`).join('');
  $('.scores').innerHTML = scoreboard(trip.players.map(() => 0));
  $('.friend').classList.remove('show'); $('.hint').classList.remove('show');
  playTune(c.tune); say(c.hello, { now: true }); trip.stateT = -2.6;     // let the hello finish first
}
async function arrive() {
  const visit = trip, key = place, c = COUNTRIES[key];
  $('.friend').classList.remove('show'); $('.hint').classList.remove('show'); sfx.friend(); say(SAY.chest, { now: true });
  await new Promise((r) => setTimeout(r, 2800)); if (trip !== visit) return;
  show('puzzle');
  const won = await puzzles.play(c.animals, passport[key]?.visits ?? 0, { players: count(), award: (i, n) => { trip.players[i].coins += n; sfx.gem(); score(trip.players[i]); } }); if (!won || trip !== visit) return;
  show('trip'); trip.openChest(); sfx.fanfare(); say(SAY.found, { now: true });
  await new Promise((r) => setTimeout(r, 4200)); if (trip !== visit) return;
  await bonusRound((i, n) => { trip.players[i].coins += n; }); if (trip !== visit) return;
  trip.players.forEach((p) => record(p.i, (q) => { q.coins += p.coins; }));
  const first = !passport[key], total = trip.players.reduce((s, p) => s + p.coins, 0);
  passport[key] = { visits: (passport[key]?.visits ?? 0) + 1, best: Math.max(passport[key]?.best ?? 0, total) }; store.set('passport', passport);
  $('.page').innerHTML = Object.keys(COUNTRIES).map((k) => `<div class="stampbox ${k === key ? 'new' : ''}">${passport[k] ? stampArt(k) : ''}</div>`).join('');
  $('#stamp h2').textContent = first ? `${c.name} stamp!` : `Back from ${c.name}!`;
  $('.tally').innerHTML = scoreboard(trip.players.map((p) => p.coins)); $('.passport').hidden = false;
  show('stamp'); setTimeout(sfx.stamp, 850);
  const all = Object.keys(COUNTRIES).every((k) => passport[k]);
  say(first ? `You got the ${c.name} stamp!` : `Welcome back! You found ${total} coins.`, { now: true }); if (first && all) say('Your passport is full! You are a world traveler!', { wait: true });
}

// --- the solo tunnels: one player at a time, each chasing their own record --------------
let soloAt = 0;
async function bonusRound(pay) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), run = ++soloAt, off = () => run !== soloAt;
  hush(); say(SAY.bonus, { now: true }); playTune({ bpm: 132, root: 57, scale: [0, 3, 5, 7, 10] }); mixed = !useKeys;
  for (let i = 0; i < count(); i++) {
    const best = records[who[i]]?.tunnel ?? 0;
    solo?.dispose();
    const over = new Promise((done) => {
      solo = new Tunnels(i, { pace: +set.pace, lively: lively(), renderer, emit(type, n) {
        if (type === 'go') { sfx.jump(); $('.turn').classList.remove('show'); } if (type === 'flap') sfx.flap(); if (type === 'jump') sfx.jump(); if (type === 'star') { sfx.coin(); pay(i, 1); }
        if (type === 'gate') { sfx.gate(n % 11); $('#solo .far b').textContent = n; pay(i, 1); } if (type === 'hit') { sfx.bump(); $('.hearts').children[n]?.classList.add('gone'); } if (type === 'over') done(n);
      } });
    });
    solo.player = i; lonely = 0; view = solo; show('solo'); $('.turn').classList.remove('show'); $('.roll').innerHTML = '';
    $('#solo').style.setProperty('--c', PLAYER_COLORS[i].main); $('.hearts').innerHTML = '<i></i>'.repeat(3); $('#solo .far b').textContent = 0; $('#solo .best b').textContent = best;
    if (i === 0) { await wait(1800); if (off()) return; }
    let k = 0;
    if (!useKeys) { k = await callPlayer(i, [], count() > 1 ? SAY.aside : ''); if (k === null || off()) return; }
    solo.pilot = new Pilot(k); solo.go = true;
    $('.turn strong').textContent = `Go, ${nameOf(i)}!`; $('.turn p').textContent = 'Stand tall to go up. Bend down to go down.'; $('.turn .disc').innerHTML = figure('duck'); $('.turn').classList.add('show');
    const n = await Promise.race([over, new Promise((r) => { solo.quit = r; })]); if (off()) return;
    const top = n > best; record(i, (q) => { q.tunnel = Math.max(q.tunnel, n); });
    $('.turn strong').textContent = top ? `New record! ${n}` : `You flew ${n}!`; $('.turn p').textContent = top ? '' : `Best: ${best}`; $('.turn .disc').innerHTML = figure(top ? 'jump' : 'out'); $('.turn').classList.add('show');
    top ? sfx.fanfare() : sfx.yes(); say(top ? SAY.record : SAY.nice, { now: true }); await wait(3600); if (off()) return;
  }
  camera.watch(false); stopTune(); solo?.dispose(); solo = null; view = trip ?? globe;
}
function soloFrame(dt) {
  const key = keys.c.find((c) => keys.t - c.usedAt < 3), people = camera.people;       // a grown-up can always take over with the keys
  let c = key ?? keys.c[0], lost = false;
  if (!useKeys && !key) { if (solo.pilot) { c = solo.pilot.pick(dt, people); lost = solo.state === 'play' && solo.pilot.lost; } else c = people[0] ?? c; }
  if (!useKeys) drawBodies($('#spot'), people, camera.aspect, camera.on ? $('#video') : null, camera.mirror, (k) => (k === solo.pilot?.at ? '#2fd06f' : undefined));
  if (lost && $('#wait').hidden) { wait('look', `${nameOf(solo.player)}, come back!`); say(SAY.lost, { now: true }); } else if (!lost) $('#wait').hidden = true;       // the flyer is out of the picture: hold everything, and lose no hearts
  if (!lost) solo.update(dt, c, solo.go);
}
async function playSolo() { const coins = Array(count()).fill(0); globe.focus(null); await bonusRound((i, n) => { coins[i] += n; }); if (screen === 'solo') allDone(coins); }
// Mini games on their own, with no flying.
async function playGames() {
  if (mixed) { if (!(await rollCall())) return; } else lineUp(camera.spots());
  const coins = Array(count()).fill(0), types = params.has('game') ? params.get('game').split(',') : ['think', 'move', 'spanish', 'think', 'spanish', 'move'];
  hush(); stopTune(); globe.focus(null); document.body.classList.add('games'); show('puzzle'); $('.friend').classList.remove('show'); $('.hint').classList.remove('show'); $('.scores').innerHTML = scoreboard(coins);
  const animals = Object.values(COUNTRIES).flatMap((c) => c.animals), some = [...new Map(animals.map((a) => [a.kind, a])).values()].sort(() => Math.random() - 0.5).slice(0, 6);
  const done = await puzzles.play(some, Math.min(2, store.get('gamesPlayed', 0)), { types, players: count(), award: (i, n) => { coins[i] += n; sfx.gem(); score({ i, coins: coins[i] }); } });
  if (!done) return; store.set('gamesPlayed', store.get('gamesPlayed', 0) + 1); allDone(coins);
}
// Rainbow Race: everybody at once, on one road.
const board = new Board($('#race'));
let raceAt = 0;
function endRace() { raceAt++; race?.dispose(); race = null; }
async function playRace() {
  if (mixed) { if (!(await rollCall())) return; } else lineUp(camera.spots());
  endRace(); hush(); globe.focus(null); lonely = 0;
  const tune = { bpm: 142, root: 62, scale: [0, 2, 4, 7, 9] }, run = raceAt, own = (r) => !r.pal;
  race = new Race(Array.from({ length: count() }, (_, i) => nameOf(i)), { pace: +set.pace, lively: lively(), renderer, emit(type, r) {
    if (type === 'hint') { board.tip(figure('duck'), 'Fly through the rings!'); say(SAY.race, { now: true }); }
    if (type === 'count') { sfx.count(r); board.count(r); } if (type === 'go') { sfx.count(0); board.count('GO!'); say(SAY.raceGo, { now: true }); playTune(tune); }
    if (type === 'coin' && own(r)) sfx.coin(); if (type === 'boost' && own(r)) { sfx.whoosh(); sfx.gate(r.boosts + 2); } if (type === 'bump' && own(r)) sfx.bump(); if (type === 'flap') sfx.flap(); if (type === 'jump') sfx.jump();
    if (type === 'place' && own(r) && r.place === 1) sfx.friend(); if (type === 'last') { say(SAY.raceLast, { now: true }); playTune({ ...tune, bpm: 160 }); }
    if (type === 'home') { if (r.place === 1) sfx.fanfare(); else sfx.yes(); }
    if (type === 'podium') { board.podium(r); sfx.fanfare(); say(SAY.raceDone, { now: true }); }
    if (type === 'over') { const coins = r.filter(own).map((q) => q.coins + q.prize); setTimeout(() => { if (run === raceAt) { stopTune(); endRace(); allDone(coins); } }); }
  } });
  view = race; board.start(race); show('race');
}
function raceFrame(dt) {
  lonely = !useKeys && !controls.some((c) => c.seen) ? lonely + dt : 0;
  if (lonely > 3.5) { if ($('#wait').hidden) { wait('look', 'Where did you go?'); say(SAY.lost, { now: true }); } return; } $('#wait').hidden = true;
  race.update(dt, controls); if (race) board.update(race); if (!useKeys) drawBodies($('#race canvas'), controls, camera.aspect);
}
function allDone(coins) {
  coins.forEach((n, i) => record(i, (q) => { q.coins += n; })); document.body.classList.remove('games'); view = globe;
  $('.passport').hidden = true; $('#stamp h2').textContent = 'Great playing!'; $('.tally').innerHTML = scoreboard(coins); show('stamp'); sfx.fanfare(); say(SAY.gamesDone, { now: true });
}

// --- pausing -------------------------------------------------------------------
function wait(kind, words) { $('#wait .disc').innerHTML = figure(kind); $('#wait strong').textContent = words; $('#wait').hidden = false; }
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey) return;
  if (e.code === 'KeyF') phone.toggle();
  if (e.code === 'KeyP' && /trip|puzzle|solo|race/.test(screen)) { paused = !paused; if (paused) { hush(); wait('out', 'Paused'); } else $('#wait').hidden = true; }
  if (e.code === 'Escape' && screen !== 'setup') { paused = false; $('#wait').hidden = true; puzzles.stop(); soloAt++; stopCall(); solo?.quit?.(); if (/travel|ready|who|call/.test(screen)) { hush(); stopTune(); show('setup'); } else toTravel(); }
});

// --- every frame ------------------------------------------------------------------
function simWants(i) {        // pretend players do whatever is being asked
  if (call) return i === call.i && call.got < 0 && call.t > 0.6 ? 'hand' : 'still';
  if (screen === 'puzzle') { const s = puzzles.copyState; return s ? s.steps[s.i] : puzzles.kind === 'pump' ? 'flap' : 'still'; }
  if (screen === 'solo' && solo) {
    if (solo.state !== 'play' || i !== solo.pilot?.at) return 'still'; const g = solo.gates.find((q) => !q.done), dx = g.x - solo.x - solo.vx * 0.3;
    return { crouch: crouchFor(g.y, 1.4, CAVE_TOP), turn: dx > 0.8 ? 'right' : dx < -0.8 ? 'left' : null };
  }
  if (screen === 'race' && race) {
    const r = race.racers[i]; if (race.state !== 'race') return race.state === 'podium' ? 'dance' : 'out'; const to = race.wish(r, 0.75), dx = to.x - r.x - r.vx * 0.25;
    return { crouch: crouchFor(to.y, RACE.floor, RACE.stand), turn: dx > 0.9 ? 'right' : dx < -0.9 ? 'left' : null };
  }
  if (screen !== 'trip' || !trip) return 'still';
  if (trip.state === 'ready') return 'still'; if (trip.state === 'cliff') return 'jump';
  if (trip.mode === 'board') return trip.riders.wants(trip.players[i]);
  if (trip.mode === 'run' || trip.mode === 'surf') return trip.jumpSoon(trip.players[i]) ? 'jump' : 'dance';
  const p = trip.players[i], goal = trip.live.filter((e) => /coin|gem/.test(e.kind) && !e.gone && !(e.owner >= 0 && e.owner !== i) && trip.d - e.D < -3 && trip.d - e.D > -45).sort((a, b) => Math.hypot((a.D - trip.d) * 0.5, a.x - p.x) - Math.hypot((b.D - trip.d) * 0.5, b.x - p.x))[0];
  if (!goal) return 'out'; const dx = goal.x - p.x - p.vx * 0.2, { floor, stand } = trip.air();
  return { crouch: crouchFor(goal.y - (goal.s === undefined ? trip.B : 0), floor, stand), turn: dx > 1.1 ? 'right' : dx < -1.1 ? 'left' : null };
}
// Which answer an arm is held out toward. Only left and right count: arm out to the left is the left one, up is the middle.
function reach(c, tiles) {
  if (!c?.seen || !c.hand) return null; const px = (0.03 + c.hand.x * 0.94) * innerWidth;
  return tiles.filter((b) => !b.disabled).map((b) => { const q = b.getBoundingClientRect(); return { b, off: Math.abs(q.left + q.width / 2 - px) }; }).sort((p, q) => p.off - q.off)[0]?.b ?? null;
}
function readControls(dt) {
  keys.update(dt); const n = +set.players;
  if (SIM && !useKeys) {
    camera.simulate(clock, simWants);
    camera.controls.forEach((c, i) => {         // pretend players point at something sensible
      const people = [...document.querySelectorAll('.person:not(.taken)')], tiles = puzzles.vote?.tiles.filter((b) => !b.disabled), aim = screen === 'who' && !who[i] ? people[i % people.length] : screen === 'puzzle' ? tiles?.find((b) => b.dataset.vote === puzzles.vote.right) ?? document.querySelectorAll('.balloon[data-vote]')[i] : null;
      if (!aim) { c.hand = null; return; } const q = aim.getBoundingClientRect(); c.hand = { x: ((q.left + q.width / 2) / innerWidth - 0.03) / 0.94, y: ((q.top + q.height / 2) / innerHeight - 0.05) / 0.9 };
    });
  }
  const body = camera.controls;
  return Array.from({ length: n }, (_, i) => {
    const k = keys.c[i], b = body[i];
    if (useKeys) return k ?? { ...keys.c[0], seen: false };
    return k && keys.t - k.usedAt < 3 ? k : b ?? { ...keys.c[0], seen: false };       // a grown-up can always take over with the keys
  });
}
// On the map, only the tallest player's hand counts. (Anyone can still click, and the keyboard always works.)
let tallest = new Tallest(), chooser = null;
function chooserOnly(dt) {
  if (useKeys || controls.length < 2) { if (chooser !== -2) { chooser = -2; $('#travel h2').textContent = 'Where should we fly?'; } return controls; }
  const at = tallest.pick(dt, controls), key = `${at}${mixed}`;
  if (key !== chooser) { chooser = key; $('#travel h2').textContent = at < 0 ? 'Where should we fly?' : mixed ? 'Tallest player, where should we fly?' : `${nameOf(at)}, where should we fly?`; $('#travel h2').style.setProperty('--c', at < 0 || mixed ? '#fff' : PLAYER_COLORS[at].main); }
  return controls.map((c, i) => (i === at ? c : { ...c, hand: null }));
}
function step(dt) {
  clock += dt; camera.check(); controls = readControls(dt);
  const pointing = /travel|puzzle|stamp|who/.test(screen) && !paused;
  hands.update(dt, screen === 'travel' ? chooserOnly(dt) : controls, pointing);
  if (screen === 'setup') drawBodies($('#preview'), camera.on || SIM ? camera.controls : [], camera.aspect, camera.on ? $('#video') : null, camera.mirror);
  if (screen === 'ready') readyFrame(dt);
  if (screen === 'who') whoFrame(dt);
  if (call && !paused) callFrame(dt);
  if (screen === 'solo' && solo && !paused && !call) soloFrame(dt);
  if (screen === 'race' && race && !paused) raceFrame(dt);
  if (screen === 'trip' || screen === 'puzzle') {
    const empty = !useKeys && !controls.some((c) => c.seen);
    lonely = empty ? lonely + dt : 0;
    if (!paused) { if (lonely > 3.5) { if ($('#wait').hidden) { wait('look', 'Where did you go?'); say(SAY.lost, { now: true }); } } else $('#wait').hidden = true; }
    const still = paused || lonely > 3.5;
    if (!still) { trip?.update(dt, controls); puzzles.update(dt, controls, hands.dots.map((d, i) => (puzzles.vote ? reach(controls[i], puzzles.vote.tiles) : d.on))); }
    hintT -= dt; friendT -= dt;
    if (hintT < 0) $('.hint').classList.remove('show'); if (friendT < 0) $('.friend').classList.remove('show'); if (friendT > 0 && screen === 'trip' && trip) placeCard();
    if (trip) [...$('.way').children].forEach((el, i) => { const l = trip.legs[i]; el.style.setProperty('--p', Math.max(0, Math.min(1, (trip.d - l.from) / l.len)) * 100); });
    if (trip) $('.plane').style.left = `${trip.d / trip.total * 100}%`;
    if (!useKeys) drawBodies($('#mini'), controls, camera.aspect);
  }
  if (view === globe) globe.update(dt); else if (screen === 'stamp') trip?.update(dt, controls);
}
function draw() {
  view.reflect?.(renderer);
  if (LOOKS[look].film) film.render(view.scene, view.camera, { rush: view.rush, mood: view.country?.mood, sun: view.sunAt }); else { renderer.setRenderTarget(null); renderer.render(view.scene, view.camera); }
}
let last = performance.now(), turn = 0;
function frame(now) {
  requestAnimationFrame(frame); const q = LOOKS[look], ms = now - last;
  if (q.plain && ms < BEAT - 4) return;                                        // an even 30 a second feels smoother than a wobbly 40
  watchSpeed(ms); const dt = Math.min(q.plain ? 0.1 : 0.05, ms / 1000); last = now; turn++;
  // One bad frame must never stop the game. While the camera picture is what matters, a simple globe turns more slowly behind it.
  try { if (dt > 0) step(dt); if (!q.plain || view !== globe || !/setup|ready|who|call/.test(screen) || turn % 3 === 0) draw(); if (screen === 'trip' && trip?.state === 'ready') trip.warm(renderer); } catch (e) { console.error(e); }
}

camera.onSettled = (way) => store.set('tracker2', way.join());
paintSettings(); show('setup'); camera.setPeople(+set.players);
if (SIM) { set.players = String(SIM); camera.setPeople(SIM); paintSettings(); $('#start').disabled = false; $('#camOn').hidden = true; }
if (params.has('debug')) window.flap = { step, draw, camera, keys, puzzles, globe, set, records, hands, playGames, playSolo, playRace, get race() { return race; }, rollCall, sit, get call() { return call; }, get who() { return who; }, get solo() { return solo; }, passport, pics, fly, toTravel, renderer, watchSpeed, get look() { return look; }, get trip() { return trip; }, get screen() { return screen; }, get controls() { return controls; } };
document.fonts?.ready.then(resize);
requestAnimationFrame(frame);
