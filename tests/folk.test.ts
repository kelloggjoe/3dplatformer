import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { MEETINGS } from '../src/sim/antlers';
import { BUSY, HELLO, RIDDLES } from '../src/sim/heffer';
import { rules } from '../src/sim/adventure';
import { Rider } from './rider';

beforeEach(() => { rules.free = true; });
afterAll(() => { rules.free = true; });

/** Press jump until they've finished. */
const listen = (b: Rider) => { const heard: string[] = []; for (let n = 0; b.a.talk && n < 60; n++) { const l = b.a.talk.lines[b.a.talk.i]; if (!heard.includes(l.text)) heard.push(l.text); for (let i = 0; i < 30; i++) b.tick({}); b.tick({ jump: true }); } return heard; };
const visit = (b: Rider, p: { x: number; z: number }) => b.go(p.x, p.z, () => !!b.a.talk);

describe.each([0, 1, 2])('hub %i', (i) => {
  it('Alex Heffer has a riddle for every hat, and only for the ones you lack', () => {
    const b = new Rider(i), g = b.hub.guide, ids = b.hub.hats.map((h) => h.id);
    for (const id of ids) expect(RIDDLES[id], id).toBeTruthy();
    b.a.progress.hats.push(...ids.slice(0, ids.length - 2));
    visit(b, g.pos);
    const first = listen(b); expect(first.slice(0, -1)).toEqual(HELLO[i].map((l) => l.text));
    expect(first[0]).toContain('finishing my shitty game');
    const asked = [first.at(-1)];
    for (let n = 0; n < 2; n++) { const d = b.toward(g.pos.x, g.pos.z), p = b.p.pos; b.go(p.x - d.x * 20, p.z - d.z * 20, () => p.distanceTo(g.pos) > 5.4); visit(b, g.pos); const [work, clue, ...more] = listen(b); expect([work, more]).toEqual([BUSY[i]!.text, []]); asked.push(clue); }
    expect(new Set(asked)).toEqual(new Set(ids.slice(-2).map((id) => RIDDLES[id])));
    b.a.progress.hats.push(...ids.slice(-2));
    const d = b.toward(g.pos.x, g.pos.z), p = b.p.pos; b.go(p.x - d.x * 20, p.z - d.z * 20, () => p.distanceTo(g.pos) > 5.4); visit(b, g.pos);
    expect(listen(b).at(-1)).toContain('jingling');
  });

  it('Antlers Pearson can be walked up to, and gives his patch once', () => {
    const b = new Rider(i), s = b.hub.stranger, out = b.p.pos.clone();
    // From each side: at least one way in, and never stuck once there.
    let ways = 0;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2; out.set(s.pos.x + Math.sin(a) * 6, s.pos.y + 2.5, s.pos.z + Math.cos(a) * 6);
      if (b.a.world.raycast(out.clone().setY(out.y - 1), b.p.pos.clone().set(-Math.sin(a), 0, -Math.cos(a)), 4)) continue;
      b.p.spawn(out, 0); for (let n = 0; n < 200 && !b.a.talk; n++) b.tick(b.toward(s.pos.x, s.pos.z));
      if (b.a.talk) { ways++; listen(b); }
      expect(b.a.talk).toBeNull();
      b.p.spawn(b.hub.spawn, 0); b.wait(0.2);
    }
    expect(ways).toBeGreaterThan(0);
    expect(b.a.progress.met[i]).toBe(1);
  });
});

it('Antlers Pearson remembers you, whichever order you find him in', () => {
  const met = [0, 0, 0], got: number[] = [];
  for (const [n, i] of [2, 0, 1].entries()) {
    const b = new Rider(i, { met }); b.p.spawn(b.hub.stranger.pos.clone().add({ x: 0, y: 0.1, z: 1.2 } as never), 0);
    let gifts = 0; const say = b.a.say.bind(b.a); b.a.say = (...q) => { if (q[0] === 'pinned') gifts++; say(...q); }; for (let k = 0; k < 90 && !b.a.talk; k++) b.tick({});
    expect(b.a.talk?.lines).toBe(MEETINGS[n]);
    for (let k = 0; b.a.talk && k < 4000; k++) { b.tick(k % 50 ? {} : { jump: true }); }
    got.push(gifts);
  }
  expect(met).toEqual([2, 3, 1]);
  expect(got).toEqual([1, 1, 1]);
});
