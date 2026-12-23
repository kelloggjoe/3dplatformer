import { BEAM, DIE, FELT, LAMPS, lampAt, LOW, NEON, reel, REELS, SEVEN } from '../src/sim/hubs/hub3b';
import { Vector3 } from 'three';
import type { Rider } from './rider';
import { at } from './rider';
import { blowing, FANS, holed, FIELD, rock, SPIRE, SPOT } from '../src/sim/hubs/hub3';
import { frame, vent, zigzag } from './routes2';

const EAST = Math.PI / 2, WEST = -EAST;
const WIND = at(-4.6, 7);
/** Up the big wind to `top`. */
function bigWind(b: Rider, top: number) { b.path([-4, 14]); b.jump(WIND.x, WIND.z); vent(b, WIND.x, WIND.z, top); }
/** Glide until over a spot, then let go. */
function flyTo(b: Rider, x: number, z: number, near = 0.8) {
  const p = b.p;
  b.go(x, z, () => Math.hypot(p.pos.x - x, p.pos.z - z) < near || p.grounded, { jumpHeld: true }, 6000);
}
const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));

export const hub3: Record<string, (b: Rider) => void> = {
  sevens(b) {
    const p = b.p;
    b.path([16, 24], [20.6, 19]); b.go(22.8, 17.4, () => p.state === 'fling'); b.waitFor(() => p.grounded);
    b.path([10, 66], [4, 90]);
    REELS.forEach((r, i) => { b.settle(r.x, 104, 0.4); b.stop();
      // Leave the ground so the pound lands on the seven.
      b.waitFor(() => reel(b.g.time + 0.5, i) === SEVEN && reel(b.g.time + 0.42, i) !== SEVEN); b.pound(); });
    b.go(1, 102, () => b.has('sevens'));
  },
  felt(b) {
    const p = b.p;
    b.path([16, 24], [20.6, 19]); b.go(22.8, 17.4, () => p.state === 'fling'); b.waitFor(() => p.grounded);
    b.path([8, 70], [-8, 80]); b.settle(-15.6, 80);
    FELT.forEach(([x, z, , c], i) => { const was = i ? FELT[i - 1][3] : 0; if (was === 2) { const cards = b.hub.props.filter((q) => q.kind === 'felt'); b.settle(FELT[i - 1][0], FELT[i - 1][1]); if (cards[i].a > 0.5) { b.jump(p.pos.x, p.pos.z); b.waitFor(() => p.grounded); b.held0(); b.stop(); } } b.jumpTo(at(x, z)); void c; });
    b.jumpTo(at(-50.4, 72.2)); b.take('felt');
  },
  lights(b) {
    const p = b.p, q = new Vector3(), way: [number, number][] = [[-27, -24], [-23, -37], [-33.6, -44], [-23, -56], [-23, -69.2], [-34, -61.4], [-42.4, -61.8], [-52, -63], [-60, -65.4], [-63, -66.4]];
    b.path([16, 24], [20.6, 19]); b.go(22.8, 17.4, () => p.state === 'fling'); b.waitFor(() => p.grounded); b.path([8, 56], [-14, 42], [-21, 22], [-26, 0]); b.settle(-27, -18);
    // Never step anywhere a light will be in the time it takes to cross.
    const safe = (x: number, z: number, t: number, m = 0.5) => LAMPS.every((_, i) => { lampAt(b.g.time + t, i, q); return Math.hypot(q.x - x, q.z - z) > BEAM + m; });
    for (const [x, z] of way) for (let n = 0; Math.hypot(x - p.pos.x, z - p.pos.z) > 0.8; n++) {
      if (n > 1500) b.fail('no way past the lights to ' + x + ',' + z);
      const d = Math.hypot(x - p.pos.x, z - p.pos.z), ux = (x - p.pos.x) / d, uz = (z - p.pos.z) / d; let ok = true;
      for (let s = 0.1; s < d / 8 + 0.5; s += 0.08) { const k = Math.min(d, s * 8.4); if (!safe(p.pos.x + ux * k, p.pos.z + uz * k, s)) { ok = false; break; } }
      if (ok) for (let k = 0; k < 400 && Math.hypot(x - p.pos.x, z - p.pos.z) > 0.8; k++) b.tick(b.toward(x, z)); else b.tick({});
      if (b.g.falls) b.fail('seen');
    }
    b.take('lights');
  },
  die(b) {
    const p = b.p, D = DIE, die = b.hub.props.find((q) => q.kind === 'die')!;
    b.path([-16, 20], [-22.6, 13]); b.go(-31, 4, () => p.pos.y < -20 && p.grounded); b.path([-28, 22], [-34, 24], [-34, 60], [-57, 60], [-57, 69]); b.go(-58, D.z, () => p.move === 'Spring'); b.go(D.x, D.z, () => p.grounded, { jumpHeld: true });
    for (let i = 0; i < D.turns; i++) {
      b.settle(die.pos.x, D.z, 0.5); const x0 = die.pos.x;
      b.waitFor(() => Math.abs(die.pos.x - x0) > 0.02); b.jump(p.pos.x - 5, D.z);
      for (let n = 0; n < 8 || !p.grounded; n++) { const x = x0 - D.size; b.tick({ x: Math.max(-1, Math.min(1, (x - p.pos.x - p.vel.x * 0.15) * 0.7)), jumpHeld: true }); }
      b.held0();
    }
    b.settle(die.pos.x - 1, D.z, 0.5); b.jumpTo(at(-97, D.z)); b.take('die');
  },
  neon(b) {
    const p = b.p, N = NEON, f = b.hub.props.find((q) => q.kind === 'cowboy')!, hand = (i: number) => ({ x: N.x - 1.4, z: N.z + f.path![i].z });
    b.path([16, 24], [20.6, 19]); b.go(22.8, 17.4, () => p.state === 'fling'); b.waitFor(() => p.grounded);
    b.path([22, 52]); b.settle(22, N.z + 5);
    const stay = (i: number, till: () => boolean) => { for (let n = 0; !till(); n++) { if (n > 3000) b.fail('stuck on a hand'); const h = hand(i); b.tick({ x: Math.max(-1, Math.min(1, (h.x - p.pos.x) * 0.7)), z: Math.max(-1, Math.min(1, (h.z - p.pos.z) * 0.7)) }); } };
    b.waitFor(() => f.path![1].y < 2.7); b.settle(23.4, hand(1).z, 0.5); b.waitFor(() => f.path![1].y < 2.7); b.jumpTo(hand(1)); b.jumpTo(hand(1));
    if (p.pos.y < LOW + 1.5) b.fail('missed the hand');
    stay(1, () => f.path![1].y > 9.4); b.jumpTo(at(N.x - 1, N.z + 2.6)); b.settle(N.x - 1, N.z + 1.8);
    b.waitFor(() => f.path![0].y < 9.9); b.jumpTo(hand(0)); stay(0, () => f.path![0].y > 17.6); b.jumpTo(at(N.x - 1, N.z - 3)); b.take('neon');
  },
  flight(b) {
    const f = frame(23, 21, EAST - 0.3), q = (n: number, s = 0) => { const p = f.P(n, s); return at(p.x, p.z); };
    b.path([10, 28], [q(2).x, q(2).z]);
    b.jump(q(8).x, q(8).z); vent(b, q(8).x, q(8).z, 11.5); flyTo(b, q(20).x, q(20).z); b.land(q(21).x, q(21).z);
    b.runTo(q(24.6)); b.jump(q(48).x, q(48).z); b.glide([q(47)]); vent(b, q(48).x, q(48).z, 15.4);
    flyTo(b, q(74, 7).x, q(74, 7).z, 1.6); vent(b, q(74, 7).x, q(74, 7).z, 17.4);
    const h = b.hat('flight');
    b.go(h.pos.x, h.pos.z, () => true);
    for (let n = 0; !b.has('flight'); n++) { if (n > 1500 || b.g.respawns) b.fail('missed the target'); const over = Math.hypot(h.pos.x - b.p.pos.x, h.pos.z - b.p.pos.z) < 1.2; b.tick({ ...b.toward(h.pos.x, h.pos.z), jumpHeld: !over }); }
  },
  faithful(b) {
    const p = b.p, c = at(-72, 34), g = (i: number) => { const a = Math.PI / 2 + i * ((Math.PI * 2) / 5); return at(c.x + Math.sin(a) * 13, c.z + Math.cos(a) * 13); };
    b.path([-10, 30], [-23, 24.4]); b.runTo(at(-24.2, 24)); b.jump(-30, 23.6); b.board(b.hub.rails[0]); b.rideOff(b.hub.rails[0]); b.land(-57, 30);
    b.settle(g(0).x + 3, g(0).z);
    const start = (i: number, lead: number) => b.waitFor(() => !blowing(b.g.time + lead - 0.05, i) && blowing(b.g.time + lead, i));
    start(0, 0.4); b.jump(g(0).x, g(0).z);
    b.go(g(0).x, g(0).z, () => p.vel.y < 0.5); (b as unknown as { held: boolean }).held = false; b.tick({}); b.tick({}); b.jump(g(0).x, g(0).z);
    for (let i = 0; i < 5; i++) {
      const top = i * 6 + (i === 4 ? 10.4 : 9.6);
      for (let n = 0; p.pos.y < top; n++) { if (n > 2000 || b.g.respawns) b.fail(`geyser ${i}`); const v = g(i), far = Math.hypot(p.pos.x - v.x, p.pos.z - v.z) > 0.4; b.tick({ ...(far ? b.toward(v.x, v.z) : {}), jump: p.grounded && blowing(b.g.time + 0.3, i) && blowing(b.g.time + 1.2, i), jumpHeld: !p.grounded || blowing(b.g.time, i) }); }
      const to = i < 4 ? g(i + 1) : c;
      if (i < 4) flyTo(b, to.x, to.z, 1.6); else { flyTo(b, to.x, to.z, 1); b.take('faithful'); }
    }
  },
  drop(b) {
    const p = b.p, { x, z } = SPIRE;
    bigWind(b, 36); flyTo(b, x + 7.4, z + 1); b.land(x + 7.4, z + 1); b.settle(x + 6.6, z);
    b.jump(x + 3, z); b.go(x + 3, z, () => p.pos.y < 32);
    let go = false;
    for (let n = 0; !b.has('drop'); n++) {
      if (n > 6000 || b.g.respawns) b.fail('burned on the way down');
      const y = p.pos.y, k = FANS.findIndex((q) => q[0] < y + 0.3);
      if (k < 0) { b.tick({ ...b.toward(x, z) }); continue; }
      const f = FANS[k], below = [f, ...(k === 3 ? [FANS[4]] : [])], dx = p.pos.x - x, dz = p.pos.z - z, a = Math.atan2(dx, dz), t = b.g.time;
      // Follow the nearest hole round.
      const mid = Array.from({ length: f[2] }, (_, i) => f[4] + (t + 0.3) * f[1] + (i * Math.PI * 2) / f[2]).sort((u, v) => Math.abs(wrap(u - a)) - Math.abs(wrap(v - a)))[0];
      // The last pair always meet at the same two places.
      const d = k === 3 ? wrap((Math.abs(a) < Math.PI / 2 ? 0 : Math.PI) - a) : wrap(mid - a), w = a + Math.max(-0.8, Math.min(0.8, d)), g = b.toward(x + Math.sin(w) * 3, z + Math.cos(w) * 3), e = Math.hypot(p.pos.x - x - Math.sin(w) * 3, p.pos.z - z - Math.cos(w) * 3);
      const clear = [0, 0.15, 0.3, 0.45, 0.6].every((u) => below.every((q) => holed(q, t + u, dx + p.vel.x * u * 0.5, dz + p.vel.z * u * 0.5, 0.2)));
      go = go ? y > f[0] - 1.7 && y < f[0] + 4 : clear && y - f[0] < 1.6;
      const sink = y - f[0] > 1.5;
      b.tick({ x: g.x * Math.min(1, e), z: g.z * Math.min(1, e), jumpHeld: !go && !sink || (sink && p.vel.y < -6) });
    }
  },
  stars(b) {
    const c = at(-54, -42), P = (x: number, z: number) => at(c.x + x, c.z + z);
    b.path([-9, 24], [-19, 16]); b.pad(-22.6, 12);
    b.settle(P(-6, 0).x, P(-6, 0).z); const A = P(-9, 0), B = P(12, 4);
    b.jump(A.x, A.z); vent(b, A.x, A.z, 16);
    for (const [x, z] of [[0, -11], [8, -5]]) flyTo(b, P(x, z).x, P(x, z).z, 1);
    flyTo(b, B.x, B.z, 1); vent(b, B.x, B.z, 13); flyTo(b, B.x, B.z, 0.4); vent(b, B.x, B.z, 15);
    for (const [x, z] of [[4, 15], [-10, 14]]) flyTo(b, P(x, z).x, P(x, z).z, 1);
    if (!b.hat('stars').shown) b.fail('stars left');
    b.land(P(-4, 10).x, P(-4, 10).z); b.take('stars');
  },
  tour(b) {
    const p = b.p, a = frame(21.6, -4, EAST), v = b.hub.vents.find((q) => q.radius === 3.2)!, h = b.hub.hooks;
    b.path([8, 24], [10, 3], [12, -4], [20.6, -4]);
    /** Stay inside it until it lets go near `end`; duck under anything hot. */
    const ride = (end: { x: number; z: number }) => {
      for (let n = 0; Math.hypot(p.pos.x - end.x, p.pos.z - end.z) > 1.2; n++) {
        if (n > 4000 || b.g.respawns || p.grounded) b.fail('lost the storm');
        const l = Math.hypot(v.pos.x - v0.x, v.pos.z - v0.z) * 120, gx = v.pos.x + (v.pos.x - v0.x) * 24, gz = v.pos.z + (v.pos.z - v0.z) * 24; v0.x = v.pos.x; v0.z = v.pos.z;
        const m = Math.hypot(gx - p.pos.x, gz - p.pos.z), t = b.toward(gx, gz), k = Math.min(1, m / 1.2);
        const wire = b.g.level.lasers.some((q) => q.a.y > 10 && Math.hypot((q.a.x + q.b.x) / 2 - p.pos.x, (q.a.z + q.b.z) / 2 - p.pos.z) < 5.5 && p.pos.y + 1.9 > q.a.y && ((q.a.x + q.b.x) / 2 - p.pos.x) * p.vel.x + ((q.a.z + q.b.z) / 2 - p.pos.z) * p.vel.z > -4);
        void l;
        b.tick({ x: t.x * k, z: t.z * k, jumpHeld: !wire });
      }
    };
    const v0 = v.pos.clone();
    b.jump(v.pos.x, v.pos.z); vent(b, v.pos.x, v.pos.z, 4); v0.copy(v.pos); ride(a.P(57.6)); flyTo(b, a.P(65).x, a.P(65).z); b.land(a.P(66).x, a.P(66).z);
    b.settle(a.P(62.5).x, a.P(62.5).z); b.runTo(a.P(71)); zigzag(b, a, 74, 2, 104); b.settle(a.P(104).x, a.P(104).z);
    b.waitFor(() => Math.hypot(v.pos.x - a.P(116).x, v.pos.z - a.P(116).z) < 0.5);
    b.runTo(a.P(107.6)); b.jump(v.pos.x, v.pos.z); vent(b, v.pos.x, v.pos.z, 8); v0.copy(v.pos); ride(a.P(136, -63.5));
    const n = frame(a.P(140).x, -74, WEST); flyTo(b, n.P(0).x, n.P(0).z); b.land(n.P(0).x, n.P(0).z); b.settle(n.P(-3).x, n.P(-3).z);
    b.runTo(n.P(5.4)); b.jump(h[0].pos.x, h[0].pos.z); b.swing([h[0].pos, h[1].pos], n.P(39)); b.land(n.P(39).x, n.P(39).z); b.settle(n.P(36).x, n.P(36).z);
    b.waitFor(() => Math.hypot(v.pos.x - n.P(68).x, v.pos.z - n.P(68).z) < 0.5);
    b.runTo(n.P(43.8)); b.jump(b.hub.drones[0].home.x, b.hub.drones[0].home.z);
    for (const d of b.hub.drones) { const c = p.combo; b.go(d.home.x, d.home.z, () => p.combo > c || p.grounded, { jumpHeld: true }, 400); }
    b.go(v.pos.x, v.pos.z, () => p.vel.y < 0.5, { jumpHeld: true }); b.tick({}); b.tick({}); b.jump(v.pos.x, v.pos.z);
    vent(b, v.pos.x, v.pos.z, 8); v0.copy(v.pos); ride(at(55.8, -40)); flyTo(b, 50, -40, 1.7); (b as unknown as { held: boolean }).held = false; b.take('tour');
  },
  under(b) {
    b.path([0, 38], [0, 44.6]); b.runTo(at(0, 46)); b.go(0, 48, () => b.p.pos.y < -8); b.tick({}); b.jump(0, 48);
    vent(b, 0, 48, -6.4); flyTo(b, 0, 29); b.land(0, 28); b.take('under');
    // And back up.
    b.path([0, 33]); b.runTo(at(0, 33.8)); b.jump(0, 48); b.go(0, 48, () => b.p.vel.y < 0); b.tick({}); b.jump(0, 48); vent(b, 0, 48, 5.5); flyTo(b, 0, 37); b.land(0, 36);
  },
  point(b) {
    const r = rock(SPOT); bigWind(b, 36); flyTo(b, r.x, r.z, 0.5); b.drop(at(r.x, r.z)); b.settle(r.x, r.z); b.pound(); b.take('point');
    // Home on the middle vent.
    b.jump(FIELD.x, FIELD.z); vent(b, FIELD.x, FIELD.z, 32); flyTo(b, 8, 26); b.land(4, 20);
  },
};
export function patch3(b: Rider) { bigWind(b, 36.2); flyTo(b, 12, 146, 0.8); b.drop(at(12, 146)); b.settle(11, 147, 0.6); b.runTo(at(9.6, 148.2)); b.jump(-34, 182); b.glide([at(4, 153)]); flyTo(b, -34, 182, 0.8); b.go(-34, 182, () => b.a.progress.patches[2] || b.p.grounded); }
