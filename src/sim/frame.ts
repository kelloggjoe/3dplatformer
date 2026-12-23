import { Quaternion, Vector3 } from 'three';

/**
 * The orientation the player's simulation runs in. On a planet "up" points away from its centre, so instead
 * of teaching every move about arbitrary gravity, the world is viewed through a frame whose +y is always up.
 * world = q · local + o. Away from planets it is the identity and costs nothing.
 */
export class Frame {
  q = new Quaternion();
  inv = new Quaternion();
  o = new Vector3();
  tilted = false;

  reset() { this.q.identity(); this.inv.identity(); this.o.set(0, 0, 0); this.tilted = false; }
  copy(f: Frame) { this.q.copy(f.q); this.inv.copy(f.inv); this.o.copy(f.o); this.tilted = f.tilted; return this; }
  toWorld(v: Vector3) { return this.tilted ? v.applyQuaternion(this.q).add(this.o) : v; }
  toLocal(v: Vector3) { return this.tilted ? v.sub(this.o).applyQuaternion(this.inv) : v; }
  dirToWorld(v: Vector3) { return this.tilted ? v.applyQuaternion(this.q) : v; }
  dirToLocal(v: Vector3) { return this.tilted ? v.applyQuaternion(this.inv) : v; }

  /** Take on orientation `q`, keeping the local point `p` where it is in the world. */
  turnAbout(p: Vector3, q: Quaternion) {
    const w = this.toWorld(p.clone());
    this.q.copy(q).normalize();
    this.inv.copy(this.q).invert();
    this.o.copy(w).sub(p.clone().applyQuaternion(this.q));
    this.tilted = true;
  }

  /** Part-way from `a` to `b`, which share the world position of local point `p`. For drawing between ticks. */
  between(a: Frame, b: Frame, p: Vector3, t: number) {
    this.copy(b);
    if (!a.tilted && !b.tilted) return this;
    const w = a.toWorld(p.clone());
    this.q.slerpQuaternions(a.q, b.q, t);
    this.inv.copy(this.q).invert();
    this.o.copy(w).sub(p.clone().applyQuaternion(this.q));
    this.tilted = true;
    return this;
  }
}
