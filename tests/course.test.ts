import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { Bot } from './bot';

it('the time trial can be finished without a fall, passing every gate', () => {
  const bot = new Bot();
  const time = bot.run();
  expect(bot.g.finished!.splits.length).toBe(bot.g.gates.length - 1);
  expect(time).toBeLessThan(60);
});
it('the simulation is deterministic', () => {
  const a = new Bot(), b = new Bot();
  a.run(); b.run();
  expect(a.g.finished!.time).toBe(b.g.finished!.time);
  expect(a.p.pos.toArray()).toEqual(b.p.pos.toArray());
});

const seen = new Set<string>();
it.each([29, 11, 5])('survives minutes of random play everywhere in the level (seed %i)', (seed) => {
  const { g, p } = new Bot();
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  let x = 0, z = 0, jumpHeld = false, crouchHeld = false, air = 0, falls = 0;
  const drops = [new Vector3(0, 1, 0), new Vector3(-36, 11, 5), new Vector3(-60, 9, 0), new Vector3(0, 10, -58), new Vector3(65, -3, -58), new Vector3(65, -3, -5), new Vector3(48, 3, -5), new Vector3(18, 1, 26), new Vector3(-34, 13, 19), new Vector3(24.5, 3, -15), new Vector3(-6.5, 3, 14), new Vector3(18, 9, 19.8), new Vector3(-12, 1, -42), new Vector3(-45, 3, -88), new Vector3(33, 6, -14), new Vector3(40, 2, 29), new Vector3(-33, 14, 28), new Vector3(0, 1, 90), new Vector3(-19, 2, 88.6), new Vector3(24, 4, 90), new Vector3(66, 15, 79), new Vector3(0, 0, 117), new Vector3(-5, 11, 144)];
  for (let i = 0; i < 84000; i++) {
    if (i % 1200 === 0) p.spawn(drops[(i / 1200) % drops.length]);
    if (rnd() < 0.02) { const a = rnd() * 6.283; x = Math.sin(a); z = Math.cos(a); }
    const jump = rnd() < 0.03, crouch = rnd() < 0.012;
    if (jump) jumpHeld = true; else if (rnd() < 0.03) jumpHeld = false;
    if (crouch) crouchHeld = true; else if (rnd() < 0.03) crouchHeld = false;
    g.step({ x, z, jump, jumpHeld, crouch, crouchHeld, dive: rnd() < 0.01, lasso: rnd() < 0.05, roll: i % 2400 > 1500 });
    g.events.length = 0;
    seen.add(p.state);
    if (g.respawns !== falls || i % 1200 === 0) { falls = g.respawns; air = 0; }
    air = p.grounded || ['ledge', 'grind', 'glide', 'fling'].includes(p.state) ? 0 : air + 1;
    if (!Number.isFinite(p.pos.length()) || p.vel.length() > 60) throw new Error(`bad state at ${i}`);
    if (air > 900) throw new Error(`stuck in ${p.state} at ${p.pos.toArray()} (${i})`);
  }
});
it('between them those runs reach every state there is', () => {
  expect([...seen].sort()).toEqual(['air', 'ball', 'belly', 'crouch', 'dive', 'fling', 'glide', 'grind', 'ledge', 'mantle', 'pound', 'poundLand', 'poundStart', 'roll', 'run', 'skid', 'slide', 'steep', 'swing', 'wall', 'wallrun']);
});

it('the lasso trail can be finished from the plaza to the high deck', () => {
  const bot = new Bot();
  bot.lassoTrail();
  expect(bot.p.pos.y).toBeCloseTo(10, 1);
  expect(bot.log.filter((l) => l.includes('lasso')).length).toBe(10);
});

it('the rail loop brings you back to the plaza', () => {
  const bot = new Bot();
  bot.railLoop();
  expect(bot.p.pos.y).toBeCloseTo(0, 1);
  expect(bot.log.filter((l) => l.includes(' grind')).length).toBe(1);
});
it('the long rail, side hop, vent and glide lead from the high deck home', () => {
  const bot = new Bot();
  bot.longRail();
  expect(bot.p.pos.x).toBeLessThan(22);
  expect(bot.log.filter((l) => l.includes(' grind')).length).toBe(2);
});
