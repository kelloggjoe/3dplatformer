import { Vector3 } from 'three';
import { Rail } from '../src/sim/rail';
import { at, type Rider } from './rider';

export interface Course { way: [number, number, number][]; posts?: [number, number][]; wires?: number[]; gaps?: [number, number][]; time: number }
/** Step on the button, wait for the light, and roll the lot. `how` is the way of getting along. Returns the seconds it took, or how far it got. */
export function race(b: Rider, c: Course, how: 'roll' | 'long' | 'run' = 'roll', every = 26) {
  const way = new Rail(c.way.map((q) => new Vector3(...q))), p = b.p, q = new Vector3(), t = new Vector3();
  way.at(0, q, t); const l = Math.hypot(t.x, t.z), f = (n: number) => at(c.way[0][0] + (t.x / l) * n, c.way[0][2] + (t.z / l) * n), button = f(-5), back = f(-9), h = { x: t.x / l, z: t.z / l };
  b.settle(back.x, back.z, 0.5); b.runTo(button); b.settle(button.x, button.z, 0.6);
  // Three lights, 0.6 s apart: be moving when the bar goes up.
  b.wait(0.9); b.settle(f(-4).x, f(-4).z, 0.4);
  b.waitFor(() => !!b.a.clock?.stays);
  const from = b.g.time; let u = 0, n = 0, hop = -99, top = 0; const go = (o: object) => { way.at(Math.min(way.length, u + 5 + p.speed * 0.28), q, t); const m = Math.hypot(t.x, t.z); let side = 0; for (const [s, k] of c.posts ?? []) if (s > u - 1 && s < u + 24) { side = -Math.sign(k || 1) * 1.5; break; } b.tick({ ...b.toward(q.x - (t.z / m) * side, q.z + (t.x / m) * side), ...o }); };
  while (b.a.clock?.stays) {
    n++; if (n > 120 * 60) b.fail('no end to it'); if (b.g.respawns) return { u, time: 0, top };
    for (let i = 0; i < 6; i++) { way.at(u + 0.4, q, t); if ((p.pos.x - q.x) * t.x + (p.pos.z - q.z) * t.z < 0) break; u += 0.4; }
    top = Math.max(top, p.speed);
    const v = p.speed, soon = (c.gaps ?? []).some(([a]) => a - u > 0 && a - u < v * 0.09 + 0.3) || (c.wires ?? []).some((s) => s - u > 0 && s - u < v * 0.2 + 0.4);
    if (how === 'run') { go({}); continue; }
    if (how === 'long') { if (p.grounded && p.speed > 7) { go({ crouch: true, crouchHeld: true }); go({ crouchHeld: true, jump: true, jumpHeld: true }); } else go({ jumpHeld: !p.grounded, crouchHeld: false }); continue; }
    if (p.grounded && soon && n - hop > 30) { hop = n; go({ crouchHeld: true, jump: true, jumpHeld: true }); continue; }
    if (!p.grounded) { go({ jumpHeld: n - hop < 30, crouchHeld: true }); continue; }
    go({ crouch: n === 1, crouchHeld: true, dive: n % every === 6 });
  }
  void h; return { u, time: b.g.time - from, top };
}
