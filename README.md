# Flap Around the World

A projector game for 1 to 4 players. The camera watches your body and your arms are the wings.

**Play it now: https://flap-around-the-world.vercel.app** (Chrome on a computer with a camera, or a phone or tablet)

## Play on your own computer

1. Plug in the camera and the projector.
2. Double-click **Play.command**. It opens the game in Chrome. Keep the small text window open while you play.
3. Click **Turn on camera** and allow it. Pick your camera if it guessed wrong.
4. Click **Start**, press **F** for full screen, and have everyone stand 8 to 10 feet back.

It needs the internet when it opens, to load the 3D and body-tracking code. Camera pictures are never saved or sent anywhere.

| Move | What it does |
|---|---|
| Stand up tall | Fly at the very top |
| Bend your knees | Fly lower. The lower you bend, the lower you fly. Hold it, and you stay at that height |
| Tilt your arms | Turn |
| Jump, or flap | A little hop above the top |
| On foot | You run by yourself. Lean or step sideways to steer |
| Jump, on foot | Hop over things, and take off again |
| Under the sea | You swim by yourself. Stand tall for up, bend down for down |
| Arms out, on a wave | Surf. Lean to steer |
| Arms out, on a snowboard | Lean to carve. Bend down to go faster and slide under things. Ramps launch you by themselves |
| Point and hold still | Choose something. On the map, the tallest player picks |

**Who is playing:** each player points at their own name. That sets their color, and coins and tunnel records are saved under it. If someone does not choose, the game fills them in after about 14 seconds.

**Coins:** coins with your color on the rim are yours; nobody else can take them. Crashing drops up to 5, and they pop out so you can see them go.

**Mini games:** three locks on the treasure chest at the end of a trip, or **Games** on the map for six in a row. The question is asked first, then it counts 4, 3, 2, 1. Hold an arm out to the left, up, or out to the right to pick; whatever you point at when it reaches zero is your answer. If nobody picks, it asks again. Everyone on the right answer gets 5 coins, and the first one there gets 3 more.

**Seats:** players line up on the screen from left to right, the way they stand on camera. They are lined up again at the start of each trip.

**Raise your hand:** after everyone picks a name, the game calls each person ("Robin, raise your hand!") and shows the camera view. When the hand goes up, that person turns green. It asks again before the next trip or mini games if there was a solo round, because people move around.

**Tunnels:** a cave with rock pillars to fly around: left, right, over and under. One player at a time, three hearts, each chasing their own record. The game calls the name, the flyer raises a hand, and everybody else can sit down in the picture. If the flyer walks off, the flight waits. It comes after the chest, or pick **Tunnels** on the map.

**Race:** Rainbow Race is a road of light through the stars, for everybody at once. It lasts about a minute and a half. Fly through the blue rings for a burst of speed; every coin (up to 20) makes you a tiny bit faster. The badges on the right show who is 1st, 2nd, 3rd and 4th, and the leader wears a crown. Whoever is behind gets longer bursts and is never left far back. Nobody can fall off or be knocked out: the sleepy moons only slow you for a moment. At the end everyone gets a step on the podium and coins for their place. One player races two friendly computer flyers. Pick **Race** on the map.

**View:** on the first screen, **View** sets how much the camera moves while you fly.

| View | What the camera does |
|---|---|
| Steady | Stays level behind the players, as it always did. |
| Swoopy | Tilts a little into turns, drops low when everyone skims the ground, opens wide on a burst of speed, and goes slow for a blink at take-off and under an arch. |
| Extra swoopy | The same, stronger. |

**Speed** changes it too: Gentle is the calmest. If anyone feels queasy, choose Steady. A computer set to reduce motion starts on Steady.

Grown-up keys: **F** full screen, **P** pause, **Esc** back. Arrow keys and space can always take over for player 1.

## On a phone

Prop it up facing you, turned sideways, and step back until it sees you from head to knees. The round button in the corner fills the whole screen. If an iPhone will not allow that, tap **Share**, then **Add to Home Screen**, and open **Flap** from there: it opens with no bars.

## Camera

- Best spot: just under or beside the picture on the wall, facing the players, about waist to chest high.
- It can also go behind the players. Choose **Behind you** on the first screen.
- DJI Pocket 3: connect by USB-C and choose webcam on its screen. Turn off subject tracking so the camera holds still.
- Intel RealSense D415: choose the one with **RGB** in its name. The depth feed is not used by this game.
- Keep the room light on. Trackers cannot see kids in the dark.

## On another computer

Copy this whole folder over. It needs Chrome, and macOS 13 or later on a Mac. The first time, right-click **Play.command** and choose Open.
Older laptops start with a simpler picture and lighter body tracking by themselves, and any computer that struggles steps down as it goes.

**If it is still slow:** on the first screen, set **Picture** to Fast. Plug the laptop in, close other tabs, and check that graphics acceleration is on in Chrome (Settings, then System). **Pretty** always uses the best picture; **Automatic** decides for you.

## A better voice

The game uses the computer's own voice until you record one with ElevenLabs. It is about 5,900 characters, done once, and then works without the key.

1. See your voices: `ELEVENLABS_API_KEY=your-key node tools/make-voices.mjs --list`
2. Try five lines: `ELEVENLABS_API_KEY=your-key node tools/make-voices.mjs --voice ID --limit 5`
3. Run it again without `--limit` for the rest.

Players' names are not sent unless you add `--names`; without it the computer voice says them. To change voices, delete the `voice` folder and record again.

## Change things

- `js/profiles.js`: the players' names and colors. Everyone can see these. To use your own names on your computer only, copy the list into a new file, `js/family.js`, and start it with `export const FAMILY = [`. Git ignores that file.
- `js/puzzles.js`: the mini games. `js/words.js`: everything that is said, and the Spanish words.
- `js/pilot.js`: spots the raised hand, and follows that person through the cave.
- `js/bonus.js`: the solo cave. Their own, gentler camera moves are in `place`.
- `js/race-rules.js`: the race's numbers: speed, length, how strong a ring is, how far apart players can get, the bends and drops of the road, and what is on it. `js/race.js` draws it all.
- `js/countries.js`: places, colors, grass, color grading (`mood`), animals, and facts. Copy a block to add a country. A leg can have `soil` (`'dunes'`, `'cracked'` or `'lava'`). A country can have `city: true` for a skyline of towers on the horizon, `ridge` (any number) for a different line of far mountains, and `clouds` (0 to 1, normally 0.4) for how dark the cloud shadows are.
- `js/flight.js`: how fast you follow your body up and down, and how high a jump hops.
- `js/rooftops.js`: New York's roofs, vents, cranes and skyscraper. What is on each roof is in `planRoofs` in `js/world.js`. `js/plunge.js` works out where the gaps are and the line of the dive.
- `js/places.js`: New York's streets and buildings, the bridge, and Hawaii's cliffs. The photographs on them are in `art/`.
- `js/amazon.js`: the Amazon rainforest: the trees, the river, the great waterfall, and all the animals along the way. Who is where is in `amazonLife`.
- `js/world.js`: the trip itself. The camera moves are in `placeCamera` (chase, lag, low skim, banking, wide view), and the slow motion in `slowmo`, `warp` and `launch`. Their limits are written beside them.
- `js/slope.js`: the Swiss mountain as numbers: how it falls, the ramps, the half-pipe, the ice cave, and where the trees, logs, gates and coins go. `RAMPS` holds the jumps. A country with `slope: true` uses it, and its legs can be `board` legs.
- `js/alps.js`: what stands on that mountain, its animals, the view, the evening light (`dusk` in `js/countries.js`), and how a snowboard is ridden.
- `js/surfaces.js`: what things are made of. `KINDS` sets how rough, bumpy, glowing or metallic each material is. It also draws cloud shadows, the light that dances under the sea, sand ripples, mud cracks, bare rock and snow drifts.
- `js/film.js`: glow, sunbeams, speed blur and color grading. `js/water.js`: the sea, with its reflections and cloud shadows. `js/sky.js`: sky, sun, far mountains and the city skyline.
- `js/gestures.js`: how big a flap, tilt or jump has to be, and how far down the lowest bend is (`bendFull`). The numbers are at the top.
- `node --test test/*.test.mjs` checks the movement rules (how bodies are read). It does not check the camera moves.
- Add `?sim=2` to the address to watch two pretend players. Add `&game=pop,esColor` to choose which mini games **Games** plays.
- `js/power.js`: decides how strong a computer is, and which body tracker suits it. Add `?power=weak` to see what an older laptop gets.
- Add `?look=0` (best) to `?look=5` (fastest) to start with a picture quality. It still steps down if the computer is slow.
- Add `?moves=0` (still) to `?moves=1.5` (most) to set the camera moves for one visit. While it is in the address, the **View** buttons do nothing.

## Help build it

Ideas, bug reports and new countries are welcome.

1. Fork this repository and clone your copy. There is nothing to install except [Node](https://nodejs.org) 20 or later.
2. Run `node server.mjs` and open http://localhost:4321.
3. No camera? Choose **Try it with the keyboard**, or open http://localhost:4321/?sim=2 to watch two pretend players.
4. Make your change, run `node --test test/*.test.mjs`, and open a pull request that says what changed and how you tried it.

Good to know before you start: players can be as young as 4 and may not read yet, so say instructions out loud and keep words on the screen small. Nobody should be able to lose. Please leave real people's names, photos and API keys out of the code.
