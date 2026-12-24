import { BoxGeometry, Vector3 } from 'three';
import type { Hat } from '../adventure';
import { Rail } from '../rail';
import { type HubKit, type Skin, V } from './kit';

const TICK = 1 / 120;

/** A downhill race against a tumbleweed that has done this before. */
export interface Race {
  id: string; name: string; hint: string; solve: string;
  /** The middle of the road, start to finish, and half its width. */
  way: Vector3[]; half: number;
  /** Seconds the rival takes. */
  time: number;
  /** Stretches of road in metres, and how high their curbs are. Anything left out is a hole. */
  runs?: [from: number, to: number, curb: number][];
  /** Rocks to steer round (metres along, metres right), and hot wires to hop. */
  posts?: [number, number][]; wires?: number[];
  road: Skin; deck: Skin; legs: Skin;
  /** How far down the supports go, or null for none there. */
  foot: (x: number, z: number) => number | null;
  /** Where the pads at the finish send you: home, how high, how long. */
  home: [Vector3, number, number]; again: [number, number, Vector3?];
}
/** Handy for tests and drawings: where things are along a race. */
export interface Track { hat: Hat; way: Rail; at: (s: number, side?: number, up?: number) => Vector3; start: Vector3; button: Vector3; end: Vector3; heading: number }

export function tumble(k: HubKit, o: Race): Track {
  const way = new Rail(o.way), L = way.length, p = V(0, 0, 0), t = V(0, 0, 0), { half } = o;
  const at = (s: number, side = 0, up = 0) => { way.at(Math.max(0, Math.min(L, s)), p, t); const l = Math.hypot(t.x, t.z) || 1; return V(p.x - (t.z / l) * side, p.y + up, p.z + (t.x / l) * side); };
  const dir = (s: number) => { way.at(Math.max(0, Math.min(L, s)), p, t); return Math.atan2(t.x, t.z); };
  const runs = o.runs ?? [[0, L, 0.9]], h = dir(0), S = k.frame(o.way[0].x, o.way[0].y, o.way[0].z, h), end = o.way[o.way.length - 1], E = k.frame(end.x, end.y, end.z, dir(L));
  k.paint(o.road);
  for (const [a, b, curb] of runs) { const e = Math.min(b, L), n = Math.max(2, Math.ceil((e - a) / 3)); k.road(Array.from({ length: n + 1 }, (_, i) => at(a + ((e - a) * i) / n)), half, 1.4, curb); }
  k.paint(o.deck);
  S.block(-15, 0.3, -half - 2, half + 2, -1.8, 0); E.block(-0.3, 17, -half - 2, half + 2, -1.8, 0);
  k.paint(o.legs);
  for (const [f, q] of [[-7, S], [8, E]] as const) { const c = q.P(f), y = o.foot(c.x, c.z); if (y !== null) k.pillar(c.x, c.y - 1.7, c.z, 2.2, c.y - 1.7 - y, 12); }
  for (let s = 12; s < L - 6; s += 19) { const c = at(s), y = o.foot(c.x, c.z); if (y !== null && c.y - y > 3 && runs.some(([a, b]) => s > a + 2 && s < b - 2)) k.pillar(c.x, c.y - 1.2, c.z, 0.9, c.y - 1.2 - y, 9); }
  for (const [s, side] of o.posts ?? []) { const c = at(s, side); k.pillar(c.x, c.y + 1.9, c.z, 0.7, 3.4, 10); }
  // Striped floor before anything you have to jump.
  for (const s of [...(o.wires ?? []), ...runs.slice(0, -1).map(([, b]) => b)]) { const n = k.prop('hazard', V(0, 0, 0), half); n.path = [0, 1, 2, 3].map((i) => at(s - 6 + i * 1.95)); }
  for (const s of o.wires ?? []) k.laser(at(s, -half - 0.4, 0.55), at(s, half + 0.4, 0.55));

  // How it's done, ahead of the button and square on to whoever is standing on it.
  { const at = S.P(-1.6, -half - 1.2), b = S.P(-5); k.prop('teach', at, 0.85, Math.atan2(b.x - at.x, b.z - at.z)).a = 4; }

  const button = S.P(-5), start = S.P(-8), red = k.prop('bigred', button, 1, h), gate = k.prop('startgate', S.P(0), half, h), rival = k.prop('tumbler', at(3, half * 0.5), 1, h);
  k.prop('finish', at(L), half, dir(L)); const marks = k.prop('chevrons', V(0, 0, 0), half); marks.path = [];
  for (let s = 14; s < L - 8; s += 12) if (runs.some(([a, b]) => s > a + 3 && s < b - 3)) marks.path.push(at(s, 0, 0.05), at(s + 1.2, 0, 0.05));
  const hat = k.hat({ id: o.id, name: o.name, hint: o.hint, solve: o.solve }, E.P(9, 0, 1.3), start); k.jar(hat, 1);
  const bar = k.mover(new BoxGeometry(half * 2 + 1, 7, 0.4).rotateY(h), (_, b) => { b.pos.copy(S.P(0.1, 0, 3.4)); }, 'none');
  k.launcher(E.P(13.5, half - 0.6), o.again[2] ?? S.P(-11), o.again[0], o.again[1], h); k.launcher(E.P(13.5, 0.6 - half), o.home[0], o.home[1], o.home[2], 0);

  let st: 'idle' | 'count' | 'go' | 'over' = 'idle', c = 0, u = 0, falls = 0, stray = 0, s = 3;
  /** The rival gets going quickly, then holds a steady pace. */
  const pace = (x: number) => 3 + (L - 3) * ((x < 0.14 ? (x * x) / 0.28 : x - 0.07) / 0.93);
  k.scripts.push((a) => {
    const q = a.p.pos, got = a.has(hat), away = q.distanceTo(start), idle = () => { st = 'idle'; if (a.clock?.stays) a.clock = null; };
    if (st === 'idle') {
      c = 0; s = 3; u = 0;
      if (a.p.grounded && Math.hypot(q.x - button.x, q.z - button.z) < 1.25 && Math.abs(q.y - button.y) < 0.8) { st = 'count'; a.say('pop', button); a.say('tick', button, 2); }
    } else if (st === 'count') {
      const was = Math.floor(c / 0.6); c += TICK; const n = Math.floor(c / 0.6);
      if (away > 26) idle(); else if (n > 2) { st = 'go'; c = 0; u = 0; stray = 0; falls = a.respawns; a.clock = { left: o.time, total: o.time, stays: true }; a.say('start', button); } else if (n !== was) a.say('tick', button, 2);
    } else if (st === 'go') {
      c += TICK; s = pace(Math.min(1, c / o.time));
      // How far you've honestly come: along the road, and never more than a stride at a time.
      for (let i = 0; i < 12; i++) { way.at(Math.min(L, u + 0.5), p, t); if ((q.x - p.x) * t.x + (q.z - p.z) * t.z < 0) break; if (Math.hypot(q.x - p.x, q.z - p.z) > half + 2.5 || Math.abs(q.y - p.y) > 9) break; u += 0.5; if (u >= L) break; }
      a.p.safe.copy(start);
      way.at(Math.min(L, u), p, t); stray = Math.hypot(q.x - p.x, q.z - p.z) > half + 6 ? stray + TICK : 0;
      if (a.respawns !== falls || stray > 2.5) { const down = a.respawns === falls && q.y < p.y - 8; if (a.respawns !== falls) a.p.facing = h; idle(); if (down) { a.p.facing = h; a.respawn(); } }
      else if (u >= L - 0.6) { st = 'over'; a.clock = null; if (!got) a.earn(hat, 1); a.say('bell', q); }
      else if (c >= o.time) { st = 'over'; a.clock = null; a.say('warn', q); }
    } else {
      c += TICK; s = pace(Math.min(1, c / o.time));
      if (away < 9) idle();
    }
    bar.off = st === 'go' || st === 'over' || got && st !== 'count';
    red.a += ((st === 'idle' ? 0 : 1) - red.a) * 0.2; gate.a += ((bar.off ? 1 : 0) - gate.a) * 0.12; gate.b = st === 'count' ? 1 + Math.floor(c / 0.6) : st === 'go' && c < 1.2 ? 4 : 0;
    // Bowling along, wandering from side to side, over the holes without a thought.
    const home = s >= L - 0.5, hole = runs.findIndex(([, b], i) => i + 1 < runs.length && s > b - 1 && s < runs[i + 1][0] + 1), k1 = hole >= 0 ? (s - runs[hole][1] + 1) / (runs[hole + 1][0] - runs[hole][1] + 2) : 0;
    const wide = half * 0.5 * Math.cos(s * 0.07) + (o.posts ?? []).reduce((v, [d, side]) => v - Math.sign(side || 1) * Math.max(0, 1 - Math.abs(s - d) / 9) * half * 0.5, 0);
    rival.pos.copy(home ? E.P(4 + Math.min(4, (c - o.time) * 5), half * 0.6) : at(s, Math.max(1 - half, Math.min(half - 1, wide))));
    rival.pos.y += st === 'go' || st === 'over' && !home ? Math.abs(Math.sin(s * 0.28)) * 0.5 + Math.sin(Math.max(0, k1) * Math.PI) * 2.2 : st === 'count' ? Math.abs(Math.sin(c * 11)) * 0.18 : home ? Math.abs(Math.sin(c * 6)) * 0.7 : 0;
    rival.a = s; rival.b = home ? 2 : st === 'count' ? 1 : 0; rival.yaw = home ? E.h : dir(s); if (Math.abs(rival.yaw - rival.prevYaw) > Math.PI) rival.prevYaw = rival.yaw;
  });
  return { hat, way, at, start, button, end, heading: h };
}
