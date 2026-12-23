import { BoxGeometry, Quaternion, SphereGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clean } from '../builder';
import type { HubLevel } from '../adventure';
import { Bull } from './bull';
import { canyon } from './hub1b';
import { EAST, HubKit, NORTH, tube, V, WEST } from './kit';
import { lessons } from './lessons';

/** Corral, fuel stop, a truck on its side: x0, z0, x1, z1, height. All of it off the beaten track. */
export const LITTER: [number, number, number, number, number][] = [
  [-47, 31, -31, 31.4, 1.5], [-31.4, 31.4, -31, 46, 1.5], [-41.4, 37, -38, 39, 1.9], [-37.4, 41, -35.4, 44, 1.9],
  [41.6, 40, 43.2, 41.2, 2.5], [38.6, 41.6, 40.2, 42.8, 2.5], [-13.6, -31.6, -8.6, -28.8, 2.1],
  // Poles, and a cactus or two.
  ...[[-9.4, 17.4], [8.4, 13.4], [9.4, -5.6], [-14.4, -1.6], [27.5, -8], [27.5, 11], [26.5, 31], [-44.6, 27], [37.4, 45.6], [47.4, 30], [-42.6, -31], [43.6, -30]].map(([x, z]): [number, number, number, number, number] => [x - 0.16, z - 0.16, x + 0.16, z + 0.16, 4.6]),
];

const UP = V(0, 1, 0), X = V(1, 0, 0), spin = new Quaternion();

/** The Golden Frontier: a ranching town on a mesa, under a planet too big for the sky. Jumps, the roll, the lasso and drones. */
export function buildHub1(): HubLevel {
  const k = new HubKit(), { box, pillar, launcher, spring } = k;
  k.paint('rock');

  // ───────────── The mesa and the town ─────────────
  // Four slabs, leaving a hole for the well.
  // They overlap a touch, so no daylight shows through the joins.
  box(-40, -4, -34, -14.5, 0, 40);
  box(-11.5, -4, -34, 40, 0, 40);
  box(-14.6, -4, -34, -11.4, 0, 8.5);
  box(-14.6, -4, 11.5, -11.4, 0, 40);
  for (const [x, z, r] of [[-34, 34, 15], [33, 33, 17], [34, -26, 13], [-32, -26, 14]]) pillar(x, 0, z, r, 4, 12);

  // Saloon with a porch, bank, general store, stable. Every roof can be stood on.
  k.paint('shack'); box(9, 0, 14, 22, 5, 27); k.paint('timber'); box(6, 2.15, 14, 9, 2.5, 27);
  for (const z of [14.4, 26.6]) box(6.2, 0, z - 0.2, 6.6, 2.15, z + 0.2);
  k.paint('adobe'); box(10, 0, -5, 24, 6.5, 5);
  k.paint('hull'); box(-26, 0, 18, -10, 6.4, 31); k.paint('crate'); box(-10, 0, 27.5, -6.8, 3.2, 31); box(-10, 0, 24.5, -8, 1.4, 27.5);
  k.paint('shack'); box(-30, 0, -16, -15, 3.6, -2); k.paint('crate'); box(-15, 0, -7, -12.6, 1.8, -3);
  // Things that stand about the edges of town, drawn by the view.
  k.paint('clear');
  for (const [x0, z0, x1, z1, h] of LITTER) box(x0, 0, z0, x1, h, z1);
  spring(5, 0, -8, 8.5);
  k.guide(V(-5.6, 0, 32.4), 0.9);
  // A ring between the big roofs, for the fun of it as much as the shortcut.
  k.hook(15.5, 12.4, 9.6);

  // ───────────── Top of the Tower ─────────────
  {
    const t = k.frame(20, 0, -21, NORTH);
    k.paint('timber');
    for (const f of [-5, 5]) for (const s of [-5, 5]) t.block(f - 0.7, f + 0.7, s - 0.7, s + 0.7, 0, 20);
    t.block(-5.7, 5.7, -5.7, 5.7, 9.4, 9.9);
    k.paint('tank'); t.round(0, 0, 25.4, 7.4, 5.4, 32);
    k.paint('crate');
    // Crates, then ledges up the east side.
    t.block(-12, -9, 1, 4, 0, 2.2);
    t.block(-12, -8, 7.5, 11.5, 0, 4.5);
    t.block(-6, -2, 11, 15, 0, 8);
    // Between two walls, straight up.
    const w = t.to(-2, 13, 8);
    k.paint('hull');
    w.block(0, 6, -3.2, 3.2, -1.6, 0);
    for (const s of [-1, 1]) w.block(0.5, 6, s > 0 ? 2.2 : -3.2, s > 0 ? 3.2 : -2.2, -1.6, 9.4);
    w.block(6, 11, -3.2, 3.2, -1.6, 7);
    // Three platforms sail round the tank.
    for (let i = 0; i < 3; i++) {
      const c = t.P(0);
      k.mover(new BoxGeometry(5, 0.4, 3.4).translate(0, 16.8, 9.3), (s, b) => { b.pos.set(c.x, 0, c.z); b.quat.setFromAxisAngle(UP, s * 0.42 + (i * Math.PI * 2) / 3); });
    }
    k.paint('crate');
    t.block(-2, 2, -14.6, -10.8, 17.3, 18.9);
    t.block(-8.4, -4.4, -14.2, -10.4, 21.5, 23.1);
    const hat = k.hat({ id: 'tower', name: 'Top of the Tower', hint: 'The best view in town is from the water tank.', solve: 'Climb the crates and ledges on the east side, wall jump up the shaft, ride a platform round the tank, then double jump or backflip to the roof.' },
      t.P(0, 0, 26.6), t.P(-10, 2));
    // Once you've been high up, a pad at the bottom saves the walk.
    const pad = launcher(t.P(-9.5, -3), t.P(8.5, 13, 15), 4, 1.5, WEST);
    pad.off = true;
    k.scripts.push((a) => { if (pad.off && (a.has(hat) || (a.p.grounded && a.p.pos.y > 16 && a.p.pos.distanceTo(t.P(0, 0, 20)) < 18))) pad.off = false; });
  }

  // ───────────── Closing Time ─────────────
  {
    launcher(V(33, 0, 9), V(70, 18, -45), 8, 1.8, 0);
    // Dots in the air from the pad to the top of the hill, so the way up can be seen from town.
    k.prop('trail', V(0, 0, 0)).path = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return V(33 + 37 * t, 1 + 17.5 * t + 4 * 11 * t * (1 - t), 9 - 54 * t); });
    k.paint('rock'); box(61, 14, -54, 81, 18, -36); k.paint('road');
    k.road([V(71, 18, -37), V(71, 17.4, -30), V(74, 14.6, -16), V(82, 11.4, -2), V(82, 8.6, 14), V(72, 6.4, 28), V(65, 4.2, 42), V(65, 4.8, 50)], 5);
    // Posts to steer around.
    k.paint('rock');
    for (const [x, y, z] of [[72.4, 16, -22], [79, 13, -8], [84, 10, 6], [77.5, 7.6, 21]]) pillar(x, y + 2, z, 0.7, 4, 12);
    const e = k.frame(65, 1, 60, 0);
    e.block(-3.4, 30, -10, 10, -5, 0);
    // A line shack, with a shutter.
    k.paint('shack');
    for (const s of [-1, 1]) e.block(15, 24, s > 0 ? 2.5 : -9, s > 0 ? 9 : -2.5, 0, 5);
    e.block(22.8, 24, -2.5, 2.5, 0, 5);
    e.block(15, 24, -2.5, 2.5, 3.6, 5);
    const hat = k.hat({ id: 'closing', name: 'Closing Time', hint: 'Step on the plate and the door down the hill starts to shut. Running is too slow.', solve: 'Take the pad on the east edge up the hill. Hold crouch and press dive to roll down the slope, press dive again for speed, cross the plate at full tilt and fly off the end of the road through the door.' },
      e.P(20, 0, 1.1), V(71, 18, -45));
    const plate = k.prop('plate', V(74.4, 14.62, -16), 4.6, 0.4);
    plate.b = 0.2;
    let shut = 1;
    const T = 9;
    const inside = (p: Vector3) => Math.abs(p.x - 65) < 2.6 && p.z > 74.6 && p.z < 83 && p.y < 5;
    let run = 0;
    e.slab(15.2, 15.9, -2.5, 2.5, 0, 3.6, (_, o) => { o[2] = 3.55 * (1 - shut); }, 'gate');
    k.scripts.push((a) => {
      const p = a.p.pos, on = p.z > -17.4 && p.z < -14.6 && p.x > 67.5 && p.x < 80.5 && p.y < 18.5 && p.y > 13;
      plate.a = run > 0 ? 1 : 0;
      if (on && run <= 0.1 && !a.has(hat)) { run = T; a.clock = { left: T, total: T }; a.say('tick', p, 2); }
      if (on && run > 0 && run < T - 1) { run = T; a.clock = { left: T, total: T }; }
      if (!a.clock) run = 0;
      if (run > 0) run = a.clock!.left;
      // Never shuts you in.
      const want = a.has(hat) || inside(p) ? 0 : run > 0 ? 1 - run / T : 1;
      if (want < shut) shut = Math.max(want, shut - 0.03); else shut = Math.min(want, shut + 0.02);
    });
    launcher(V(72, 1, 80), V(70, 18, -45), 10, 2.4, 0);
    launcher(V(58, 1, 70), V(32, 0.2, 28), 6, 1.4, -2.2);
  }

  // ───────────── The Big Wheel ─────────────
  {
    const w = k.frame(-40, 0, -8, WEST);
    k.paint('rock');
    w.block(-1, 18, -5, 5, -9.6, -8);
    // A net under the first one, with a way back up.
    w.spring(16.4, 3.4, -8, 10.5);
    w.hook(8, 0, 7.2);
    w.block(16.6, 27, -4, 4, -9.6, 0);
    w.hook(35, -1, 7.4); w.hook(47, 1.4, 7.9);
    w.block(55.6, 66, -4.5, 4.5, -4, 1);
    const c = w.P(78, 0, 11);
    k.paint('adobe'); w.block(75, 81, 4.4, 10, -6, 15); k.paint('rock');
    // Blades turn in line with your swing, off to one side so they never touch you.
    const arms = [0, Math.PI / 2].map((a) => new BoxGeometry(0.5, 16.6, 0.5).rotateX(a).translate(-2.2, 0, 0));
    const pegs = [0, 1, 2, 3].map((i) => new BoxGeometry(2.4, 0.22, 0.22).translate(-1.2, 8, 0).rotateX((i * Math.PI) / 2));
    const wheel = k.mover(mergeGeometries([...arms, ...pegs, tube(0.8, 0.8, 3).rotateZ(Math.PI / 2).translate(-3.2, 0, 0)].map(clean))!, (t, b) => { b.pos.copy(c); b.quat.setFromAxisAngle(UP, WEST).multiply(spin.setFromAxisAngle(X, t * 0.6)); });
    for (let i = 0; i < 4; i++) {
      const h = k.hook(0, 0, 0), a = (i * Math.PI) / 2;
      h.body = wheel; h.local = V(0, Math.cos(a) * 8, Math.sin(a) * 8);
    }
    w.block(88, 98, -4.5, 4.5, 6, 10);
    k.hat({ id: 'wheel', name: 'The Big Wheel', hint: 'West of town a windmill is turning. Its blades would hold a rope.', solve: 'Swing across the canyon on the gold rings. At the windmill, lasso a blade as it rises, ride it over the top and jump off onto the far roof.' },
      w.P(94, 0, 11.1), w.P(0));
    // The patch is behind the mill, on a rock with its back to town.
    w.hook(79, 18.6, 23.4);
    w.block(74.6, 84, 30.8, 37.8, 1, 5); w.block(74.6, 76, 30.8, 37.8, 5, 12.5); w.block(76, 84, 36.6, 37.8, 5, 11);
    k.patch('Windmill', w.P(77.2, 35.4, 6.2), 'Ride a windmill blade to the very top and leap sideways onto the mill itself. A ring hangs in the air behind it: swing from that to the rock that nobody in town can see.');
    launcher(w.P(82, 33, 5), V(-34, 0.2, 2), 12, 3, EAST);
    const b = w.P(95.6, -2.6, 10);
    launcher(b, V(-33, 0.2, 6), 9, 2.6, EAST);
  }

  // ───────────── Shoo, Fly ─────────────
  {
    const d = k.frame(-30, 0, -36, NORTH);
    d.block(-2, 23, -6, 6, -4, 0);
    for (let i = 0; i < 3; i++) d.drone(7 + i * 5.6, i % 2 ? 1.5 : -1.5, 1.1);
    for (let i = 0; i < 4; i++) d.drone(28 + i * 6.3, i % 2 ? 1.4 : -1.4, 0.3 + i * 0.3);
    d.block(51.5, 62, -5, 5, -4, 1);
    const m = d.to(74, 0, 1);
    k.paint('mast'); m.round(0, 0, 20.6, 1.1, 27, 16);
    k.paint('timber'); m.round(0, 0, 21, 3.4, 0.8); k.paint('rock');
    let u = 0.6;
    [0, 1.9, 2.1, 2.4, 2.7, 3, 3.1].forEach((du, i) => { u += du; const a = Math.PI + i * 0.98; m.drone(Math.cos(a) * 5.8, Math.sin(a) * 5.8, u); });
    k.hat({ id: 'fly', name: 'Shoo, Fly', hint: 'Drones circle the tall mast. Each bounce in a row goes higher than the last.', solve: 'Cross on the drones, then climb the spiral around the mast without touching down, holding jump on every bounce.' },
      m.P(0, 0, 22.2), d.P(1));
    launcher(m.P(1.9, 0, 21), V(-26, 0.2, -24), 7, 2.2, 0.7);
  }

  // ───────────── Pound for Pound ─────────────
  {
    const T = 34, spots = [V(17, 5, 21), V(17, 6.5, 0), V(-22, 3.6, -9), V(-53, 1, 24)];
    pillar(-53, 1, 24, 4.4, 5, 10);
    const hat = k.hat({ id: 'pound', name: 'Pound for Pound', hint: 'Pound the post in the main street, then the four others around town before time runs out.', solve: 'Pound the street post, then the saloon roof, the bank roof, the stable roof and the rock off the west edge, in any order.', shown: false },
      V(0, 1.4, 13), V(0, 0, 13));
    let left = 0;
    const posts = spots.map((q) => k.stake(q, (a) => { if (--left === 0) { a.clock = null; a.reveal(hat); } else a.say('tick', q); }, false));
    const first = k.stake(V(0, 0, 13), (a) => { left = 4; for (const s of posts) { s.down = false; s.prop.on = true; } a.clock = { left: T, total: T }; a.say('tick', first.pos, 2); });
    k.scripts.push((a) => {
      if (hat.shown || a.has(hat)) { hat.shown = true; if (left <= 0) for (const s of posts) s.prop.on = false; first.down = true; return; }
      if (left > 0 && !a.clock) { left = 0; first.down = false; for (const s of posts) s.prop.on = false; a.say('warn'); }
    });
  }

  // ───────────── The Dry Well (secret) ─────────────
  {
    k.paint('timber');
    for (const [x0, z0, x1, z1] of [[-15, 8, -11, 8.5], [-15, 11.5, -11, 12], [-15, 8.5, -14.5, 11.5], [-11.5, 8.5, -11, 11.5]]) {
      box(x0, -9.5, z0, x1, 1, z1);
    }
    k.paint('rock');
    // A cellar, a crawl, and a balcony under the edge of town.
    box(-26, -15.5, 3, -8, -14, 17);
    box(-26, -14, 3, -8, -9.5, 4); box(-26, -14, 16, -8, -9.5, 17); box(-9, -14, 4, -8, -9.5, 16);
    box(-26, -9.5, 3, -15, -8.5, 17); box(-11, -9.5, 3, -8, -8.5, 17); box(-15, -9.5, 3, -11, -8.5, 8); box(-15, -9.5, 12, -11, -8.5, 17);
    box(-26, -14, 4, -25, -9.5, 9); box(-26, -14, 11, -25, -9.5, 16); box(-26, -12.85, 9, -25, -9.5, 11);
    box(-36, -15.5, 8, -26, -14, 12); box(-36, -14, 8, -26, -11, 9); box(-36, -14, 11, -26, -11, 12); box(-36, -12.85, 9, -26, -11, 11);
    box(-50, -15.5, 4, -36, -14, 16);
    spring(-46, -14, 7, 17);
    k.hat({ id: 'well', name: 'The Dry Well', secret: true, hint: 'There has been no water in that well for years. So what is down there?', solve: 'Jump into the well by the store, crouch through the crawl space and walk out onto the balcony under the town. One crate there is falling apart: jump on top and ground pound it. The spring takes you home.' },
      V(-47, -12.7, 13), V(-47, -14, 9.4));
    k.crate(V(-47, -14, 13), 2.4, k.hats[k.hats.length - 1]); k.crate(V(-43.6, -14, 13.9), 2, undefined, 0.3); k.crate(V(-48.6, -14, 5.6), 2, undefined, -0.2);
  }

  // ───────────── Spurs Required (secret, boots) ─────────────
  {
    k.rail([12.6, 25.9, -21], [4, 25.6, -23], [-8, 22.4, -28], [-20, 19.4, -31], [-34, 18.6, -31]);
    const w = k.frame(-34, 18.6, -31, WEST);
    k.paint('poster'); w.block(1.5, 19, 3.2, 4.2, -4, 7); w.scuff(3, 17.5, 3.2, 2.2, 2.6); k.paint('rock');
    w.round(26, 1, 1, 3.4, 12, 12);
    k.hat({ id: 'spurs', name: 'Spurs Required', secret: true, needs: 'boots', hint: 'A rail leaves the top of the water tower. You would need the right boots.', solve: 'After beating the Bull, climb the tower, grind the rail off the roof, jump to the wall on the right, run along it and leap to the rock.' },
      w.P(26, 1, 2.2), V(12.6, 25.4, -21));
  }

  // ───────────── The Bull Ring ─────────────
  const c = V(0, 8, -96), R = 24;
  k.paint('timber'); k.profile([[-34, 0], [-40, 0], [-68, 8], [-73, 8]], -6, -4.5, 4.5, (z, y, x) => V(x, y, z));
  k.paint('arena'); pillar(c.x, c.y, c.z, R + 1.4, 7, 48);
  k.paint('fence', c);
  const bombs: Bull['bombs'] = [];
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, mid = V(Math.sin(a), 0, Math.cos(a));
    if (i) k.parts.push(...arc(c, R, a, Math.PI / n, 3));
    if (i % 2) {
      const pos = V(c.x + mid.x * (R - 1.3), c.y, c.z + mid.z * (R - 1.3));
      const body = k.mover(new SphereGeometry(1.15, 14, 10), (_, b) => { b.pos.set(pos.x, pos.y + 0.9, pos.z); }, 'bomb');
      bombs.push({ angle: a, pos, body, prop: k.prop('bomb', pos, 1, a), live: true });
    }
  }
  const boss = new Bull(k, c, R, bombs);
  // The gate, and a door that rises behind you.
  k.mover(new BoxGeometry(9, 7, 0.8), (_, b) => { b.pos.set(0, 3.5 - gate.a * 7.2, -39.5); }, 'gate');
  const gate = k.prop('gate', V(0, 0, -39.5), 9);
  k.mover(new BoxGeometry(12.4, 1.5, 1), (_, b) => { b.pos.set(0, c.y - 0.8 + closed * 1.55, c.z + R + 0.1); }, 'gate');
  let closed = 0;
  // For anyone who finds a way in over the wall before the gate opens.
  const out = launcher(V(c.x + 5, c.y, c.z + 17), V(0, 0.2, -28), 8, 1.8, 0);
  k.paint('timber');
  for (const x of [-1, 1]) box(x > 0 ? 4.5 : -6.5, -4, -40.5, x > 0 ? 6.5 : -4.5, 9, -38.5);
  k.scripts.push((a) => { out.off = a.open; gate.a = a.door; gate.b = a.found; closed += ((a.mode === 'fight' ? 1 : 0) - closed) * 0.06; });

  lessons(k);
  canyon(k, c);

  const way = k.rail([0, 9, -104], [0, 9.6, -110], [0, 13, -122], [6, 17, -150], [26, 20, -200], [60, 26, -260], [100, 40, -340]);
  way.hidden = true;
  const rematch = k.stake(V(-7, 8, -90), (a) => a.begin(), false, 'gong');
  return k.finish({
    index: 0, name: 'The Golden Frontier', spawn: V(0, 0, 36), spawnFacing: NORTH, killY: -30, boss,
    arena: { pos: c, radius: R - 2.5, name: 'Bull Ring', zoom: 13.5 },
    fence: k.ring(c, R - 0.1), rematch,
    gate: { pos: V(0, 3, -39.5), look: V(5, 6, -14) },
    gear: { kind: 'boots', name: 'Spur Boots', how: 'Land on rails to grind. Jump along walls to run', prop: k.prop('boots', c, 1, 0, false) },
    exit: { how: 'Ride the rail out', open: (_, on) => { way.hidden = !on; }, gone: (a) => a.p.rail === way && a.p.railS > 46 },
    tour: [
      [V(-46, 34, 66), V(4, 4, -10)],
      [V(26, 26, -52), V(0, 9, -96)],
      [V(-6, 5, 45), V(0, 2, 20)],
    ],
  });
}

/** A section of ring wall centred on angle `a`. */
function arc(c: Vector3, r: number, a: number, half: number, h: number) {
  const n = 4;
  return Array.from({ length: n }, (_, i) => {
    const at = a + half * ((i + 0.5) / n * 2 - 1), w = 2 * (r + 1) * Math.tan(half / n) + 0.02;
    return clean(new BoxGeometry(w, h, 1).translate(0, h / 2, r + 0.5).rotateY(at).translate(c.x, c.y, c.z));
  });
}
