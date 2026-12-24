import { Vector3 } from 'three';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { golden, IDS } from '../src/ui/story';
import { hub1, patch1 } from './routes1';
import { fightBull } from './boss1';
import { fightTrain } from './boss2';
import { fightVulture } from './boss3';
import { hub2, patch2, vent } from './routes2';
import { hub3, patch3 } from './routes3';
import { flyTo, hub4, open, patch4 } from './routes4';
import { fightSnake } from './boss4';
import { DOWN } from '../src/sim/hubs/dropship';
import type { Bull } from '../src/sim/hubs/bull';
import { STACK } from '../src/sim/hubs/canyon';
import { fresh, rules } from '../src/sim/adventure';
import { at, Rider } from './rider';
import { climbWater } from './water';

// The game is open for play-testing. The rules underneath still have to hold.
beforeEach(() => { rules.free = false; });
afterAll(() => { rules.free = true; });

it('free play opens every hub and hands over the gear, but a boss wants five hats', () => {
  rules.free = true;
  for (const i of [0, 1, 2, 3]) {
    const b = new Rider(i); b.wait(0.1);
    expect([b.p.gear.boots, b.p.gear.poncho, b.a.open]).toEqual([i > 0, i > 1, false]);
  }
});

const ROUTES = [hub1, hub2, hub3, hub4];
describe.each(ROUTES.map((r, i) => [i, r] as const))('hub %i', (i, routes) => {
  it.each(Object.keys(routes))('%s can be reached from the front door', (id) => {
    const b = new Rider(i, { bosses: [i > 0 || id === 'spurs', i > 1 || id === 'updraft', false] });
    routes[id](b);
    expect(b.has(id)).toBe(true);
    expect(b.a.progress.falls).toBe(0);
    console.log(id, b.g.time.toFixed(1), 's', b.log.filter((l) => l.startsWith('clock')).join());
  });
});

it('the menu knows about every hat', () => {
  for (const i of [0, 1, 2, 3]) expect([...IDS[i]].sort()).toEqual(new Rider(i).hub.hats.map((h) => h.id).sort());
});

/** Boot marks promise a wall you can run along: they have to be on one. */
it.each([0, 1, 2, 3])('hub %i: every scuff is on a wall', (i) => {
  const { scuffs, ground } = new Rider(i).hub;
  expect(scuffs.length).toBeGreaterThan(0);
  for (const s of scuffs) for (const u of [0.02, 0.5, 0.98]) {
    const q = s.a.clone().lerp(s.b, u).addScaledVector(s.n, 0.3), c = s.body?.collider ?? ground.collider;
    expect(c.raycast(q, s.n.clone().negate(), 0.4), `${i} at ${q.toArray().map((v) => v.toFixed(1))}`).toBeGreaterThanOrEqual(0);
    expect(c.hitT).toBeCloseTo(0.3, 1);
  }
});

/** A launch ignores what it flies through, so nothing solid may be in the way. */
it.each([0, 1, 2, 3])('hub %i: every launch pad has a clear flight', (i) => {
  const count = new Rider(i).hub.launchers.length;
  for (let k = 0; k < count; k++) {
    const b = new Rider(i, { bosses: [i > 0, i > 1, false] }), p = b.p, l = b.hub.launchers[k], from = p.pos.clone(), d = new Vector3(), where = `pad at ${l.pos.toArray().map((v) => v.toFixed(0))}`;
    p.spawn(l.pos.clone().setY(l.pos.y + 0.05), 0);
    for (let n = 0; n < 60 && p.state !== 'fling'; n++) b.tick({});
    // Not every pad is out yet when you arrive.
    if (p.state !== 'fling') continue;
    const falls = b.g.respawns;
    for (let n = 0; n < 900 && p.state === 'fling'; n++) {
      from.copy(p.pos).y += 0.8; b.tick({}); d.copy(p.pos).sub(from).y += 0.8;
      const far = d.length();
      if (far > 1e-4 && p.state === 'fling') expect(b.hub.ground.collider.raycast(from, d.divideScalar(far), far + 0.4), `${where} hits something at ${from.toArray().map((v) => v.toFixed(0))}`).toBe(-1);
    }
    b.waitFor(() => p.grounded); expect(b.g.respawns, where).toBe(falls);
  }
}, 20000);

const PATCHES = [patch1, patch2, patch3, patch4];
it.each(PATCHES.map((f, i) => [i, f] as const))('hub %i hides a patch that can be reached', (i, f) => {
  const b = new Rider(i, { bosses: [i > 0, i > 1, false] });
  f(b);
  expect(b.a.progress.patches[i]).toBe(true);
});

describe.each([0, 1, 2, 3])('the boss gate in hub %i', (i) => {
  const ids = () => new Rider(i).hub.hats.map((h) => h.id), before = [i > 0, i > 1, i > 2, false];
  const push = (b: Rider) => { const g = b.hub.gate.pos; b.p.spawn(b.p.pos.clone().set(g.x, 0.2, g.z + 6)); for (let k = 0; k < 480; k++) b.tick({ z: -1, jump: k % 90 === 0, jumpHeld: k % 90 < 40 }); return b.p.pos.z - g.z; };
  it.each([0, 4])('stays shut with %i hats, even if the boss was beaten once', (n) => {
    for (const won of [false, true]) {
      const b = new Rider(i, { hats: ids().slice(0, n), bosses: before.map((q, k) => (k === i ? won : q)) });
      expect(b.a.open).toBe(false); expect(push(b)).toBeGreaterThan(-0.5); expect(b.a.door).toBe(0); expect(b.a.mode).toBe('explore');
    }
  }, 30000);
  it('opens with five', () => {
    const b = new Rider(i, { hats: ids().slice(0, 5), bosses: before });
    expect(b.a.open).toBe(true); expect(push(b)).toBeLessThan(-3);
  }, 30000);
  it('does not count hats from another level', () => {
    const b = new Rider(i, { hats: ids().slice(0, 1), bosses: before }); for (const k of [1, 2]) b.a.progress.hats.push(...new Rider((i + k) % 3).hub.hats.map((h) => h.id));
    for (let k = 0; k < 60; k++) b.tick({}); expect(b.a.found).toBe(1); expect(b.a.open).toBe(false);
  });
});

const five = ['tower', 'closing', 'wheel', 'fly', 'pound'];
describe('the Bull', () => {
  it('waits behind a gate until five hats are found', () => {
    const b = new Rider(0, { hats: five.slice(0, 4) });
    b.path([0, 20], [0, -30]);
    for (let i = 0; i < 400; i++) b.tick({ z: -1 });
    expect(b.p.pos.z).toBeGreaterThan(-39.5);
    expect(b.a.mode).toBe('explore');
  });
  it('can be beaten, gives you the boots, and the rail leads out', () => {
    const b = new Rider(0, { hats: [...five] });
    b.path([0, 20], [0, -30], [0, -70]);
    b.go(0, -90, () => b.a.mode === 'fight');
    fightBull(b);
    console.log('bull', b.a.fightTime.toFixed(1), 's, hearts', b.a.hearts);
    expect(b.a.mode).toBe('won');
    expect(b.p.gear.boots).toBe(false);
    b.go(0, -96, () => b.p.gear.boots);
    b.settle(0, -96.5); b.runTo(at(0, -100.4)); b.jump(0, -120); b.board(b.hub.rails[1]);
    b.waitFor(() => b.a.mode === 'gone');
    expect(b.a.progress).toMatchObject({ bosses: [true, false, false], hub: 1 });
  });
  it('can beat you, and lets you go again at once', () => {
    const b = new Rider(0, { hats: [...five] });
    b.path([0, 20], [0, -30], [0, -70]);
    b.go(0, -90, () => b.a.mode === 'fight');
    for (let i = 0; i < 120 * 90 && !b.a.losses; i++) { b.tick({}); if (i % 600 === 0) console.log(i, b.a.hearts, (b.hub.boss as Bull).st, b.p.pos.toArray().map((v) => v.toFixed(1)).join()); }
    expect(b.a.losses).toBe(1);
    expect(b.a.mode).toBe('fight');
    expect(b.a.hearts).toBe(3);
    expect(b.p.pos.distanceTo(b.hub.boss.start)).toBeLessThan(1);
    fightBull(b);
    expect(b.a.mode).toBe('won');
  });
});

const five2 = ['lanes', 'shutters', 'rustler', 'water', 'spark'];
const toTrain = () => {
  const b = new Rider(1, { bosses: [true, false, false], hats: [...five2] });
  b.path([0, 12], [0, -24]); b.go(0, -34, () => b.p.state === 'fling');
  b.waitFor(() => b.a.mode === 'fight');
  return b;
};
describe('the Outlaw Train', () => {
  it('can be beaten, gives you the poncho, and the vent leads out', () => {
    const b = toTrain();
    fightTrain(b);
    console.log('train', b.a.fightTime.toFixed(1), 's, hearts', b.a.hearts, 'losses', b.a.losses);
    expect(b.a.mode).toBe('won');
    const { x, z } = b.hub.arena.pos;
    b.waitFor(() => b.p.grounded);
    b.go(x, z, () => b.p.gear.poncho); b.settle(x, z);
    b.jump(x, z); vent(b, x, z, 32.2); b.waitFor(() => b.a.mode === 'gone');
    expect(b.a.progress).toMatchObject({ bosses: [true, true, false], hub: 2 });
  });
  it('can beat you, and lets you go again at once', () => {
    const b = toTrain();
    for (let i = 0; i < 120 * 90 && !b.a.losses; i++) b.tick({});
    expect(b.a.losses).toBe(1);
    expect([b.a.mode, b.a.hearts]).toEqual(['fight', 3]);
    fightTrain(b);
    expect(b.a.mode).toBe('won');
  });
});

it('High Water can be climbed on arrow keys with sloppy timing', () => {
  for (let k = 0; k < 12; k++) {
    const b = new Rider(1, { bosses: [true, false, false] });
    b.p.spawn(new Vector3(39, 0, -13), Math.PI); b.wait(0.1);
    expect(climbWater(b, 101 + k * 977, k % 2 === 0)).toBeLessThan(60);
  }
});
it('the race forgives slow reactions and fluffed hops', () => {
  for (const seed of [5, 82, 159]) {
    const b = toTrain();
    fightTrain(b, { react: 0.45, slip: 0.3, boosts: false, seed });
    expect(b.a.mode).toBe('won');
    expect(b.a.losses).toBeLessThan(3);
  }
});

const five3 = ['flight', 'faithful', 'drop', 'stars', 'tour'];
const toBird = () => {
  const b = new Rider(2, { bosses: [true, true, false], hats: [...five3] });
  b.path([0, 16], [0, -12]); b.go(0, -22, () => b.p.state === 'fling');
  b.waitFor(() => b.a.mode === 'fight');
  return b;
};
describe('the Vulture', () => {
  it('can be beaten, and taking the star ends the game', () => {
    const b = toBird();
    fightVulture(b);
    console.log('vulture', b.a.fightTime.toFixed(1), 's, hearts', b.a.hearts, 'losses', b.a.losses);
    expect(b.a.mode).toBe('won');
    b.waitFor(() => b.p.grounded);
    b.go(b.hub.arena.pos.x, b.hub.arena.pos.z, () => b.a.mode === 'gone');
    expect(b.a.progress).toMatchObject({ bosses: [true, true, true], done: true });
  });
  it('can beat you, and lets you go again at once', () => {
    const b = toBird();
    for (let i = 0; i < 120 * 90 && !b.a.losses; i++) b.tick({});
    expect(b.a.losses).toBe(1);
    expect([b.a.mode, b.a.hearts]).toEqual(['fight', 3]);
    fightVulture(b);
    expect(b.a.mode).toBe('won');
  });
  it('does not end the game again just for coming back', () => {
    const b = new Rider(2, { bosses: [true, true, true], hats: [...five3] });
    b.wait(1);
    expect(b.a.mode).toBe('explore');
  });
});

const five4 = ['ring', 'walk', 'works', 'sling', 'stacks'];
const toSnake = () => {
  const b = new Rider(3, { bosses: [true, true, true], hats: [...five4] });
  b.path([-3, 0], [-12, -10], [-12, -36], [0, -60]); b.go(0, -86, () => b.p.state === 'fling');
  b.waitFor(() => b.a.mode === 'fight');
  return b;
};
describe('the Diamondback', () => {
  it('can be beaten without a scratch, leaves the spurs, and the ending is not played again', () => {
    const b = toSnake();
    fightSnake(b);
    console.log('snake', b.a.fightTime.toFixed(1), 's, hearts', b.a.hearts);
    expect([b.a.mode, b.a.hearts, b.a.losses]).toEqual(['won', 3, 0]);
    b.waitFor(() => b.p.grounded); const g = b.hub.gear.prop; b.wait(1); b.go(g.pos.x, g.pos.z, () => !g.on); b.wait(2);
    expect(g.on).toBe(false); expect(b.a.mode).not.toBe('gone'); expect(b.a.progress).toMatchObject({ bosses: [true, true, true, true], done: false });
  });
  it('can beat you, and lets you go again at once', () => {
    const b = toSnake();
    for (let i = 0; i < 120 * 90 && !b.a.losses; i++) b.tick({});
    expect(b.a.losses).toBe(1);
    expect([b.a.mode, b.a.hearts]).toEqual(['fight', 3]);
    fightSnake(b);
    expect(b.a.mode).toBe('won');
  });
});

/** Everything found: the ride comes down, and takes you when you walk up the ramp. */
describe('the dropship', () => {
  const golds = { hats: IDS.slice(0, 3).flat(), patches: [true, true, true], met: [1, 2, 3] };
  const ride = (b: Rider) => {
    const d = b.hub.dock!, S = Math.sin(d.yaw), C = Math.cos(d.yaw); b.p.spawn(d.pos.clone().add(new Vector3(-S * 12, 0.1, -C * 12)), d.yaw); b.wait(0.3);
    for (let n = 0; n < 120 * 6 && !b.a.away; n++) b.tick({ x: S, z: C });
    return b.a.away;
  };
  it.each([0, 1, 2])('stays away from hub %i while anything is missing', (i) => {
    const b = new Rider(i); Object.assign(b.a.progress, structuredClone(golds)); b.a.progress.hats.pop(); b.wait(4);
    expect(b.hub.dock!.state).toBe('away'); expect(ride(b)).toBe(false);
  });
  it.each([0, 1, 2])('lands in hub %i, waits for a quiet moment, and takes you aboard', (i) => {
    const b = new Rider(i, { bosses: [true, true, true] }); Object.assign(b.a.progress, structuredClone(golds)); b.a.quiet = false; b.wait(3); expect(b.hub.dock!.state).toBe('away');
    b.a.quiet = true; b.wait(1.5); expect(b.hub.dock!.state).toBe('landing'); b.wait(DOWN + 2.5); expect(b.hub.dock!.state).toBe('down');
    expect(ride(b)).toBe(true); expect(b.a.progress.ship).toBe(true);
    // And every time after that it is simply there.
    const again = new Rider(i, { bosses: [true, true, true] }); again.a.progress.ship = true; again.wait(0.2); expect(again.hub.dock!.state).toBe('down'); expect(ride(again)).toBe(true);
  });
  it.each([0, 1, 2])('leaves nobody inside it in hub %i', (i) => {
    const b = new Rider(i, { bosses: [true, true, true] }), d = b.hub.dock!; Object.assign(b.a.progress, structuredClone(golds)); b.p.spawn(d.pos.clone().setY(d.pos.y + 0.1), 0); b.wait(DOWN + 2.4);
    const from = b.p.pos.clone(); for (let n = 0; n < 60; n++) b.tick({ x: -Math.sin(d.yaw), z: -Math.cos(d.yaw) }); expect(b.p.pos.distanceTo(from)).toBeGreaterThan(2);
  });
  it('is waiting in the ship to take you home', () => { const b = new Rider(3); b.wait(0.2); expect(ride(b)).toBe(true); });
});

/** Random play from every hat's doorstep: nothing breaks, and you can always walk away. */
describe.each(ROUTES.map((_, i) => i))('hub %i under random play', (i) => {
  it.each([1, 2, 3])('never leaves the player stuck, seed %i', (seed) => {
    let s = seed * 7919 + i;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const b = new Rider(i, { bosses: [i > 0, i > 1, false], hats: [] }), owned = { ...b.p.gear };
    const locked = [...(owned.boots ? [] : ['grind', 'wallrun']), ...(owned.poncho ? [] : ['glide'])];
    for (const h of b.hub.hats) {
      b.p.spawn(h.at.clone().setY(h.at.y + 0.1), 0);
      b.p.gear = { ...owned };
      let i0 = { x: 0, z: 0, crouchHeld: false, jumpHeld: false };
      for (let n = 0; n < 120 * 25; n++) {
        if (n % 30 === 0) { const a = rnd() * 6.28, k = rnd() < 0.15 ? 0 : 1; i0 = { x: Math.sin(a) * k, z: Math.cos(a) * k, crouchHeld: rnd() < 0.2, jumpHeld: rnd() < 0.6 }; }
        b.tick({ ...i0, jump: rnd() < 0.03, dive: rnd() < 0.01, crouch: rnd() < 0.01, lasso: rnd() < 0.02 });
        if (locked.includes(b.p.state)) b.fail('used gear that is still locked');
        if (!Number.isFinite(b.p.pos.x + b.p.pos.y + b.p.pos.z)) b.fail('lost the player');
      }
      // Let go, then try to get somewhere.
      b.p.gear = { boots: true, poncho: true };
      for (let n = 0; n < 120 * 6 && !b.p.grounded; n++) b.tick({ crouch: n % 90 === 0 });
      const from = b.p.pos.clone();
      let best = 0;
      for (const [x, z] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) for (let n = 0; n < 90; n++) { b.tick({ x, z, jump: n % 40 === 5, jumpHeld: true }); best = Math.max(best, b.p.pos.distanceTo(from)); }
      expect(best, `${h.id} at ${from.toArray().map((v) => v.toFixed(1))}`).toBeGreaterThan(1.5);
    }
  });
});

/** Solid means solid. */
it('the Dry Well has no way out through its walls', () => {
  const b = new Rider(0, {});
  for (const y of [-0.5, -2, -5]) for (let d = 0; d < 8; d++) for (const every of [0, 17, 40]) {
    const x = Math.sin(d * Math.PI / 4), z = Math.cos(d * Math.PI / 4);
    b.p.spawn(new Vector3(-13, y, 10), 0);
    for (let n = 0; n < 240; n++) {
      b.tick({ x, z, jump: every > 0 && n % every === 0, jumpHeld: every > 0 && n % every < 20 });
      const q = b.p.pos;
      if (q.y < -0.2 && q.y > -9.4 && (Math.abs(q.x + 13) > 1.6 || Math.abs(q.z - 10) > 1.6)) b.fail(`through the wall, going ${x.toFixed(1)},${z.toFixed(1)}`);
    }
  }
});

/** Ways of cheating a fight, or being cheated by one, that have been closed off. */
describe('boss fights stay honest', () => {
  const inFight = (i: number) => {
    const b = i === 1 ? toTrain() : i === 2 ? toBird() : i === 3 ? toSnake() : new Rider(0, { hats: [...five] });
    if (i === 0) { b.path([0, 20], [0, -30], [0, -70]); b.go(0, -90, () => b.a.mode === 'fight'); }
    return b;
  };
  /** Run rings round the middle for a minute. */
  const circle = (b: Rider, r: number, secs = 60) => {
    const c = b.hub.arena.pos, p = b.p;
    for (let n = 0; n < 120 * secs && !b.a.losses; n++) { const x = p.pos.x - c.x, z = p.pos.z - c.z, d = Math.hypot(x, z) || 1, k = (r - d) * 0.5, X = z / d + (x / d) * k, Z = -x / d + (z / d) * k, l = Math.hypot(X, Z); b.tick({ x: X / l, z: Z / l }); }
    return b.a.losses ? 3 : 3 - b.a.hearts;
  };
  it.each([[0, 12], [1, 10], [2, 5.5], [3, 9]])('boss %i hurts someone who just runs in circles', (i, r) => {
    const n = circle(inFight(i), r);
    console.log('circling', i, 'cost', n);
    expect(n).toBeGreaterThan(0);
  });
  it('one mistake costs one heart, even if it knocks you off the edge', () => {
    const b = inFight(2), c = b.hub.arena.pos;
    b.wait(6); b.p.spawn(c.clone().add(new Vector3(60, 2, 0)), 0); const h = b.a.hearts;
    b.a.hurt(new Vector3(c.x, c.y, c.z), 40, 6);
    for (let n = 0; n < 120 * 6 && !b.g.falls; n++) b.tick({ x: 1 });
    expect(b.g.falls).toBeGreaterThan(0);
    expect(b.a.hearts).toBe(h - 1);
    // A plain fall still does.
    b.wait(2.5); const k = b.a.hearts, f = b.g.falls;
    b.p.spawn(c.clone().add(new Vector3(60, 2, 0)), 0);
    for (let n = 0; n < 120 * 6 && b.g.falls === f; n++) b.tick({});
    expect(k - b.a.hearts).toBe(1);
  });
  it('the bull does not pay for a charge that hit you', () => {
    const b = inFight(0);
    for (let n = 0; n < 120 * 90 && !b.a.losses; n++) { b.tick({}); expect(b.hub.boss.hp).toBe(3); }
    expect(b.a.losses).toBe(1);
  });
  it('keeps you off the ring wall', () => {
    const b = inFight(0), c = b.hub.arena.pos;
    let top = -99;
    for (let n = 0; n < 120 * 14 && !b.a.losses; n++) { b.tick({ x: 1, z: -0.4, jump: n % 60 === 0, jumpHeld: true }); if (b.p.grounded) top = Math.max(top, b.p.pos.y - c.y); }
    expect(top).toBeLessThan(2.5);
  });
  it.each([0, 1, 2, 3])('boss %i: starting over puts you at the start with everything reset', (i) => {
    const b = inFight(i);
    b.wait(5); for (let n = 0; n < 60; n++) b.tick({ x: 1 });
    b.a.retry();
    expect([b.a.quick, b.a.hearts, b.hub.boss.hp, b.a.mode]).toEqual([true, 3, 3, 'fight']);
    expect(b.p.pos.distanceTo(b.hub.boss.start)).toBeLessThan(0.1);
  });
  it.each([0, 1, 2, 3])('boss %i: the reward waits if you leave without it', (i) => {
    const b = inFight(i), g = b.hub.gear.prop;
    b.a.win(); b.a.home(); b.wait(1);
    expect(g.on).toBe(true);
    b.p.spawn(g.pos.clone().setY(g.pos.y - 0.9), 0); b.wait(0.2);
    expect(g.on).toBe(false);
    if (i < 2) expect(b.p.gear[i ? 'poncho' : 'boots']).toBe(true); else expect(b.a.progress.done).toBe(i === 2);
  });
});

describe('each lesson needs its own move', () => {
  const shed = (how: 'run' | 'long' | 'roll') => {
    const b = new Rider(0), p = b.p; p.spawn(new Vector3(7.5, 3.5, 46.5), Math.PI / 2); b.wait(0.3);
    for (let n = 0; n < 700 && !b.has('quick'); n++) b.tick({ ...b.toward(45, 46.5), ...(how === 'long' ? { crouch: p.grounded && n % 2 === 0, crouchHeld: true, jump: p.grounded && n % 2 === 1, jumpHeld: true } : how === 'roll' ? { crouchHeld: true, crouch: n === 1, dive: n === 5 } : {}) });
    return b.has('quick');
  };
  it('only a roll gets under the wire', () => { expect(shed('run')).toBe(false); expect(shed('long')).toBe(false); expect(shed('roll')).toBe(true); });
  it('nothing but the lasso crosses to the lone rock', () => {
    const { x, z } = STACK;
    for (const how of ['jump', 'dive', 'long'] as const) {
      const b = new Rider(0), p = b.p; p.spawn(new Vector3(-14, 0.1, 54), 0); b.wait(0.2); b.runTo({ x: -21.4, z: 58.5 });
      if (how === 'long') { b.tick({ ...b.toward(x, z), crouch: true, crouchHeld: true }); b.tick({ ...b.toward(x, z), crouchHeld: true, jump: true, jumpHeld: true }); } else b.jump(x, z);
      for (let n = 0; n < 200 && p.pos.y > -2; n++) b.tick({ ...b.toward(x, z), jumpHeld: true, dive: how === 'dive' && n === 45 });
      expect([how, Math.hypot(p.pos.x - x, p.pos.z - z) > 4.5]).toEqual([how, true]);
    }
  });
  it('the jackalope is not caught by running after it', () => {
    const b = new Rider(0), p = b.p, q = b.hub.props.find((m) => m.kind === 'hare')!, h = b.hub.hats.find((m) => m.id === 'hare')!;
    p.spawn(new Vector3(-58, -17.5, 44), 0); for (let n = 0; n < 120 * 30; n++) b.tick(b.toward(q.pos.x, q.pos.z)); expect(h.shown).toBe(false);
  });
});

const PROPER = IDS.slice(0, 3);
describe('the golden prizes', () => {
  const all = () => ({ ...fresh(), hats: PROPER.flat(), patches: [true, true, true], met: [2, 1, 3] });
  it('asks for nothing from the bonus hub', () => { const p = { ...all(), hats: PROPER.flat(), patches: [true, true, true, false] }; expect(golden(p).hat).toBe(true); });
  it('gives nothing to begin with', () => expect(golden(fresh())).toEqual({ hat: false, poncho: false }));
  it('gives both for finding everything', () => expect(golden(all())).toEqual({ hat: true, poncho: true }));
  it('gives the poncho for its three patches alone', () => expect(golden({ ...fresh(), met: [1, 2, 3] })).toEqual({ hat: false, poncho: true }));
  it.each([0, 1, 2])('holds both back while a poncho patch is missing in hub %i', (i) => { const p = all(); p.met[i] = 0; expect(golden(p)).toEqual({ hat: false, poncho: false }); });
  it.each([0, 1, 2])('holds the hat back while a hat patch is missing in hub %i', (i) => { const p = all(); p.patches[i] = false; expect(golden(p).hat).toBe(false); });
  it('holds the hat back for any one missing hat', () => { for (const id of PROPER.flat()) expect(golden({ ...all(), hats: PROPER.flat().filter((h) => h !== id) }).hat).toBe(false); });
});

/** The hard ways are the only ways. */
describe('no way round aboard ship', () => {
  const ship = () => new Rider(3, { bosses: [true, true, true] }), up = (b: Rider) => { b.path([-2, 8], [-14, -4], [-14.5, -34]); b.pad(-14, -52); };
  it('keeps the last burner of The Whole Works out until its drones have been hit', () => {
    const b = ship(); up(b); b.settle(-33, -59); b.runTo(at(-30.4, -57)); b.jump(-14, -42); open(b, at(-14, -42)); flyTo(b, -14, -42, 1);
    expect(() => vent(b, -14, -42, 45)).toThrow(/no lift/);
  });
  it('gives Meltdown all the gas, so the reactor vent is no way across', () => {
    const b = ship(); b.path([6, 8], [30, 14.6], [38, 3], [48, -22]); b.settle(52, -33); b.pound(); b.runTo(at(52, -12)); b.runTo(at(57.6, -10)); b.jump(67, -10); open(b, at(67, -10));
    expect(() => vent(b, 67, -10, 20)).toThrow();
  });
  it('puts you back on the landing if you come off the high rails', () => {
    const b = ship(), r = b.hub.rails[0]; up(b); b.settle(-32, -63); b.runTo(at(-30.4, -63.4)); b.jump(-26, -63.6); b.board(r); b.ride(r, 12); b.jump(0, -40);
    const t = b.g.time; b.waitFor(() => b.g.respawns > 0 || b.p.grounded);
    expect(b.g.respawns).toBe(1); expect(b.g.time - t).toBeLessThan(1.5); expect(b.p.pos.y).toBeGreaterThan(35);
  });
  it('counts no wall run on the containers round Antlers towards the hat underneath', () => {
    const b = ship(), go = { x: -1, z: 0.25 }; b.p.spawn(b.p.pos.clone().set(-30, 0.1, 18.2), -Math.PI / 2); b.wait(0.1);
    for (let i = 0; i < 25; i++) b.tick(go);
    b.tick({ ...go, jump: true, jumpHeld: true }); let ran = 0; for (let i = 0; i < 150; i++) { b.tick({ ...go, jumpHeld: true }); if (b.p.state === 'wallrun') ran++; expect(b.hub.hats.every((h) => !h.jar!.c)).toBe(true); }
    expect(ran).toBeGreaterThan(60);
  });
  it('gives you no hat for just turning up beside it, from anywhere', () => {
    for (const { id } of ship().hub.hats) {
      const b = ship(), h = b.hub.hats.find((q) => q.id === id)!; b.p.spawn(h.pos.clone().setY(h.pos.y - 1.2), 0); b.wait(0.6);
      const y = b.p.pos.y; b.tick({ jump: true, jumpHeld: true }); b.wait(1);
      expect(b.has(id), id).toBe(false); expect(h.jar!.c, id).toBe(0); expect(Math.abs(b.p.pos.y - y), id).toBeLessThan(0.5);
    }
  });
  it('has no gap in the floor behind the compactor', () => {
    const b = ship(); b.p.spawn(b.p.pos.clone().set(32, 0.3, -69), 0); for (let i = 0; i < 240; i++) b.tick({ x: 0, z: 1 });
    expect(b.p.pos.y).toBeGreaterThan(-0.5); expect(b.g.respawns).toBe(0);
  });
});
