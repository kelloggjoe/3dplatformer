import type { Vector3 } from 'three';
import { Game, TICK } from './game';
import type { Level } from './level';
import { IDLE, type Intent } from './player';
import type { Rail } from './rail';
import { DEFAULTS } from './tuning';

type P = { x: number; z: number };

/**
 * Plays through the same intents a person would send. Course sections script it to prove they can be
 * finished, and those runs double as the ghost you race before setting a time of your own.
 */
export class Bot {
  g: Game;
  log: string[] = [];
  moves = new Map<string, number>();
  intents: Intent[] = [];
  protected held = false;
  constructor(level: Level) { this.g = new Game(level, { ...DEFAULTS }); }
  get p() { return this.g.player; }

  tick(i: Partial<Intent>) {
    const intent = { ...IDLE, ...i };
    this.intents.push(intent);
    this.g.step(intent);
    for (const e of this.g.events.splice(0)) {
      if (e.type === 'step') continue;
      const { x, y, z } = this.p.pos, key = e.move ?? e.type;
      this.moves.set(key, (this.moves.get(key) ?? 0) + 1);
      this.log.push(`${this.g.trialTime.toFixed(2)} ${e.type}${e.move ? ':' + e.move : ''} @ ${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(1)}`);
    }
  }
  fail(why: string): never {
    throw new Error(`${why}: ${this.p.state} at ${this.p.pos.toArray().map((v) => v.toFixed(1))}\n${this.log.slice(-14).join('\n')}`);
  }
  toward(x: number, z: number) {
    const dx = x - this.p.pos.x, dz = z - this.p.pos.z, d = Math.hypot(dx, dz) || 1;
    return { x: dx / d, z: dz / d };
  }
  /** Steer at a point until `done`. */
  go(x: number, z: number, done: () => boolean, extra: Partial<Intent> = {}, max = 900) {
    for (let n = 0; !done(); n++) {
      if (n > max || this.g.respawns) this.fail(`stuck going to ${x.toFixed(1)},${z.toFixed(1)}`);
      this.tick({ ...this.toward(x, z), jumpHeld: this.held, ...extra });
    }
  }
  jump(x: number, z: number) { this.held = true; this.tick({ ...this.toward(x, z), jump: true, jumpHeld: true }); }
  land(x: number, z: number) { this.go(x, z, () => this.p.grounded); this.held = false; }
  wait(s: number) { for (let i = 0; i < s / TICK; i++) this.tick({}); }
  waitFor(done: () => boolean) { for (let n = 0; !done(); n++) { if (n > 3000 || this.g.respawns) this.fail('waited too long'); this.tick({}); } }

  // ── Course vocabulary. Each ends standing, unless it says otherwise. ──

  /** Cross a planet's surface to `to`, jumping any beam that comes close. */
  roam(to: Vector3, done: () => boolean, still = false) {
    const p = this.p, d = to.clone();
    for (let n = 0; !done(); n++) {
      if (n > 1500 || this.g.respawns) this.fail('lost on a planet');
      const f = this.g.world.frame;
      f.dirToLocal(d.copy(to).sub(p.at)).setY(0).normalize();
      const at = p.at, near = this.g.level.lasers.some((l) => l.move && l.a.clone().add(l.b).multiplyScalar(0.5).distanceTo(at) < 3.3);
      const go = still && p.at.distanceTo(to) < 1 ? 0 : 1;
      this.tick({ x: d.x * go, z: d.z * go, jump: near && p.grounded, jumpHeld: !p.grounded });
    }
  }
  /** Run until level with a point. */
  runTo(p: P, extra: Partial<Intent> = {}) {
    const d = this.toward(p.x, p.z);
    this.go(p.x + d.x * 3, p.z + d.z * 3, () => (p.x - this.p.pos.x) * d.x + (p.z - this.p.pos.z) * d.z <= 0, extra);
  }
  jumpTo(p: P) { this.jump(p.x, p.z); this.land(p.x, p.z); }
  longTo(p: P) {
    for (let i = 0; i < 4; i++) this.tick({ ...this.toward(p.x, p.z), crouch: i === 0, crouchHeld: true });
    this.tick({ ...this.toward(p.x, p.z), crouchHeld: true, jump: true, jumpHeld: true });
    this.land(p.x, p.z);
  }
  diveTo(p: P) {
    this.jump(p.x, p.z);
    this.go(p.x, p.z, () => this.p.vel.y < -6);
    this.tick({ ...this.toward(p.x, p.z), dive: true });
    this.land(p.x, p.z);
  }
  /** Leap for a hook and swing along `hooks`, letting go toward `then`. Ends in the air. */
  swing(hooks: Vector3[], then: P) {
    const p = this.p;
    hooks.forEach((h, i) => {
      this.go(h.x, h.z, () => p.target?.pos === h && p.vel.y < 3);
      this.tick({ ...this.toward(h.x, h.z), lasso: true, jumpHeld: true });
      if (p.state !== 'swing') this.fail('lasso missed');
      const aim = hooks[i + 1] ?? then;
      this.go(aim.x, aim.z, () => {
        const d = this.toward(aim.x, aim.z);
        return (p.pos.x - h.x) * d.x + (p.pos.z - h.z) * d.z > p.rope * 0.68;
      });
      this.jump(aim.x, aim.z);
    });
  }
  /** Steer until riding `r`. */
  board(r: Rail) {
    for (let n = 0; this.p.rail !== r; n++) {
      if (n > 600 || this.g.respawns) this.fail('missed the rail');
      // Aim a little ahead of the closest point, so we always land facing along it.
      let k = 0, best = Infinity;
      r.pts.forEach((q, i) => { const d = (q.x - this.p.pos.x) ** 2 + (q.z - this.p.pos.z) ** 2; if (d < best) { best = d; k = i; } });
      const q = r.pts[Math.min(r.pts.length - 1, Math.max(8, k + 8))];
      this.tick({ ...this.toward(q.x, q.z), jumpHeld: this.held });
    }
    this.held = false;
  }
  ride(r: Rail, s: number) { this.waitFor(() => this.p.rail !== r || this.p.railS >= s); if (this.p.rail !== r) this.fail('fell off the rail'); }
  rideOff(r: Rail) { this.waitFor(() => this.p.rail !== r); }
  /** Jump from the rail along `dir` and catch `to`. */
  hop(dir: P, to: Rail) {
    this.tick({ x: dir.x, z: dir.z, jump: true, jumpHeld: true });
    for (let n = 0; this.p.rail !== to; n++) { if (n > 240 || this.g.respawns) this.fail('hop missed'); this.tick({ x: dir.x, z: dir.z, jumpHeld: true }); }
  }
  /** Open the poncho (from the air) and fly through each point; ends still gliding. */
  glide(points: P[]) {
    const p = this.p, aim = points[0];
    if (p.state !== 'glide') {
      this.go(aim.x, aim.z, () => p.vel.y < 0.5);
      this.held = false;
      for (let i = 0; i < 2; i++) this.tick(this.toward(aim.x, aim.z));
      this.jump(aim.x, aim.z);
      this.go(aim.x, aim.z, () => p.state === 'glide', {}, 60);
    }
    for (const q of points) this.runTo(q, { jumpHeld: true });
  }
  drop(p: P) { this.held = false; this.land(p.x, p.z); }
}
