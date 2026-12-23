import { BoxGeometry } from 'three';
import { EAST, type HubKit, V, WEST } from './kit';

const TICK = 1 / 120;
/** Seconds before the shed is shut. A roll makes it with time to spare; nothing else does. */
export const SHUT = 2.75;
export const SHED = V(43, 0, 35), WINDOW = V(-11, 2.1, -18.2);

/** Three easy hats near the front gate. Each can only be had one way, and there's a picture of it on a board. */
export function lessons(k: HubKit) {
  const { box } = k;

  // ───────────── Under the Wire: the roll ─────────────
  {
    const f = k.frame(8, 0, 35, EAST), top = 3.4;
    k.paint('crate'); f.block(-2.6, 0, -1.6, 1.6, 0, 1.7);
    k.paint('timber'); f.block(0, 5, -2.4, 2.4, 0, top); k.profile([[0, top], [15, 0.02]], -0.6, -2.4, 2.4, (d, y, s) => V(13 + d, y, 35 + s));
    k.paint('shack');
    f.block(33, 39, -3, -2.2, 0, 4); f.block(33, 39, 2.2, 3, 0, 4); f.block(38.2, 39, -2.2, 2.2, 0, 4); f.block(33, 39, -2.2, 2.2, 3.4, 4.2);
    const hat = k.hat({ id: 'quick', name: 'Under the Wire', hint: 'East of the way in, a shed door starts to drop as soon as you leave the top of the ramp.', solve: 'Hold crouch and press dive to roll down the ramp like a tumbleweed, and keep hold of crouch. Press dive again to go faster. Running won\'t get you there.' }, f.P(36.4, 0, 1.1), f.P(2, 0, top));
    k.prop('teach', f.P(5.4, 5.2), 1, WEST + 0.35).a = 0;
    const plate = k.prop('plate', f.P(4.4, 0, top - 0.02), 2.3, EAST);
    let shut = 0, run = false;
    f.slab(33.1, 33.7, -2.2, 2.2, 0, 3.4, (_, o) => { o[2] = 3.3 * (1 - shut); }, 'gate');
    k.scripts.push((a) => {
      const p = a.p.pos, got = a.has(hat), along = p.x - 8, lane = Math.abs(p.z - 35) < 3.4, inside = along > 33.9 && along < 39 && Math.abs(p.z - 35) < 2.2;
      if (!got && lane && along > 3.6 && along < 5.4 && p.y > top - 0.5 && p.y < top + 3) { if (!run) a.say('tick', p, 2); run = true; shut = 0; a.clock = { left: SHUT, total: SHUT }; }
      if (run && inside) { run = false; a.clock = null; }
      plate.a = run ? 1 : 0;
      if (got || inside) shut = Math.max(0, shut - TICK * 3);
      else if (run) { shut = Math.min(1, shut + TICK / SHUT); if (shut >= 1) { run = false; a.say('crumble', f.P(33)); } }
      // Open and waiting for anyone at the top or a long way off. Shut to anyone who strolls up to it.
      else if (lane && along < 6 && p.y > top - 0.5 || Math.hypot(along - 33, p.z - 35) > 16) shut = Math.max(0, shut - TICK * 1.5); else shut = Math.min(1, shut + TICK * 2);
    });
  }

  // ───────────── Learning the Ropes: the lasso ─────────────
  {
    const f = k.frame(-8, 0, 35.6, WEST), top = 3.4;
    k.paint('crate'); f.block(-0.6, 1.8, -1.5, 1.5, 0, 1.7);
    k.paint('timber'); f.block(1.8, 5.6, -1.8, 1.8, 0, top); f.block(18.4, 22.4, -1.8, 1.8, 0, top);
    const ring = f.hook(12, 0, top + 7), hat = k.hat({ id: 'swing', name: 'Learning the Ropes', hint: 'West of the way in, a gold ring hangs between two wooden stands.', solve: 'Climb the first stand and jump toward the ring. Press lasso in the air to catch it, swing forward, and jump to let go.' }, f.P(20.6, 0, top + 1.2), f.P(3.4, 0, top));
    // The glass lifts for anyone who came by rope.
    k.jar(hat, 1); k.prop('teach', f.P(6.4, -4.8), 1, EAST - 0.35).a = 1;
    k.scripts.push((a) => { if (a.p.hook === ring) a.earn(hat, 1); });
  }

  // ───────────── Nobody Home: the dive ─────────────
  {
    k.paint('shack');
    box(-14, 0, -24, -13.4, 4.2, -18); box(-8.6, 0, -24, -8, 4.2, -18); box(-14, 0, -24.4, -8, 4.2, -23.8); box(-14.2, 4.2, -24.6, -7.8, 4.7, -17.6);
    box(-13.4, 0, -18.4, -8.6, 0.9, -18); box(-13.4, 3.3, -18.4, -8.6, 4.2, -18); box(-13.4, 0.9, -18.4, -12.7, 3.3, -18); box(-9.3, 0.9, -18.4, -8.6, 3.3, -18);
    const hat = k.hat({ id: 'window', name: 'Nobody Home', hint: 'A little shack at the north-west end of the street has its window boarded up. The boards look rotten.', solve: 'Run at the window, jump, and press dive in the air to go through the boards head first.' }, V(-11, 1.2, -21.4), V(-11, 0, -10));
    k.prop('teach', V(-11, 4.7, -18.2), 1, 0).a = 2;
    const boards = k.prop('boards', WINDOW, 1), m = k.mover(new BoxGeometry(3.4, 2.4, 0.3), (_, b) => { b.pos.copy(WINDOW); }, 'none');
    let open = false;
    k.scripts.push((a) => {
      const p = a.p.pos;
      if (a.has(hat)) open = true;
      if (!open && (a.p.state === 'dive' || a.p.state === 'belly') && Math.abs(p.x - WINDOW.x) < 1.9 && p.z > WINDOW.z && p.z < WINDOW.z + 1.4 && p.y > 0.1 && p.y < 3.3 && a.p.vel.z < -4) { open = true; a.p.pos.y = Math.max(p.y, 0.95); a.say('smash', WINDOW.clone().setY(1)); }
      m.off = open; boards.a = open ? Math.min(1, boards.a + TICK) : 0;
    });
  }
}
