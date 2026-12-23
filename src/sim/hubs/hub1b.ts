import { BoxGeometry, CylinderGeometry, TorusGeometry, Vector3 } from 'three';
import { clean } from '../builder';
import type { Body } from '../collision';
import { Rail } from '../rail';
import { aboard, CACTI, FLOOR, floor, height, PEN, POND, RING, rocks, WRECK } from './canyon';
import { tumble } from './tumble';
import { EAST, type HubKit, NORTH, V } from './kit';

const TICK = 1 / 120, UP = V(0, 1, 0), mod = (x: number, n: number) => ((x % n) + n) % n;
/** The boulder run: foot of the slope, its length, the top, and how wide. */
export const RUN = { x: 40, z: -122, len: 54, top: -5, half: 3.5 };
export const slope = (d: number) => FLOOR + (RUN.top - FLOOR) * Math.max(0, Math.min(1, (d - 6) / (RUN.len - 6)));
/** Low fences across it. */
export const FENCES = [43, 32, 21, 12];
export const HERD = 6, STRIDE = 9;
/** Seconds on one back before it bucks. */
export const PATIENCE = 1.3;
export const HOOPS: [number, number, number][] = [[71, 9, -65.4], [73, -0.5, -67.6], [71, -10, -70.6]];

/** Off the back of the hill and round and round to the canyon floor: a lap and a half, then a straight. */
export const DERBY: [number, number, number][] = [...Array.from({ length: 28 }, (_, i): [number, number, number] => { const a = (i / 27) * Math.PI * 3, k = i / 27; return [91 + 21 * Math.sin(a), 18 - 30.5 * k * (0.75 + 0.25 * k), -90 + 21 * Math.cos(a)]; }), [82, -14.2, -110.6], [75, -15, -110]];

/** Down in the canyon: the floor itself, five more hats, and the ways back up to town. */
export function canyon(k: HubKit, arena: Vector3) {
  const { box, launcher } = k;
  k.paint('clear');
  k.parts.push(floor(), ...rocks(arena).solid);
  for (const [x, y, z, s] of CACTI) k.pillar(x, y + 4.7 * s, z, 0.5 * s, 5 * s, 7);

  // ───────────── Ways up ─────────────
  launcher(V(0, FLOOR, 61), V(2, 0.2, 33), 9, 2.2, NORTH);
  launcher(V(-66, FLOOR, 14), V(-34, 0.2, 15), 9, 2.3, Math.PI / 2);
  launcher(V(35, FLOOR, -61), V(29, 0.2, -30), 9, 2.2, 0);
  // And down, for anyone who'd rather not just jump.
  launcher(V(25, 0, 41), V(20, height(20, 60) + 0.2, 60), 4, 1.8, 0);

  // ───────────── Stampede ─────────────
  {
    const c = RING, loop = new Rail(Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), r = 1 / Math.max(Math.abs(x) ** 4 + Math.abs(z) ** 4, 0.0001) ** 0.25; return V(c.x + x * r * 33, FLOOR, c.z + z * r * 14); }), true);
    const q = V(0, 0, 0), t = V(0, 0, 0), speed = 9.4;
    const at = (time: number, i: number) => mod(time * speed - i * STRIDE, loop.length);
    const backs: Body[] = [], beasts = Array.from({ length: HERD }, (_, i) => {
      const prop = k.prop('beast', V(c.x, FLOOR, c.z)); prop.a = i;
      // Flat enough on top to stand on.
      const m = k.mover(new BoxGeometry(2.7, 2.1, 5).translate(0, 1.05, 0), (time, b) => {
        loop.at(at(time, i), q, t);
        const yaw = Math.atan2(t.x, t.z);
        b.pos.copy(q); b.pos.y += Math.max(0, Math.sin(time * 9 + i * 1.7)) * 0.1;
        b.quat.setFromAxisAngle(UP, yaw);
        prop.pos.copy(b.pos); prop.yaw = yaw; if (Math.abs(prop.yaw - prop.prevYaw) > Math.PI) prop.prevYaw = prop.yaw;
      }, 'none');
      backs.push(m); return prop;
    });
    // A long ledge by the track to run along and step across from, at the height of their backs.
    k.paint('timber'); box(c.x - 16, FLOOR - 1, c.z - 19.4, c.x + 18, FLOOR + 2.1, c.z - 16.4); box(c.x + 18, FLOOR - 1, c.z - 19.4, c.x + 20.4, FLOOR + 1, c.z - 16.4);
    const hat = k.hat({ id: 'herd', name: 'Stampede', hint: 'Something heavy goes round and round under the south edge of town. The one in front is wearing a hat.', solve: 'Drop off the south edge. Wait on the long wooden ledge, step onto a passing back, then hop forward from one to the next until you reach the leader and jump for the hat. They only put up with you for a second or so before they buck, and the glass over the hat wants five different backs.' },
      V(c.x, FLOOR + 5.2, c.z), V(c.x, FLOOR, c.z - 22));
    k.jar(hat, 5); const rode = new Set<number>(); let sat = -1, sit = 0;
    k.scripts.push((a) => {
      const p = a.p;
      hat.pos.copy(beasts[0].pos).y += 4.9;
      if (p.grounded) { const i = backs.findIndex((m) => m === p.ground); if (i >= 0) rode.add(i); else rode.clear(); a.earn(hat, rode.size);
        // Nobody sits on them for long: a snort, a shake, and off you go.
        if (i !== sat) { sat = i; sit = 0; } else if (i >= 0) { const was = sit; sit += TICK; if (was < PATIENCE * 0.45 && sit >= PATIENCE * 0.45) a.say('strain', p.pos); if (sit > PATIENCE) { sit = 0; const f = beasts[i].yaw, s = i % 2 ? 1 : -1; p.knock(Math.cos(f) * 9 * s, -Math.sin(f) * 9 * s, 9); a.say('bonk', p.pos); } } }
      beasts.forEach((b, i) => { b.b = i === sat && p.grounded ? Math.max(0, sit / PATIENCE - 0.3) / 0.7 : 0; });
      if (!p.grounded || p.pos.y > FLOOR + 1) return;
      for (const b of beasts) {
        const f = V(Math.sin(b.yaw), 0, Math.cos(b.yaw)), x = p.pos.x - b.pos.x, z = p.pos.z - b.pos.z, d = x * f.x + z * f.z, s = x * f.z - z * f.x;
        // In the way.
        if (d > 0 && d < 4 && Math.abs(s) < 1.9) { p.knock(f.x * 9 + f.z * Math.sign(s || 1) * 7, f.z * 9 - f.x * Math.sign(s || 1) * 7, 8); a.say('bonk', p.pos); break; }
      }
    });
  }

  // ───────────── Somebody shady ─────────────
  // Under the hill road, up against the cliff, behind a load of crates nobody has come back for.
  k.paint('crate'); box(62.2, FLOOR - 1, 13.4, 65.4, FLOOR + 2.6, 15.8); box(65.4, FLOOR - 1, 14, 67.2, FLOOR + 1.5, 16); box(67.4, FLOOR - 1, 9.4, 69.8, FLOOR + 2.4, 12.2);
  k.stranger(V(65, FLOOR, 11.4), EAST, 'Down on the canyon floor, east side, in the gap between the town cliff and the hill road.');

  // ───────────── Rolling Stone ─────────────
  {
    const { x, z, len, half, top } = RUN, P = (d: number, y = 0, s = 0) => V(x + d, slope(d) + y, z + s);
    k.paint('road'); k.profile([[0, FLOOR], [6, FLOOR], [len, top], [len + 16, top]], FLOOR - 3, z - half, z + half, (d, y, s) => V(x + d, y, s));
    k.paint('rock');
    // Sides, with a pocket to duck into just before the end.
    for (const s of [-1, 1]) for (let d = 6; d < len + 16; d += 10) { const e = Math.min(len + 16, d + 10), a = s > 0 ? z + half : z - half - 1.6, b = s > 0 ? z + half + 1.6 : z - half; box(x + d, FLOOR - 2, a, x + e, slope(e) + 4, b); }
    box(x + len + 16, FLOOR, z - half - 1.6, x + len + 18, top + 7, z + half + 1.6);
    box(x - 10, FLOOR - 2, z + half, x + 6, FLOOR + 5, z + half + 1.6);
    box(x - 10, FLOOR - 2, z - half - 1.6, x + 1, FLOOR + 5, z - half); box(x + 1, FLOOR - 2, z - half - 6, x + 7.6, FLOOR + 5.4, z - half - 4.4); box(x - 0.6, FLOOR - 2, z - half - 6, x + 1, FLOOR + 5.4, z - half); box(x + 6, FLOOR - 2, z - half - 6, x + 7.6, FLOOR + 5.4, z - half - 1.5);
    box(x + 1, FLOOR - 1, z - half - 4.4, x + 6, FLOOR, z - half);
    box(x - 12, FLOOR - 2, z - half - 1.6, x - 10, FLOOR + 6, z + half + 1.6); box(x - 10, FLOOR - 1, z - half, x, FLOOR, z + half);
    k.paint('timber'); for (const d of FENCES) for (const s of [-1, 1]) { const y = slope(d); box(x + d - 0.2, y - 1, z + s * half - 0.3, x + d + 0.2, y + 1.6, z + s * half + 0.3); }
    for (const d of FENCES) { const y = slope(d); box(x + d - 0.2, y + 0.2, z - half, x + d + 0.2, y + 0.9, z + half); }
    // Planks across the bottom. Nothing you can do will shift them.
    const planks = k.mover(new BoxGeometry(0.7, 4.6, half * 2), (_, b) => { b.pos.set(x + 0.2, FLOOR + 2.3, z); }, 'crack');
    const stone = k.prop('boulder', P(len + 13, 2.7), 2.7);
    const hat = k.hat({ id: 'boulder', name: 'Rolling Stone', hint: 'A hat behind a plank wall, at the bottom of a steep cutting north of the hill. Something at the top could break it.', solve: 'Take the pad beside the cutting to the top. Step on the big red button and the boulder comes after you: run, jump the fences, and dodge into the pocket on the right, where the lantern hangs, just before the planks. The boulder does the rest.' },
      V(x - 6, FLOOR + 1.1, z), V(x - 6, FLOOR, z + 12));
    k.jar(hat, 1); k.prop('lantern', V(x + 3.5, FLOOR + 3.3, z - half - 0.3), 1);
    const start = P(len + 5);
    const push = P(len + 1.6), red = k.prop('bigred', push, 1.2, -Math.PI / 2);
    let go = false, d = len + 13, v = 0, open = false, rest = 0, wait = 0;
    k.scripts.push((a) => {
      const p = a.p.pos, f = p.x - x, in0 = Math.abs(p.z - z) < half + 0.4 && f > -1 && f < len + 9 && p.y < slope(Math.max(0, f)) + 9;
      if (a.has(hat)) open = true;
      planks.off = open;
      if (rest > 0 && (rest -= TICK) <= 0) { d = len + 13; v = 0; }
      if (!go && !wait && rest <= 0 && a.p.grounded && Math.hypot(p.x - push.x, p.z - push.z) < 1.4 && Math.abs(p.y - push.y) < 1) { wait = 0.55; a.say('pop', push); a.say('warn', stone.pos); }
      if (wait > 0 && (wait -= TICK) <= 0) { wait = 0; go = true; v = 0; }
      red.a += ((go || wait || rest > 0 ? 1 : 0) - red.a) * 0.2;
      if (go) {
        v = Math.min(10.4, v + 9 * TICK); d -= v * TICK;
        if (in0 && Math.hypot(f - d, p.y - slope(d) - 2.7) < 3 && f < d + 1) { a.p.safe.copy(start); a.zap(); go = false; rest = 1.2; }
        else if (d < 2.4) { go = false; rest = 6; if (!open) { open = true; a.say('boom', P(0, 2)); a.earn(hat, 1); } else a.say('boom', P(1, 2)); }
        else if (Math.floor(d / 4) !== Math.floor((d + v * TICK) / 4) && p.distanceTo(stone.pos) < 40) a.say('strain', P(d));
      }
      stone.on = rest <= 0; stone.pos.copy(P(d, 2.7)); if (wait) stone.pos.y += Math.abs(Math.sin(wait * 40)) * 0.12; stone.a = -d / 2.7;
    });
    launcher(V(x - 4, FLOOR, z + 14), P(len + 5, 0.2), 16, 2.9, -Math.PI / 2);
    launcher(V(x - 8.4, FLOOR, z - 1.6), V(x - 8, FLOOR + 0.2, z + 14), 9, 1.8, 0);
  }

  // ───────────── Jackalope ─────────────
  {
    const c = V(PEN.x, FLOOR, PEN.z), R = 14, hare = k.prop('hare', c.clone(), 1);
    const holes = [0, 1, 2, 3, 4].map((i) => { const a = i * 1.257 + 0.5; return V(c.x + Math.sin(a) * 10.5, FLOOR, c.z + Math.cos(a) * 10.5); });
    for (const h of holes) k.prop('burrow', h, 1);
    k.paint('rock'); for (const [x, z, r, h] of [[0, 0, 1.6, 1.8], [13.5, 5, 1.5, 2], [-13, -6, 1.7, 1.6]]) k.pillar(c.x + x, FLOOR + h, c.z + z, r, h + 1, 9);
    const hat = k.hat({ id: 'hare', name: 'Jackalope', hint: 'West of town, past the dry well, something with antlers lives in a ring of burrows.', solve: 'Chase it. It is faster than you, so cut across its path: every time you make it turn it gets more tired. When it stops for breath, dive on it. Nothing else will hold it.', shown: false },
      V(c.x, FLOOR + 1.2, c.z), V(c.x, FLOOR, c.z + 13));
    // The one rock in the middle is out of the way of every straight line between two holes.
    hare.pos.copy(holes[0]); hare.prev.copy(holes[0]);
    const to = holes[0].clone(), v = V(0, 0, 0); let wait = 0, wind = 4, spent = 0, alarm = 0, puff = 0, dash = 0, turned = false;
    const bolt = (p: Vector3) => { to.copy(holes.slice().sort((m, n) => n.distanceTo(p) + n.distanceTo(hare.pos) * -0.3 - (m.distanceTo(p) + m.distanceTo(hare.pos) * -0.3))[0]); dash = 0; };
    k.scripts.push((a) => {
      const p = a.p.pos, got = a.has(hat) || hat.shown, near = Math.hypot(p.x - hare.pos.x, p.z - hare.pos.z), home = Math.hypot(p.x - c.x, p.z - c.z) < R + 12 && p.y < FLOOR + 9;
      hare.on = !got; if (got) return;
      v.copy(to).sub(hare.pos); const l = Math.hypot(v.x, v.z);
      if (l > 0.3) {
        // Always quicker than you are. It never runs straight, and it won't run into you.
        dash += TICK; const s = [11.4, 12, 12.8, 13.6, 14.4][wind] * TICK, way = Math.atan2(v.x, v.z) + Math.sin(dash * 7) * 0.75 * Math.min(1, l / 5) * (wind ? 1 : 0.4);
        hare.pos.x += Math.sin(way) * Math.min(l, s); hare.pos.z += Math.cos(way) * Math.min(l, s);
        if (wind && !turned && near < 4.5 && l > 5 && (p.x - hare.pos.x) * v.x + (p.z - hare.pos.z) * v.z > 0) { turned = true; spent++; bolt(p); a.say('tick', hare.pos, 1); }
        hare.yaw = way; if (Math.abs(hare.yaw - hare.prevYaw) > Math.PI) hare.prevYaw = hare.yaw;
        hare.a = 1; wait = 0;
      } else {
        hare.a = 0; wait += TICK;
        alarm = home && near < 8 ? alarm + TICK : 0;
        // Heading it off is what wears it out. Trotting along behind takes twice as long. Worn out, it has to sit for a moment.
        if (alarm > (wind ? 0.12 : 0.65)) { alarm = 0; if (wind) { spent += 0.5; wind = Math.max(0, 4 - Math.floor(spent * 0.75)); } else { spent = 2.8; wind = 2; } turned = false; bolt(p); a.say('tick', hare.pos, 1); }
        if (!home || wait > 5) puff += TICK; else puff = 0;
        if (puff > 1.2) { puff = 0; spent = Math.max(0, spent - 1); wind = Math.max(0, 4 - Math.floor(spent * 0.75)); }
      }
      hare.b = wind <= 0 ? 1 : 0;
      // Too slippery to pick up: it takes a dive.
      if (!wind && near < 1.8 && (a.p.state === 'dive' || a.p.state === 'belly') && Math.abs(p.y - FLOOR) < 1.8) { hat.pos.set(hare.pos.x, FLOOR + 1.3, hare.pos.z); a.say('poof', hare.pos); a.reveal(hat); }
    });
  }

  // ───────────── High Dive ─────────────
  {
    k.paint('timber'); box(70, 17.4, -62.5, 72.2, 18, -52);
    const pond = V(POND.x, FLOOR, POND.z), hoops = HOOPS.map(([x, y, z]) => k.prop('hoop', V(x, y, z), 2.5)), won = [false, false, false];
    k.prop('pond', pond, 3.6);
    const hat = k.hat({ id: 'dive', name: 'High Dive', hint: 'Somebody has built a diving board on the hill, on the side that faces away from town.', solve: 'Take the pad on the east edge up the hill and walk out along the board at the back. Drop through all three hoops on the way down and land in the water.', shown: false },
      pond.clone().add(V(0, 1.3, 0)), V(71, 18, -50));
    let was = 0;
    k.scripts.push((a) => {
      const p = a.p.pos, done = a.has(hat) || hat.shown;
      hoops.forEach((h, i) => {
        if (!done && !won[i] && was >= h.pos.y && p.y < h.pos.y && Math.hypot(p.x - h.pos.x, p.z - h.pos.z) < 2.6) { won[i] = true; a.say('star', h.pos, i + 1); }
        h.a = done || won[i] ? 1 : 0;
      });
      was = p.y;
      if (a.p.grounded && !done && won.some(Boolean)) {
        if (won.every(Boolean) && Math.hypot(p.x - pond.x, p.z - pond.z) < 4.2) { a.say('splash', pond); a.reveal(hat); } else { won.fill(false); if (p.y < 0) a.say('bonk', p); }
      }
    });
    launcher(V(pond.x - 9, FLOOR, pond.z - 2), V(70, 18.2, -44), 6, 2.6, NORTH);
  }

  // ───────────── Tumbleweed Derby ─────────────
  {
    // Off the back of the hill and down a corkscrew.
    // One great mast holds the lot up.
    k.paint('timber'); k.pillar(91, 21, -90, 1.5, 40, 14); for (let i = 1; i < 26; i += 2) { const [x, y, z] = DERBY[i], l = Math.hypot(x - 91, z + 90), g = new BoxGeometry(0.7, 0.7, l - 3).rotateY(Math.atan2(x - 91, z + 90)).translate(91 + (x - 91) * 0.5, y - 1.9, -90 + (z + 90) * 0.5); k.parts.push(clean(g)); }
    box(77.6, 17.2, -62.5, 82.4, 18, -53.6);
    tumble(k, { id: 'derby', name: 'Tumbleweed Derby', hint: 'Behind the hill a road corkscrews down to the canyon. A tumbleweed waits at the top of it, looking smug.', solve: 'Take the pad on the east edge up the hill and cross the short bridge at the back. Step on the red button, wait for the third light, then hold crouch and press dive to roll. Keep pressing dive, steer round the rocks, and beat the other tumbleweed to the bottom.',
      way: DERBY.map((q) => V(...q)), half: 5, time: 12, posts: [[62, -2], [104, 2.2], [146, -2.2], [186, 2]], road: 'road', deck: 'timber', legs: 'timber', foot: (x) => (x < 73 ? FLOOR - 1 : null),
      home: [V(30, 0.2, 12), 14, 3.4], again: [42, 4.6, V(66, 18.2, -46)] });
  }

  // ───────────── Old Bones (secret) ─────────────
  {
    k.paint('clear');
    const lay = (g: BoxGeometry | CylinderGeometry | TorusGeometry) => k.parts.push(clean(g.scale(WRECK.k, WRECK.k, WRECK.k).rotateY(WRECK.yaw).translate(WRECK.x, FLOOR, WRECK.z)));
    // The stern, half sunk, and what's left of the ribs.
    lay(new CylinderGeometry(11, 9.2, 24, 14).rotateZ(-Math.PI / 2).translate(38, 0, 0));
    for (let i = 0; i < 8; i++) lay(new TorusGeometry(11 - Math.abs(i - 3) * 0.9, 0.8, 5, 14, Math.PI).rotateY(Math.PI / 2).translate(i * 7 - 24, -1.4, 0));
    k.paint('timber'); lay(new BoxGeometry(5, 1.4, 4).translate(-38, 10.4, 0));
    const s = aboard(31, 0, -13.4); k.spring(s.x, FLOOR, s.z, 16);
    // Its backbone. Each piece holds for as long as it takes to notice.
    for (let i = 0; i < 9; i++) {
      const o = aboard(20.4 - i * 6.2, 10.9 + (i % 3 === 1 ? 0.5 : 0), Math.sin(i * 2.1) * 0.8), prop = k.prop('bone', o, 1, WRECK.yaw); prop.b = i;
      let since = -1;
      const m = k.mover(new BoxGeometry(4.7, 0.8, 1.7).translate(0, -0.4, 0), (t, b) => {
        const u = since < 0 ? 0 : t - since;
        b.pos.set(o.x, o.y + (u < 0.6 ? Math.sin(t * 50) * 0.05 * Math.sign(u) : u < 5 ? -18 * (u - 0.6) ** 2 : -Math.max(0, 6 - u) * 20), o.z); b.quat.setFromAxisAngle(UP, WRECK.yaw);
        if (u > 6) since = -1;
        prop.pos.copy(b.pos);
      }, 'none');
      k.scripts.push((a) => { if (since < 0 && a.p.grounded && a.p.ground === m) { since = a.time; a.say('crumble', o); } });
    }
    const end = aboard(-38, 11.1, 0);
    k.hat({ id: 'bones', name: 'Old Bones', secret: true, hint: 'A ship lies half buried in the south-west corner of the canyon. Its backbone is still in one piece. Just about.', solve: 'Take the spring by the engines up onto the stern, then run the length of the backbone without stopping. Every piece drops soon after you touch it.' },
      end.clone().add(V(0, 1.2, 0)), aboard(34, 0, -17));
    const l = aboard(-39.4, 11.1, 1); launcher(l, V(-34, 0.2, 22), 9, 2.8, Math.PI / 2);
  }
}
