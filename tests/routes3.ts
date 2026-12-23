import type { Rider } from './rider';
import { at } from './rider';
import { BARS, blowing, FIELD, rock, SPIRE, SPOT } from '../src/sim/hubs/hub3';
import { frame, vent, zigzag } from './routes2';
import { roll } from './routes1';

const EAST = Math.PI / 2, WEST = -EAST, NORTH = Math.PI;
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
    bigWind(b, 38); flyTo(b, x + 7.4, z + 1); b.land(x + 7.4, z + 1); b.settle(x + 6.6, z);
    b.jump(x + 3, z); b.go(x + 3, z, () => p.pos.y < 32);
    for (let n = 0; !b.has('drop'); n++) {
      if (n > 3600 || b.g.respawns) b.fail('burned on the way down');
      const y = p.pos.y, next = BARS.find((q) => q[0] < y + 1.7), a = Math.atan2(p.pos.x - x, p.pos.z - z), r = Math.hypot(p.pos.x - x, p.pos.z - z), wind = y < 18.2 && y > 9.4;
      let want = a, hold = !wind;
      if (next) {
        // Stay on the far side from the next bar.
        const [, rate, arms, a0] = next, bar = a0 + b.g.time * rate;
        want = arms === 1 ? bar + Math.PI : bar + (wrap(a - bar) > 0 ? Math.PI / 2 : -Math.PI / 2);
        const gap = Math.min(...Array.from({ length: arms }, (_, i) => Math.abs(wrap(a - bar - i * Math.PI))));
        if (gap > 1.1 && y - next[0] < 3) hold = false;
      } else hold = false;
      const rr = 3, tx = x + Math.sin(want) * rr, tz = z + Math.cos(want) * rr;
      const goal = y < 3 ? b.toward(x, z) : r < 0.5 || Math.abs(wrap(want - a)) < 1.6 ? b.toward(tx, tz) : (() => { const s = a + Math.sign(wrap(want - a)) * 0.8; return b.toward(x + Math.sin(s) * rr, z + Math.cos(s) * rr); })();
      b.tick({ ...goal, jumpHeld: hold, jump: hold && p.state === 'air' && n % 14 === 0 });
    }
  },
  stars(b) {
    const c = at(-54, -42), P = (x: number, z: number) => at(c.x + x, c.z + z);
    b.path([-9, 22], [-13, 12], [-9.4, 8], [-8, -3]); b.pad(-15.5, -4.4);
    b.settle(P(-6, 0).x, P(-6, 0).z); const A = P(-9, 0), B = P(12, 4);
    b.jump(A.x, A.z); vent(b, A.x, A.z, 16);
    for (const [x, z] of [[0, -11], [8, -5]]) flyTo(b, P(x, z).x, P(x, z).z, 1);
    flyTo(b, B.x, B.z, 1); vent(b, B.x, B.z, 13); flyTo(b, B.x, B.z, 0.4); vent(b, B.x, B.z, 15);
    for (const [x, z] of [[4, 15], [-10, 14]]) flyTo(b, P(x, z).x, P(x, z).z, 1);
    if (!b.hat('stars').shown) b.fail('stars left');
    b.land(P(-4, 10).x, P(-4, 10).z); b.take('stars');
  },
  tour(b) {
    const p = b.p, a = frame(21.6, -4, EAST), r = b.hub.rails.find((q) => Math.abs(q.pts[0].x - 24.2) < 0.1)!, h = b.hub.hooks;
    b.path([8, 24], [10, 3], [12, -4]); b.runTo(at(21, -4)); b.jump(30, -4); b.board(r);
    b.ride(r, r.length * 0.5 - p.speed * 0.3); b.jump(p.pos.x + p.vel.x, p.pos.z + p.vel.z); for (let i = 0; i < 40; i++) b.tick({ jumpHeld: true }); b.waitFor(() => { if (!p.rail) b.tick({ jumpHeld: true }); return p.rail === r || p.grounded; });
    b.ride(r, r.length - 2); const l = a.P(65); b.jump(l.x, l.z); b.glide([a.P(63)]); b.land(l.x, l.z);
    const z = frame(a.P(69.5).x, -4, EAST); b.runTo(z.P(-0.4)); zigzag(b, z, 3, 2, 34); const s = z.P(35); b.settle(s.x, s.z + 1);
    const n = frame(s.x, s.z, NORTH), v = n.P(11.5);
    b.runTo(n.P(5.4)); b.jump(v.x, v.z); vent(b, v.x, v.z, 14.6); flyTo(b, n.P(21).x, n.P(21).z); b.land(n.P(22).x, n.P(22).z);
    b.runTo(n.P(26)); b.jump(h[0].pos.x, h[0].pos.z); b.swing([h[0].pos, h[1].pos], n.P(61)); b.land(n.P(61).x, n.P(61).z);
    const e = n.P(61.5), w = frame(e.x - 6, e.z, WEST); b.settle(w.P(-3).x, w.P(-3).z); b.runTo(w.P(-0.4));
    b.drones(b.hub.drones.map((d) => d.home), w.P(35)); b.settle(w.P(35).x, w.P(35).z);
    const q = [40, 46, 60, 72, 79].map((f) => [w.P(f).x, w.P(f).z] as [number, number]); roll(b, q);
    const end = w.P(118); b.runTo(w.P(79.5), { crouchHeld: true }); b.jump(end.x, end.z); b.glide([w.P(110)]); flyTo(b, end.x, end.z, 1.4); b.take('tour');
  },
  under(b) {
    b.path([0, 38], [0, 44.6]); b.runTo(at(0, 46)); b.go(0, 48, () => b.p.pos.y < -8); b.tick({}); b.jump(0, 48);
    vent(b, 0, 48, -6.4); flyTo(b, 0, 29); b.land(0, 28); b.take('under');
    // And back up.
    b.path([0, 33]); b.runTo(at(0, 33.8)); b.jump(0, 48); b.go(0, 48, () => b.p.vel.y < 0); b.tick({}); b.jump(0, 48); vent(b, 0, 48, 5.5); flyTo(b, 0, 37); b.land(0, 36);
  },
  point(b) {
    const r = rock(SPOT); bigWind(b, 39.5); flyTo(b, r.x, r.z, 0.5); b.drop(at(r.x, r.z)); b.settle(r.x, r.z); b.pound(); b.take('point');
    // Home on the middle vent.
    b.jump(FIELD.x, FIELD.z); vent(b, FIELD.x, FIELD.z, 32); flyTo(b, 8, 26); b.land(4, 20);
  },
};
export function patch3(b: Rider) { bigWind(b, 40); flyTo(b, 12, 164, 0.8); b.drop(at(12, 164)); b.settle(12, 164, 0.6); }
