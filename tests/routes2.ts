import { Vector3 } from 'three';
import type { Rail } from '../src/sim/rail';
import { shutter } from '../src/sim/hubs/hub2';
import { at, type Rider } from './rider';
import { roll } from './routes1';

/** Local axes: forward and right from a heading. */
export const frame = (x: number, z: number, h: number) => {
  const F = Math.sin(h), G = Math.cos(h);
  return { P: (f: number, s = 0) => at(x + F * f - G * s, z + G * f + F * s), f: (p: Vector3) => (p.x - x) * F + (p.z - z) * G, s: (p: Vector3) => -(p.x - x) * G + (p.z - z) * F, dir: (f: number, s: number) => { const l = Math.hypot(f, s); return at((F * f - G * s) / l, (G * f + F * s) / l); } };
};
type Fr = ReturnType<typeof frame>;
const EAST = Math.PI / 2, WEST = -EAST;

/** Kick from wall to wall. Walls alternate right, left, starting `f0` ahead, 10.5 m apart. */
export function zigzag(b: Rider, w: Fr, f0: number, n: number, end: number, first = 1) {
  const p = b.p, dir = (i: number) => w.dir(1, (i % 2 ? -1 : 1) * 0.35 * first);
  const lean = (i: number, done: () => boolean) => { for (let k = 0; !done(); k++) { if (k > 300 || b.g.respawns || p.grounded) b.fail(`wall ${i}`); b.tick({ ...dir(i), jumpHeld: true }); } };
  b.tick({ ...dir(0), jump: true, jumpHeld: true });
  for (let i = 0; i < n; i++) {
    lean(i, () => p.state === 'wallrun');
    lean(i, () => w.f(p.pos) > f0 + 10.5 * i + 11.5 - 3 || p.state !== 'wallrun');
    b.tick({ ...(i + 1 < n ? dir(i + 1) : w.dir(1, 0)), jump: true, jumpHeld: true });
  }
  const e = w.P(end); b.land(e.x, e.z);
}
/** Ride a rail, jumping anything across it. */
function rideBeam(b: Rider, r: Rail, s: number) { b.ride(r, s - b.p.speed * 0.3); b.jump(r.pts[r.pts.length - 1].x, r.pts[r.pts.length - 1].z); const p = b.p; b.waitFor(() => { if (!p.rail) b.tick({ jumpHeld: true }); return p.rail === r || p.grounded; }); if (p.rail !== r) b.fail('lost the rail'); }

export const hub2: Record<string, (b: Rider) => void> = {
  lanes(b) {
    const r = b.hub.rails, p = b.p;
    b.path([4, 28], [12, 17], [30, 20]);
    b.runTo(at(37.4, 20)); b.jump(45, 20); b.board(r[0]);
    rideBeam(b, r[0], r[0].length * 0.6);
    b.rideOff(r[0]); b.land(82, 20);
    b.settle(84, 24);
    const A = frame(84, 27, 0), B = frame(77, 113, WEST);
    lanes(b, A, r.slice(1, 4), 78);
    const e = A.P(86); b.land(e.x, e.z); b.settle(82, 113);
    lanes(b, B, r.slice(4, 7), 88);
    const q = B.P(96); b.land(q.x, q.z); b.take('lanes');
    void p;
  },
  shutters(b) {
    const w = frame(-32, 8, WEST), p = b.p;
    b.path([-9, 28], [-12, 10], [-31.6, 8]);
    zigzag(b, w, 3, 1, 22);
    b.runTo(w.P(24)); const z = frame(-57.5, 8, WEST);
    b.runTo(z.P(-0.4)); zigzag(b, z, 3, 3, 46);
    const s = frame(-57.5 - 50.5, 8, WEST);
    const q = s.P(-5); b.settle(q.x, q.z);
    // From a standing start it takes about a second to reach the first.
    b.waitFor(() => shutter(b.g.time + 0.95, 0) < 0.5 && shutter(b.g.time + 1.05, 0) >= 0.5);
    b.runTo(s.P(-0.4)); zigzag(b, s, 3, 4, 58);
    b.take('shutters'); void p;
  },
  rustler(b) {
    const p = b.p;
    b.path([-4, 32], [-8, 23]); b.jumpTo(at(-13, 23)); b.settle(-13, 23); b.jumpTo(at(-17, 23)); b.settle(-17.6, 23);
    const thief = b.hub.props.find((q) => q.kind === 'thief')!, lines = b.hub.rails.filter((r) => r.closed && !r.oneWay);
    const inner = lines[1], outer = lines[0];
    b.wait(0.3); b.jump(-22, 26);
    b.go(-22, 32, () => p.rail === inner);
    for (let n = 0; !b.has('rustler'); n++) {
      if (n > 120 * 60) b.fail('never caught them');
      if (p.grounded) b.fail('fell off the loop');
      const v = p.vel.clone().setY(0).normalize(), mine = p.rail, on = [outer, inner].map((r) => r.nearest(thief.pos, 0.6, 1, 1) >= 0);
      const want = on[0] ? outer : on[1] ? inner : mine;
      if (mine && want !== mine && p.stateTime > 0.3) {
        const s = want!.nearest(p.pos, 7, 6, 6), q = new Vector3(), t = new Vector3(); want!.at(s, q, t);
        const d = q.sub(p.pos).setY(0).normalize().multiplyScalar(0.8).addScaledVector(v, 0.6).normalize();
        b.tick({ x: d.x, z: d.z, jump: true, jumpHeld: true });
        for (let k = 0; !p.rail && k < 200; k++) b.tick({ x: d.x, z: d.z, jumpHeld: true });
      } else b.tick({ x: v.x, z: v.z });
    }
  },
  water(b) {
    b.path([8, 32], [24, 20], [39, 2], [39, -13.5]); b.settle(36, -13);
    b.jumpTo(at(33.6, -18.6)); b.settle(32.6, -19.4);
    const E = at(45, -19.6), W = at(33, -19.6);
    corner(b, at(34.8, -20.4), [1, -0.3], E); b.settle(45.8, -19.4);
    corner(b, at(44, -20.4), [-1, -0.3], W); b.settle(32.2, -19.4);
    corner(b, at(34, -20.4), [1, -0.3], E); b.settle(45.4, -19);
    b.runTo(at(44, -17.8)); b.jumpTo(at(39, -17)); b.settle(39, -19);
    b.shaft(at(44, -19), at(34, -19), at(44.4, -19), 15.6); b.settle(45.6, -19.4);
    corner(b, at(43, -20.4), [-1, -0.3], W); b.take('water');
  },
  spark(b) {
    const r = b.hub.rails.find((q) => Math.abs(q.pts[0].x + 46.6) < 0.1)!, h = b.hub.hooks;
    b.path([-4, 32], [-8, 14], [-28, -10], [-34, -22], [-43.4, -22]);
    b.jump(-52, -22); b.board(r); rideBeam(b, r, r.length * 0.55); b.rideOff(r); b.land(-95, -22);
    b.runTo(at(-100.6, -22)); b.jump(h[0].pos.x, h[0].pos.z); b.swing([h[0].pos, h[1].pos], at(-136, -22)); b.land(-134, -22);
    const x = -136; b.runTo(at(x, -26)); b.runTo(at(x, -28.1));
    b.drones(b.hub.drones.map((d) => d.home), at(x, -65)); b.settle(x + 1, -65);
    const e = frame(x + 6, -65, EAST);
    b.runTo(e.P(-0.4)); zigzag(b, e, 3, 2, 32, -1);
    const t = x + 6 + 38;
    b.runTo(at(t - 3.5, -65));
    roll(b, [[t + 6, -65], [t + 20, -67], [t + 34, -61], [t + 46, -62]]);
    b.runTo(at(t + 47, -62), { crouchHeld: true }); b.settle(t + 49, -62, 0.8); b.pound();
    b.take('spark');
  },
  tank(b) {
    b.path([0, 20], [0.4, 5]); b.stop(); b.jumpTo(at(3.8, 4.6)); b.settle(3.8, 4.6); b.jumpTo(at(8, 3)); b.settle(8.4, -0.4);
    b.jumpTo(at(8.4, -5.6)); b.settle(8.8, -6.4); b.jumpTo(at(11.6, -11)); b.settle(12.1, -11.9); b.pound(); b.waitFor(() => b.p.grounded || b.has('tank')); b.take('tank');
    b.go(13.1, -10.9, () => b.p.move === 'Spring'); b.go(8, 2, () => b.p.grounded && b.p.pos.y < 8);
  },
  updraft(b) {
    const p = b.p; b.path([-8, 35], [-40, 35]); b.runTo(at(-41.4, 35));
    b.jump(-44, 35); vent(b, -44, 35, 13.4);
    const sky = b.hub.rails.find((q) => Math.abs(q.pts[0].x + 51) < 0.1)!;
    b.go(-53, 40.4, () => p.rail === sky, { jumpHeld: true }, 600);
    b.ride(sky, sky.length - 1.2);
    b.tick({ z: 1, jump: true, jumpHeld: true });
    b.go(-73, 114, () => p.vel.y < 0.5, { jumpHeld: true }); (b as unknown as { held: boolean }).held = false; b.tick({ z: 1 }); b.tick({ z: 1 });
    b.jump(-73, 114); b.go(-73, 114, () => Math.hypot(p.pos.x + 73, p.pos.z - 114) < 2, { jumpHeld: true }, 900);
    vent(b, -73, 114, 12.4); b.take('updraft');
  },
};
/** Rise on a vent with the poncho open. */
export function vent(b: Rider, x: number, z: number, top: number) {
  const p = b.p;
  if (p.state !== 'glide') { b.go(x, z, () => p.vel.y < 0.5); (b as unknown as { held: boolean }).held = false; b.tick({}); b.tick({}); b.jump(x, z); }
  for (let n = 0; p.pos.y < top; n++) { if (n > 900 || b.g.respawns) b.fail('no lift'); b.tick({ ...(Math.hypot(p.pos.x - x, p.pos.z - z) > 0.4 ? b.toward(x, z) : {}), jumpHeld: true }); }
}
/** Run at a wall along `d`, follow it, and kick off onto the next ledge. */
function corner(b: Rider, from: { x: number; z: number }, d: [number, number], to: { x: number; z: number }) {
  const p = b.p, l = Math.hypot(...d), x = d[0] / l, z = d[1] / l;
  b.go(from.x + x * 9, from.z + z * 9, () => (from.x - p.pos.x) * x + (from.z - p.pos.z) * z < 0.3);
  b.tick({ x, z, jump: true, jumpHeld: true });
  for (let n = 0; p.state !== 'wallrun'; n++) { if (n > 160 || p.grounded) b.fail('no wall'); b.tick({ x, z, jumpHeld: true }); }
  for (let n = 0; n < 55 && p.state === 'wallrun'; n++) b.tick({ x, z, jumpHeld: true });
  b.jump(to.x, to.z); b.land(to.x, to.z);
}
/** Three tracks side by side: change to a clear one whenever something is coming. */
function lanes(b: Rider, w: Fr, r: Rail[], len: number) {
  const p = b.p, W = 4.5;
  b.runTo(w.P(-0.4)); const q = w.P(8); b.jump(q.x, q.z); b.board(r[1]);
  const clear = (l: number, reach: number) => {
    const f = w.f(p.pos), sp = p.speed;
    for (let u = 0; u < reach / sp; u += 0.02) for (const z of b.g.level.lasers) {
      z.move?.(b.g.time + u, z);
      if (z.on && !z.on(b.g.time + u)) continue;
      const m = z.a.clone().add(z.b).multiplyScalar(0.5);
      if (z.a.y - w0 > 2.2 && Math.abs(w.s(m) - l * W) < 2 && Math.abs(w.f(m) - f - sp * u) < 2.4) return false;
    }
    return true;
  };
  const w0 = p.pos.y - 0.8;
  let lane = 0;
  while (w.f(p.pos) < len - 12) {
    if (p.rail && p.stateTime > 0.1) {
      if (!clear(lane, 21)) {
        const n = [lane - 1, lane + 1].filter((l) => Math.abs(l) < 2).find((l) => clear(l, 26));
        if (n !== undefined) { const d = w.dir(0.3, n - lane); b.hop(d, r[n + 1]); lane = n; continue; }
      }
      const low = b.g.level.lasers.some((z) => !z.move && z.a.y - w0 < 1.5 && Math.abs(w.s(z.a.clone().add(z.b).multiplyScalar(0.5)) - lane * W) < 1 && Math.abs(w.f(z.a) - w.f(p.pos) - p.speed * 0.3) < 0.3 && clear(lane, 2));
      if (low && !b.g.level.lasers.some((z) => !z.move && z.a.y - w0 > 2 && Math.abs(w.f(z.a) - w.f(p.pos) - 5) < 4 && Math.abs(w.s(z.a.clone().add(z.b).multiplyScalar(0.5)) - lane * W) < 1)) { const d = w.dir(1, 0); b.tick({ ...d, jump: true, jumpHeld: true }); continue; }
    }
    if (p.grounded || b.g.respawns) b.fail('off the lanes');
    b.tick({ ...w.dir(1, 0), jumpHeld: !p.rail });
  }
  b.waitFor(() => !p.rail);
}

/** The patch behind the shaft: loop line, hop right, run the outside wall, turn in at the corner. */
export function patch2(b: Rider) {
  const p = b.p, [outer, inner] = b.hub.rails.filter((r) => r.closed && !r.oneWay);
  b.path([4, 28], [6, 22]); b.jumpTo(at(10.4, 22)); b.settle(10.4, 22); b.jumpTo(at(15, 22)); b.settle(14, 23.4);
  b.runTo(at(18, 21.6)); b.jump(22, 18.6); b.go(22, 14, () => p.rail === inner);
  b.waitFor(() => p.pos.z < 10); b.hop(at(0.8, -0.6), outer);
  b.waitFor(() => p.pos.z < -8);
  b.tick({ x: 0.8, z: -0.6, jump: true, jumpHeld: true });
  b.go(60, -40, () => p.state === 'wallrun', { x: 0.35, z: -0.9, jumpHeld: true }, 200);
  b.go(60, -40, () => p.state !== 'wallrun', { x: 0.1, z: -1 }, 200);
  b.go(35, -25.4, () => b.a.progress.patches[1] || p.grounded, {}, 300);
  b.go(34.6, -25.4, () => b.a.progress.patches[1], {}, 300);
}
