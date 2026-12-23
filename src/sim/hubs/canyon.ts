import * as THREE from 'three';
import { box, circle, crag, type Pt } from './crag';

/** The canyon under the Golden Frontier: real ground, shared by what you stand on and what you see. */
export const FLOOR = -18;
/** The bottom of the gorge. Nobody comes back from that. */
export const DEEP = -62;
/** What the floor covers. */
/** The rock out past the yard that only a rope will get you to. */
export const STACK = { x: -38.5, z: 71.4 };
export const LAND = { x0: -212, x1: 172, z0: -204, z1: 160, step: 4 };
/** The gorge runs in from the west under the swings, then north under the drones. */
const GORGE: [number, number, number][] = [[-184, -8, 11], [-100, -8, 13], [-76, -10, 13], [-62, -36, 7], [-50, -66, 10], [-30, -76, 15], [-30, -106, 15], [-34, -124, 9]];
/** Where the sand has to lie flat: x, z, radius. */
export const RING = V2(4, 88), PEN = V2(-72, 44), POND = V2(71, -74);
const LEVEL: [number, number, number][] = [[4, 88, 44], [-72, 44, 20], [71, -74, 16], [76, -120, 50], [30, -134, 16], [-106, 70, 58], [-66, 14, 8], [36, -60, 10], [0, 62, 10]];
function V2(x: number, z: number) { return { x, z }; }

const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Cacti on the canyon floor: x, y, z, size. */
export const CACTI = [[-104.7, -17.5, -39.1, 1.8], [-131.5, -18, -59.4, 1.7], [-142.7, -18, -44.2, 2.4], [-49.8, -18, 100, 1.6], [-62.4, -17.8, -86.4, 2], [-73, -18, 14.4, 1.8], [-78, -16.8, -68.7, 2.3], [104.7, -18, -92.9, 1.6], [108.7, -18, -21.4, 1.7], [34.6, -18, 94, 1.8], [43.3, -17.9, 87.2, 1.4], [45.7, -16.2, 6.8, 2], [46.9, -18, 73.9, 1], [66.8, -17.3, 4.8, 1.3]];
/** Metres outside the gorge; negative is over it. */
export function brink(x: number, z: number) {
  let d = 1e9;
  for (let i = 0; i + 1 < GORGE.length; i++) {
    const [ax, az, ar] = GORGE[i], [bx, bz, br] = GORGE[i + 1], ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)));
    d = Math.min(d, Math.hypot(x - ax - ux * t, z - az - uz * t) - ar - (br - ar) * t);
  }
  return d + Math.sin(x * 0.21 + z * 0.13) * 1.2;
}
export function height(x: number, z: number) {
  let calm = 1;
  for (const [a, b, r] of LEVEL) calm = Math.min(calm, smooth(r, r + 14, Math.hypot(x - a, z - b)));
  const b = brink(x, z), dune = Math.max(0, Math.sin(x * 0.045 + Math.sin(z * 0.03) * 2) + Math.sin(z * 0.07 + x * 0.02) * 0.6) * 1.5 * calm * smooth(2, 16, b);
  return b > 1.5 ? FLOOR + dune : DEEP + (FLOOR - DEEP) * smooth(-3, 1.5, b);
}
/** The floor as one sheet of triangles. */
export function floor() {
  const { x0, x1, z0, z1, step } = LAND, pos: number[] = [], P = (i: number, j: number) => { const x = x0 + i * step, z = z0 + j * step; return [x, height(x, z), z]; };
  for (let i = 0; x0 + i * step < x1; i++) for (let j = 0; z0 + j * step < z1; j++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); pos.push(...a, ...d, ...c, ...a, ...c, ...b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}

/** The road down the hill, so the ridge under it follows. */
const WAY = [[71, 18, -39], [71, 17.4, -30], [74, 14.6, -16], [82, 11.4, -2], [82, 8.6, 14], [72, 6.4, 28], [65, 4.2, 42], [65, 4.8, 49.6]];

/** Every rock you can touch: what the town stands on, what stands in the canyon, and the walls all round it. */
export function rocks(arena: { x: number; y: number; z: number }) {
  const solid: THREE.BufferGeometry[] = [], drawn: THREE.BufferGeometry[] = [];
  const put = (line: Pt[], top: number, o: Parameters<typeof crag>[3] = {}, foot = FLOOR - 0.6, touch = true) => { const g = crag(line, top, foot, { seed: solid.length + drawn.length + 3, ...o }); (touch ? solid : drawn).push(g); };
  // Town, with a hollow in the west side for the balcony.
  put([[-40, -34], [40, -34], [40, 40], [-40, 40], [-40, 18.6], [-35.8, 18.6], [-35.8, 1.4], [-40, 1.4]], -3.9, { flare: 5, jag: 0.7 });
  for (const [x, z, r] of [[-34, 34, 15], [33, 33, 17], [34, -26, 13], [-32, -26, 14], [-14, 53, 8], [6, 54, 9], [39, 49, 9.5]]) put(circle(x, z, r - 0.1, 12), -3.9, { flare: 5 });
  put(box(-49.8, 4.2, -36, 15.8), -15.4, { flare: 2, jag: 0.3 });
  // The yard, the shelf under it, and the stack the lasso lesson ends on.
  put(box(-19, 36, 47, 57), -3.9, { flare: 5, jag: 0.6 }); put(box(36.8, 55, 46.2, 63.8), -9.4, { flare: 3, jag: 0.4 });
  put(circle(STACK.x, STACK.z, 3.7, 10), -3.9, { flare: 5, jag: 0.5 });
  // West: stepping stones across the gorge.
  put(box(-58, -12.8, -39, -3.2), -9.5, { flare: 4 }, DEEP); put(box(-66.8, -11.8, -56.8, -4.2), -9.5, { flare: 4 }, DEEP); put(box(-105.8, -12.3, -95.8, -3.7), -3.9, { flare: 7 }, DEEP); put(box(-120.8, -17.8, -115.2, -12.6), -5.9, { flare: 9, cliff: 0.4 }, DEEP); put(box(-137.8, -12.3, -128.2, -3.7), 6.1, { flare: 9 }, DEEP);
  put(circle(-53, 24, 4.3, 9), -3.9, { flare: 4 });
  // Behind the mill, out of sight.
  put(box(-124, -46, -114.4, -38.6), 4.4, { flare: 5 });
  // North-west: out to the mast.
  put(box(-35.8, -58.8, -24.2, -34), -3.9, { flare: 4 }, DEEP); put(box(-34.8, -97.8, -25.2, -87.7), -3.9, { flare: 7 }, DEEP); put(circle(-30, -110, 3.4, 8), -4.6, { flare: 8, cliff: 0.45 }, DEEP);
  put(box(-54, -38.6, -35, -34.8), 7, { cap: true, flare: 6, jag: 1.4, cliff: 0.75 }, FLOOR - 0.6, false);
  put(circle(-60, -32, 3.3, 9), 7.7, { flare: 7, cliff: 0.75 }, DEEP);
  put(circle(arena.x, arena.z, 25.3, 22), arena.y - 6.9, { flare: 7, jag: 1.3 });
  // East: the hill, and a ridge under the long road down.
  put(box(61.2, -53.8, 80.8, -36.2), 14.1, { flare: 8, jag: 1.2 });
  const L: Pt[] = [], R: Pt[] = [];
  WAY.forEach(([x, y, z], i) => { const a = WAY[Math.max(0, i - 1)], b = WAY[Math.min(WAY.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]), u = -(b[2] - a[2]) / l, w = (b[0] - a[0]) / l; L.push([x + u * 4.6, z + w * 4.6, y - 2.3]); R.push([x - u * 4.6, z - w * 4.6, y - 2.3]); });
  put([...L, ...R.reverse()], 10, { flare: 7, jag: 1 });
  put(box(55.2, 56.8, 74.8, 89.8), -3.9, { flare: 6 });
  // Standing about on the floor.
  const lone = (x: number, z: number, r: number, top: number, squash = 1, turn = 0) => put(circle(x, z, r, 11, squash, turn), top, { cap: true, flare: r * 0.6, jag: r * 0.11, step: r * 0.6, ledge: r * 0.05, cliff: 0.6 });
  lone(106, 44, 11, 6, 0.8); lone(112, -58, 9, 8); lone(-90, -84, 10, 2); lone(-128, 26, 7, 16); lone(-100, 24, 4, -8); lone(-60, 84, 6, -4); lone(48, 104, 6, 4); lone(44, -92, 5, 0); lone(-70, -112, 11, 14, 0.7, 0.5); lone(108, 2, 6, 24); lone(118, 16, 4.5, 14);
  // The walls. Mesas shoulder to shoulder, all the way round.
  const n = 27;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, r = 27 + (i % 3) * 4; let out = r * 0.86, x = 0, z = 0;
    // Room for the cutting in the north-east corner.
    do { x = -20 + Math.sin(a) * (150 + out); z = -20 + Math.cos(a) * (138 + out); out += 3; } while (Math.hypot(x - Math.max(30, Math.min(112, x)), z + 122) < r + 15);
    const low = z < -120 && x > -50 && x < 90;
    put(circle(x, z, r, 13, 0.86, -a), low ? 2 + (i % 3) * 3 : 20 + ((i * 7) % 5) * 7, { cap: true, flare: 9, jag: 3, step: 13, ledge: 1.6, cliff: 0.66 });
  }
  return { solid, drawn };
}

/** The ship nobody came back for: where it lies, and how to get from its deck plan to the world. */
export const WRECK = { x: -106, z: 70, yaw: -0.5, k: 1.1 };
export const aboard = (x: number, y: number, z: number) => { const c = Math.cos(WRECK.yaw), s = Math.sin(WRECK.yaw), k = WRECK.k; return new THREE.Vector3(WRECK.x + (x * c + z * s) * k, FLOOR + y * k, WRECK.z + (-x * s + z * c) * k); };
