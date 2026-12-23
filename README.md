# 3D platformer: movement gym

A greybox prototype for getting the controls right before any art or level design. Runs in a browser with keyboard and mouse, gamepad or touch.

```bash
npm install
npm run dev      # play at the printed address
npm test         # movement, course and level-metric tests
npm run build    # one self-contained dist/index.html, works from file://
```

## How it's put together

- `src/sim/` is the game: a kinematic character controller, triangle collision and the level. It ticks at a fixed 120 Hz, has no rendering or DOM code, and is deterministic, so tests and bots drive it directly.
- `src/view/` draws it: interpolation, camera, procedural animation and effects. Nothing here affects the simulation.
- `src/sim/tuning.ts` holds every feel constant. The in-game panel (Tab) edits them live, and "Copy values" exports JSON to paste back into `DEFAULTS`.

## Feel decisions

| Problem | What the controller does |
| --- | --- |
| Tuning gravity breaks level metrics | Jumps are authored as heights; launch speed is derived, including the apex hang |
| Floaty or stiff arcs | Normal rise, half gravity at the apex, 1.45x fall, 2.9x when jump is released early |
| "I pressed jump!" | 0.10 s coyote time, 0.13 s jump buffer, presses latched so no tick can miss them |
| "I meant a long jump" | Crouch landing up to 0.06 s after jump converts it, instead of ground pounding |
| Near misses | Feet hang over edges, small ledges vault, bigger ones are grabbed, ceiling corners slip past |
| Lost momentum | Speed above the run cap is kept while you hold into it; slopes and platforms add to jumps and never subtract |
| Swinging that stops you dead | The lasso bends incoming speed into the arc, and the stick pumps it up to a set angle |
| Gliding by accident | The poncho needs a second press held in the air, so a full jump keeps its weight and a late press still buffers |
| Missing a rail | Rails catch feet up to 0.9 m off centre and ease them on; the drop shadow lands on rails too |
| Losing your flow on a mistake | Courses put you back at the last ring, one section at most, with a moment's protection from beams |
| Moving platforms bending your jumps | Above the platform you jumped from you move with it, so standing jumps land where they began. Once clear, its speed becomes yours and normal air control applies |
| Gravity that changes direction | On a planet the simulation runs in a frame whose +y points away from its centre. Every move, and the camera, works unchanged |
| Jumping off into space | Around one planet your path follows its curve, and the planet you leap toward reaches out a little further |
| Missing a drone | The shadow marks them as landing spots, and pointing at one curves the bounce onto it |
| Wall run or wall slide | Pushing along the wall at speed runs, pushing into it slides. Each run needs a new wall |
| Free wall climbing | Repeated kicks off the same wall gain less each time |
| Judging a landing | Drop shadow and ring straight below the player |
| Camera sickness | Ordinary jumps don't move the view; drift behind the player pauses when you steer the camera |

`tests/metrics.test.ts` checks that each gap and block in the level can be cleared by the move painted on its sign. `tests/bot.ts` plays the full time trial.

## Obstacle courses

Four timed courses live in `src/sim/courses.ts`. Each is a chain of sections such as `.weave(4).lasso(3).glide(44, 3)`, and every section carries the inputs that clear it. The tests play each course from start to finish, and that run is the pace ghost players race before they have a time of their own. After changing a course, record the ghosts again:

```bash
BAKE=1 npx vitest run tests/courses
```
