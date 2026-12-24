import { BoxGeometry, type Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Adventure, Prop } from '../adventure';
import { clean } from '../builder';
import { golden } from '../found';
import type { HubKit } from './kit';

const TICK = 1 / 120, ease = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
/** Seconds to come down, to lower the ramp, and to get away again. */
export const DOWN = 6, RAMP = 1.1, AWAY = 3.6;

export interface Dock { pos: Vector3; yaw: number; prop: Prop; state: 'away' | 'landing' | 'down' | 'leaving'; t: number }

/**
 * The ride to the ship. Once you have found everything it comes down here, the first quiet moment there is, and it's here every time after that.
 * Its nose points along `yaw`; the ramp is at the back.
 */
export function dropship(k: HubKit, pos: Vector3, yaw: number, home = false) {
  const f = k.frame(0, 0, 0, yaw), q = k.prop('shuttle', pos, 1, yaw, false), d: Dock = { pos, yaw, prop: q, state: 'away', t: 0 };
  const ramp = new BoxGeometry(3.6, 0.3, 3.5).rotateX(-0.38).translate(0, 0.47, -5.85).rotateY(yaw);
  const hull = k.mover(mergeGeometries([f.box(-4.4, 7, -3.1, -2.5, 0.5, 4.6), f.box(-4.4, 7, 2.5, 3.1, 0.5, 4.6), f.box(-4.4, 7, -3.1, 3.1, 0.5, 1.2), f.box(-4.4, 7, -3.1, 3.1, 4.2, 4.7), f.box(1.2, 7.4, -2.6, 2.6, 0.5, 4.6), ramp].map(clean))!, (_, b) => { b.pos.copy(pos); }, 'none');
  const place = (up: number, back: number) => { const p = f.P(-back, back * 0.35, up); q.pos.copy(pos).add(p); };
  hull.off = true;
  k.scripts.push((a: Adventure) => {
    d.t += TICK;
    if (d.state === 'away') {
      const ready = home || a.progress.ship || golden(a.progress).hat;
      if (!ready) return;
      if (home || a.progress.ship) { d.state = 'down'; d.t = 9; hull.off = false; } else {
        // Never in the middle of something.
        if (!a.quiet || a.mode !== 'explore' || a.clock || a.talk || !a.p.grounded) { d.t = 0; return; }
        if (d.t < 1.2) return;
        d.state = 'landing'; d.t = 0; a.progress.ship = true; a.say('ship', pos);
      }
      q.on = true;
    }
    if (d.state === 'landing') {
      const e = ease(d.t / DOWN), g = 1 - Math.min(1, d.t / DOWN);
      place(52 * g * g * (1.4 - 0.4 * g), 70 * (1 - ease(d.t / (DOWN * 0.8)))); q.yaw = yaw + (1 - e) * 0.7; q.c = 1;
      if (d.t >= DOWN) {
        d.state = 'down'; d.t = 0; hull.off = false; q.prevYaw = q.yaw = yaw; a.say('boom', pos);
        // Whoever was standing there isn't any more.
        const [x, z] = k.frame(pos.x, pos.y, pos.z, yaw).at(a.p.pos); if (x > -8 && x < 8 && Math.abs(z) < 3.6 && Math.abs(a.p.pos.y - pos.y) < 5) { const o = k.frame(pos.x, pos.y, pos.z, yaw).P(-9.5, 0, 0.1); a.p.spawn(o, yaw); }
      }
    } else if (d.state === 'down') {
      q.pos.copy(pos); q.yaw = yaw; q.c = Math.max(0, 1 - d.t / 1.5); q.b = ease((d.t - 0.7) / RAMP);
      if (d.t - TICK < 0.7 && d.t >= 0.7) a.say('grindOpen', pos);
      const [x, z] = k.frame(pos.x, pos.y, pos.z, yaw).at(a.p.pos), y = a.p.pos.y - pos.y;
      if (a.quiet && a.mode === 'explore' && !a.talk && a.p.grounded && q.b > 0.9 && x > -3.4 && x < 1.3 && Math.abs(z) < 2.6 && y > 0.8 && y < 3) { d.state = 'leaving'; d.t = 0; a.away = true; a.say('board', pos); }
    } else {
      q.b = 1 - ease(d.t / 0.8); q.c = ease((d.t - 0.3) / 0.6); const u = Math.max(0, d.t - 1.1);
      place(-u * u * 0.4 * -9, -u * u * u * 1.6); q.yaw = yaw; hull.off = true;
      if (d.t - TICK < 1 && d.t >= 1) a.say('boost', pos);
    }
  });
  k.dock = d;
  return d;
}
