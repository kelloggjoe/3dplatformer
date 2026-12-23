import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Intent } from '../src/sim/player';
import { boxGeo, FLOOR, Rig } from './helpers';

/** The gym's signs promise which move clears what. These hold them to it. */
const F = { z: 1 }, J = { jump: true, jumpHeld: true };
type Air = (r: Rig) => Partial<Intent>;

function clears(gap: number, move: 'jump' | 'triple' | 'long', air: Air = () => ({})) {
  const r = new Rig([boxGeo(-5, -2, -60, 5, 0, 0), boxGeo(-5, -2, gap, 5, 0, gap + 9)], { ledgeGrab: 0 }, new Vector3(0, 0, -30));
  r.step({}, 10);
  if (move === 'triple') {
    // Two warm-up jumps, placed so the third leaves from the edge.
    r.p.spawn(new Vector3(0, 0, -20.2), 0); r.step({}, 5).step(F, 60);
    for (let i = 0; i < 2; i++) { r.step({ ...F, ...J }); r.until(() => r.p.grounded, { ...F, jumpHeld: true }); }
    r.p.pos.z = -0.4;
  } else r.until(() => r.p.pos.z > (move === 'long' ? -0.9 : -0.3), F);
  if (move === 'long') r.step({ ...F, crouch: true, crouchHeld: true }, 4);
  r.step({ ...F, ...J, crouchHeld: move === 'long' });
  for (let i = 0; i < 400 && !r.p.grounded; i++) r.step({ ...F, jumpHeld: true, ...air(r) });
  return r.p.grounded && r.p.pos.z >= gap - 0.3;
}
const diveLate: Air = (r) => ({ dive: r.p.state === 'air' && r.p.vel.y < -8 });

describe('gap signs', () => {
  it('4 m and 6 m: running jump', () => { expect(clears(4, 'jump')).toBe(true); expect(clears(6, 'jump')).toBe(true); });
  it('8 m: triple jump', () => { expect(clears(8, 'triple')).toBe(true); });
  it('8 m is too far for a plain jump', () => { expect(clears(8, 'jump')).toBe(false); });
  it('10 m: long jump', () => { expect(clears(10, 'long')).toBe(true); });
  it('11 m: jump and dive', () => { expect(clears(11, 'jump', diveLate)).toBe(true); });
  it('13 m: long jump and dive', () => { expect(clears(13, 'long', diveLate)).toBe(true); });
});

describe('height signs', () => {
  const block = (h: number, go: (r: Rig) => void, start = 1.2) => {
    const r = new Rig([FLOOR, boxGeo(-5, 0, 0, 5, h, 8)], { ledgeGrab: 0 }, new Vector3(0, 0, -start));
    r.p.facing = 0; r.step({}, 10); go(r);
    for (let i = 0; i < 400 && (!r.p.grounded || i < 3); i++) r.step({ ...F, jumpHeld: true });
    return r.p.pos.y > h - 0.01;
  };
  it('each block is reachable with the move on its sign, without a ledge grab', () => {
    expect(block(2.4, (r) => r.step({ ...F, ...J }))).toBe(true);
    expect(block(3.2, (r) => { r.step(J); r.until(() => r.p.grounded, { jumpHeld: true }); r.step({ ...F, ...J }); })).toBe(true);
    expect(block(4.1, (r) => { r.step({ z: -1 }, 40).step(F, 3).step({ ...F, ...J }); }, 3)).toBe(true);
    // Backflips travel backwards, so face away.
    expect(block(4.7, (r) => { r.p.facing = Math.PI; r.step({ crouch: true, crouchHeld: true }, 8).step({ crouchHeld: true, ...J }); })).toBe(true);
    expect(block(5.5, (r) => { r.step(J).step({ jumpHeld: true }, 40).step({ crouch: true, crouchHeld: true }); r.until(() => r.p.state === 'poundLand', { crouchHeld: true }); r.step({ ...F, ...J }); })).toBe(true);
  });
});
