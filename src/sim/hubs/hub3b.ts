import { BoxGeometry, Quaternion } from 'three';
import { EAST, type HubKit, NORTH, SOUTH, V, WEST } from './kit';
import { tumble } from './tumble';

const TICK = 1 / 120, mod = (x: number, n: number) => ((x % n) + n) % n;
/** The back streets, under everything he built. */
export const LOW = -28;
/** What there is to stand on down there: x0, z0, x1, z1. */
export const LOTS: [number, number, number, number][] = [
  [-100, -20, 30, 66], [-100, -72, -20, -20], [-14, 66, 30, 112], [-100, 100, -14, 112], [-56, 66, -14, 70], [-100, 66, -94, 100], [-60, 66, -54, 100], [-18, 70, -14, 100], [30, 62, 64, 112], [-94, 84, -60, 100], [-54, 88, -18, 100], [-94, 66, -60, 68],
];
/** Buildings shoulder to shoulder round the outside: x0, z0, x1, z1, top. */
export const WALLS: [number, number, number, number, number][] = [];
{
  const row = (x0: number, z0: number, x1: number, z1: number, tops: number[], along: 'x' | 'z') => tops.forEach((t, i) => { const n = tops.length, a = i / n, b = (i + 1) / n, j = (i % 3) * 0.8; if (along === 'x') WALLS.push([x0 + (x1 - x0) * a, z0 - j, x0 + (x1 - x0) * b, z1 + j, t]); else WALLS.push([x0 - j, z0 + (z1 - z0) * a, x1 + j, z0 + (z1 - z0) * b, t]); });
  row(-114, -72, -99, 112, [4, 14, -2, 9, 18, 6, -4, 12, 20, 8, 15, 3], 'z');
  row(29, -20, 43, 62, [-10, -16, -8, -13, -9.5, -15], 'z'); row(63, 62, 77, 112, [-6, -12, -4], 'z');
  row(-114, 111, 77, 125, [6, 14, 2, 9, -3, -9, -6, -11, -7, -12, -5, -10], 'x'); row(42, 48, 77, 63, [-11, -7], 'x');
  row(-114, -87, -5, -71, [8, -2, 5, -6, -9, -13, -8], 'x'); row(-21, -72, -7, -19, [-12, -8, -14], 'z'); row(-8, -33, 43, -19, [-9, -15, -10], 'x');
}
/** Things in the way: x0, z0, x1, z1, top. */
export const BLOCKS: [number, number, number, number, number][] = [[-46, 6, -32, 20, -14], [-30, 26, -20, 40, -19], [-50, 24, -38, 33, -20.5], [-96, -12, -84, 4, -12], [14, 74, 26, 84, -20], [44, 72, 56, 78, -22]];
export const DRUMS: [number, number, number, number][] = [[0, 2, 15, -4.6], [-12.4, 21, 7.6, -4.6], [12.4, 21, 7.6, -4.6], [-72, 34, 15, -3.6], [-54, -42, 19, -3.6]];
export const REELS = [0, 1, 2].map((i) => V(-6 + i * 7, LOW, 106.5)), SEVEN = 4, BEATS = [0.62, 0.52, 0.44];
export const reel = (t: number, i: number) => Math.floor(mod(t / BEATS[i] + i * 1.7, 5));
/** Red and Black: x, z, height, and colour. 2 is always there. */
export const CARD = 3, FELT: [x: number, z: number, height: number, colour: 0 | 1 | 2, slide?: number][] = [[-22, 80, 0, 1], [-28, 76.6, 0.6, 0], [-33.6, 80.4, 1.2, 1], [-39.4, 77, 1.8, 0], [-45, 80.6, 2.4, 2], [-50.4, 84.4, 3.2, 1, 1.6], [-44.6, 86, 4.2, 0], [-38.6, 83.4, 5.2, 1], [-33, 86, 6.2, 0, 1.6], [-28.6, 81.2, 7.2, 1], [-34, 76.4, 8.2, 0], [-40.6, 73.8, 9, 1]];
/** How far a sliding card is from the middle of its run. */
export const drift = (t: number, i: number) => (FELT[i][4] ?? 0) * Math.sin(t * 1.5 + i);
/** Seconds a coloured card will carry anybody. */
export const HOLD = 1.5;
export const ROLLER: [number, number, number][] = [[-82, 30, -80], [-98, 28, -82], [-116, 25, -74], [-128, 22, -56], [-126, 19.4, -36], [-130, 16.8, -16], [-141, 14.2, 2], [-139, 11.4, 24], [-128, 8.8, 42], [-129, 5.6, 64], [-142, 2.6, 80], [-146, -0.4, 102], [-136, -3.4, 120], [-120, -5.4, 134]];
/** Slow to start and gentle to land. */
const topple = (u: number) => u * u * (3 - 2 * u);
const LET_GO = 0.16, CATCH = 0.72;
/** The die: where it starts, how big, how many turns, and how long each takes. */
export const DIE = { x: -65, z: 76, size: 5, turns: 5, rest: 1.2, roll: 0.72 };
/** The sign: middle of the figure, facing west. */
export const NEON = V(27.6, LOW, 44);
export const arm = (t: number, i: number) => { const u = 0.5 - 0.5 * Math.cos(t * 0.85 + i * Math.PI); return i ? [4.2 + Math.sin(u * 2.6) * 2.4, 2.6 + u * 7.6] : [-4.2 - Math.sin(u * 2.6) * 2.4, 9.6 + u * 8.4]; };

/** Street lamps, and bins by the walls. */
export const POSTS = [[-26, 62], [2, 72], [22, 64], [22, 100], [-8, 92], [15, 45], [-36, 48], [-52, 58], [-84, 58], [-92, 24], [-60, 8], [-44, -8], [-24, -14], [-76, -18], [-82, -50], [-30, -36], [36, 70], [58, 104], [40, 104], [-24, 104], [-70, 106]];
export const BINS = [[-47, 13], [-31, 17], [-37, 32], [-83, -6], [13, 81], [27, 76], [-6, 107.6], [15.4, 107.6], [-97.6, 40], [-97.6, -20], [27.4, 58], [27.6, 24], [-22.4, -40], [-22.6, -62], [57, 76], [-86, 109], [-40, 109], [48, 109]];
/** Parked, for years: where, which way, and what colour. */
export const CARS = [[44, 105, 1.5, 0], [25, 6, 0.1, 1], [-50, 62, 1.6, 2], [-97, 14, 0, 1], [-82, -44, 0.2, 0], [58, 92, 0, 2], [-29.4, 48, 1.5, 0], [17, 103, 0.2, 1]] as const;
/** The one with steam coming out from under the hood. */
export const WRECK = 6;
export function backstreets(k: HubKit) {
  const { box, pillar, launcher } = k;
  // ───────────── The ground ─────────────
  k.paint('street');
  for (const [x0, z0, x1, z1] of LOTS) box(x0, LOW - 6, z0, x1, LOW, z1);
  WALLS.forEach(([x0, z0, x1, z1, top], i) => { k.paint(i % 3 === 1 ? 'street' : 'deco'); box(x0, LOW - 8, z0, x1, top, z1); });
  BLOCKS.forEach(([x0, z0, x1, z1, top], i) => { k.paint(i % 2 ? 'deco' : 'street'); box(x0, LOW, z0, x1, top, z1); });
  k.paint('clear'); for (const [i, [x, z, a]] of CARS.entries()) { if (i === WRECK) continue; const w = Math.abs(Math.cos(a)) > 0.7 ? [1.1, 2.6] : [2.6, 1.1]; box(x - w[0], LOW, z - w[1], x + w[0], LOW + 1.15, z + w[1]); }
  for (const [x, z] of POSTS) box(x - 0.2, LOW, z - 0.2, x + 0.2, LOW + 6.4, z + 0.2);
  for (const [x, z] of BINS) k.pillar(x, LOW + 1.3, z, 0.55, 1.4, 8);
  for (const [x, z, r, top] of DRUMS) pillar(x, top, z, r, top - LOW, 14);
  pillar(-50, 24, 96, 10, 24 - LOW, 8);
  for (const [x, z, yaw, w] of [[-27, 47, 2.35, 13], [-88, 62, 2.3, 14], [-86, -66, 0.9, 13]]) for (const s of [-0.3, 0.3]) { const a = x + Math.cos(yaw) * s * w - Math.sin(yaw) * 0.4, b = z - Math.sin(yaw) * s * w - Math.cos(yaw) * 0.4; box(a - 0.35, LOW, b - 0.35, a + 0.35, LOW + 14, b + 0.35); }

  // ───────────── Somebody shady ─────────────
  // An alley between two buildings, behind the bins, naturally.
  k.paint('steel'); box(-39.6, LOW, 21.6, -37.2, LOW + 1.7, 24); box(-46.6, LOW, 20, -44.6, LOW + 1.5, 21.8);
  k.stranger(V(-42, LOW, 22.2), WEST, 'Down on the streets, in the alley south-west of the plaza, behind the bins.');

  // ───────────── Overheated ─────────────
  // Parked, for years, and yet the engine's running. One good stomp and it's scrap.
  {
    const [x, z, yaw] = CARS[WRECK], q = k.prop('jalopy', V(x, LOW, z), 1, yaw), at = V(x, LOW + 1.15, z);
    const hat = k.hat({ id: 'jalopy', name: 'Overheated', secret: true, hint: 'One of the parked cars down on the back streets has smoke pouring out of it. Nobody has driven it in years.', solve: 'Go down to the streets south-west of the plaza, find the smoking car and ground pound it.', shown: false }, V(x + 4.7, LOW + 1.2, z + 0.4), V(x + 6, LOW, z + 5)), rest = hat.pos.clone();
    // What's left of it is low, but you can still stand on it.
    k.mover(new BoxGeometry(5.2, 1.15, 2.2).translate(0, 0.575, 0), (_, b) => { b.pos.set(x, LOW - 0.42 * Math.min(1, q.a * 6), z); }, 'none');
    const s = k.stake(at, (a) => { a.say('boom', at); a.say('smash', at); up = 0; if (a.p.pos.x > x + 0.6) rest.x = x - 4.7; }, true, 'blank'); s.reach = 2.7;
    // The hat comes out of the engine, over the top, and lands beside the wreck.
    let up = -1; const out = V(0, 0, 0);
    k.scripts.push((a) => { if (a.has(hat)) { hat.shown = true; s.down = true; } else if (up >= 0 && up < 1.35) { up += 1 / 120; const u = Math.min(1, Math.max(0, up - 0.2) / 1.1); out.set(x + Math.sign(rest.x - x) * 1.95, LOW + 1.3, z); hat.pos.lerpVectors(out, rest, u); hat.pos.y += 13 * u * (1 - u); if (up > 0.2) a.reveal(hat); } q.a = s.down ? Math.min(1, q.a + 1 / 120 / 0.9) : 0; });
  }

  // ───────────── Ways up ─────────────
  // Steam out of the gratings: fast, and tall enough to reach the roofs. And pads, for the hurried.
  for (const [x, z] of [[-34, 54], [-86, 10], [8, 60], [-30, -10]]) k.vent(x, LOW, z, 2.5, 36, 15);
  launcher(V(-29, LOW, 60), V(-16, 0.2, 26), 13, 3, NORTH); launcher(V(12, LOW, 63), V(12, 0.2, 26), 16, 3, NORTH); launcher(V(-94, LOW, 46), V(-86, 0.2, 38), 14, 3, EAST); launcher(V(-80, LOW, -26), V(-68, 0.2, -36), 9, 2.8, EAST); launcher(V(-41, LOW, -7), V(-22.6, 0.2, 17), 6, 2.8, SOUTH); launcher(V(58, LOW, 72), V(14, 0.2, 24), 18, 3.4, NORTH);
  // And down, off the end of a side street.
  launcher(V(22.8, 0, 17.4), V(20, LOW + 0.2, 56), 12, 2.8, SOUTH);

  // ───────────── Triple Seven ─────────────
  {
    k.paint('steel'); box(-12, LOW - 1, 108, 14, LOW + 13, 111.5);
    const order: number[] = [], stopped = [false, false, false], props = REELS.map((r, i) => { const q = k.prop('reel', r, 1); q.c = i; return q; });
    const hat = k.hat({ id: 'sevens', name: 'Triple Seven', hint: 'South end of the back streets, the biggest slot machine in the world is still running.', solve: 'Three reels, three buttons. Watch one go round and learn its beat, then ground pound its button as the 7 comes up. Get all three.', shown: false },
      V(1, LOW + 1.4, 102), V(1, LOW, 92));
    REELS.forEach((r, i) => k.stake(r.clone().setZ(97), (a) => {
      if (stopped[i] || a.has(hat) || hat.shown) return;
      // The jump takes a moment, so a hair early or late still counts. A miss sets the last one spinning again.
      if (![0, -0.13, 0.1].some((e) => reel(a.time + e, i) === SEVEN)) { a.say('bonk', r); const last = order.pop(); if (last !== undefined) stopped[last] = false; return; }
      stopped[i] = true; order.push(i); a.say('star', r, stopped.filter(Boolean).length); if (stopped.every(Boolean)) a.reveal(hat);
    }, true, 'button'));
    const pads = k.stakes.slice(-3);
    k.scripts.push((a) => {
      const done = a.has(hat) || hat.shown;
      props.forEach((q, i) => { const held = done || stopped[i], n = held ? SEVEN : reel(a.time, i); if (n !== q.a) { q.a = n; if (!held && a.p.pos.distanceTo(REELS[i]) < 12) a.say('tick', q.pos, -1); } q.b = done ? 2 : held ? 1 : 0; pads[i].down = held; });
    });
  }

  // ───────────── Red and Black ─────────────
  {
    let red = true;
    const cards = FELT.map(([x, z, y, c], i) => { const q = k.prop('felt', V(x, LOW + y, z), CARD); q.c = c; const card = { q, c, i, sat: 0, gone: 0, m: k.mover(new BoxGeometry(CARD, 0.6, CARD).translate(0, -0.3, 0), (t, b) => { b.pos.set(x + drift(t, i), LOW + y - (card?.sat > HOLD * 0.5 ? Math.abs(Math.sin(t * 45)) * 0.07 : 0), z); q.pos.copy(b.pos); }, 'none') }; return card; });
    const hat = k.hat({ id: 'felt', name: 'Red and Black', hint: 'There is a hole in the road south of town. The way over it changes its mind every time you jump.', solve: 'Red squares and black squares swap each time you jump, so jump off one and the next will be there when you land. Don\'t linger: a coloured card drops after a second or so. The gold one never goes: hop on the spot there if you need the other colour. After the gold one the way doubles back and climbs, and two of the cards slide.' },
      V(-49, LOW + 11.2, 72.2), V(-15.5, LOW, 80));
    k.jar(hat, 9); const stood = new Set<number>();
    k.paint('deco'); box(-51.4, LOW - 6, 70, -46.8, LOW + 10, 74.4);
    k.scripts.push((a) => {
      const p = a.p.pos, here = p.x > -56 && p.x < -12 && p.z > 68 && p.z < 92 && p.y < LOW + 20;
      if (here) { for (const e of a.now) if (e.type === 'jump') { red = !red; a.say('tick', p, red ? 1 : 0); } if (a.p.grounded && p.x > -18 && p.y < LOW + 0.5) red = true; }
      if (a.p.grounded) { const i = cards.findIndex((q) => q.m === a.p.ground); if (i >= 0) stood.add(i); else if (p.y < LOW + 1) stood.clear(); }
      a.earn(hat, stood.size);
      for (const w of cards) {
        const { q, m, c } = w, on = c === 2 || (c === 0) === red;
        if (c !== 2) { if (a.p.grounded && a.p.ground === m) { w.sat += TICK; if (w.sat > HOLD) { w.sat = 0; w.gone = 1.4; a.say('crumble', q.pos); } } else w.sat = Math.max(0, w.sat - TICK * 2); w.gone = Math.max(0, w.gone - TICK); }
        m.off = !on || w.gone > 0; q.a += ((m.off ? 0 : 1) - q.a) * 0.25; q.b = w.sat / HOLD;
      }
    });
  }

  // ───────────── High Roller ─────────────
  {
    tumble(k, { id: 'roller', name: 'High Roller', hint: 'A road of red carpet starts in the air behind the ballroom and goes right round the west side of town. It has holes in it.', solve: 'Take the pad on the west edge of the ballroom roof. Step on the red button, wait for the third light and roll. Jump the wires and the two gaps, land with crouch held, and press dive to be rolling again straight away. There is no time to spare.',
      way: ROLLER.map((q) => V(...q)), half: 3.4, time: 14.6, runs: [[0, 84, 0.9], [95, 166, 0], [178, 999, 0.9]], posts: [[52, -1.4], [70, 1.4], [194, 1.4], [208, -1.4]], wires: [34, 124, 226], road: 'carpet', deck: 'steel', legs: 'deco', foot: () => LOW - 30,
      home: [V(-14, 0.2, 26), 60, 6.4], again: [70, 7, V(-64, 0.2, -46)] });
    launcher(V(-74, 0, -50), V(-72, 30.2, -78), 9, 3, WEST);
  }

  // ───────────── Loaded Dice ─────────────
  {
    const D = DIE, h = D.size / 2, T = D.rest + D.roll, back = V(0, 0, 0), q = new Quaternion(), step = new Quaternion(), axis = V(0, 0, 1), arm0 = V(0, 0, 0);
    let clock = -1, base0 = 0, dir = -1, over = 0, hit = -1; const base = new Quaternion();
    const m = k.mover(new BoxGeometry(D.size, D.size, D.size), (_, b) => {
      if (clock >= 0) clock += TICK;
      const n = Math.floor(Math.max(0, clock) / T), u = clock < 0 ? 0 : Math.max(0, (clock - n * T - D.rest) / D.roll), a = -dir * topple(Math.min(1, u)) * Math.PI / 2;
      // Over its leading edge, a quarter turn at a time.
      const cx = D.x + (base0 + n * dir) * D.size; arm0.set(-dir * h, h, 0).applyAxisAngle(axis, a);
      q.copy(base); for (let i = 0; i < n; i++) q.premultiply(step.setFromAxisAngle(axis, -dir * Math.PI / 2)); q.premultiply(step.setFromAxisAngle(axis, a));
      prop.pos.set(cx + dir * h + arm0.x, LOW - 1 + arm0.y, D.z);
      // Solid while it's sitting. While it's going over there's nothing to stand on: be in the air, or be thrown.
      over = u; b.off = u > LET_GO && u < CATCH; b.pos.set(cx + (u >= CATCH ? dir * D.size : 0), LOW - 1 + h, D.z);
      // It shivers, harder and harder, before it goes.
      const left = u ? 0 : D.rest - (clock - n * T); if (clock >= 0 && left < 0.6) prop.pos.x += Math.sin(clock * 70) * 0.07 * (1 - left / 0.6);
      prop.path![0].set(q.x, q.y, q.z); prop.b = q.w; prop.a = clock < 0 ? 0 : 1;
      if (n >= D.turns) { base.copy(q); base0 += dir * D.turns; dir = -dir; clock = -1; }
    }, 'none');
    const prop = k.prop('die', V(D.x, LOW, D.z), D.size); prop.path = [back]; prop.b = 1;
    // The rails it runs on, over the hole.
    k.paint('steel'); for (const s of [-1.6, 1.6]) box(-94.5, LOW - 1.6, D.z + s - 0.25, -59, LOW - 1, D.z + s + 0.25);
    k.spring(-58, LOW, D.z, 6.5);
    k.paint('deco'); box(-99.9, LOW - 1, 71, -94, LOW + 6, 81);
    const hat = k.hat({ id: 'die', name: 'Loaded Dice', hint: 'A die the size of a house, on rails over a hole in the road, by the west wall. It rolls when somebody sits on it.', solve: 'Take the spring up onto the die. It shakes, then tips forward: jump just as it goes over, and land on top again. The glass on the ledge only lifts for somebody who stayed on for all five rolls.' },
      V(-97, LOW + 7.2, D.z), V(-57, LOW, D.z + 6));
    k.jar(hat, DIE.turns); const rode = new Set<number>();
    k.scripts.push((a) => {
      const p = a.p, on = p.grounded && p.ground === m;
      if (on && clock > 0) rode.add(base0 + dir * Math.floor(clock / T)); else if (p.grounded && !on && p.pos.y < LOW + 1) rode.clear();
      a.earn(hat, rode.size);
      if (on && clock < 0) { clock = 0; a.say('tick', m.pos, 0); }
      const n = Math.floor(Math.max(0, clock) / T);
      if (over > LET_GO && hit !== n) {
        // Caught by it: on top and not jumping, or in the way of the corner.
        arm0.set(p.pos.x, p.pos.y + 0.5, p.pos.z).sub(prop.pos).applyQuaternion(q.clone().invert());
        const low = p.pos.y < LOW + 1.2 ? 0.45 : 0.1;
        if (p.vel.y < 1 && (over < 0.3 && p.pos.y < LOW + D.size - 1 + 0.12 || over < 0.6) && Math.max(Math.abs(arm0.x), Math.abs(arm0.y), Math.abs(arm0.z)) < h + low) { hit = n; p.knock(dir * 11, 0, 7); a.say('bonk', p.pos); }
      }
      if (clock < 0) hit = -1;
      if (clock > 0) { const u = mod(clock, T); for (const s of [0.6, 0.4, 0.2]) if (u < D.rest - s && u + TICK >= D.rest - s) a.say('tick', m.pos, 1); if (u >= D.rest && u - TICK < D.rest) a.say('crumble', m.pos); }
      // Left it at the far end: it comes home by itself.
      if (clock < 0 && base0 !== 0 && p.pos.x > -62 && p.grounded) clock = 0;
    });
  }

  // ───────────── Neon Cowboy ─────────────
  {
    const N = NEON, prop = k.prop('cowboy', N, 1);
    k.paint('steel');
    // Belt, shoulders and hat brim: glass tubes, thick enough to stand on.
    box(N.x - 2.6, LOW + 9.2, N.z + 1.2, N.x + 1.4, LOW + 9.8, N.z + 3.6);
    box(N.x - 2.8, LOW + 19.4, N.z - 4.6, N.x + 1.4, LOW + 20, N.z + 4.6);
    const hands = [0, 1].map((i) => k.mover(new BoxGeometry(3, 0.6, 3).translate(0, -0.3, 0), (t, b) => { const [s, y] = arm(t, i); b.pos.set(N.x - 1.4, LOW + y, N.z + s); prop.path![i].set(0, y, s); }, 'none'));
    prop.path = [V(0, 0, 0), V(0, 0, 0)];
    const hat = k.hat({ id: 'neon', name: 'Neon Cowboy', hint: 'He waves at everybody who comes down the back streets. Up close, those arms are big enough to stand on.', solve: 'Step onto his low hand at the bottom of its wave, ride it to the top and jump across to his belt. Catch the other hand there, ride it up, and jump onto the brim of his hat.' },
      V(N.x - 0.6, LOW + 21.3, N.z), V(N.x - 9, LOW, N.z + 6));
    k.jar(hat, 2); const held = new Set<number>();
    k.scripts.push((a) => { if (!a.p.grounded) return; const i = hands.findIndex((m) => m === a.p.ground); if (i >= 0) held.add(i); else if (a.p.pos.y < LOW + 1) held.clear(); a.earn(hat, held.size); });
    launcher(V(N.x - 0.6, LOW + 20, N.z + 3.4), V(12, 0.2, 30), 8, 2.2, NORTH);
  }
}
