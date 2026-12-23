import { Box3, CatmullRomCurve3, Vector3 } from 'three';

/** A grindable curve, resampled at even spacing so distance along it is cheap to look up. */
export class Rail {
  readonly pts: Vector3[];
  readonly length: number;
  readonly curve: CatmullRomCurve3;
  private step: number;
  private box: Box3;

  /** Not there yet. */
  hidden = false;
  /** Always ridden from start to end, whichever way you land on it. */
  oneWay = false;
  /** How much faster than usual this one runs. */
  pace = 1;
  /** Where a jump off the end is meant to come down. */
  next: Rail | null = null;

  constructor(points: Vector3[], readonly closed = false) {
    this.curve = new CatmullRomCurve3(points, closed, 'centripetal');
    this.curve.arcLengthDivisions = 1000;
    this.length = this.curve.getLength();
    const n = Math.ceil(this.length / 0.4);
    this.pts = this.curve.getSpacedPoints(n);
    this.step = this.length / n;
    this.box = new Box3().setFromPoints(this.pts);
  }

  at(s: number, pos: Vector3, tangent: Vector3) {
    const n = this.pts.length - 1;
    if (this.closed) s = ((s % this.length) + this.length) % this.length;
    const f = Math.max(0, Math.min(n - 1e-6, s / this.step)), i = Math.floor(f);
    pos.lerpVectors(this.pts[i], this.pts[i + 1], f - i);
    // Blend neighbouring segments so direction turns smoothly instead of in facets.
    const t = f - i, c = this.closed, a = this.pts[i ? i - 1 : c ? n - 1 : 0], b = this.pts[i + 2 <= n ? i + 2 : c ? i + 2 - n : n];
    tangent.subVectors(this.pts[i + 1], a).multiplyScalar(1 - t).add(tmp.subVectors(b, this.pts[i]).multiplyScalar(t)).normalize();
  }

  /** Distance along the rail of the point nearest `p`, or -1 if none is within `reach` sideways. */
  nearest(p: Vector3, reach: number, above: number, below: number): number {
    const { min, max } = this.box;
    if (p.x < min.x - reach || p.x > max.x + reach || p.z < min.z - reach || p.z > max.z + reach) return -1;
    let best = -1, bestD = Infinity;
    for (let i = 0; i + 1 < this.pts.length; i++) {
      const a = this.pts[i], b = this.pts[i + 1];
      if (Math.abs(a.x - p.x) > reach + 0.5 || Math.abs(a.z - p.z) > reach + 0.5) continue;
      const dx = b.x - a.x, dz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      const flat = Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t), y = p.y - a.y - (b.y - a.y) * t;
      if (flat > reach || y > above || y < -below) continue;
      if (flat < bestD) { bestD = flat; best = (i + t) * this.step; }
    }
    return best;
  }
}
const tmp = new Vector3();
