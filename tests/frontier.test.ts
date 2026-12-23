import { IcosahedronGeometry, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Drone, Planet } from '../src/sim/player';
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
  const roll = { roll: true };
  it('outruns running on the flat, and hills make it much faster', () => {
    const r = new Rig(); r.step({}, 10).step({ ...FWD, ...roll }, 240);
    expect(r.p.state).toBe('roll');
    expect(r.p.speed).toBeCloseTo(T.rollSpeed, 0);
    const ramp = boxGeo(-10, -2, -60, 10, 0, 60).rotateX(0.35), d = new Rig([ramp], {}, new Vector3(0, 18, -40));
    d.step({}, 60).step({ ...FWD, ...roll }, 240);
    expect(d.p.speed).toBeGreaterThan(18);
  });
  it('bounces off walls and keeps most of its speed', () => {
    const r = new Rig([FLOOR, boxGeo(-20, 0, 12, 20, 6, 13)]); r.step({}, 10);
    r.until(() => r.log.some((l) => l.startsWith('bonk')), { ...FWD, ...roll }, 400);
    expect(r.p.vel.z).toBeLessThan(-T.rollSpeed * 0.6);
  });
  it('stays curled through a jump and uncurls when released', () => {
    const r = new Rig(); r.step({}, 10).step({ ...FWD, ...roll }, 60).step({ ...FWD, ...roll, ...JUMP }).step({ ...FWD, ...roll, jumpHeld: true }, 20);
    expect(r.p.state).toBe('ball');
    r.until(() => r.p.grounded, { ...FWD, ...roll });
    expect(r.p.state).toBe('roll');
    r.step(FWD, 5);
    expect(r.p.state).toBe('run');
    expect(r.p.speed).toBeGreaterThan(T.runSpeed);
  });
  it('cannot uncurl under a low ceiling', () => {
    const r = new Rig([FLOOR, boxGeo(-5, 1.2, 4, 5, 2, 30)]); r.step({}, 10).step({ ...FWD, ...roll }, 90).step(FWD, 20);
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

describe('planets', () => {
  const A: Planet = { pos: new Vector3(0, 0, 0), radius: 6, field: 6 }, B: Planet = { pos: new Vector3(0, 0, 15), radius: 5, field: 6 };
  const ball = (p: Planet) => new IcosahedronGeometry(p.radius, 15).translate(p.pos.x, p.pos.y, p.pos.z);
  const on = (start = new Vector3(0, 8, 0), tuning = {}) => { const r = new Rig([ball(A), ball(B), boxGeo(-60, -40, -60, 60, -38, 60).toNonIndexed()], tuning, start); r.p.planets = [A, B]; r.step({}, 120); return r; };
  const alt = (r: Rig, p: Planet) => r.p.at.distanceTo(p.pos) - p.radius;

  it('runs all the way round without leaving the ground', () => {
    const r = on(); let low = 99;
    for (let i = 0; i < 600; i++) { r.step(FWD); low = Math.min(low, r.p.at.y); expect(r.p.grounded).toBe(true); expect(Math.abs(alt(r, A))).toBeLessThan(0.06); }
    expect(low).toBeLessThan(-5.8);
    expect(r.p.speed).toBeCloseTo(T.runSpeed, 1);
  });
  it('jumps are the same height upside down', () => {
    const r = on(); r.until(() => r.p.at.y < -5.9, FWD); r.step({}, 60).step(JUMP);
    let top = 0; r.until(() => { top = Math.max(top, alt(r, A)); return r.p.grounded; }, { jumpHeld: true });
    expect(top).toBeCloseTo(T.jumpHeight, 0);
    expect(r.p.at.y).toBeLessThan(-5);
  });
  it('a jump toward the next planet is caught by it', () => {
    const r = on(); r.until(() => r.p.at.z > 5.95 && Math.abs(r.p.at.y) < 1.2, FWD); r.step({}, 60).step(JUMP);
    r.until(() => r.p.grounded, { jumpHeld: true });
    expect(r.p.planet).toBe(B);
    expect(Math.abs(alt(r, B))).toBeLessThan(0.06);
  });
  it.each([['wall jump', {}], ['long jump', { crouchHeld: true }], ['roll', { roll: true }], ['glide', { jumpHeld: true }]])('never loses you at speed: %s', (_, extra) => {
    const r = on();
    for (let i = 0; i < 2400; i++) { r.step({ ...FWD, ...extra, jump: i % 50 === 0 }); expect(r.p.planet).not.toBeNull(); }
  });
  it('returns to plain coordinates when gravity lets go', () => {
    const r = on(); let turns = 0; r.p.onRebase = () => { turns++; };
    r.until(() => r.p.at.x > 5, { x: 1 });
    const was = r.p.at;
    r.p.planets = []; r.step({}, 1);
    expect(r.p.at.distanceTo(was)).toBeLessThan(0.5);
    r.step({}, 100);
    expect(turns).toBe(1);
    expect(r.world.frame.tilted).toBe(false);
    expect(r.p.at).toEqual(r.p.pos);
  });
  it('a pad throws you to its mark from the underside', () => {
    const r = on(), to = new Vector3(30, 5, 0);
    r.world.bodies.push(...new Rig([boxGeo(20, 3, -10, 45, 5, 10)]).world.bodies);
    r.p.launchers = [{ pos: new Vector3(0, -6, 0), up: new Vector3(0, -1, 0), radius: 1.2, to, height: 6, time: 1.5 }];
    r.until(() => r.p.state === 'fling', FWD); r.until(() => r.p.grounded);
    expect(r.p.at.distanceTo(to)).toBeLessThan(2.5);
    expect(r.world.frame.tilted).toBe(false);
  });
});
