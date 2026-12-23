import type { HubKit } from './kit';
import { V } from './kit';

const TICK = 1 / 120;

/** A small round thing with a sting that thinks this is its room. Land on it, roll it or dive through it. */
export function critter(k: HubKit, x: number, y: number, z: number, room: [x0: number, z0: number, x1: number, z1: number]) {
  const home = V(x, y, z), q = k.prop('mite', home, 1), [x0, z0, x1, z1] = room, seed = x * 1.7 + z * 2.3;
  let dead = false, t = seed, sore = 0, seen = 0;
  k.scripts.push((a) => {
    const p = a.p.pos, dx = p.x - q.pos.x, dz = p.z - q.pos.z, d = Math.hypot(dx, dz), up = p.y - y;
    t += TICK; sore = Math.max(0, sore - TICK);
    if (dead) { q.a = Math.min(1, q.a + TICK * 3); q.on = q.a < 1; if (p.distanceTo(home) > 45) { dead = false; q.a = 0; q.on = true; q.pos.copy(home); q.prev.copy(home); } return; }
    // It gives you a moment to get up off your knees.
    const inside = p.x > x0 + 0.9 && p.x < x1 - 0.9 && p.z > z0 + 0.9 && p.z < z1 - 0.9 && up > -1 && up < 4.5;
    if (inside && !seen) a.say('tick', q.pos, 1);
    seen = inside ? seen + TICK : 0;
    // Pottering about, or coming for you: slower than a walk, but it doesn't stop.
    const want = inside && seen > 0.35 && !sore ? Math.atan2(dx, dz) : Math.atan2(home.x + Math.sin(t * 0.7) * 2.4 - q.pos.x, home.z + Math.cos(t * 0.9) * 2.4 - q.pos.z), v = inside && seen > 0.35 ? (sore ? 0 : 4.2) : 1.6;
    q.yaw += Math.atan2(Math.sin(want - q.yaw), Math.cos(want - q.yaw)) * 0.06; q.b = inside ? 1 : 0;
    if (d > 0.6 || !inside) { q.pos.x = Math.max(x0 + 0.7, Math.min(x1 - 0.7, q.pos.x + Math.sin(q.yaw) * v * TICK)); q.pos.z = Math.max(z0 + 0.7, Math.min(z1 - 0.7, q.pos.z + Math.cos(q.yaw) * v * TICK)); }
    if (up < -0.6 || up > 1.3) return;
    const s = a.p.state, tough = s === 'dive' || s === 'belly' || s === 'roll' || s === 'ball' || s === 'pound' || s === 'poundLand', drop = !a.p.grounded && a.p.vel.y < -1 && up > 0.3;
    if (d < (s === 'poundLand' ? 2.2 : 1.25) && (tough || drop)) { dead = true; a.say('poof', q.pos); if (drop && !tough) a.p.vel.y = 9; return; }
    if (d < 0.95 && !sore) { sore = 1; const l = d || 1; a.p.knock((dx / l) * 7, (dz / l) * 7, 6); a.say('bonk', p); }
  });
}
