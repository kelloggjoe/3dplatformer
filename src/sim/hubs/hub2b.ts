import { BoxGeometry } from 'three';
import { EAST, type HubKit, NORTH, SOUTH, V, WEST } from './kit';

const TICK = 1 / 120, mod = (x: number, n: number) => ((x % n) + n) % n;
/** The water, and the stone the old harbour is built from. */
export const SEA = -16, QUAY = -11;
/** Warehouses and stacks on the quay: x0, z0, x1, z1, top. */
export const SHEDS: [number, number, number, number, number, 'flats' | 'cargo'][] = [
  [-62, 100, -34, 112, -5, 'flats'], [-26, 101, -2, 110, -6.4, 'flats'], [53, 30, 62, 46, 1.5, 'flats'], [-62, -18, -54, 0, -4, 'flats'], [53, -24, 62, -6, -3, 'flats'], [-24, -60, -8, -57, -5, 'flats'],
  [34, 58, 40, 60.6, -8.4, 'cargo'], [41, 57.4, 47, 60, -8.4, 'cargo'], [37, 58, 43, 60.6, -5.8, 'cargo'], [-26, 70, -23.4, 76, -8.4, 'cargo'], [-60, 44, -54, 46.6, -8.4, 'cargo'], [50, 0, 56, 2.6, -8.4, 'cargo'], [50, 3, 56, 5.6, -8.4, 'cargo'], [52, 0.8, 58, 3.4, -5.8, 'cargo'], [22, -34, 28, -31.4, -8.4, 'cargo'],
];
/** The storm drain: middle, half width, mouth and far end; and its alcoves (z, side). */
export const DRAIN = { x: -8, half: 2.5, mouth: 52, end: -14, gap: 5.6, speed: 15 }, ALCOVES: [number, number][] = [[42, 1], [30, -1], [18, 1], [6, -1], [-6, 1]];
export const surge = (t: number, i: number) => DRAIN.end - 6 + mod(t * DRAIN.speed + i * DRAIN.speed * DRAIN.gap, DRAIN.speed * DRAIN.gap * 2);
/** Stop Signal: seconds of green, then red. */
export const GREENS = [2.1, 1.5, 1.1, 1.8, 0.9, 1.4], RED = 1.3, YARD = { x0: 52, x1: 4, z: -47, half: 4 };
export const SKIFFS: [number, number][] = [[14, 77], [20.4, 81], [27, 78], [32.6, 82.6], [36, 88.6], [42.4, 91]];
export const PILE = V(46.4, -12.4, 86);
export const BELLS = [0, 1, 2, 3].map((i) => V(-52 + Math.sin(-0.9 + i * 0.6) * 9, QUAY, 26 - Math.cos(-0.9 + i * 0.6) * 9)), KEEPER = V(-52, QUAY, 26);

/** What stands about on the quay: lamps (x, z, which way they lean), and barrels by the three. */
export const POSTS = [[-60, 12, 0], [-60, 38, 0], [-60, 70, 0], [-44, -6, 3.14], [-6, 66, 0], [6, 88, 3.14], [30, 56, 1.57], [58, 66, 3.14], [60, 20, 3.14], [60, -32, 3.14], [36, -30, 1.57], [0, -30, -1.57], [-20, -44, 0], [-34, 58, 0], [-13, 55, 0]], BARRELS = [[-59, 57], [-37, 56], [-1.6, 98], [24, 54], [58.6, 52], [59, -20], [38, -57], [-22, -30], [-41, 14], [-34.6, -12], [34, 28]];
export const BOLLARDS: [number, number][] = []; for (let z = -12; z < 98; z += 11) BOLLARDS.push([-61, z]); for (let z = -55; z < 98; z += 11) BOLLARDS.push([61, z]); for (let x = -18; x < 60; x += 11) BOLLARDS.push([x, -59]); for (let x = 14; x < 56; x += 10) BOLLARDS.push([x, 69.2], [x, 101]); for (const z of [73, 83, 93]) BOLLARDS.push([9.2, z]);

/** Down on the dockside: the ground under Sunport, five more hats, and the ways back up. */
export function docks(k: HubKit) {
  const { box, launcher } = k, D = DRAIN;

  // ───────────── The ground ─────────────
  k.paint('quay');
  box(-62, SEA - 4, -18, -32, QUAY, 52); box(-62, SEA - 4, 52, 10, QUAY, 112); box(10, SEA - 4, 52, 56, QUAY, 70); box(56, SEA - 4, 52, 62, QUAY, 104); box(10, SEA - 4, 100, 56, QUAY, 104);
  box(32, SEA - 4, -60, 62, QUAY, 52); box(-24, SEA - 4, -60, 32, QUAY, -26); box(-32, SEA - 4, -26, 32, QUAY, 52);
  // What the plaza stands on, with the drain running in under it.
  k.paint('flats');
  const lo = QUAY, hi = -4, L = D.x - D.half, R = D.x + D.half;
  box(-32, lo, D.end, L - 3.4, hi, 39); box(-40, lo, 39, L - 3.4, hi, D.mouth); box(R + 3.4, lo, D.end, 32, hi, 39); box(R + 3.4, lo, 39, 40, hi, D.mouth); box(39.9, lo, 29, 47.8, hi, 52); box(32, lo, 14, 38, hi, 26);
  box(-32, lo, -26, -14, hi, D.end); box(-2, lo, -26, 32, hi, D.end); box(-14, lo, -26, -2, hi, -23);
  k.paint('quay'); box(L - 3.4, -6, D.end, R + 3.4, hi, D.mouth); box(-14, -6, -23, -2, hi, D.end); box(-14, lo, D.end - 0.8, L, hi, D.end); box(R, lo, D.end - 0.8, -2, hi, D.end);
  // Stone inside as well as out: the room at the end, and the backs of the alcoves.
  box(-14.1, lo, -23, -13.8, -6, D.end); box(-2.2, lo, -23, -1.9, -6, D.end); box(-14, lo, -23.1, -2, -6, -22.8); box(L - 3.6, lo, D.end, L - 3.3, -6, D.mouth); box(R + 3.3, lo, D.end, R + 3.6, -6, D.mouth);
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? R : L - 3.4, x1 = x0 + 3.4; let z = D.end;
    for (const [a] of ALCOVES.filter((q) => q[1] === s).sort((m, n) => m[0] - n[0])) { box(x0, lo, z, x1, -6, a - 1.7); z = a + 1.7; }
    box(x0, lo, z, x1, -6, D.mouth);
  }
  box(30, lo, -23, 48, hi, 14.1); k.paint('quay'); box(-44, lo, -27, -36, hi, -17); box(-6.5, lo, -38, 6.5, hi, -28);
  for (const [x0, z0, x1, z1, top, skin] of SHEDS) { k.paint(skin); box(x0, lo - 0.2, z0, x1, top, z1); }
  k.paint('clear');
  for (const [x, z] of POSTS) box(x - 0.2, lo, z - 0.2, x + 0.2, lo + 6.3, z + 0.2);
  for (const [x, z] of BARRELS) box(x - 0.5, lo, z - 0.5, x + 1.6, lo + 1.2, z + 1.6);
  for (const [x, z] of BOLLARDS) box(x - 0.45, lo, z - 0.45, x + 0.45, lo + 0.95, z + 0.45);
  // A ramp down from the old town, as wide as a wagon.
  k.paint('deck'); k.profile([[0, 0], [24, lo]], lo - 0.5, -3.5, 4, (d, y, s) => V(s, y, 52 + d));

  // ───────────── Somebody shady ─────────────
  // The slot between the back wall of the old town and a container that never got collected.
  k.paint('cargo'); box(-15.4, lo - 0.2, -33.4, -8.8, lo + 2.6, -30.8); box(-17, lo - 0.2, -30.4, -14.8, lo + 1.3, -28.2);
  k.stranger(V(-9.4, lo, -28.4), EAST, 'North quay, in the slot between the old town wall and a stack of containers.');

  // ───────────── Ways up ─────────────
  launcher(V(-36, lo, 20), V(-26, 0.2, 22), 5, 1.8, EAST); launcher(V(51.5, lo, 11), V(42, 0.2, 10), 5, 1.9, WEST); launcher(V(12, lo, -31), V(12, 0.2, -21), 5, 1.8, SOUTH); launcher(V(-42, lo, 58), V(-39, 0.2, 48), 5, 2, NORTH);

  // ───────────── Man Overboard ─────────────
  {
    k.paint('cargo');
    const wetFeet = new Set<number>();
    for (const [i, [x, z]] of SKIFFS.entries()) {
      let wet = 0; const prop = k.prop('skiff', V(x, SEA, z), 1, i * 1.3);
      const m = k.mover(new BoxGeometry(3.3, 1, 3.3).translate(0, -0.5, 0), (t, b) => { b.pos.set(x + Math.sin(t * 0.7 + i * 2) * 0.5, SEA + 2.6 + Math.sin(t * 1.3 + i) * 0.14 - wet, z); prop.pos.copy(b.pos); }, 'none');
      let on = false;
      k.scripts.push((a) => {
        const now = a.p.grounded && a.p.ground === m; if (now && !on) { a.say('splash', m.pos, 0.4); wetFeet.add(i); } on = now;
        // Every one of them leaks.
        wet = Math.max(0, Math.min(3.4, wet + (now ? 1.7 : -1.1) * TICK));
      });
    }
    k.paint('quay'); k.pillar(PILE.x, PILE.y, PILE.z, 2.6, 8, 12);
    const hat = k.hat({ id: 'skiffs', name: 'Man Overboard', hint: 'In the old basin on the south dock, every boat has a hole in it.', solve: 'Take the ramp behind the start down to the docks. Hop from boat to boat to the post in the middle: each one starts to sink the moment you land, so never stop.' },
      PILE.clone().add(V(0, 1.3, 0)), V(8, lo, 74));
    k.jar(hat, 4); k.scripts.push((a) => { if (a.p.grounded && a.p.pos.y > lo - 0.5) wetFeet.clear(); a.earn(hat, wetFeet.size); });
    launcher(PILE.clone().add(V(1.5, 0, 0)), V(6.4, lo + 0.2, 76), 6, 2, NORTH);
  }

  // ───────────── Stop Signal ─────────────
  {
    const { x0, x1, z, half } = YARD;
    k.paint('cargo'); for (let x = x1 - 2; x < x0 - 6; x += 8) for (const s of [-1, 1]) box(x, lo, s > 0 ? z + half : z - half - 2.6, x + 7.7, lo + 6.4, s > 0 ? z + half + 2.6 : z - half);
    box(x1 - 4.6, lo, z - half - 2.6, x1 - 2, lo + 6.4, z + half + 2.6);
    // Things to go round.
    for (const [x, s] of [[40, -2], [31, 1.9], [21, -1.6], [13, 2]]) box(x - 1.2, lo, z + s - 1.8, x + 1.2, lo + 3, z + s + 1.8);
    const eye = k.prop('signal', V(x1 - 1.6, lo, z), 1, EAST), line = k.prop('chalk', V(x0 - 5, lo, z), half);
    const hat = k.hat({ id: 'signal', name: 'Stop Signal', hint: 'North of the plaza, down in the freight yard, a signal is watching the track. It does not like trespassers.', solve: 'Walk up the track towards the signal while it is green. When it turns amber, stop. If it sees you move on red you go back to the line.' },
      V(x1 + 1.4, lo + 1.2, z), V(x0, lo, z));
    // Over the line at the far end and all the way along: three marks to pass. Over the top doesn't count.
    k.jar(hat, 3); let marks = 0;
    let t = 0, i = 0, live = false;
    k.scripts.push((a) => {
      const p = a.p.pos, inside = p.x < x0 - 5 && p.x > x1 - 2 && Math.abs(p.z - z) < half + 0.3 && p.y < lo + 6;
      line.a = inside ? 1 : 0;
      if (a.has(hat)) { eye.a = 0; return; }
      if (inside && !live && p.x > x0 - 10) { live = true; t = 0; i = 0; } else if (!inside && live) live = false;
      if (!live) marks = 0; else if (marks < 3 && p.x < [36, 23, 10][marks]) marks++;
      a.earn(hat, marks);
      t += TICK; const g = GREENS[i % GREENS.length];
      if (t > g + 0.5 + RED) { t = 0; i++; if (live) a.say('tick', eye.pos, 0); }
      const was = eye.a; eye.a = t < g ? 0 : t < g + 0.5 ? 1 : 2;
      if (live && eye.a !== was && eye.a) a.say('tick', eye.pos, eye.a);
      if (inside && t > g + 0.62 && Math.hypot(a.p.vel.x, a.p.vel.z) > 1.4) { a.p.safe.set(x0 - 2.5, lo, z); a.p.facing = WEST; a.zap(); live = false; }
    });
    launcher(V(x1 - 0.4, lo, z + 2.6), V(0, 0.2, -33), 8, 2, SOUTH);
  }

  // ───────────── Harbour Bells ─────────────
  {
    const tune = [0, 2, 1, 3, 2, 0], props = BELLS.map((b, i) => { const q = k.prop('bellbuoy', b, 1); q.c = i; return q; });
    const hat = k.hat({ id: 'bells', name: 'Harbour Bells', hint: 'Four bells stand on the west dock, in a ring round a stone. They play when somebody thumps the stone.', solve: 'Ground pound the stone in the middle and watch which bells light up. Ground pound them in the same order: three notes, then four, then six.', shown: false },
      KEEPER.clone().add(V(0, 1.6, 0)), KEEPER.clone().add(V(0, 0, 6)));
    const LENS = [3, 4, 6], REST = -9; let round = 0, at = -1, play = REST;
    const ring = (a: Parameters<Parameters<typeof k.scripts.push>[0]>[0], i: number) => { props[i].a = 1; a.say('note', BELLS[i], i); };
    const start = k.stake(KEEPER, () => { play = 0; at = -1; }, true, 'podium');
    BELLS.forEach((b, i) => k.stake(b, (a) => {
      ring(a, i);
      if (at < 0 || play !== REST) return;
      if (i !== tune[at]) { at = -1; play = -1.4; a.say('bonk', b); return; }
      if (++at < LENS[round]) return;
      at = -1; if (++round < LENS.length) play = -0.9; else a.reveal(hat);
    }, true, 'blank'));
    const bells = k.stakes.slice(-4);
    k.scripts.push((a) => {
      const done = a.has(hat) || hat.shown;
      for (const s of bells) s.down = false;
      props.forEach((q) => { q.a = Math.max(0, q.a - TICK * 1.6); q.b = at >= 0 ? 1 : 0; });
      if (done) { play = REST; at = -1; round = 3; start.down = true; return; }
      if (play !== REST) {
        const was = Math.floor(play / 0.62); play += TICK; if (play < 0 && play + TICK >= 0) play = 0; const n = Math.floor(play / 0.62);
        if (play >= 0 && (n !== was || play <= TICK) && n < LENS[round]) ring(a, tune[n]);
        if (n >= LENS[round]) { play = REST; at = 0; }
      }
      start.down = play !== REST || at >= 0;
      // Walked off: it goes back to waiting.
      if (at >= 0 && a.p.pos.distanceTo(KEEPER) > 26) { at = -1; round = 0; }
    });
  }

  // ───────────── The Crane ─────────────
  {
    const T = 8.4, lift = (t: number) => { const u = mod(t, T) / T, e = (v: number) => v * v * (3 - 2 * v); return u < 0.32 ? e(u / 0.32) : u < 0.5 ? 1 : u < 0.82 ? 1 - e((u - 0.5) / 0.32) : 0; };
    const X = [-28.5, -35.7, -42.9], Y = [lo + 1.6, lo + 9, lo + 16.4, lo + 23.8];
    X.forEach((x, i) => {
      const load = k.prop('load', V(x, 0, 0), 1); load.b = Y[3] + 7;
      k.mover(new BoxGeometry(5.4, 2.6, 4.4).translate(0, -1.3, 0), (t, b) => { const s = lift(t + (i % 2) * T / 2); b.pos.set(x, Y[i] + s * (Y[i + 1] - Y[i] - (i < 2 ? 0 : 0.2)), i % 2 ? 78 + s * 10 : 88 - s * 10); load.pos.copy(b.pos); }, 'box');
    });
    k.paint('cargo'); box(-53, Y[3] - 1, 75, -46.4, Y[3], 82);
    // Its feet, and the cab at the top.
    for (const [x, z] of [[-52.4, 71.4], [-52.4, 94], [-23.4, 94]]) box(x - 0.8, lo, z - 0.8, x + 0.8, Y[3] + 6, z + 0.8);
    box(-52.4, lo, 75.4, -51, Y[3] - 1, 76.8);
    k.prop('gantry', V(-38, Y[3] + 6, 83), 1);
    k.hat({ id: 'crane', name: 'Heavy Lifting', hint: 'The dock crane on the south side never stops loading. The view from its cab must be something.', solve: 'Climb onto the first container when it touches the ground, ride it up, and step across to the next when the two are level. Three lifts to the top.' },
      V(-50.6, Y[3] + 1.3, 78.6), V(-28.5, lo, 95));
    launcher(V(-47.6, Y[3], 80.6), V(-13, 0.2, 47), 27, 3.4, NORTH);
  }

  // ───────────── Storm Drain (secret) ─────────────
  {
    const hat = k.hat({ id: 'drain', name: 'Storm Drain', secret: true, hint: 'Behind the ramp to the docks there is a hole under the plaza. Every so often, it roars.', solve: 'Walk into the drain at the bottom of the plaza wall. A surge comes down it every few seconds: run between surges and stand in the alcoves on either side to let them pass.' },
      V(D.x, lo + 1.2, D.end - 5), V(D.x, lo, D.mouth + 4));
    const waves = [0, 1].map((i) => k.prop('surge', V(D.x, lo, surge(0, i)), D.half));
    k.scripts.push((a) => {
      const p = a.p.pos, inside = Math.abs(p.x - D.x) < D.half + 0.05 && p.y < -5.8 && p.y > lo - 1;
      waves.forEach((w, i) => {
        const z = surge(a.time, i); w.pos.z = z; w.prev.z = Math.min(w.prev.z, z); w.on = z > D.end + 0.5 && z < D.mouth - 1;
        if (!w.on || !inside || Math.abs(p.z - z) > 1.5) return;
        // On the way out it's a free ride.
        if (a.has(hat)) { a.p.knock(0, 21, 5); a.say('splash', p); } else if (a.p.state !== 'ledge') { a.p.safe.set(D.x, lo, D.mouth + 3); a.p.facing = Math.PI; a.say('splash', p); a.zap(); }
      });
    });
  }
}
