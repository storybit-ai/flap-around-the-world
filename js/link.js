// The line between two homes. The meeting place (api/room.mjs) only introduces them. From then on everything goes straight from one
// home to the other, locked: messages that must arrive, moves where only the newest one matters, a picture, and a voice.
// A friend at the door can only say their name. Nothing is shown or told to them until somebody here says yes.
import { VERSION, SIZE, tidyCode, tidyName, read } from './room-rules.js';
import { Clock, readReport } from './tandem.js';

const LOST = 6500, PATIENCE = 240000, SOON = 1000, EMPTY = 3 * 3600000;      // milliseconds: silence that means the line is down, how long to keep trying to get it back, the time between heartbeats, and how long a room stays open with nobody in it
const CHATTY = 60;        // somebody who has not been let in may send this many messages, and no more

// Asks the meeting place. Plain text on purpose: it lets a game on your own computer ask the website without the browser checking first.
export const asker = (address) => async (what, more = {}) => {
  const stop = new AbortController(), late = setTimeout(() => stop.abort(), 9000);
  try { const r = await fetch(address, { method: 'POST', body: JSON.stringify({ do: what, ...more }), signal: stop.signal, cache: 'no-store' }); return { ...(await r.json().catch(() => ({}))), status: r.status }; } catch { return { status: 0 }; } finally { clearTimeout(late); }
};

// --- one connection -----------------------------------------------------------------------------
export class Line {
  // first: this is the side that knocks.
  constructor(ice, first) {
    this.on = () => {}; this.heard = 0; this.stream = new MediaStream(); this.closed = false; this.ice = ice;
    const pc = this.pc = new RTCPeerConnection({ iceServers: Array.isArray(ice) ? ice : [], bundlePolicy: 'max-bundle' });
    this.talk = pc.createDataChannel('talk', { negotiated: true, id: 0 }); this.fast = pc.createDataChannel('fast', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
    this.talk.onmessage = (e) => this.on('talk', e.data); this.fast.onmessage = (e) => this.on('fast', e.data); this.talk.onclose = () => this.drop();
    pc.ontrack = ({ track }) => { this.stream.addTrack(track); for (const e of ['mute', 'unmute', 'ended']) track.addEventListener(e, () => this.on('media')); this.on('media'); };
    pc.onconnectionstatechange = () => { if (/failed|closed/.test(pc.connectionState)) this.drop(); };
    if (first) for (const kind of ['audio', 'video']) pc.addTransceiver(kind, { direction: 'sendrecv' });        // room for a voice and a picture. There is nothing in them yet
  }
  drop() { if (this.closed) return; this.close(); this.on('lost'); }
  close() { if (this.closed) return; this.closed = true; this.ready?.(false); this.stream.getTracks().forEach((t) => t.stop()); this.pc.close(); }
  // Every way to reach this home goes into one note, so wait a moment until they are known. Most are found at once.
  async note() {
    const pc = this.pc; if (pc.iceGatheringState !== 'complete') await new Promise((done) => {
      const most = setTimeout(done, 2600), relays = JSON.stringify(this.ice ?? '').includes('turn:');
      pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(most); done(); } });
      pc.addEventListener('icecandidate', ({ candidate }) => { if (candidate?.type === (relays ? 'relay' : 'srflx')) setTimeout(() => { clearTimeout(most); done(); }, 250); });
    });
    return pc.localDescription.sdp;
  }
  async offer() { await this.pc.setLocalDescription(await this.pc.createOffer()); return this.note(); }
  async answer(sdp) { await this.pc.setRemoteDescription({ type: 'offer', sdp }); for (const t of this.pc.getTransceivers()) t.direction = 'sendrecv'; await this.pc.setLocalDescription(await this.pc.createAnswer()); return this.note(); }
  async finish(sdp) { await this.pc.setRemoteDescription({ type: 'answer', sdp }); }
  // Waits until messages can go through. Says whether they can.
  opened(ms) { return new Promise((done) => { if (this.closed) return done(false); if (this.talk.readyState === 'open') return done(true); const late = setTimeout(() => done(false), ms); this.ready = (ok) => { clearTimeout(late); done(ok); }; this.talk.onopen = () => this.ready(true); }); }
  say(m) { if (this.talk.readyState !== 'open') return false; try { this.talk.send(JSON.stringify(m)); return true; } catch { return false; } }
  shout(text) { if (this.fast.readyState !== 'open' || this.fast.bufferedAmount > 6000) return false; try { this.fast.send(text); return true; } catch { return false; } }        // when the line is slow, old moves are not worth sending
  // Puts a camera or a microphone on the line, or takes it off again (track: null).
  async show(kind, track, { short = 360, frames = 24, bits = 650000 } = {}) {
    const t = this.closed ? null : this.pc.getTransceivers().find((q) => q.receiver.track.kind === kind); if (!t) return;
    try {
      await t.sender.replaceTrack(track); if (kind !== 'video' || !track) return;
      const { width = 1280, height = 720 } = track.getSettings(), p = t.sender.getParameters(); if (!p.encodings?.length) return;
      Object.assign(p.encodings[0], { maxBitrate: bits, maxFramerate: frames, scaleResolutionDownBy: Math.max(1, Math.min(width, height) / short) }); await t.sender.setParameters(p);
    } catch (e) { if (!this.closed) console.warn('line:', e.message); }
  }
  // Are both in the same house? Then one would hear the other's speaker, and the sound would go round and round.
  async near() {
    try {
      const all = [...(await this.pc.getStats()).values()], way = all.find((q) => q.type === 'transport' && q.selectedCandidatePairId), pair = all.find((q) => q.id === way?.selectedCandidatePairId) ?? all.find((q) => q.type === 'candidate-pair' && q.nominated && q.state === 'succeeded');
      return sameHouse(all.filter((q) => q.type === 'local-candidate' && q.candidateType !== 'relay').map((q) => q.address ?? q.ip ?? ''), all.find((q) => q.id === pair?.remoteCandidateId));
    } catch { return false; }
  }
}
// ours: every address this home has. there: where the other home's messages come from. One house has private addresses, or the same public one.
export function sameHouse(ours, there) {
  if (!there || there.candidateType === 'relay') return false; const b = there.address ?? there.ip ?? '';
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|127\.|fe80:|f[cd][0-9a-f]{2}:|::1$)/i.test(b) || /\.local$/i.test(b)) return true; if (!b) return there.candidateType === 'host';
  const block = (ip) => (ip.includes(':') ? ip.split(':').slice(0, 4).join(':').toLowerCase() : ip); return ours.some((a) => a && block(a) === block(b));
}

// --- two homes ---------------------------------------------------------------------------------------
// state: 'off', 'opening', 'waiting' (the room is open), 'knocking', 'asking' (waiting for a yes), 'in' (playing together).
// on(type, data): 'state'; 'knock' (a name at the door, or null when they left); 'up' (the line works: true when it came back, 'known'
// when it is the same friend but one of the two pages was loaded again, false when somebody came through the door); 'down' (it broke, and is being mended); 'left' (the friend is gone, the room is still open); 'ended' (why); 'message'; 'report'; 'media'.
export class Link {
  constructor({ ask, line = (ice, first) => new Line(ice, first), places = [], on = () => {}, now = () => performance.now(), rest = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
    Object.assign(this, { ask, make: line, places, on, now, rest, run: 0, state: 'off', host: false, up: false, line: null, trying: null, door: null, loose: new Set(), code: null, key: null, pass: null, name: '', friend: '' }); this.clock = new Clock();
  }
  set(state) { if (this.state === state) return; this.state = state; this.on('state', state); }
  start(host) { this.hush(); this.host = host; this.clock = new Clock(); return this.run; }
  hush() { this.run++; this.up = false; this.line?.close(); this.door?.line.close(); this.trying?.close(); for (const l of this.loose) l.close(); this.loose.clear(); this.line = this.door = this.trying = null; this.pass = null; this.friend = ''; this.wake?.(); }
  end(why) { const was = this.state; this.hush(); this.code = this.key = null; this.state = 'off'; if (was !== 'off') this.on('ended', why); }
  // What a line says counts only as long as the room it was made for. Somebody on the way back to an older room is not at the door of this one.
  listen(line, run) { line.on = (type, data) => { if (run === this.run) this.hear(line, type, data); }; }
  nap(ms) { return new Promise((done) => { this.wake = done; this.rest(ms).then(done); }); }        // a rest that can be cut short

  // --- the home with the room ----------------------------------------------------------------------
  // keep: a room from before the page was loaded again, as { code, key, pass }.
  async open(keep = null) {
    const run = this.start(true), t = this.now(); this.set('opening'); let r;
    for (let n = 1; ; n++) {        // one hiccup does not count
      r = keep ? { ...(await this.ask('find', { code: keep.code })), code: keep.code, key: keep.key } : await this.ask('open'); if (run !== this.run) return; if (r.status === 200 || n > 2 || this.now() - t > 9000) break;
      await this.rest(900 * n); if (run !== this.run) return;
    }
    if (keep && r.status === 404) return this.open(); if (r.status !== 200 || !r.code) return this.end('net');
    Object.assign(this, { code: r.code, key: r.key, ice: r.ice, iceAt: this.now(), pass: keep?.pass ?? null }); this.set('waiting'); this.watch(run);
    const { pass } = this; if (pass) this.rest(PATIENCE).then(() => { if (run === this.run && this.state === 'waiting' && this.pass === pass) { this.pass = null; this.on('state', this.state); } });        // a friend who does not come back soon has to knock again
  }
  async watch(run) {
    let since = this.now(), last = null, lost = 0;
    for (;;) {
      if (this.state === 'in' || this.door) since = this.now(); const t = this.now() - since; if (t > EMPTY) return this.leave();
      await this.nap(this.up ? 15000 : this.state === 'in' || t < 600000 ? 1800 : t < 1800000 ? 5000 : 12000); if (run !== this.run) return;        // after a while with nobody there, look less often
      const r = await this.ask('look', { code: this.code, key: this.key, last }); if (run !== this.run) return;
      if (r.status !== 404) lost = 0; else if (++lost < 3) continue; else {        // the meeting place has really forgotten this room: get another, and tell the friend where it is
        const n = await this.ask('open'); if (run !== this.run) return; if (n.status !== 200 || !n.code) continue;
        Object.assign(this, { code: n.code, key: n.key, ice: n.ice, iceAt: this.now() }); last = null; lost = 0; this.line?.say({ k: 'room', code: n.code }); this.on('state', this.state); continue;
      }
      if (r.knock) { last = r.knock.id; this.meet(r.knock, run); }
    }
  }
  async meet({ id, offer }, run) {
    const mine = { code: this.code, key: this.key, id }; if (this.now() - this.iceAt > 3 * 3600000) { const f = await this.ask('find', { code: this.code }); if (f.ice) Object.assign(this, { ice: f.ice, iceAt: this.now() }); }
    let line, answer = null; try { line = this.make(this.ice, false); this.loose.add(line); this.listen(line, run); answer = await line.answer(offer); } catch { /* not a note this browser understands */ }
    if (!answer || run !== this.run) { line?.close(); this.loose.delete(line); if (run === this.run) this.ask('answer', { ...mine, busy: true }); return; }
    await this.ask('answer', { ...mine, answer }); const ok = await line.opened(20000); if (run !== this.run) return line.close();
    if (!ok) { line.close(); this.loose.delete(line); if (!this.up && this.state !== 'in') this.on('missed'); return; }
    await this.rest(8000); this.loose.delete(line); if (line !== this.line && line !== this.door?.line) line.close();        // somebody who never says who they are
  }
  atDoor(line, m) {
    if (m.k !== 'hello' || line.greeted) return; line.greeted = true;
    if (m.v !== VERSION) return this.turnAway(line, 'old');
    if (this.pass && m.pass === this.pass) { if (this.door) { this.refuse('busy'); this.on('knock', null); } this.friend = m.name; return this.settle(line, true); }        // the same friend, back again. Anybody else who came to the door meanwhile has to go
    if (this.up || this.door) return this.turnAway(line, 'busy');
    this.door = { line, name: m.name }; this.on('knock', m.name);
  }
  turnAway(line, why) { line.say({ k: 'no', why }); this.rest(1500).then(() => line.close()); }
  letIn() { const at = this.door; if (!at) return; this.door = null; if (this.state === 'in') this.gone('lost'); /* they take the place of a friend we were still waiting for */ this.friend = at.name; this.pass = crypto.randomUUID(); this.settle(at.line); }
  refuse(why = 'no') { const at = this.door; if (!at) return; this.door = null; this.turnAway(at.line, why); }

  // --- the friend ------------------------------------------------------------------------------------
  async join(code, name, pass = null) { const run = this.start(false); this.code = tidyCode(code); this.name = tidyName(name); this.pass = pass; this.set('knocking'); return this.reach(run); }
  async reach(run) {
    const back = this.state === 'in', until = this.now() + (back ? PATIENCE : 70000), count = {}; let why = 'quiet';
    for (let n = 1; run === this.run && this.now() < until; n++) {
      why = await this.attempt(run); if (run !== this.run || why === 'ok') return; count[why] = (count[why] ?? 0) + 1;
      if (back ? count.none > 5 : count.none > 1 || why === 'quiet' || count.path > 1 || count.net > 2) break;
      await this.rest(Math.min(6000, 800 * n));
    }
    if (run === this.run) this.end(back ? 'lost' : why === 'held' ? 'busy' : why);
  }
  // Knocks once. 'ok' means the home heard, not that it said yes.
  async attempt(run) {
    const code = this.code, f = await this.ask('find', { code }); if (run !== this.run) return 'off'; if (f.status === 404) return 'none'; if (f.status !== 200) return 'net';
    let line; const quit = (why) => { line?.close(); return why; };
    try {
      line = this.trying = this.make(f.ice, true); this.listen(line, run); const offer = await line.offer(); if (run !== this.run) return quit('off');
      const k = await this.ask('knock', { code, offer }); if (run !== this.run) return quit('off'); if (k.status !== 200) return quit({ 404: 'none', 409: 'held' }[k.status] ?? 'net');
      const until = this.now() + 32000; let heard = {};
      while (!heard.answer) { await this.rest(SOON); if (run !== this.run) return quit('off'); if (this.now() > until) return quit('quiet'); heard = await this.ask('heard', { code, id: k.id }); if (heard.busy) return quit('held'); }
      await line.finish(heard.answer); const ok = await line.opened(15000); if (run !== this.run) return quit('off'); if (!ok) return quit('path');
      line.say({ k: 'hello', v: VERSION, name: this.name, pass: this.pass }); if (this.state !== 'in') { this.set('asking'); return 'ok'; }
      for (let n = 0; n < 80 && !this.up && !line.closed && run === this.run; n++) await this.rest(SOON / 2); return this.up ? 'ok' : quit(run === this.run ? 'quiet' : 'off');        // coming back: not done until they have let us in again
    } catch (e) { console.warn('link:', e.message); return quit('path'); }
  }
  fromDoor(line, m) { if (m.k === 'in') { const known = !!this.pass && m.pass === this.pass; this.pass = m.pass; this.settle(line, known); } if (m.k === 'no') { line.close(); this.end(m.why); } }

  // --- both ---------------------------------------------------------------------------------------------
  settle(line, known = false) {
    const back = this.state === 'in'; if (this.line && this.line !== line) this.line.close(); this.line = line; this.trying = null; this.loose.delete(line); line.heard = this.now(); if (this.host) line.say({ k: 'in', pass: this.pass });
    this.up = true; this.set('in'); this.on('up', back || (known && 'known')); if (line.stream.getTracks().length) this.on('media'); this.beat(line);
  }
  async beat(line) {        // a heartbeat, which also compares the two clocks
    for (let n = 0; line === this.line && this.up; n++) { line.shout(`{"k":"p","t":${this.now()}}`); await this.rest(n < 6 ? SOON / 5 : SOON); if (line === this.line && this.up && this.now() - line.heard > LOST) { line.close(); this.broke(line); } }
  }
  hear(line, type, data) {
    line.heard = this.now(); if (type === 'lost') return this.broke(line); if (type === 'media') { if (line === this.line) this.on('media'); return; }
    if (line !== this.line && (line.said = (line.said ?? 0) + 1) > CHATTY) { line.close(); return this.broke(line); }        // nobody keeps us busy before they are let in
    if (type === 'fast') {
      if (line !== this.line) return; const m = readReport(data); if (!m) return;
      if (m.k === 'p') line.shout(`{"k":"q","t":${m.t},"r":${this.now()}}`); else if (m.k === 'q') this.clock.heard(m.t, m.r, this.now()); else this.on('report', m); return;
    }
    const m = read(data, this.places); if (!m) return; if (line !== this.line) return this.host ? this.atDoor(line, m) : this.fromDoor(line, m);
    if (m.k === 'bye') return this.host ? this.gone('bye') : this.end('bye'); if (m.k === 'room') { if (!this.host && m.code.length === SIZE) { this.code = m.code; this.on('state', this.state); } return; }
    this.on('message', m);
  }
  broke(line) {
    if (line === this.door?.line) { this.door = null; this.on('knock', null); return; }        // walked away from the door
    if (line !== this.line) { if (!this.host && this.state === 'asking') this.end('quiet'); return; } if (!this.up) return;
    this.up = false; this.on('down'); const run = this.run; if (!this.host) return void this.reach(run);
    this.wake?.(); this.rest(PATIENCE).then(() => { if (run === this.run && line === this.line && !this.up) this.gone('lost'); });
  }
  gone(why) { this.up = false; this.line?.close(); this.line = null; this.pass = null; this.friend = ''; this.set('waiting'); this.on('left', why); }        // the room stays open, so they can come back
  say(k, data = {}) { return this.up && !!this.line?.say({ k, ...data }); }
  shout(text) { return this.up && !!this.line?.shout(text); }
  // Hang up, and close the room.
  leave() {
    if (this.state === 'off') return; const { line, host, code, key } = this; this.line = null; line?.say({ k: 'bye' }); if (line) this.rest(400).then(() => line.close());
    if (host && key) this.ask('close', { code, key }); this.end('me');
  }
}
