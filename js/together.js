// Playing with a friend in another house: inviting them, letting them in, and their picture and voice in the corner of the screen.
// link.js makes the connection, room-rules.js holds what both houses must agree on, and main.js runs the games.
import { $, face } from './ui.js';
import { Link, asker } from './link.js';
import { Side } from './tandem.js';
import { SIZE, ROOM_FOR, COLORS, tidyCode, prettyCode, codeIn, tidyName, everybody, alike, names, read } from './room-rules.js';
import { PLAYER_COLORS } from './models.js';
import { OWN_NAMES } from './profiles.js';
import { MIC } from './camera.js';
import { say, sfx, wake, calling } from './sound.js';
import { power } from './power.js';

// At home the game runs on your own computer, where a friend could never find it. So the two houses meet on the website.
const own = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('rooms') !== 'here';
const SITE = own ? 'https://flap-around-the-world.vercel.app/' : new URL('./', location.href.split(/[?#]/)[0]).href;
// The room is remembered until this tab is closed, so loading the page again does not lose a friend.
const kept = { get() { try { return JSON.parse(sessionStorage.getItem('flap.room')); } catch { return null; } }, set(v) { try { if (v) sessionStorage.setItem('flap.room', JSON.stringify(v)); else sessionStorage.removeItem('flap.room'); } catch { /* private window */ } } };
const OOPS = {
  none: ['No room with that code', 'Check the code with your friend, then try again.'], busy: ['Somebody is already there', 'Only one friend can visit at a time. Try again a little later.'],
  no: ['Not right now', 'Your friend cannot play at the moment.'], old: ['Two different versions', 'One of you has an older version of the game. Reload the page in both houses, then try again.'],
  net: ['Could not connect', 'The game could not reach the website where friends meet. Check the internet, then try again.'], path: ['The two houses could not connect', 'This can happen on cell data. Put both on Wi-Fi, then try again.'],
  quiet: ['Nobody answered', 'Ask your friend to open their room again, then try again.'], lost: ['The connection broke', 'Try again to go back in.'], app: ['This browser cannot make calls', 'Open this page in Safari or Chrome.'],
};
const anyMic = async () => (await navigator.mediaDevices?.enumerateDevices().catch(() => []) ?? []).some((d) => d.kind === 'audioinput');
const TURN = 20, LOOK = 4;      // seconds: how long the house whose turn it is may think, and how long everybody gets to see how a game ended
const touch = matchMedia('(pointer: coarse)').matches, ready = (at) => at === 'map' || at === 'done';

export class Together {
  // game: what this needs from main.js. See `friends` there.
  constructor(camera, game) {
    Object.assign(this, { camera, game, theirs: null, side: null, duo: null, pending: null, slow: 0, turn: 0, runs: 0, idle: 0, mic: null, talk: true, film: true, near: false, sent: '', at: '', since: 0, theirsSince: 0, deaf: false, unwilling: false, missing: false, visit: null, auto: false, sentAway: false, tint: '#ffffff', nick: game.store.get('nick', '') });
    this.link = new Link({ ask: asker(`${SITE}api/room`), places: game.places, on: (type, data) => this.hear(type, data) });
    const on = (q, fn) => { $(q).onclick = fn; }, video = $('#pal video'), code = $('#code');
    on('#pals', () => this.show()); on('#palsHere', () => this.show()); on('#invite', () => this.invite()); on('#haveCode', () => this.show('join')); on('#join', () => this.join()); on('#meet .shut', () => this.shut()); on('#stopAsking', () => { this.link.leave(); this.shut(); }); on('#closeRoom', () => { this.link.leave(); this.shut(); }); on('#backToGame', () => this.shut());
    on('#letIn', () => { wake(); this.link.letIn(); }); on('#sendAway', () => { $('#door').hidden = true; this.sentAway = true; this.link.refuse(); }); on('#again2', () => this.retry?.()); on('#useKeys', () => { this.game.keys(); this.knock(); });
    on('#copyLink', async (e) => { const b = e.currentTarget, text = this.address; try { await navigator.clipboard.writeText(text); b.textContent = 'Copied!'; } catch { $('#address').hidden = false; $('#address').value = text; $('#address').select(); } setTimeout(() => { b.textContent = 'Copy the link'; }, 2200); });
    $('#sendLink').hidden = !navigator.share; on('#sendLink', () => navigator.share({ title: 'Flap Around the World', text: 'Come fly with me!', url: this.address }).catch(() => {}));
    $('#meet').addEventListener('click', (e) => { if (e.target.id === 'meet' && $('#meet').dataset.at !== 'wait') this.shut(); });
    code.oninput = () => { const c = prettyCode(tidyCode(code.value)); if (c !== code.value) code.value = c; $('#joinOops').textContent = ''; };
    for (const q of ['#nick', '#nickHere']) { const box = $(q); box.value = this.nick; box.oninput = () => { this.nick = tidyName(box.value, ''); game.store.set('nick', this.nick); game.renamed(); }; }
    for (const q of ['#code', '#nick']) $(q).onkeydown = (e) => { if (e.key === 'Enter') this.join(); };
    $('#nameHere').hidden = OWN_NAMES;
    // Their picture. Touch it to make it bigger, and to see the buttons.
    video.onresize = () => { if (video.videoWidth) $('#pal').style.setProperty('--shape', Math.max(0.6, Math.min(1.78, video.videoWidth / video.videoHeight)).toFixed(3)); $('#pal').classList.toggle('tall', video.videoHeight > video.videoWidth); this.paint(); };
    $('#pal .pane').onclick = (e) => { const b = e.target.closest('[data-do]')?.dataset.do; if (b === 'mic') { this.auto = false; this.say(!(this.talk && this.mic)); } else if (b === 'cam') { this.film = !this.film; this.share(); } else if (b === 'bye') this.link.leave(); else $('#pal').classList.toggle('open'); };
    $('#pal .skip').onclick = () => this.skip?.();
    addEventListener('pointerdown', () => { if (this.deaf) { this.deaf = false; $('#pal audio').play().catch(() => {}); } });        // some browsers want a touch before they play a voice
    addEventListener('hashchange', () => this.invited());
    navigator.mediaDevices?.addEventListener?.('devicechange', async () => { if (!this.missing || !(await anyMic()) || !this.missing) return; this.missing = this.unwilling = false; if (this.on && this.talk) { await this.openMic(); this.share(); } this.paint(); });        // somebody plugged in a microphone
    const old = kept.get(); if (old) Object.assign(this, { talk: old.talk !== false, film: old.film !== false, auto: old.auto === true });        // whatever was switched off stays off
    if (old?.key && SIZE === old.code?.length) this.link.open(old); else this.invited(); this.paint();
  }

  get on() { return this.link.state === 'in'; }                       // a friend is here, or on the way back after the line broke
  get up() { return this.link.up && !!this.theirs?.people.length; }     // ...and ready to play
  get host() { return this.link.host; }
  get busy() { return !$('#meet').hidden || !$('#door').hidden; }       // something for a grown-up is open, so pointing hands do not count
  get asking() { return !$('#door').hidden; }
  get seats() { return this.link.state === 'off' ? ROOM_FOR : this.host || !this.theirs ? ROOM_FOR - 1 : Math.max(1, ROOM_FOR - this.theirs.n); }        // how many can play here: the friend makes room
  get people() { return this.sides(this.game.crew(), this.theirs?.people ?? [])[1]; }        // the friends, in the colors they have on this screen
  get name() { return names(this.people, this.link.friend || this.theirs?.nick || 'your friend'); }
  get Name() { return this.name.replace(/^y/, 'Y'); }        // to start a sentence with
  get address() { return `${SITE}#join=${this.link.code}`; }
  get typed() { return this.on && !OWN_NAMES ? this.nick : ''; }        // a name somebody typed in, when this house has no names of its own

  // --- the panel -----------------------------------------------------------------------------------
  show(at = null) {
    at ??= this.on ? 'here' : this.host && this.link.code ? 'room' : /knocking|asking/.test(this.link.state) ? 'wait' : 'start'; $('#meet').dataset.at = at; $('#meet').hidden = false; $('#door').hidden = !this.link.door; this.paint();
    if (at === 'join' && !touch) (tidyCode($('#code').value).length < SIZE ? $('#code') : $('#nick')).focus();
  }
  shut() { $('#meet').hidden = true; this.visit = null; if (/knocking|asking/.test(this.link.state)) this.link.leave(); if (document.activeElement?.closest('#meet')) document.activeElement.blur(); this.paint(); }
  oops(why, again, says = '') { const [head, body] = OOPS[why] ?? [why, says]; $('#meet [data-at=oops] h2').textContent = head; $('#meet [data-at=oops] p').textContent = body; $('#useKeys').hidden = true; this.retry = again; this.show('oops'); }
  // Somebody opened a link with a code in it.
  invited() { const code = codeIn(location.href); if (!code || (this.on && this.link.code === code)) return; $('#code').value = prettyCode(code); this.show('join'); }

  async invite() {
    if (this.link.state === 'off') this.sentAway = false;
    if (!globalThis.RTCPeerConnection) return this.oops('app', () => this.invite()); wake(); this.link.open(); this.show('room');
    await this.openMic(); this.quiet();        // ask now, while somebody is at the computer. It is off again until a friend is here
  }
  async join() {
    const code = tidyCode($('#code').value), name = tidyName($('#nick').value, ''), bad = code.length < SIZE ? 'The code has 6 letters and numbers.' : !name ? 'Type your name, so your friend knows it is you.' : '';
    $('#joinOops').textContent = bad; if (bad) return ($(code.length < SIZE ? '#code' : '#nick')).focus(); if (!globalThis.RTCPeerConnection) return this.oops('app', () => this.join());
    this.game.touched(); this.show('wait'); $('#waitState').textContent = 'Turning on the camera and microphone…'; const visit = this.visit = { code, name };
    const got = await this.game.camera(); if (this.visit !== visit) return void got?.voice?.stop();        // they did not want to wait
    if (got?.voice) this.useMic(got.voice); else if (!got) await this.openMic(); else if (!got.error) await this.noMic();
    if (this.visit !== visit) return;
    if (got?.error) { this.oops('The camera did not turn on', () => this.join(), got.error); $('#useKeys').hidden = touch; return; }
    this.knock();
  }
  knock() { const { code, name } = this.visit, old = kept.get(); this.show('wait'); history.replaceState(null, '', `${location.pathname}${location.search}#join=${code}`); this.link.join(code, name, old?.code === code && !old.key ? old.pass : null); this.paint(); }

  // --- what the connection says ----------------------------------------------------------------------
  hear(type, data) {
    if (type === 'message') return this.message(data); if (type === 'report') return void this.side?.hear(data); if (type === 'media') return this.media();
    if (type === 'knock') return this.atDoor(data); if (type === 'missed') { $('#roomState').textContent = 'Somebody tried to come in, but the two houses could not connect. Put both on Wi-Fi, then try again.'; return; }
    if (type === 'up') return this.arrived(data); if (type === 'left' || type === 'ended') return this.parted(type, data);
    if (type === 'state') this.keep(); this.paint(); if (type === 'state') this.game.changed();
  }
  keep() { const { state, host, code, key, pass } = this.link, { talk, film, auto } = this; if (state !== 'off' && code) kept.set({ ...(host ? { code, key, pass } : { code, pass: pass ?? kept.get()?.pass }), talk, film, auto }); }
  atDoor(name) {
    clearInterval(this.bell); $('#door').hidden = name === null; if (name === null) return; $('#door b').textContent = name; let n = 0; const again = this.sentAway, yes = $('#letIn');
    yes.disabled = true; clearTimeout(this.sure); this.sure = setTimeout(() => { yes.disabled = false; }, 900);        // a hand that was about to touch something else does not say yes
    const ring = () => { if ($('#door').hidden || n++ > (again ? 0 : 4)) return clearInterval(this.bell); sfx.friend(); say(again ? 'Somebody is at the door.' : `${name} wants to play!`, { now: true }); }; ring(); this.bell = setInterval(ring, 12000);        // after a no, the next one is not announced by name
  }
  // back: as in link.js. What was switched off by hand stays off, for the next friend too. What the game itself switched off does not.
  async arrived(back) {
    clearInterval(this.bell); if (!back) { if (this.auto) this.talk = true; this.auto = this.sentAway = false; } this.keep(); this.sent = ''; this.media(); this.tune(true);
    if (back !== true) { $('#door').hidden = true; this.shut(); this.theirs = null; this.turn = this.idle = 0; this.near = false; sfx.yes(); this.news(this.host ? `${this.name} is here!` : 'You are in!'); if (this.host) say(`${this.name} is here!`, { now: true }); }
    this.tell(); if (this.host) this.link.say('turn', { who: this.turn }); else if (this.pending) this.link.say('pick', this.pending); this.paint(); this.game.changed();
    const line = this.link.line; if (this.talk) await this.openMic(); if (!this.on) return this.closeMic(); this.share();
    if (back === true) return; await new Promise((r) => setTimeout(r, 1600)); if (line !== this.link.line) return; if (await line?.near()) this.together(); else this.quiet(true);
  }
  // Two devices in one house would hear each other, round and round, and squeal. So both start out quiet. Either one may notice.
  together() { if (this.near) return; this.near = true; this.auto ||= this.talk; this.say(false); this.news('You are both in the same house, so the microphones are off. Touch the picture to turn yours on.', 14); }
  // The friend is gone. A game that is going on just goes on.
  parted(type, why) {
    clearInterval(this.bell); this.visit = null; $('#pal .news').hidden = true; const who = this.name, was = !!this.theirs; this.theirs = null; this.pending = null; this.small(); this.closeMic(); calling(false); this.tuned = null; $('#door').hidden = true; this.media(); $('#pal').classList.remove('open', 'huge');
    if (type === 'left') { this.keep(); this.news(`${who === 'your friend' ? 'Your friend' : who} left. Your room is still open.`); } else { const code = this.link.code ?? kept.get()?.code; if (why !== 'lost') kept.set(null); if (!this.host && why !== 'lost') history.replaceState(null, '', location.pathname + location.search);
      if (why === 'bye') { this.shut(); this.news(`${who === 'your friend' ? 'Your friend' : who} hung up.`); } else if (why === 'me') this.shut(); else this.oops(why, was || !this.host ? () => { if (code) $('#code').value = prettyCode(code); this.show('join'); } : () => this.invite()); }
    this.paint(); this.game.parted();
  }
  message(m) {
    if (m.k === 'crew') { const first = !this.theirs; if (m.near) this.together(); if (m.at !== this.theirs?.at) { this.theirsSince = 0; this.idle = 0; } this.theirs = m; if (first) this.game.enter(); this.game.changed(); this.paint(); this.tryGo(); }
    else if (m.k === 'turn') { if (!this.host) { this.turn = m.who; this.idle = 0; this.game.changed(); } } else if (m.k === 'aim') { if (this.theirPick) this.game.aim(m.key, this.tint); }
    else if (m.k === 'pick') { if (this.host) { this.pending = { what: m.what, key: m.key }; this.slow = -2; this.tryGo(); } } else if (m.k === 'go') { if (!this.host) this.begin(m); }
    else if (m.k === 'built') { if (this.side?.n === m.run) this.side.built = true; } else this.game.heard(m);
  }

  // --- their picture, their voice, and ours -----------------------------------------------------------
  // The microphone is only open while a friend is here, or while we are on our way in. If somebody allows it too late, it is switched off at once.
  // No microphone, or not allowed? Play on without talking, and do not ask again, until somebody presses the button (asked).
  async openMic(asked = false) {
    const open = () => this.mic?.readyState === 'live'; if (open() || (this.unwilling && !asked)) return;
    try { const track = (await navigator.mediaDevices.getUserMedia({ audio: MIC })).getAudioTracks()[0]; this.unwilling = false; if (open() || !(this.on || this.visit)) track.stop(); else this.useMic(track); } catch { if (!open()) await this.noMic(); }
  }
  async noMic() { this.mic = null; this.missing = !(await anyMic()); this.unwilling = true; }
  // They cannot hear us, or see us? Say why, while a grown-up can still do something about it. first: a friend has just arrived.
  quiet(first = false) { const words = this.hush || (first && this.shy); if (words && this.link.up) this.news(words, 14); this.paint(); }
  get shy() { const off = [!this.talk && 'microphone', !this.film && 'camera'].filter(Boolean), [are, them] = off.length > 1 ? ['are', 'them'] : ['is', 'it']; return off.length ? `Your ${off.join(' and ')} ${are} off. Touch the picture to turn ${them} on.` : ''; }
  get hush() { return !this.unwilling || !this.talk ? '' : this.missing ? `There is no microphone, so ${this.name} cannot hear you. Plug one in to talk.` : `The microphone is off, so ${this.name} cannot hear you. Allow it for the browser and this website, then load this page again.`; }
  // One that stops by itself (a headset unplugged, a phone call) is opened again, but not over and over.
  useMic(track) { if (this.mic !== track) this.mic?.stop(); this.mic = track; track.onended = () => { if (this.mic !== track) return; this.mic = null; const now = performance.now(), again = this.on && !(now - this.mended < 5000); this.mended = now; (again ? this.openMic() : this.on ? this.noMic() : Promise.resolve()).then(() => { this.share(); if (this.on) this.quiet(); }); }; }
  closeMic() { this.mic?.stop(); this.mic = null; }
  tune(again = false) { const mic = !!this.mic; if (again || mic !== this.tuned) calling(true, this.tuned = mic); }        // the game's own sound, while we are on a call
  say(on) { this.talk = on; if (on && !this.mic) this.openMic(true).then(() => { this.share(); this.quiet(); }); else this.share(); }
  share() {
    const line = this.link.line; if (this.on) this.tune(); if (line && this.link.up) { line.show('audio', this.talk ? this.mic : null); line.show('video', this.film ? this.camera.stream?.getVideoTracks()[0] ?? null : null, power === 'strong' ? {} : { short: 240, frames: 15, bits: 300000 }); } this.keep(); this.tell(); this.paint();
  }
  media() {
    const tracks = this.on ? this.link.line?.stream.getTracks() ?? [] : [];
    for (const [kind, el] of [['video', $('#pal video')], ['audio', $('#pal audio')]]) { const t = tracks.find((q) => q.kind === kind) ?? null; if ((el.srcObject?.getTracks()[0] ?? null) === t) continue; el.srcObject = t && new MediaStream([t]); if (t) el.play().catch(() => { if (kind === 'audio') this.deaf = true; }); }
    this.paint();
  }
  news(words, long = 6) { const el = $('#pal .news'); el.textContent = words; el.hidden = false; clearTimeout(this.old); this.old = setTimeout(() => { el.hidden = true; }, long * 1000); }
  // Their picture big, in the middle, with a few words: while we wait for them. skip: what to do for somebody who does not want to wait.
  big(words, skip = null) { const box = $('#pal'); this.skip = skip; if (box.classList.contains('huge') && $('.words', box).textContent === words) return; $('.words', box).textContent = words; $('.skip', box).hidden = !skip; box.classList.add('huge'); }
  small() { this.skip = null; $('#pal').classList.remove('huge'); }
  paint() {
    const { state, code, up } = this.link, t = this.theirs, box = $('#pal'), open = this.host && !!code, color = { main: this.tint, dark: this.tint, wing: ['#fff', '#fff'], skin: '#e2a67a', ...(this.people[0] ?? {}) };
    document.body.classList.toggle('paired', this.on); $('.pane', box).hidden = !this.on; box.style.setProperty('--c', this.tint); box.classList.toggle('lost', !up); box.classList.toggle('blind', !t?.cam || !$('video', box).videoWidth); box.classList.toggle('hushed', !this.talk || !this.mic);
    const look = JSON.stringify(color); if (this.on && look !== this.look) { this.look = look; $('.face', box).innerHTML = face(color); }
    $('.who', box).textContent = up ? this.Name : 'Coming back…'; $('.mute', box).hidden = !t || t.mic; for (const [k, v] of [['mic', this.talk && !!this.mic], ['cam', this.film && this.camera.on]]) $(`[data-do=${k}]`, box).setAttribute('aria-pressed', v);
    $('#pals').hidden = this.on; $('#pals b').textContent = open ? prettyCode(code) : ''; $('#palsHere').textContent = this.on ? `Playing with ${this.name}` : open ? `Room ${prettyCode(code)} is open` : 'Play with a friend';
    $('#meet .code').textContent = open ? prettyCode(code) : '…'; for (const q of ['#copyLink', '#sendLink']) $(q).disabled = !open; if (state === 'opening') $('#roomState').textContent = 'Opening a room…'; else if (state === 'waiting' && !/could not/.test($('#roomState').textContent)) $('#roomState').textContent = 'Waiting for your friend…';
    for (const p of document.querySelectorAll('.noMic')) { p.textContent = this.hush; p.hidden = !this.hush; } $('#site').textContent = SITE.replace(/^https?:\/\/|\/$/g, ''); if (/knocking|asking/.test(state)) $('#waitState').textContent = state === 'asking' ? 'Your friend has to say yes. Hang on!' : 'Looking for the room…'; $('#hereName').textContent = this.name; for (const b of document.querySelectorAll('[data-set=players] button')) b.disabled = +b.dataset.v > this.seats;
  }

  // --- the lobby: two houses at one map ------------------------------------------------------------------
  get myTurn() { return (this.turn === 0) === this.host; }
  get theirPick() { return this.up && ready(this.theirs.at) && !this.myTurn && this.idle < TURN; }        // it is their turn to choose, and they are not taking forever
  taken(main) { return !this.host && this.on && !!this.theirs?.people.some((p) => alike(p.main, main)); }        // a color the home with the room is already using
  // Who is here, and what we are doing. Sent again whenever it changes.
  tell() {
    if (!this.link.up) return; const crew = { people: this.game.crew(), nick: this.typed, n: this.game.count(), at: this.game.at(), mic: this.talk && !!this.mic, cam: this.film && this.camera.on, near: this.near }, text = JSON.stringify(crew);
    if (text !== this.sent && this.link.say('crew', crew)) this.sent = text;
  }
  // Everybody's colors. Players here come first in our own list. crews: as in a game, or null for the lobby.
  dress(crews = null) {
    const [here, away] = crews ? this.sides(crews[this.host ? 0 : 1], crews[this.host ? 1 : 0]) : this.sides(this.game.crew(), this.theirs?.people ?? []); if (away.length) this.tint = away[0].main; if (!here.length) return;
    PLAYER_COLORS.splice(0, PLAYER_COLORS.length, ...[...here, ...away, ...COLORS.map((c) => ({ name: '', skin: '#e2a67a', ...c }))].slice(0, ROOM_FOR));
  }
  // Both homes, ours first, with nobody in the same color.
  sides(mine, far) { const all = this.host ? everybody(mine, far) : everybody(far, mine), cut = this.host ? mine.length : far.length, a = all.slice(0, cut), b = all.slice(cut); return this.host ? [a, b] : [b, a]; }
  // Somebody here picked what to play. The house with the room starts the game for both.
  choose(what, key = null) { this.pending = { what, key }; this.slow = 0; if (this.host) this.tryGo(); else this.link.say('pick', this.pending); }
  tryGo() {
    if (!this.host || !this.pending || !this.up) return; const fine = (at, t) => at === 'map' || (at === 'done' && t > LOOK); if (!fine(this.at, this.since) || !fine(this.theirs.at, this.theirsSince)) return;
    const { what, key } = this.pending; this.runs = Math.max(this.runs + 1, Math.floor(Date.now() / 1000) % 1e9);
    const go = read(JSON.stringify({ k: 'go', what, key, run: this.runs, seed: Math.floor(Math.random() * 1e9), ...this.game.plan(what, key), crews: [this.game.crew(), this.theirs.people] }), this.game.places);
    if (!go || !this.link.say('go', go)) return; this.turn = 1 - this.turn; this.link.say('turn', { who: this.turn }); this.begin(go);
  }
  // Both houses start the same game. lanes: where each of our flyers, and then each of theirs, belongs from left to right.
  begin(go) {
    const [a, b] = go.crews.map((c) => c.length), many = a + b, mine = this.host ? a : b, lanes = Array.from({ length: many }, (_, i) => (this.host ? i : (i + a) % many));
    this.pending = null; this.idle = 0; this.small(); this.shut(); this.dress(go.crews); this.side = new Side(go.run, many - mine, this.link.clock); this.duo = { ...go, mine, many, lanes, side: this.side }; this.paint(); this.game.play(this.duo);
  }
  // Every frame, from main.js.
  frame(dt) {
    if (!this.on) return; const at = this.game.at(); if (at !== this.at) { this.at = at; this.since = 0; this.idle = 0; this.tell(); } this.since += dt; this.theirsSince += dt;
    if ((this.wait = (this.wait ?? 0) - dt) < 0) { this.wait = 0.5; this.tell(); if (this.pending) this.tryGo(); }
    if (at === 'map' && this.up && ready(this.theirs.at)) { const was = this.theirPick; this.idle += dt; if (was !== this.theirPick) this.game.changed(); }
    if (this.pending && at !== 'play' && (this.slow += dt) > 1 && !$('#pal').classList.contains('huge')) { const p = this.pending, busy = this.theirs?.at === 'play'; this.big(busy ? `${this.Name} is in the middle of a game.` : `Waiting for ${this.name}…`, () => { this.pending = null; this.small(); this.game.alone(p); }); }
  }
}
