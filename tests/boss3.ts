import { type Vulture, CORE } from '../src/sim/hubs/vulture';
import { at, type Rider } from './rider';
import { frame, vent, zigzag } from './routes2';

const EAST = Math.PI / 2;
/** Dodge, ride the wind, land on its back. */
export function fightVulture(b: Rider) {
  const B = b.hub.boss as Vulture, c = b.hub.arena.pos, p = b.p;
  for (let n = 0; b.a.mode === 'fight'; n++) {
    if (n > 120 * 240) b.fail(`the fight never ended, phase ${B.phase}`);
    const x = p.pos.x - c.x, z = p.pos.z - c.z, r = Math.hypot(x, z);
    if (B.st === 'stuck' && p.grounded && r < 19) { attack(b, B); continue; }
    if (r > 21 && p.grounded) { const l = b.g.level.launchers.filter((q) => !q.off).sort((u, v) => u.pos.distanceTo(p.pos) - v.pos.distanceTo(p.pos))[0]; b.tick(l ? b.toward(l.pos.x, l.pos.z) : {}); continue; }
    if (B.st === 'gust' || B.st === 'brace') {
      const f = B.focus, d = b.toward(f.x, f.z);
      b.tick(r > 4 && (x * d.x + z * d.z) > 2 ? {} : d); continue;
    }
    // Stand a little off centre; once the ring stops, cross to the other side.
    const mx = p.pos.x - B.mark.x, mz = p.pos.z - B.mark.z, m = Math.hypot(mx, mz), locked = B.locked;
    if (B.st === 'line' || B.st === 'sweep') {
      const d = Math.hypot(p.pos.x - B.focus.x, p.pos.z - B.focus.z);
      b.tick({ ...(r > 3 ? { x: -x / r * 0.6, z: -z / r * 0.6 } : {}), jump: B.st === 'sweep' && d < 17 && p.grounded, jumpHeld: true }); continue;
    }
    if (B.st === 'aim' || B.st === 'dive') {
      const s = r > 0.5 ? -4 / r : 0, tx = c.x + (locked && r > 0.5 ? (B.mark.x - c.x) * s : x > 0 ? 4 : -4), tz = c.z + (locked && r > 0.5 ? (B.mark.z - c.z) * s : 0);
      if (locked) b.tick(m < 4 ? b.toward(tx, tz) : {}); else b.tick(Math.abs(r - 4) < 0.5 ? { x: -x / r * 0.35, z: -z / r * 0.35 } : b.toward(tx, tz));
      continue;
    }
    b.tick(r > 3 ? { x: -x / r * 0.6, z: -z / r * 0.6 } : {});
  }
}
function attack(b: Rider, B: Vulture) {
  const c = b.hub.arena.pos, p = b.p, v = B.vent.pos;
  // Round the bird, not through it.
  if (B.phase) { const s = p.pos.z > B.mark.z ? 1 : -1; b.settle(B.mark.x + 0.01, Math.max(c.z - 6, Math.min(c.z + 6, B.mark.z + s * 3.4)), 1.2); }
  if (B.phase === 0) { b.path([v.x + (p.pos.x - v.x) * 0.25, v.z + (p.pos.z - v.z) * 0.25]); b.jump(v.x, v.z); }
  else if (B.phase === 1) {
    b.settle(c.x + CORE - 3, c.z); b.runTo(at(c.x + CORE - 0.5, c.z)); b.jump(c.x + 16, c.z - 2); b.board(B.rail); b.rideOff(B.rail); b.land(c.x + 28, c.z); b.jump(v.x, v.z);
  } else {
    const w = frame(c.x - CORE - 4.6, c.z, -EAST); const s = p.pos.z > B.mark.z ? 3.4 : -3.4; b.settle(w.P(-7.6).x, c.z + s, 0.8); b.runTo(w.P(-4)); b.runTo(w.P(-0.4)); zigzag(b, w, 3, 1, 22.6); b.jump(v.x, v.z);
  }
  vent(b, v.x, v.z, v.y + [16, 21, 21][B.phase]);
  const m = B.mark;
  b.go(m.x, m.z, () => p.grounded || B.st !== 'stuck' || Math.hypot(p.pos.x - m.x, p.pos.z - m.z) < 0.9, { jumpHeld: true }, 2400);
  if (B.st !== 'stuck') { b.log.push('too slow'); b.go(c.x, c.z, () => p.grounded); return; }
  b.tick({ crouch: true, crouchHeld: true });
  b.go(c.x, c.z, () => p.grounded || b.a.mode !== 'fight', {}, 600);
}
