import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { LISTED } from '../src/ui/sounds';

it('the sound menu lists every sound in the game', () => {
  // Three pairs share one sound, so one of each is enough.
  const twins = ['win', 'reveal', 'bossStun'], all = [...readFileSync('src/audio.ts', 'utf8').matchAll(/case '(\w+)'/g)].map((m) => m[1]).filter((n) => !twins.includes(n));
  expect([...LISTED].sort()).toEqual([...new Set(all)].sort());
});
