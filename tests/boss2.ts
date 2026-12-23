import type { Train } from '../src/sim/hubs/train';
import type { Rider } from './rider';

const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
/** Chase the train the way a practised player would. */
export function fightTrain(b: Rider) {
  const T = b.hub.boss as Train, c = b.hub.arena.pos, p = b.p;
  let hold = false;
  for (let n = 0; b.a.mode === 'fight'; n++) {
    if (n > 120 * 300) b.fail(`the fight never ended, phase ${T.phase}, lit ${T.locks.filter((l) => l.lit).length}`);
    const x = p.pos.x - c.x, z = p.pos.z - c.z, r = Math.hypot(x, z), a = Math.atan2(x, z), car = T.target;
    const out = { x: x / (r || 1), z: z / (r || 1) }, on = { x: out.z, z: -out.x };
    const go = (f: number, o: number, extra = {}) => { const l = Math.hypot(f, o) || 1; b.tick({ x: (on.x * f + out.x * o) / l, z: (on.z * f + out.z * o) / l, ...extra }); };
    const d = wrap(a - T.turn - car * 0.7);
    if (process.env.D && T.phase === 2 && n % 60 === 0) console.log(n, p.state, car, 'd', d.toFixed(2), 'r', r.toFixed(1), 'y', (p.pos.y - c.y).toFixed(1), 'lit', T.locks.filter((l) => l.lit).length);
    if (T.st !== 'run' || p.state === 'swing' || p.state === 'fling') { b.tick({ jumpHeld: true }); continue; }
    if (!T.hook.off && !p.grounded && p.target === T.hook) { go(1, 0, { lasso: true, jumpHeld: true }); continue; }
    if (p.grounded) {
      if (p.pos.y < c.y - 1) { go(0.2, -1, { jump: n % 50 === 0, jumpHeld: true }); continue; }
      // Something coming down where we're going? Go some other way until it lands.
      const shell = b.hub.props.find((q) => q.kind === 'mark' && q.on && q.a > 0.35 && b.a.ahead((1 - q.a) * 1.25, q.pos.clone()).distanceTo(q.pos) < 3);
      if (shell) { const sx = p.pos.x - shell.pos.x, sz = p.pos.z - shell.pos.z, s = sx * on.x + sz * on.z; go(s > 0 ? 1 : -1, -0.5); continue; }
      const want = T.hook.off ? -0.75 : 0.1;
      const off = wrap(a - T.turn - car * 0.7 - want);
      if (Math.abs(off) < 0.16 && r > 13) { hold = true; go(0.5, 1, { jump: r > 13.6, jumpHeld: true }); continue; }
      go(off < 0 ? 1 : -0.6, (13.7 - r) * 0.9);
      continue;
    }
    if (p.rail) {
      hold = false;
      const bar = wrap(a - T.turn - T.targets[0] * 0.7 + 0.62), close = Math.max(0, p.speed / 19 - 0.43);
      const crossing = T.phase > 0 && bar < 0 && bar + close * 0.32 > 0;
      const s = p.rail.closed ? 99 : p.rail.length - p.railS;
      if (crossing || s < 1.6) { go(1, 0, { jump: true, jumpHeld: true }); hold = true; continue; }
      if (T.hook.off && d > -0.4 && d < -0.3) {
        // Would the guns be quiet all the way along?
        const ok = T.guns.filter((g) => g.car === car).every((g) => { const t = 0.35 + (g.at + 0.24) * 22.4 / 11; return [-0.2, 0, 0.2].every((e) => T.heat(g, (T as unknown as { t: number }).t + t + e) < 1.2); });
        if (ok) { go(0.6, 0.8, { jump: true, jumpHeld: true }); hold = true; continue; }
      }
      // Lean back while the guns are busy, otherwise full steam.
      go(T.hook.off && d > -0.55 && d < -0.3 ? -1 : 1, 0);
      continue;
    }
    if (p.state === 'wallrun') {
      if (d > 0.26) go(1, -1, { jump: true, jumpHeld: true }); else go(1, 0.2, { jumpHeld: true });
      hold = false;
      continue;
    }
    // In the air: toward the wall if that's where we're headed, else back over the loop.
    if (p.move === 'Rail jump' && r > 19.2) go(1, 0.6, { jumpHeld: hold });
    else if (p.move === 'Wall kick' || p.move === 'Fall') go(1, r > 19 ? -0.5 : 0.2, { jumpHeld: true });
    else if (!hold) go(0, r > 11 ? -1 : 0, { jumpHeld: true });
    else go(1, r < 19 ? 1 : 0, { jumpHeld: hold });
  }
}
