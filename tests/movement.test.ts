import { BoxGeometry, CylinderGeometry, Vector3, type BufferGeometry } from 'three';
import type { Body } from '../src/sim/collision';
import { describe, expect, it } from 'vitest';
import { Rail } from '../src/sim/rail';
import { DEFAULTS as T } from '../src/sim/tuning';
import { boxGeo, DT, FLOOR, Rig } from './helpers';

const FWD = { z: 1 };
const JUMP = { jump: true, jumpHeld: true };
const settled = (geos?: Parameters<typeof mk>[0], tuning = {}, at?: Vector3) => mk(geos, tuning, at);
function mk(geos = [FLOOR], tuning = {}, at?: Vector3) { const r = new Rig(geos, tuning, at); r.step({}, 10); expect(r.p.grounded).toBe(true); return r; }

describe('running', () => {
  it('reaches top speed in under a quarter second and stops in under a fifth', () => {
    const r = settled();
    expect(r.until(() => r.p.speed > T.runSpeed * 0.97, FWD)).toBeLessThan(0.25);
    r.step(FWD, 60);
    expect(r.p.speed).toBeCloseTo(T.runSpeed, 2);
    expect(r.until(() => r.p.speed === 0)).toBeLessThan(0.2);
  });
  it('moves on the first tick of input', () => {
    const r = settled();
    r.step(FWD);
    expect(r.p.pos.z).toBeGreaterThan(0);
  });
  it('skids on a hard reversal, and jumping out of the skid side flips', () => {
    const r = settled();
    r.step(FWD, 60).step({ z: -1 }, 3);
    expect(r.p.state).toBe('skid');
    r.step({ z: -1, ...JUMP });
    expect(r.p.move).toBe('Side flip');
    expect(r.p.vel.z).toBeLessThan(0);
  });
  it('climbs stairs without losing speed and never leaves the ground', () => {
    const stairs = Array.from({ length: 10 }, (_, i) => boxGeo(-3, 0, 5 + i * 0.7, 3, (i + 1) * 0.3, 20));
    const r = settled([FLOOR, ...stairs]);
    r.until(() => r.p.pos.z > 13, FWD);
    expect(r.p.pos.y).toBeCloseTo(3, 2);
    expect(r.p.speed).toBeCloseTo(T.runSpeed, 1);
    expect(r.log).not.toContain('land');
  });
  it('is stopped by walls and slides along them', () => {
    const r = settled([FLOOR, boxGeo(-50, 0, 5, 50, 5, 6)]);
    r.step({ x: 0.7, z: 0.7 }, 240);
    expect(r.p.pos.z).toBeLessThan(5 - 0.37);
    expect(r.p.pos.z).toBeGreaterThan(5 - 0.4);
    expect(r.p.pos.x).toBeGreaterThan(6);
  });
});

describe('jumping', () => {
  const height = (r: Rig, held: boolean) => {
    const y0 = r.p.pos.y; let top = 0;
    r.step({ jump: true, jumpHeld: held });
    while (!r.p.grounded) { r.step({ jumpHeld: held }); top = Math.max(top, r.p.pos.y - y0); }
    return top;
  };
  it('peaks at exactly the tuned height when held', () => {
    for (const h of [1.5, 2.5, 4]) expect(height(settled(undefined, { jumpHeight: h }), true)).toBeCloseTo(h, 1);
  });
  it('gives a much lower hop when tapped', () => {
    const tap = height(settled(), false);
    expect(tap).toBeGreaterThan(0.5);
    expect(tap).toBeLessThan(T.jumpHeight * 0.5);
  });
  it('chains 1-2-3 when timed on landing', () => {
    const r = settled();
    r.step(FWD, 60);
    for (let i = 0; i < 3; i++) { r.step({ ...FWD, ...JUMP }); r.until(() => r.p.grounded, { ...FWD, jumpHeld: true }); }
    expect(r.log.filter((e) => e.startsWith('jump:'))).toEqual(['jump:Jump', 'jump:Double jump', 'jump:Triple jump']);
  });
  it('drops the chain if you wait too long', () => {
    const r = settled();
    r.step(JUMP); r.until(() => r.p.grounded); r.step({}, Math.ceil(T.chainWindow / DT) + 2); r.step(JUMP);
    expect(r.log.filter((e) => e.startsWith('jump:'))).toEqual(['jump:Jump', 'jump:Jump']);
  });
  it('honours coyote time to the tick', () => {
    const run = (late: number) => {
      const r = settled([boxGeo(-5, -2, -5, 5, 0, 5)]);
      r.until(() => !r.p.grounded, FWD);
      r.step(FWD, late).step({ ...FWD, ...JUMP });
      return r.p.move;
    };
    const ticks = Math.round(T.coyoteTime / DT);
    expect(run(ticks - 2)).toBe('Jump');
    expect(run(ticks + 1)).toBe('Fall');
  });
  it('buffers a jump pressed before landing', () => {
    const r = settled();
    r.step(JUMP); r.until(() => r.p.vel.y < 0 && r.p.pos.y < 0.9, { jumpHeld: true });
    r.step(JUMP); r.until(() => r.p.vel.y > 5, { jumpHeld: true }, 20);
    expect(r.p.move).toBe('Double jump');
  });
  it('keeps speed above the run cap while holding forward', () => {
    const r = settled();
    r.step({ ...FWD }, 60).step({ ...FWD, crouch: true, crouchHeld: true }, 4).step({ ...FWD, crouchHeld: true, ...JUMP });
    expect(r.p.move).toBe('Long jump');
    r.step({ ...FWD, crouchHeld: true }, 50);
    expect(r.p.speed).toBeGreaterThan(T.longJumpSpeed - 1);
  });
  it('reads jump-then-crouch in quick succession as a long jump', () => {
    const r = settled();
    r.step(FWD, 60).step({ ...FWD, ...JUMP }).step({ ...FWD, jumpHeld: true }, 3).step({ ...FWD, jumpHeld: true, crouch: true, crouchHeld: true });
    expect(r.p.move).toBe('Long jump');
  });
  it('slips around a ceiling corner instead of losing the jump', () => {
    const r = settled([FLOOR, boxGeo(0.25, 2, -3, 4, 3, 3)]);
    r.step(JUMP); let top = 0;
    while (!r.p.grounded) { r.step({ jumpHeld: true }); top = Math.max(top, r.p.pos.y); }
    expect(top).toBeGreaterThan(T.jumpHeight - 0.1);
  });
});

describe('advanced moves', () => {
  it('backflips from a crouch', () => {
    const r = settled();
    r.step({ crouch: true, crouchHeld: true }, 5).step({ crouchHeld: true, ...JUMP });
    expect(r.p.move).toBe('Backflip');
    expect(r.p.vel.z).toBeLessThan(0);
  });
  it('dives, belly slides, and rolls out with speed kept', () => {
    const r = settled();
    r.step(FWD, 60).step({ ...FWD, ...JUMP }).step({ ...FWD, jumpHeld: true }, 30).step({ ...FWD, dive: true });
    expect(r.p.state).toBe('dive');
    r.until(() => r.p.grounded, FWD);
    expect(r.p.state).toBe('belly');
    r.step({ ...FWD, ...JUMP });
    expect(r.p.move).toBe('Rollout');
    expect(r.p.speed).toBeGreaterThan(T.runSpeed);
  });
  it('ground pounds, then pound jumps', () => {
    const r = settled();
    r.step(JUMP).step({ jumpHeld: true }, 30).step({ crouch: true, crouchHeld: true });
    r.until(() => r.p.state === 'poundLand', { crouchHeld: true });
    r.step({ ...JUMP }); expect(r.p.move).toBe('Pound jump');
  });
  it('climbs a shaft with alternating wall jumps', () => {
    const r = settled([FLOOR, boxGeo(-3.2, 0, -5, -2.2, 14, 5), boxGeo(2.2, 0, -5, 3.2, 14, 5)]);
    let side = 1;
    r.step({ x: side, ...JUMP });
    for (let i = 0; i < 4; i++) {
      r.until(() => Math.abs(r.p.pos.x) > 1.7 && Math.sign(r.p.pos.x) === side && r.p.vel.y < 1, { x: side, jumpHeld: true });
      side = -side;
      r.step({ x: side, ...JUMP });
      expect(r.p.move).toBe('Wall jump');
    }
    expect(r.p.pos.y).toBeGreaterThan(8);
  });
  it('cannot climb a single wall forever', () => {
    const r = settled([FLOOR, boxGeo(-5, 0, 3, 5, 60, 4)]);
    r.step(FWD, 60).step({ ...FWD, ...JUMP });
    let top = 0;
    for (let i = 0; i < 900; i++) { r.step({ ...FWD, jump: r.p.state === 'wall', jumpHeld: true }); top = Math.max(top, r.p.pos.y); }
    expect(top).toBeLessThan(7);
  });
  it('grabs a ledge just out of reach, then climbs it', () => {
    const r = settled([FLOOR, boxGeo(-5, 0, 3, 5, 3.9, 8)]);
    r.step({ ...FWD, ...JUMP }); r.until(() => r.p.state === 'ledge', { ...FWD, jumpHeld: true });
    r.until(() => r.p.grounded, FWD);
    expect(r.p.pos.y).toBeCloseTo(3.9, 2);
  });
  it('slides under a low gap and will not stand up inside it', () => {
    const r = settled([FLOOR, boxGeo(-5, 1.15, 5, 5, 3, 40)]);
    r.step(FWD, 40).step({ ...FWD, crouch: true, crouchHeld: true }, 90);
    expect(r.p.pos.z).toBeGreaterThan(6);
    r.step({}, 60);
    expect(r.p.low).toBe(true);
    expect(r.p.grounded).toBe(true);
  });
});

describe('steep slopes', () => {
  const wedge = (deg: number) => {
    const g = boxGeo(-4, 0, 3, 4, 1, 13), p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.5) p.setY(i, p.getZ(i) < 4 ? 0.001 : Math.tan((deg * Math.PI) / 180) * 10);
    return g;
  };
  it('walks up 45 degrees but is stopped by 58', () => {
    const a = settled([FLOOR, wedge(45)]); a.step(FWD, 150);
    expect(a.p.pos.y).toBeGreaterThan(3);
    const b = settled([FLOOR, wedge(58)]); b.step(FWD, 150);
    expect(b.p.pos.y).toBeLessThan(0.3);
  });
  it('slides you back down when you land on one, and still lets you jump off', () => {
    const r = settled([FLOOR, wedge(58)]);
    r.p.spawn(new Vector3(0, 14, 9), 0);
    r.until(() => r.p.state === 'steep');
    r.step({}, 30);
    expect(r.p.state).toBe('steep');
    expect(r.p.vel.z).toBeLessThan(-3);
    r.step(JUMP);
    expect(r.p.move).toBe('Wall jump');
    r.until(() => r.p.grounded);
    expect(r.p.pos.y).toBeCloseTo(0, 2);
  });
});

describe('poncho glide', () => {
  const drop = () => { const r = new Rig([FLOOR], {}, new Vector3(0, 30, 0)); r.step({}, 60); return r; };
  it('opens on a held second press and sinks at the tuned rate', () => {
    const r = drop();
    r.step({ ...FWD, ...JUMP }).step({ ...FWD, jumpHeld: true }, 90);
    expect(r.p.state).toBe('glide');
    expect(r.p.vel.y).toBeCloseTo(-T.glideFall, 2);
    expect(r.p.speed).toBeCloseTo(T.glideSpeed, 1);
    r.step(FWD, 30);
    expect(r.p.state).toBe('air');
    expect(r.p.vel.y).toBeLessThan(-8);
  });
  it('never opens from simply holding a jump', () => {
    const r = settled();
    r.step(JUMP); r.until(() => r.p.grounded, { jumpHeld: true });
    expect(r.log).not.toContain('glide:Glide');
  });
  it('a press just above the ground still buffers a jump', () => {
    const r = settled();
    r.step(JUMP); r.until(() => r.p.vel.y < 0 && r.p.pos.y < 1.1, { jumpHeld: true });
    r.step(JUMP); r.until(() => r.p.move === 'Double jump', { jumpHeld: true }, 20);
  });
  it('vents lift an open poncho and nothing else', () => {
    const vent = { pos: new Vector3(0, 0, 0), radius: 3, height: 20, speed: 9 };
    const a = new Rig([FLOOR], {}, new Vector3(0, 8, 0)); a.p.vents = [vent];
    a.step({}, 20).step(JUMP).step({ jumpHeld: true }, 400);
    expect(a.p.pos.y).toBeGreaterThan(16); expect(a.p.pos.y).toBeLessThan(20);
    const b = new Rig([FLOOR], {}, new Vector3(0, 8, 0)); b.p.vents = [vent];
    b.step({}, 200);
    expect(b.p.pos.y).toBeCloseTo(0, 2);
  });
  it('cannot gain height by flapping', () => {
    const r = drop(); let y = r.p.pos.y;
    for (let i = 0; i < 40; i++) { r.step(JUMP).step({ jumpHeld: true }, 14).step({}, 3); expect(r.p.pos.y).toBeLessThan(y); y = r.p.pos.y; if (r.p.grounded) break; }
  });
});

describe('rails', () => {
  const line = (x: number, y0 = 3, y1 = 3) => new Rail([new Vector3(x, y0, 0), new Vector3(x, (y0 + y1) / 2, 30), new Vector3(x, y1, 60)]);
  const on = (...rails: Rail[]) => {
    const r = new Rig([FLOOR], {}, new Vector3(0.6, 4.5, 4)); r.p.rails = rails; r.p.vel.set(0, 0, 9);
    r.until(() => r.p.state === 'grind', FWD);
    return r;
  };
  it('catches an off-centre landing and settles on the rail', () => {
    const r = on(line(0)); r.step({}, 60);
    expect(r.p.pos.x).toBeCloseTo(0, 2); expect(r.p.pos.y).toBeCloseTo(3, 2);
    expect(r.p.speed).toBeGreaterThan(T.runSpeed);
  });
  it('speeds up downhill and slows uphill without stalling', () => {
    const down = on(line(0, 3, -20)), up = on(line(0, 3, 26));
    down.step({}, 120); up.step({}, 120);
    expect(down.p.vel.length()).toBeGreaterThan(T.railSpeed + 2);
    expect(up.p.vel.length()).toBeLessThan(T.railSpeed); expect(up.p.vel.length()).toBeGreaterThan(5);
  });
  it('hops sideways to a parallel rail 3.5 m away', () => {
    const b = line(3.5), r = on(line(0), b); r.step({}, 30);
    r.step({ x: 1, ...JUMP }); r.until(() => r.p.state === 'grind', { x: 1, jumpHeld: true }, 150);
    expect(r.p.rail).toBe(b);
  });
  it.each([2.5, 5, 6])('hops land whatever the spacing: %s m', (gap) => {
    const b = line(-gap), r = on(line(0), b); r.step({}, 30);
    r.step({ x: -1, ...JUMP }); r.until(() => r.p.state === 'grind', { x: -1, jumpHeld: true }, 150);
    expect(r.p.rail).toBe(b);
  });
  it('hopping with no rail on that side leaves the rail', () => {
    const r = on(line(0)); r.step({}, 30).step({ x: 1, ...JUMP }).step({ x: 1, jumpHeld: true }, 60);
    expect(r.p.pos.x).toBeGreaterThan(2.5);
  });
  it('a straight jump lands back on the same rail', () => {
    const a = line(0), r = on(a); r.step(FWD, 20).step({ ...FWD, ...JUMP });
    expect(r.p.move).toBe('Rail jump');
    r.until(() => r.p.state === 'grind', { ...FWD, jumpHeld: true }, 150);
  });
  it.each([0, 1, -1])('a dive from the rail goes up and off, never through it (sideways %s)', (x) => {
    const r = on(line(0)); r.step({}, 30).step({ x, z: x ? 0 : 1, dive: true });
    let low = 9; for (let i = 0; i < 90 && !r.p.grounded; i++) { r.step({ x, z: x ? 0 : 1 }); if (Math.abs(r.p.pos.x) < 0.5) low = Math.min(low, r.p.pos.y); }
    expect(low).toBeGreaterThan(2.9);
    if (x) expect(Math.abs(r.p.pos.x)).toBeGreaterThan(2);
  });
  it('launches off the end with speed, with coyote time to jump', () => {
    const r = on(line(0)); r.until(() => r.p.state !== 'grind');
    expect(r.p.speed).toBeGreaterThan(10);
    r.step({ ...FWD, ...JUMP });
    expect(r.p.move).toBe('Jump');
  });
});

describe('lasso', () => {
  const hang = (tuning = {}) => {
    const r = new Rig([boxGeo(-5, -2, -20, 5, 0, 0), boxGeo(-5, -40, -20, 5, -38, 60)], tuning);
    r.p.hooks = [{ pos: new Vector3(0, 7, 8), prev: new Vector3(0, 7, 8) }];
    r.p.spawn(new Vector3(0, 0, -6), 0); r.step({}, 10);
    r.until(() => r.p.pos.z > -0.4, FWD);
    r.step({ ...FWD, ...JUMP }).step({ ...FWD, jumpHeld: true }, 25).step({ ...FWD, lasso: true });
    expect(r.p.state).toBe('swing');
    return r;
  };
  it('keeps the rope taut and never swings past its widest angle', () => {
    const r = hang();
    r.step(FWD, 60);
    for (let i = 0; i < 1200; i++) {
      // Pump in time with the swing, the way a player building height would.
      r.step({ z: Math.sign(r.p.vel.z) });
      const d = Math.hypot(r.p.pos.x, r.p.pos.y + 1.5 - 7, r.p.pos.z - 8);
      expect(Math.abs(d - r.p.rope)).toBeLessThan(0.02);
      expect(Math.acos((7 - r.p.pos.y - 1.5) / d) * 57.3).toBeLessThan(T.swingAngle + 4);
    }
  });
  it('launches forward and up with momentum', () => {
    const r = hang();
    r.until(() => r.p.pos.z > 11, FWD);
    r.step({ ...FWD, ...JUMP });
    expect(r.p.move).toBe('Swing jump');
    expect(r.p.vel.y).toBeGreaterThan(10);
    expect(r.p.speed).toBeGreaterThan(T.runSpeed - 0.5);
  });
  it.each([[0.4, 2.2], [1, 1.5], [2, 1], [-0.5, 2], [1.5, -0.8], [0.8, 0.5]])('catches a ring that is right on top of you: %s m ahead, %s m up', (z, y) => {
    const r = new Rig([boxGeo(-50, -42, -50, 50, -40, 50)]); r.p.spawn(new Vector3(0, 0, 0), 0); r.p.vel.set(0, 3, 6);
    r.p.hooks = [{ pos: new Vector3(0, 1.5 + y, z), prev: new Vector3(0, 1.5 + y, z) }];
    r.step({ ...FWD, lasso: true }); r.until(() => r.p.state === 'swing', FWD, 30);
    r.step(FWD, 120); expect(Math.hypot(r.p.pos.x, r.p.pos.y + 1.5 - (1.5 + y), r.p.pos.z - z)).toBeGreaterThan(2.5);
  });
  it('can also be thrown from the ground, and ignores hooks out of range', () => {
    const r = settled(); r.p.hooks = [{ pos: new Vector3(0, 6, 4), prev: new Vector3(0, 6, 4) }];
    r.step({ lasso: true }); r.until(() => r.p.state === 'swing', {}, 40);
    const far = settled(); far.p.hooks = [{ pos: new Vector3(0, 6, 30), prev: new Vector3(0, 6, 30) }];
    far.step({ lasso: true }, 40);
    expect(far.p.state).toBe('run');
  });
});

describe('moving platforms', () => {
  it('carries a standing player exactly', () => {
    const r = new Rig([boxGeo(50, 0, 50, 51, 1, 51)]);
    r.mover(new BoxGeometry(4, 1, 4), (t, b) => { b.pos.set(Math.sin(t * 2) * 5, -0.5 + Math.sin(t) * 2, 0); });
    r.p.spawn(new Vector3(0, 0.05, 0)); r.step({}, 60);
    const dx = r.p.pos.x - r.world.bodies[1].pos.x;
    r.step({}, 600);
    expect(r.p.grounded).toBe(true);
    expect(r.p.pos.x - r.world.bodies[1].pos.x).toBeCloseTo(dx, 4);
    expect(r.p.pos.y - r.world.bodies[1].pos.y).toBeCloseTo(0.5, 4);
  });
  it('a standing jump lands back on the same spot of a moving platform', () => {
    const r = new Rig([boxGeo(50, 0, 50, 51, 1, 51)]);
    r.mover(new BoxGeometry(4, 1, 4), (t, b) => { b.pos.set(t * 7, -0.5, 0); });
    r.p.spawn(new Vector3(0, 0.05, 0)); r.step({}, 60);
    const dx = r.p.pos.x - r.world.bodies[1].pos.x;
    r.step(JUMP); r.until(() => r.p.grounded, { jumpHeld: true });
    expect(r.p.pos.x - r.world.bodies[1].pos.x).toBeCloseTo(dx, 1);
  });
});

describe('jumping off moving platforms', () => {
  const PIT = boxGeo(-300, -12, -300, 300, -10, 300);
  const on = (m: (t: number, b: Body) => void, g: BufferGeometry = new BoxGeometry(6, 1, 6), at = new Vector3(0, 0.02, 0)) => {
    const r = new Rig([PIT], {}, at); r.mover(g, m); return r;
  };
  const ease = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const spin = (t: number, b: Body) => { b.pos.set(0, -0.5, 0); b.quat.setFromAxisAngle(new Vector3(0, 1, 0), t * 1.1); };

  it.each([
    ['a shuttle that slows and reverses', (t: number, b: Body) => { b.pos.set(10.8 * ease(0.5 - 0.56 * Math.cos(t * 1.25)), -0.5, 0); }, new BoxGeometry(4.6, 1, 4.6), new Vector3(0, 0.02, 0)],
    ['a turntable', spin, new CylinderGeometry(4.2, 4.2, 1, 40).toNonIndexed(), new Vector3(3, 0.02, 0)],
  ])('a standing jump always comes down where it began on %s', (_, m, g, at) => {
    for (let w = 60; w < 660; w += 20) {
      const r = on(m, g.clone(), at.clone()), b = r.world.bodies[1];
      const rel = () => r.p.pos.clone().sub(b.pos).applyQuaternion(b.quat.clone().invert());
      r.step({}, w); const a = rel();
      r.step(JUMP); r.until(() => r.p.grounded, { jumpHeld: true });
      expect(rel().distanceTo(a)).toBeLessThan(0.15);
    }
  });
  it.each([[7], [-7]])('jumping off across the travel of a platform at %s m/s goes where you point', (v) => {
    const r = on((t, b) => { b.pos.set(v * t, -0.5, 0); });
    r.step({}, 30).step({ z: 1 }, 34).step({ z: 1, ...JUMP }).step({ z: 1, jumpHeld: true }, 60);
    expect(Math.abs(r.p.pos.x - r.p.prev.x) * 120).toBeLessThan(0.5);
    expect((r.p.pos.z - r.p.prev.z) * 120).toBeCloseTo(T.runSpeed, 0);
  });
  it('a platform carrying you backward does not hold you back once clear', () => {
    const r = on((t, b) => { b.pos.set(-7 * t, -0.5, 0); });
    r.step({}, 30).step({ x: 1 }, 34).step({ x: 1, ...JUMP }).step({ x: 1, jumpHeld: true }, 60);
    expect((r.p.pos.x - r.p.prev.x) * 120).toBeCloseTo(T.runSpeed, 0);
  });
  it('a platform carrying you forward still flings you further', () => {
    const r = on((t, b) => { b.pos.set(7 * t, -0.5, 0); });
    r.step({}, 30).step({ x: 1 }, 34).step({ x: 1, ...JUMP }).step({ x: 1, jumpHeld: true }, 40);
    expect((r.p.pos.x - r.p.prev.x) * 120).toBeGreaterThan(T.runSpeed + 5);
  });
  it('lifts help a jump without doubling it, and never weaken one', () => {
    const rise = (v: number) => { const r = on((t, b) => { b.pos.set(0, -0.5 + v * t, 0); }); r.step({}, 30); const y = r.p.pos.y; r.step(JUMP); r.until(() => r.p.vel.y <= 0, { jumpHeld: true }); return r.p.pos.y - y; };
    const still = rise(0);
    expect(rise(5)).toBeGreaterThan(still + 0.4); expect(rise(5)).toBeLessThan(still * 1.45);
    expect(rise(-5)).toBeGreaterThan(still - 0.1);
  });
  it('landing on an oncoming platform keeps you at run speed', () => {
    const r = new Rig([PIT, boxGeo(-30, -1, -5, 0, 0, 5)], {}, new Vector3(-9, 0.02, 0));
    r.mover(new BoxGeometry(60, 1, 10), (t, b) => { b.pos.set(45 - 7 * t, -0.5, 0); });
    r.step({ x: 1 }, 100).step({ x: 1, ...JUMP }); r.until(() => r.p.grounded, { x: 1, jumpHeld: true });
    expect(r.p.ground).toBe(r.world.bodies[1]);
    expect(r.p.speed).toBeLessThan(T.runSpeed + 0.1);
  });
});

describe('robustness', () => {
  it('cannot be crushed through the floor by standing up under a low ceiling', () => {
    const r = settled([FLOOR, boxGeo(-5, 1.2, 3, 5, 2, 30)]);
    r.step(FWD, 40).step({ ...FWD, dive: true }).step(FWD, 25).step({ ...FWD, crouch: true, crouchHeld: true }, 120);
    expect(r.p.pos.y).toBeGreaterThan(-0.01);
  });
  it('never tunnels or produces NaN under random input', () => {
    const r = settled([FLOOR, boxGeo(-12, 0, 11, 12, 9, 12), boxGeo(-12, 0, -12, 12, 9, -11), boxGeo(11, 0, -12, 12, 9, 12), boxGeo(-12, 0, -12, -11, 9, 12), boxGeo(-12, 9, -12, 12, 10, 12), boxGeo(-3, 0, -3, 3, 2, 3), boxGeo(4, 1.2, 4, 8, 1.6, 8)], {}, new Vector3(8, 0, 0));
    for (const seed of [7, 99, 2024]) {
    r.p.spawn(new Vector3(8, 0, 0));
    let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    let x = 0, z = 0, held = false, ch = false;
    for (let i = 0; i < 40000; i++) {
      if (rnd() < 0.03) { const a = rnd() * 6.283; x = Math.sin(a); z = Math.cos(a); }
      const jump = rnd() < 0.03, crouch = rnd() < 0.015;
      if (jump) held = true; else if (rnd() < 0.03) held = false;
      if (crouch) ch = true; else if (rnd() < 0.04) ch = false;
      r.step({ x, z, jump, jumpHeld: held, crouch, crouchHeld: ch, dive: rnd() < 0.01 });
      const { x: px, y: py, z: pz } = r.p.pos;
      if (!(Math.abs(px) < 11 && Math.abs(pz) < 11 && py > -0.01 && py < 8.5)) throw new Error(`escaped at tick ${i}: ${px},${py},${pz} ${r.p.state}`);
    }
    }
  });
});

describe('pound and dive', () => {
  it('cannot be swapped for ever to hang in the air', () => {
    const r = mk(); r.step(JUMP, 20);
    let i = 0, up = 0; for (; i < 600 && !(i > 20 && r.p.grounded); i++) { r.step(i % 28 === 0 ? { crouch: true, crouchHeld: true } : i % 28 === 14 ? { dive: true } : {}, 1); up = Math.max(up, r.p.pos.y); }
    expect(i).toBeLessThan(400); expect(up).toBeLessThan(6);
  });
});
