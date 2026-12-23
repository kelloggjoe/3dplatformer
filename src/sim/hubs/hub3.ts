import { BoxGeometry, CylinderGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { HubLevel } from '../adventure';
import { clean } from '../builder';
import { Rail } from '../rail';
import { Buzzard } from './buzzard';
import { EAST, HubKit, NORTH, sector, SOUTH, V, WEST } from './kit';

const mod = (x: number, n: number) => ((x % n) + n) % n;
const TICK = 1 / 120;
/** Geysers: how long each one blows, and how long until the next. */
export const BLOW = 2.5, BEAT = 2.3;
export const blowing = (t: number, i: number) => mod(t - i * BEAT, BEAT * 3) < BLOW;
/** The bars in the Long Drop: height, turning speed, number of arms, starting angle. */
export const BARS: [y: number, rate: number, arms: number, at: number][] = [[28, 1.1, 1, 0], [21.5, -1.0, 2, 1], [6.8, 1.3, 1, 2], [3.6, -1.5, 1, 0]];
export const SPIRE = V(-17, 0, 2);
/** The rock all three statues point at. */
export const SPOT = 2;
export const FIELD = V(38, 2, 86);
export const rock = (i: number) => V(FIELD.x + Math.sin((i * Math.PI) / 4) * 14, FIELD.y + [1, 3, 2, 0, 3, 1, 2, 0][i], FIELD.z + Math.cos((i * Math.PI) / 4) * 14);

/** High Lonesome: rocks round a hollow spire, joined by wind. */
export function buildHub3(): HubLevel {
  const k = new HubKit(), { box, pillar, launcher } = k;

  // ───────────── The mesa ─────────────
  pillar(0, 0, 14, 26, 5, 14);
  box(-6.5, -4, -26, 6.5, 0, -8);
  // Steps and a lookout, so there's something to climb on the ground too.
  box(12, 0, 6, 18, 2.2, 14); box(15, 0, 0, 21, 4.4, 6);
  k.vent(-4.6, 0, 7, 2.6, 41, 13);

  // ───────────── The Long Drop ─────────────
  {
    const { x, z } = SPIRE, R = 5.2, gap = 0.34;
    const add = (r0: number, r1: number, a0: number, a1: number, y0: number, y1: number) => k.parts.push(sector(r0, r1, a0, a1, y0, y1).translate(x, 0, z));
    add(R, 7, gap, Math.PI, 0, 34); add(R, 7, Math.PI, Math.PI * 2 - gap, 0, 34); add(R, 7, -gap, gap, 3.6, 34);
    add(R, 9.4, 0, Math.PI, 32.8, 34); add(R, 9.4, Math.PI, Math.PI * 2, 32.8, 34);
    for (const [y, rate, arms, at] of BARS) for (let i = 0; i < arms; i++) {
      const c = V(x, y, z);
      k.laser(V(0, 0, 0), V(0, 0, 0), undefined, (t, l) => { const a = at + t * rate + i * Math.PI; l.a.copy(c); l.b.set(x + Math.sin(a) * (R - 0.1), y, z + Math.cos(a) * (R - 0.1)); });
    }
    // Air that only lets you through with the poncho shut.
    k.vent(x, 10.5, z, R - 0.4, 7, 9).bare = true;
    const hat = k.hat({ id: 'drop', name: 'The Long Drop', hint: 'The spire is hollow. The only way in is from the top.', solve: 'Ride the big wind to the top of the spire and drop in. Open the poncho to wait for a gap in the turning bars, shut it to fall through, and keep it shut to sink through the rising air.' },
      V(x, 1.1, z), V(x + 8, 34, z + 2));
    let shut = 1;
    k.mover(new BoxGeometry(4.4, 3.6, 0.8), (_, b) => { b.pos.set(x, 1.8 - (1 - shut) * 3.7, z + 6.1); }, 'door');
    k.scripts.push((a) => {
      const q = a.p.pos, d = Math.hypot(q.x - x, q.z - z);
      a.peer = d < R && q.y > 2 && q.y < 35 && !a.p.grounded ? 1 : 0;
      shut += Math.max(-0.03, Math.min(0.03, (a.has(hat) ? 0 : 1) - shut));
    });
  }

  // ───────────── First Flight ─────────────
  {
    const f = k.frame(23, 0, 21, EAST - 0.3);
    f.block(0, 16, -7, 7, -4, 0);
    f.vent(8, 0, 0, 2.6, 13, 12);
    f.block(16, 25, -7, 7, -4, 8);
    for (const [at, s, u] of [[48, 0, 0], [74, 7, 2]] as const) { f.round(at, s, u, 3.2, 3, 12); f.vent(at, s, u, 2.4, 16, 13); }
    // The target drifts from side to side.
    const place = f.P(108, 0, 7.2), side = f.P(108, 1).sub(f.P(108, 0)), at = (t: number) => Math.sin(t * 0.55) * 7;
    const pad = k.mover(new CylinderGeometry(3.6, 3.6, 1.2, 28), (t, b) => { b.pos.copy(place).addScaledVector(side, at(t)); });
    const hat = k.hat({ id: 'flight', name: 'First Flight', hint: 'Vents east of the mesa, one after another. Jump, then hold jump again to open the poncho.', solve: 'Ride the first vent onto the ledge, glide from vent to vent, leave the last one from the very top and come down on the drifting platform.' },
      place.clone().add(V(0, 1.8, 0)), f.P(2));
    k.scripts.push(() => { hat.pos.copy(pad.pos).y += 1.8; });
    const home = launcher(place.clone(), V(6, 0.1, 24), 20, 3.2, NORTH);
    k.scripts.push((a) => { home.pos.copy(pad.pos).addScaledVector(side, 2.2).y += 0.6; home.off = !a.has(hat); });
  }

  // ───────────── Old Faithful ─────────────
  {
    const c = V(-72, 0, 34);
    k.rails.push(new Rail([V(-26.4, 0.9, 24), V(-40, 1.6, 22), V(-52.4, 1, 28)]));
    pillar(c.x, 0, c.z, 19, 4, 10);
    const at = (i: number) => { const a = Math.PI / 2 + i * ((Math.PI * 2) / 5); return V(c.x + Math.sin(a) * 13, i * 6, c.z + Math.cos(a) * 13); };
    for (let i = 0; i < 5; i++) {
      const p = at(i);
      if (i > 0 && i < 3) pillar(p.x, p.y, p.z, 2.7, p.y, 14);
      // The last two come up through points too steep to stand on: be on time.
      if (i > 2) k.parts.push(cone(p, 2.6, p.y));
      const v = k.vent(p.x, p.y, p.z, 2.3, 11, 12);
      v.bare = i > 2;
      k.scripts.push((a) => {
        const u = mod(a.time - i * BEAT, BEAT * 3);
        v.on = u < BLOW;
        if (u < TICK && a.p.pos.distanceTo(p) < 26) a.say('poof', p);
      });
    }
    pillar(c.x, 30, c.z, 4, 30, 10);
    k.hat({ id: 'faithful', name: 'Old Faithful', hint: 'West of the mesa the geysers blow in turn, round and up. Be there when the next one goes.', solve: 'Ride each geyser to its top and glide to the next as it starts. The last two have nowhere to stand, so go straight on. Finish on the middle column.' },
      V(c.x, 31.1, c.z), at(0));
    launcher(V(c.x + 2.4, 30, c.z), V(-14, 0.2, 26), 8, 2.6, EAST);
  }

  // ───────────── Feet Off the Floor ─────────────
  {
    const c = V(-54, 0, -42);
    launcher(V(-15.5, 0, -4.4), c.clone().add(V(12, 0.1, 10)), 9, 1.9, NORTH + 0.8);
    pillar(c.x, 0, c.z, 24, 4, 12);
    const P = (x: number, y: number, z: number) => V(c.x + x, y, c.z + z);
    for (const [x, z] of [[-9, 0], [12, 4]]) k.vent(c.x + x, 0, c.z + z, 2.4, 17, 13);
    const spots = [P(-9, 15.5, 0), P(0, 13, -11), P(8, 10.4, -5), P(12, 15.5, 4), P(4, 13.2, 15), P(-10, 11, 14)];
    const stars = spots.map((p) => k.prop('star', p, 1));
    const hat = k.hat({ id: 'stars', name: 'Feet Off the Floor', hint: 'Six stars over the north-west rock. They all come back if you touch the ground.', solve: 'Go up the west vent for the first star, glide round the north side for two more on the way to the east vent, take the one at its top, then glide home round the south side.', shown: false },
      P(0, 1.1, 2), P(0, 0, 8));
    const got = spots.map(() => false);
    k.scripts.push((a) => {
      const done = a.has(hat) || hat.shown;
      if (!done && a.p.grounded && got.some(Boolean)) { got.fill(false); a.say('bonk', a.p.pos); }
      spots.forEach((s, i) => {
        if (!done && !got[i] && s.distanceTo(tmp.copy(a.p.pos).setY(a.p.pos.y + 0.8)) < 2.5) { got[i] = true; a.say('star', s, got.filter(Boolean).length); }
        stars[i].on = !done && !got[i];
      });
      if (!done && got.every(Boolean)) a.reveal(hat);
    });
    launcher(P(16, 0, 15), V(-8, 0.1, 16), 9, 1.9, EAST);
  }

  // ───────────── The Grand Tour ─────────────
  {
    const a = k.frame(21.6, 0, -4, EAST);
    box(12, -4, -8, 22, 0, 2);
    const r = a.rail([2.6, 0, 0.9], [13, 2, 1.8], [24, -1, 2.6], [35, 0, 3]);
    beam(k, r, r.length * 0.5);
    // Off the end of the rail and into a glide: too far for any jump.
    a.plat(65, 0, 0, 9, 10);
    const z = a.to(69.5);
    for (let i = 0; i < 2; i++) { const at = 3 + i * 10.5, side = i % 2 ? -1 : 1; z.block(at, at + 12, side > 0 ? 2.1 : -3.3, side > 0 ? 3.3 : -2.1, -5 + i * 2, 7 + i * 3.4); }
    z.plat(34, 0, 2, 11, 12);
    const n = k.frame(z.P(35).x, 2, a.o.z, NORTH);
    // Straight up the face, then two rings.
    n.round(11.5, 0, 0, 3, 3, 12); n.vent(11.5, 0, 0, 2.4, 14, 13);
    n.plat(22, 0, 10, 9, 10);
    n.hook(34.5, 0, 17.2); n.hook(46.5, 1.5, 17.7);
    n.plat(61.5, 0, 10.6, 12, 12);
    const e = n.P(61.5, 0, 10.6), w = k.frame(e.x - 6, e.y, e.z, WEST);
    for (let i = 0; i < 4; i++) w.drone(5 + i * 6.4, i % 2 ? 1.5 : -1.5, 0.3 + i * 0.3);
    w.plat(35, 0, 1.4, 10, 11);
    // Roll down, off the lip, and open up while you still have the speed.
    k.road([w.P(40, 0, 1.4), w.P(46, 0, 1), w.P(60, 0, -5), w.P(72, 0, -8.4), w.P(80, 0, -8)], 4);
    const last = w.P(118, 0, -15);
    pillar(last.x, last.y, last.z, 4.2, 4, 12);
    const hat = k.hat({ id: 'tour', name: 'The Grand Tour', hint: 'The rail off the north-east corner starts a long way round. Bring everything you know.', solve: 'Rail, glide, two walls, a vent, two rings, four drones, then roll down the slope and open the poncho as you leave the lip.' },
      last.clone().add(V(0, 1.1, 0)), V(18, 0, -4));
    const cage = k.mover(new BoxGeometry(3, 3.2, 3), (_, b) => { b.pos.copy(last).y += 1.6; }, 'door');
    let ran = false;
    const top = w.P(35, 0, 1.4);
    k.scripts.push((g) => { if (g.p.grounded && g.p.pos.distanceTo(top) < 7) ran = true; cage.off = ran || g.has(hat); });
    launcher(last.clone().add(V(-2.6, 0, 0)), V(4, 0.1, -4), 8, 2, SOUTH);
  }

  // ───────────── Under the Table (secret) ─────────────
  {
    // A plank to nowhere, behind where you come in.
    box(-1.3, -0.6, 38, 1.3, 0, 45);
    pillar(0, -24, 48, 4, 4, 12);
    k.vent(0, -24, 48, 2.5, 18, 13);
    const up = k.vent(0, -24, 48, 2.5, 31, 13);
    up.bare = true;
    box(-4, -13.6, 24, 4, -12, 34);
    // Hung from the rock on four chains of stone.
    for (const x of [-3.6, 3.6]) for (const z of [24.4, 33.6]) box(x - 0.3, -12, z - 0.3, x + 0.3, -4.5, z + 0.3);
    const hat = k.hat({ id: 'under', name: 'Under the Table', secret: true, hint: 'There is a plank behind the way in. Somebody must have had a reason to walk it.', solve: 'Drop off the end of the plank at the south edge and open the poncho over the vent far below. Ride it up and glide back under the mesa to the hanging ledge.' },
      V(0, -10.9, 27), V(0, 0, 40));
    k.scripts.push((a) => { up.on = a.has(hat); });
  }

  // ───────────── Three Point Landing (secret) ─────────────
  {
    pillar(FIELD.x, FIELD.y, FIELD.z, 3.2, 4, 12);
    k.vent(FIELD.x, FIELD.y, FIELD.z, 2.4, 32, 13);
    const hat = k.hat({ id: 'point', name: 'Three Point Landing', secret: true, hint: 'Three stone cowboys, one on the mesa, one on the spire, one by the geysers. They all point at the same rock.', solve: 'Follow the three arms to where they cross, south-east past the mesa. Glide there from the big wind and ground pound that rock.', shown: false },
      rock(SPOT).add(V(0, 1.1, 0)), V(SPIRE.x + 8, 34, SPIRE.z + 2));
    for (let i = 0; i < 8; i++) {
      const p = rock(i);
      pillar(p.x, p.y, p.z, 2.6, 3 + (i % 3), 9);
      k.stake(p, (a) => { if (i === SPOT) { a.say('boom', p); a.reveal(hat); } else a.say('poof', p); }, true, 'blank');
    }
    for (const [x, y, z] of [[13, 0, 30], [SPIRE.x + 4.6, 34, SPIRE.z + 6.4], [-60, 0, 46]]) {
      const s = k.prop('statue', V(x, y, z), 1), to = rock(SPOT).add(V(0, 1, 0)).sub(V(x, y + 2.6, z));
      s.yaw = s.prevYaw = Math.atan2(to.x, to.z); s.a = Math.atan2(to.y, Math.hypot(to.x, to.z));
      box(x - 0.8, y, z - 0.8, x + 0.8, y + 0.8, z + 0.8);
    }
  }

  // The patch: as far as the poncho can possibly carry you.
  pillar(12, -3, 164, 3.6, 4, 9);
  k.patch('Feather', V(12, -1.8, 164), 'From the very top of the big wind, turn south and glide straight out into the haze. There is one small rock out there, and it is just within reach.');
  launcher(V(14, -3, 163), V(0, 0.2, 30), 22, 4, NORTH);

  // ───────────── The Buzzard ─────────────
  const c = V(0, 10, -116), boss = new Buzzard(k, c);
  for (const x of [-1, 1]) box(x > 0 ? 4.5 : -6.5, -4, -16, x > 0 ? 6.5 : -4.5, 9, -14);
  const gate = k.prop('gate', V(0, 0, -15), 9);
  k.mover(new BoxGeometry(9, 7, 0.8), (_, b) => { b.pos.set(0, 3.5 - gate.a * 7.2, -15); }, 'door');
  const there = launcher(V(0, 0, -22), c.clone().add(V(0, 0.1, 5)), 18, 2.8, NORTH), back = launcher(c.clone().add(V(-5, 0, 4)), V(0, 0.2, -2), 16, 2.8, SOUTH);
  k.scripts.push((a) => { gate.a = a.door; gate.b = a.found; there.off = a.door < 1; back.off = a.mode !== 'explore'; });
  const rematch = k.stake(c.clone().add(V(5, 0, 4)), (a) => a.begin(), false, 'gong');
  let over = false;
  return k.finish({
    index: 2, name: 'High Lonesome', spawn: V(0, 0, 34), spawnFacing: NORTH, killY: -40, boss,
    arena: { pos: c, radius: 14, name: 'Nest', zoom: 13.5 },
    fence: k.ring(c, 56, 40), rematch,
    gate: { pos: V(0, 3, -15), look: V(7, 6, 6) },
    gear: { kind: 'star', name: 'Sheriff star', how: 'It is yours. Every hub is open if there is more to find', prop: k.prop('star', c, 1, 0, false) },
    exit: { how: 'Hit the gong to fight the Buzzard again', open: (a, on) => { over = on && a.mode === 'won'; }, gone: () => over },
    tour: [
      [V(70, 46, 74), V(0, 10, 0)],
      [V(-52, 30, -70), V(0, 14, -116)],
      [V(6, 7, 46), V(0, 5, 10)],
    ],
  });
}
const tmp = new Vector3();

/** A stone point, sides too steep to stand on. */
function cone(p: Vector3, r: number, h: number) { const g = new CylinderGeometry(0.25, r, 6, 12).translate(p.x, p.y - 3, p.z); const q = new CylinderGeometry(r, r, Math.max(1, h - 6), 12).translate(p.x, p.y - 6 - Math.max(1, h - 6) / 2, p.z); return join(g, q); }
const join = (...g: CylinderGeometry[]) => mergeGeometries(g.map(clean))!;
function beam(k: HubKit, r: Rail, s: number) {
  const p = V(0, 0, 0), t = V(0, 0, 0);
  r.at(s, p, t);
  k.laser(V(p.x + t.z * 1.6, p.y + 0.75, p.z - t.x * 1.6), V(p.x - t.z * 1.6, p.y + 0.75, p.z + t.x * 1.6));
}
