import { type Diamondback, DECK, plate } from '../src/sim/hubs/diamondback';
import { at, type Rider } from './rider';
import { frame, vent } from './routes2';
import { flyTo, kicks, open } from './routes4';

const WEST = -Math.PI / 2;
/** Dodge until it lies down, ride it, hit it. */
export function fightSnake(b: Rider, until = -1) {
  const B = b.hub.boss as Diamondback, c = b.hub.arena.pos, p = b.p;
  for (let n = 0; b.a.mode === 'fight' && B.hp > until; n++) {
    if (n > 120 * 300) b.fail(`the fight never ended, phase ${B.phase} ${B.st}`);
    const x = p.pos.x - c.x, z = p.pos.z - c.z, r = Math.hypot(x, z);
    const to = (tx: number, tz: number, extra = {}) => { const dx = c.x + tx - p.pos.x, dz = c.z + tz - p.pos.z, d = Math.hypot(dx, dz), k = Math.min(1, d); b.tick({ ...(d > 0.2 ? { x: (dx / d) * k, z: (dz / d) * k } : {}), jumpHeld: !p.grounded, ...extra }); };
    if (B.st === 'lie' && p.grounded && r < DECK) { ride(b, B); continue; }
    if (B.st === 'rear' || B.st === 'lunge') {
      const S = Math.sin(B.way), C = Math.cos(B.way), off = (p.pos.x - B.mark.x) * C - (p.pos.z - B.mark.z) * S;
      if (!B.locked) { to(0, 0); continue; }
      const s = Math.abs(off) > 0.4 ? Math.sign(off) : x * C - z * S > 0 ? -1 : 1, k = Math.abs(off) < 5.5;
      b.tick(k && r < DECK - 1.5 ? { x: C * s, z: -S * s } : {}); continue;
    }
    if (B.st === 'sweep') {
      const a = Math.atan2(x, z), d = Math.atan2(Math.sin(a - B.arm), Math.cos(a - B.arm)) * B.spin, eta = (d < 0 ? d + Math.PI * 2 : d) / 2;
      const q = r > 0.5 ? 9 / r : 0; to(q ? x * q : 9, z * q, { jump: p.grounded && B.st === 'sweep' && eta < 0.26, jumpHeld: true }); continue;
    }
    if (B.st === 'shock') {
      const a = Math.atan2(x, z), safe = (k: number) => plate(Math.sin(k), Math.cos(k)) !== B.half; let g = a; for (const o of [0, 0.4, -0.4, 0.8, -0.8]) if (safe(a + o) && safe(a + o + 0.15) && safe(a + o - 0.15)) { g = a + o; break; }
      to(Math.sin(g) * 9, Math.cos(g) * 9); continue;
    }
    to(0, 0);
  }
}
function ride(b: Rider, B: Diamondback) {
  const c = b.hub.arena.pos, p = b.p, r = B.back, h = B.hatch[B.phase], ph = B.phase;
  if (ph === 0) { b.settle(c.x + 9, c.z, 0.6); b.runTo(at(c.x + DECK - 0.4, c.z)); const k = B.hook.pos; b.jump(k.x, k.z); b.swing([k], at(r.pts[0].x + 1, r.pts[0].z - 1)); }
  else if (ph === 1) { const v = B.vent.pos; b.settle(v.x + 3, v.z - 3, 0.6); b.jump(v.x, v.z); open(b, v); flyTo(b, v.x, v.z, 1); vent(b, v.x, v.z, v.y + 18); const q = r.pts[8]; b.go(q.x, q.z, () => Math.hypot(p.pos.x - q.x, p.pos.z - q.z) < 0.9 || p.rail === r, { jumpHeld: true }, 900); b.held0(); }
  else { const w = frame(c.x - DECK, c.z, WEST); b.waitFor(() => B.left < B.hold - 1.4); b.settle(w.P(-9).x, w.P(-9).z, 0.6); b.runTo(w.P(-0.4)); b.tick({ ...w.dir(1, 0.35), jump: true, jumpHeld: true }); kicks(b, w, 2.6, 1, B.far.pos); b.swing([B.far.pos], at(r.pts[4].x, r.pts[4].z)); }
  b.board(r);
  if (ph === 2) for (const u of [0.34, 0.6, 0.82]) { b.ride(r, r.length * u - p.speed * 0.25); const t = p.vel; const m = Math.hypot(t.x, t.z); b.tick({ x: t.x / m, z: t.z / m, jump: true, jumpHeld: true }); for (let n = 0; p.rail !== r; n++) { if (n > 200 || p.grounded) b.fail('lost its back'); const v = p.vel, d = Math.hypot(v.x, v.z); b.tick({ x: v.x / d, z: v.z / d, jumpHeld: true }); } b.held0(); }
  b.rideOff(r); const hp = B.hp;
  b.go(h.x, h.z, () => Math.hypot(p.pos.x - h.x, p.pos.z - h.z) < 1.6 || p.grounded); b.tick({ crouch: true, crouchHeld: true }); b.go(h.x, h.z, () => B.hp < hp || p.grounded, { crouchHeld: true }, 300);
  if (B.hp === hp) b.log.push('missed the hatch');
  b.go(c.x, c.z, () => p.grounded || b.a.mode !== 'fight', {}, 900);
}
