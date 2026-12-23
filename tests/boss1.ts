import type { Bull } from '../src/sim/hubs/bull';
import type { Rider } from './rider';

/** Bait the Bull into dynamite, the way a careful player would. */
export function fightBull(b: Rider) {
  const boss = b.hub.boss as Bull, c = b.hub.arena.pos, p = b.p;
  let away: { x: number; z: number } | null = null;
  for (let n = 0; b.a.mode === 'fight'; n++) {
    if (n > 120 * 240) b.fail('the fight never ended');
    const me = boss.focus;
    const wave = b.hub.props.find((q) => q.kind === 'shock')!;
    const ring = wave.on && Math.abs(Math.hypot(p.pos.x - wave.pos.x, p.pos.z - wave.pos.z) - wave.size - 2.4) < 1 && p.grounded;
    if (boss.st === 'charge' || (boss.st === 'windup' && Math.abs(turn(Math.atan2(p.pos.x - me.x, p.pos.z - me.z) - boss.yaw)) < 0.03 && b.hub.props.find((q) => q.kind === 'lane')!.a > 0.76)) {
      // Straight out of the lane, on whichever side leaves more room.
      if (!away) {
        const x = Math.cos(boss.yaw), z = -Math.sin(boss.yaw), s = (p.pos.x + x * 6 - c.x) ** 2 + (p.pos.z + z * 6 - c.z) ** 2 < (p.pos.x - x * 6 - c.x) ** 2 + (p.pos.z - z * 6 - c.z) ** 2 ? 1 : -1;
        away = { x: x * s, z: z * s };
      }
      b.tick({ ...away, jump: ring, jumpHeld: true });
      continue;
    }
    away = null;
    // Stand on the line from him to the best placed dynamite, well short of it.
    const live = boss.bombs.filter((q) => q.live).map((q) => {
      const dx = q.pos.x - me.x, dz = q.pos.z - me.z, d = Math.hypot(dx, dz), k = Math.min(d - 7.5, 11);
      const x = me.x + (dx / d) * k, z = me.z + (dz / d) * k;
      return { x, z, d, cost: Math.hypot(x - p.pos.x, z - p.pos.z) };
    }).filter((q) => q.d > 14).sort((u, v) => u.cost - v.cost)[0];
    if (!live) { b.tick({ jump: ring, jumpHeld: true }); continue; }
    const t = b.toward(live.x, live.z), k = Math.min(1, live.cost / 1.2);
    b.tick({ x: t.x * k, z: t.z * k, jump: ring, jumpHeld: true });
  }
}
const turn = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
