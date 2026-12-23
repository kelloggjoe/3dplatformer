import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, Vector3 } from 'three';
import { Body, Collider } from './collision';
import type { Kit } from './courses';
import type { Laser } from './laser';
import type { Mover, Scuff, Sign } from './level';
import type { Drone, Hook, Launcher, Spring, Vent } from './player';
import { Rail } from './rail';

const V = (x: number, y: number, z: number) => new Vector3(x, y, z);

export const clean = (g: BufferGeometry) => {
  const n = g.index ? g.toNonIndexed() : g;
  n.deleteAttribute('uv');
  n.computeVertexNormals();
  return n;
};
export const curve = (f: (d: number) => number, a: number, b: number, n: number): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => { const d = a + ((b - a) * i) / n; return [d, f(d)]; });
/** Eased blend from a to b. */
export const mix = (a: number, b: number, t: number) => { t = Math.max(0, Math.min(1, t)); return a + (b - a) * t * t * (3 - 2 * t); };

/** Collects everything a level is made of. Solid shapes end up merged into one mesh. */
export class Builder implements Kit {
  parts: BufferGeometry[] = [];
  signs: Sign[] = [];
  springs: Spring[] = [];
  movers: Mover[] = [];
  hooks: Hook[] = [];
  vents: Vent[] = [];
  rails: Rail[] = [];
  lasers: Laser[] = [];
  drones: Drone[] = [];
  launchers: Launcher[] = [];
  scuffs: Scuff[] = [];

  /** Box from min corner to max corner. */
  box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
    this.parts.push(clean(new BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)));
  };
  pillar = (x: number, top: number, z: number, r: number, h: number, sides = 28) => {
    this.parts.push(clean(new CylinderGeometry(r, r, h, sides).translate(x, top - h / 2, z)));
  };
  sign = (text: string, sub: string | undefined, pos: Vector3, yaw: number, size = 1, flat = false) => {
    this.signs.push({ text, sub, pos, yaw, size, flat });
  };
  scuff = (a: Vector3, b: Vector3, n: Vector3, body?: Body) => { this.scuffs.push({ a, b, n, body }); };
  floorSign = (text: string, sub: string | undefined, x: number, y: number, z: number, yaw: number, size = 1) =>
    this.sign(text, sub, V(x, y + 0.02, z), yaw, size, true);
  spring = (x: number, y: number, z: number, height: number) => {
    this.springs.push({ pos: V(x, y, z), radius: 1.25, height, squash: 0 });
  };
  drone = (x: number, y: number, z: number, motion?: Drone['motion']) => {
    const d: Drone = { pos: V(x, y, z), prev: V(x, y, z), home: V(x, y, z), motion, down: 0, hit: 0 };
    this.drones.push(d);
    return d;
  };
  launcher = (pos: Vector3, to: Vector3, height: number, time: number, yaw?: number) => {
    const l: Launcher = { pos, radius: 1.3, to, height, time, yaw };
    this.launchers.push(l);
    return l;
  };
  rail = (...p: [number, number, number][]) => {
    const r = new Rail(p.map((q) => V(...q)));
    this.rails.push(r);
    return r;
  };
  hook = (x: number, y: number, z: number) => {
    const h: Hook = { pos: V(x, y, z), prev: V(x, y, z) };
    this.hooks.push(h);
    return h;
  };
  vent = (x: number, y: number, z: number, radius: number, height: number, speed = 13) => {
    const v: Vent = { pos: V(x, y, z), radius, height, speed };
    this.vents.push(v);
    return v;
  };
  laser = (a: Vector3, b: Vector3, on?: Laser['on'], move?: Laser['move']) => {
    const l: Laser = { a, b, on, move };
    this.lasers.push(l);
    return l;
  };
  mover = (g: BufferGeometry, motion: (t: number, b: Body) => void, look?: Mover['look']) => {
    const geometry = clean(g);
    const body = new Body(new Collider(geometry), 'mover');
    body.motion = motion;
    this.movers.push({ body, geometry, look });
    return body;
  };

  /** Extrudes a height profile sideways. `at` maps (distance along, height, side) to world space. */
  profile = (pts: [number, number][], floor: number, side0: number, side1: number, at: (d: number, y: number, s: number) => Vector3) => {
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
    this.parts.push(g);
  };
}
