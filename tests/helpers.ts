import { BoxGeometry, BufferGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Body, Collider, CollisionWorld } from '../src/sim/collision';
import { IDLE, Player, type Intent } from '../src/sim/player';
import { DEFAULTS, type Tuning } from '../src/sim/tuning';

export const DT = 1 / 120;
export const boxGeo = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  new BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
export const FLOOR = boxGeo(-100, -2, -100, 100, 0, 100);

/** A player in a purpose-built scene, driven tick by tick. */
export class Rig {
  world = new CollisionWorld();
  p: Player;
  t = 0;
  log: string[] = [];
  constructor(geos: BufferGeometry[] = [FLOOR], tuning: Partial<Tuning> = {}, start = new Vector3(0, 0, 0)) {
    this.world.bodies.push(new Body(new Collider(mergeGeometries(geos)!)));
    this.p = new Player(this.world, { ...DEFAULTS, ...tuning });
    this.p.spawn(start, 0);
  }
  mover(g: BufferGeometry, motion: (t: number, b: Body) => void) {
    const b = new Body(new Collider(g), 'mover');
    b.motion = motion;
    b.place(0);
    this.world.bodies.push(b);
    return b;
  }
  step(i: Partial<Intent> = {}, n = 1) {
    for (let k = 0; k < n; k++) {
      this.t += DT;
      for (const b of this.world.bodies) b.advance(this.t);
      // Press flags only last one tick.
      this.p.step(DT, { ...IDLE, ...i, ...(k ? { jump: false, crouch: false, dive: false, lasso: false } : {}) });
      for (const e of this.p.events.splice(0)) this.log.push(e.move ? `${e.type}:${e.move}` : e.type);
    }
    return this;
  }
  until(cond: () => boolean, i: Partial<Intent> = {}, max = 600) {
    let n = 0;
    while (!cond()) { this.step(n === 0 ? i : { ...i, jump: false, crouch: false, dive: false, lasso: false }); if (++n > max) throw new Error(`timed out in ${this.p.state} at ${this.p.pos.toArray()}`); }
    return n * DT;
  }
}
