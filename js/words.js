// Every fixed line the game says out loud. tools/make-voices.mjs records these, so keep spoken words here.
export const raise = (name) => `${name}, raise your hand!`;
export const SAY = {
  stand: 'Stand back so I can see you, and put your arms out like wings!', who: 'Who is playing? Point to your color, and hold still.', whoTaken: 'Someone else has that color. Pick another one!',
  where: 'Where should we fly? The tallest player picks! Point, and hold still.', chest: 'A treasure chest! Open the three locks.', found: 'You found the treasure!', lost: 'Where did you go? Come back!',
  again: 'Try another one!', praise: ['You got it!', 'Great thinking!', 'Yes! That is right!', 'Wow, nice work!'], first: 'You got there first! Bonus coins!',
  games: "Let's play some games!", gamesDone: 'Great playing, everybody!',
  bonus: 'Bonus round! Fly through the cave!', aside: 'Everybody else, sit down!', record: 'Wow! That is a new record!', nice: 'Great flying!',
  race: 'Rainbow Race! Fly through the rings to zoom ahead!', raceGo: 'Go!', raceLast: 'Almost there!', raceDone: 'What a race! Hooray for everybody!',
  hints: ['Arms out like wings!', 'Tilt to turn!', 'Jump to fly!', 'Lean to steer!', 'Jump!', 'Bend low, then stand up tall!', 'Bend down to go down!', 'Bend down low!', 'Dive in!', 'Stand tall to fly high! Bend down to fly low!', 'Stand tall to swim up! Bend down to swim down!', 'Surf! Arms out, and lean!',
    'Lean to carve! Bend down to go fast!', 'Lean left and right to carve!', 'Bend low to go fast!', 'Big jump! Arms out!', 'Duck!', 'Ride up the sides!', 'Fly! Bend low to dive!'],
  arm: 'Hold your arm out to the side to pick!',
  count: 'How many do you see?', pattern: 'What comes next?', copy: 'Watch, then copy me!', yourTurn: 'Your turn!',
  odd: 'Which one is different?', shadow: 'Whose shadow is this?', biggest: 'Which one is the biggest?', smallest: 'Which one is the smallest?', memory: 'Look carefully! Remember who is here.', hiding: 'Who is hiding?',
  freeze: 'Dance! And when the music stops, freeze!', dance: 'Dance!', stop: 'Freeze!', still: 'Great freezing!', wiggle: 'Ha ha! I saw a wiggle!',
  pop: 'Pop the balloons with your hand!', pump: 'Flap your wings to blow up the balloon!', pumped: 'Up it goes!',
  simon: 'Now in Spanish! Do what I say.',
};
export const MOVES = { up: 'Arms up', left: 'Tip left', right: 'Tip right', jump: 'Jump' };
export const MOVES_ES = { up: ['¡Brazos arriba!', 'Arms up'], left: ['¡A la izquierda!', 'To the left'], right: ['¡A la derecha!', 'To the right'], jump: ['¡Salta!', 'Jump'] };

export const COLORS = { red: ['#e2483d', 'rojo'], blue: ['#2f7fe8', 'azul'], yellow: ['#ffd02e', 'amarillo'], green: ['#2fae5f', 'verde'], orange: ['#ff8a2a', 'anaranjado'], purple: ['#8a55d8', 'morado'], pink: ['#ff7ab0', 'rosado'], black: ['#20242e', 'negro'] };
export const MIXES = [['red', 'yellow', 'orange'], ['blue', 'yellow', 'green'], ['red', 'blue', 'purple']];
export const NUMBERS = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'];
export const NUMBERS_EN = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const SHAPES = { circle: '<circle cx="50" cy="50" r="38"/>', square: '<path d="M15 15H85V85H15Z"/>', triangle: '<path d="M50 12 90 84H10Z"/>', star: '<path d="M50 8 62 38 94 40 69 60 78 92 50 74 22 92 31 60 6 40 38 38Z"/>', heart: '<path d="M50 88C10 58 8 36 18 24 30 10 46 18 50 32 54 18 70 10 82 24 92 36 90 58 50 88Z"/>', diamond: '<path d="M50 8 84 50 50 92 16 50Z"/>' };

// English name, Spanish name.
export const ANIMAL_WORDS = {
  kangaroo: ['kangaroo', 'el canguro'], koala: ['koala', 'el koala'], penguin: ['penguin', 'el pingüino'], seal: ['seal', 'la foca'], whale: ['whale', 'la ballena'], flamingo: ['flamingo', 'el flamenco'], condor: ['condor', 'el cóndor'],
  polarbear: ['polar bear', 'el oso polar'], reindeer: ['reindeer', 'el reno'], pigeon: ['pigeon', 'la paloma'], squirrel: ['squirrel', 'la ardilla'], camel: ['camel', 'el camello'], donkey: ['donkey', 'el burro'], dolphin: ['dolphin', 'el delfín'], turtle: ['turtle', 'la tortuga'],
  monkey: ['monkey', 'el mono'], boa: ['snake', 'la serpiente'], sloth: ['sloth', 'el perezoso'], macaw: ['macaw', 'el guacamayo'], riverdolphin: ['pink dolphin', 'el delfín rosado'],
  ibex: ['ibex', 'el íbice'], marmot: ['marmot', 'la marmota'], eagle: ['eagle', 'el águila'], snowhare: ['hare', 'la liebre'], stbernard: ['dog', 'el perro'],
};
export const ask = {
  mix: (a, b) => `What do ${a} and ${b} make?`, made: (a, b, c) => `${a} and ${b} make ${c}!`, shape: (s) => `Find the ${s}!`, letter: (k) => `What letter does ${ANIMAL_WORDS[k][0]} start with?`,
  where: (es) => `¿Dónde está ${es}?`, means: (en) => `That means ${en}!`,
};

// [text, language] for every line, used by the voice recorder.
export function allLines(COUNTRIES) {
  const out = new Map(), en = (t) => out.set(t, 'en'), es = (t) => out.set(t, 'es');
  Object.values(SAY).flat().forEach(en); Object.values(MOVES).forEach(en); Object.values(MOVES_ES).forEach(([a, b]) => { es(a); en(ask.means(b)); });
  for (const c of Object.values(COUNTRIES)) { en(c.name); en(c.hello); en(`You got the ${c.name} stamp!`); c.animals.forEach((a) => en(`${a.name}! ${a.fact}`)); }
  for (const [k, [, s]] of Object.entries(COLORS)) { es(ask.where(`el ${s}`)); en(ask.means(k)); }
  NUMBERS.slice(1).forEach((s, i) => { es(ask.where(`el ${s}`)); en(ask.means(NUMBERS_EN[i + 1])); });
  for (const [k, [e, s]] of Object.entries(ANIMAL_WORDS)) { es(ask.where(s)); en(ask.means(e)); en(ask.letter(k)); }
  MIXES.forEach(([a, b, c]) => { en(ask.mix(a, b)); en(ask.made(a, b, c)); }); Object.keys(SHAPES).forEach((s) => en(ask.shape(s)));
  return [...out];
}
