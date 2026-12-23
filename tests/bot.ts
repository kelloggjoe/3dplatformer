import { Game, TICK } from '../src/sim/game';
import { buildLevel } from '../src/sim/level';
import { IDLE, type Intent } from '../src/sim/player';
import { DEFAULTS } from '../src/sim/tuning';

/** Plays the time trial through the same intent interface a human uses. */
export class Bot {
  g = new Game(buildLevel(), { ...DEFAULTS });
  log: string[] = [];
  intents: Intent[] = [];
  private held = false;
  get p() { return this.g.player; }

  tick(i: Partial<Intent>) {
    const intent = { ...IDLE, ...i };
    this.intents.push(intent);
    this.g.step(intent);
    for (const e of this.g.events.splice(0)) {
      if (e.type === 'step') continue;
      const { x, y, z } = this.p.pos;
      this.log.push(`${this.g.trialTime.toFixed(2)} ${e.type}${e.move ? ':' + e.move : ''} @ ${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(1)}`);
    }
  }
  toward(x: number, z: number) {
    const dx = x - this.p.pos.x, dz = z - this.p.pos.z, d = Math.hypot(dx, dz) || 1;
    return { x: dx / d, z: dz / d };
  }
  /** Steer at a point until `done`. */
  go(x: number, z: number, done: () => boolean, extra: Partial<Intent> = {}, max = 900) {
    for (let n = 0; !done(); n++) {
      if (n > max || this.g.respawns) throw new Error(`stuck going to ${x},${z} in ${this.p.state} at ${this.p.pos.toArray().map((v) => v.toFixed(1))}\n${this.log.join('\n')}`);
      this.tick({ ...this.toward(x, z), jumpHeld: this.held, ...extra });
    }
  }
  jump(x: number, z: number) { this.held = true; this.tick({ ...this.toward(x, z), jump: true, jumpHeld: true }); }
  land(x: number, z: number) { this.go(x, z, () => this.p.grounded || this.p.state === 'mantle'); this.held = false; }
  wait(s: number) { for (let i = 0; i < s / TICK; i++) this.tick({}); }

  run() {
    const p = this.p, g = this.g;
    g.toStart();
    this.wait(0.2);
    // Two gaps.
    this.go(0, -30, () => p.pos.z < -21.5); this.jump(0, -30); this.land(0, -30);
    this.go(0, -45, () => p.pos.z < -33.5); this.jump(0, -42); this.land(0, -42);
    // Shaft.
    let side = 1;
    this.go(0.8, -49, () => p.pos.z < -48.4 || p.speed < 1 && p.pos.z < -47); this.jump(3, -49.2);
    while (p.pos.y < 7.6) {
      this.go(side * 4, -49.4, () => Math.abs(p.pos.x) > 1.6 && Math.sign(p.pos.x) === side && p.vel.y < 2);
      side = -side; this.jump(side * 4, -49.4);
    }
    this.go(0, -58, () => p.grounded);
    // Slide and fly.
    this.go(1, -58, () => p.pos.z < -57); this.go(9, -58, () => p.pos.x > 7);
    this.tick({ x: 1, crouch: true, crouchHeld: true });
    this.go(60, -58, () => p.pos.x > 46.2, { crouchHeld: true });
    this.jump(62, -58); this.land(62, -58);
    // Shuttle: wait for it to arrive, ride it across.
    const shuttle = g.level.movers[1].body, disc = g.level.movers[2].body;
    this.go(65, -54.5, () => Math.hypot(p.pos.x - 65, p.pos.z + 54.5) < 0.5);
    this.go(65, -54.5, () => shuttle.pos.z < -47.8 && shuttle.pos.z > shuttle.prevPos.z - 0.001, {}, 1200);
    this.go(65, -48, () => p.pos.z > -52.6); this.jump(65, -47); this.land(65, -47.5);
    this.go(65, 0, () => p.pos.z > shuttle.pos.z + 1.4 || p.pos.z > -35);
    while (shuttle.pos.z < -39.5) this.tick({});
    this.go(65, -30, () => p.pos.z > shuttle.pos.z + 1.9); this.jump(65, -30); this.land(65, -30);
    // Turntable.
    this.go(65, -18, () => p.pos.z > -26.5); this.jump(65, disc.pos.z); this.land(65, disc.pos.z);
    this.go(65, -5, () => p.pos.z > -14.6); this.jump(65, -7); this.land(65, -7);
    // Spring to the shelf.
    this.go(61, -5.5, () => p.move === 'Spring' && !p.grounded);
    this.go(50, -5.5, () => p.grounded);
    // Pillars, then home.
    for (const [edge, x, z] of [[44.4, 39, -5.5], [38.2, 33.5, -7.5], [32.8, 28, -5.5]]) {
      this.go(x, z, () => p.pos.x < edge); this.jump(x, z); this.land(x, z);
    }
    this.go(12, -5.5, () => p.pos.x < 27.2); this.jump(12, -5.5);
    this.go(12, -5.5, () => g.finished !== null);
    return g.finished!.time;
  }
}
