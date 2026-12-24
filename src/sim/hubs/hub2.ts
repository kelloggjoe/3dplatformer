import { BoxGeometry, CylinderGeometry, Vector3 } from 'three';
import { dropship } from './dropship';
import type { HubLevel } from '../adventure';
import { Rail } from '../rail';
import { clean } from '../builder';
import { Body, Collider } from '../collision';
import { EAST, type Frame, HubKit, NORTH, sector, SOUTH, V, WEST } from './kit';
import { Train } from './train';
import { docks, QUAY, SEA } from './hub2b';

/** How far along the two rails that begin with a wire across them, as a share of the whole. */
export const WIRE = 0.72;
const mod = (x: number, n: number) => ((x % n) + n) % n;

/** What stands about on the plaza, drawn by the view: x0, z0, x1, z1, height. */
export const STALLS: [number, number, number, number, number][] = [
  [-38, 40.4, -32.4, 43, 2.7], [-29.4, 43.4, -24, 45.8, 2.7], [31.4, 43, 37, 45.6, 2.7], [23.4, 43.8, 28.6, 46.2, 2.7],
  [-19.4, -25.6, -14.6, -23.4, 2.7], [-39.4, -24.6, -37.4, -20.4, 0.1], [20.4, -25.2, 24.6, -23.2, 1.7], [26.4, 11, 28.4, 13.8, 1.8], [-8, 17.2, -7.2, 18, 7], [7, 25, 7.8, 25.8, 7],
];
/** Old apartment blocks along the edge of the plaza, tall enough that nobody looks for a way up: middle x, z, size, roof. */
export const BLOCKS: [number, number, number, number, number][] = [[12, 58, 15, 13, 19], [30, 59, 17, 14, 25], [-29, 58, 19, 13, 22], [54, 40, 13, 20, 21]];

/** Sunport: a railway plaza built out over the harbour. Rails and walls, at speed. */
export function buildHub2(): HubLevel {
  const k = new HubKit(), { box, pillar, launcher, spring } = k;
  k.paint('deck');

  // ───────────── The yard ─────────────
  box(-32, -4, -26, 32, 0, 40);
  // Pavement for the old town to stand on.
  box(-40, -4, 39, 40, 0, 52); box(39.9, -4, 29, 47.8, 0, 52);
  for (const [x, z, r] of [[-30, 36, 12], [30, 36, 12], [-32, -20, 11]]) pillar(x, 0, z, r, 4, 12);
  // Engine shed, and three water tanks behind it, off to one side of the view to the gate.
  k.paint('flats'); box(5.5, 0, -2, 18, 3.6, 10); k.paint('cargo'); box(2.5, 0, 2, 5.5, 1.8, 7);
  const tanks = [V(8.4, 6.2, -6.4), V(15.8, 6.2, -6.4), V(12.1, 6.2, -11.9)];
  k.paint('vat'); for (const [i, t] of tanks.entries()) if (i < 2) pillar(t.x, t.y, t.z, 3.2, 6.2, 24);
  k.paint('cargo');
  // Steps up to the loop line.
  box(-15, 0, 20, -10, 2.4, 26); box(-19.6, 0, 20, -15, 4.6, 26);
  box(8, 0, 19, 13, 2.4, 25); box(13, 0, 19, 18.4, 4.8, 25);
  k.paint('flats'); for (const [x, z, w, d, h] of BLOCKS) box(x - w / 2, QUAY, z - d / 2, x + w / 2, h, z + d / 2);
  k.paint('clear'); for (const [x0, z0, x1, z1, h] of STALLS) box(x0, 0, z0, x1, h, z1);
  k.paint('deck');

  // ───────────── Lane Change ─────────────
  {
    box(32, -4, 14, 38, 0, 26);
    const a = k.frame(38, 0, 20, EAST);
    const first = a.rail([2.6, 0, 0.9], [8, -1.8, 1.2], [14, 0, 1], [22, 0, 0.3], [30, 0, -0.4], [38, 0, -1]);
    // Wiggles first, wires after: whatever you have to jump is on a dead straight stretch.
    railBeam(k, first, first.length * WIRE);
    a.plat(46, 0, -2, 14, 14);
    const b = k.frame(84, -2, 27, SOUTH), W = 4.5;
    lanes(b, 78, W);
    // Stretches of lane that are shut. One hop is always enough.
    for (const [f, open] of [[24, 1], [41, 0], [57, -1]] as const) for (const l of [-1, 0, 1]) if (l !== open) fence(b, f, l * W);
    for (const l of [-1, 0, 1]) b.beam([69, l * W - 1.4, 1.3], [69, l * W + 1.4, 1.3]);
    b.plat(86, 0, -0.4, 14, 16);
    const c = k.frame(77, -2.4, 113, WEST);
    lanes(c, 88, W);
    // Carts on the line, coming the other way.
    [-1, 0, 1].forEach((l, i) => { for (let n = 0; n < 2; n++) cart(c, l * W, (t) => 92 - mod(t * 10 + i * 32 + n * 48, 96)); });
    c.plat(96, 0, -0.4, 14, 16);
    const hat = k.hat({ id: 'lanes', name: 'Lane Change', hint: 'East of the yard the line splits in three. The glass at the far end lifts for anyone who has been through all three rings, in order.', solve: 'Take the rail east, jumping the beam. On the triple track, hop between lanes through the first ring and the second, dodging the barriers. The third hangs over the last stretch, among the carts.' },
      c.P(98, 0, 0.8), V(35, 0, 20));
    k.jar(hat, 3);
    // Each hangs between two lanes, where a hop from one to the other goes.
    const halos = RINGS.map(([on, f, s]) => { const w = on ? c : b, q = k.prop('halo', w.P(f, s, HALO.up), HALO.r, w.h); return { w, f, s, q }; });
    let got = 0; const was = V(0, 0, 0);
    k.scripts.push((a) => {
      const p = a.p, now = p.pos, done = a.has(hat);
      if (!done && got < 3 && !p.rail && !p.grounded) {
        const { w, f, s } = halos[got], u = w.at(now), v = w.at(was);
        if (v[0] < f && u[0] >= f && u[0] - v[0] < 2 && Math.hypot(u[1] - s, now.y + 0.8 - halos[got].q.pos.y) < HALO.r - 0.15) a.earn(hat, ++got);
      }
      was.copy(now); halos.forEach(({ q }, i) => { q.a = done || i < got ? 1 : 0; q.b = !done && i === got ? 1 : 0; q.c = i; });
    });
    k.turn(a.P(46, 0, -2), 9, b.P(24)); k.turn(b.P(86, 0, -0.4), 9, c.P(24));
    launcher(c.P(99, -5, -0.4), V(-4, 0.2, 34), 14, 3, NORTH);
  }

  // ───────────── Shutter Canyon ─────────────
  {
    const w = k.frame(-32, 0, 8, WEST);
    // One wall with a floor under it, and a spring back up.
    w.block(-1, 18, -5, 3.4, -4.6, -3);
    w.spring(14.5, -3, -3, 5.5);
    k.paint('ad'); w.block(2.5, 15.5, 2.1, 3.3, -4.6, 7); k.paint('deck');
    w.plat(21.5, 0, 0, 8, 9);
    const z = w.to(25.5);
    for (let i = 0; i < 3; i++) wall(z, i, 0);
    z.plat(45, 0, 4, 11, 10);
    const s = z.to(50.5, 0, 4);
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? -1 : 1, f = 3 + i * 10.5, in0 = side > 0 ? 2.1 : -3.1;
      // A frame that stays put, so the opening always reads as a doorway.
      k.paint('cargo');
      for (const e of [f - 0.5, f + 11.5]) s.block(e - 0.3, e + 0.3, side > 0 ? 3.1 : -4.6, side > 0 ? 4.6 : -3.1, -5 + i * 2, 7.6 + i * 3.4);
      const b = s.slab(f, f + 11, in0, in0 + 1, -4 + i * 2, 7 + i * 3.4, (t, o) => { o[1] = side * 2.8 * (1 - shutter(t, i)); }, 'door');
      b.grip = true;
      // It slides, so the marks slide with it.
      { const e = s.h, F = Math.sin(e), G = Math.cos(e), at = (f: number, u: number) => V(F * f + G * side * 0.5, u, G * f - F * side * 0.5); k.scuff(at(-5, 0.9 + i * 0.6), at(5, 1.6 + i * 0.6), V(G * side, 0, -F * side), b); }
    }
    // A causeway just under the surface, for all of it to stand on.
    k.paint('quay'); w.block(20, 141, -9, 9, SEA - 3, SEA + 0.35); for (let i = 0; i < 4; i++) for (const e of [2.5, 14.5]) s.block(i * 10.5 + e - 1.2, i * 10.5 + e + 1.2, i % 2 ? -4.9 : 2.8, i % 2 ? -2.8 : 4.9, SEA - 3 - s.o.y, -5 + i * 2);
    k.paint('deck');
    s.plat(56.5, 0, 6, 13, 11);
    k.hat({ id: 'shutters', name: 'Shutter Canyon', hint: 'West of the yard the walls keep opening and closing. They keep good time.', solve: 'Run along the first wall, kick from wall to wall up the zigzag, then watch the four shutters close one after another and set off as the first one comes out.' },
      s.P(59, 0, 7.2), V(-30, 0, 8));
    launcher(s.P(60, -3.8, 6), V(-26, 0.2, 14), 30, 4.2, EAST);
  }

  // ───────────── The Rustler ─────────────
  {
    const outer = loop([[26.6, 5.7, 27], [26.6, 6.1, 18], [26.6, 8.5, 3], [26.6, 8.5, -12], [20, 8, -19], [8, 7, -20], [-8, 6, -20], [-20, 5.5, -19], [-26.6, 5.5, -12], [-26.6, 5, 8], [-26.6, 5, 27], [-20, 5, 34], [0, 5.5, 35], [20, 5.5, 34]]);
    const inner = loop([[22, 5.6, 25], [22, 6, 18], [22, 8.5, 3], [22, 8.5, -9.5], [17, 8, -14.8], [7, 7, -15.6], [-7, 6, -15.6], [-17, 5.5, -14.8], [-22, 5.5, -9.5], [-22, 5, 8], [-22, 5, 25], [-17, 5, 29.4], [0, 5.5, 30.4], [17, 5.5, 29.4]]);
    k.rails.push(outer, inner);
    const line = [outer, inner], thief = k.prop('thief', V(0, 5.5, 30)), at = V(0, 0, 0), t = V(0, 0, 0);
    const hat = k.hat({ id: 'rustler', name: 'The Rustler', hint: 'Somebody is riding the loop line round the yard with a hat that is not theirs.', solve: 'Climb the crates to the loop line and lean forward to catch up. The rustler hops to the other track three times when you get right behind: hop after them each time.', shown: false },
      V(0, 6.5, 30), V(-17, 4.6, 23));
    let on = 1, s = 0, rush = 0, dodges = 3, calm = 0, hop = 0, pace = 12.2;
    const from = V(0, 0, 0);
    k.scripts.push((a) => {
      const got = a.has(hat), p = a.p;
      thief.on = !got;
      if (got) return;
      const r = line[on];
      rush = Math.max(0, rush - TICK); hop = Math.max(0, hop - TICK * 2.2);
      // A thief who wants to be chased: ambles along when you're riding but nowhere near.
      const mine = p.rail === outer || p.rail === inner, away = mine && thief.pos.distanceTo(p.pos) > 26;
      pace += ((away ? 3 : 12.2) - pace) * 0.03;
      s = mod(s + (pace + (rush > 0 ? 8 : 0)) * TICK, r.length);
      r.at(s, at, t);
      thief.pos.copy(at);
      if (hop > 0) { thief.pos.lerp(from.add(tmp.copy(t).multiplyScalar(14 * TICK)), hop * hop * (3 - 2 * hop)); thief.pos.y += Math.sin(hop * Math.PI) * 2; }
      thief.yaw = Math.atan2(t.x, t.z);
      const d = thief.pos.distanceTo(p.pos);
      // Only from right behind: you have to follow them across each time.
      if (d < 7 && p.rail === line[on] && p.vel.x * t.x + p.vel.z * t.z > 0 && dodges > 0 && rush <= 0) {
        // Spooked: onto the other line, and a burst of speed.
        dodges--; rush = 1.5; hop = 1; calm = 0;
        from.copy(thief.pos);
        on = 1 - on; s = Math.max(0, line[on].nearest(thief.pos, 8, 6, 6));
        a.say('tick', thief.pos, 2);
      }
      calm = d > 34 ? calm + TICK : 0;
      if (calm > 8) dodges = 3;
      thief.a = dodges === 0 && rush <= 0 ? 1 : 0;
      // Only another rider can catch them: no grabbing from the crates.
      if (d < 2 && hop <= 0 && dodges === 0 && (p.rail || p.move === 'Rail jump')) { hat.pos.copy(p.pos).y += 0.8; hat.shown = true; }
    });
  }

  // ───────────── High Water ─────────────
  {
    const c = V(39, 0, -14);
    box(30, -4, -23, 48, 0, 14.1);
    // Three walls and a glass front, so you can see the whole climb from the yard.
    k.paint('tower'); box(30, 0, -23, 31, 30, -5); box(47, 0, -23, 48, 30, -5); box(31, 0, -23, 47, 30, -22);
    for (const [x0, y0, x1, y1] of [[31, 0, 37, 30], [41, 0, 47, 30], [37, 4, 41, 30]]) k.fences.push(new Body(new Collider(clean(new BoxGeometry(x1 - x0, y1 - y0, 0.4).translate((x0 + x1) / 2, (y0 + y1) / 2, -5.4))), 'fence'));
    k.prop('glass', V(39, 0, -5.4), 16).a = 30;
    // Back and forth along the back wall, then up between the side wall and a post, then one last run.
    k.paint('deck');
    const top = [1.7, 3.8, 6, 8.2, 10.4], ledge = (x0: number, x1: number, y: number) => box(x0, y - 0.8, -22, x1, y, -19.2);
    top.forEach((y, i) => (i % 2 ? ledge(42.4, 47, y) : ledge(31, 35.6, y)));
    box(35.6, 13.3, -22, 40.6, 17, -19.2);
    top.forEach((y, i) => { const l = i % 2 ? [42, 31.6] : [36, 46.4]; if (i < 4) k.scuff(V(l[0], y + 1.8, -22), V(l[1], y + 3.3, -22), V(0, 0, 1)); });
    k.scuff(V(41, 18.6, -22), V(45, 19.8, -22), V(0, 0, 1));
    ledge(43.8, 47, 18.6);
    const hat = k.hat({ id: 'water', name: 'High Water', hint: 'The glass tower by the yard floods when you touch the plate. The hat is at the top.', solve: 'Step on the plate, then zigzag up the back wall: run at the gap, jump, and hold the same direction to run along the wall to the next ledge. On the fifth ledge wall jump up to the post, then run the last gap to the hat.' },
      V(45.8, 19.8, -21.3), V(39, 0, 0));
    const plate = k.prop('plate', c.clone(), 2), water = k.prop('water', c.clone().add(V(0, 0, 0.3)), 16, 0, false);
    // The hat is boxed in until the water runs.
    const cage = k.mover(new BoxGeometry(3, 3.2, 2.7), (_, b) => { b.pos.set(45.5, 20.2, -20.6); }, 'door');
    let level = -1, run = false, shut = 0;
    /** The last ledge stood on: where the water sets you down if it catches you. */
    const back = V(39, 0, -1);
    k.mover(new BoxGeometry(4, 4, 0.5), (_, b) => { b.pos.set(39, 2 - (1 - shut) * 4.1, -5.4); }, 'door');
    k.scripts.push((a) => {
      const p = a.p.pos, inside = p.x > 31 && p.x < 47 && p.z > -22 && p.z < -5.5 && p.y < 31, got = a.has(hat);
      if (!run && !got && inside && a.p.grounded && Math.abs(p.x - c.x) < 2 && Math.abs(p.z - c.z) < 1 && p.y < 1) { run = true; level = -2.6; a.say('warn', p); }
      if (run && a.p.grounded && p.y > 1.2 && p.y > level + 0.2) back.copy(p);
      if (run && inside && p.y < level - 0.3) {
        // A slip costs a few seconds, never the climb: back on the last ledge, and the water drops away from it.
        a.p.safe.copy(back); a.p.facing = Math.PI; a.respawn();
        level = Math.min(level, back.y - 4);
      }
      if (!inside || got) run = false;
      if (!run) back.set(39, 0, -1);
      // It waits below the floor until you're off it, then keeps up with you: never far below, never in a rush.
      if (run) level += (back.y < 1 && level > -0.7 ? 0 : 0.5 + Math.max(0, p.y - level - 6) * 0.3) * TICK; else level = Math.max(-1, level - 14 * TICK);
      a.stage = inside && (run || p.y > 1) ? { yaw: Math.PI, pitch: 0.1, dist: 17, x: 39 } : null;
      // Seen from the side, nobody can judge how far off the wall they are. So up here there is only left, right and up.
      a.flat = run && p.y > 1.2;
      if (a.flat && a.p.state !== 'wall') { const d = -21.55 - p.z; p.z += Math.max(-6, Math.min(6, d * 10)) * TICK; if (a.p.state !== 'wallrun') a.p.vel.z = 0; }
      down.off = !got;
      plate.a = run || got ? 1 : 0;
      cage.off = run || got;
      shut += ((run && p.z < -8 ? 1 : 0) - shut) * 0.08;
      water.on = level > -0.9; water.pos.y = level;
    });
    const down = launcher(V(44.9, 18.6, -20.4), V(0, 0.2, 20), 18, 2.6, NORTH);
    // The patch: round the back of the tower, where only a run off the loop line goes.
    box(31.6, 7.4, -28, 37, 8.2, -23);
    // It only starts there. Up between the tower and the billboard behind it, to a hatch nobody can see from the ground.
    k.paint('ad'); box(31.6, 10.6, -27.4, 37, 27, -26.4); k.paint('deck'); box(37, 20.6, -26.4, 43, 21.4, -23); k.paint('ad'); box(37, 21.4, -27.4, 43.6, 27, -26.4); box(43, 21.4, -26.4, 43.6, 27, -23); k.paint('deck');
    k.patch('Wagon wheel', V(41.4, 22.6, -24.7), 'Ride the loop line north along the east side, hop off right at the tall shaft and run its outside wall round to the shelf behind it. Then wall jump up between the shaft and the back of the billboard, and look for the ledge near the top.');
  }

  // ───────────── Beat the Spark ─────────────
  {
    box(-44, -4, -27, -32, 0, -17);
    const a = k.frame(-44, 0, -22, WEST);
    const r = a.rail([2.6, 0, 0.9], [8, 2.4, 1.3], [15, -2.4, 1.3], [22, 0, 0.9], [29, 0, 0.4], [36, 0, -0.1], [44, 0, -0.6]);
    railBeam(k, r, r.length * WIRE);
    a.plat(51, 0, -1.4, 12, 9);
    const l = a.to(57, 0, -1.4);
    l.hook(8, 0, 7.2); l.hook(20, 1.5, 7.7);
    l.plat(35, 0, 0.5, 13, 13);
    const d = k.frame(a.P(92).x, -0.9, -28.5, NORTH);
    for (let i = 0; i < 4; i++) d.drone(5 + i * 6.4, i % 2 ? 1.5 : -1.5, 0.3 + i * 0.3);
    d.plat(36.5, 0, 1.2, 12, 12);
    const e = k.frame(a.P(92).x + 6, 0.3, -65, EAST);
    // Left first: the camera comes round from the south.
    for (let i = 0; i < 2; i++) wall(e, i, 0, -1);
    e.plat(33.5, 0, 2, 9, 10);
    const top = e.P(38, 0, 2);
    k.paint('flyover'); k.road([top, V(top.x + 6, 2, -65), V(top.x + 20, -2, -67), V(top.x + 34, -5, -61), V(top.x + 46, -6, -62)], 4);
    const f = k.frame(top.x + 46, -6, -62, EAST);
    k.paint('deck'); f.block(-0.2, 18, -8, 8, -2, 0); k.paint('cargo');
    for (const s of [-1, 1]) f.block(7, 14, s > 0 ? 2.5 : -7, s > 0 ? 7 : -2.5, 0, 4.6);
    f.block(13, 14, -2.5, 2.5, 0, 4.6); k.paint('deck');
    const hat = k.hat({ id: 'spark', name: 'Beat the Spark', hint: 'Light the fuse at the north-west corner, then get to the far end and stamp it out.', solve: 'Cross the plate and go: rail, two rings, four drones, two walls, then roll down the hill and ground pound the post before the spark gets there.' },
      f.P(10.8, 0, 1.1), V(-37, 0, -22));
    const T = 29, plate = k.prop('plate', V(-41, 0, -22), 5, WEST), spark = k.prop('spark', V(-41, 0, -18), 1, 0, false);
    const way = [a.P(0, 5), a.P(51, 6), a.P(92, 7, -1), d.P(18, 4, 3), d.P(34, -5.7, 1.35), d.P(42.2, -5.7, 1.35), e.P(-1, -5.6, 0.9), e.P(16, -4.6, 6), e.P(33, 0, 2.3), top.clone().add(V(20, -3.6, 1)), f.P(-6, 3, 1), f.P(3, 0, 0.3)];
    const cum = [0]; for (let i = 1; i < way.length; i++) cum.push(cum[i - 1] + way[i].distanceTo(way[i - 1]));
    k.prop('fuse', V(0, 0, 0)).path = way;
    let left = 0, shut = 1, out = false;
    f.slab(7.2, 7.8, -2.5, 2.5, 0, 3.6, (_, o) => { o[2] = -3.65 * (1 - shut); }, 'door');
    const home = f.P(10.5), post = k.stake(f.P(3), (g) => { if (left > 0) { out = true; left = 0; g.clock = null; g.say('open', home, 0); } });
    k.scripts.push((g) => {
      const p = g.p.pos, on = Math.abs(p.x + 41) < 1.2 && Math.abs(p.z + 22) < 5 && p.y < 1.5 && p.y > -0.5, got = g.has(hat);
      if (on && !got && (left <= 0 || left < T - 1)) { left = T; out = false; post.down = false; g.clock = { left: T, total: T, stays: true }; g.say('tick', p, 2); }
      if (left > 0) {
        if (!g.clock) { left = 0; g.say('boom', way[way.length - 1]); } else left = g.clock.left;
      }
      plate.a = left > 0 ? 1 : 0;
      spark.on = left > 0;
      if (left > 0) {
        const s = (1 - left / T) * cum[cum.length - 1]; let i = 1;
        while (i < cum.length - 1 && cum[i] < s) i++;
        spark.pos.lerpVectors(way[i - 1], way[i], Math.min(1, (s - cum[i - 1]) / (cum[i] - cum[i - 1])));
      }
      // Pound the post and the shed opens for good.
      if (!out && left <= 0) post.down = false;
      const want = got || out || p.distanceTo(home) < 4 ? 0 : 1;
      shut += Math.max(-0.05, Math.min(0.05, want - shut));
    });
    launcher(f.P(16, -5.5), V(-20, 0.2, -10), 12, 2.2, SOUTH);
  }

  // ───────────── Tapped Out (secret) ─────────────
  {
    const t = tanks[2];
    k.paint('vat', V(t.x, 0, t.z));
    k.parts.push(sector(2.5, 3.2, 0, Math.PI, 0, 6.2).translate(t.x, 0, t.z), sector(2.5, 3.2, Math.PI, Math.PI * 2, 0, 6.2).translate(t.x, 0, t.z));
    const lid = k.mover(new CylinderGeometry(2.5, 2.5, 0.4, 24), (_, b) => { b.pos.set(t.x, 6, t.z); }, 'crack');
    const hat = k.hat({ id: 'tank', name: 'Tapped Out', secret: true, hint: 'Three water tanks. One of them sounds hollow.', solve: 'Climb the engine shed, hop onto the tanks and ground pound the cracked lid of the one at the back.' }, V(t.x, 1.2, t.z), V(3, 3.6, 0));
    k.stake(V(t.x, 6.2, t.z), (a) => { lid.off = true; a.say('crumble', t); a.say('boom', t); }, true, 'blank');
    k.scripts.push((a) => { if (a.has(hat)) lid.off = true; });
    spring(t.x + 1, 0, t.z + 1, 8.5);
  }

  // ───────────── Updraft (secret, poncho) ─────────────
  {
    k.paint('deck'); box(-46, -4, 30, -38, 0, 40);
    k.vent(-44, 0, 35, 2.3, 15, 12);
    // Off the top of the wind onto a rail that hangs in the air, down it, and off the end with the poncho open.
    const sky = new Rail([V(-51, 11.5, 38), V(-64, 9.2, 41), V(-80, 7.2, 46), V(-95, 6.4, 53), V(-112, 6.6, 62), V(-125, 7.8, 69)]);
    sky.oneWay = true; k.rails.push(sky);
    // Too far from anything for a poncho, except the end of that rail.
    const c = V(-159, -3, 89);
    pillar(c.x, c.y, c.z, 5.6, 7, 14);
    k.vent(c.x, c.y, c.z, 2.6, 18, 13);
    launcher(c.clone().add(V(3.8, 0, -1.2)), V(-42, 0.1, 32), 16, 4.2, NORTH);
    const hat = k.hat({ id: 'updraft', name: 'Updraft', secret: true, needs: 'poncho', hint: 'A hat floats far out over the sea to the south-west, past the end of a rail that starts in mid-air.', solve: 'After beating the train, open the poncho over the vent on the south-west corner, ride it up and glide onto the rail that hangs in the air. Jump off the end, open the poncho and make for the second column. It lifts you to the hat.' },
      c.clone().setY(15.6), V(-41, 0, 35));
    k.jar(hat, 1); let rode = false;
    k.scripts.push((a) => { if (a.p.rail === sky && a.p.railS > sky.length * 0.8) rode = true; else if (a.p.grounded && a.p.pos.x > -140) rode = false; a.earn(hat, rode ? 1 : 0); });
  }

  docks(k);
  k.guide(V(-7.2, 0, 32), 0.9);

  // ───────────── The Outlaw Train ─────────────
  const c = V(0, 8, -116), boss = new Train(k, c);
  k.paint('cargo');
  for (const x of [-1, 1]) box(x > 0 ? 4.5 : -6.5, -4, -28, x > 0 ? 6.5 : -4.5, 9, -26);
  k.paint('deck'); box(-6.5, -4, -38, 6.5, 0, -26);
  k.mover(new BoxGeometry(9, 7, 0.8), (_, b) => { b.pos.set(0, 3.5 - gate.a * 7.2, -27); }, 'door');
  const gate = k.prop('gate', V(0, 0, -27), 9);
  const there = launcher(V(0, 0, -34), c.clone().add(V(0, 0.1, 9)), 16, 2.6, NORTH), back = launcher(c.clone().add(V(-9, 0, 6)), V(0, 0.2, -10), 16, 2.6, SOUTH);
  k.scripts.push((a) => { gate.a = a.door; gate.b = a.lamps < 0 ? a.found : a.lamps; there.off = a.door < 1; back.off = a.mode !== 'explore'; });
  const wind = k.vent(c.x, c.y, c.z, 2.6, 46, 13);
  wind.on = false;
  const rematch = k.stake(c.clone().add(V(9, 0, 6)), (a) => a.begin(), false, 'gong');
  dropship(k, V(13, 0, 32), EAST);
  return k.finish({
    index: 1, name: 'Sunport', spawn: V(0, 0, 36), spawnFacing: NORTH, killY: -15.4, boss,
    arena: { pos: c, radius: 14, name: 'Turntable', zoom: 14 },
    fence: k.ring(c, 28.6, 30), rematch,
    gate: { pos: V(0, 3, -27), look: V(6, 6, -4) },
    gear: { kind: 'poncho', name: 'Poncho', how: 'Jump again in the air and hold to glide. Vents carry you up', prop: k.prop('poncho', c, 1, 0, false) },
    exit: { how: 'Ride the vent out', open: (_, on) => { wind.on = on; }, gone: (a) => a.p.state === 'glide' && a.p.pos.y > c.y + 24 && Math.hypot(a.p.pos.x - c.x, a.p.pos.z - c.z) < 14 },
    tour: [
      [V(-54, 27, 22), V(8, 3, -8)],
      [V(-34, 26, -70), V(4, 9, -114)],
      [V(-7, 7, 47), V(0, 4, 20)],
    ],
  });

  /** One wall of a zigzag: right, left, right, each 2 m higher. */
  function wall(f: Frame, i: number, u: number, first = 1) {
    const at = 3 + i * 10.5, side = (i % 2 ? -1 : 1) * first;
    k.paint('ad'); f.block(at, at + 12, side > 0 ? 2.1 : -3.3, side > 0 ? 3.3 : -2.1, u - 5 + i * 2, u + 7 + i * 3.4);
    // Built up off the sea bed, like everything else out here.
    { const foot = SEA - 3 - f.o.y; k.paint('quay'); f.block(at + 0.4, at + 11.6, side > 0 ? 1.7 : -3.7, side > 0 ? 3.7 : -1.7, foot, u - 5 + i * 2); }
    k.paint('deck');
    f.scuff(at + 0.6, at + 11, side * 2.1, u + 2.4 + i * 3.25, u + 3.1 + i * 3.25);
  }
}

const TICK = 1 / 120, tmp = new Vector3();
/** 1 when shutter `i` is out and can be run on. They close in a wave you can run with. */
export const shutter = (t: number, i: number) => { const u = mod(t - i * 0.92, 3.1); return Math.min(1, u / 0.2) * Math.max(0, Math.min(1, (2.05 - u) / 0.2)); };

const loop = (p: [number, number, number][]) => new Rail(p.map((q) => V(...q)), true);

/** On the first triple track or the second, how far along, and how far to the side. */
export const RINGS: [on: 0 | 1, f: number, s: number][] = [[0, 32.5, 2.25], [0, 49.5, -2.25], [1, 44, 2.25]];
export const HALO = { up: 3.4, r: 2.2 };

function railBeam(k: HubKit, r: Rail, s: number) {
  const p = V(0, 0, 0), t = V(0, 0, 0);
  r.at(s, p, t);
  const x = t.z, z = -t.x;
  k.laser(V(p.x + x * 1.6, p.y + 0.75, p.z + z * 1.6), V(p.x - x * 1.6, p.y + 0.75, p.z - z * 1.6));
}
function lanes(f: Frame, len: number, w: number) { for (const l of [-1, 0, 1]) f.rail([2.6, l * w, 0.8], [len / 3, l * w, 1], [(len * 2) / 3, l * w, 0.8], [len, l * w, 0.6]); }
/** Too tall to jump. */
function fence(f: Frame, at: number, s: number) { for (const u of [0.6, 1.8, 3, 4.2]) f.beam([at, s - 1.5, u], [at, s + 1.5, u]); }
function cart(f: Frame, s: number, at: (t: number) => number) {
  const fx = f.P(1).sub(f.P(0));
  for (const u of [0.7, 1.8, 3, 4.2]) {
    const a = f.P(0, s - 1.3, u), b = f.P(0, s + 1.3, u);
    // Off the line for the last few metres at either end, so nobody is caught on the platform.
    f.k.laser(a.clone(), b.clone(), (t) => at(t) > 20 && at(t) < 88, (t, l) => { let d = at(t); if (d < 20 || d > 88) d = -4000; l.a.copy(a).addScaledVector(fx, d); l.b.copy(b).addScaledVector(fx, d); });
  }
}
