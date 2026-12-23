import { Vector3 } from 'three';
import { CHIMNEYS } from '../src/sim/hubs/hub1';
import { at, type Rider } from './rider';
import { CAVES } from '../src/sim/hubs/well';
import { aboard, POND, STACK } from '../src/sim/hubs/canyon';
import { DERBY, FENCES, HOOPS, RUN } from '../src/sim/hubs/hub1b';
import { type Course, race } from './racer';

export const derby: Course = { way: DERBY, posts: [[62, -2], [104, 2.2], [146, -2.2], [186, 2]], time: 13 };

/** One full run at every hat in hub 1, from the front door. */
export const hub1: Record<string, (b: Rider) => void> = {
  tower(b) {
    b.path([2, 10], [4, -6], [17.5, -8.5]);
    b.stop();
    b.jumpTo(at(22.5, -10.5)); b.settle(22.8, -10.5);
    b.runTo(at(23.8, -10.6)); b.jumpTo(at(29.5, -11)); b.settle(29.5, -12);
    b.jumpTo(at(33, -17)); b.settle(33, -16.8);
    // The shaft runs north from z -19 between x 30.8 and 35.2.
    b.runTo(at(33, -21.6)); b.stop();
    b.shaft(at(38, -22.6), at(28, -22.6), at(33, -28), 14);
    b.settle(33, -27);
    ride(b, new Vector3(20, 0, -21), 9.1, at(33, -27), at(7.2, -21));
    b.settle(6.6, -20.4);
    b.backflip(at(7.6, -14.6));
    b.settle(8.6, -14.8);
    b.jumpTo(at(16, -18)); b.take('tower');
  },
  closing(b) {
    b.path([3, 10], [28, 9]);
    b.pad(33, 9);
    b.settle(71, -44);
    b.runTo(at(71, -41));
    roll(b, [[71.4, -30], [75, -16], [81.4, -4], [81.4, 13], [74, 26], [65.4, 41], [65, 50]]);
    b.go(65, 70, () => b.p.pos.z > 61, { crouchHeld: true });
    b.go(65, 82, () => b.has('closing') || b.p.pos.z > 79, { crouchHeld: true });
    b.take('closing');
  },
  wheel(b) { windmill(b); b.waitFor(() => b.p.hook!.pos.x < -120); b.jump(-134, -8); b.land(-134, -8); b.take('wheel'); },
  fly(b) {
    b.path([-2, 14], [-5, -10], [-28, -20], [-30, -33]);
    const d = b.hub.drones.map((q) => q.home);
    b.runTo(at(-30, -37)); b.drones(d.slice(0, 3), at(-30, -57)); b.settle(-30, -55);
    b.runTo(at(-30, -58.4)); b.drones(d.slice(3, 7), at(-30, -91)); b.settle(-30, -94);
    b.runTo(at(-30, -97.4)); b.drones(d.slice(7), at(-30, -110)); b.take('fly');
  },
  pound(b) {
    const [bar, bank, store, barn] = CHIMNEYS, p = b.p, up = (q: { x: number; y: number; z: number }) => { b.jumpTo(at(q.x, q.z)); b.settle(q.x, q.z, 0.3); if (Math.abs(p.pos.y - q.y) > 0.2) b.fail('not on the chimney'); b.pound(); };
    b.path([3.2, 22.5]); b.jumpTo(at(7.6, 23)); b.settle(7.6, 22.4); b.jumpTo(at(7.8, 18)); b.settle(7.8, 17.5); b.jumpTo(at(11, 17.5)); b.settle(17.4, 18.6); up(bar);
    b.runTo(at(15.6, 15)); const ring = b.hub.hooks[0].pos; b.jump(ring.x, ring.z); b.swing([ring], at(16, -2)); b.land(16, 0); b.settle(16.4, -1); up(bank);
    b.path([5, 1], [-11, -5]); b.settle(-11.6, -5); b.jumpTo(at(-14, -5)); b.settle(-14, -3.6); b.jumpTo(at(-16, -0.6)); b.settle(-16.4, -0.6); b.jumpTo(at(-18, -5)); b.settle(-20.6, -7.4); up(barn);
    b.path([-13, -9], [-8.6, 6], [-6, 26]); b.jumpTo(at(-9, 26)); b.settle(-9, 26); b.jumpTo(at(-8.4, 29)); b.settle(-8.4, 30.2); b.jumpTo(at(-8.4, 32.8)); b.settle(-8.4, 32.4); b.jumpTo(at(-12, 29.4)); b.settle(-16.6, 25.6); up(store);
    if (!b.hat('pound').shown) b.fail('too slow');
    b.log.push(`clock ${b.g.time.toFixed(1)}`); b.path([-8, 20], [0, 13]); b.take('pound');
  },
  well(b) {
    b.path([-4, 14]); b.settle(-9.4, 10); b.jumpTo(at(-13, 10));
    const crawl = (x: number, z: number, done: () => boolean) => b.go(x, z, done, { crouchHeld: true, crouch: b.p.state === 'run' }, 3600), p = b.p;
    b.waitFor(() => p.pos.y < -13 && p.grounded);
    // Jump on everything in the cave, then move on.
    const sweep = () => { const near = () => b.hub.props.filter((q) => q.kind === 'mite' && q.on && !q.a && Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z) < 13 && CAVES.some(([x0, z0, x1, z1]) => [q.pos, p.pos].every((v) => v.x > x0 && v.x < x1 && v.z > z0 && v.z < z1)));
      for (let n = 0; near().length; n++) { if (n > 4000) b.fail('stung to bits'); const q = near().sort((m, o) => m.pos.distanceTo(p.pos) - o.pos.distanceTo(p.pos))[0], d = Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z); b.tick({ ...b.toward(q.pos.x, q.pos.z), jump: p.grounded && d < 4 && d > 2, jumpHeld: true }); } b.stop(); };
    sweep(); b.path([-11, 6.4]); crawl(-11, -8, () => p.pos.z < -4.6);
    b.path([-11, -7.5]); sweep(); b.path([-9, -9], [-16, -8]); b.settle(-17.6, -5.6); crawl(-31, -5.5, () => p.pos.x < -27.6);
    b.path([-29.4, -4]); sweep(); b.path([-30.4, -3]); b.settle(-31, -0.6); crawl(-31, 12, () => p.pos.z > 7.6);
    b.take('well'); b.wait(1);
    b.path([-39, 11]); b.go(-46, 7, () => p.move === 'Spring'); b.go(-37, 8, () => p.grounded);
  },
  stash(b) {
    const p = b.p; b.path([4, 52], [34, 53.6], [42, 53.6]); b.go(43, 60, () => p.pos.y < -7 && p.grounded); b.settle(41.4, 59.6, 0.5); b.jumpTo(at(43.6, 61)); b.settle(43.6, 61); b.pound(); b.take('stash');
    b.path([41.6, 58.6]); b.go(38.2, 60.4, () => p.state === 'fling'); b.waitFor(() => p.grounded);
  },
  herd(b) {
    const p = b.p, cows = b.hub.props.filter((q) => q.kind === 'beast');
    b.go(9, 60, () => p.state === 'fling'); b.waitFor(() => p.grounded);
    // Run the nearest one down, up, over it, and down.
    for (let n = 0; n < 120 * 150 && cows.some((q) => !q.c); n++) {
      const up = cows.filter((q) => !q.c), q = up.reduce((m, o) => (o.pos.distanceTo(p.pos) < m.pos.distanceTo(p.pos) ? o : m)), d = Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z), lead = Math.min(0.35, d / 14) * 120, x = q.pos.x + (q.pos.x - q.prev.x) * lead, z = q.pos.z + (q.pos.z - q.prev.z) * lead;
      b.tick({ ...b.toward(x, z), jump: p.grounded && d < 5 && p.state === 'run', jumpHeld: true, crouch: !p.grounded && p.state === 'air' && d < 2 && p.pos.y > cows[0].pos.y + 1.6 });
    }
    if (cows.some((q) => !q.c)) b.fail(`still up: ${cows.filter((q) => !q.c).length}`);
    b.log.push(`clock ${b.g.time.toFixed(1)}`); b.take('herd');
  },
  boulder(b) {
    const p = b.p, y = RUN.z;
    b.path([4, 20], [6, -10], [29, -27], [31, -36]); b.go(34, -52, () => p.pos.y < -10 && p.grounded); b.path([24, -52], [34, -84]); b.go(36, y + 14, () => p.state === 'fling'); b.waitFor(() => p.grounded);
    b.settle(RUN.x + RUN.len + 4, y); b.settle(RUN.x + RUN.len + 1.6, y, 0.6);
    for (const d of FENCES) { b.runTo(at(RUN.x + d + 2.6, y)); b.jump(RUN.x + d - 6, y); b.land(RUN.x + d - 6, y); }
    b.runTo(at(RUN.x + 4.6, y)); b.go(RUN.x + 3.6, y - 6, () => p.pos.z < y - 5.6);
    b.waitFor(() => !b.hub.movers.find((m) => m.look === 'crack' && Math.abs(m.body.pos.x - RUN.x) < 1)!.body.off ? false : true);
    b.path([RUN.x + 3.4, y - 2]); b.go(RUN.x - 6, y, () => b.has('boulder'));
  },
  hare(b) {
    const p = b.p, q = b.hub.props.find((m) => m.kind === 'hare')!;
    b.path([-4, 14], [-26, 14], [-39, 21]); b.go(-46, 50, () => p.pos.y < -10 && p.grounded); b.path([-58, 44]);
    for (let n = 0; n < 120 * 90 && !b.has('hare'); n++) {
      // Aim ahead of it to turn it, and dive once it's sitting there out of breath.
      const near = Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z), l = q.b ? 0 : Math.min(1, near / 12) * 120;
      if (q.b && q.a < 0.5 && near < 4.6 && p.grounded && p.state !== 'belly') b.tick({ ...b.toward(q.pos.x, q.pos.z), dive: true });
      else b.tick(b.toward(q.pos.x + (q.pos.x - q.prev.x) * l, q.pos.z + (q.pos.z - q.prev.z) * l));
    }
    if (!b.has('hare')) b.fail('never caught it');
  },
  dive(b) {
    const p = b.p;
    b.path([3, 10], [28, 9]); b.pad(33, 9); b.settle(71.2, -50); b.runTo(at(71.2, -60)); b.stop();
    b.runTo(at(71.1, -62.6));
    for (const [x, y, z] of HOOPS) for (let n = 0; p.pos.y > y; n++) { if (n > 900 || p.grounded && p.pos.y < 10) b.fail('missed a hoop'); const dx = x - p.pos.x - p.vel.x * 0.2, dz = z - p.pos.z - p.vel.z * 0.2, d = Math.hypot(dx, dz); b.tick({ x: dx / Math.max(1, d), z: dz / Math.max(1, d) }); }
    b.go(POND.x, POND.z, () => p.grounded); b.take('dive');
  },
  derby(b) { b.path([3, 10], [28, 9]); b.pad(33, 9); b.settle(71, -44); b.path([79.5, -52], [80, -64]); const r = race(b, derby); b.log.push(`clock ${JSON.stringify(r)}`); b.take('derby'); if (!b.has('derby')) b.fail('lost: ' + JSON.stringify(r)); },
  quick(b) {
    b.path([2, 50], [2.6, 46.5]); b.settle(2.8, 46.5); b.jumpTo(at(5.8, 46.5)); b.jumpTo(at(9, 46.5)); b.settle(9, 46.5);
    const n0 = b.g.time; roll(b, [[13, 46.5], [23, 46.5], [33, 46.5], [42, 46.5]]); b.log.push(`clock ${b.a.clock?.left.toFixed(2)} ${(b.g.time - n0).toFixed(2)}`); b.take('quick');
  },
  swing(b) {
    const h = b.hub.hooks[b.hub.hooks.length - 1].pos; b.path([-12, 54.5]); b.settle(-16, 55, 0.6); b.runTo(at(-21.4, 58.5)); b.jump(h.x, h.z); b.swing([h], at(STACK.x, STACK.z)); b.land(STACK.x, STACK.z); b.take('swing');
  },
  window(b) { b.path([-4, 14], [-10, 4], [-11, -8]); b.runTo(at(-11, -12)); b.jump(-11, -20); for (let i = 0; i < 24; i++) b.tick({ z: -1, jumpHeld: true }); b.tick({ z: -1, dive: true }); b.go(-11, -21.4, () => b.has('window')); },
  bones(b) {
    const p = b.p, e = aboard(34, 0, -16), s = b.hub.springs.reduce((m, q) => (Math.hypot(q.pos.x - e.x, q.pos.z - e.z) < Math.hypot(m.pos.x - e.x, m.pos.z - e.z) ? q : m)).pos, up = aboard(30, 0, 0);
    b.path([-4, 14], [-26, 14], [-39, 21]); b.go(-52, 34, () => p.pos.y < -10 && p.grounded); b.path([-50, 52], [e.x, e.z]);
    b.go(s.x, s.z, () => p.move === 'Spring'); b.held0(); b.go(up.x, up.z, () => p.grounded, { jumpHeld: true });
    const top = aboard(28, 0, 0); b.settle(top.x, top.z);
    const bones = b.hub.props.filter((q) => q.kind === 'bone').map((q) => q.pos.clone());
    const edge = aboard(26.4, 0, 0); b.runTo(at(edge.x, edge.z));
    for (const q of [...bones, aboard(-38, 11, 0)]) { b.jump(q.x, q.z); b.land(q.x, q.z); }
    b.take('bones');
  },
  spurs(b) {
    hub1.tower(b);
    b.settle(17, -21); const r = b.hub.rails[0];
    b.runTo(at(14, -21)); b.board(r); b.ride(r, r.length - 1.5);
    b.tick({ x: -0.6, z: -0.8, jump: true, jumpHeld: true });
    b.go(-60, b.p.pos.z, () => b.p.state === 'wallrun', { x: -0.85, z: -0.5, jumpHeld: true }, 200);
    b.go(-60, -33, () => b.p.pos.x < -51.5 || b.p.state !== 'wallrun', { x: -1, z: 0 }, 300);
    b.jump(-61, -32); b.land(-60, -32); b.take('spurs');
  },
};

/** Out to the windmill and up on a blade. */
function windmill(b: Rider) {
  b.path([0, 14], [-9, 12], [-10.5, 3], [-32.5, 2], [-36, -8]);
  b.runTo(at(-39.6, -8)); const h = b.hub.hooks;
  // Town hook is 0; canyon hooks 1 to 3, blades 4 to 7.
  b.jump(-48, -8); b.swing([h[1].pos], at(-60, -8)); b.land(-60, -8);
  b.runTo(at(-66.6, -8)); b.jump(h[2].pos.x, h[2].pos.z); b.swing([h[2].pos, h[3].pos], at(-99, -8)); b.land(-99, -8);
  b.settle(-104.5, -8);
  const p = b.p, blades = h.slice(4, 8);
  // Wait for a blade low on the near side and on its way up.
  let blade = blades[0];
  b.waitFor(() => !!(blade = blades.find((q) => q.pos.y > 6 && q.pos.y < 7.4 && q.pos.y > q.prev.y)!));
  b.jump(-118, -8);
  b.go(-118, -8, () => p.target === blade && p.vel.y < 5, {}, 200);
  b.tick({ x: -1, lasso: true, jumpHeld: true });
  b.waitFor(() => b.p.hook !== null);
}

/** The patch on top of the mill: the same ride, but off to the side at the very top. */
export function patch1(b: Rider) {
  windmill(b);
  // Lean toward the mill on the way up, and go as the blade tops out.
  b.go(-120, -18, () => b.p.hook!.pos.y > 18.4, {}, 900);
  b.go(-118.6, -24, () => b.p.vel.z < -1.5, {}, 600);
  b.jump(-118, -20);
  b.go(-118, -15.4, () => b.p.grounded, {}, 400);
  const h = b.hub.hooks[8].pos;
  b.settle(-118.4, -13.4); b.runTo(at(-118.8, -17.4)); b.jump(h.x, h.z); b.swing([h], at(-118, -41)); b.land(-118, -41);
  b.go(-117.2, -43.4, () => b.a.progress.patches[0], {}, 400);
}

/** Hold crouch, press dive, keep pressing, and steer down a road. */
export function roll(b: Rider, way: [number, number][]) {
  const p = b.p;
  b.tick({ ...b.toward(...way[0]), crouch: true, crouchHeld: true });
  let n = 0;
  for (const [x, z] of way) {
    const d = b.toward(x, z);
    b.go(x + d.x * 4, z + d.z * 4, () => {
      if (n++ % 40 === 4) b.tick({ ...b.toward(x, z), crouchHeld: true, dive: true });
      return (x - p.pos.x) * d.x + (z - p.pos.z) * d.z < 0;
    }, { crouchHeld: true });
  }
}

/** Hop on the next platform circling `c`, and off again near `to`. */
export function ride(b: Rider, c: Vector3, r: number, from: { x: number; z: number }, to: { x: number; z: number }) {
  const spot = () => b.g.level.movers.filter((m) => m.look === undefined && Math.hypot(m.body.pos.x - c.x, m.body.pos.z - c.z) < 0.1)
    .map((m) => new Vector3(0, 0, r).applyQuaternion(m.body.quat).add(c)).sort((u, v) => dist(u, b.p.pos) - dist(v, b.p.pos))[0];
  const dist = (u: { x: number; z: number }, v: { x: number; z: number }) => Math.hypot(u.x - v.x, u.z - v.z);
  // Stand at the inner edge until one is coming.
  let last = 99;
  const edge = { x: c.x + (from.x - c.x) * 0.86, z: c.z + (from.z - c.z) * 0.86 };
  b.settle(edge.x, edge.z);
  b.waitFor(() => { const d = dist(spot(), b.p.pos), ok = d < 5 && d < last; last = d; return ok; });
  const s = spot(); b.jump(s.x, s.z);
  // Ease in over the middle of it, wherever it has got to.
  for (let n = 0; !b.p.grounded; n++) {
    if (n > 200) b.fail('missed the platform');
    const q = spot(), dx = q.x - b.p.pos.x - b.p.vel.x * 0.25, dz = q.z - b.p.pos.z - b.p.vel.z * 0.25, d = Math.hypot(dx, dz);
    b.tick({ x: dx / Math.max(1, d), z: dz / Math.max(1, d), jumpHeld: true });
  }
  for (let n = 0; dist(b.p.pos, to) > 5.2; n++) { if (n > 3000 || b.g.respawns) b.fail('missed the stop'); const q = spot(); b.tick(dist(q, b.p.pos) > 0.4 ? { x: b.toward(q.x, q.z).x * 0.4, z: b.toward(q.x, q.z).z * 0.4 } : {}); }
  b.jumpTo(to);
}
