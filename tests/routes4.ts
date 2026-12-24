import { gap, load, LOADS, PRESS, puffing, shut } from '../src/sim/hubs/hub4b';
import { FANS, HULK } from '../src/sim/hubs/hub4';
import { at, type Rider } from './rider';
import { frame, vent, zigzag } from './routes2';
import { type Course, race } from './racer';
import { CHUTE } from '../src/sim/hubs/hub4b';

type P = { x: number; z: number };
type Fr = ReturnType<typeof frame>;
const EAST = Math.PI / 2, WEST = -EAST, NORTH = Math.PI;
const mod = (x: number, n: number) => ((x % n) + n) % n;
export const chute: Course = { way: CHUTE, posts: [[46, 1.3], [58, -1.3], [122, 1.3], [134, -1.3]], wires: [28, 68, 154], gaps: [[92, 102], [178, 188]], time: 17.5 };
const W = frame(-44, -10, WEST), E = frame(44, -10, EAST);
/** Kick from wall to wall and leave the last one still in the air, heading for `aim`. */
export function kicks(b: Rider, w: Fr, f0: number, n: number, aim: P, first = 1, last = 8.5, shut = false, straight = false) {
  const p = b.p, dir = (i: number) => w.dir(1, (i % 2 ? -1 : 1) * 0.35 * first);
  const lean = (i: number, done: () => boolean) => { for (let k = 0; !done(); k++) { if (k > 300 || b.g.respawns || p.grounded) b.fail(`wall ${i}`); b.tick({ ...(straight && i === 0 && w.f(p.pos) < f0 - 2.4 ? w.dir(1, -w.s(p.pos) * 0.3) : dir(i)), jumpHeld: !(shut && i === 0) }); } };
  for (let i = 0; i < n; i++) {
    lean(i, () => p.state === 'wallrun');
    lean(i, () => w.f(p.pos) > f0 + 10.5 * i + last || p.state !== 'wallrun');
    b.tick({ ...(i + 1 < n ? dir(i + 1) : b.toward(aim.x, aim.z)), jump: true, jumpHeld: true });
  }
}
/** Bounce along drones already in the air, holding jump. */
function bounces(b: Rider, list: { home: P }[]) { const p = b.p; for (const d of list) { const c = p.combo; b.go(d.home.x, d.home.z, () => p.combo > c || p.grounded, { jumpHeld: true }, 500); if (p.grounded) b.fail('missed a drone'); } }
const drones = (b: Rider, ...i: number[]) => i.map((n) => b.hub.drones[n]);
const hooks = (b: Rider, ...i: number[]) => i.map((n) => b.hub.hooks[n].pos);
/** Glide until over a spot. */
export function flyTo(b: Rider, x: number, z: number, near = 0.8) { const p = b.p; b.go(x, z, () => Math.hypot(p.pos.x - x, p.pos.z - z) < near || p.grounded, { jumpHeld: true }, 6000); }
export function open(b: Rider, q: P) { const p = b.p; if (p.state === 'glide') return; b.go(q.x, q.z, () => p.vel.y < 0.5, { jumpHeld: true }); b.held0(); b.tick(b.toward(q.x, q.z)); b.tick(b.toward(q.x, q.z)); b.jump(q.x, q.z); }
const west = (b: Rider, s: number) => { b.path([-6, 8], [-24, -4], [W.P(4, Math.max(-12, Math.min(12, s))).x, W.P(4, Math.max(-12, Math.min(12, s))).z]); const q = W.P(8, s); b.settle(q.x, q.z, 0.4); };
const east = (b: Rider, s: number) => { b.path([6, 8], [30, 14.6], [38, 3]); const e = E.P(4, Math.max(-12, Math.min(12, s))), q = E.P(8, s); b.path([e.x, e.z]); b.settle(q.x, q.z, 0.4); };
const down = (b: Rider) => { const p = b.p; b.path([-3, 8], [-4, -4]); b.go(-3, -16, () => p.pos.y < -17 && p.grounded); };
const run = (b: Rider, q: P, extra = {}) => b.runTo(q, extra);

export const hub4: Record<string, (b: Rider) => void> = {
  sling(b) {
    const p = b.p; west(b, 20);
    const [h0, h1, h2] = [hooks(b, 2, 3, 4)].flat(), A = LOADS[0], B = LOADS[1];
    // Off as the first crate is on its way back to the middle.
    b.waitFor(() => Math.abs(load(b.g.time + 2.75, 0) - 20) < 0.4 && Math.abs(load(b.g.time + 2.75, 0) - 20) < 0.4);
    run(b, W.P(13.6, 20)); b.jump(h0.x, h0.z);
    b.swing([h0, h1], W.P(A[0], load(b.g.time + 2.3, 0)));
    for (let n = 0; !p.grounded; n++) { if (n > 300) b.fail('first crate'); const q = W.P(A[0], load(b.g.time + 0.1, 0)); b.tick({ ...b.toward(q.x, q.z), jumpHeld: true }); }
    const on = (i: number, till: () => boolean) => { for (let n = 0; !till(); n++) { if (n > 1500) b.fail('waiting on a crate'); const q = W.P(LOADS[i][0] + (i ? 1.4 : 1.4), load(b.g.time + 0.06, i)), d = Math.hypot(q.x - p.pos.x, q.z - p.pos.z), t = b.toward(q.x, q.z), k = Math.min(1, d); b.tick({ x: t.x * k, z: t.z * k }); } };
    on(0, () => p.stateTime > 0.3 && Math.abs(load(b.g.time + 0.5, 0) - load(b.g.time + 0.5, 1)) < 1.6);
    b.held0(); b.jumpTo(W.P(B[0], load(b.g.time + 0.6, 1)));
    on(1, () => Math.abs(load(b.g.time + 0.5, 1) - 20) < 1.2);
    b.jump(h2.x, h2.z); b.swing([h2], W.P(81, 20)); b.land(W.P(81, 20).x, W.P(81, 20).z); b.take('sling');
  },
  stacks(b) {
    west(b, 0); const h = hooks(b, 5, 6), q = W.P(77);
    run(b, W.P(13.6)); b.tick({ ...W.dir(1, 0.35), jump: true, jumpHeld: true });
    kicks(b, W, 17, 2, h[0]); b.swing(h, q); b.land(q.x, q.z); b.take('stacks');
  },
  redeye(b) {
    west(b, -21); const R = frame(W.P(14, -21).x, W.P(14, -21).z, WEST), d = drones(b, 4, 5, 6, 7, 8), h = hooks(b, 7, 8);
    run(b, R.P(-0.4)); b.jump(d[0].home.x, d[0].home.z); bounces(b, d.slice(0, 3));
    kicks(b, R, 21, 2, h[0], 1, 8.5, false, true); b.swing(h, d[3].home); bounces(b, d.slice(3)); const q = W.P(107, -21); b.land(q.x, q.z); b.take('redeye');
  },
  pilot(b) {
    const p = b.p, g = (i: number) => E.P(24 + i * 16, 23); east(b, 23);
    b.waitFor(() => !puffing(b.g.time + 1.05, 0) && puffing(b.g.time + 1.15, 0));
    run(b, E.P(13.6, 23)); b.jump(g(0).x, g(0).z); open(b, g(0));
    for (let i = 0; i < 4; i++) { flyTo(b, g(i).x, g(i).z, 1.6); vent(b, g(i).x, g(i).z, -10 + i * 4 + (i < 3 ? 16 : 18.6)); }
    const q = E.P(88, 23); flyTo(b, q.x, q.z, 1.5); b.take('pilot'); void p;
  },
  spokes(b) {
    const p = b.p, v = E.P(23); east(b, 0);
    run(b, E.P(13.6)); b.jump(v.x, v.z); open(b, v); vent(b, v.x, v.z, 20);
    for (let n = 0; n < 1600 && Math.abs(mod(b.g.time, (Math.PI * 2) / 0.8) - START) > 0.02; n++) b.tick({ ...(Math.hypot(p.pos.x - v.x, p.pos.z - v.z) > 0.3 ? b.toward(v.x, v.z) : {}), jumpHeld: true });
    for (const [f, s] of [[44, 12], [54, 16], [64, 16.6], [74, 13], [84, 2]]) { const q = E.P(f, s); flyTo(b, q.x, q.z, 1.5); }
    b.take('spokes');
  },
  meltdown(b) {
    const M = frame(E.P(14, -23).x, E.P(14, -23).z, EAST), d = drones(b, 9, 10, 11); east(b, -12); const s = M.P(-6); b.settle(s.x, s.z); b.pound();
    run(b, M.P(-0.4)); const v1 = M.P(9), v2 = M.P(55); b.jump(v1.x, v1.z); open(b, v1); vent(b, v1.x, v1.z, 10.4);
    const a = M.P(23, 1.2); flyTo(b, a.x, a.z, 1); b.held0(); kicks(b, M, 24, 2, v2, 1, 8.5, true); open(b, v2); flyTo(b, v2.x, v2.z, 1); vent(b, v2.x, v2.z, 18);
    b.go(d[0].home.x, d[0].home.z, () => Math.hypot(b.p.pos.x - d[0].home.x, b.p.pos.z - d[0].home.z) < 1.4, { jumpHeld: true }); b.held0(); bounces(b, d);
    b.land(M.P(100).x, M.P(100).z); b.take('meltdown'); b.log.push(`clock ${b.a.clock?.left}`);
  },
  chute(b) { down(b); b.path([10, -6], [15, 0], [15, 26], [25, 27]); const r = race(b, chute); b.log.push(`clock ${JSON.stringify(r)}`); b.take('chute'); if (!b.has('chute')) b.fail('lost: ' + JSON.stringify(r)); },
  duct(b) {
    const D = frame(-33, 32, NORTH); down(b); b.pad(-15.4, -20); b.settle(D.P(-4).x, D.P(-4).z);
    b.waitFor(() => shut(b.g.time + LEAD - 0.02, 1) && !shut(b.g.time + LEAD, 1));
    run(b, D.P(-0.4)); zigzag(b, D, 3, 5, 66.5); b.take('duct');
  },
  press(b) {
    const p = b.p, Q = PRESS; down(b); b.path([2, -34], [24, -34.6]); b.settle(30.6, -34.6); b.settle(Q.x, -56.4); b.settle(Q.x, -62);
    b.waitFor(() => mod(b.g.time, Q.T) > ON && mod(b.g.time, Q.T) < ON + 0.03);
    const z = -62, L = at(Q.x - 2, z), R = at(Q.x + 2, z); let k = 0;
    b.jump(L.x, z);
    for (let n = 0; p.pos.y < Q.out - 1.4; n++) {
      if (n > 40 || b.g.respawns) b.fail('shaft'); const q = k ? R : L, side = k ? 1 : -1;
      for (let j = 0; p.state !== 'wall'; j++) { if (j > 200 || p.grounded) b.fail('no wall'); b.tick({ x: side, z: Math.max(-1, Math.min(1, z - p.pos.z)), jumpHeld: true }); }
      b.log.push(`${b.g.time.toFixed(2)} y ${p.pos.y.toFixed(1)} gaps ${[0, 1, 2].map((i) => gap(b.g.time, i).toFixed(1))}`); void q;
      k = 1 - k; b.jump(k ? R.x : L.x, z);
    }
    b.land(Q.x, Q.z1 + 4); b.take('press');
  },
  ring(b) {
    const p = b.p, r = b.hub.rails; b.path([-2, 8], [-14, -4], [-14.5, -34]); b.pad(-14, -52); b.settle(-32, -63);
    b.runTo(at(-30.4, -63.4)); b.jump(-26, -63.6); b.board(r[0]);
    b.ride(r[0], r[0].length - 12); b.hop(at(0.5, 0.86), r[1]);
    const leap = (i: number, u: number) => { b.ride(r[i], r[i].length * u - p.speed * 0.25); const t = p.vel.clone().normalize(); b.tick({ x: t.x, z: t.z, jump: true, jumpHeld: true }); for (let n = 0; p.rail !== r[i]; n++) { if (n > 200 || p.grounded) b.fail('lost the rail'); const v = p.vel; const m = Math.hypot(v.x, v.z); b.tick({ x: v.x / m, z: v.z / m, jumpHeld: true }); } b.held0(); };
    leap(1, 0.45); b.ride(r[1], r[1].length - 7); b.hop(at(-0.86, 0.5), r[2]); leap(2, 0.42); leap(2, 0.72); b.rideOff(r[2]); b.go(10.6, 18.4, () => p.grounded); b.take('ring');
  },
  walk(b) {
    const p = b.p, r = b.hub.rails, h = hooks(b, 0), d = drones(b, 0, 1); b.path([6, 26], [12, 28]); b.pad(15, 28); b.settle(36, 37);
    b.runTo(at(36, 43)); b.jump(36, 48); b.board(r[3]); b.rideOff(r[3]); b.jump(h[0].x, h[0].z);
    b.swing(h, at(-10, 78)); b.board(r[4]); b.ride(r[4], r[4].length - 1.2); b.jump(d[0].home.x, d[0].home.z); bounces(b, d);
    b.go(-34.6, 64, () => p.rail === r[5], { jumpHeld: true }, 400); b.held0(); b.rideOff(r[5]); b.go(-17, 33.4, () => p.grounded); b.take('walk');
  },
  works(b) {
    const p = b.p, r = b.hub.rails, w = frame(-37.9, 31, NORTH), h = hooks(b, 1), d = drones(b, 2, 3); b.path([-6, 26], [-12, 28]); b.pad(-15, 28); b.settle(-37.9, 36);
    b.runTo(w.P(-0.7)); b.jump(w.P(6).x, w.P(6).z); b.board(r[6]); b.ride(r[6], r[6].length - 1.4); b.tick({ ...w.dir(1, 0.35), jump: true, jumpHeld: true });
    kicks(b, w, 27, 2, h[0]); b.swing(h, d[0].home); bounces(b, d);
    const v = at(-14, -42); open(b, v); flyTo(b, v.x, v.z, 1); vent(b, v.x, v.z, 45); flyTo(b, -3, -26, 1.2); b.take('works'); void p;
  },
};
/** Moments to go, found by trying. */
const START = 0, LEAD = 1.5, ON = 1.1;
export function patch4(b: Rider) {
  hub4.works(b); const H = HULK.at, v = at(H.x, H.z + HULK.l + 3.4), p = b.p, F = FANS[0].at;
  b.path([0, H.z + 6]); b.runTo(at(0, H.z + HULK.l - 0.4)); b.jump(v.x, v.z); open(b, v); vent(b, v.x, v.z, 60); flyTo(b, F.x, F.z, 0.6); b.go(F.x, F.z, () => b.a.progress.patches[3] || p.pos.y < 50);
}
