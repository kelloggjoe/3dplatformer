# The Long Haul: bonus hub inside a spaceship

Working plan. The game is the source of truth; this records what each part is for.

## Way in
Find everything in the first three hubs (45 hats, 3 secret patches, 3 poncho patches: the golden hat). A dropship then
lands near the front door of whichever hub you are in. Walk up its ramp to fly out. It stays parked in every hub, and
the one in the ship's hangar takes you back to where you came from. Nothing in this hub counts toward the golden hat.

## Map (metres, north is up)
                       BOSS  (0, -150)  round chamber
                         |  gate, five hats
   CARGO BAY  <---   H A N G A R   --->  ENGINE ROOM
   mustard           88 x 124, 66 high    rust red
   lasso, crates     opening in the floor vents, poncho
                     v  UNDERDECK (teal): wall runs, rolling
                     ^  RING, 36 up (cold blue): rails, one leg outside the hull
                       start (south), dropship

From the front door you can see all four ways: mustard left, red right, teal light coming up through the floor, blue rails overhead,
the boss gate straight on. A freighter hangs over the middle, in view from everywhere.

## Hats: per wing one medium, one hard, one brutal
| Wing | Hat | Chain without a safe landing |
|---|---|---|
| Cargo | Overhead Crane | two swings, moving crate, moving crate, swing |
| Cargo | Between the Boxes | wall run, kick, wall run, swing, swing |
| Cargo | Red-Eye Freight | three drones, two wall runs, two swings, two drones |
| Engine | Pilot Light | four vents that take turns |
| Engine | Round the Reactor | vent, half a lap of the core through turning beams |
| Engine | Meltdown | against the clock: vent, two wall runs, vent, drones, closing door |
| Underdeck | Down the Chute | rolling race with holes, posts and wires |
| Underdeck | Tight Quarters | five wall runs through gates that open in a wave |
| Underdeck | The Compactor | wall jumps up a shaft whose walls slam shut |
| Ring | Ring Road | three rails, hops and beams |
| Ring | Space Walk | rail, swing, rail, drones, rail, outside the hull |
| Ring | The Whole Works | rail, two wall runs, swing, drones, vent, glide onto the freighter |

Every hat is under glass until its own chain has been done, in order, in one go (`trial` in `hub4b.ts`). Landing or falling starts it again, and the lights round the foot show how far you got. So gliding or jumping over from another hat gets you nothing. A test drops in on all twelve to make sure.

Antlers lives behind the containers west of the front door. The way in is round the back.

Come off the high ring and you are back on the landing you left in under a second; the wings and the underdeck put you back at the front of the hat you were trying. No chain takes more than about fifteen seconds.

## Boss: Diamondback
A mechanical rattlesnake that lives in the pipes. Attacks: a lunge down a marked lane, a tail sweep to jump, a shock through marked
floor plates. Then it overheats and lies still, and its spine can be ridden to the hatch on its head. Three phases, three ways up: lasso, vent, wall run.
