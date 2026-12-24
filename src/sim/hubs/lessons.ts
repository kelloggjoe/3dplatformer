import { BoxGeometry, type Vector3 } from 'three';
import type { Hat } from '../adventure';
import { STACK } from './canyon';
import { EAST, type HubKit, V } from './kit';

const TICK = 1 / 120;
/** Seconds before the shed is shut. A roll makes it with time to spare; nothing else does. */
export const SHUT = 2.75;
export const SHED = V(42, 0, 46.5), WINDOW = V(-11, 2.1, -18.2);

/** Something in a window frame that gives way to a head-first dive and nothing else. `yaw` is the way it faces. */
export function breakout(k: HubKit, at: Vector3, yaw: number, look: 'boards' | 'pane', hat: Hat) {
  const q = k.prop(look, at, 1, yaw), nx = Math.sin(yaw), nz = Math.cos(yaw), m = k.mover(new BoxGeometry(3.4, 2.4, 0.3).rotateY(yaw), (_, b) => { b.pos.copy(at); }, 'none');
  let open = false;
  k.scripts.push((a) => {
    const p = a.p.pos, v = a.p.vel, dx = p.x - at.x, dz = p.z - at.z, out = dx * nx + dz * nz, side = Math.abs(dx * nz - dz * nx);
    if (a.has(hat)) open = true;
    if (!open && (a.p.state === 'dive' || a.p.state === 'belly') && side < 1.9 && out > 0 && out < 1.4 && p.y > at.y - 2 && p.y < at.y + 1.2 && v.x * nx + v.z * nz < -4) { open = true; a.p.pos.y = Math.max(p.y, at.y - 1.15); a.say('smash', at.clone().setY(at.y - 1.1)); }
    m.off = open; q.a = open ? Math.min(1, q.a + TICK) : 0;
  });
}

/** Three easy hats: two in the yard where you start, one in the street. Each can only be had one way, and there's a picture of it on a board. */
export function lessons(k: HubKit) {
  const { box } = k;

  // ───────────── Under the Wire: the roll ─────────────
  {
    const o = V(7, 0, 46.5), f = k.frame(o.x, 0, o.z, EAST), top = 3.4;
    k.paint('crate'); f.block(-2.6, 0, -1.6, 1.6, 0, 1.7);
    k.paint('timber'); f.block(0, 5, -2.4, 2.4, 0, top); k.profile([[0, top], [15, 0.02]], -0.6, -2.4, 2.4, (d, y, s) => V(o.x + 5 + d, y, o.z + s));
    k.paint('shack');
    f.block(33, 39, -3, -2.2, 0, 4); f.block(33, 39, 2.2, 3, 0, 4); f.block(38.2, 39, -2.2, 2.2, 0, 4); f.block(33, 39, -2.2, 2.2, 3.4, 4.2);
    const hat = k.hat({ id: 'quick', name: 'Under the Wire', hint: 'East of where you start, a shed door starts to drop as soon as you leave the top of the ramp.', solve: 'Hold crouch and press dive to roll down the ramp like a tumbleweed, and keep hold of crouch. Press dive again to go faster. Running won\'t get you there.' }, f.P(36.4, 0, 1.1), f.P(2, 0, top));
    { const at = f.P(9.4, 5.2), b = f.P(4.4); k.prop('teach', at, 1, Math.atan2(b.x - at.x, b.z - at.z)).a = 0; }
    const plate = k.prop('plate', f.P(4.4, 0, top - 0.02), 2.3, EAST);
    let shut = 0, run = false;
    f.slab(33.1, 33.7, -2.2, 2.2, 0, 3.4, (_, o) => { o[2] = 3.3 * (1 - shut); }, 'gate');
    k.scripts.push((a) => {
      const p = a.p.pos, got = a.has(hat), along = p.x - o.x, lane = Math.abs(p.z - o.z) < 3.4, inside = along > 33.9 && along < 39 && Math.abs(p.z - o.z) < 2.2;
      if (!got && lane && along > 3.6 && along < 5.4 && p.y > top - 0.5 && p.y < top + 3) { if (!run) a.say('tick', p, 2); run = true; shut = 0; a.clock = { left: SHUT, total: SHUT }; }
      if (run && inside) { run = false; a.clock = null; }
      plate.a = run ? 1 : 0;
      if (got || inside) shut = Math.max(0, shut - TICK * 3);
      else if (run) { shut = Math.min(1, shut + TICK / SHUT); if (shut >= 1) { run = false; a.say('crumble', f.P(33)); } }
      // Open and waiting for anyone at the top or a long way off. Shut to anyone who strolls up to it.
      else if (lane && along < 6 && p.y > top - 0.5 || Math.hypot(along - 33, p.z - o.z) > 16) shut = Math.max(0, shut - TICK * 1.5); else shut = Math.min(1, shut + TICK * 2);
    });
  }

  // ───────────── Learning the Ropes: the lasso ─────────────
  // Off the corner of the yard, out over the canyon. Nobody has ever jumped this far.
  {
    const f = k.frame(-20.4, 0, 57.8, Math.atan2(STACK.x + 20.4, STACK.z - 57.8));
    k.paint('timber'); f.block(-4, 2, -2, 2, -0.7, 0.04); for (const s of [-1.8, 1.8]) f.block(1.3, 1.8, s - 0.25, s + 0.25, -4, -0.6);
    k.paint('rock'); f.round(22.6, 0, 0, 3.8, 4, 12);
    const ring = f.hook(10.4, 0, 6.8), hat = k.hat({ id: 'swing', name: 'Learning the Ropes', hint: 'Off the west corner of the yard a gold ring hangs over the canyon, with a lone rock behind it.', solve: 'Run off the end of the wooden dock and jump toward the ring. Press lasso in the air to catch it, swing forward, and jump at the top of the swing to let go.' }, f.P(22.8, 0, 1.3), f.P(-6));
    // The glass lifts for anyone who came by rope.
    k.jar(hat, 1); const at = f.P(-1, -5.6), board = k.prop('teach', at, 1, Math.atan2(4 - at.x, 52 - at.z)); board.a = 1;
    k.scripts.push((a) => { if (a.p.hook === ring) a.earn(hat, 1); });
  }

  // ───────────── Nobody Home: the dive ─────────────
  {
    k.paint('shack');
    box(-14, 0, -24, -13.4, 4.2, -18); box(-8.6, 0, -24, -8, 4.2, -18); box(-14, 0, -24.4, -8, 4.2, -23.8); box(-14.2, 4.2, -24.6, -7.8, 4.7, -17.6);
    box(-13.4, 0, -18.4, -8.6, 0.9, -18); box(-13.4, 3.3, -18.4, -8.6, 4.2, -18); box(-13.4, 0.9, -18.4, -12.7, 3.3, -18); box(-9.3, 0.9, -18.4, -8.6, 3.3, -18);
    const hat = k.hat({ id: 'window', name: 'Nobody Home', hint: 'A little shack at the north-west end of the street has its window boarded up. The boards look rotten.', solve: 'Run at the window, jump, and press dive in the air to go through the boards head first.' }, V(-11, 1.2, -21.4), V(-11, 0, -10));
    k.prop('teach', V(-11, 4.7, -18.2), 1, 0).a = 2;
    breakout(k, WINDOW, 0, 'boards', hat);
  }
}
