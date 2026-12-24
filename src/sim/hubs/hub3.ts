import { BoxGeometry, CylinderGeometry, Vector3 } from 'three';
import { dropship } from './dropship';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { HubLevel } from '../adventure';
import { clean } from '../builder';
import { Rail } from '../rail';
import { Vulture } from './vulture';
import { backstreets, LOW } from './hub3b';
import { EAST, HubKit, NORTH, sector, SOUTH, V, WEST } from './kit';

const mod = (x: number, n: number) => ((x % n) + n) % n;
const TICK = 1 / 120;
/** Geysers: how long each one blows, and how long until the next. */
export const BLOW = 2.5, BEAT = 2.3;
export const blowing = (t: number, i: number) => mod(t - i * BEAT, BEAT * 3) < BLOW;
/** Burning floors in the Long Drop, each with a hole or two: height, turning speed, holes, half the angle of a hole, starting angle. */
export const FANS: [y: number, rate: number, holes: number, half: number, at: number][] = [[26.5, 0, 1, 0.8, 1.4], [20.5, 0.75, 1, 0.72, 0], [14.5, -0.8, 2, 0.58, 1], [8, 0.8, 1, 0.95, 0], [6.4, -0.8, 1, 0.95, 0]];
/** Is this spot in the shaft over a hole? `slack` trims the edges. */
export const holed = (f: (typeof FANS)[number], t: number, x: number, z: number, slack = 0) => {
  const r = Math.hypot(x, z), step = (Math.PI * 2) / f[2], a = mod(Math.atan2(x, z) - f[4] - t * f[1] + step / 2, step) - step / 2;
  return r > 0.7 && Math.abs(a) < f[3] - (0.2 + slack) / r;
};
/** The eye of the vulture painted on the street. */
export const EYE = V(5, 0, 22);
export const SPIRE = V(-17, 0, 2);
/** The rock all three statues point at. */
export const SPOT = 2;
export const FIELD = V(38, 2, 86);
export const rock = (i: number) => V(FIELD.x + Math.sin((i * Math.PI) / 4) * 14, FIELD.y + [1, 3, 2, 0, 3, 1, 2, 0][i], FIELD.z + Math.cos((i * Math.PI) / 4) * 14);

/** The Lonesome Strip: casino rooftops round a hollow tower, joined by wind. */
/** Shop fronts round the south side of the street: bearing from its middle, width, height, what's inside. */
export const TOWN: [a: number, w: number, h: number, kind: 'saloon' | 'slots' | 'boots' | 'cards'][] = [[0.38, 10, 8, 'saloon'], [0.78, 9, 7, 'slots'], [-0.3, 7.6, 7, 'boots'], [-0.72, 7.6, 8.4, 'cards']];
/** The gap between two of them, where the bins are. */
export const ALLEY = -0.51;
export const front = (a: number) => V(Math.sin(a) * 26.3, 0, 14 + Math.cos(a) * 26.3);

export function buildHub3(): HubLevel {
  const k = new HubKit(), { box, pillar, launcher } = k;

  // ───────────── The mesa ─────────────
  k.paint('street');
  pillar(0, 0, 14, 26, 5, 14);
  box(-6.5, -4, -26, 6.5, 0, -8);
  // Steps and a lookout, so there's something to climb on the ground too.
  k.paint('dice');
  box(12, 0, 6, 18, 2.2, 14); box(15, 0, 0, 21, 4.4, 6);
  k.vent(-4.6, 0, 7, 2.6, 36.5, 13);
  // The old town, or what's left of it: he built the rest on top.
  for (const [a, w, h, kind] of TOWN) {
    const p = front(a), f = k.frame(p.x, 0, p.z, a);
    k.paint('wood');
    f.block(0, 5.5, -w / 2, w / 2, -6, h);
    // Each is the top of something that starts down on the street.
    k.paint('deco'); f.block(0.3, 5.2, -w / 2 + 0.3, w / 2 - 0.3, LOW - 1, -6); k.paint('wood');
    if (kind === 'slots') { k.paint('steel'); f.block(-1.1, 0, -3.3, 3.3, 0, 2.3); }
    else k.pillar(f.P(-0.75, w / 2 - 0.9).x, 1.15, f.P(-0.75, w / 2 - 0.9).z, 0.6, 1.15, 10);
  }
  { const p = front(ALLEY), f = k.frame(p.x, 0, p.z, ALLEY); k.paint('street'); f.block(-1, 5, -1.9, 1.9, -5, 0); k.paint('wood'); f.block(4.6, 5.4, -2.2, 2.2, -7, 6.5); }

  // ───────────── Bird's Eye ─────────────
  // His face is painted on the street. It's looking at you.
  {
    const hat = k.hat({ id: 'eye', name: 'Bird\'s Eye', secret: true, hint: 'The Vulture had his own face painted on the street, right where you came in. Look him in the eye.', solve: 'A small red light glows in the eye of the painted vulture near the start. Jump over it and ground pound.', shown: false }, V(EYE.x, 1.5, EYE.z), V(0, 0, 30));
    const s = k.stake(EYE, (a) => { a.say('poof', EYE); a.reveal(hat); }, true, 'glint'); s.reach = 1.3;
    k.scripts.push((a) => { if (a.has(hat)) { hat.shown = true; s.down = true; } });
  }

  // ───────────── The Long Drop ─────────────
  {
    const { x, z } = SPIRE, R = 5.2, gap = 0.34;
    const add = (r0: number, r1: number, a0: number, a1: number, y0: number, y1: number) => k.parts.push(sector(r0, r1, a0, a1, y0, y1).translate(x, 0, z));
    k.paint('deco', SPIRE);
    add(R, 7, gap, Math.PI, 0, 34); add(R, 7, Math.PI, Math.PI * 2 - gap, 0, 34); add(R, 7, -gap, gap, 3.6, 34);
    add(R, 9.4, 0, Math.PI, 32.8, 34); add(R, 9.4, Math.PI, Math.PI * 2, 32.8, 34);
    const fans = FANS.map(([y, , holes, half]) => { const q = k.prop('fan', V(x, y, z), R); q.b = half; q.c = holes; return q; });
    // Rising air all the way down: poncho open and you hang there, shut and you fall.
    k.vent(x, 1, z, R - 0.2, 30, 0.7).bare = true;
    const hat = k.hat({ id: 'drop', name: 'The Long Drop', hint: 'The big tower is hollow. The only way in is from the top, and the floors are hot.', solve: 'Ride the big wind to the top of the tower and drop in. Hold jump to hang in the air under the poncho, move round with the hole in the burning floor below, then let go to fall through. The last two floors turn opposite ways: go when the holes line up.' },
      V(x, 1.1, z), V(x + 8, 34, z + 2));
    let shut = 1;
    k.mover(new BoxGeometry(4.4, 3.6, 0.8), (_, b) => { b.pos.set(x, 1.8 - (1 - shut) * 3.7, z + 6.1); }, 'door');
    k.scripts.push((a) => {
      const q = a.p.pos, d = Math.hypot(q.x - x, q.z - z);
      FANS.forEach((f, i) => {
        const next = i === 0 || q.y < FANS[i - 1][0] - 0.8, pair = i === 4 && fans[3].a > 0.5;
        fans[i].yaw = f[4] + a.time * f[1];
        fans[i].on = q.y > f[0] - 1.2 || d > R;
        fans[i].a += (((next && (d < R || i === 0)) || pair ? (i === 4 && q.y > FANS[3][0] - 0.8 ? 0.55 : 1) : 0) - fans[i].a) * 0.08;
        if (d < R && q.y < f[0] - 0.1 && q.y > f[0] - 1.4 && !holed(f, a.time, q.x - x, q.z - z)) a.zap();
      });
      a.peer = d < R && q.y > 2 && q.y < 35 && !a.p.grounded ? 1 : 0;
      shut += Math.max(-0.03, Math.min(0.03, (a.has(hat) ? 0 : 1) - shut));
    });
  }

  // ───────────── First Flight ─────────────
  {
    const f = k.frame(23, 0, 21, EAST - 0.3);
    k.paint('street');
    f.block(0, 16, -7, 7, -4, 0);
    f.vent(8, 0, 0, 2.6, 13, 12);
    k.paint('wood');
    f.block(16, 25, -7, 7, -4, 8);
    k.paint('chip');
    for (const [at, s, u] of [[48, 0, 0], [74, 7, 2]] as const) { f.round(at, s, u, 3.2, u - LOW + 24, 12); f.vent(at, s, u, 2.4, 16, 13); }
    // The target drifts from side to side.
    const place = f.P(108, 0, 7.2), side = f.P(108, 1).sub(f.P(108, 0)), at = (t: number) => Math.sin(t * 0.55) * 7;
    const pad = k.mover(new CylinderGeometry(3.6, 3.6, 1.2, 28), (t, b) => { b.pos.copy(place).addScaledVector(side, at(t)); }, 'chip');
    const hat = k.hat({ id: 'flight', name: 'First Flight', hint: 'Vents east of the street, one after another. Jump, then hold jump again to open the poncho.', solve: 'Ride the first vent onto the ledge, glide from vent to vent, leave the last one from the very top and come down on the drifting platform.' },
      place.clone().add(V(0, 1.8, 0)), f.P(2));
    k.scripts.push(() => { hat.pos.copy(pad.pos).y += 1.8; });
    const home = launcher(place.clone(), V(6, 0.1, 24), 20, 3.2, NORTH);
    k.scripts.push((a) => { home.pos.copy(pad.pos).addScaledVector(side, 2.2).y += 0.6; home.off = !a.has(hat); });
  }

  // ───────────── Old Faithful ─────────────
  {
    const c = V(-72, 0, 34);
    k.rails.push(new Rail([V(-26.4, 0.9, 24), V(-40, 1.6, 22), V(-52.4, 1, 28)]));
    k.paint('roulette');
    pillar(c.x, 0, c.z, 19, 4, 10);
    k.paint('chip');
    const at = (i: number) => { const a = Math.PI / 2 + i * ((Math.PI * 2) / 5); return V(c.x + Math.sin(a) * 13, i * 6, c.z + Math.cos(a) * 13); };
    // Each one wakes the next, so there is no joining halfway round.
    let woke = 0;
    k.scripts.push((a) => {
      const q = a.p.pos;
      if (Math.hypot(q.x - c.x, q.z - c.z) > 45) woke = 0;
      else if (a.p.state === 'glide' && woke < 4 && Math.hypot(q.x - at(woke).x, q.z - at(woke).z) < 3 && q.y > at(woke).y + 2 && q.y < at(woke).y + 13) woke++;
    });
    for (let i = 0; i < 5; i++) {
      const p = at(i);
      if (i > 0 && i < 3) pillar(p.x, p.y, p.z, 2.7, p.y, 14);
      // The last two come up through points too steep to stand on: be on time.
      if (i > 2) { k.paint('brass', p.clone().setY(0)); k.parts.push(cone(p, 2.6, p.y)); k.paint('chip'); }
      const v = k.vent(p.x, p.y, p.z, 2.3, 11, 12);
      v.bare = i > 2;
      k.scripts.push((a) => {
        const u = mod(a.time - i * BEAT, BEAT * 3);
        v.on = u < BLOW && i <= woke;
        if (v.on && u < TICK && a.p.pos.distanceTo(p) < 26) a.say('poof', p);
      });
    }
    pillar(c.x, 30, c.z, 4, 30, 10);
    // Riding one, look toward the next.
    k.scripts.push((a) => {
      const q = a.p.pos, i = [0, 1, 2, 3, 4].find((n) => Math.hypot(q.x - at(n).x, q.z - at(n).z) < 3.4 && q.y > at(n).y + 1 && q.y < at(n).y + 13);
      if (Math.hypot(q.x - c.x, q.z - c.z) > 30) return;
      if (a.p.grounded) a.gaze = null; else if (i !== undefined && a.p.state === 'glide') a.gaze = i < 4 ? at(i + 1).setY(i * 6 + 6) : V(c.x, 30, c.z);
    });
    k.hat({ id: 'faithful', name: 'Old Faithful', hint: 'Out west, vents round a giant roulette wheel blow in turn, round and up. Be there when the next one goes.', solve: 'Ride each vent to its top and glide to the next as it starts. The last two have nowhere to stand, so go straight on. Finish on the middle column.' },
      V(c.x, 31.1, c.z), at(0));
    launcher(V(c.x + 2.4, 30, c.z), V(-14, 0.2, 26), 8, 2.6, EAST);
  }

  // ───────────── Feet Off the Floor ─────────────
  {
    const c = V(-54, 0, -42);
    launcher(V(-22.6, 0, 12), c.clone().add(V(12, 0.1, 10)), 9, 2, NORTH + 0.4);
    // The way over, dotted in the air.
    k.paint('carpet');
    pillar(c.x, 0, c.z, 24, 4, 12);
    const P = (x: number, y: number, z: number) => V(c.x + x, y, c.z + z);
    for (const [x, z] of [[-9, 0], [12, 4]]) k.vent(c.x + x, 0, c.z + z, 2.4, 17, 13);
    const spots = [P(-9, 15.5, 0), P(0, 13, -11), P(8, 10.4, -5), P(12, 15.5, 4), P(4, 13.2, 15), P(-10, 11, 14)];
    const stars = spots.map((p) => k.prop('star', p, 1));
    const hat = k.hat({ id: 'stars', name: 'Feet Off the Floor', hint: 'Six stars over the ballroom roof to the north-west. They all come back if you touch the ground.', solve: 'Go up the west vent for the first star, glide round the north side for two more on the way to the east vent, take the one at its top, then glide home round the south side.', shown: false },
      P(0, 1.1, 2), P(0, 0, 8));
    const got = spots.map(() => false), trail = k.prop('trail', V(0, 0, 0));
    trail.path = [P(-9, 1, 0), ...spots, P(0, 1.5, 2)];
    k.scripts.push((a) => {
      const done = a.has(hat) || hat.shown;
      trail.on = !done;
      if (!done && a.p.grounded && got.some(Boolean)) { got.fill(false); a.say('bonk', a.p.pos); }
      spots.forEach((s, i) => {
        if (!done && !got[i] && s.distanceTo(tmp.copy(a.p.pos).setY(a.p.pos.y + 0.8)) < 2.5) { got[i] = true; a.say('star', s, got.filter(Boolean).length); }
        stars[i].on = !done && !got[i];
      });
      if (!done && got.every(Boolean)) a.reveal(hat);
    });
    launcher(P(16, 0, 15), V(-19, 0.1, 22.6), 9, 1.9, EAST);
  }

  // ───────────── Storm Chaser ─────────────
  {
    const a = k.frame(21.6, 0, -4, EAST);
    k.paint('street');
    box(12, -4, -8, 22, 0, 2);
    k.paint('steel');
    // First stop: a cliff the storm goes straight through. You go round, along the walls.
    a.plat(66, 0, 1, 11, 12);
    a.block(75, 100, -14, -5.2, -14, 18);
    k.paint('card');
    for (let i = 0; i < 2; i++) { const at = 74 + i * 10.5, side = i % 2 ? -1 : 1; a.block(at, at + 12, side > 0 ? 2.1 : -3.3, side > 0 ? 3.3 : -2.1, -5 + i * 2, 8 + i * 3.4); a.scuff(at + 0.6, at + 11, side * 2.1, 3.3 + i * 3.25, 4.1 + i * 3.25); }
    k.paint('steel');
    a.plat(103.5, 0, 3, 10, 12);
    // Second stop: over a gap on the rings, then drones out to where it waits.
    const n = k.frame(a.P(140).x, 0, -74, WEST);
    n.plat(0, 0, 4, 12, 13);
    n.hook(13, 0, 11.2); n.hook(25, 1.2, 11.7);
    n.plat(39, 0, 4.4, 11, 11);
    for (let i = 0; i < 3; i++) n.drone(48.5 + i * 6.2, i % 2 ? 1.2 : -1.2, 5.6 + i * 0.4);
    k.turn(n.P(0, 0, 4), 8, n.P(25, 0, 4)); k.turn(n.P(39, 0, 4.4), 7, n.P(61, 0, 5)); k.turn(a.P(66, 0, 1), 7, a.P(90, 0, 3));
    const end = V(50, 13, -40);
    k.paint('chip');
    pillar(end.x, end.y, end.z, 4.4, 16, 12);
    const p0 = a.P(8.6, 0, 0), p1 = a.P(116, 0, 0), p2 = n.P(68, 0, 0);
    // Its three runs. Straight, then weaving between posts, then low under the wires.
    const runs = [
      new Rail([p0, a.P(34, 0), a.P(57.6, 0)]),
      new Rail([p1, a.P(128, -8), a.P(133, -22), a.P(121, -34), a.P(119, -47), a.P(130, -58), a.P(136, -63.5)]),
      new Rail([p2, V(p2.x - 12, 0, -72), V(p2.x - 18, 0, -56), V(66, 0, -44), V(end.x + 5.8, 0, -40)]),
    ];
    for (const [f, s] of [[121, -16], [131.5, -35], [121, -56]]) a.round(f, s, 14, 1.3, 30, 14);
    const q = V(0, 0, 0), t = V(0, 0, 0);
    // Wires across the last run at the height it holds you: let go for a moment to drop under.
    const wires = [0.3, 0.52, 0.74];
    for (const u of wires) {
      runs[2].at(runs[2].length * u, q, t);
      for (const dy of [0, 1.1, 2.2]) k.laser(V(q.x + t.z * 4.6, base(u) + 17.2 + dy, q.z - t.x * 4.6), V(q.x - t.z * 4.6, base(u) + 17.2 + dy, q.z + t.x * 4.6));
    }
    const vent = k.vent(p0.x, -10, p0.z, 3.2, 18, 11), storm = k.prop('storm', p0, 3);
    vent.bare = true;
    const hat = k.hat({ id: 'tour', name: 'Storm Chaser', hint: 'A twister full of stolen cash hangs about off the north-east corner. It is waiting for somebody to ride along.', solve: 'Jump into the twister with the poncho open and it sets off. Steer to stay inside it. When it goes through a cliff, get off, take the walls, or the rings and drones, and climb back in where it waits. On the last run let go for a moment to drop under each set of wires.' },
      end.clone().add(V(0, 1.1, 0)), V(18, 0, -4));
    const cage = k.mover(new BoxGeometry(3, 3.2, 3), (_, b) => { b.pos.copy(end).y += 1.6; }, 'door');
    /** Which run it's on, how far along, and whether it's moving. */
    let leg = 0, s = 0, go = false, lost = 0, falls = 0;
    const speed = [7.6, 7.8, 7.2];
    k.scripts.push((g) => {
      const p = g.p.pos, r = runs[Math.min(leg, 2)], done = g.has(hat);
      if (g.respawns !== falls) { falls = g.respawns; go = false; s = 0; }
      // Back on the mesa: it comes home too.
      if (g.p.grounded && p.x < 24 && p.y < 8 && p.z > -30) { leg = 0; s = 0; go = false; }
      const near = Math.hypot(p.x - vent.pos.x, p.z - vent.pos.z);
      if (leg < 3 && !go && near < 2.6 && g.p.state === 'glide' && p.y > vent.pos.y + 5) { go = true; g.say('wind', p); }
      if (go) {
        s = Math.min(r.length, s + speed[leg] * TICK * Math.min(1, 0.35 + s / 6));
        lost = near > 9 ? lost + TICK : 0;
        if (lost > 1.5 && s < r.length - 14) { go = false; s = 0; lost = 0; }
        // Drops you off, and goes on ahead to wait.
        if (s >= r.length && (near > 4 || g.p.grounded)) { go = false; leg++; s = 0; g.say('tick', p); }
      }
      (runs[Math.min(leg, 2)]).at(leg > 2 ? runs[2].length : s, q, t);
      const y = leg < 2 ? [-10, -5][leg] : base(leg > 2 ? 1 : s / runs[2].length);
      // It hurries from place to place rather than jumping.
      const far = Math.hypot(q.x - vent.pos.x, q.z - vent.pos.z), k1 = go ? 1 : Math.min(1, (26 * TICK) / Math.max(far, 0.001));
      vent.pos.x += (q.x - vent.pos.x) * k1; vent.pos.z += (q.z - vent.pos.z) * k1; vent.pos.y += (y - vent.pos.y) * (go ? 1 : 0.03);
      storm.pos.copy(vent.pos); storm.a = go ? 1 : 0; storm.on = !(leg > 2 && done);
      cage.off = leg > 2 || done || (leg === 2 && s > runs[2].length * 0.85);
      // Look where it's taking you.
      if (go && near < 6) { r.at(Math.min(r.length, s + 13), q, t); storm.path ??= [V(0, 0, 0)]; g.gaze = storm.path[0].copy(q).setY(p.y); } else if (storm.path && g.gaze === storm.path[0]) g.gaze = null;
    });
    const home = launcher(end.clone().add(V(-2.6, 0, 0)), V(4, 0.1, -4), 8, 2, SOUTH);
    k.scripts.push((g) => { home.off = !g.has(hat); });
  }

  // ───────────── Under the Table (secret) ─────────────
  {
    // A plank to nowhere, behind where you come in.
    k.paint('wood');
    box(-1.3, -0.6, 38, 1.3, 0, 45);
    k.paint('chip');
    pillar(0, -24, 48, 4, 4, 12);
    k.paint('felt');
    k.vent(0, -24, 48, 2.5, 18, 13);
    const up = k.vent(0, -24, 48, 2.5, 31, 13);
    up.bare = true;
    box(-4, -13.6, 24, 4, -12, 34);
    // Hung from the street above on four girders.
    k.paint('steel');
    for (const x of [-3.6, 3.6]) for (const z of [24.4, 33.6]) box(x - 0.3, -12, z - 0.3, x + 0.3, -4.5, z + 0.3);
    const hat = k.hat({ id: 'under', name: 'Under the Table', secret: true, hint: 'There is a plank behind the way in. Somebody must have had a reason to walk it.', solve: 'Drop off the end of the plank at the south edge and open the poncho over the vent far below. Ride it up and glide back under the street to the hanging card table.' },
      V(0, -10.9, 27), V(0, 0, 40));
    // Miss the ledge once and the wind blows harder, so nobody is stuck riding a vent to nowhere.
    let tries = 0, on = false;
    k.scripts.push((a) => {
      const low = a.p.grounded && Math.abs(a.p.pos.y + 24) < 1 && Math.hypot(a.p.pos.x, a.p.pos.z - 48) < 4.5;
      if (low && !on) tries++;
      on = low || (on && a.p.pos.y < -20);
      if (a.p.grounded && a.p.pos.y > -2) tries = 0;
      up.on = a.has(hat) || tries > 1;
    });
  }

  // ───────────── Three Point Landing (secret) ─────────────
  {
    k.paint('chip');
    pillar(FIELD.x, FIELD.y, FIELD.z, 3.2, FIELD.y - LOW + 1, 12);
    k.vent(FIELD.x, FIELD.y, FIELD.z, 2.4, 32, 13);
    const hat = k.hat({ id: 'point', name: 'Three Point Landing', secret: true, hint: 'The boss put up three gold statues of himself, one on the street, one on the tower, one by the roulette wheel. They all point at the same chip.', solve: 'Follow the three arms to where they cross, south-east past the street. Glide there from the big wind and ground pound that chip.', shown: false },
      rock(SPOT).add(V(0, 1.1, 0)), V(SPIRE.x + 8, 34, SPIRE.z + 2));
    for (let i = 0; i < 8; i++) {
      const p = rock(i);
      if (i === SPOT) { k.mover(new CylinderGeometry(2.6, 2.6, p.y - LOW + 1, 12).translate(0, -(p.y - LOW + 1) / 2, 0), (_, b) => { b.pos.copy(p); }, 'chip'); k.stake(p, (a) => { a.say('boom', p); a.reveal(hat); }, true, 'blank'); continue; }
      // The wrong ones don't take a pounding: a shake, then down they go for a while.
      const h = p.y - LOW + 1;
      let hit = -1;
      const m = k.mover(new CylinderGeometry(2.6, 2.6, h, 12).translate(0, -h / 2, 0), (t, b) => {
        const u = hit < 0 ? 0 : t - hit;
        b.pos.set(p.x + (u > 0 && u < 0.45 ? Math.sin(t * 60) * 0.06 : 0), p.y - (u < 0.45 ? 0 : u < 7 ? 20 * (u - 0.45) ** 2 : Math.max(0, 9 - u) * 30), p.z);
        if (u > 9) hit = -1;
      }, 'chip');
      void m;
      const st = k.stake(p, (a) => { hit = a.time; a.say('crumble', p); }, true, 'blank');
      k.scripts.push(() => { if (hit < 0) st.down = false; });
    }
    k.paint('dice');
    for (const [x, y, z] of [[13, 0, 30], [SPIRE.x + 4.6, 34, SPIRE.z + 6.4], [-60, 0, 46]]) {
      const s = k.prop('statue', V(x, y, z), 1), to = rock(SPOT).add(V(0, 1, 0)).sub(V(x, y + 2.6, z));
      s.yaw = s.prevYaw = Math.atan2(to.x, to.z); s.a = Math.atan2(to.y, Math.hypot(to.x, to.z));
      box(x - 0.8, y, z - 0.8, x + 0.8, y + 0.8, z + 0.8);
    }
  }

  backstreets(k);
  k.guide(V(6.2, 0, 31), -0.9);

  // The patch: as far as the poncho can possibly carry you, and then as far again.
  k.paint('chip');
  pillar(12, -3, 146, 3.6, 80, 12);
  pillar(-34, -21, 182, 3, 62, 12);
  k.patch('Feather', V(-34, -19.8, 182), 'From the very top of the big wind, turn south and glide straight out into the haze to one lone casino chip. Then look south-west and down: there is a second one, out where nothing is lit. One jump, one glide, no second chances.');
  launcher(V(-32.4, -21, 180.6), V(0, 0.2, 30), 26, 4.6, NORTH);
  launcher(V(14, -3, 145), V(0, 0.2, 30), 22, 4, NORTH);

  // ───────────── The Vulture ─────────────
  k.paint('felt');
  const c = V(0, 10, -116), boss = new Vulture(k, c);
  k.paint('deco');
  for (const x of [-1, 1]) box(x > 0 ? 4.5 : -6.5, -4, -16, x > 0 ? 6.5 : -4.5, 9, -14);
  const gate = k.prop('gate', V(0, 0, -15), 9);
  k.mover(new BoxGeometry(9, 7, 0.8), (_, b) => { b.pos.set(0, 3.5 - gate.a * 7.2, -15); }, 'door');
  const there = launcher(V(0, 0, -22), c.clone().add(V(0, 0.1, 5)), 18, 2.8, NORTH), back = launcher(c.clone().add(V(-5, 0, 4)), V(0, 0.2, -2), 16, 2.8, SOUTH);
  k.scripts.push((a) => { gate.a = a.door; gate.b = a.lamps < 0 ? a.found : a.lamps; there.off = a.door < 1; back.off = a.mode !== 'explore'; });
  const rematch = k.stake(c.clone().add(V(5, 0, 4)), (a) => a.begin(), false, 'gong');
  let over = false;
  dropship(k, V(-10, 0, 18), WEST);
  return k.finish({
    index: 2, name: 'The Lonesome Strip', spawn: V(0, 0, 34), spawnFacing: NORTH, killY: -40, boss,
    arena: { pos: c, radius: 14, name: 'Penthouse', zoom: 13.5 },
    fence: k.ring(c, 56, 40), rematch,
    gate: { pos: V(0, 3, -15), look: V(7, 6, 6) },
    gear: { kind: 'star', name: 'Sheriff star', how: 'It is yours. Every hub is open if there is more to find', prop: k.prop('star', c, 1, 0, false) },
    exit: { how: 'Hit the gong to fight the Vulture again', open: (a, on) => { over = on && a.mode === 'won'; }, gone: () => over },
    tour: [
      [V(3, 6, 38), V(-1, 44, -60)],
      [V(70, 46, 74), V(0, 10, 0)],
      // Up the Strip and over the gate, to the man himself.
      [V(0, 27, -78), V(0, 15, -143)],
      [V(4, 7, 4), V(-4, 4, 40)],
    ],
  });
}
const tmp = new Vector3();

/** A stone point, sides too steep to stand on. */
function cone(p: Vector3, r: number, h: number) { const g = new CylinderGeometry(0.25, r, 6, 12).translate(p.x, p.y - 3, p.z); const q = new CylinderGeometry(r, r, Math.max(1, h - 6), 12).translate(p.x, p.y - 6 - Math.max(1, h - 6) / 2, p.z); return join(g, q); }
const join = (...g: CylinderGeometry[]) => mergeGeometries(g.map(clean))!;
/** Height of the storm's foot along its last run. */
const base = (u: number) => -2 + u * 5;
