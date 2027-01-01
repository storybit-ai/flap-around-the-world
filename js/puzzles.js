// The mini games. Three of them open every treasure chest: one thinking game, one Spanish game, one moving game.
// Nobody can lose. Everyone pointing at the right answer when the countdown ends gets coins.
import { $, figure } from './ui.js';
import { say, speaking, sfx, playTune, stopTune } from './sound.js';
import { PLAYER_COLORS } from './models.js';
import { SAY, MOVES, MOVES_ES, COLORS, MIXES, NUMBERS, NUMBERS_EN, SHAPES, ANIMAL_WORDS, ask } from './words.js';

let luck = Math.random;        // where the questions get their chance from. Two houses playing together use the same, so they get the same questions
const pick = (a) => a[Math.floor(luck() * a.length)];
export const shuffle = (a, r = luck) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const rest = (ms) => new Promise((r) => setTimeout(r, ms));

export const KINDS = {
  think: ['count', 'pattern', 'odd', 'shadow', 'size', 'mix', 'shape', 'letter', 'memory'],
  spanish: ['esColor', 'esNumber', 'esAnimal', 'esMove'],
  move: ['copy', 'freeze', 'pop', 'pump'],
};
const RIGHT = 5, FIRST = 3, COUNT = 4;       // coins for a right answer, extra for getting there first, seconds to count down

export class Puzzles {
  constructor(root, pics) { this.root = root; this.pics = pics; this.live = 0; this.copyState = null; this.vote = null; this.frame = null; this.recent = []; this.award = () => {}; this.players = 1; }
  stop() { this.live++; luck = Math.random; this.root.hidden = true; this.vote = this.copyState = this.frame = null; }

  // A game nobody has seen lately, of the kind asked for.
  deal(type) { const all = KINDS[type], fresh = all.filter((k) => !this.recent.includes(k)), k = pick(fresh.length ? fresh : all); this.recent = [...this.recent, k].slice(-9); return k; }

  // level goes up each time you come back to the same country. award(player, coins) is called for each prize.
  // For two houses: chance(i) gives the chance for question i, and after(i, last) is waited for when a question is done.
  async play(animals, level, { types = shuffle(['think', 'spanish', 'move']), award = () => {}, players = 1, chance = null, after = null } = {}) {
    const run = ++this.live, on = () => run === this.live;
    if (chance) this.recent = []; this.award = award; this.players = players; this.vote = this.copyState = this.frame = null;
    this.root.hidden = false; $('.locks', this.root).innerHTML = '<i></i>'.repeat(types.length);
    for (let i = 0; i < types.length; i++) {
      luck = chance?.(i) ?? Math.random; const kind = Object.hasOwn(KINDS, types[i]) ? this.deal(types[i]) : types[i];
      this.kind = kind; this.root.dataset.kind = kind;
      await this[kind](animals, level, on);
      if (!on()) return false;
      this.vote = this.copyState = this.frame = null;
      $('.locks', this.root).children[i].className = 'open'; sfx.yes(); say(pick(SAY.praise), { wait: true });
      await rest(this.lesson ? 3000 : 1900); this.lesson = false; if (!on()) return false;
      if (after) { $('.ask', this.root).textContent = ''; $('.stage', this.root).innerHTML = $('.tiles', this.root).innerHTML = ''; await after(i, i === types.length - 1); if (!on()) return false; }
    }
    luck = Math.random; this.root.hidden = true; return true;
  }

  show(words, stage = '', { lang = 'en', speak = words } = {}) { $('.ask', this.root).textContent = words; $('.stage', this.root).innerHTML = stage; $('.tiles', this.root).innerHTML = ''; this.asked = { speak, lang }; say(speak, { now: true, lang }); }
  img(kind, style = '') { return `<img src="${this.pics[kind]}" alt="" style="${style}">`; }
  prize(i, n, el) {
    if (i >= this.players) return;
    this.award(i, n);
    const box = (el ?? $('.stage', this.root)).getBoundingClientRect(), s = document.createElement('div'); s.className = 'prize'; s.textContent = `+${n}`;
    s.style.cssText = `--c:${PLAYER_COLORS[i].main};left:${box.left + box.width * (i + 1) / (this.players + 1)}px;top:${box.top + box.height * 0.3}px`;
    document.body.append(s); setTimeout(() => s.remove(), 1400);
  }

  // --- choosing an answer: hold an arm out toward it before the countdown ends ----------------------
  choose(options, right, on) {
    return new Promise((done) => {
      const box = $('.tiles', this.root), tiles = options.map((o) => {
        const b = document.createElement('button'); b.className = 'tile'; b.dataset.vote = o.id; b.innerHTML = `${o.html}<span class="who"></span>`; b.setAttribute('aria-label', o.id);
        b.onclick = () => this.settle([b]);              // a mouse click answers for player 1 right away
        box.append(b); return b;
      });
      this.vote = { tiles, right: String(right), on, done, at: [], left: COUNT, going: false };
    });
  }
  // picks[i] is the tile player i is touching.
  settle(picks) {
    const v = this.vote; if (!v || !v.on()) return;
    const good = v.tiles.find((b) => b.dataset.vote === v.right), winners = picks.map((b, i) => (b === good ? i : -1)).filter((i) => i >= 0);
    $('.count', this.root).textContent = '';
    if (winners.length) {
      this.vote = null; good.classList.add('right'); v.tiles.forEach((b) => { b.disabled = true; });
      const first = [...winners].sort((a, b) => (v.at[a] ?? 0) - (v.at[b] ?? 0))[0];
      winners.forEach((i) => this.prize(i, RIGHT + (i === first && this.players > 1 ? FIRST : 0), good)); return v.done();
    }
    const bad = [...new Set(picks.filter((b) => b && !b.disabled))]; if (!bad.length) return;
    bad.forEach((b) => { b.disabled = true; b.classList.add('wrong'); }); sfx.nope(); say(SAY.again, { now: true });
    Object.assign(v, { at: [], left: COUNT, going: false, wait: 0 });
  }
  // First the question is read out. Then everyone gets the same four seconds, whether or not a hand is up yet, and
  // whatever each player is pointing at when the time runs out is their answer. Nobody up? The question is asked again.
  updateVote(dt, touching) {
    const v = this.vote; v.t = (v.t ?? 0) + dt;
    const over = touching.slice(0, this.players).map((el) => (v.tiles.includes(el) && !el.disabled ? el : null));
    over.forEach((el, i) => { if (el !== v.last?.[i]) v.at[i] = v.t; }); v.last = over;
    v.tiles.forEach((b) => { const who = over.map((el, i) => (el === b ? i : -1)).filter((i) => i >= 0), key = who.join(); b.classList.toggle('aimed', who.length > 0); if (b.dataset.on !== key) { b.dataset.on = key; $('.who', b).innerHTML = who.map((i) => `<i style="background:${PLAYER_COLORS[i].main}"></i>`).join(''); } });
    const box = $('.count', this.root);
    if (!v.going) {
      v.wait = (v.wait ?? 0) + dt; if (v.wait < 0.5 || (speaking() && v.wait < 9)) return;       // still asking
      v.going = true; v.left = COUNT; v.shown = null;
    }
    v.left -= dt; const n = Math.max(0, Math.ceil(v.left));
    if (n !== v.shown) { v.shown = n; sfx.count(n); box.textContent = n > 0 ? n : ''; box.classList.remove('beat'); void box.offsetWidth; box.classList.add('beat'); }
    if (v.left > 0) return;
    if (over.some(Boolean)) return this.settle(over);
    Object.assign(v, { going: false, wait: 0 }); box.textContent = '';
    say(this.asked.speak, { now: true, lang: this.asked.lang }); say(SAY.arm, { wait: true });
  }

  // --- thinking games -----------------------------------------------------------
  count(animals, level, on) {
    const a = pick(animals), top = Math.min(10, 5 + level * 2), n = 2 + Math.floor(luck() * (top - 1));
    const near = shuffle([n - 2, n - 1, n + 1, n + 2].filter((q) => q > 0)).slice(0, 2);
    this.show(SAY.count, `<div class="herd" style="--n:${Math.min(5, n)}">${this.img(a.kind).repeat(n)}</div>`);
    return this.choose([n, ...near].sort((p, q) => p - q).map((v) => ({ id: v, html: `<b>${v}</b>` })), n, on);
  }
  pattern(animals, level, on) {
    const [a, b, c] = shuffle(animals).map((q) => q.kind), forms = level < 1 ? [[a, b], [a, b]] : level < 2 ? [[a, a, b], [a, b, b]] : [[a, b, c], [a, b, b, c]];
    const unit = pick(forms), show = Math.max(5, unit.length * 2 - (unit.length > 2 ? 1 : 0)), seq = Array.from({ length: show }, (_, i) => unit[i % unit.length]);
    this.show(SAY.pattern, `<div class="row">${seq.map((k) => this.img(k)).join('')}<span class="blank">?</span></div>`);
    return this.choose(shuffle([a, b, c]).map((k) => ({ id: k, html: this.img(k) })), unit[show % unit.length], on);
  }
  odd(animals, level, on) {
    const [a, b] = shuffle(animals).map((q) => q.kind), spot = Math.floor(luck() * 4);
    this.show(SAY.odd); return this.choose([0, 1, 2, 3].map((i) => ({ id: i, html: this.img(i === spot ? b : a) })), spot, on);
  }
  shadow(animals, level, on) {
    const three = shuffle(animals).slice(0, 3).map((q) => q.kind), k = pick(three);
    this.show(SAY.shadow, `<div class="shade">${this.img(k)}</div>`); return this.choose(three.map((q) => ({ id: q, html: this.img(q) })), k, on);
  }
  size(animals, level, on) {
    const k = pick(animals).kind, big = luck() < 0.6, sizes = shuffle([0.42, 0.7, 1]);
    this.show(big ? SAY.biggest : SAY.smallest); return this.choose(sizes.map((s) => ({ id: s, html: this.img(k, `transform:scale(${s})`) })), big ? 1 : 0.42, on);
  }
  blob(c, cls = 'blob') { return `<span class="${cls}" style="background:${COLORS[c][0]}"></span>`; }
  async mix(animals, level, on) {
    const [a, b, c] = pick(MIXES), wrong = shuffle(['orange', 'green', 'purple', 'pink', 'black'].filter((q) => q !== c)).slice(0, 2);
    this.show(ask.mix(a, b), `<div class="row sum">${this.blob(a)}<b>+</b>${this.blob(b)}<b>=</b><span class="blank">?</span></div>`);
    await this.choose(shuffle([c, ...wrong]).map((q) => ({ id: q, html: this.blob(q) })), c, on);
    if (on()) { $('.stage .blank', this.root).outerHTML = this.blob(c); say(ask.made(a, b, c), { now: true }); this.lesson = true; }
  }
  shape(animals, level, on) {
    const some = shuffle(Object.keys(SHAPES)).slice(0, level > 1 ? 4 : 3), s = pick(some), paint = shuffle(['red', 'blue', 'green', 'purple', 'orange']);
    this.show(ask.shape(s)); return this.choose(some.map((q, i) => ({ id: q, html: `<svg class="shape" viewBox="0 0 100 100" fill="${COLORS[paint[i]][0]}">${SHAPES[q]}</svg>` })), s, on);
  }
  letter(animals, level, on) {
    const known = animals.map((q) => q.kind).filter((k) => ANIMAL_WORDS[k]), k = pick(known.length ? known : Object.keys(ANIMAL_WORDS)), L = ANIMAL_WORDS[k][0][0].toUpperCase();
    // C and K, and P and B, sound too much alike to be fair.
    const clash = { C: 'KSG', K: 'CG', P: 'BD', D: 'BPT', S: 'CZ', F: 'VP', R: 'W', T: 'D', W: 'R' }[L] ?? '', wrong = shuffle([...'ABDFHLMOSTR'].filter((q) => q !== L && !clash.includes(q))).slice(0, 2);
    this.show(ask.letter(k), `<div class="solo">${this.img(k)}</div>`); return this.choose(shuffle([L, ...wrong]).map((q) => ({ id: q, html: `<b>${q}</b>` })), L, on);
  }
  async memory(animals, level, on) {
    const all = shuffle(Object.keys(ANIMAL_WORDS)), here = all.slice(0, level > 1 ? 4 : 3), gone = Math.floor(luck() * here.length), row = (hide) => `<div class="row">${here.map((k, i) => (hide && i === gone ? '<span class="blank">?</span>' : this.img(k))).join('')}</div>`;
    this.show(SAY.memory, row(false)); await rest(4800); if (!on()) return;
    $('.stage', this.root).innerHTML = '<div class="row"><span class="curtain"></span></div>'; sfx.friend(); await rest(900); if (!on()) return;
    this.show(SAY.hiding, row(true)); return this.choose(shuffle([here[gone], all[5], all[6]]).map((k) => ({ id: k, html: this.img(k) })), here[gone], on);
  }

  // --- Spanish ---------------------------------------------------------------------
  async spanish(word, english, options, right, on, stage = '') {
    const words = ask.where(word); this.show(words, stage, { lang: 'es' });
    await this.choose(options, right, on); if (!on()) return;
    $('.ask', this.root).textContent = `${word} = ${english}`; say(words.replace('¿Dónde está ', '').replace('?', ''), { now: true, lang: 'es' }); say(ask.means(english), { wait: true }); this.lesson = true;
  }
  esColor(animals, level, on) { const some = shuffle(Object.keys(COLORS)).slice(0, level > 1 ? 4 : 3), c = pick(some); return this.spanish(`el ${COLORS[c][1]}`, c, some.map((q) => ({ id: q, html: this.blob(q) })), c, on); }
  esNumber(animals, level, on) {
    const top = level > 0 ? 10 : 5, some = shuffle(Array.from({ length: top }, (_, i) => i + 1)).slice(0, 3).sort((a, b) => a - b), n = pick(some);
    return this.spanish(`el ${NUMBERS[n]}`, NUMBERS_EN[n], some.map((q) => ({ id: q, html: `<div class="num"><b>${q}</b><span class="dots">${'<i></i>'.repeat(q)}</span></div>` })), n, on);
  }
  esAnimal(animals, level, on) { const some = shuffle(Object.keys(ANIMAL_WORDS)).slice(0, 3), k = pick(some); return this.spanish(ANIMAL_WORDS[k][1], ANIMAL_WORDS[k][0], some.map((q) => ({ id: q, html: this.img(q) })), k, on); }
  async esMove(animals, level, on) {
    const steps = []; while (steps.length < 3 + Math.min(2, level)) { const m = pick(Object.keys(MOVES_ES)); if (m !== steps.at(-1)) steps.push(m); }
    this.show(SAY.simon); await rest(2700); if (!on()) return;
    const draw = (i, peek) => { const s = steps[Math.min(i, steps.length - 1)]; $('.ask', this.root).textContent = i < steps.length ? MOVES_ES[s][0] : '¡Muy bien!'; $('.stage', this.root).innerHTML = `<div class="move">${peek ? figure(s) : '<span class="ear">👂</span>'}<span>${peek ? MOVES_ES[s][1] : ''}</span></div>`; };
    const tell = (i) => say(MOVES_ES[steps[i]][0], { now: true, lang: 'es' });
    draw(0); tell(0);
    return new Promise((done) => { this.copyState = { steps, i: 0, held: 0, wait: 0, peek: false, draw, done, jumps: null, on, next: tell, help: (i) => { tell(i); say(ask.means(MOVES_ES[steps[i]][1]), { wait: true }); }, peekAt: 3.2 }; });
  }

  // --- moving games -------------------------------------------------------------------
  async demo(steps, on) {
    const stage = $('.stage', this.root);
    for (const s of steps) {
      if (!on()) return;
      stage.innerHTML = `<div class="move">${figure(s)}<span>${MOVES[s]}</span></div>`; sfx.tick(); say(MOVES[s], { now: true });
      await rest(1250); stage.innerHTML = ''; await rest(180);
    }
  }
  async copy(animals, level, on) {
    const n = Math.min(5, 2 + level), steps = [];
    while (steps.length < n) { const m = pick(Object.keys(MOVES)); if (m !== steps.at(-1)) steps.push(m); }
    this.show(SAY.copy); await rest(2000);
    await this.demo(steps, on); if (!on()) return;
    $('.ask', this.root).textContent = SAY.yourTurn; say(SAY.yourTurn, { now: true });
    const stage = $('.stage', this.root);
    const draw = (i, peek) => { stage.innerHTML = `<div class="row steps">${steps.map((s, k) => `<span class="step ${k < i ? 'done' : k === i ? 'now' : ''}">${k < i || (peek && k === i) ? figure(s) : k + 1}</span>`).join('')}</div>`; };
    draw(0);
    return new Promise((done) => { this.copyState = { steps, i: 0, held: 0, wait: 0, peek: false, draw, done, jumps: null, on, help: (i) => say(MOVES[steps[i]], { now: true }), peekAt: 6 }; });
  }
  updateCopy(dt, controls) {
    const s = this.copyState;
    if (!s.on()) { this.copyState = null; s.done(); return; }
    const want = s.steps[s.i], jumps = controls.map((c) => c.jumps);
    s.jumps ??= jumps;
    const doing = controls.map((c, i) => (want === 'jump' ? c.jumps > (s.jumps[i] ?? c.jumps) : c.seen && c.pose === want)), hit = doing.some(Boolean);
    s.jumps = jumps; s.held = hit ? s.held + (want === 'jump' ? 1 : dt) : 0; s.wait += dt;
    if (s.wait > s.peekAt && !s.peek) { s.peek = true; s.draw(s.i, true); s.help(s.i); }
    if (s.held > 0.3) {
      doing.forEach((d, i) => { if (d) this.prize(i, 2); });
      s.i++; s.held = 0; s.wait = 0; s.peek = false; sfx.pick(); s.draw(s.i);
      if (s.i === s.steps.length) { this.copyState = null; s.done(); } else s.next?.(s.i);
    }
  }
  // Runs fn(dt, controls, touching) every frame until it returns true.
  each(on, fn) { return new Promise((done) => { this.frame = { on, fn, done }; }); }

  async freeze(animals, level, on) {
    const rounds = 3, stage = $('.stage', this.root), wag = [], last = [];
    this.show(SAY.freeze, `<div class="move">${figure('dance')}</div>`); await rest(3000);
    for (let q = 0; q < rounds && on(); q++) {
      const long = 3.5 + luck() * 3; let t = 0;
      $('.ask', this.root).textContent = SAY.dance; stage.innerHTML = `<div class="move">${figure('dance')}</div>`; this.root.classList.remove('frozen'); say(SAY.dance, { now: true }); playTune({ bpm: 138, root: 60, scale: [0, 2, 4, 7, 9] });
      await this.each(on, (dt) => (t += dt) > long); if (!on()) break;
      stopTune(); t = 0; wag.length = last.length = 0; $('.ask', this.root).textContent = SAY.stop; stage.innerHTML = `<div class="move">${figure('out')}</div>`; this.root.classList.add('frozen'); say(SAY.stop, { now: true });
      await this.each(on, (dt, controls) => {
        t += dt;
        controls.forEach((c, i) => {
          if (!c.points) return; const now = [c.points.a.wr, c.points.b.wr, c.points.nose], was = last[i]; last[i] = now.map((p) => ({ ...p })); if (!was || t < 0.9) return;     // everyone gets a moment to stop
          const speed = now.reduce((s, p, k) => s + Math.hypot(p.x - was[k].x, p.y - was[k].y), 0) / 3 / c.S / dt; wag[i] = Math.max(0, (wag[i] ?? 0) + (speed > 0.9 ? dt : -dt * 0.5));
        });
        return t > 3.4;
      }); if (!on()) break;
      const still = Array.from({ length: this.players }, (_, i) => i).filter((i) => (wag[i] ?? 0) < 0.3);
      still.forEach((i) => this.prize(i, 2)); say(still.length === this.players ? SAY.still : SAY.wiggle, { now: true }); sfx.pick(); await rest(1600);
    }
    this.root.classList.remove('frozen'); stopTune();
  }
  async pop(animals, level, on) {
    this.show(SAY.pop, ''); const sky = document.createElement('div'); sky.className = 'sky'; this.root.append(sky);
    const goal = 8 + this.players * 3; let popped = 0, t = 0, due = 0.4;
    const burst = (b, i) => { if (b.dataset.done) return; b.dataset.done = 1; delete b.dataset.vote; b.classList.add('popped'); sfx.pop(); popped++; this.prize(i, 1, b); setTimeout(() => b.remove(), 300); };
    await this.each(on, (dt, controls, touching) => {
      t += dt; due -= dt;
      if (due < 0 && sky.children.length < 6 + this.players) {
        due = 0.55; const b = document.createElement('div'), long = 6 + Math.random() * 2; b.className = 'balloon'; b.dataset.vote = ''; b.style.cssText = `left:${6 + Math.random() * 82}%;--b:${pick(Object.values(COLORS).slice(0, 7))[0]};animation-duration:${long}s`;
        b.onpointerdown = () => burst(b, 0); b.onanimationend = () => { if (!b.dataset.done) b.remove(); }; sky.append(b);
      }
      touching.forEach((el, i) => { if (el?.classList.contains('balloon')) burst(el, i); });
      return popped >= goal || t > 40;
    });
    sky.remove();
  }
  async pump(animals, level, on) {
    this.show(SAY.pump, `<div class="pump"><div class="pumpee"></div><div class="move">${figure('flap')}</div></div>`);
    const need = 8 + this.players * 5, seen = [], did = [], el = $('.pumpee', this.root); let air = 0;
    await this.each(on, (dt, controls) => {
      controls.forEach((c, i) => { const n = c.flaps - (seen[i] ?? c.flaps); seen[i] = c.flaps; if (n > 0) { air += n; did[i] = (did[i] ?? 0) + n; sfx.flap(); sfx.gate(Math.floor(air / need * 10)); } });
      el.style.setProperty('--air', Math.min(1, air / need)); return air >= need;
    });
    if (!on()) return;
    el.classList.add('away'); sfx.fanfare(); say(SAY.pumped, { now: true }); did.forEach((n, i) => { if (n) this.prize(i, 5); }); await rest(1700);
  }

  // Called every frame with what each player is doing, and what each player's hand is touching.
  update(dt, controls, touching = []) {
    if (this.vote) { if (!this.vote.on()) { const v = this.vote; this.vote = null; v.done(); } else this.updateVote(dt, touching); }
    if (this.copyState) this.updateCopy(dt, controls);
    const f = this.frame; if (f && (!f.on() || f.fn(dt, controls, touching))) { if (this.frame === f) this.frame = null; f.done(); }
  }
}
