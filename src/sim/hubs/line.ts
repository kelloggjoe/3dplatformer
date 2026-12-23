import { Vector3 } from 'three';
import { Rail } from '../rail';

/** The coast line north: it winds, it dips, and it never ends. Far enough out that the town is long gone. */
export const START = new Vector3(0, 14, -1500);
/** How much faster than any other rail. This is a race. */
export const PACE = 1.6;
/** Between one rail and the next. */
export const LANE = 3.6;

const ease = (u: number) => { const k = Math.max(0, Math.min(1, u / 160)); return k * k * (3 - 2 * k); };
/** A point `u` metres along, `side` metres right of the middle and `up` above the rails. */
export function along(u: number, side = 0, up = 0, out = new Vector3()) {
  const k = ease(u), h = heading(u);
  return out.set(START.x + k * (15 * Math.sin(u / 95) + 6 * Math.sin(u / 43 + 1)) + Math.cos(h) * side, START.y + k * (3.6 * Math.sin(u / 62) + 1.1 * Math.sin(u / 27)) + up, START.z - u + Math.sin(h) * side);
}
const wander = (u: number) => ease(u) * (15 * Math.sin(u / 95) + 6 * Math.sin(u / 43 + 1));
/** Radians the line has turned from due north: positive bears right. */
export const heading = (u: number) => Math.atan((wander(u + 0.5) - wander(u - 0.5)));
/** The same as a facing. */
export const facing = (u: number) => Math.PI - heading(u);
/** How far along, how far to the side, and how high off the rails something is. */
export function whereabouts(p: Vector3) {
  let u = START.z - p.z;
  // The ties aren't quite square to the map on a bend. Twice is plenty.
  for (let i = 0; i < 2; i++) { const m = along(u, 0, 0, tmp), h = heading(u); u += (p.x - m.x) * Math.sin(h) - (p.z - m.z) * Math.cos(h); }
  const m = along(u, 0, 0, tmp), h = heading(u);
  return { u, side: (p.x - m.x) * Math.cos(h) + (p.z - m.z) * Math.sin(h), up: p.y - m.y };
}
const tmp = new Vector3(), a = new Vector3(), b = new Vector3();

/** One of three rails with no far end: worked out as it's needed instead of laid down in advance. */
export class Endless extends Rail {
  readonly endless = true;
  constructor(readonly side: number) {
    super([along(0, side), along(4, side)]);
    (this as { length: number }).length = 1e9;
    this.oneWay = true; this.pace = PACE;
    this.hidden = true;
  }
  at(s: number, pos: Vector3, tangent: Vector3) {
    along(s, this.side, 0, pos);
    tangent.subVectors(along(s + 0.4, this.side, 0, a), along(s - 0.4, this.side, 0, b)).normalize();
  }
  nearest(p: Vector3, reach: number, above: number, below: number) {
    if (p.z > START.z + 1 || p.z < START.z - 1e6) return -1;
    const w = whereabouts(p);
    return w.u < 0 || Math.abs(w.side - this.side) > reach || w.up > above || w.up < -below ? -1 : w.u;
  }
}
