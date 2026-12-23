import type { Prop } from '../adventure';
import { FLOOR, RING } from './canyon';
import { type HubKit, V } from './kit';

const TICK = 1 / 120, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Five of them and a calf, and how much ground they have: half the width, half the depth. */
export const COWS = 6, FIELD = { x: 27, z: 13 };

/** Cow tipping. Each has a target on its back: get above it and come down hard. */
export function herd(k: HubKit) {
  const c = RING; let seed = 9271;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  interface Cow { q: Prop; small: boolean; way: number; turn: number; puff: number; tip: boolean; down: number }
  const cows: Cow[] = Array.from({ length: COWS }, (_, i) => {
    const small = i === COWS - 1, a = (i / COWS) * Math.PI * 2 + 0.4, q = k.prop('beast', V(c.x + Math.sin(a) * 17, FLOOR, c.z + Math.cos(a) * 8), small ? 0.58 : 1, a + 1.6); q.a = i;
    return { q, small, way: q.yaw, turn: 0, puff: 0, tip: false, down: 0 };
  });
  const hat = k.hat({ id: 'herd', name: 'Cow Tipping', hint: 'Loose cattle on the sand under the south edge of town. Somebody has painted a target on every one of them.', solve: 'Run a cow down, jump over its back and ground pound the target. They freeze when your shadow falls on them. Tip all six. The calf is quicker than you, but it tires: wait until it stops to pant.', shown: false },
    V(c.x, FLOOR + 1.4, c.z), V(c.x, FLOOR, c.z - 20));
  let seen = false;
  k.scripts.push((a) => {
    const p = a.p.pos, s = a.p.state, low = p.y < FLOOR + 14, got = a.has(hat), far = Math.hypot(p.x - c.x, p.z - c.z);
    // Walk away for good and they get back on their feet.
    if (far > 85 && !hat.shown) for (const m of cows) m.tip = false;
    if (got) hat.shown = true;
    if (low && far < 34 && !seen) { seen = true; a.say('moo', cows[0].q.pos, 2); } else if (far > 60) seen = false;
    for (const m of cows) {
      const { q, small } = m, dx = q.pos.x - p.x, dz = q.pos.z - p.z, d = Math.hypot(dx, dz) || 1, up = p.y - FLOOR;
      if (m.tip) { m.down += TICK; q.c = Math.min(1, q.c + TICK * 3.4); q.b = 0; if (got && m.down > 7) m.tip = false; continue; }
      m.down = 0; q.c = Math.max(0, q.c - TICK * 2);
      const over = (s === 'poundStart' || s === 'pound') && low && d < (small ? 3 : 3.6), close = low && d < (small ? 10 : 9) && far < 45;
      if ((s === 'pound' || s === 'poundLand') && d < (small ? 1.9 : 2.3) && up < 2.6) {
        m.tip = true; const n = cows.filter((o) => o.tip).length; a.say('bonk', q.pos); a.say('moo', q.pos, 2); a.say('star', q.pos, n);
        if (n === COWS && !hat.shown) { hat.pos.set(q.pos.x, FLOOR + 1.5, q.pos.z); a.reveal(hat); }
        continue;
      }
      // Under a boot, everybody stops and looks up.
      if (over) { q.b = 1; continue; }
      q.b = 0;
      if (close && small) m.puff += TICK; else m.puff = Math.max(0, m.puff - TICK * 0.4);
      if (m.puff > 3.9) m.puff = 0;
      const tired = small && m.puff > 2.5, v = tired ? 2.4 : small ? (close ? 11.2 : 6) : close ? 6.2 : 3.8;
      if ((m.turn -= TICK) < 0) { m.turn = 0.6 + rnd() * 1.6; m.way += (rnd() - 0.5) * 3; }
      // Away from you, away from the edge, away from each other, and otherwise wherever they feel like.
      const ex = (q.pos.x - c.x) / FIELD.x, ez = (q.pos.z - c.z) / FIELD.z, rim = Math.max(0, Math.hypot(ex, ez) - 0.7) * 5;
      let x = Math.sin(m.way) * 0.9 - ex * rim, z = Math.cos(m.way) * 0.9 - ez * rim;
      if (close) { const w = Math.min(2.2, 9 / d); x += (dx / d) * w; z += (dz / d) * w; }
      for (const o of cows) if (o !== m && !o.tip) { const ox = q.pos.x - o.q.pos.x, oz = q.pos.z - o.q.pos.z, l = Math.hypot(ox, oz) || 1; if (l < 5) { x += (ox / l) * (5 - l) * 0.4; z += (oz / l) * (5 - l) * 0.4; } }
      const by = wrap(Math.atan2(x, z) - q.yaw), rate = (small ? 6 : 3.4) * TICK; q.yaw += Math.max(-rate, Math.min(rate, by));
      if (rim > 0.6) m.way = Math.atan2(x, z);
      if (Math.abs(q.yaw - q.prevYaw) > Math.PI) q.prevYaw = q.yaw;
      q.pos.x += Math.sin(q.yaw) * v * TICK; q.pos.z += Math.cos(q.yaw) * v * TICK;
      if (up > 2.6 || up < -1) continue;
      // Too wide to run through, and springy if you land on one without meaning it.
      const r = small ? 1 : 1.6;
      if (d < r) { q.pos.x = p.x + (dx / d) * r; q.pos.z = p.z + (dz / d) * r; }
      if (!a.p.grounded && a.p.vel.y < -1 && d < r + 0.3 && up > (small ? 0.4 : 1.2) && s !== 'dive') { a.p.vel.y = 8.5; a.say('bounce', q.pos, 1); }
    }
  });
}
