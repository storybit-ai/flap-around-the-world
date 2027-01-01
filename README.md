# Flap Around the World

A projector game for 1 to 4 players. The camera watches your body and your arms are the wings.

**Play it now: https://flap-around-the-world.vercel.app** (Chrome on a computer with a camera, or a phone or tablet)

## Play on your own computer

1. Plug in the camera and the projector.
2. Double-click **Play.command**. It opens the game in Chrome. Keep the small text window open while you play.
3. Click **Turn on camera** and allow it. Pick your camera if it guessed wrong.
4. Click **Start**, press **F** for full screen, and have everyone stand 8 to 10 feet back.

It needs the internet when it opens, to load the 3D and body-tracking code. Camera pictures are never saved, and they stay on your computer, unless you let a friend in (see below).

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

## Play with a friend in another house

1. On the first screen, choose **Play with a friend**, then **Invite a friend**. On the map, it is the button in the corner.
2. Send the link, or tell them the code: six letters and numbers. They open it on a phone or a computer, type their name, and choose **Join**.
3. Their name comes up on your screen. Choose **Let them in**.

Now both houses are at the same map. They take turns choosing, and fly, race and play the mini games in the same world, up to four flyers in all. Your friend's live picture is in the corner, and you can hear each other. Touch the picture to make it bigger and to find the buttons for your microphone, your camera, and hanging up.

- It works from the website and from the copy on your own computer. Either way, the two houses find each other on the website.
- To talk, a computer needs a microphone. A Mac mini has none of its own, and not every camera brings one. The invitation says so if the game cannot find one; any headset or USB microphone will do, and it turns on as soon as you plug it in.
- What you switch off stays off, also when you load the page again or the next friend comes.
- If the line breaks, or a phone goes to sleep, it mends itself. Meanwhile everybody can keep playing.
- If the link opens inside another app and the camera does not work there, open it in Safari or Chrome.
- If the two houses cannot connect, put both on Wi-Fi. Some networks, mostly cell data, do not let two homes talk directly.
- Two screens in one house? Then both microphones start switched off, because they would squeal.
- The tunnels are only for one house at a time, because everybody else would have to wait.

**Who can see you:** nobody, until somebody in your house chooses **Let them in**. After that, your picture, your voice and the players' names go straight to that one friend, locked, and nothing is recorded. The website only introduces the two houses: it passes on their internet addresses, and forgets a room as soon as you close it, or ten minutes after you just leave. It never gets a picture, a sound or a name. As in any direct call, the two devices know each other's internet address, so only share the code with somebody you know.

**For cell data too (optional):** a relay can carry the connection when a direct one is not possible. Make a TURN key at Cloudflare, and give its two values to Vercel as `TURN_KEY_ID` and `TURN_KEY_SECRET`. What goes through it stays locked. The game gives it out at most 40 times a day to one address, and 400 times in all, but set a usage alert at Cloudflare as well.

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
- `js/together.js`: playing with a friend: the invitation, the door, their picture, and taking turns. `js/link.js` is the line between two houses, and `js/tandem.js` keeps the two worlds in step. `js/room-rules.js` holds what both must agree on, and checks everything a friend's game sends. `api/room.mjs` introduces the houses to each other; it runs on Vercel, and `server.mjs` runs the same code at home.
- `js/gestures.js`: how big a flap, tilt or jump has to be, and how far down the lowest bend is (`bendFull`). The numbers are at the top.
- `node --test test/*.test.mjs` checks the movement rules (how bodies are read). It does not check the camera moves.
- Add `?sim=2` to the address to watch two pretend players. Add `&game=pop,esColor` to choose which mini games **Games** plays.
- Open `/test/two-homes.html` on your own computer to see two houses side by side, with pretend players and cameras. Add `?rooms=here` to the game's address to let houses meet on your own computer, and not on the website.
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
