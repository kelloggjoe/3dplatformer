import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Drone } from '../src/sim/player';
import { DEFAULTS as T } from '../src/sim/tuning';
import { boxGeo, FLOOR, Rig } from './helpers';

const FWD = { z: 1 }, JUMP = { jump: true, jumpHeld: true };

describe('wall run', () => {
  const wall = boxGeo(0.8, 0, 0, 2, 14, 60), left = boxGeo(-5.5, 0, 0, -4.2, 14, 60);
  const running = (geos = [FLOOR, wall], x = 0) => {
    const r = new Rig(geos, {}, new Vector3(x, 0, -4)); r.step(FWD, 60);
    r.step({ ...FWD, ...JUMP }); r.until(() => r.p.state === 'wallrun', { x: 0.5, z: 0.86, jumpHeld: true }, 120);
    return r;
  };
  it('starts when you brush a wall at speed, holds height, then lets go', () => {
    const r = running(), y = r.p.pos.y;
    r.step(FWD, 60);
    expect(r.p.state).toBe('wallrun');
    expect(r.p.pos.y).toBeGreaterThan(y);
    expect(r.p.speed).toBeCloseTo(T.wallRunSpeed, 0);
    r.step(FWD, 90);
    expect(r.p.state).not.toBe('wallrun');
  });
  it('needs a new wall, or the ground, before the next run', () => {
    const r = running(); r.step(FWD, 40);
    r.step({ ...FWD, ...JUMP });
    r.until(() => r.p.grounded, { x: 0.6, z: 0.8 });
    expect(r.log.filter((l) => l === 'wallrun:Wall run').length).toBe(1);
  });
  it('kicks across to an opposite wall with speed intact', () => {
    const r = running([FLOOR, wall, left]); r.step(FWD, 40);
    r.step({ ...FWD, ...JUMP });
    expect(r.p.move).toBe('Wall kick');
    r.until(() => r.p.state === 'wallrun', { x: -0.4, z: 0.9, jumpHeld: true }, 120);
    expect(r.p.wallN.x).toBeGreaterThan(0.9);
    expect(r.p.vel.z).toBeGreaterThan(8);
  });
  it('pushing straight into a wall still slides', () => {
    const r = new Rig([FLOOR, wall], {}, new Vector3(-2, 0, 5)); r.step({ x: 1, ...JUMP });
    r.until(() => r.p.state === 'wall', { x: 1, jumpHeld: true }, 200);
  });
});

describe('tumbleweed roll', () => {
  const HOLD = { crouchHeld: true }, GO = { crouchHeld: true, dive: true };
  /** Crouched and still, then dive. */
  const rolling = (r = new Rig()) => r.step({}, 10).step({ crouch: true, crouchHeld: true }).step(HOLD, 30).step(GO);

  it('starts from a standing crouch, the way you face or the way you point', () => {
    const r = rolling();
    expect(r.p.state).toBe('roll');
    expect(r.p.vel.z).toBeGreaterThan(T.rollSpeed * 0.9);
    const s = new Rig().step({}, 10).step({ crouch: true, crouchHeld: true }).step(HOLD, 30).step({ x: 1, ...GO });
    expect(s.p.vel.x).toBeGreaterThan(T.rollSpeed * 0.9);
  });
  it('starts from a run too, and dive without crouch is still a dive', () => {
    const r = new Rig().step(FWD, 60).step({ ...FWD, ...GO, crouch: true });
    expect(r.p.state).toBe('roll');
    expect(new Rig().step(FWD, 60).step({ ...FWD, dive: true }).p.state).toBe('dive');
  });
  it('speeds up with every press, up to a limit', () => {
    const r = rolling(); r.step(HOLD, 30);
    const v = r.p.speed; r.step(GO);
    expect(r.p.speed).toBeGreaterThan(v + T.rollBoost * 0.8);
    for (let i = 0; i < 8; i++) r.step(HOLD, 26).step(GO);
    expect(r.p.speed).toBeLessThanOrEqual(T.rollBoostMax);
    expect(r.p.speed).toBeGreaterThan(T.rollBoostMax - 1);
  });
  it('winds down to a crouch, or stands up with its speed when you let go', () => {
    const r = rolling(); r.until(() => r.p.state === 'crouch', HOLD, 700);
    const s = rolling(); s.step(HOLD, 20).step(FWD, 3);
    expect(s.p.state).toBe('run');
    expect(s.p.speed).toBeGreaterThan(T.runSpeed);
  });
  it('jumping out is a long jump, and holding on lands you rolling', () => {
    const r = rolling(); r.step(HOLD, 20).step({ ...HOLD, ...JUMP });
    expect(r.p.move).toBe('Long jump');
    r.until(() => r.p.grounded, { ...FWD, ...HOLD });
    expect(r.p.state).toBe('roll');
    expect(r.p.speed).toBeGreaterThan(T.longJumpSpeed * 0.8);
  });
  it.each([[0], [0.06]])('rolls fast out of a ground pound, pressing %s s before impact', (early) => {
    const r = new Rig([FLOOR], {}, new Vector3(0, 6, 0)); r.step({}, 10).step({ crouch: true, crouchHeld: true });
    r.until(() => (early ? r.p.state === 'pound' && r.p.pos.y < early * T.poundSpeed : r.p.state === 'poundLand'), HOLD);
    r.step({ ...FWD, ...GO }).step({ ...FWD, ...HOLD }, 14);
    expect(r.p.state).toBe('roll');
    expect(r.p.speed).toBeGreaterThan(T.rollBoostMax - 1);
  });
  it('gathers speed downhill, and rolls back down a hill it cannot climb', () => {
    const ramp = () => boxGeo(-10, -2, -60, 10, 0, 60).rotateX(0.35), d = new Rig([ramp()], {}, new Vector3(0, 18, -40));
    d.step({}, 60).step({ ...FWD, ...GO, crouch: true }).step({ ...FWD, ...HOLD }, 240);
    expect(d.p.speed).toBeGreaterThan(20);
    const u = new Rig([ramp()], {}, new Vector3(0, 2, 0)); u.step({}, 60).step({ z: -1, ...GO, crouch: true }).step(HOLD, 300);
    expect(u.p.vel.z).toBeGreaterThan(3);
  });
  it('bounces off walls and keeps most of its speed', () => {
    const r = rolling(new Rig([FLOOR, boxGeo(-20, 0, 12, 20, 6, 13)]));
    r.until(() => r.log.some((l) => l.startsWith('bonk')), HOLD, 400);
    expect(r.p.vel.z).toBeLessThan(-T.rollSpeed * 0.5);
  });
  it('cannot uncurl under a low ceiling', () => {
    const r = rolling(new Rig([FLOOR, boxGeo(-5, 1.2, 4, 5, 2, 30)])); r.step(HOLD, 70).step({}, 20);
    expect(r.p.state).toBe('roll');
  });
});

const drone = (x: number, y: number, z: number): Drone => ({ pos: new Vector3(x, y, z), prev: new Vector3(x, y, z), home: new Vector3(x, y, z), down: 0, hit: 0 });
describe('bounce chain', () => {
  it('bounces higher with jump held, and higher again along a chain', () => {
    const rise = (held: boolean, combo = 0) => {
      const r = new Rig([FLOOR], {}, new Vector3(0, 6, 0)); r.p.drones = [drone(0, 2, 0)];
      r.until(() => { r.p.combo ||= combo; return r.p.move === 'Bounce'; }, { jumpHeld: held }, 200);
      const y = r.p.pos.y; r.until(() => r.p.vel.y <= 0, { jumpHeld: held }); return r.p.pos.y - y;
    };
    expect(rise(true)).toBeCloseTo(T.bounceHeight, 0);
    expect(rise(false)).toBeLessThan(rise(true) * 0.7);
    expect(rise(true, 4)).toBeGreaterThan(rise(true) + 0.8);
  });
  it('curves onto the next drone, and the count resets on the ground', () => {
    const r = new Rig([FLOOR], {}, new Vector3(0, 6, 0)); r.p.drones = [drone(0, 2, 0), drone(1.5, 2.3, 6.5), drone(-1.5, 2.6, 13)];
    r.until(() => r.p.combo === 1, { jumpHeld: true });
    r.until(() => r.p.combo === 3, { ...FWD, jumpHeld: true }, 500);
    r.until(() => r.p.grounded, FWD);
    expect(r.p.combo).toBe(0);
  });
  it('running into one from the side does nothing', () => {
    const r = new Rig(); r.p.drones = [drone(0, 0.8, 4)]; r.step(FWD, 90);
    expect(r.p.combo).toBe(0);
  });
});
