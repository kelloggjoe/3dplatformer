import type { Rider } from './rider';

/** Climb High Water the way a person on arrow keys would: eight directions, one held at a time, every press early or late. */
export function climbWater(b: Rider, seed: number, diag = false) {
  let s = seed; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647), p = b.p;
  let t = 0, dir = 0, jumpIn = -1, held = false, edge = 0, rest = 0, far = 0;
  while (!b.has('water') && t < 120 * 90) {
    t++; let x = 0, z = 0, jump = false; const y = p.pos.y;
    if (y < 1.2) { // on the floor: get in front of the first ledge, then up onto it
      if (p.pos.z > -17.6) { x = p.pos.x > 34 ? -0.7 : 0; z = -0.7; } else x = p.pos.x > 33.5 ? -1 : 0, z = p.pos.x > 33.5 ? 0 : -1;
      if (p.grounded && Math.abs(p.pos.x - 33.4) < 1.2 && p.pos.z < -16.8) { if (jumpIn < 0) jumpIn = Math.floor(R() * 20); if (jumpIn-- === 0) { jump = held = true; jumpIn = -1; } }
    } else if (p.grounded) {
      const right = p.pos.x > 39.5; if (dir === 0 || rest-- > 0) { if (dir === 0) { rest = 15 + R() * 50; dir = Math.abs(y - 10.4) < 0.3 ? -1 : y > 16.8 ? 1 : right ? -1 : 1; edge = (y > 16.8 ? 40.6 : right ? 42.4 : 35.6) - dir * (0.1 + R() * 0.9); } }
      else if (Math.abs(y - 10.4) < 0.3) { x = -1; if (p.pos.x < 33.4 + R()) { jump = held = true; } }
      else { x = dir;  if ((p.pos.x - edge) * dir > 0) { jump = held = true; } }
    } else {
      dir = dir || 1; x = p.state === 'wall' ? (p.wallN.x > 0 ? -1 : 1) : y > 10.4 && p.pos.x < 36 && far !== 0 ? far : dir;
      if (p.state === 'wall' && (y > 10 || p.pos.x < 36)) { if (jumpIn < 0) jumpIn = 8 + Math.floor(R() * 22); if (jumpIn-- === 0) { far = Math.sign(p.wallN.x); jump = held = true; jumpIn = -1; } }
    }
    if (p.grounded) far = 0;
    if (diag && x && y > 1.2 && y < 10) { x *= .707; z = -.707; }
    if (p.grounded && !jump) held = false;
    const g = p.grounded; b.tick({ x, z, jump, jumpHeld: held }); if (!g && p.grounded) dir = 0;
  }
  return t / 120;
}
