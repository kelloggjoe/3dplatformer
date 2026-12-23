import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { Bot } from './bot';

it('the time trial can be finished without a fall, passing every gate', () => {
  const bot = new Bot();
  const time = bot.run();
  expect(bot.g.finished!.splits.length).toBe(bot.g.level.gates.length - 1);
  expect(time).toBeLessThan(60);
});
it('the simulation is deterministic', () => {
  const a = new Bot(), b = new Bot();
  a.run(); b.run();
  expect(a.g.finished!.time).toBe(b.g.finished!.time);
  expect(a.p.pos.toArray()).toEqual(b.p.pos.toArray());
});

it('survives minutes of random play everywhere in the level', () => {
  const { g, p } = new Bot();
  let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  let x = 0, z = 0, jumpHeld = false, crouchHeld = false, air = 0;
  const seen = new Set<string>();
  const drops = [new Vector3(0, 1, 0), new Vector3(-36, 11, 5), new Vector3(-60, 9, 0), new Vector3(0, 10, -58), new Vector3(65, -3, -58), new Vector3(65, -3, -5), new Vector3(48, 3, -5), new Vector3(18, 1, 26), new Vector3(18, 9, 19.8), new Vector3(-12, 1, -42), new Vector3(-45, 3, -88)];
  for (let i = 0; i < 60000; i++) {
    if (i % 1200 === 0) p.spawn(drops[(i / 1200) % drops.length]);
    if (rnd() < 0.02) { const a = rnd() * 6.283; x = Math.sin(a); z = Math.cos(a); }
    const jump = rnd() < 0.03, crouch = rnd() < 0.012;
    if (jump) jumpHeld = true; else if (rnd() < 0.03) jumpHeld = false;
    if (crouch) crouchHeld = true; else if (rnd() < 0.03) crouchHeld = false;
    g.step({ x, z, jump, jumpHeld, crouch, crouchHeld, dive: rnd() < 0.01, lasso: rnd() < 0.05 });
    g.events.length = 0;
    seen.add(p.state);
    air = p.grounded || p.state === 'ledge' ? 0 : air + 1;
    if (!Number.isFinite(p.pos.length()) || p.vel.length() > 60) throw new Error(`bad state at ${i}`);
    if (air > 900) throw new Error(`stuck in ${p.state} at ${p.pos.toArray()} (${i})`);
  }
  expect([...seen].sort()).toEqual(['air', 'belly', 'crouch', 'dive', 'ledge', 'mantle', 'pound', 'poundLand', 'poundStart', 'run', 'skid', 'slide', 'steep', 'swing', 'wall']);
});

it('the lasso trail can be finished from the plaza to the high deck', () => {
  const bot = new Bot();
  bot.lassoTrail();
  expect(bot.p.pos.y).toBeCloseTo(10, 1);
  expect(bot.log.filter((l) => l.includes('lasso')).length).toBe(10);
});
