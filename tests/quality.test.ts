import { describe, expect, it } from 'vitest';
import { LEVELS, Pace, sharpness } from '../src/quality';
/** Runs a machine whose frame time depends on the level, and says where it ends up. */
const run = (ms: (level: number) => number, secs = 60, p = new Pace()) => { for (let t = 0; t < secs;) { const s = ms(p.level) / 1000; t += s; p.feed(s); } return p.level; };
describe('settling on how much to draw', () => {
  it('leaves a fast machine alone', () => expect(run(() => 16.7)).toBe(1));
  it('steps down only as far as it has to', () => expect(run((l) => [40, 24, 17, 14, 12, 11][l])).toBe(2));
  it('helps the very slowest, and quickly', () => expect(run((l) => [900, 500, 300, 180, 90, 50][l], 12)).toBe(5));
  it('puts the picture back when drawing less changes nothing', () => expect(run(() => 33.3)).toBe(1));
  it('ignores the odd hitch, and time away', () => { const p = new Pace(); for (let i = 0; i < 2000; i++) p.feed(i % 40 === 0 ? 0.12 : i % 333 === 0 ? 20 : 0.0165); expect(p.level).toBe(1); });
  it('starts near where it ended, and shrugs off a bad save', () => { expect(new Pace(4).level).toBe(3); for (const b of [NaN, -3, undefined]) expect(new Pace(b).level).toBe(1); expect(new Pace(99).level).toBe(5); });
  it('never sharpens past the screen', () => { for (const q of LEVELS) expect(sharpness(q, 800, 450, 1)).toBeLessThanOrEqual(1); expect(sharpness(LEVELS[1], 1920, 1080, 1)).toBe(1); expect(sharpness(LEVELS[4], 1920, 1080, 1)).toBeLessThan(0.5); });
});
