import { BoxGeometry, Vector3 } from 'three';
import { dropship } from './dropship';
import type { Adventure, HubLevel } from '../adventure';
import { Diamondback } from './diamondback';
import { cargo, engine, HANG, ledge, ran, swung, trial, underdeck } from './hub4b';
import { EAST, HubKit, NORTH, SOUTH, V, WEST } from './kit';

/** Walls, floors and ceilings of the ship itself: solid here, drawn by the view. Which hall each belongs to picks its colour. */
export type Hall = 'hangar' | 'cargo' | 'engine' | 'under' | 'gate' | 'lair';
export interface Shell { min: Vector3; max: Vector3; hall: Hall }
export const SHELL: Shell[] = [];
export type Wall = (hall: Hall, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => void;

/** The hangar: half its width, south and north walls, ceiling. */
export const HANGAR = { x: 44, s: 48, n: -76, top: 66 };
/** The opening in its floor, and the shaft in its corner: x0, x1, z0, z1. */
export const HOLE = [-9, 9, -30, -6] as const, SHAFT = [26.9, 37.9, -66, -58] as const;
/** Side halls: how far they reach, half their width, middle, floor and ceiling. */
export const WING = { len: 128, half: 36, z: -10, door: 16, high: 28 };
/** Three landings high up in the corners of the hangar. */
export const PERCH = { nw: V(-36, 36, -62), se: V(36, 36, 38), sw: V(-36, 36, 38) };
/** The freighter hung over the middle: centre of its roof, half width, half length. */
export const HULK = { at: V(0, 38, -18), w: 5, l: 14 };
/** Where the big ceiling fans hang, and how fast they turn. */
export const FANS: { at: Vector3; r: number; rate: number }[] = [{ at: V(-20, 57, 14), r: 13, rate: 0.32 }, { at: V(20, 57, -50), r: 13, rate: -0.26 }];
export const LAIR = V(0, 10, -150);

/** The Long Haul: everything you have learned, indoors. */
export function buildHub4(): HubLevel {
  const k = new HubKit(), { box, launcher } = k, { x: X, s: S, n: N, top: T } = HANGAR;
  SHELL.length = HANG.length = 0;
  const wall: Wall = (hall, x0, y0, z0, x1, y1, z1) => { SHELL.push({ min: V(x0, y0, z0), max: V(x1, y1, z1), hall }); k.paint('clear'); box(x0, y0, z0, x1, y1, z1); };

  // ───────────── The hangar ─────────────
  k.paint('plate');
  const [hx0, hx1, hz0, hz1] = HOLE, [sx0, sx1, sz0, sz1] = SHAFT;
  box(-X, -3, hz1, X, 0, S); box(-X, -3, hz0, hx0, 0, hz1); box(hx1, -3, hz0, X, 0, hz1); box(-X, -3, sz1, X, 0, hz0);
  box(-X, -3, sz0, sx0, 0, sz1); box(sx1, -3, sz0, X, 0, sz1); box(-X, -3, N, X, 0, sz0);
  const { z: wz, door: wd, high: wh } = WING;
  wall('hangar', -X, T, N, X, T + 3, S);
  // West and east, each with a doorway you could fly a ship through.
  for (const e of [-1, 1]) {
    const a = e < 0 ? -X - 3 : X, b = a + 3;
    wall('hangar', a, 0, N, b, T, wz - wd); wall('hangar', a, 0, wz + wd, b, T, S); wall('hangar', a, wh, wz - wd, b, T, wz + wd);
  }
  // South: shut, but for the two ports where the outside rail goes through.
  const p0 = PERCH.se.x - 6, p1 = PERCH.se.x + 6, lo = PERCH.se.y - 2, hi = PERCH.se.y + 13;
  wall('hangar', -X, 0, S, X, lo, S + 3); wall('hangar', -X, hi, S, X, T, S + 3); wall('hangar', -p0, lo, S, p0, hi, S + 3); wall('hangar', p1, lo, S, X, hi, S + 3); wall('hangar', -X, lo, S, -p1, hi, S + 3);
  // North: the way to whatever lives in the pipes.
  wall('hangar', -X, 0, N - 3, -4.5, T, N); wall('hangar', 4.5, 0, N - 3, X, T, N); wall('hangar', -4.5, 7, N - 3, 4.5, T, N);

  // Something to climb on the way past: stairs up to a gallery on the east side of the front door.
  k.paint('walk');
  for (const e of [1]) {
    for (let i = 0; i < 12; i++) box(e > 0 ? 19 + i * 0.8 : -19 - (i + 1) * 0.8, 0, 24, e > 0 ? 19 + (i + 1) * 0.8 : -19 - i * 0.8, 0.4 * (i + 1), 27.4);
    box(e > 0 ? 28.6 : -41, 4.1, 21, e > 0 ? 41 : -28.6, 4.8, 33);
  }
  k.paint('freight');
  for (const [x, z, w, h, l] of [[-24, -40, 3, 5, 8], [-24, -40.6, 2.4, 9.6, 5], [-17, -44, 2.6, 5, 7], [22, 10, 3, 5, 8], [24, 0, 2.6, 5, 6.4], [21, -38, 3, 5, 7]]) box(x - w, h > 6 ? 5 : 0, z - l / 2, x + w, h, z + l / 2);
  // West side: containers nobody has claimed, stacked round a corner. From the front it is just cargo. There is a way in at the back,
  // and a way over the top if you like climbing.
  for (const [x0, x1, z0, z1, y0, y1] of [[-44, -32, 19, 23.4, 0, 5], [-31.6, -26, 19, 23.4, 0, 5], [-43, -31, 19.2, 23.2, 5, 9.8], [-28.4, -24, 23.8, 35.8, 0, 5], [-28, -24.2, 24.6, 33.6, 5, 9.8], [-23.4, -18.8, 33.4, 44.4, 0, 5]]) box(x0, y0, z0, x1, y1, z1);
  k.paint('clear'); for (const [x0, z0, x1, z1, h] of [[-43.5, 28.4, -41.9, 31.6, 0.75], [-38.2, 32, -36.6, 33.6, 0.84], [-43, 24.6, -41.4, 26.2, 1.5], [-37, 23.6, -35.4, 24.9, 2.2], [-29.2, 28.4, -28.4, 32.4, 3.3], [-31.55, 34.25, -31.25, 34.55, 3.2], [-43.1, 37, -42.3, 37.8, 2]]) box(x0, 0, z0, x1, h, z1);
  k.paint('freight');
  k.crate(V(-23.9, 0, 21.2), 2.4, undefined, 0.1); k.crate(V(-42.4, 0, 45.8), 2, undefined, 0.2);
  k.crate(V(-12, 0, 20), 2.2, undefined, 0.3); k.crate(V(-14.6, 0, 18.4), 2.2, undefined, -0.1); k.crate(V(13, 0, -44), 2.4, undefined, 0.5); k.crate(V(35, 0, 22), 2.4, undefined, 0.2);

  // The freighter, in for repairs since before anyone can remember.
  k.paint('hulk');
  const H = HULK.at; box(H.x - HULK.w, H.y - 7, H.z - HULK.l, H.x + HULK.w, H.y, H.z + HULK.l);

  // ───────────── The ring ─────────────
  k.paint('walk');
  for (const p of [PERCH.nw, PERCH.se, PERCH.sw]) box(p.x - 6, p.y - 0.8, p.z - 6, p.x + 6, p.y, p.z + 6);
  launcher(V(-14, 0, -52), PERCH.nw.clone().add(V(1, 0.1, 1)), 2, 2.4, EAST); launcher(V(15, 0, 28), PERCH.se.clone().add(V(-1, 0.1, 0)), 2, 2.4, SOUTH); launcher(V(-15, 0, 28), PERCH.sw.clone().add(V(1, 0.1, 0)), 2, 2.4, NORTH);
  ring(k);

  // ───────────── The wings ─────────────
  cargo(k, wall); engine(k, wall); underdeck(k, wall);

  // ───────────── Out of the wind ─────────────
  // On the hub of a ceiling fan. From the floor you would never know there was room up there.
  const F = FANS[0].at;
  k.paint('girder'); k.pillar(F.x, F.y, F.z, 1.9, 2.2, 20);
  k.prop('ceilingfan', FANS[0].at, FANS[0].r); k.prop('ceilingfan', FANS[1].at, FANS[1].r); k.pillar(FANS[1].at.x, FANS[1].at.y, FANS[1].at.z, 1.9, 2.2, 20);
  const vent = k.vent(H.x, H.y, H.z + HULK.l + 3.4, 2, 23, 13); vent.bare = true;
  k.patch('Rattle', F.clone().add(V(0, 1.2, 0)), 'Finish the longest run of all and you stand on the hanging freighter. Its engine is still ticking over: step off the back of the roof into the exhaust, ride it up to the ceiling and glide south-west to the big fan. There is just enough room on top of the hub.');

  // ───────────── The gate, and what is behind it ─────────────
  const c = LAIR;
  k.paint('plate'); box(-9, -3, N - 22, 9, 0, N);
  wall('gate', -12, -3, N - 22, -9, 22, N - 3); wall('gate', 9, -3, N - 22, 12, 22, N - 3);
  const boss = new Diamondback(k, c);
  k.paint('girder'); for (const x of [-1, 1]) box(x > 0 ? 4.5 : -6.5, 0, N, x > 0 ? 6.5 : -4.5, 9, N + 2);
  const gate = k.prop('gate', V(0, 0, N + 1), 9);
  k.mover(new BoxGeometry(9, 7, 0.8), (_, b) => { b.pos.set(0, 3.5 - gate.a * 7.2, N + 1); }, 'door');
  const there = launcher(V(0, 0, N - 10), c.clone().add(V(0, 0.1, 9)), 1, 2.4, NORTH), back = launcher(c.clone().add(V(-6, 0, 9)), V(0, 0.2, N + 9), 1, 3, SOUTH);
  k.scripts.push((a) => { gate.a = a.door; gate.b = a.lamps < 0 ? a.found : a.lamps; there.off = a.door < 1; back.off = a.mode !== 'explore'; });
  const rematch = k.stake(c.clone().add(V(6, 0, 9)), (a) => a.begin(), false, 'gong');

  k.guide(V(6.4, 0, 14), -0.9);
  k.stranger(V(-39.6, 0, 29.4), 0.9, 'West of the front door, behind the stacked containers. Somebody has made a home in there. The way in is round the back.');

  dropship(k, V(0, 0, 38.4), SOUTH, true);
  return k.finish({
    index: 3, name: 'The Long Haul', spawn: V(0, 0, 22), spawnFacing: NORTH, killY: -58, boss,
    arena: { pos: c, radius: 17, name: 'The pipes', zoom: 12 },
    fence: k.ring(c, 60, 40), rematch,
    gate: { pos: V(0, 3, N + 1), look: V(7, 6, N + 22) },
    gear: { kind: 'star', name: 'Gold spurs', how: 'They are yours', prop: k.prop('spurs', c, 1, 0, false) },
    exit: { how: 'Hit the gong to fight Diamondback again', open: () => {}, gone: () => false },
    tour: [
      [V(30, 9, 40), V(-10, 26, -40)],
      [V(-30, 12, -10), V(-110, 6, -14)],
      [V(30, 12, -10), V(110, 8, -10)],
      [V(0, 5, 36), V(0, 14, -60)],
    ],
  });
}

/** Three legs, corner to corner to corner and back to the middle. Each ends where the next one starts. */
function ring(k: HubKit) {
  const { rail, hook, drone, laser } = k;
  // Ring Road: once round the north and east walls, changing rails where one runs out.
  rail([-29.4, 36.9, -63.6], [-16, 38, -66.6], [0, 38.6, -67], [14, 36.4, -67]);
  rail([-6, 37.2, -62.4], [8, 37.6, -62.4], [22, 38.6, -62], [33, 38, -57], [38.6, 36.6, -46], [39, 35.6, -32], [39, 35.4, -22]);
  rail([34.2, 36, -30], [34, 38.4, -14], [36, 41.4, 2], [34.4, 43.4, 13], [27, 44.8, 18], [17.4, 45, 18.4]);
  // Something is always sparking up here. Jump it.
  const across = (r: number, u: number) => { const q = V(0, 0, 0), t = V(0, 0, 0), l = k.rails[r]; l.at(l.length * u, q, t); const d = Math.hypot(t.x, t.z); laser(V(q.x - (t.z / d) * 2.2, q.y + 0.75, q.z + (t.x / d) * 2.2), V(q.x + (t.z / d) * 2.2, q.y + 0.75, q.z - (t.x / d) * 2.2)); };
  across(1, 0.45); across(2, 0.42); across(2, 0.72);
  k.paint('walk'); const nest = k.frame(10.6, 44, 18.4, WEST), roost = k.frame(-17, 41, 33.4, EAST); ledge(nest, HANGAR.top, 0, 0, 0, 8, 8, 0.8); ledge(roost, HANGAR.top, 0, 0, 0, 8, 8, 0.8);
  const on = (i: number) => (a: Adventure) => a.p.rail === k.rails[i];
  trial(k, k.hat({ id: 'ring', name: 'Ring Road', hint: 'High on the hangar walls a rail runs round from corner to corner. It does not run all the way.', solve: 'Take the pad on the north-west of the hangar floor up to the first landing. Ride east, hop to the inside rail before the first one stops, jump the sparks, hop back in, and ride round to the little platform hung from the roof.' },
    V(8.8, 45.3, 18.4), PERCH.nw.clone()), [on(0), on(1), on(2)]);

  // Space Walk: out through the wall and back in again.
  rail([36, 36.9, 44.6], [36, 38, 56], [31, 40, 68], [20, 42, 76], [10, 42.6, 78]);
  const far = hook(1.6, 50.6, 78.4);
  rail([-6.6, 42, 78], [-13, 43.2, 77.4], [-19, 44.4, 76]);
  drone(-25.4, 45, 74.6); drone(-31, 45.4, 71.4);
  rail([-33.8, 45.8, 67.6], [-36.4, 44.8, 56], [-36, 43.4, 47], [-31.6, 42.6, 38], [-23.6, 42, 34]);
  trial(k, k.hat({ id: 'walk', name: 'Space Walk', hint: 'From the south-east landing a rail goes straight out through the hull. Somebody must have needed the air.', solve: 'Ride out through the port, jump off the end and lasso the ring, land on the next rail, bounce across two drones and ride the last rail back in to the platform hung over the hangar.' },
    V(-15.4, 42.3, 33.4), PERCH.se.clone()), [on(3), swung(far), on(4), on(5)]);

  // The Whole Works: one of everything, no floor.
  const f = k.frame(-37.9, 36, 31, NORTH);
  f.rail([-0.4, 0.6, 0.9], [12, 0, 1.4], [24, 0, 3.2]);
  k.paint('vault');
  f.block(27, 39, 2.1, 4.4, -4, 11); f.block(37.5, 49.5, -4.4, -2.1, -2, 15);
  f.scuff(28.4, 38, 2.1, 4.4, 5.2); f.scuff(38.4, 48.4, -2.1, 7.4, 8.2);
  const loop = f.hook(57.5, 1.6, 15.4);
  const last = [f.drone(68, 6, 9.6), f.drone(69.4, 12.4, 10)];
  // The last burner only lights for someone who came the long way round.
  const v = V(-14, 14, -42), burner = k.vent(v.x, v.y, v.z, 2.3, 34, 13); burner.bare = true; burner.on = false;
  // Come off up here and you go straight back to the landing you left, not to the hangar floor and a long walk.
  const rails = new Set(k.rails); let up = false;
  k.scripts.push((a) => {
    const p = a.p, q = p.pos;
    if (p.rail && rails.has(p.rail)) up = true; else if (p.grounded || p.state === 'fling') { up = false; if (burner.on) burner.on = false; }
    if (last.some((d) => q.distanceTo(d.home) < 2.8)) { if (!burner.on) a.say('poof', v); burner.on = true; }
    if (up && p.state !== 'glide' && !burner.on && q.y < (q.z > HANGAR.s + 3 ? 34 : 25)) { up = false; a.respawn(); } else if (burner.on && p.state !== 'glide' && q.y < 11) { burner.on = up = false; a.respawn(); }
  });
  trial(k, k.hat({ id: 'works', name: 'The Whole Works', hint: 'You can see the end of this one from the front door: it is on the roof of the freighter. The way there starts in the south-west corner, up high.', solve: 'From the south-west landing ride the rail north, run both walls, lasso the ring, bounce on two drones to light the last burner, open the poncho over it and glide to the roof of the freighter.' },
    HULK.at.clone().add(V(0, 1.3, -6)), PERCH.sw.clone()), [on(6), ran(f, 25, 52), swung(loop), () => burner.on !== false]);
}
export { WEST };
