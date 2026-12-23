import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { segmentDistance } from '../src/sim/laser';
import { Bot } from './bot';

/** `BAKE=1 npx vitest run tests/courses` re-records the pace ghosts after a course changes. */
const file = 'src/sim/ghosts.json', bake = !!process.env.BAKE;
const ghosts = bake ? {} : JSON.parse(readFileSync(file, 'utf8'));

const all = new Map<string, number>();

describe.each([[1], [2], [3], [4]])('course %i', (i) => {
  it('can be finished without a fall, leaning on its signature moves', () => {
    const b = new Bot(), c = b.g.level.courses[i];
    b.g.toStart(i);
    c.route!(b);
    expect(b.g.finished!.falls).toBe(0);
    for (const k of i < 4 ? ['lasso', 'glide', 'grind'] : ['wallrun', 'roll', 'bounce', 'fling']) expect(b.log.filter((l) => l.split(/[ :]/)[1] === k).length, k).toBeGreaterThanOrEqual(i < 4 ? 5 : 3);
    for (const [k, v] of b.moves) all.set(k, (all.get(k) ?? 0) + v);
    if (bake) {
      const f = b.g.finished!, q = f.track.map((v) => Math.round(v * 100));
      ghosts[c.id] = { time: f.time, splits: f.splits, track: q.map((v, k) => v - (q[k - 4] ?? 0)) };
      writeFileSync(file, JSON.stringify(ghosts));
    }
    expect(ghosts[c.id].time, 'pace ghost is stale: re-bake').toBeCloseTo(b.g.finished!.time, 5);
    // Gold should be beatable: the bot plays safe, and still makes it.
    expect(b.g.finished!.time).toBeLessThan(c.medals![0]);
  });
});
it('between them the courses use every move', () => {
  for (const m of ['Jump', 'Double jump', 'Triple jump', 'Long jump', 'Backflip', 'Side flip', 'Wall jump', 'Dive', 'Rollout', 'Ground pound', 'Pound jump', 'Spring', 'Swing jump', 'Glide', 'Rail jump', 'Rail grind', 'slide', 'mantle', 'skid']) expect(all.get(m) ?? 0, m).toBeGreaterThan(0);
});
it('a beam sends you back to the last ring, not further', () => {
  const b = new Bot(), c = b.g.level.courses[2];
  b.g.toStart(2);
  const at = c.gates[3].pos.clone(); at.y -= 1.9;
  b.g.running = true; b.g.gate = 4;
  b.p.spawn(at); b.wait(0.2);
  const l = b.g.level.lasers.reduce((m, q) => (q.on && q.a.distanceTo(at) < m.a.distanceTo(at) ? q : m), { a: at.clone().setY(1e4), b: at } as typeof b.g.level.lasers[0]);
  // Stand in the first door of the wave and wait for it to close.
  const n = l.a.clone().lerp(l.b, 0.5);
  b.p.spawn(n.setY(at.y));
  for (let i = 0; i < 400 && !b.g.falls; i++) b.tick({});
  b.wait(0.3);
  expect(b.g.falls).toBe(1);
  expect(b.g.running).toBe(true);
  expect(b.p.pos.distanceTo(at)).toBeLessThan(0.01);
});
it('every ring is always safe to stand on', () => {
  const { g } = new Bot();
  for (const c of g.level.courses.slice(1)) for (const [i, r] of c.gates.entries()) {
    const lo = r.pos.clone().setY(r.pos.y - 1.5), hi = r.pos.clone().setY(r.pos.y - 0.3);
    for (const l of g.level.lasers) for (let t = 0; t < (l.move ? 4 : 0.1); t += 0.05) {
      l.move?.(t, l);
      expect(segmentDistance(lo, hi, l.a, l.b), `${c.name} ring ${i}`).toBeGreaterThan(1.5);
    }
    const floor = g.world.raycast(hi, new Vector3(0, -1, 0), 3);
    expect(floor!.point.y).toBeCloseTo(r.pos.y - 1.9, 2);
  }
});
it.each([1, 2, 3, 4])('course %i survives random play from every ring', (i) => {
  const { g, p } = new Bot(), gates = g.level.courses[i].gates;
  let s = 7 + i; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  let x = 0, z = 0, jumpHeld = false, crouchHeld = false, still = 0;
  g.toStart(i);
  for (let n = 0; n < gates.length * 1800; n++) {
    if (n % 1800 === 0) {
      const k = Math.min(gates.length - 2, n / 1800);
      g.running = true; g.gate = k + 1; g.respawn();
    }
    // Mostly push toward the next ring, so the obstacles actually get met.
    const t = gates[g.gate].pos;
    if (rnd() < 0.03) { const a = rnd() < 0.7 ? Math.atan2(t.x - p.pos.x, t.z - p.pos.z) + (rnd() - 0.5) : rnd() * 6.283; x = Math.sin(a); z = Math.cos(a); }
    const jump = rnd() < 0.03, crouch = rnd() < 0.008;
    if (jump) jumpHeld = true; else if (rnd() < 0.02) jumpHeld = false;
    if (crouch) crouchHeld = true; else if (rnd() < 0.05) crouchHeld = false;
    const before = g.respawns;
    g.step({ x, z, jump, jumpHeld, crouch, crouchHeld, dive: rnd() < 0.006, lasso: rnd() < 0.05 });
    g.events.length = 0;
    if (!Number.isFinite(p.pos.length()) || p.vel.length() > 60) throw new Error(`bad state at ${n}`);
    still = p.grounded || ['ledge', 'grind', 'glide', 'swing'].includes(p.state) || g.respawns !== before || n % 1800 === 0 ? 0 : still + 1;
    if (still > 900) throw new Error(`stuck in ${p.state} at ${p.pos.toArray()} (${n})`);
  }
  expect(g.respawns).toBeGreaterThan(3);
});
