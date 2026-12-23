import type { Train } from '../src/sim/hubs/train';
import { AIM } from '../src/sim/hubs/train';
import { facing, LANE, whereabouts } from '../src/sim/hubs/line';
import type { Rider } from './rider';

/** Race the train. `react` is how long it takes to notice something, `slip` how often a hop gets fluffed. */
export function fightTrain(b: Rider, { react = 0.15, slip = 0, boosts = true, seed = 5 } = {}) {
  const T = b.hub.boss as Train, p = b.p;
  let s = seed, held = false, cool = 0; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const seen = new Map<object, number>();
  for (let n = 0; b.a.mode === 'fight'; n++) {
    if (n > 120 * 400) b.fail(`the race never ended, round ${T.phase}, gap ${T.gap.toFixed(1)}`);
    cool--;
    const w = whereabouts(p.pos), f = facing(w.u), F = { x: Math.sin(f), z: Math.cos(f) }, lane = Math.max(-1, Math.min(1, Math.round(w.side / LANE)));
    const go = (side: number, extra = {}) => { const l = Math.hypot(1, side); b.tick({ x: (F.x - F.z * side) / l, z: (F.z + F.x * side) / l, ...extra }); };
    if (!['run', 'daze'].includes(T.st)) { b.tick({}); continue; }
    if (p.target === T.hook && !T.hook.off) { seen.set(T, (seen.get(T) ?? 0) + 1); if (seen.get(T)! > react * 120) { seen.delete(T); go(0, { lasso: true }); continue; } }
    if (!p.rail) { go(0, { jumpHeld: held }); continue; }
    held = false;
    for (const q of T.blocks) if (q.live && !q.done && !seen.has(q)) seen.set(q, n);
    for (const q of T.shots) if (q.t < 0) seen.delete(q); else if (!seen.has(q)) seen.set(q, n);
    const known = (q: object) => seen.has(q) && n - seen.get(q)! > react * 120, v = p.speed;
    const shut = (l: number, reach: number) => T.blocks.some((q) => q.kind === 'gate' && known(q) && !q.done && q.u - w.u > -0.6 && q.u - w.u < reach && q.lanes.includes(l)) || T.shots.some((q) => q.t >= 0 && known(q) && q.lane === l && q.t < AIM);
    const bar = T.blocks.find((q) => q.kind === 'bar' && known(q) && !q.done && q.u > w.u - 0.5 && q.u - w.u < v * 0.3);
    if (bar) { held = true; go(0, { jump: true, jumpHeld: true }); continue; }
    if (cool > 0) { go(0); continue; }
    if (shut(lane, 30)) {
      const free = [lane - 1, lane + 1].filter((l) => Math.abs(l) < 2), to = free.find((l) => !shut(l, 30)) ?? free[0];
      if (R() < slip) { cool = 40; go(0); continue; }
      cool = 20; go(to - lane > 0 ? 1 : -1, { jump: true }); continue;
    }
    const good = boosts && T.blocks.find((q) => q.kind === 'boost' && !q.done && q.u - w.u > 9 && q.u - w.u < 22 && q.u < T.tail - 2 && Math.abs(q.lanes[0] - lane) === 1 && !shut(q.lanes[0], 34));
    if (good) { cool = 30; go(good.lanes[0] > lane ? 1 : -1, { jump: true }); continue; }
    go(0);
  }
}
