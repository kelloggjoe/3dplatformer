import { BoxGeometry, Vector3 } from 'three';
import type { Adventure, Hat } from '../adventure';
import type { Hook, Launcher, Vent } from '../player';
import { HANGAR, type Wall, WING } from './hub4';
import { EAST, type HubKit, NORTH, SOUTH, V, WEST } from './kit';
import { tumble } from './tumble';

const TICK = 1 / 120, mod = (x: number, n: number) => ((x % n) + n) % n;
const ease = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
/** Anyone below `y` in this box goes back to where they last stood. Nobody should have to watch themselves fall. */
const pit = (k: HubKit, x0: number, x1: number, z0: number, z1: number, y: number) => k.scripts.push((a) => { const p = a.p.pos; if (p.y < y && p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1) a.respawn(); });
/** Where the back of a wall you run along is, from the middle of the lane. */
const DEEP = 4.6;
/** Everything that hangs in the air, so it can be drawn hanging from something: corners, top, and the roof over it. */
export const HANG: { x0: number; x1: number; z0: number; z1: number; top: number; roof: number; thin?: boolean }[] = [];
const hung = (f: ReturnType<HubKit['frame']>, roof: number, f0: number, f1: number, s0: number, s1: number, u: number, thin = false) => { const a = f.P(f0, s0, u), b = f.P(f1, s1, u); HANG.push({ x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z), top: a.y, roof, thin }); };
export const ledge = (f: ReturnType<HubKit['frame']>, roof: number, q: number, s: number, u: number, len: number, wide: number, thick: number) => { f.plat(q, s, u, len, wide, thick); hung(f, roof, q - len / 2, q + len / 2, s - wide / 2, s + wide / 2, u); };
/** The way home from a hat. It stays shut until you have what you came for. */
const after = (k: HubKit, hat: Hat, l: Launcher) => { k.scripts.push((a) => { l.off = !a.has(hat); }); };
type Mark = (a: Adventure) => boolean;
/** A hat under glass until its own route has been done, in order and in one go. Dropping in on it from somewhere else gets you nothing. */
export const trial = (k: HubKit, hat: Hat, marks: Mark[], rest: Mark = () => false) => {
  k.jar(hat, marks.length); let n = 0, falls = 0;
  k.scripts.push((a) => {
    const p = a.p; if (a.has(hat) || hat.jar!.c >= marks.length) return;
    if (a.respawns !== falls || p.state === 'fling' || (p.grounded && !p.rail && !rest(a))) { falls = a.respawns; n = 0; }
    while (n < marks.length && marks[n](a)) n++;
    a.earn(hat, n);
  });
};
type Fr = ReturnType<HubKit['frame']>;
/** Running a wall between two points along a lane, at the lane's own height: the underdeck is right below the hangar. */
export const ran = (f: Fr, f0: number, f1: number, wide = 5): Mark => (a) => { const [q, s] = f.at(a.p.pos); return a.p.state === 'wallrun' && q > f0 && q < f1 && Math.abs(s) < wide && Math.abs(a.p.pos.y - f.P(0).y - 8) < 18; };
/** On a ring, or any of several. */
export const swung = (...h: Hook[]): Mark => (a) => !!a.p.hook && h.includes(a.p.hook);
const met = (...d: { home: Vector3 }[]): Mark => (a) => d.some((q) => a.p.pos.distanceTo(q.home) < 3);
const rode = (...v: Vent[]): Mark => (a) => a.p.state === 'glide' && v.some((q) => Math.hypot(a.p.pos.x - q.pos.x, a.p.pos.z - q.pos.z) < q.radius + 0.4 && a.p.pos.y > q.pos.y - 0.5 && a.p.pos.y < q.pos.y + q.height + 2);
/** A row of walls to kick between, `n` of them from `f`, starting on the right unless `first` is -1. */
const walls = (f: ReturnType<HubKit['frame']>, at: number, n: number, u: number, roof: number, first = 1) => {
  for (let i = 0; i < n; i++) {
    const a = at + 3 + i * 10.5, side = (i % 2 ? -1 : 1) * first;
    f.block(a, a + 12, side > 0 ? 2.1 : -DEEP, side > 0 ? DEEP : -2.1, u - 6 + i * 2, u + 7 + i * 3.4);
    hung(f, roof, a, a + 12, side * 3.1, side * DEEP, u + 7 + i * 3.4, true);
    f.scuff(a + 0.6, a + 11, side * 2.1, u + 2.3 + i * 3.25, u + 3.1 + i * 3.25);
  }
};
const hall = (k: HubKit, wall: Wall, name: 'cargo' | 'engine', e: 1 | -1, lo: number, hi: number) => {
  const { len, half, z } = WING, a = HANGAR.x + 3, b = a + len, X = (u: number, v: number): [number, number] => (e > 0 ? [u, v] : [-v, -u]);
  const [x0, x1] = X(a, b), [w0, w1] = X(b, b + 3), [d0, d1] = X(a - 3, a);
  wall(name, x0, hi, z - half, x1, hi + 3, z + half); wall(name, x0, lo, z - half - 3, x1, hi, z - half); wall(name, x0, lo, z + half, x1, hi, z + half + 3); wall(name, w0, lo, z - half, w1, hi, z + half);
  // Below the doorway, and the bit of wall beside it that the hangar doesn't cover.
  wall(name, d0, lo, z - half, d1, -3, z + half);
};

// ───────────────────────────── Cargo bay ─────────────────────────────

/** Crates on the overhead crane: middle, sway either way, seconds, phase. */
export const LOADS: [f: number, s: number, u: number, sway: number, T: number, at: number][] = [[47, 20, 1.6, 4.5, 4.6, 0], [57.6, 20, 2.6, 4.5, 4.6, 0.5]];
export const load = (t: number, i: number) => { const [, s, , w, T, at] = LOADS[i]; return s + w * Math.sin((t / T + at) * Math.PI * 2); };

export function cargo(k: HubKit, wall: Wall) {
  hall(k, wall, 'cargo', -1, -18, 46);
  const f = k.frame(-HANGAR.x, 0, WING.z, WEST), home = V(-50, 0.1, WING.z), { half } = WING;
  pit(k, -180, -47, WING.z - half, WING.z + half, -11);
  k.paint('plate'); f.block(3, 14, -half, half, -3, 0); f.block(0, 3, -WING.door, WING.door, -3, 0);

  // Overhead Crane.
  k.paint('freight');
  const a = f.to(14, 20);
  const rings = [a.hook(8.5, 0, 7.2), a.hook(20.5, 0, 7.8)];
  LOADS.forEach(([q, , u], i) => {
    const c = f.P(q, 0, u), prop = k.prop('sling', c, 1, i); prop.b = 44 - u;
    k.mover(new BoxGeometry(6.4, 2.8, 5).translate(0, -1.4, 0), (t, b) => { b.pos.copy(f.P(q, load(t, i), u)); prop.pos.copy(b.pos); }, 'box');
  });
  const third = f.hook(67.4, 20, 10.6);
  ledge(f, 46, 81, 20, 3, 9, 11, 3);
  const got = k.hat({ id: 'sling', name: 'Overhead Crane', hint: 'In the cargo bay, the lane on the right. The crates are still being moved. Nobody is moving them.', solve: 'Swing across the two rings, drop onto the first crate as it slides under you, jump to the second when they pass, and swing once more to the far stack.' }, f.P(82.6, 20, 4.3), f.P(8, 20));
  after(k, got, k.launcher(f.P(78.6, 23.6, 3), home, 4, 2.2, WEST));

  const moving: Mark = (b) => { const [q, s] = f.at(b.p.pos); return q > 42 && q < 62 && Math.abs(s - 20) < 9; };
  trial(k, got, [swung(...rings), (b) => b.p.grounded && moving(b), swung(third)], moving);
  // Stacks waiting for somebody to sign for them. They also keep each lane to itself.
  k.paint('freight');
  for (const [s, q0, q1] of [[9.9, 68, 80], [9.9, 80.4, 92.4], [-10.1, 68, 80], [-10.1, 80.4, 92.4], [-10.1, 92.8, 104.8]]) for (const u of [-8, 1.2, 10.4]) { f.block(q0, q1, s - 1.2, s + 1.2, u, u + 9); if (u > 10) hung(f, 46, q0, q1, s - 1.2, s + 1.2, u + 9, true); }

  // Between the Boxes.
  k.paint('freight');
  walls(f, 14, 2, 0, 46);
  const pair = [f.hook(47.6, 0.4, 13.2), f.hook(60.4, 0, 14)];
  k.paint('freight'); ledge(f, 46, 77, 0, 5.4, 9, 10, 3);
  const got2 = k.hat({ id: 'stacks', name: 'Between the Boxes', hint: 'In the cargo bay, the middle lane. Two stacks of containers with boot marks down them, and two rings past the end.', solve: 'Run along the first container, kick across to the second, kick off that and lasso the ring, then the next, and let go at the top of the swing.' }, f.P(78.6, 0, 6.7), f.P(8));
  after(k, got2, k.launcher(f.P(74.6, 3.4, 5.4), home, 4, 2.2, WEST));

  trial(k, got2, [ran(f, 14, 42), swung(...pair)]);

  // Red-Eye Freight.
  const r = f.to(14, -21);
  const early = [0, 1, 2].map((i) => r.drone(5.4 + i * 6.2, [1, -1, 0.9][i], 0.6 + i * 0.9));
  k.paint('freight'); walls(r, 18, 2, 2.4, 46);
  const high = [r.hook(52.6, 0.4, 16), r.hook(64.4, 0, 16.2)], late = [r.drone(76, 0, 8.8), r.drone(82.2, 1, 9)];
  ledge(f, 46, 107, -21, 6, 9, 11, 3);
  const got3 = k.hat({ id: 'redeye', name: 'Red-Eye Freight', hint: 'In the cargo bay, the lane on the left goes all the way to the end wall, and there is nowhere at all to stop.', solve: 'Bounce over three drones, run both containers, swing across two rings, bounce on two more drones and land on the last stack. Keep jump held on the drones to clear the edge.' }, f.P(108.6, -21, 7.3), f.P(8, -21));
  trial(k, got3, [met(...early), ran(r, 18, 46), swung(...high), met(...late)]);
  after(k, got3, k.launcher(f.P(104.4, -17.6, 6), home, 6, 2.8, WEST));
}

// ───────────────────────────── Engine room ─────────────────────────────

/** Vents that take turns: how long each blows, and how long until the next. */
export const PUFF = 2.6, TURN = 2.2;
export const puffing = (t: number, i: number) => mod(t - i * TURN, TURN * 3) < PUFF;
export const CORE = { f: 62, r: 8, reach: 25, side: 35.6, near: -16.6 };
/** How far a beam goes at an angle: out to the wall one way, to the bulkhead the other. */
export const beamTo = (s: number, c: number) => Math.min(CORE.reach / Math.max(1e-3, Math.abs(s)), (c > 0 ? CORE.side : -CORE.near) / Math.max(1e-3, Math.abs(c)));
/** Beams turning round the core: height, speed, starting angle. Each is a pair, one above the other. */
export const SPOKES: [u: number, rate: number, at: number][] = [[17, -0.8, 0.4], [11.5, -0.8, 2.5], [6, -0.8, 4.6], [14.3, 0.8, 1.5]];
export const spoke = (t: number, i: number) => SPOKES[i][2] + SPOKES[i][1] * t;
/** Seconds the vault stays open. */
export const MELT = 21;

export function engine(k: HubKit, wall: Wall) {
  hall(k, wall, 'engine', 1, -22, 56);
  const f = k.frame(HANGAR.x, 0, WING.z, EAST), home = V(50, 0.1, WING.z), { half } = WING;
  pit(k, 47, 180, WING.z - half, WING.z + half, -13);
  k.paint('plate'); f.block(3, 14, -half, half, -3, 0); f.block(0, 3, -WING.door, WING.door, -3, 0);
  const C = f.P(CORE.f); k.paint('core', C); k.pillar(C.x, 56, C.z, CORE.r, 78, 32);

  // Pilot Light: four vents that take turns.
  const at = (i: number) => f.P(24 + i * 16, 23, -10 + i * 4);
  const burners = [0, 1, 2, 3].map((i) => {
    const q = at(i), v = k.vent(q.x, q.y, q.z, 2.3, 20, 13); v.bare = true;
    k.scripts.push((a) => { const u = mod(a.time - i * TURN, TURN * 3); v.on = u < PUFF; if (v.on && u < TICK && a.p.pos.distanceTo(q) < 32) a.say('poof', q); });
    return v;
  });
  k.paint('duct'); ledge(f, 56, 88, 23, 14, 9, 11, 3);
  const got4 = k.hat({ id: 'pilot', name: 'Pilot Light', hint: 'In the engine room, the lane on the right. Four burners take turns, each a little higher than the last.', solve: 'Jump out as the first one starts, open the poncho, ride it to the top and glide to the next, which starts as you leave. Do not wait for a second turn.' }, f.P(89.6, 23, 15.3), f.P(8, 23));
  trial(k, got4, [rode(burners[0]), rode(burners[1], burners[2]), rode(burners[3])]);
  after(k, got4, k.launcher(f.P(85.4, 19.6, 14), home, 6, 2.6, EAST));

  // Round the Reactor.
  const v0 = f.P(23, 0, -9), first = k.vent(v0.x, v0.y, v0.z, 2.4, 33, 13); first.bare = true;
  // One burner at a time: the switch in the next lane takes this one's gas.
  k.scripts.push((a) => { first.on = !a.clock; });
  k.paint('plate'); f.block(35, 82, -17.4, -16.6, -22, 22);
  for (let i = 0; i < SPOKES.length; i++) for (const up of [0, 1.9]) k.laser(V(0, 0, 0), V(0, 0, 0), undefined, (t, l) => {
    const a = spoke(t, i), s = Math.sin(a), c = Math.cos(a), y = SPOKES[i][0] + up, far = beamTo(s, c);
    l.a.set(C.x + s * CORE.r, y, C.z + c * CORE.r); l.b.set(C.x + s * far, y, C.z + c * far);
  });
  k.paint('duct'); ledge(f, 56, 88, 0, 1, 9, 10, 3);
  const got5 = k.hat({ id: 'spokes', name: 'Round the Reactor', hint: 'In the engine room, straight ahead. Behind the reactor there is a ledge. In front of it there is the reactor.', solve: 'Ride the vent to its top and glide round either side of the core. The beams turn at three heights: let go of jump to drop under one, hold it again to catch yourself, and come down on the ledge at the back.' }, f.P(89.6, 0, 2.3), f.P(8));
  trial(k, got5, [rode(first), (a) => { const [q] = f.at(a.p.pos); return q > CORE.f - 6 && q < CORE.f + 8 && a.p.pos.y < 24; }]);
  after(k, got5, k.launcher(f.P(85, 3.4, 1), f.P(9, 28, 0.1), 5, 3, EAST));

  // Meltdown.
  {
    const m = f.to(14, -23), hat = k.hat({ id: 'meltdown', name: 'Meltdown', hint: 'In the engine room, the lane on the left. A red switch opens a vault at the far end. It does not stay open.', solve: 'Pound the switch and go at once: vent, glide to the first pipe, run it, kick to the second, kick into the next vent, glide, bounce over the drones and slip in before the door comes down.' }, m.P(110, 0, 7.3), m.P(-8));
    const v1 = m.P(9, 0, -9), v2 = m.P(55, 0, -2);
    k.vent(v1.x, v1.y, v1.z, 2.3, 21, 13).bare = true; const second = k.vent(v2.x, v2.y, v2.z, 2.3, 22, 13); second.bare = true;
    trial(k, hat, [(a) => !!a.clock && ran(m, 20, 50)(a), rode(second)]);
    k.paint('vault');
    for (let i = 0; i < 2; i++) { const a = 24 + i * 10.5, side = i % 2 ? -1 : 1; m.block(a, a + 12, side > 0 ? 2.1 : -DEEP, side > 0 ? DEEP : -2.1, -3 + i * 2, 15 + i * 3); hung(m, 56, a, a + 12, side * 3.1, side * DEEP, 15 + i * 3, true); m.scuff(a + 1, a + 11, side * 2.1, 7 + i * 3, 7.8 + i * 3); }
    for (let i = 0; i < 3; i++) m.drone(80 + i * 6.2, i % 2 ? 1 : -1, 8 + i * 0.3);
    k.paint('vault'); m.block(98, 114, -5, 5, 3, 6); m.block(101, 114, -5, -3.6, 6, 12); m.block(101, 114, 3.6, 5, 6, 12); m.block(112.6, 114, -3.6, 3.6, 6, 12); m.block(101, 114, -5, 5, 12, 13.4);
    let door = 0; const lamp = k.prop('vaultlamp', m.P(100.6, 0, 13), 1, EAST);
    m.slab(101.2, 102, -3.6, 3.6, 6, 12, (_, o) => { o[2] = door * 6.1; }, 'door');
    const s = k.stake(m.P(-6), (a) => { a.clock = { left: MELT, total: MELT }; a.say('start', a.p.pos); }, true, 'scram');
    k.scripts.push((a) => {
      const run = !!a.clock && s.down, open = run || a.has(hat);
      if (s.down && !a.clock) s.down = false;
      // Once you are inside there is no hurry to leave.
      const [q, w] = m.at(a.p.pos), inside = q > 100 && q < 113 && Math.abs(w) < 4 && a.p.pos.y > 5; if (inside && run && a.has(hat)) a.clock = null;
      door += Math.max(-TICK * 1.6, Math.min(TICK * 3, (open || inside ? 1 : 0) - door)); lamp.a = run ? 1 : 0; lamp.b = open ? 1 : 0;
    });
    k.launcher(m.P(110.4, 0, 6), home, 0, 2.8, EAST).off = true; const back = k.launchers[k.launchers.length - 1]; back.pos.copy(m.P(99.4, 3.4, 6)); back.height = 4; after(k, hat, back);
  }
}

// ───────────────────────────── Underdeck ─────────────────────────────

/** The landing under the hole in the hangar floor. */
export const ISLE = { y: -18, x: 18, n: -38, s: 2 };
export const CHUTE: [number, number, number][] = [[33, -20, 20], [33, -21, 8], [33, -24, -12], [31, -27, -40], [20, -29.5, -58], [0, -32, -64], [-19, -34, -56], [-23.4, -36, -38], [-18, -38, -20], [-2, -40, -12], [14, -42, -8], [21, -43.5, 6], [14, -45, 20], [2, -46, 24]];
/** Gates across the wall runs: a gap in the current that moves up the passage. */
export const GATE = { every: 3.2, step: 0.92, open: 1.15 };
export const shut = (t: number, i: number) => mod(t - i * GATE.step, GATE.every) > GATE.open;
/** The compactor: x of its middle, z of its near and far ends, floor, half its width open, and its plates (bottom, top). */
export const PRESS = { x: 32.4, z0: -65, z1: -59, y: -18, half: 2.3, out: 15, plates: [[-14, -6], [-4, 4], [6, 13]] as [number, number][], T: 5.6 };
/** Half the gap between plate pair `i`: open, a shiver, slam, and back. */
export const gap = (t: number, i: number) => { const u = mod(t - i * 1.75, PRESS.T); return u < 3.1 ? PRESS.half : u < 3.35 ? PRESS.half - (PRESS.half - 0.3) * ((u - 3.1) / 0.25) ** 2 : u < 4.1 ? 0.3 : 0.3 + (PRESS.half - 0.3) * ease((u - 4.1) / 1.2); };

export function underdeck(k: HubKit, wall: Wall) {
  const { x: X, s: S, n: N } = HANGAR, { y } = ISLE, { box } = k;
  wall('under', -X - 3, -64, N, -X, -3, S); wall('under', X, -64, N, X + 3, -3, S); wall('under', -X, -64, S, X, -3, S + 3); wall('under', -X, -64, N - 3, X, -3, N);
  k.paint('plate'); box(-ISLE.x, y - 2.4, ISLE.n, ISLE.x, y, ISLE.s);
  // What holds it up.
  k.paint('girder'); for (const x of [-15, 15]) for (const z of [-34, -2]) box(x - 0.9, -64, z - 0.9, x + 0.9, y - 2.4, z + 0.9);
  // Back up through the opening.
  k.launcher(V(6.5, y, -27), V(6.5, 0.2, -34), 5, 1.7, NORTH); k.launcher(V(-6.5, y, -9), V(-6.5, 0.2, -2), 5, 1.7, SOUTH);

  // Down the Chute.
  tumble(k, { id: 'chute', name: 'Down the Chute', hint: 'Under the hangar floor, on the east side, a rubbish chute winds down into the dark. Something round has stowed away and claims to know the way.', solve: 'Drop through the opening in the hangar floor and cross to the red button on the east side. Wait for the third light, hold crouch and press dive to roll, and keep pressing it. Let go of crouch and jump the holes and the wires.',
    way: CHUTE.map((q) => V(...q)), half: 3.6, time: 17.5, runs: [[0, 92, 0.9], [102, 178, 0.9], [188, 999, 0.9]], posts: [[46, 1.3], [58, -1.3], [122, 1.3], [134, -1.3]], wires: [28, 68, 154], road: 'chute', deck: 'plate', legs: 'girder', foot: () => -64,
    home: [V(0, y + 0.2, 0), 0, 3], again: [9, 3.2] });
  k.paint('walk'); box(12, y - 0.8, ISLE.s, 18, y, 30); box(18, y - 0.8, 24, 27, y, 30);

  // Tight Quarters.
  {
    const f = k.frame(-33, -35, 32, NORTH);
    k.paint('plate'); f.block(-8, 0, -4.5, 4.5, -2.4, 0);
    k.paint('duct'); walls(f, 0, 5, 0, -3);
    for (let i = 1; i < 5; i++) { const q = 3 + i * 10.5 + 0.4, u = 2.6 + i * 3.25; for (const d of [-1, 0.6, 2.2]) f.beam([q, -2.1, u + d], [q, 2.1, u + d], (t) => shut(t, i)); }
    k.paint('plate'); f.block(57.8, 71, -7.5, 4, 11, 13.4); hung(f, -3, 57.8, 71, -7.5, 4, 13.4);
    const got6 = k.hat({ id: 'duct', name: 'Tight Quarters', hint: 'Under the hangar floor, on the west side, a passage goes up between the pipes. The current in it comes and goes.', solve: 'Take the pad on the west of the landing down to the start. The gates switch off one after another, going away from you: set off just as the first one drops and kick from wall to wall without a pause.' }, f.P(68, -1, 14.7), f.P(-5));
    trial(k, got6, [ran(f, 0, 25), ran(f, 20, 47), ran(f, 41, 62)]);
    // A shutter on the side that faces the landing. It drops once the hat is yours.
    let up = 1; k.scripts.push((a) => { up += Math.max(-TICK * 0.6, Math.min(TICK * 0.6, (a.has(got6) ? 0 : 1) - up)); }); f.slab(57.8, 71, 3.3, 3.95, 13.4, 31.9, (_, o) => { o[2] = -19 * (1 - up); }, 'door');
    k.launcher(V(-15.4, y, -20), f.P(-5, 0, 0.1), 4, 1.8, NORTH); after(k, got6, k.launcher(f.P(65, 2.6, 13.4), V(-12, y + 0.1, -30), 0, 1.4, EAST)); k.launcher(f.P(-6.6, 3, 0), V(-14, y + 0.1, -8), 0, 1.8, EAST);
  }

  // The Compactor.
  {
    const P = PRESS, w = 3.2, L = P.x - P.half, R = P.x + P.half;
    k.paint('walk'); box(ISLE.x - 1, y - 0.8, -37, R + 1, y, -31); box(L - 1, y - 0.8, P.z1, R + 1, y, -36.9);
    k.paint('press');
    box(L - w, y - 1.6, P.z0, R + w, y, P.z1 + 0.01);
    // The plates live in slots. Between them the walls stand still, so there is always something to push off.
    const solid = (y0: number, y1: number) => { box(L - w, y0, P.z0, L, y1, P.z1); box(R, y0, P.z0, R + w, y1, P.z1); };
    solid(y, P.plates[0][0]); for (let i = 0; i < 2; i++) solid(P.plates[i][1], P.plates[i + 1][0]); solid(P.plates[2][1], P.out); solid(P.out, P.out + 6);
    for (const [y0, y1] of P.plates) { box(L - w - 0.6, y0, P.z0, L - w, y1, P.z1); box(R + w, y0, P.z0, R + w + 0.6, y1, P.z1); }
    box(L - w, y, P.z0 - 1, R + w, P.out + 6, P.z0); 
    // Its near side is a window: thick glass in a frame, so you can see what is coming.
    k.paint('clear'); box(L, y + 4.4, P.z1, R, P.out - 0.4, P.z1 + 1);
    k.paint('press'); box(L - w, y + 4.4, P.z1, L, P.out - 0.4, P.z1 + 1); box(R, y + 4.4, P.z1, R + w, P.out - 0.4, P.z1 + 1);
    k.scripts.push((a) => { const q = a.p.pos; a.stage = Math.abs(q.x - P.x) < P.half + 0.3 && q.z > P.z0 && q.z < P.z1 && a.p.pos.y < P.out - 0.2 ? { yaw: Math.PI, pitch: -0.12, dist: 13, x: P.x } : null; });
    box(L - w, P.out + 6, P.z0 - 1, R + w, P.out + 7, P.z1 + 1);
    for (const [i, [y0, y1]] of P.plates.entries()) for (const e of [-1, 1]) {
      const m = k.mover(new BoxGeometry(w, y1 - y0, P.z1 - P.z0 - 0.02), (t, b) => { b.pos.set(P.x + e * (gap(t, i) + w / 2), (y0 + y1) / 2, (P.z0 + P.z1) / 2); }, 'door'); void m;
    }
    k.scripts.push((a: Adventure) => {
      const q = a.p.pos;
      if (Math.abs(q.x - P.x) > P.half + 0.2 || q.z < P.z0 || q.z > P.z1) return;
      P.plates.forEach(([y0, y1], i) => {
        const u = mod(a.time - i * 1.75, P.T); if (u >= 3.35 && u - TICK < 3.35 && q.distanceTo(tmp.set(P.x, (y0 + y1) / 2, P.z0)) < 24) a.say('clunk', q);
        if (q.y + 1.5 > y0 && q.y < y1 && gap(a.time, i) < 0.62) a.zap();
      });
    });
    k.paint('walk'); box(P.x - 6, P.out - 0.8, P.z1, P.x + 6, P.out, P.z1 + 9);
    const inside = (y: number): Mark => (a) => { const q = a.p.pos; return Math.abs(q.x - P.x) < P.half + 0.3 && q.z > P.z0 && q.z < P.z1 && q.y > y && q.y < P.out; };
    trial(k, k.hat({ id: 'press', name: 'The Compactor', hint: 'A shaft in the north-east corner goes from under the floor to a balcony in the hangar. It was built for rubbish, and it is still working.', solve: 'From the landing under the hangar follow the walkway north-east. Watch the first pair of plates slam and open, then wall jump straight up: each pair opens a moment after the one below, so do not stop.' }, V(P.x + 2, P.out + 1.3, P.z1 + 5.6), V(P.x, y, P.z1 + 4)), [(a) => inside(-16)(a) && a.p.pos.y < -11, (a) => inside(-3)(a) && a.p.pos.y < 3, inside(8)], inside(-16));
  }
}
const tmp = new Vector3();
