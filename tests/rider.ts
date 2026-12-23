import { Vector3 } from 'three';
import { Adventure, fresh, type HubLevel, type Progress } from '../src/sim/adventure';
import { Bot } from '../src/sim/bot';
import { DEFAULTS } from '../src/sim/tuning';
import { buildHub } from '../src/sim/hubs';

type P = { x: number; z: number };
export const at = (x: number, z: number): P => ({ x, z });

/** The bot, on an adventure: starts at the hub's front door with whatever gear the save says. */
export class Rider extends Bot {
  a: Adventure;
  constructor(hub: number, progress: Partial<Progress> = {}) {
    const a = new Adventure(buildHub(hub), { ...DEFAULTS }, { ...fresh(), ...progress });
    super(a);
    this.a = a;
    this.wait(0.3);
  }
  get hub(): HubLevel { return this.a.hub; }
  hat(id: string) { return this.hub.hats.find((h) => h.id === id)!; }
  has(id: string) { return this.a.has(this.hat(id)); }
  held0() { this.held = false; }
  /** Run through a list of points. */
  path(...q: [number, number][]) { for (const [x, z] of q) this.runTo(at(x, z)); }
  stop() { this.waitFor(() => this.p.grounded && this.p.speed < 0.1); }
  /** Pull up before a spot, then ease onto it. */
  settle(x: number, z: number, near = 0.25) {
    for (let n = 0; Math.hypot(x - this.p.pos.x, z - this.p.pos.z) > near; n++) {
      if (n > 1500) this.fail(`can't settle at ${x},${z}`);
      const d = Math.hypot(x - this.p.pos.x, z - this.p.pos.z), t = this.toward(x, z), k = Math.min(1, Math.max(0.25, d / 2.5));
      this.tick({ x: t.x * k, z: t.z * k });
    }
    this.stop();
  }
  /** Jump on the spot and ground pound. */
  pound() {
    this.stop();
    this.tick({ jump: true, jumpHeld: true });
    for (let i = 0; i < 24; i++) this.tick({ jumpHeld: true });
    this.tick({ crouch: true, crouchHeld: true });
    this.waitFor(() => this.p.state === 'poundLand');
    this.waitFor(() => this.p.state === 'run');
  }
  /** Double jump onto something. `back` is run-up. */
  hop2(p: P) { this.jumpTo(p); this.jumpTo(p); }
  backflip(p: P) {
    this.stop();
    const t = this.toward(p.x, p.z);
    for (let i = 0; i < 3; i++) this.tick({ x: -t.x * 0.4, z: -t.z * 0.4 });
    this.tick({ crouch: true, crouchHeld: true });
    for (let i = 0; i < 6; i++) this.tick({ crouchHeld: true });
    this.tick({ crouchHeld: true, jump: true, jumpHeld: true });
    this.go(p.x, p.z, () => this.p.grounded, { jumpHeld: true });
  }
  /** Walk onto a launch pad and wait to come down. */
  pad(x: number, z: number) {
    this.go(x, z, () => this.p.state === 'fling');
    this.waitFor(() => this.p.grounded);
  }
  /** Bounce along drones, given as positions, then on to `end`. */
  drones(list: Vector3[], end: P) {
    const p = this.p;
    this.jump(list[0].x, list[0].z);
    list.forEach((d, i) => {
      const n = p.combo;
      this.held = true;
      this.go(d.x, d.z, () => p.combo > n || p.grounded, {}, 400);
      if (p.grounded) this.fail(`missed drone ${i}`);
    });
    this.go(end.x, end.z, () => p.grounded);
    this.held = false;
  }
  /** Climb a shaft by jumping between two points on facing walls until `top` is underfoot. */
  shaft(a: P, b: P, top: P, until: number) {
    const p = this.p, sides = [a, b];
    let k = 1, n = 0;
    this.jump(sides[k].x, sides[k].z);
    while (p.pos.y < until) {
      if (n++ > 20) this.fail('stuck in the shaft');
      const q = sides[k];
      this.go(q.x, q.z, () => p.state === 'wall' || (p.vel.y < 2 && Math.hypot(p.pos.x - q.x, p.pos.z - q.z) < 1.1), {}, 300);
      k = 1 - k;
      this.jump(sides[k].x, sides[k].z);
    }
    this.land(top.x, top.z);
  }
  take(id: string) { const h = this.hat(id); this.go(h.pos.x, h.pos.z, () => this.has(id) || (this.p.grounded && Math.abs(this.p.pos.y - h.pos.y) > 4), {}, 600); if (!this.has(id)) this.fail('nowhere near the hat'); }
}
