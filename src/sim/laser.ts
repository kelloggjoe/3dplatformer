import { Vector3 } from 'three';

/** A deadly beam. `on` and `move` depend only on time, so every run sees the same pattern. */
export interface Laser {
  a: Vector3; b: Vector3;
  on?: (t: number) => boolean;
  move?: (t: number, l: Laser) => void;
}
export const LASER_RADIUS = 0.07;

/** Shortest distance between two segments. */
export function segmentDistance(p1: Vector3, q1: Vector3, p2: Vector3, q2: Vector3): number {
  const cl = (x: number) => Math.max(0, Math.min(1, x));
  const d1x = q1.x - p1.x, d1y = q1.y - p1.y, d1z = q1.z - p1.z, d2x = q2.x - p2.x, d2y = q2.y - p2.y, d2z = q2.z - p2.z;
  const rx = p1.x - p2.x, ry = p1.y - p2.y, rz = p1.z - p2.z;
  const a = d1x * d1x + d1y * d1y + d1z * d1z, e = d2x * d2x + d2y * d2y + d2z * d2z, f = d2x * rx + d2y * ry + d2z * rz;
  const c = d1x * rx + d1y * ry + d1z * rz, b = d1x * d2x + d1y * d2y + d1z * d2z, den = a * e - b * b;
  let s = den > 1e-9 ? cl((b * f - c * e) / den) : 0, t = (b * s + f) / e;
  if (t < 0) { t = 0; s = a > 1e-9 ? cl(-c / a) : 0; } else if (t > 1) { t = 1; s = a > 1e-9 ? cl((b - c) / a) : 0; }
  return Math.hypot(rx + d1x * s - d2x * t, ry + d1y * s - d2y * t, rz + d1z * s - d2z * t);
}
