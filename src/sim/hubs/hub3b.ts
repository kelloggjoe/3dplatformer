import { BoxGeometry, Quaternion, Vector3 } from 'three';
import { EAST, type HubKit, NORTH, SOUTH, V, WEST } from './kit';

const TICK = 1 / 120, mod = (x: number, n: number) => ((x % n) + n) % n, ease = (v: number) => v * v * (3 - 2 * v);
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
export const FELT: [number, number, number, 0 | 1 | 2][] = [[-22.5, 80, 0, 1], [-28.5, 77, 0.8, 0], [-34, 81, 1.6, 2], [-40, 77.5, 2.4, 0], [-40, 82.5, 3.2, 1], [-46, 80, 4, 2], [-46, 74.6, 5, 1]];
export const LAMPS = [{ a: V(-30, 0, -26), b: V(-23.5, 0, -31), w: 1.5 }, { a: V(-23.5, 0, -44), b: V(-31, 0, -38), w: 1.8 }, { a: V(-31, 0, -51), b: V(-23.5, 0, -51), w: 2.1 }, { a: V(-28, 0, -59), b: V(-28, 0, -69), w: 1.7 }, { a: V(-38, 0, -70), b: V(-38, 0, -62), w: 2 }, { a: V(-55, 0, -64), b: V(-46, 0, -69), w: 1.8 }];
export const lampAt = (t: number, i: number, out: Vector3) => { const l = LAMPS[i]; return out.lerpVectors(l.a, l.b, 0.5 - 0.5 * Math.cos(t * l.w + i * 1.3)).setY(LOW); }, BEAM = 2.3;
/** The die: where it starts, how big, how many turns, and how long each takes. */
export const DIE = { x: -65, z: 76, size: 5, turns: 5, rest: 1.15, roll: 0.62 };
/** The sign: middle of the figure, facing west. */
export const NEON = V(27.6, LOW, 44);
export const arm = (t: number, i: number) => { const u = 0.5 - 0.5 * Math.cos(t * 0.85 + i * Math.PI); return i ? [4.2 + Math.sin(u * 2.6) * 2.4, 2.6 + u * 7.6] : [-4.2 - Math.sin(u * 2.6) * 2.4, 9.6 + u * 8.4]; };

/** Street lamps, and bins by the walls. */
export const POSTS = [[-26, 62], [2, 72], [22, 64], [22, 100], [-8, 92], [15, 45], [-36, 48], [-52, 58], [-84, 58], [-92, 24], [-60, 8], [-44, -8], [-24, -14], [-76, -18], [-82, -50], [-30, -36], [36, 70], [58, 104], [40, 104], [-24, 104], [-70, 106]];
export const BINS = [[-47, 13], [-31, 17], [-37, 32], [-83, -6], [13, 81], [27, 76], [-6, 107.6], [15.4, 107.6], [-97.6, 40], [-97.6, -20], [27.4, 58], [27.6, 24], [-22.4, -40], [-22.6, -62], [57, 76], [-86, 109], [-40, 109], [48, 109]];
/** Parked, for years: where, which way, and what colour. */
export const CARS = [[44, 105, 1.5, 0], [25, 6, 0.1, 1], [-50, 62, 1.6, 2], [-97, 14, 0, 1], [-82, -44, 0.2, 0], [58, 92, 0, 2], [-24, 48, 1.5, 0], [17, 103, 0.2, 1]] as const;
export function backstreets(k: HubKit) {
  const { box, pillar, launcher } = k;
  // ───────────── The ground ─────────────
  k.paint('street');
  for (const [x0, z0, x1, z1] of LOTS) box(x0, LOW - 6, z0, x1, LOW, z1);
  WALLS.forEach(([x0, z0, x1, z1, top], i) => { k.paint(i % 3 === 1 ? 'street' : 'deco'); box(x0, LOW - 8, z0, x1, top, z1); });
  BLOCKS.forEach(([x0, z0, x1, z1, top], i) => { k.paint(i % 2 ? 'deco' : 'street'); box(x0, LOW, z0, x1, top, z1); });
  k.paint('clear'); for (const [x, z, a] of CARS) { const w = Math.abs(Math.cos(a)) > 0.7 ? [1.1, 2.6] : [2.6, 1.1]; box(x - w[0], LOW, z - w[1], x + w[0], LOW + 1.15, z + w[1]); }
  for (const [x, z] of POSTS) box(x - 0.2, LOW, z - 0.2, x + 0.2, LOW + 6.4, z + 0.2);
  for (const [x, z] of BINS) k.pillar(x, LOW + 1.3, z, 0.55, 1.4, 8);
  for (const [x, z, r, top] of DRUMS) pillar(x, top, z, r, top - LOW, 14);
  pillar(-50, 24, 96, 10, 24 - LOW, 8);
  for (const [x, z, yaw, w] of [[-27, 47, 2.35, 13], [-88, 62, 2.3, 14], [-86, -66, 0.9, 13]]) for (const s of [-0.3, 0.3]) { const a = x + Math.cos(yaw) * s * w - Math.sin(yaw) * 0.4, b = z - Math.sin(yaw) * s * w - Math.cos(yaw) * 0.4; box(a - 0.35, LOW, b - 0.35, a + 0.35, LOW + 14, b + 0.35); }

  // ───────────── Somebody shady ─────────────
  // An alley between two buildings, behind the bins, naturally.
  k.paint('steel'); box(-39.6, LOW, 21.6, -37.2, LOW + 1.7, 24); box(-46.6, LOW, 20, -44.6, LOW + 1.5, 21.8);
  k.stranger(V(-42, LOW, 22.2), WEST, 'Down on the streets, in the alley south-west of the plaza, behind the bins.');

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
    const cards = FELT.map(([x, z, y, c], i) => { const q = k.prop('felt', V(x, LOW + y, z), 1); q.c = c; const m = k.mover(new BoxGeometry(3.6, 0.6, 3.6).translate(0, -0.3, 0), (_, b) => { b.pos.set(x, LOW + y, z); }, 'none'); return { q, m, c, i }; });
    const hat = k.hat({ id: 'felt', name: 'Red and Black', hint: 'There is a hole in the road south of town. The way over it changes its mind every time you jump.', solve: 'Red squares and black squares swap each time you jump, so jump off one and the next will be there when you land. The gold ones never go: hop on the spot there if you need the other colour.' },
      V(-50.4, LOW + 7.4, 72.2), V(-15.5, LOW, 80));
    k.jar(hat, 4); const stood = new Set<number>();
    k.paint('deco'); box(-53, LOW - 6, 70, -48.6, LOW + 6.2, 74.4);
    k.scripts.push((a) => {
      const p = a.p.pos, here = p.x > -56 && p.x < -12 && p.z > 68 && p.z < 90 && p.y < LOW + 14;
      if (here) { for (const e of a.now) if (e.type === 'jump') { red = !red; a.say('tick', p, red ? 1 : 0); } if (a.p.grounded && p.x > -18 && p.y < LOW + 0.5) red = true; }
      if (a.p.grounded) { const i = cards.findIndex((q) => q.m === a.p.ground); if (i >= 0) stood.add(i); else if (p.y < LOW + 1) stood.clear(); }
      a.earn(hat, stood.size);
      for (const { q, m, c } of cards) { const on = c === 2 || (c === 0) === red; m.off = !on; q.a += ((on ? 1 : 0) - q.a) * 0.25; }
    });
  }

  // ───────────── Lights Out ─────────────
  {
    k.paint('steel'); box(-68.8, LOW, -72, -66.4, LOW + 14, -58);
    const hat = k.hat({ id: 'lights', name: 'Lights Out', hint: 'Behind the ballroom they do not like visitors. Somebody is always sweeping the alley with a light.', solve: 'From the launch pad behind the tower, go north up the alley and round behind the ballroom. Wait for each searchlight to swing away, then run through where it was.' },
      V(-63, LOW + 1.2, -66.4), V(-27, LOW, -20));
    k.jar(hat, 5); const past = new Set<number>();
    const spots = LAMPS.map((_, i) => k.prop('beam', lampAt(0, i, V(0, 0, 0)), BEAM)), q = V(0, 0, 0); let seen = 0;
    k.scripts.push((a) => {
      const p = a.p.pos, done = a.has(hat); let lit = false;
      spots.forEach((s, i) => { lampAt(a.time, i, q); s.pos.copy(q); s.on = !done; if (!done && Math.hypot(p.x - q.x, p.z - q.z) < BEAM && p.y < LOW + 6) lit = true; });
      // It counts if you came the way they're watching.
      if (a.p.grounded && p.y < LOW + 2) { spots.forEach((s, i) => { if (Math.hypot(p.x - (LAMPS[i].a.x + LAMPS[i].b.x) / 2, p.z - (LAMPS[i].a.z + LAMPS[i].b.z) / 2) < 6) past.add(i); }); if (p.z > -16) past.clear(); a.earn(hat, past.size); }
      if (lit && !seen) a.say('tick', p, 2);
      seen = lit ? seen + TICK : Math.max(0, seen - TICK * 0.5);
      for (const s of spots) s.a = lit ? 1 : 0;
      if (seen > 0.16) { seen = 0; past.clear(); a.earn(hat, 0); a.p.safe.set(-27, LOW, -19); a.p.facing = NORTH; a.zap(); }
    });
  }

  // ───────────── Loaded Dice ─────────────
  {
    const D = DIE, h = D.size / 2, T = D.rest + D.roll, back = V(0, 0, 0), q = new Quaternion(), step = new Quaternion(), axis = V(0, 0, 1), arm0 = V(0, 0, 0);
    let clock = -1, base0 = 0, dir = -1, tip = false; const base = new Quaternion();
    const m = k.mover(new BoxGeometry(D.size, D.size, D.size), (_, b) => {
      if (clock >= 0) clock += TICK;
      const n = Math.floor(Math.max(0, clock) / T), u = clock < 0 ? 0 : Math.max(0, (clock - n * T - D.rest) / D.roll), a = -dir * ease(Math.min(1, u)) * Math.PI / 2;
      // Over its leading edge, a quarter turn at a time.
      const cx = D.x + (base0 + n * dir) * D.size; arm0.set(-dir * h, h, 0).applyAxisAngle(axis, a);
      q.copy(base); for (let i = 0; i < n; i++) q.premultiply(step.setFromAxisAngle(axis, -dir * Math.PI / 2)); q.premultiply(step.setFromAxisAngle(axis, a));
      prop.pos.set(cx + dir * h + arm0.x, LOW - 1 + arm0.y, D.z);
      // What you stand on only slides: a spinning floor would fling whoever jumps off it. It isn't there while the die is on its corner.
      b.pos.set(prop.pos.x, LOW - 1 + h, D.z); tip = u > 0.16 && u < 0.8; b.off = tip; prop.path![0].set(q.x, q.y, q.z); prop.b = q.w; prop.a = clock < 0 ? 0 : 1;
      if (n >= D.turns) { base.copy(q); base0 += dir * D.turns; dir = -dir; clock = -1; }
    }, 'none');
    const prop = k.prop('die', V(D.x, LOW, D.z), D.size); prop.path = [back]; prop.b = 1;
    // The rails it runs on, over the hole.
    k.paint('steel'); for (const s of [-1.6, 1.6]) box(-94.5, LOW - 1.6, D.z + s - 0.25, -59, LOW - 1, D.z + s + 0.25);
    k.spring(-58, LOW, D.z, 6.5);
    k.paint('deco'); box(-99.9, LOW - 1, 71, -94, LOW + 6, 81);
    const hat = k.hat({ id: 'die', name: 'Loaded Dice', hint: 'A die the size of a house, on rails over a hole in the road, by the west wall. It rolls when somebody sits on it.', solve: 'Take the spring up onto the die. It shakes, then tips forward: jump just as it goes over, and land on top again. Five rolls takes you to the ledge.' },
      V(-97, LOW + 7.2, D.z), V(-57, LOW, D.z + 6));
    k.jar(hat, 4); const rode = new Set<number>();
    k.scripts.push((a) => {
      const p = a.p, on = p.grounded && p.ground === m;
      if (on && clock > 0) rode.add(base0 + dir * Math.floor(clock / T)); else if (p.grounded && !on && p.pos.y < LOW + 1) rode.clear();
      a.earn(hat, rode.size);
      if (on && clock < 0) { clock = 0; a.say('tick', m.pos, 0); }
      // Still sitting there when it goes over: off you come.
      if (tip && !p.grounded && p.vel.y <= 0.1 && Math.abs(p.pos.x - prop.pos.x) < h + 0.6 && Math.abs(p.pos.z - D.z) < h && Math.abs(p.pos.y - (LOW - 1 + D.size)) < 0.5) { p.knock(2, p.pos.z > D.z ? 9 : -9, 7); a.say('bonk', p.pos); }
      if (clock > 0) { const u = mod(clock, T); if (u >= D.rest && u - TICK < D.rest) a.say('crumble', m.pos); }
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
