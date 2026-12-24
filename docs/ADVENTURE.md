# Adventure: design plan

Three hubs, with seventeen, fourteen and fourteen golden hats. Any five hats open that hub's boss arena, which you can see from the moment you arrive. Hats can be taken in any order.

## Rules every hat follows

- One idea per hat, and no idea is used twice in the game.
- Each idea is shown somewhere safe, then tested, then twisted.
- From wherever a hat leaves you, another landmark is in view, and there is a quick way back to the middle.
- A fall costs a few seconds, not the whole climb.
- A hat that needs gear from a later boss is always one of the three secrets.
- Every wall meant for running along has boot marks on it, from where feet land to where they leave. The one wall that leads to a patch has none.
- A hat under a glass dome counts what you did, not where you are: one bulb per step, and the glass lifts when they're all lit. It closes the short cuts without a word of text.
- Everything stands on something. Routes over water have piers, routes over streets have buildings under them.
- Every hub is a place with a floor. The way down is somewhere you can stand, look up from and get back out of; only the deepest holes send you back.

**Free play is on for now:** `rules.free` in `src/sim/adventure.ts` opens every hub from the start and hands you the gear each hub expects. Set it to `false` to have each hub open the next.

Gear: the boots (rails and wall runs) come from the bull, the poncho (gliding and vents) from the train.

## Hub 1: The Golden Frontier

A town on a mesa in the bottom of a canyon. Every place is one hop off the main street, and the canyon floor runs all the way round underneath (`canyon.ts`, `hub1b.ts`).

```
                 Bull Ring (N, raised)
   Drone mast (NW)     |        Hill top (NE)
          \        [ gate ]        |  rolling road
 Windmill --  TOWN: tower, roofs, -- down the east side
 (W, canyon)    well, five stakes   |
                   spawn (S)      Road end (SE)
```

| Hat | Idea | Teach, test, twist |
|---|---|---|
| Top of the Tower | Climb | Crates, then ledges and a wall-jump shaft, then sweeping arms near the roof |
| Closing Time | Momentum against a clock | An untimed slope to get rolling, then the plate starts the clock: bends, posts and a leap before the door shuts |
| The Big Wheel | Timing a moving hook | One fixed ring over a net, two over the canyon, then ride a windmill blade over the top |
| Shoo, Fly | Bounces that grow with the chain | Three drones on solid ground, a crossing, then a spiral only a live chain can climb |
| Pound for Pound | Planning a route through town | All four houses in town have a smoking chimney. Pound every one before the clock runs out; the first one starts it, and any order works |
| *The Wishing Well* (secret) | Crawling | Four caves under the town, joined by three crawls. Scorpions in each, and the hat in the last |
| *Fallen Off a Wagon* (secret) | Ground pound | A shelf under the edge of the south yard, out of sight from above, with one cracked crate |
| *Spurs Required* (secret, needs boots) | Coming back | A rail runs off the tower to a hat you can see from the start |
| Cow Tipping | Ground pound on something that runs | Five cows and one very quick calf, each with a target on its back. Tip them all |
| Rolling Stone | Being chased | A red button at the top lets the boulder go. Fences down a steep cutting, and one pocket to dodge into |
| Jackalope | Cutting off a runner | It is faster than you. Heading it off tires it, and only a dive holds it |
| Under the Wire | Teaches the tumbleweed roll | A shutter drops, and only a roll gets under it |
| Learning the Ropes | Teaches the lasso | A ring over the canyon off the corner of the south yard, and a lone rock too far to jump to |
| Nobody Home | Teaches the dive | Dive through the boards |
| Tumbleweed Derby | Tumbleweed race | A corkscrew round a mast against a tumbleweed |
| High Dive | Steering a fall | Three hoops between a board and a pond |
| *Old Bones* (secret) | Never stopping | A backbone that drops behind you |

**Boss, the Bull.** Round ring, twelve wall sections, every other one packed with dynamite. The bull turns to follow you, paws the ground, then charges in a straight line. Stand so the line behind you meets dynamite, then get out of the way. Plain wall only stuns him for a moment, and so does hitting you. After one hit he charges twice in a row; after two, three times, and each crash sends out a ring you must jump.
Exit: a long rail out of the ring.

## Hub 2: Sunport

A railway plaza built out over a harbour, with the outlaw train waiting at the end of the line. Ramps lead down to a dockside and freight yard at the waterline (`hub2b.ts`).

| Hat | Idea | Teach, test, twist |
|---|---|---|
| Lane Change | Reading ahead at speed | One rail and one beam to jump, then three lanes with blocked stretches, then carts coming the other way. Three rings hang between the lanes; hop through them in order and the case at the end opens |
| Shutter Canyon | Rhythm on walls | One wall over a ledge, a zigzag of three, then walls whose shutters open and close |
| The Rustler | Pursuit | A thief rides the loop around the yard: catch up, and hop tracks after them each of the three times they dodge |
| High Water | Escape upward | Step on the plate in the glass tower and it floods: a zigzag of ledges, wall jumps up the middle, one last hop to the hat. The room plays side on, so left and right are all you need. The water waits for you to reach the first ledge, and if it catches you it puts you back on the last one |
| Beat the Spark | Everything in a row against a visible rival | A fuse burns across your path: rail, rings, drones, walls, roll, and a ground pound to stamp it out |
| *Tapped Out* (secret) | Breaking in | One water tank has a cracked lid. Ground pound it |
| *Updraft* (secret, needs poncho) | Rail into glide | Up a column of wind and along a rail that hangs in the air. The hat opens only for riding it |
| Man Overboard | Sinking footing | Five boats, far apart, and every one has to be touched in one go |
| Downhill Express | Tumbleweed race | Three hundred metres of flyover against a tumbleweed, with bollards |
| Handle With Care | Ground pound | One cracked crate in a yard of whole ones |
| Harbour Bells | Memory | Three notes, then four, then six, played with ground pounds |
| Heavy Lifting | Changing lifts | Containers on a crane that pass each other |
| *After Hours* (secret) | Dive | One lit window in the corner under the plaza. It breaks |
| *Storm Drain* (secret) | Reading a rhythm in a tunnel | Run between surges, wait in the alcoves |

**Boss, the Outlaw Train.** A race along three rails that never ends. The train pulls out, you're on the line behind it, and the track throws things up: barriers (change rail), low bars (jump), mint arrows (speed), and barrels lobbed onto whichever rail lights up red. Get within ten metres and the brass ring on the last cart lights up: lasso it and tear the cart off. Three carts, each with its own back end, then the engine is too light for the next bend. Crashing costs a heart and lets the train pull away; every cart gives one back.

The line has no end: rail positions come from a formula rather than a list of points (`src/sim/hubs/line.ts`), and only the track and eight blocks of town around you exist, moved ahead as you pass them (`src/view/race.ts`).
Exit: a vent opens, the poncho opens, and you drift away.

## Hub 3: The Lonesome Strip

A casino city at night inside a turning colony wheel, joined by wind. The Vulture owns all of it, and his face is on everything, so you know who the boss is long before you meet him. Below the plazas are streets, with shops, holes in the road and people's washing (`hub3b.ts`).

| Hat | Idea | Teach, test, twist |
|---|---|---|
| First Flight | Gliding | One vent over solid ground, a chain of vents, then a small moving target |
| Old Faithful | Waiting for the right moment | Vents around a giant roulette wheel blow in turn: be on the next one when it goes. Each one you ride wakes the next |
| The Long Drop | Going down | Fall through a shaft past burning floors that turn, hanging under the poncho until the hole comes round. The last two floors turn opposite ways |
| Feet Off the Floor | Planning in the air | Six stars, one flight, no landing |
| Storm Chaser | Riding something that moves | A twister full of stolen cash carries you. Stay in it on a straight run, get off and take the walls while it goes through a tower, then the rings and drones, then ride it under low wires |
| *Under the Table* (secret) | Trusting the wind | A plank off the south edge, a vent far below it, and a card table hung under the street |
| *Three Point Landing* (secret) | Reading the world | Three gold statues of the Vulture all point at the same chip |
| Triple Seven | Timing a pound | Three reels at three speeds, three buttons |
| Red and Black | The jump itself changes the world | Smaller cards that slide, swap colour each time you leave the ground, and drop if you wait |
| High Roller | Tumbleweed race, hard | Narrow, with trip wires to hop and a stretch with no kerbs |
| Loaded Dice | Balance | A die shivers, then rolls. Hop as it goes and land on the new face, five times |
| *Bird's Eye* (secret) | Looking down | The Vulture's painted eye has a light in it. Ground pound it |
| *Overheated* (secret) | Seeing what doesn't belong | One of the cars parked on the back streets has smoke pouring out of it. Ground pound it to bits |
| Neon Cowboy | Climbing something alive | Hand to belt to hand to hat brim, as he waves |

**Boss, the Vulture.** Sits on his throne over a poker table the size of a plaza until you land on it. Shoves you with gusts full of banknotes, then dives. From the second round he also drags a croupier's rake down a marked lane: jump it or step out. A missed dive leaves him upside down with the seat of his trousers in the air and opens a vent. Ride it, glide over him, ground pound the gold ring. After each hit more of the table falls away, and the rails and walls become the way to the vent.
Exit: the end.

## Patches

One cloth patch per hub, apart from the hats and much harder to reach. A found patch is sewn onto the hat for good. All six patches in the game are for New York clubs, drawn from scratch in their colours (`src/view/patches.ts`).

| Patch | Where |
|---|---|
| Bronx baseball (hub 1, windmill) | Ride a blade to the very top, leap onto the mill, and swing from the ring behind it to a rock nobody in town can see |
| Queens baseball (hub 2) | Off the loop line, along the outside of the tall shaft, then a wall jump up the gap behind it |
| Garden basketball (hub 3) | South from the top of the big wind to one lone chip, then down into the dark to a second |

Antlers Pearson gives out three more, for the back of the poncho: Broadway hockey, Big Blue football and Gang Green football.

## Golden prizes

- All three poncho patches: the poncho turns to gold.
- All 45 hats, all three hat patches and all three poncho patches: your own hat turns to gold. If the last thing found is a patch, the golden hat gets its own moment straight after.
- `golden()` in `src/ui/story.ts` decides both, so an old save with everything in it has them at once.

## People

Both start talking when you walk up. Jump, dive, lasso or a tap goes to the next line.

- **Antlers Pearson** (`src/sim/antlers.ts`), a deer in a trench coat, hides once in each hub: behind crates between the town cliff and the hill road, round the back of the containers under Sunport's old town, and in a back alley off the Strip. The clue is the jingling, which gets louder as you get near. What he says goes by how many times you've met, not by hub.
- **Alex Heffer** (`src/sim/heffer.ts`), a cow on a bucket with a laptop on his knees, sits by the way into every hub. In the three main hubs he first says he's busy finishing his shitty game. Then each visit is one riddle about one hat you haven't got, going round the list. Hats you lack the gear for come last. With every hat found, and Antlers not, the riddle is about Antlers.

## Films

A short wordless film plays the first time you reach a hub, and again from the pause menu. `src/view/film.ts` is the projector: a film is a function of time that puts everything where it should be, plus a list of camera cuts and a list of sound cues. `src/view/films.ts` holds the three scripts and their sets. Each set has a `Mood`: one hard light, very little fill, an edge light that always stands on the far side of the subject, haze, and shafts of light with dust in them. The last scene is shot in the hub itself, and the camera comes round behind the player to start. Jump, dive or the Skip button ends it.

| Film | What happens |
|---|---|
| Milk | He tells the bartender what he thinks of bulls, with a finger up either side of his hat. The bartender laughs. Then the bartender stops laughing |
| Noodles | Every passing train slides his supper down the bar to a walrus. He lassoes it back, and gets the walrus's toupee |
| Aces | Two aces against seven. Then the rest fall out of the Vulture's sleeves |

## How the hubs are drawn

Every hub is dressed without touching what you collide with. `HubKit.paint()` records what each block is made of, and each hub's own `Stage` in `src/view/` (`frontier.ts`, `sunport.ts`, `city.ts`) has one shader that paints it, plus a sky, a light and everything that is only scenery. The bosses are built and posed in `bull.ts`, `outlaw.ts` and `vulture.ts`. Shared brushes and pictures live in `paint.ts`, rocks in `crag.ts`. Signs are pictures: nothing in the world is announced in words.

`src/view/detail.ts` adds the small things: soft dark lines where walls meet floors, foam where anything meets the sea, frames on crates and containers, and each hub's litter (gravel, sage and horseshoes; rope, cans and weeds; cards, chips and bottles). It is all decoration, never solid. Litter is merged into 44 m squares and only drawn near the camera.

`src/view/dressing.ts` lists a second, larger layer: boulders, poppies and shrubs on the Frontier's cliffs; pots, gulls, window boxes and air conditioners in Sunport; hydrants, pigeons, crossings and ducts on the Strip. It is scattered from fixed dice, lines up with the painted windows, keeps off scuffed walls and the tramway, and none of it is solid.

`src/view/slice.ts` keeps shadows cheap: only the part of each large mesh that can reach the shadow box is drawn into the shadow map. If frames still run late, `steady()` in `src/main.ts` lowers the resolution a step.

## Boss rules

Three hearts, in boss fights only. One mistake costs one heart, even if it knocks you off the edge. Lose them and the fight restarts at once in the same place. Every attack is shown on the floor, in the pose and in the sound before it can hurt. Aimed attacks lead a moving target, so running in circles is not an answer.

## Music

Two themes a hub, one for walking about and one for the boss (`src/music.ts`). Each is a minute that loops, padded at both ends so the join never lands on a decoder's silence. The boss's starts from the top when the fight does, and the hub's picks up where it left off. Films have a band of their own, so the soundtrack steps back for them, and for hat fanfares and the harbour bells. While paused you hear it through a wall.

| Hub | Theme | Boss |
|---|---|---|
| The Golden Frontier | Rings at Noon | Longhorn Law |
| Sunport | Platform Seven | Rush Hour Riot |
| The Lonesome Strip | House Edge | Carrion Call |
| The Long Haul | Starboard Blue | Diamondback |

## The menu

`src/view/title.ts` draws the Cowboy against a lamp post in silhouette. His smoke is a few hundred soft puffs drawn into a small texture; the city behind is a painting that a shader only shows where that texture is thick.

## Gates

Every boss gate needs five hats from its own hub, in free play too, and even if that boss has been beaten before. With the fifth, `openGate` in `src/main.ts` runs the same short film in every hub: the hats light up over the gate one at a time, two bolts let go, and it opens. `Adventure.held` keeps the gate shut until the camera is there, and skipping the film opens it at once.

The bosses' sounds, and what they do to you, are recordings in `src/sfx/`, unpacked once when the sound comes on. Everything else is made on the spot in `src/audio.ts`.

## Lettering

`Ringrider` is our own typeface: a saloon slab, thin up the middle, where every O in the title weight is a ringed planet, the A has a star in it and an orbit is cut through the rest. `tools/font/make.py` draws it; the two `ringrider-*.woff2` files next to the stylesheet are what it makes. Lower case is small capitals. Anything it doesn't cover falls back to Barlow Condensed.

Each hub announces itself in its own way (`src/ui/arrive.ts`): branded letters over a rising sun, a clattering departures board, a neon sign with one bad tube.

## Words on screen

One title when you arrive in a hub, one when a boss appears, and whatever Antlers and Alex have to say. Everything else has to be said by the level. Names and hints are in the pause menu.

## How it is proved

`tests/adventure.test.ts` plays every hat from the hub's front door with the gear you would have, wins and loses every boss, checks that locked gear stays locked, and checks that random play never gets stuck. `tests/folk.test.ts` walks up to Antlers and Alex in every hub, listens to the end, and checks each patch is given once and every hat has a riddle.
