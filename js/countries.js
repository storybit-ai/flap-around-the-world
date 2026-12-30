// The places you can visit. To add a country, copy one block and change it.
//
// Each trip is a list of legs. A leg is 'fly', 'run', 'swim' or 'surf' (or 'board', see `slope`). The last leg should be 'fly'.
// `ground` is 'land', 'sea' (water under the flight path) or 'deep' (the sea floor, for swimming).
// `soil` is optional: 'dunes' for rippled sand, 'cracked' for patches of dried mud, 'lava' for a cooled flow down the middle. Beaches ripple by themselves.
// A country can have `city: true` for a skyline of towers on the horizon instead of mountains, `ridge` (any number) to reshuffle
// the far mountains, and `clouds` (0 to 1; 0.4 if left out) for how dark the shadows of passing clouds are.
// `flat` legs are city streets. `open` legs have the sea on the right (1) or on both sides (2). `scenes` are streets and cliffs laid along a leg
// (see places.js), and `horizon` is a photograph for the far distance. After a 'swim' leg is reached, everyone dives in by themselves.
// `sights` are one-off giants like volcanoes (`at` along the leg, `x` to the side). `burn` is where a leg turns to black lava rock.
// A country with `slope` goes down a mountain, and its 'board' legs are ridden on snowboards. Everything along it is planned in slope.js. `dusk` turns the light golden along the way.
// A 'run' leg with `roofs` goes from building to building that many meters up, and a 'fly' leg after it with `plunge` dives down the last one.
// Legs that are `high` that many meters up have the ground lifted under them; a 'fly' leg after them with `plunge` goes over the edge of a waterfall.
// `fresh` is for rivers instead of the sea, and `relief` is a shape of land of its own (see amazon.js).
// `landmarks` are big one-off sights. Animals: `leg` is which part of the trip (the first is 0), `at` is how far through it (0 to 1).
// `grass` is [root color, tip color, how much, how tall]. `mood` is the color grading: tints for shadows and
// highlights, how strong the colors are, and how much contrast. `caps` puts snow on the far mountains.
// `badge` is the animal on the menu tag and passport stamp.
// Facts are read aloud, so keep them short enough for a 5-year-old.

export const COUNTRIES = {
  australia: {
    name: 'Australia', badge: 'kangaroo', hello: "G'day! Welcome to Australia!", lat: -25, lon: 134, accent: '#e8622c',
    sky: { top: '#2f9be0', low: '#ffdca6', sun: '#fff2c4' }, water: '#1fbfc6', peaks: '#c9694a', sand: '#f3cf94', mood: { shade: [1.03, 0.98, 1.0], shine: [1.04, 1.0, 0.94], color: 1.1, contrast: 0.45 },
    tune: { bpm: 112, root: 57, scale: [0, 2, 4, 7, 9] }, hurdle: 'log',
    legs: [
      { type: 'fly', len: 430, ground: 'land', soil: 'cracked', pillar: 'outback', colors: ['#e27a42', '#c9552f', '#d96a3a'], hills: 9, grass: ['#b98a3a', '#f0cf7a', 0.35, 0.8], props: { redrock: 3, termite: 2, bush: 4, gumtree: 1 } },
      { type: 'run', len: 330, ground: 'land', pillar: 'outback', colors: ['#dcbf62', '#8fae55', '#a9b85a'], hills: 6, grass: ['#7d9440', '#e6d678', 1, 1], props: { gumtree: 6, bush: 4, termite: 1 } },
      { type: 'fly', len: 430, ground: 'sea', pillar: 'reef', colors: ['#f7e2ae', '#79b862', '#9ac46a'], hills: 7, grass: ['#5d9a48', '#b5d873', 0.6, 0.8], props: { island: 2, coral: 4, sailboat: 1 } },
    ],
    animals: [
      { kind: 'kangaroo', name: 'Kangaroo', leg: 0, at: 0.42, x: 8, fact: 'A red kangaroo can jump twenty-five feet in one giant hop!' },
      { kind: 'koala', name: 'Koala', leg: 1, at: 0.28, x: -9, fact: 'Koalas are very sleepy. They nap for most of the day!' },
      { kind: 'emu', name: 'Emu', leg: 1, at: 0.68, x: 7.5, beside: true, fact: 'Emus are birds that cannot fly. But wow, they can run fast!' },
      { kind: 'cockatoo', name: 'Cockatoo', leg: 2, at: 0.4, x: 4, y: 7, beside: true, fact: 'Some cockatoos love to dance to music!' },
    ],
  },
  antarctica: {
    name: 'Antarctica', badge: 'penguin', hello: 'Brrr! Welcome to Antarctica!', lat: -78, lon: 20, accent: '#2a7fd0',
    sky: { top: '#3d86dc', low: '#ffdbe0', sun: '#ffeede' }, water: '#2468b4', peaks: '#7fa3cc', snow: true, caps: true, sand: '#dcefff', mood: { shade: [0.94, 0.99, 1.07], shine: [1.02, 1.0, 1.0], color: 1.12, contrast: 0.45 },
    tune: { bpm: 96, root: 60, scale: [0, 2, 4, 7, 11] }, hurdle: 'ice',
    legs: [
      { type: 'fly', len: 430, ground: 'sea', pillar: 'ice', colors: ['#f4fbff', '#dcefff', '#c5e2f8'], hills: 8, props: { iceberg: 4, floe: 5 } },
      { type: 'run', len: 330, ground: 'land', pillar: 'ice', colors: ['#ffffff', '#d5eafb', '#eaf5ff'], hills: 7, props: { snowmound: 5, icespike: 2, flag: 1 } },
      { type: 'fly', len: 430, ground: 'land', pillar: 'peaks', colors: ['#f2f9ff', '#a9cdec', '#d6eafa'], hills: 17, props: { icespike: 5, snowmound: 3 } },
    ],
    animals: [
      { kind: 'whale', name: 'Blue whale', leg: 0, at: 0.45, x: 13, fact: 'The blue whale is the biggest animal that has ever lived. Even bigger than dinosaurs!' },
      { kind: 'penguin', name: 'Emperor penguin', leg: 1, at: 0.28, x: -7.5, fact: 'Emperor penguin dads keep the egg warm on top of their feet!' },
      { kind: 'seal', name: 'Weddell seal', leg: 1, at: 0.7, x: 7.5, fact: 'A Weddell seal can hold its breath for about an hour!' },
      { kind: 'albatross', name: 'Albatross', leg: 2, at: 0.4, x: 4.5, y: 8, beside: true, fact: 'The wandering albatross has the longest wings of any bird. Stretch your arms out like one!' },
    ],
  },
  chile: {
    name: 'Chile', badge: 'flamingo', hello: '¡Hola! Welcome to Chile!', lat: -36, lon: -71, accent: '#7a4fc0',
    sky: { top: '#3f78d8', low: '#d4eefb', sun: '#fff6d8' }, water: '#22b3b8', peaks: '#7d78a8', caps: true, sand: '#e6d3a4', mood: { shade: [0.97, 1.0, 1.05], shine: [1.03, 1.01, 0.96], color: 1.12, contrast: 0.45 },
    tune: { bpm: 120, root: 55, scale: [0, 3, 5, 7, 10] }, hurdle: 'stone',
    legs: [
      { type: 'fly', len: 430, ground: 'sea', pillar: 'granite', colors: ['#e2c763', '#8f9f58', '#b9b35c'], hills: 13, grass: ['#8a8c3e', '#ecd06c', 0.8, 1], props: { tower: 3, lenga: 4, tussock: 3 } },
      { type: 'run', len: 330, ground: 'land', pillar: 'granite', colors: ['#eccb62', '#c79a48', '#dab552'], hills: 7, grass: ['#b98a34', '#ffe08a', 1, 1.1], props: { tussock: 7, lenga: 4 } },
      { type: 'fly', len: 430, ground: 'land', soil: 'cracked', pillar: 'desert', colors: ['#f0b48c', '#c9765a', '#e09a72'], hills: 11, grass: ['#a8763e', '#ecc583', 0.12, 0.7], props: { cactus: 4, saltrock: 4, volcano: 0.5 } },
    ],
    animals: [
      { kind: 'condor', name: 'Andean condor', leg: 0, at: 0.42, x: 4.5, y: 8.5, beside: true, fact: 'A condor can glide for hours without flapping its wings!' },
      { kind: 'guanaco', name: 'Guanaco', leg: 1, at: 0.28, x: -7.5, beside: true, fact: 'The guanaco is a wild cousin of the llama!' },
      { kind: 'pudu', name: 'Pudu', leg: 1, at: 0.7, x: 7, fact: 'The pudu is one of the tiniest deer in the whole world!' },
      { kind: 'flamingo', name: 'Flamingo', leg: 2, at: 0.42, x: -7, fact: 'Flamingos turn pink because of the food they eat!' },
    ],
  },
  northpole: {
    name: 'North Pole', badge: 'polarbear', hello: "Ho ho ho! Welcome to the North Pole!", lat: 86, lon: -40, accent: '#c8322c', ridge: 17,
    sky: { top: '#27428c', low: '#ffc9d6', sun: '#fff0dc' }, water: '#2f78b8', peaks: '#6f8fc4', snow: true, caps: true, sand: '#dcefff', mood: { shade: [0.95, 0.98, 1.08], shine: [1.04, 1.0, 0.98], color: 1.14, contrast: 0.42 },
    tune: { bpm: 126, root: 60, scale: [0, 2, 4, 5, 7] }, hurdle: 'gift',
    legs: [
      { type: 'fly', len: 400, ground: 'sea', pillar: 'ice', colors: ['#f6fbff', '#dcecff', '#cfe4f8'], hills: 7, props: { iceberg: 3, floe: 6 } },
      { type: 'run', len: 340, ground: 'land', pillar: 'candy', colors: ['#ffffff', '#dcecfb', '#f0f7ff'], hills: 5, props: { xmastree: 3, pine: 5, candycane: 4, gifts: 3, snowman: 2 } },
      { type: 'fly', len: 420, ground: 'land', pillar: 'candy', colors: ['#f4faff', '#b9d6f0', '#dcebfa'], hills: 13, props: { pine: 9, xmastree: 2, snowmound: 3 } },
    ],
    landmarks: [{ name: 'workshop', leg: 1, at: 0.42, x: -17, turn: 1.1 }, { name: 'workshop', leg: 1, at: 0.78, x: 18, turn: -1.1 }],
    animals: [
      { kind: 'santa', name: 'Santa', leg: 1, at: 0.14, x: 8, fact: 'Look, Santa is ice fishing! Even Santa needs a day off!' },
      { kind: 'polarbear', name: 'Polar bear', leg: 1, at: 0.5, x: -8, fact: 'A polar bear is white on the outside, but its skin is black!' },
      { kind: 'reindeer', name: 'Reindeer', leg: 2, at: 0.25, x: 5, y: 5.5, beside: true, fact: 'Reindeer are great swimmers. This one can fly!' },
      { kind: 'yeti', name: 'Yeti', leg: 2, at: 0.72, x: -9, fact: 'The yeti is a make-believe snow giant. This one just wants to wave hello!' },
    ],
  },
  newyork: {
    name: 'New York', badge: 'liberty', hello: 'Welcome to New York City!', lat: 41, lon: -74, accent: '#2f6fb0',
    sky: { top: '#4a7fd0', low: '#ffd2a0', sun: '#fff0c8' }, water: '#2f7f9e', deep: '#1f6f78', peaks: '#7f8fb8', city: true, sand: '#b9ad95', mood: { shade: [0.98, 0.99, 1.05], shine: [1.05, 1.0, 0.93], color: 1.1, contrast: 0.42 },
    tune: { bpm: 124, root: 58, scale: [0, 3, 5, 7, 10] },
    horizon: { name: 'skyline', haze: 0.22, tall: 62 },
    legs: [
      // Start on a roof, 100 meters up, and jump from building to building. (`roofs` is how high.)
      { type: 'run', len: 440, ground: 'land', flat: true, roofs: 100, pillar: 'city', colors: ['#8b8f96', '#8d94a3', '#8b8f96'], hills: 0, scenes: [{ name: 'heights', from: -0.2 }], sights: [{ name: 'empire', at: 0.6, x: -62 }] },
      // Off the edge, down the face of the skyscraper, and up again along the avenue. (`plunge`)
      { type: 'fly', len: 500, ground: 'land', flat: true, plunge: true, pillar: 'city', colors: ['#8b8f96', '#8d94a3', '#8b8f96'], hills: 0, scenes: [{ name: 'avenue' }] },
      // Out over the harbor.
      { type: 'fly', len: 420, ground: 'sea', open: 2, pillar: 'city', colors: ['#9fb27a', '#8a93a3', '#a3a9b5'], hills: 0, props: { tugboat: 0.8, sailboat: 1.5 }, scenes: [{ name: 'bank', from: 0.06, to: 0.45 }] },
    ],
    landmarks: [{ name: 'brooklyn', leg: 2, at: 0.3, x: 0 }],
    animals: [
      { kind: 'squirrel', name: 'Squirrel', leg: 0, at: 0.3, x: -6.6, fact: 'Squirrels hide nuts, and forget some. The lost nuts can grow into trees!' },
      { kind: 'falcon', name: 'Peregrine falcon', leg: 1, at: 0.36, x: 4, y: 7, beside: true, fact: 'Falcons build nests on skyscrapers. They dive faster than a race car!' },
      { kind: 'seal', name: 'Harbor seal', leg: 2, at: 0.42, x: -7.5, fact: 'Harbor seals really do visit New York City in the winter!' },
      { kind: 'liberty', name: 'Statue of Liberty', leg: 2, at: 0.66, x: 15, size: 1.7, fact: 'The Statue of Liberty was a present from France. She came in a giant puzzle of three hundred fifty pieces!' },
    ],
  },
  egypt: {
    name: 'Egypt', badge: 'camel', hello: 'Welcome to Egypt! Look at the pyramids!', lat: 27, lon: 32, accent: '#c4812a', ridge: 13,
    sky: { top: '#3f97dc', low: '#ffe3ae', sun: '#fff3c0' }, water: '#17a5c4', deep: '#1590bd', peaks: '#c9955a', sand: '#f3dfae', mood: { shade: [1.02, 0.99, 1.0], shine: [1.04, 1.01, 0.93], color: 1.1, contrast: 0.42 },
    tune: { bpm: 108, root: 57, scale: [0, 1, 4, 5, 7] }, hurdle: 'block',
    legs: [
      { type: 'fly', len: 380, ground: 'land', soil: 'dunes', pillar: 'sandstone', colors: ['#ecc87e', '#d9a95c', '#e3ba6c'], hills: 7, grass: ['#a8843e', '#ecd08a', 0.12, 0.7], props: { pyramid: 2.4, palm: 4, stall: 3 } },
      { type: 'swim', len: 280, ground: 'deep', pillar: 'coralrock', colors: ['#efdca0', '#d9bf82', '#e6cf90'], hills: 1.5, props: { kelp: 6 }, drift: { fish: 18, school: 8, jelly: 4, manta: 2, seahorse: 5 }, scenes: [{ name: 'reef' }], sights: [{ name: 'reefarch', at: 0.35 }, { name: 'reefarch', at: 0.75 }] },
      { type: 'run', len: 340, ground: 'land', soil: 'dunes', pillar: 'petra', colors: ['#e0a274', '#b8553c', '#cf7f58'], hills: 10, props: { petrarock: 12, palm: 1, stall: 2 } },
      { type: 'fly', len: 360, ground: 'land', soil: 'cracked', pillar: 'petra', colors: ['#dc9868', '#b8553c', '#cf7f58'], hills: 14, props: { petrarock: 10, palm: 2 } },
    ],
    landmarks: [{ name: 'treasury', leg: 2, at: 0.62, x: -19, turn: 0.9 }],
    animals: [
      { kind: 'camel', name: 'Camel', leg: 0, at: 0.4, x: 8, fact: 'A camel keeps fat in its hump, like a lunch box!' },
      { kind: 'dolphin', name: 'Dolphin', leg: 1, at: 0.22, x: 5, y: 5, beside: true, fact: 'Dolphins sleep with half their brain awake!' },
      { kind: 'whaleshark', name: 'Whale shark', leg: 1, at: 0.72, x: -8, y: 5, fact: 'The whale shark is the biggest fish in the sea. It only eats tiny food!' },
      { kind: 'donkey', name: 'Donkey', leg: 2, at: 0.4, x: 7, beside: true, fact: 'We ran all the way to Petra, in Jordan! Donkeys climb the steps here. Their big ears help them stay cool!' },
    ],
  },
  hawaii: {
    name: 'Hawaii', badge: 'turtle', hello: 'Aloha! Welcome to Hawaii!', lat: 20, lon: -156, accent: '#12936a',
    sky: { top: '#2a8fe0', low: '#ffd6c0', sun: '#fff2cc' }, water: '#14b4c4', peaks: '#4f8a70', sand: '#f3dca6', mood: { shade: [0.97, 1.02, 1.02], shine: [1.04, 1.0, 0.95], color: 1.14, contrast: 0.42 },
    tune: { bpm: 100, root: 60, scale: [0, 2, 4, 7, 9] }, hurdle: 'lavaflow',
    horizon: { name: 'napali', haze: 0.3, tall: 74 },
    legs: [
      // A green valley with waterfalls down both walls, and the sea along the bottom of it.
      { type: 'fly', len: 400, ground: 'sea', pillar: 'basalt', colors: ['#ecd3a0', '#4fa05a', '#e2c890'], hills: 3, props: { sailboat: 0.7 }, scenes: [{ name: 'cliffs', left: 32, right: 32, pour: 2, from: -0.25, to: 1 }] },
      { type: 'surf', len: 250, ground: 'sea', open: 1, pillar: 'basalt', colors: ['#ecd3a0', '#4fa05a', '#e2c890'], hills: 3, props: { photopalm: 6, sailboat: 1.5 }, scenes: [{ name: 'cliffs', left: 44, pour: 1 }], sights: [{ name: 'volcano', at: 0.95, x: 128, ahead: 90, wide: 92, high: 80 }] },
      { type: 'swim', len: 300, ground: 'deep', pillar: 'coralrock', colors: ['#efdca0', '#d9bf82', '#e6cf90'], hills: 1.5, props: { kelp: 7 }, drift: { fish: 22, school: 11, jelly: 5, manta: 4, seahorse: 7 }, scenes: [{ name: 'reef' }], sights: [{ name: 'reefarch', at: 0.24 }, { name: 'wreck', at: 0.46, side: -1 }, { name: 'reefarch', at: 0.62 }, { name: 'reefarch', at: 0.86 }] },
      { type: 'run', len: 340, ground: 'land', open: 1, soil: 'dunes', pillar: 'basalt', colors: ['#ecd3a0', '#4fa05a', '#dcc48c'], hills: 4, grass: ['#3f8f44', '#a5d86a', 0.25, 0.9], props: { photopalm: 11, photojungle: 9, umbrella: 5 }, scenes: [{ name: 'cliffs', left: 38, pour: 1 }], sights: [{ name: 'volcano', at: 0.8, x: 135, ahead: 90, wide: 92, high: 80, turn: 2 }] },
      // The jungle valley again, and then it opens out: black rock, a river of lava, and volcanoes all around.
      { type: 'fly', len: 640, ground: 'land', burn: 0.5, pillar: 'basalt', colors: ['#6f9a4c', '#3f8f4e', '#4f8f46'], hills: 6, grass: ['#2f7f3a', '#9fdc62', 1, 1.1], props: { photojungle: 16, photopalm: 7, fern: 5 },
        scenes: [{ name: 'cliffs', left: 31, right: 31, pour: 2, to: 0.52 }, { name: 'lavariver', from: 0.5, to: 0.96 }],
        sights: [{ name: 'volcano', at: 0.72, x: -118, ahead: 70, wide: 88, high: 74, turn: 1 }, { name: 'volcano', at: 0.95, x: 125, ahead: 70, wide: 92, high: 80, turn: 3 }, { name: 'volcano', at: 1.27, x: 0, ahead: 130, wide: 120, high: 104, turn: 4 }] },
    ],
    landmarks: [{ name: 'rainbow', leg: 4, at: 0.22, x: 0 }],
    animals: [
      { kind: 'whale', name: 'Humpback whale', leg: 1, at: 0.62, x: -13, fact: 'Humpback whales swim to Hawaii every winter to have their babies!' },
      { kind: 'turtle', name: 'Sea turtle', leg: 2, at: 0.45, x: 6, y: 5, beside: true, fact: 'In Hawaii, a green sea turtle is called a honu!' },
      { kind: 'gecko', name: 'Gecko', leg: 3, at: 0.5, x: 6.5, fact: 'Geckos have sticky toes, so they can walk on the ceiling!' },
      { kind: 'nene', name: 'Nene goose', leg: 4, at: 0.28, x: 4.5, y: 7.5, beside: true, fact: 'The nene is a goose that lives only in Hawaii!' },
    ],
  },
  amazon: {
    name: 'Amazon', badge: 'macaw', hello: 'Welcome to the Amazon rainforest!', lat: -4, lon: -62, accent: '#1f8a4c', relief: 'amazon', fresh: true, clouds: 0.3, ridge: 23,
    sky: { top: '#3f9fd8', low: '#e6f0c6', sun: '#fff0b8' }, water: '#6d7a35', peaks: '#5f9468', sand: '#8a6f49', mood: { shade: [0.96, 1.03, 0.98], shine: [1.04, 1.01, 0.92], color: 1.12, contrast: 0.42 },
    tune: { bpm: 116, root: 57, scale: [0, 2, 3, 7, 9] }, hurdle: 'mosslog',
    legs: [
      // Everything up to the falls is 90 meters up. First between the giant trees, under a roof of leaves...
      { type: 'fly', len: 440, ground: 'land', high: 90, pillar: 'trunk', colors: ['#7d5f3a', '#4a7a36', '#5f7a3a'], hills: 5, grass: ['#2f6f2c', '#9ccf5a', 1, 1.1], scenes: [{ name: 'forest', from: -0.1 }] },
      // ...then down a path on foot...
      { type: 'run', len: 240, ground: 'land', high: 90, pillar: 'trunk', colors: ['#8a6a42', '#4a7a36', '#5f7a3a'], hills: 5, grass: ['#2f6f2c', '#9ccf5a', 1, 1.1], scenes: [{ name: 'forest' }] },
      // ...and out over the winding river, which runs to the edge of a waterfall.
      { type: 'fly', len: 520, ground: 'sea', high: 90, pillar: 'trunk', colors: ['#8a6f49', '#4a7a36', '#5f7a3a'], hills: 5, grass: ['#2f6f2c', '#9ccf5a', 1, 1.2], scenes: [{ name: 'banks' }] },
      // Over the edge, down the face of the falls, and on down the river below.
      { type: 'fly', len: 480, ground: 'sea', plunge: true, pillar: 'mossy', colors: ['#8a6f49', '#4a7a36', '#5f7a3a'], hills: 5, grass: ['#2f6f2c', '#9ccf5a', 1, 1.2], sights: [{ name: 'falls', at: 0, wide: 70 }], scenes: [{ name: 'banks', from: 0.03, to: 1.3 }, { name: 'cliffs', left: 44, right: 44, pour: 1, from: 0.03, to: 1.3 }] },
    ],
    animals: [
      { kind: 'boa', name: 'Emerald tree boa', leg: 0, at: 0.34, x: -11.4, y: 6.4, fact: 'Baby emerald tree boas are born red or orange. They turn green as they grow!' },
      { kind: 'sloth', name: 'Sloth', leg: 0, at: 0.76, x: 11.4, y: 7, fact: 'Sloths are so slow that tiny green plants grow in their fur!' },
      { kind: 'monkey', name: 'Spider monkey', leg: 1, at: 0.5, x: -9.2, y: 4, fact: "A spider monkey's tail is like an extra hand. It can hang from a tree by its tail!" },
      { kind: 'riverdolphin', name: 'River dolphin', leg: 2, at: 0.45, x: -8, beside: true, fact: 'Dolphins live in the Amazon River too, and some of them are pink!' },
      { kind: 'macaw', name: 'Scarlet macaw', leg: 3, at: 0.45, x: 4.5, y: 7.5, beside: true, fact: 'Macaws stay with the same partner for years, and fly side by side!' },
    ],
  },
  alps: {
    name: 'Swiss Alps', badge: 'ibex', hello: 'Grüezi! Welcome to the Swiss Alps!', lat: 46.5, lon: 8, accent: '#c62f3b', slope: true,
    sky: { top: '#2a72d4', low: '#d6e8fb', sun: '#fff0d2' }, water: '#4f8fc4', peaks: '#75809a', snow: true, clouds: 0.3, sand: '#f4f8ff', mood: { shade: [0.95, 0.98, 1.07], shine: [1.04, 1.0, 0.96], color: 1.14, contrast: 0.42 },
    // Golden evening light, coming on slowly from one part of the trip (`from`) to another (`to`).
    dusk: { from: 0.55, to: 0.86, top: '#5a6cc0', low: '#ffd2c2', sun: '#ffb870' },
    tune: { bpm: 118, root: 55, scale: [0, 2, 4, 7, 9] },
    legs: [
      // From the top station down the open slope, and over the first big ramp.
      { type: 'board', len: 470, ground: 'land', pillar: 'crag', colors: ['#f7faff', '#e4eefb', '#eff5fd'], hills: 0 },
      // Off the edge and across the valley.
      { type: 'fly', len: 350, ground: 'land', pillar: 'crag', colors: ['#f7faff', '#e4eefb', '#eff5fd'], hills: 0 },
      // Down through the forest: the half-pipe, the ice cave, and over the barn.
      { type: 'board', len: 590, ground: 'land', pillar: 'crag', colors: ['#f7faff', '#e4eefb', '#eff5fd'], hills: 0 },
      // The last ramp, and a long glide down to the village.
      { type: 'fly', len: 400, ground: 'land', pillar: 'crag', colors: ['#f7faff', '#e4eefb', '#eff5fd'], hills: 0 },
    ],
    animals: [
      { kind: 'marmot', name: 'Marmot', leg: 0, at: 0.38, x: 10.5, fact: 'Marmots sleep for about half the year! This one woke up to say hello.' },
      { kind: 'ibex', name: 'Ibex', leg: 0, at: 0.85, x: -11, fact: 'An ibex can climb walls that are almost straight up!' },
      { kind: 'eagle', name: 'Golden eagle', leg: 1, at: 0.42, x: 4.5, y: 8, beside: true, fact: 'Golden eagles have amazing eyes. They can spot a rabbit from two miles away!' },
      { kind: 'snowhare', name: 'Mountain hare', leg: 2, at: 0.17, x: 9.8, fact: 'A mountain hare changes its coat. It is brown in summer and white in winter!' },
      { kind: 'stbernard', name: 'Saint Bernard', leg: 2, at: 0.72, x: -7, beside: true, fact: 'Saint Bernard dogs used to find lost travelers in the snow, right here in the Alps!' },
    ],
  },
};
