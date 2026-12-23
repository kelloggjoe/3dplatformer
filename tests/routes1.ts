import { Vector3 } from 'three';
import { at, type Rider } from './rider';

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
    b.settle(0, 13); b.pound();
    // Porch, saloon roof, ring, bank roof.
    b.path([3.2, 20]); b.jumpTo(at(7.6, 20.6)); b.runTo(at(8, 20.8)); b.jumpTo(at(12, 21)); b.settle(17, 21); b.pound();
    b.runTo(at(15.6, 15)); const ring = b.hub.hooks[0].pos; b.jump(ring.x, ring.z); b.swing([ring], at(16, -2)); b.land(16, 0); b.settle(17, 0); b.pound();
    b.path([5, 1], [-11, -5]); b.settle(-11.6, -5); b.jumpTo(at(-14, -5)); b.jumpTo(at(-17, -6)); b.settle(-22, -9); b.pound();
    b.path([-33, 10], [-41.5, 24]); b.jumpTo(at(-52, 24)); b.settle(-53, 24); b.pound();
    if (!b.hat('pound').shown) b.fail('too slow');
    b.log.push(`clock ${b.a.clock?.left}`);
    b.runTo(at(-49.8, 23.6)); b.longTo(at(-38, 21)); b.path([-29, 14], [-20, 14.5]); b.take('pound');
  },
  well(b) {
    b.path([-4, 14]); b.settle(-9.4, 10); b.jumpTo(at(-13, 10));
    b.path([-22, 10]);
    b.go(-38, 10, () => b.p.pos.x < -37, { crouch: true, crouchHeld: true }, 3000);
    b.take('well');
    b.go(-46, 7, () => b.p.move === 'Spring'); b.go(-37, 8, () => b.p.grounded);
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
  b.path([0, 14], [-9, 12], [-10.5, 1], [-36, -8]);
  b.runTo(at(-39.6, -8)); const h = b.hub.hooks;
  // Town hook is 0; canyon hooks 1 to 3, blades 4 to 7.
  b.jump(-48, -8); b.swing([h[1].pos], at(-60, -8)); b.land(-60, -8);
  b.runTo(at(-66.6, -8)); b.jump(h[2].pos.x, h[2].pos.z); b.swing([h[2].pos, h[3].pos], at(-99, -8)); b.land(-99, -8);
  b.settle(-104.5, -8);
  const p = b.p, blades = h.slice(4);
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
  b.go(-118, -15.4, () => b.a.progress.patches[0], {}, 400);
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
