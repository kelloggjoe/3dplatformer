import { Frame } from './frame';
import { Quaternion, Vector3, type BufferGeometry } from 'three';

/** Triangle mesh with a flat BVH. All queries are in the mesh's local space. */
export class Collider {
  readonly tris: Float32Array;
  readonly normals: Float32Array;
  readonly radius: number;
  private bounds: number[] = [];
  /** Per node: [left, right] for inner nodes, [~start, count] for leaves. */
  private links: number[] = [];
  private order: Uint32Array;

  constructor(geometry: BufferGeometry) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const p = g.getAttribute('position').array;
    const tris: number[] = [];
    const normals: number[] = [];
    let r2 = 0;
    for (let i = 0; i < p.length; i += 9) {
      const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2];
      const vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz);
      if (l < 1e-8) continue;
      for (let k = 0; k < 9; k++) tris.push(p[i + k]);
      for (let k = 0; k < 9; k += 3) r2 = Math.max(r2, p[i + k] ** 2 + p[i + k + 1] ** 2 + p[i + k + 2] ** 2);
      normals.push(nx / l, ny / l, nz / l);
    }
    this.tris = new Float32Array(tris);
    this.normals = new Float32Array(normals);
    this.radius = Math.sqrt(r2);
    this.order = Uint32Array.from({ length: normals.length / 3 }, (_, i) => i);
    this.build(0, this.order.length);
  }

  private build(start: number, end: number): number {
    const id = this.links.length / 2;
    this.links.push(0, 0);
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = start; i < end; i++) {
      const t = this.order[i] * 9;
      for (let k = 0; k < 9; k++) {
        const a = k % 3, v = this.tris[t + k];
        if (v < b[a]) b[a] = v;
        if (v > b[a + 3]) b[a + 3] = v;
      }
    }
    this.bounds.push(...b);
    if (end - start <= 4) {
      this.links[id * 2] = ~start;
      this.links[id * 2 + 1] = end - start;
      return id;
    }
    const size = [b[3] - b[0], b[4] - b[1], b[5] - b[2]];
    const axis = size.indexOf(Math.max(...size));
    const mid = (t: number) => this.tris[t * 9 + axis] + this.tris[t * 9 + 3 + axis] + this.tris[t * 9 + 6 + axis];
    this.order.subarray(start, end).sort((x, y) => mid(x) - mid(y));
    const half = (start + end) >> 1;
    this.links[id * 2] = this.build(start, half);
    this.links[id * 2 + 1] = this.build(half, end);
    return id;
  }

  /** Calls `visit` with each triangle whose node overlaps the box. */
  query(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, visit: (tri: number) => void) {
    const stack = [0], b = this.bounds;
    while (stack.length) {
      const n = stack.pop()!, o = n * 6;
      if (b[o] > x1 || b[o + 3] < x0 || b[o + 1] > y1 || b[o + 4] < y0 || b[o + 2] > z1 || b[o + 5] < z0) continue;
      const l = this.links[n * 2], r = this.links[n * 2 + 1];
      if (l < 0) for (let i = 0; i < r; i++) visit(this.order[~l + i]);
      else stack.push(l, r);
    }
  }

  /** Nearest front-facing hit. Returns the triangle index or -1; distance is left in `hitT`. */
  hitT = 0;
  raycast(o: Vector3, d: Vector3, maxT: number): number {
    let best = maxT, tri = -1;
    const T = this.tris, N = this.normals;
    const ex = o.x + d.x * maxT, ey = o.y + d.y * maxT, ez = o.z + d.z * maxT;
    this.query(
      Math.min(o.x, ex), Math.min(o.y, ey), Math.min(o.z, ez),
      Math.max(o.x, ex), Math.max(o.y, ey), Math.max(o.z, ez),
      (t) => {
        const nx = N[t * 3], ny = N[t * 3 + 1], nz = N[t * 3 + 2];
        const denom = nx * d.x + ny * d.y + nz * d.z;
        if (denom > -1e-7) return;
        const i = t * 9;
        const s = (nx * (T[i] - o.x) + ny * (T[i + 1] - o.y) + nz * (T[i + 2] - o.z)) / denom;
        if (s < 0 || s >= best) return;
        const px = o.x + d.x * s, py = o.y + d.y * s, pz = o.z + d.z * s;
        for (let k = 0; k < 3; k++) {
          const a = i + k * 3, c = i + ((k + 1) % 3) * 3;
          const ux = T[c] - T[a], uy = T[c + 1] - T[a + 1], uz = T[c + 2] - T[a + 2];
          const wx = px - T[a], wy = py - T[a + 1], wz = pz - T[a + 2];
          const side = nx * (uy * wz - uz * wy) + ny * (uz * wx - ux * wz) + nz * (ux * wy - uy * wx);
          if (side < -1e-5) return;
        }
        best = s;
        tri = t;
      },
    );
    this.hitT = best;
    return tri;
  }
}

/** A collider with a transform. `prev*` holds the last tick so riders can be carried exactly. */
export class Body {
  pos = new Vector3();
  quat = new Quaternion();
  prevPos = new Vector3();
  prevQuat = new Quaternion();
  inv = new Quaternion();
  /** Moves the body to where it should be at time `t`. Absent on static bodies. */
  motion?: (t: number, body: Body) => void;

  constructor(public collider: Collider, public kind: 'static' | 'mover' = 'static') {}

  advance(t: number) {
    if (!this.motion) return;
    this.prevPos.copy(this.pos);
    this.prevQuat.copy(this.quat);
    this.motion(t, this);
    this.inv.copy(this.quat).invert();
  }

  place(t: number) {
    this.advance(t);
    this.prevPos.copy(this.pos);
    this.prevQuat.copy(this.quat);
  }

  /** Where a point rigidly attached to this body last tick is now. */
  carry(p: Vector3): Vector3 {
    if (!this.motion) return p;
    return p.sub(this.prevPos).applyQuaternion(q.copy(this.prevQuat).invert()).applyQuaternion(this.quat).add(this.pos);
  }

  /** Yaw turned since last tick. */
  carryYaw(): number {
    if (!this.motion) return 0;
    q.copy(this.quat).multiply(q2.copy(this.prevQuat).invert());
    return 2 * Math.atan2(q.y, q.w);
  }

  velocityAt(p: Vector3, dt: number, out: Vector3): Vector3 {
    if (!this.motion) return out.set(0, 0, 0);
    // `p` is a current-tick point, so step back to where it was.
    out.copy(p).sub(this.pos).applyQuaternion(this.inv).applyQuaternion(this.prevQuat).add(this.prevPos);
    return out.subVectors(p, out).divideScalar(dt);
  }
}

export interface RayHit { t: number; point: Vector3; normal: Vector3; body: Body }
export interface Contact { depth: number; normal: Vector3; point: Vector3; body: Body }

const q = new Quaternion(), q2 = new Quaternion();
const lo = new Vector3(), ld = new Vector3(), a = new Vector3(), b = new Vector3();
const segP = new Vector3(), triP = new Vector3(), tmpS = new Vector3(), tmpT = new Vector3();
const A = new Vector3(), B = new Vector3(), C = new Vector3(), e1 = new Vector3(), e2 = new Vector3(), w = new Vector3();

export class CollisionWorld {
  bodies: Body[] = [];
  /** Queries are asked and answered in this frame. */
  frame = new Frame();
  prevFrame = new Frame();

  /** Nearest hit, optionally against a single body. */
  raycast(o: Vector3, d: Vector3, maxT: number, only?: Body): RayHit | null {
    const f = this.frame;
    if (!f.tilted) return this.cast(o, d, maxT, only);
    const h = this.cast(f.toWorld(o.clone()), f.dirToWorld(d.clone()), maxT, only);
    if (h) { f.toLocal(h.point); f.dirToLocal(h.normal); }
    return h;
  }

  private cast(o: Vector3, d: Vector3, maxT: number, only?: Body): RayHit | null {
    let best: RayHit | null = null;
    for (const body of this.bodies) {
      if (only && body !== only) continue;
      if (body.motion) {
        lo.subVectors(o, body.pos);
        const along = Math.max(0, Math.min(maxT, -lo.dot(d)));
        if (ld.copy(lo).addScaledVector(d, along).length() > body.collider.radius) continue;
        lo.applyQuaternion(body.inv);
        ld.copy(d).applyQuaternion(body.inv);
      } else { lo.copy(o); ld.copy(d); }
      const tri = body.collider.raycast(lo, ld, best ? best.t : maxT);
      if (tri < 0) continue;
      const t = body.collider.hitT;
      best = {
        t, body,
        point: new Vector3().copy(o).addScaledVector(d, t),
        normal: new Vector3().fromArray(body.collider.normals, tri * 3).applyQuaternion(body.quat),
      };
    }
    return best;
  }

  /** Deepest overlap between a capsule (segment p0-p1, radius r) and the world. */
  deepest(p0: Vector3, p1: Vector3, r: number): Contact | null {
    const f = this.frame;
    if (!f.tilted) return this.overlap(p0, p1, r);
    const c = this.overlap(f.toWorld(p0.clone()), f.toWorld(p1.clone()), r);
    if (c) { f.toLocal(c.point); f.dirToLocal(c.normal); }
    return c;
  }

  private overlap(p0: Vector3, p1: Vector3, r: number): Contact | null {
    let best: Contact | null = null;
    for (const body of this.bodies) {
      a.copy(p0); b.copy(p1);
      if (body.motion) {
        a.sub(body.pos); b.sub(body.pos);
        if (Math.min(a.length(), b.length()) > body.collider.radius + r + a.distanceTo(b)) continue;
        a.applyQuaternion(body.inv); b.applyQuaternion(body.inv);
      }
      const { tris, normals } = body.collider;
      body.collider.query(
        Math.min(a.x, b.x) - r, Math.min(a.y, b.y) - r, Math.min(a.z, b.z) - r,
        Math.max(a.x, b.x) + r, Math.max(a.y, b.y) + r, Math.max(a.z, b.z) + r,
        (t) => {
          A.fromArray(tris, t * 9); B.fromArray(tris, t * 9 + 3); C.fromArray(tris, t * 9 + 6);
          const n = t * 3;
          const da = (a.x - A.x) * normals[n] + (a.y - A.y) * normals[n + 1] + (a.z - A.z) * normals[n + 2];
          const db = (b.x - A.x) * normals[n] + (b.y - A.y) * normals[n + 1] + (b.z - A.z) * normals[n + 2];
          if (da * db < 0) {
            // The axis itself pierces the face: push back until the far end is clear.
            tmpS.lerpVectors(a, b, da / (da - db));
            if (pointTriangle(tmpS, triP).distanceToSquared(tmpS) < 1e-8) {
              const depth = r - Math.min(da, db);
              if (best && depth <= best.depth) return;
              best = {
                depth, body,
                normal: new Vector3().fromArray(normals, n).applyQuaternion(body.quat),
                point: triP.clone().applyQuaternion(body.quat).add(body.pos),
              };
              return;
            }
          }
          const d2 = segmentTriangle(a, b, segP, triP);
          if (d2 >= r * r) return;
          w.subVectors(segP, triP);
          // One-sided: overlaps seen from behind a face belong to some other face of the same solid.
          if (w.x * normals[n] + w.y * normals[n + 1] + w.z * normals[n + 2] < -1e-4) return;
          const d = Math.sqrt(d2), depth = r - d;
          if (best && depth <= best.depth) return;
          const normal = d > 1e-5 ? w.clone().divideScalar(d) : new Vector3().fromArray(normals, n);
          best = {
            depth, body,
            normal: normal.applyQuaternion(body.quat),
            point: triP.clone().applyQuaternion(body.quat).add(body.pos),
          };
        },
      );
    }
    return best;
  }
}

/** Closest points between segment p-q and the triangle A,B,C (module scratch). Returns squared distance. */
function segmentTriangle(p: Vector3, q_: Vector3, outS: Vector3, outT: Vector3): number {
  pointTriangle(p, outT);
  outS.copy(p);
  let best = p.distanceToSquared(outT);
  if (p.distanceToSquared(q_) < 1e-10) return best;
  const take = (d2: number) => { if (d2 < best) { best = d2; outS.copy(tmpS); outT.copy(tmpT); } };
  pointTriangle(q_, tmpT); tmpS.copy(q_);
  take(tmpS.distanceToSquared(tmpT));
  take(segmentSegment(p, q_, A, B, tmpS, tmpT));
  take(segmentSegment(p, q_, B, C, tmpS, tmpT));
  take(segmentSegment(p, q_, C, A, tmpS, tmpT));
  return best;
}

function pointTriangle(p: Vector3, out: Vector3) {
  e1.subVectors(B, A); e2.subVectors(C, A); w.subVectors(p, A);
  const d1 = e1.dot(w), d2 = e2.dot(w);
  if (d1 <= 0 && d2 <= 0) return out.copy(A);
  w.subVectors(p, B);
  const d3 = e1.dot(w), d4 = e2.dot(w);
  if (d3 >= 0 && d4 <= d3) return out.copy(B);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return out.copy(A).addScaledVector(e1, d1 / (d1 - d3));
  w.subVectors(p, C);
  const d5 = e1.dot(w), d6 = e2.dot(w);
  if (d6 >= 0 && d5 <= d6) return out.copy(C);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return out.copy(A).addScaledVector(e2, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return out.lerpVectors(B, C, (d4 - d3) / (d4 - d3 + d5 - d6));
  const k = 1 / (va + vb + vc);
  return out.copy(A).addScaledVector(e1, vb * k).addScaledVector(e2, vc * k);
}

function segmentSegment(p1: Vector3, q1: Vector3, p2: Vector3, q2_: Vector3, c1: Vector3, c2: Vector3): number {
  e1.subVectors(q1, p1); e2.subVectors(q2_, p2); w.subVectors(p1, p2);
  const aa = e1.dot(e1), ee = e2.dot(e2), f = e2.dot(w), c = e1.dot(w), bb = e1.dot(e2);
  const den = aa * ee - bb * bb;
  const cl = (x: number) => Math.max(0, Math.min(1, x));
  let s = den > 1e-9 ? cl((bb * f - c * ee) / den) : 0;
  let t = (bb * s + f) / ee;
  if (t < 0) { t = 0; s = cl(-c / aa); } else if (t > 1) { t = 1; s = cl((bb - c) / aa); }
  c1.copy(p1).addScaledVector(e1, s);
  c2.copy(p2).addScaledVector(e2, t);
  return c1.distanceToSquared(c2);
}
