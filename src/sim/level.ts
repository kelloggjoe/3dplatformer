import { BoxGeometry, IcosahedronGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Body, Collider } from './collision';
import { buildCourses, type Course } from './courses';
import type { Laser } from './laser';
import { Rail } from './rail';
import type { Drone, Hook, Launcher, Planet, Spring, Vent } from './player';

export interface Sign { text: string; sub?: string; pos: Vector3; yaw: number; flat?: boolean; size: number }
export interface Mover { body: Body; geometry: BufferGeometry }
export interface Level {
  ground: Body;
  groundGeometry: BufferGeometry;
  movers: Mover[];
  springs: Spring[];
  hooks: Hook[];
  vents: Vent[];
  rails: Rail[];
  lasers: Laser[];
  planets: Planet[];
  drones: Drone[];
  launchers: Launcher[];
  /** The gym's own time trial first, then the obstacle courses. */
  courses: Course[];
  signs: Sign[];
  spawn: Vector3; spawnFacing: number;
  killY: number;
}

const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
/** Facing angles: 0 looks toward +z. */
const NORTH = Math.PI, EAST = Math.PI / 2, WEST = -Math.PI / 2;

/**
 * The movement gym. A central plaza with one station per mechanic, and a time trial that strings
 * them together: north through the jumps, up the shaft, down the slide and home along the east side.
 */
export function buildLevel(): Level {
  const parts: BufferGeometry[] = [];
  const signs: Sign[] = [];
  const springs: Spring[] = [];
  const movers: Mover[] = [];
  const hooks: Hook[] = [];
  const vents: Vent[] = [];
  const rails: Rail[] = [];
  const planets: Planet[] = [], drones: Drone[] = [], launchers: Launcher[] = [];
  /** Planets collide like any ground but are drawn on their own, so they're kept out of the visible mesh. */
  const round: BufferGeometry[] = [];
  const planet = (pos: Vector3, radius: number, field: number) => {
    planets.push({ pos, radius, field });
    round.push(clean(new IcosahedronGeometry(radius, 15).translate(pos.x, pos.y, pos.z)));
  };
  const drone = (x: number, y: number, z: number) => { drones.push({ pos: V(x, y, z), prev: V(x, y, z), home: V(x, y, z), down: 0, hit: 0 }); };
  const launcher = (pos: Vector3, to: Vector3, height: number, time: number, up = V(0, 1, 0)) => { launchers.push({ pos, up, radius: 1.3, to, height, time }); };
  const rail = (...p: [number, number, number][]) => { rails.push(new Rail(p.map((q) => V(...q)))); };
  const hook = (x: number, y: number, z: number) => { hooks.push({ pos: V(x, y, z), prev: V(x, y, z) }); };

  const clean = (g: BufferGeometry) => {
    const n = g.index ? g.toNonIndexed() : g;
    n.deleteAttribute('uv');
    n.computeVertexNormals();
    return n;
  };
  /** Box from min corner to max corner. */
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
    parts.push(clean(new BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)));
  const pillar = (x: number, top: number, z: number, r: number, h: number) =>
    parts.push(clean(new CylinderGeometry(r, r, h, 28).translate(x, top - h / 2, z)));
  const sign = (text: string, sub: string | undefined, pos: Vector3, yaw: number, size = 1, flat = false) =>
    signs.push({ text, sub, pos, yaw, size, flat });
  const floorSign = (text: string, sub: string | undefined, x: number, y: number, z: number, yaw: number, size = 1) =>
    sign(text, sub, V(x, y + 0.02, z), yaw, size, true);
  const spring = (x: number, y: number, z: number, height: number) =>
    springs.push({ pos: V(x, y, z), radius: 1.25, height, squash: 0 });

  /** Extrudes a height profile sideways. `at` maps (distance along, height, side) to world space. */
  const profile = (pts: [number, number][], floor: number, side0: number, side1: number, at: (d: number, y: number, s: number) => Vector3) => {
    const p: number[] = [];
    const quad = (a: Vector3, b: Vector3, c: Vector3, d: Vector3) => { for (const v of [a, b, c, a, c, d]) p.push(v.x, v.y, v.z); };
    for (let i = 0; i + 1 < pts.length; i++) {
      const [d0, y0] = pts[i], [d1, y1] = pts[i + 1];
      const T = (d: number, y: number, s: number) => at(d, y, s);
      quad(T(d0, y0, side0), T(d0, y0, side1), T(d1, y1, side1), T(d1, y1, side0));
      quad(T(d0, floor, side0), T(d1, floor, side0), T(d1, floor, side1), T(d0, floor, side1));
      quad(T(d0, floor, side0), T(d0, y0, side0), T(d1, y1, side0), T(d1, floor, side0));
      quad(T(d0, floor, side1), T(d1, floor, side1), T(d1, y1, side1), T(d0, y0, side1));
    }
    const [a, ya] = pts[0], [b, yb] = pts[pts.length - 1];
    quad(at(a, floor, side0), at(a, floor, side1), at(a, ya, side1), at(a, ya, side0));
    quad(at(b, floor, side1), at(b, floor, side0), at(b, yb, side0), at(b, yb, side1));
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
    // Extrusions may be mirrored by `at`; make sure the top faces up.
    g.computeVertexNormals();
    if (g.getAttribute('normal').getY(0) < 0) {
      const arr = g.getAttribute('position').array as Float32Array;
      for (let i = 0; i < arr.length; i += 9) for (let k = 0; k < 3; k++) {
        const t = arr[i + 3 + k]; arr[i + 3 + k] = arr[i + 6 + k]; arr[i + 6 + k] = t;
      }
      g.computeVertexNormals();
    }
    parts.push(g);
  };
  const curve = (f: (d: number) => number, a: number, b: number, n: number): [number, number][] =>
    Array.from({ length: n + 1 }, (_, i) => { const d = a + ((b - a) * i) / n; return [d, f(d)]; });
  const mix = (a: number, b: number, t: number) => { t = Math.max(0, Math.min(1, t)); return a + (b - a) * t * t * (3 - 2 * t); };

  // ───────────── Plaza ─────────────
  box(-22, -3, -22, 22, 0, 22);

  // Jump heights, along the north-west edge.
  const heights: [number, string, string][] = [
    [1, '1 m', 'Hop'], [2.4, '2.4 m', 'Jump'], [3.2, '3.2 m', 'Double'], [4.1, '4.1 m', 'Side flip'], [4.7, '4.7 m', 'Backflip'], [5.5, '5.5 m', 'Pound jump'],
  ];
  heights.forEach(([h, t, s], i) => {
    const z = -19 + i * 5;
    box(-21.5, 0, z - 1.9, -17.5, h, z + 1.9);
    floorSign(t, s, -15.6, 0, z, WEST, 0.8);
  });

  // Slopes, along the east side, all climbing east.
  [15, 25, 35, 45, 58].forEach((deg, i) => {
    const z = 3 + i * 4.2, h = Math.tan((deg * Math.PI) / 180) * 5;
    profile([[15, 0], [20, h], [22, h]], -0.5, z - 1.9, z + 1.9, (d, y, s) => V(d, y, s));
    floorSign(`${deg}°`, deg > 50 ? 'Too steep' : undefined, 13.6, 0, z, EAST, 0.75);
  });

  // Steps and a crawl tunnel, near the centre-west.
  for (let i = 0; i < 8; i++) box(-11 + i * 0.7, 0, 8, -11 + (i + 1) * 0.7, (i + 1) * 0.3, 12);
  box(-5.4, 0, 8, -1.4, 2.4, 12);
  floorSign('Stairs', undefined, -12.6, 0, 10, EAST, 0.75);
  box(-11, 0, 15, -1.4, 2.6, 16.2);
  box(-11, 0, 18.2, -1.4, 2.6, 19.4);
  box(-11, 1.15, 16.2, -1.4, 2.6, 18.2);
  floorSign('Slide under', 'Shift', -13, 0, 17.2, EAST, 0.75);

  // Plaza spring.
  spring(8, 0, -2, 9);
  floorSign('Spring', undefined, 8, 0, 0.4, NORTH, 0.7);

  // ───────────── Gaps, off the south edge ─────────────
  [4, 6, 8, 10, 11, 13].forEach((gap, i) => {
    const x = 17.5 - i * 7;
    box(x - 2.6, -2.5, 22 + gap, x + 2.6, 0, 31 + gap);
    floorSign(`${gap} m`, ['Jump', 'Running jump', 'Triple jump', 'Long jump', 'Jump and dive', 'Long jump and dive'][i], x, 0, 20.6, 0, 0.85);
  });

  // ───────────── West: lift, high deck, rolling hills ─────────────
  box(-42, 8.5, -9, -29.5, 10, 15.5);
  box(-36.5, -6, -1.5, -33.5, 8.5, 1.5);
  mover(new BoxGeometry(7.3, 0.6, 5), (t, b) => { b.pos.set(-25.75, -0.3 + mix(0, 10, 0.5 - 0.62 * Math.cos(t * 0.8)), 12.5); });
  floorSign('Lift', undefined, -19.8, 0, 12.5, WEST, 0.9);
  // A free-standing pair of walls to practise wall jumps, and a wall for shimmying.
  box(-41, 10, -8, -40, 18, -3);
  box(-36, 10, -8, -35, 18, -3);
  floorSign('Wall jump', undefined, -38, 10, -1.6, NORTH, 0.8);
  {
    const N = 40, S = 34, cx = -60, cz = 0;
    const edge = (u: number) => Math.min(1, (0.5 - Math.abs(u - 0.5)) * 6);
    const H = (i: number, j: number) => {
      const u = i / N, v = j / N;
      return 3.2 + (Math.sin(u * 11) * Math.cos(v * 9) * 1.7 + Math.sin(v * 6 + u * 4) * 1.2) * edge(u) * edge(v);
    };
    const P = (i: number, j: number, y = H(i, j)) => V(cx - S / 2 + (S * i) / N, y, cz - S / 2 + (S * j) / N);
    const p: number[] = [];
    const tri = (...vs: Vector3[]) => { for (const v of vs) p.push(v.x, v.y, v.z); };
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      tri(P(i, j), P(i, j + 1), P(i + 1, j + 1)); tri(P(i, j), P(i + 1, j + 1), P(i + 1, j));
    }
    for (let i = 0; i < N; i++) {
      const lo = -1;
      const wall = (a: [number, number], b: [number, number]) => { tri(P(...a), P(...b), P(...b, lo)); tri(P(...a), P(...b, lo), P(...a, lo)); };
      wall([i + 1, 0], [i, 0]); wall([0, i], [0, i + 1]); wall([i, N], [i + 1, N]); wall([N, i + 1], [N, i]);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
    g.computeVertexNormals();
    parts.push(g);
    // Spring back up to the deck.
    spring(-45, H(35, 20), 0, 12);
  }

  // ───────────── Rails and poncho ─────────────
  // A loop off the north-east edge that brings you back to the plaza.
  floorSign('Rail loop', 'Jump on', 18, 0, -15, EAST, 0.85);
  rail([24, 0.8, -15], [34, 2, -14], [43, 1.4, -19], [47, 3, -28], [43, 4.6, -38], [33, 2, -44], [22, 3.6, -42.5], [15, 2.2, -36.5], [12, 1.3, -30], [12, 1, -24.2]);
  // The long way down from the high deck: ride, hop across to the second rail, then a vent and a glide home.
  floorSign('Long rail', 'Hop to the second one', -34, 10, 12.4, 0, 0.8);
  rail([-34, 10.4, 17.6], [-33, 9, 28], [-29, 6, 39], [-20, 4.6, 48], [-6, 5.4, 52.5], [10, 4.4, 53]);
  rail([-10, 5.2, 56.2], [2, 4.6, 56.6], [14, 5.4, 56], [26, 3.6, 52], [35, 2, 46.5], [39.5, 1.2, 40]);
  box(32, -2.5, 20, 48, 0, 37.6);
  vents.push({ pos: V(40, 0, 25), radius: 2.2, height: 16, speed: 9.5 });
  floorSign('Glide home', 'Jump, then hold jump', 40, 0, 31, NORTH, 0.8);
  // Practice vent on the plaza.
  vents.push({ pos: V(6.5, 0, 14), radius: 2, height: 13, speed: 9 });
  floorSign('Poncho glide', 'Jump, then hold jump', 6.5, 0, 9.6, 0, 0.7);

  // ───────────── Lasso trail ─────────────
  // A loop off the north-west corner: one swing, a chain of three, a moving hook, then a climb to the high deck.
  floorSign('Lasso trail', 'Jump, then F', -10.4, 0, -17.6, NORTH, 0.75);
  hook(-12, 7, -30.5);
  box(-16, -2.5, -46, -8, 0, -39);
  floorSign('Chain three', undefined, -12, 0, -42.5, NORTH, 0.9);
  hook(-12, 7.2, -54); hook(-12, 7.8, -66); hook(-12, 8.4, -78);
  box(-17, -1.5, -96, -7, 1, -87);
  floorSign('Moving hook', undefined, -13, 1, -91.5, WEST, 0.9);
  {
    const carrier = mover(new BoxGeometry(1.6, 0.5, 1.6), (t, b) => { b.pos.set(mix(-23, -34, 0.5 - 0.56 * Math.cos(t * 0.9)), 9.6, -91.5); });
    hooks.push({ pos: V(-23, 8.8, -91.5), prev: V(-23, 8.8, -91.5), body: carrier, local: V(0, -0.8, 0) });
  }
  box(-50, -0.5, -96, -41, 2, -86);
  floorSign('Climb', undefined, -45, 2, -89, 0, 0.9);
  hook(-45, 9.4, -78); hook(-45, 11, -67);
  box(-49, 2.5, -58, -41, 5, -50);
  hook(-43, 12.6, -42); hook(-41, 14.4, -31); hook(-39.5, 16.2, -19.5);

  // ───────────── Time trial ─────────────
  // Two gaps out, the second with a run-up for a double.
  box(-4, -2.5, -34, 4, 0, -27);
  box(-5, -2.5, -52, 5, 1, -40);
  // Wall-jump shaft: 4.4 m wide, climbing to y = 9.
  box(-3.2, -2.5, -52, -2.2, 11.5, -46.4);
  box(2.2, -2.5, -52, 3.2, 11.5, -46.4);
  box(-6, -2.5, -64, 6, 9, -52);
  floorSign('Wall jump up', undefined, 0, 1, -42, NORTH, 0.85);
  // Slide: a long drop, a valley, then a kicker over the gap.
  const slide = (x: number) => {
    if (x < 9) return 9;
    if (x < 34) return mix(9, -3.8, (x - 9) / 25);
    return x < 39 ? -3.8 : -3.8 + 2.3 * ((x - 39) / 8) ** 1.7;
  };
  profile(curve(slide, 6, 47, 72), -7.5, -62, -54, (d, y, s) => V(d, y, s));
  floorSign('Slide', 'Hold Shift', 3.2, 9, -58, EAST, 1);
  // Landing strip, then south: shuttle and turntable.
  box(55, -6.5, -64, 74, -4, -52);
  mover(new BoxGeometry(4.6, 0.7, 4.6), (t, b) => { b.pos.set(65, -4.35, mix(-48.6, -37.4, 0.5 - 0.56 * Math.cos(t * 1.05))); });
  box(60, -6.5, -34, 70, -4, -26);
  mover(clean(new CylinderGeometry(4.6, 4.6, 0.8, 40)), (t, b) => {
    b.pos.set(65, -4.4, -18.6);
    b.quat.setFromAxisAngle(V(0, 1, 0), t * 0.9);
  });
  // Up to the shelf: spring, or triple jump into a ledge grab.
  box(58, -6.5, -11.2, 71, -4, 0);
  spring(61, -4, -5.5, 8.5);
  floorSign('Spring, or triple jump', 'then grab the ledge', 66.4, -4, -5.5, 0, 0.62);
  box(44, -6.5, -10, 55, 2, -1);
  // Pillars home.
  pillar(39, 2, -5.5, 1.3, 7);
  pillar(33.5, 2.8, -7.5, 1.2, 8);
  pillar(28, 3.6, -5.5, 1.2, 9);

  const gates: Course['gates'] = [
    { pos: V(0, 1.8, -19), yaw: NORTH, radius: 2.8 },
    { pos: V(0, 3.2, -43.5), yaw: NORTH, radius: 3 },
    { pos: V(0, 11.2, -55), yaw: NORTH, radius: 3.4 },
    { pos: V(9, 11, -58), yaw: EAST, radius: 3.4 },
    { pos: V(51, 0.6, -58), yaw: EAST, radius: 5 },
    { pos: V(65, -2, -30), yaw: 0, radius: 3.2 },
    { pos: V(65, -2, -10), yaw: 0, radius: 3.2 },
    { pos: V(50, 4.2, -5.5), yaw: WEST, radius: 3.6 },
    { pos: V(28, 6, -5.5), yaw: WEST, radius: 3 },
    { pos: V(17, 2, -5.5), yaw: WEST, radius: 3.4 },
  ];
  floorSign('Time trial', 'Through the ring', 0, 0, -13.5, NORTH, 1.3);

  // Ledge practice block beside spawn.
  box(-6, 0, -12, -3, 3.6, -5);
  floorSign('Ledge grab', undefined, -4.5, 0, -3.8, NORTH, 0.7);

  // ───────────── The frontier: a deck to the south for wall runs, rolling, bouncing and planets ─────────────
  function frontier() {
    floorSign('Frontier', 'Wall run, roll, bounce, planets', -6.5, 0, 9.6, 0, 0.62);
    launcher(V(-6.5, 0, 14), V(0, 0.5, 84), 9, 1.7);
    box(-20, -2, 74, 20, 0, 106);
    launcher(V(-15, 0, 78), V(0, 0.5, 8), 9, 1.7);
    floorSign('Back to the plaza', undefined, -15, 0, 81.5, NORTH, 0.6);

    // Wall run: alternate walls heading west, then a pad home.
    floorSign('Wall run', 'Push along the wall', -15.5, 0, 90, WEST, 0.8);
    box(-34, -5, 87, -22, 8, 88);
    box(-48, -5, 92.4, -34.5, 8, 93.4);
    box(-60, -2, 86, -51, 0, 94);
    launcher(V(-57, 0, 90), V(-8, 0.5, 90), 5, 1.3);

    // Drones heading east.
    floorSign('Bounce', 'Land on the drones', 15.5, 0, 90, EAST, 0.8);
    for (let i = 0; i < 5; i++) drone(25.5 + i * 6.2, 0.4 + i * 0.25, 90 + (i % 2 ? 1.2 : -1.2));
    box(56, -2, 86, 65, 0, 94);
    launcher(V(62, 0, 90), V(8, 0.5, 90), 5, 1.4);

    // Roll: thrown to the top of a hill that runs back down to the deck.
    floorSign('Roll hill', 'Hold roll on the way down', 15.5, 0, 79, EAST, 0.7);
    launcher(V(18, 0, 79), V(64, 14.5, 79), 5, 1.5);
    box(61, 8, 75.5, 70, 14, 82.5);
    profile(Array.from({ length: 41 }, (_, i): [number, number] => { const d = i / 40; return [61 - d * 41, 14 * (1 - d * d * (3 - 2 * d))]; }).reverse(), -3, 75.5, 82.5, (x, y, s) => V(x, y, s));

    // Three small worlds off the south edge, and a pad back from the last.
    floorSign('Planets', 'Jump in. Down is down', 0, 0, 101.5, 0, 0.9);
    planet(V(0, -8, 117), 6, 6); planet(V(4, 0.5, 130.5), 5, 5.5); planet(V(-5, 3, 144), 6.5, 6);
    const up = V(-0.5, 0.75, 0.43).normalize();
    launcher(V(-5, 3, 144).addScaledVector(up, 6.5), V(0, 0.5, 92), 12, 1.9, up);
  }

  function mover(g: BufferGeometry, motion: (t: number, b: Body) => void) {
    const geometry = clean(g);
    const body = new Body(new Collider(geometry), 'mover');
    body.motion = motion;
    movers.push({ body, geometry });
    return body;
  }

  const lasers: Laser[] = [];
  frontier();
  const courses: Course[] = [
    { id: 'trial', name: 'Warm-up trial', blurb: 'A lap of the gym.', gates, start: { pos: V(0, 0, -15), facing: NORTH }, medals: [28, 36, 50] },
    ...buildCourses({ box, profile, mover, signs, springs, hooks, vents, rails, lasers, drones, launchers, planet }),
  ];

  const groundGeometry = mergeGeometries(parts)!;
  return {
    ground: new Body(new Collider(mergeGeometries([...parts, ...round])!)), groundGeometry, movers, springs, hooks, vents, rails, lasers, planets, drones, launchers, courses, signs,
    spawn: V(0, 0, 6), spawnFacing: NORTH,
    killY: -20,
  };
}
