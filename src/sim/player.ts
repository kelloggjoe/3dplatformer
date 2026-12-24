import { Vector3 } from 'three';
import { Body, CollisionWorld } from './collision';
import type { Rail } from './rail';
import type { Tuning } from './tuning';

/** One tick of intent. `x`/`z` is the desired direction in world space with length 0..1. */
export interface Intent {
  x: number; z: number;
  jump: boolean; jumpHeld: boolean;
  crouch: boolean; crouchHeld: boolean;
  dive: boolean;
  lasso: boolean;
}
export const IDLE: Intent = { x: 0, z: 0, jump: false, jumpHeld: false, crouch: false, crouchHeld: false, dive: false, lasso: false };

export type State =
  | 'run' | 'skid' | 'crouch' | 'slide' | 'belly' | 'poundLand'
  | 'air' | 'dive' | 'poundStart' | 'pound' | 'wall' | 'steep'
  | 'ledge' | 'mantle' | 'swing' | 'glide' | 'grind'
  | 'wallrun' | 'roll' | 'ball' | 'fling';

export type Move =
  | 'Fall' | 'Jump' | 'Double jump' | 'Triple jump' | 'Long jump' | 'Backflip' | 'Side flip'
  | 'Wall jump' | 'Dive' | 'Rollout' | 'Ground pound' | 'Pound jump' | 'Ledge jump' | 'Spring' | 'Swing jump' | 'Glide' | 'Rail jump' | 'Rail grind'
  | 'Wall run' | 'Wall kick' | 'Roll' | 'Roll boost' | 'Bounce' | 'Launch' | 'Hurt';

/** Things that only happen in the story hubs. */
export type StoryEvent = 'ship' | 'board' | 'grindOpen' | 'rattle' | 'hiss' | 'clunk' | 'talk' | 'mumble' | 'moo' | 'jingle' | 'pinned' | 'horn' | 'cut' | 'pop' | 'boost' | 'smash' | 'strain' | 'splash' | 'note' | 'hat' | 'patch' | 'reveal' | 'star' | 'bell' | 'hurt' | 'boom' | 'bossHit' | 'bossStun' | 'windup' | 'charge' | 'crumble' | 'gear' | 'open' | 'leave' | 'poof' | 'tick' | 'lose' | 'begin' | 'win' | 'warn' | 'screech' | 'wind';

export interface GameEvent {
  type: 'jump' | 'land' | 'dive' | 'pound' | 'poundLand' | 'wallTouch' | 'ledge' | 'mantle' | 'skid' | 'slide' | 'step' | 'respawn' | 'spring' | 'gate' | 'finish' | 'start' | 'lasso' | 'glide' | 'grind' | 'zap'
    | 'wallrun' | 'roll' | 'bonk' | 'bounce' | 'fling' | StoryEvent;
  move?: Move;
  label?: string;
  pos: Vector3;
  power: number;
}

export interface Spring { pos: Vector3; radius: number; height: number; squash: number }

/** Something to lasso. Hooks fixed to a moving body are carried by it. */
export interface Hook { pos: Vector3; prev: Vector3; body?: Body; local?: Vector3; off?: boolean }

/** A column of rising air. It only lifts an open poncho. */
export interface Vent { pos: Vector3; radius: number; height: number; speed: number; on?: boolean; /** No plate at the bottom. */ bare?: boolean }

/** Stomp it to bounce. `down` counts the seconds until it's back. */
export interface Drone { pos: Vector3; prev: Vector3; home: Vector3; motion?: (t: number, d: Drone) => void; down: number; hit: number }
export const DRONE_R = 0.55;

/** Throws you along a fixed arc to `to`. */
export interface Launcher { pos: Vector3; radius: number; to: Vector3; height: number; time: number; off?: boolean;
  /** Which way there is something to see on arrival. */
  yaw?: number }

export const RADIUS = 0.38;
export const HEIGHT = 1.6;
export const LOW_HEIGHT = 0.95;
/** The capsule floats this far above the feet; anything lower is walked over instead of collided with. */
export const STEP = 0.36;
export const HANG = 1.35;
/** Height of the gripping hand above the feet: the end of the pendulum. */
export const GRIP = 1.5;
const WALKABLE = Math.cos((50 * Math.PI) / 180);
const SLIDE_MIN = 4;
const DEG = Math.PI / 180;

const DOWN = new Vector3(0, -1, 0);
const UP = new Vector3(0, 1, 0);
const v1 = new Vector3(), v2 = new Vector3(), v3 = new Vector3(), cap0 = new Vector3(), cap1 = new Vector3();

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
const approach = (x: number, to: number, by: number) => (x < to ? Math.min(to, x + by) : Math.max(to, x - by));

interface Ground { y: number; normal: Vector3; body: Body; steep: boolean }

export class Player {
  /** Feet position. */
  pos = new Vector3();
  prev = new Vector3();
  /** Velocity relative to `base`, the frame of whatever we stand on or jumped from. */
  vel = new Vector3();
  base = new Vector3();
  facing = 0;

  state: State = 'air';
  move: Move = 'Fall';
  stateTime = 0;
  airTime = 0;
  /** Height change absorbed by steps and snaps this tick; the view smooths it out. */
  stepPop = 0;

  ground: Body | null = null;
  normal = new Vector3(0, 1, 0);
  wallN = new Vector3();
  attached: Body | null = null;
  events: GameEvent[] = [];
  safe = new Vector3();
  springs: Spring[] = [];
  hooks: Hook[] = [];
  vents: Vent[] = [];
  rails: Rail[] = [];
  drones: Drone[] = [];
  launchers: Launcher[] = [];
  /** Bounces since last touching the ground. */
  combo = 0;
  /** Moves you haven't earned yet simply don't happen. */
  gear = { boots: true, poncho: true };
  /** Rail being ridden, distance along it, and which way. */
  rail: Rail | null = null;
  railS = 0;
  railDir = 1;
  /** The hook we're swinging from, and the one a lasso press would catch right now. */
  hook: Hook | null = null;
  target: Hook | null = null;
  rope = 0;

  chain = 0;
  private chainT = 0;
  private jumpBuf = 0;
  private diveBuf = 0;
  private crouchBuf = 0;
  private lassoBuf = 0;
  private glideArm = 0;
  private lastRail: Rail | null = null;
  private railCool = 0;
  /** Rail a hop is being guided onto. */
  private hopRail: Rail | null = null;
  private railOff = new Vector3();
  private lastHook: Hook | null = null;
  private hookCool = 0;
  private ropeTo = 0;
  private coyote = 0;
  private wallT = 0;
  private flipT = 0;
  private lock = 0;
  private ledgeCool = 0;
  private slideCool = 0;
  private awayT = 0;
  private safeT = 0;
  private gScale = 1;
  private lastWall = new Vector3();
  private sameWall = 0;
  private cuttable = false;
  private cut = false;
  private control = 1;
  /** Dives since the ground: one of your own, and one more out of a ground pound. Without the limit the two alternate for ever and you hang in the air. */
  private dived = 0;
  private groundVy = 0;
  /** True on ticks where a platform already moved us, so its velocity isn't applied twice at take-off. */
  private carried = false;
  /** Moving platform we jumped from, while we're still above it. */
  private launch: Body | null = null;
  private ducked = false;
  flight: { l: Launcher; a: Vector3; t: number } | null = null;
  private heldJump = false;
  private heldCrouch = false;
  private boostCool = 0;
  private ranOn = new Vector3();
  /** The best speed we've had in the air lately, and how long ago: a wall takes it off you before you can use it. */
  private rush = new Vector3(); private rushT = 0;
  private from = new Vector3();
  private to = new Vector3();
  private mantleDur = 0.25;
  private jumpFrom = new Vector3();
  private apexY = 0;
  private strideDist = 0;

  /** Measurements of the last completed jump. */
  last = { move: 'Fall' as Move, height: 0, distance: 0, time: 0 };

  constructor(private world: CollisionWorld, public T: Tuning) {}

  get speed() { return Math.hypot(this.vel.x, this.vel.z); }
  get grounded() { return this.ground !== null; }
  private get lowState() {
    const s = this.state;
    return s === 'crouch' || s === 'slide' || s === 'belly' || s === 'dive' || s === 'roll' || s === 'ball';
  }
  /** Ducked by choice, or because there's no room to unfold yet. */
  get low() { return this.lowState || this.ducked; }
  get height() { return this.low ? LOW_HEIGHT : HEIGHT; }

  spawn(p: Vector3, facing = this.facing) {
    this.flight = null; this.combo = 0;
    this.pos.copy(p); this.prev.copy(p); this.safe.copy(p);
    this.vel.set(0, 0, 0); this.base.set(0, 0, 0);
    this.facing = facing;
    this.ground = this.attached = this.launch = null;
    this.chain = this.jumpBuf = this.diveBuf = this.coyote = this.wallT = this.flipT = this.lock = this.lassoBuf = this.glideArm = 0;
    this.dived = 0; this.ducked = false;
    this.fall();
  }

  // ───────────────────────────── Tick ─────────────────────────────

  step(dt: number, inp: Intent) {
    const T = this.T;
    this.heldJump = inp.jumpHeld; this.heldCrouch = inp.crouchHeld;
    this.prev.copy(this.pos);
    this.stepPop = 0;

    const holder = this.ground ?? this.attached;
    this.carried = !!holder?.motion;
    if (holder?.motion) {
      holder.carry(this.pos);
      if (this.state === 'mantle') { holder.carry(this.from); holder.carry(this.to); }
      const yaw = holder.carryYaw();
      if (yaw) {
        this.facing = wrap(this.facing + yaw);
        this.vel.applyAxisAngle(UP, yaw);
        this.wallN.applyAxisAngle(UP, yaw);
      }
    }

    if (this.lowState) this.ducked = true;
    else if (this.ducked && this.canStand()) this.ducked = false;

    this.stateTime += dt;
    const tick = (x: number) => Math.max(0, x - dt);
    // Expire timers before taking new presses, so a press always gets its whole window.
    if (this.state !== 'mantle') this.jumpBuf = tick(this.jumpBuf);
    this.diveBuf = tick(this.diveBuf);
    this.crouchBuf = tick(this.crouchBuf);
    this.lassoBuf = tick(this.lassoBuf);
    this.hookCool = tick(this.hookCool);
    this.railCool = tick(this.railCool);
    this.glideArm = inp.jumpHeld && this.glideArm > 0 ? this.glideArm + dt : 0;
    this.chainT = tick(this.chainT);
    this.coyote = tick(this.coyote);
    this.wallT = tick(this.wallT);
    this.flipT = tick(this.flipT);
    this.lock = tick(this.lock);
    this.ledgeCool = tick(this.ledgeCool);
    this.slideCool = tick(this.slideCool);
    this.boostCool = tick(this.boostCool);
    // Even with a zero buffer, a press must survive the tick it arrives on.
    if (inp.jump) this.jumpBuf = Math.max(T.jumpBuffer, dt * 0.5);
    if (inp.dive) this.diveBuf = 0.12;
    if (inp.crouch) this.crouchBuf = 0.1;
    // Generous, so throwing a moment before a hook comes into range still catches it.
    if (inp.lasso) this.lassoBuf = 0.25;

    const m = Math.min(1, Math.hypot(inp.x, inp.z));
    const dir = v3.set(0, 0, 0).clone();
    if (m > 0.01) dir.set(inp.x, 0, inp.z).normalize();

    this.target = this.state === 'swing' ? null : this.findHook(dir, m);
    if (this.lassoBuf > 0 && this.target && this.tryLasso(dt, inp, dir, m)) return;

    this.followLaunch(dt);
    switch (this.state) {
      case 'run': case 'skid': this.run(dt, inp, dir, m); break;
      case 'crouch': this.crouch(dt, inp, dir, m); break;
      case 'slide': case 'belly': this.slide(dt, inp, dir, m); break;
      case 'poundLand': this.poundLand(dt, inp, dir, m); break;
      case 'air': case 'dive': this.air(dt, inp, dir, m); break;
      case 'poundStart': case 'pound': this.pound(dt, dir, m); break;
      case 'wall': this.wall(dt, inp, dir, m); break;
      case 'steep': this.steep(dt, inp, dir, m); break;
      case 'ledge': this.ledge(dt, inp, dir, m); break;
      case 'mantle': this.mantle(m, dir); break;
      case 'swing': this.swing(dt, inp, dir, m); break;
      case 'glide': this.glide(dt, inp, dir, m); break;
      case 'grind': this.grind(dt, inp, dir, m); break;
      case 'wallrun': this.wallRun(dt, inp, dir, m); break;
      case 'roll': this.roll(dt, inp, dir, m); break;
      case 'ball': this.ball(dt, inp, dir, m); break;
      case 'fling': this.fling(dt); break;
    }
    if (this.ground) this.trackSafe(dt); else this.apexY = Math.max(this.apexY, this.pos.y);
  }

  // ───────────────────────────── Launch pads ─────────────────────────────

  private takeLauncher(): boolean {
    for (const l of this.launchers) {
      const p = l.pos;
      if (l.off) continue;
      if (Math.abs(this.pos.y - p.y) > 0.6 || Math.hypot(this.pos.x - p.x, this.pos.z - p.z) > l.radius) continue;
      this.leaveGround(0);
      this.launch = null;
      this.begin('Launch', 1, 1, false);
      this.combo = 0; this.chain = 0;
      this.flight = { l, a: this.pos.clone(), t: 0 };
      this.set('fling');
      this.emit('fling', 1, 'Launch');
      return true;
    }
    return false;
  }

  /** Carried along an arc. Nothing can go wrong here, so there is nothing to steer. */
  private fling(dt: number) {
    const { l, a } = this.flight!;
    this.airTime += dt;
    const k = Math.min(1, (this.flight!.t += dt) / l.time), i = 1 - k;
    const c = a.clone().add(l.to).multiplyScalar(0.5); c.y = Math.max(a.y, l.to.y) + l.height * 2 + 4;
    const w = a.clone().multiplyScalar(i * i).addScaledVector(c, 2 * i * k).addScaledVector(l.to, k * k);
    const v = c.clone().sub(a).multiplyScalar(2 * i).addScaledVector(l.to.clone().sub(c), 2 * k).divideScalar(l.time);
    this.pos.copy(w);
    this.vel.copy(v);
    if (this.speed > 1) this.facing = this.turnTo(Math.atan2(this.vel.x, this.vel.z), 900 * DEG * dt);
    if (k < 1) return;
    this.flight = null;
    const sp = this.speed, keep = Math.min(sp, this.T.runSpeed) / (sp || 1);
    this.vel.x *= keep; this.vel.z *= keep; this.vel.y = Math.max(this.vel.y, -14);
    this.fall();
  }

  // ───────────────────────────── Tumbleweed roll ─────────────────────────────
  // Works like Super Mario Odyssey's: hold crouch and press the action button to go, press again for more speed,
  // let go of crouch to stand up. Jumping out of it is a long jump.

  private enterRoll() {
    this.chain = 0;
    this.move = 'Roll';
    this.boostCool = 0.2;
    this.set('roll');
    this.emit('roll', 1, 'Roll');
  }

  private startRoll(dt: number, inp: Intent, dir: Vector3, m: number, fast = false) {
    const T = this.T, sp = this.speed, start = fast ? T.rollBoostMax : T.rollSpeed;
    // A running start keeps its line. From a crouch you go where the stick points, or where you're facing.
    if (sp < SLIDE_MIN) {
      const x = m > 0.3 ? dir.x : Math.sin(this.facing), z = m > 0.3 ? dir.z : Math.cos(this.facing);
      this.vel.set(x, 0, z);
      this.facing = Math.atan2(x, z);
    }
    this.vel.setY(0).setLength(Math.max(sp, start));
    this.diveBuf = 0;
    this.enterRoll();
    this.roll(dt, inp, dir, m);
  }

  private roll(dt: number, inp: Intent, dir: Vector3, m: number): void {
    const T = this.T, n = this.normal, stand = this.canStand();
    if (stand && this.jumpBuf > 0) return this.jump(dt, inp, dir, m, 'Long jump');
    if (stand && !inp.crouchHeld) { this.set('run'); return this.run(dt, inp, dir, m); }
    this.vel.x += T.rollGravity * n.x * n.y * dt;
    this.vel.z += T.rollGravity * n.z * n.y * dt;
    let sp = this.speed;
    if (this.diveBuf > 0 && this.boostCool <= 0) {
      this.diveBuf = 0;
      this.boostCool = 0.2;
      sp = Math.max(sp, Math.min(T.rollBoostMax, sp + T.rollBoost));
      this.emit('roll', 2, 'Roll boost');
    }
    if (m > 0.1 && sp > 0.5) {
      const turn = wrap(Math.atan2(dir.x, dir.z) - Math.atan2(this.vel.x, this.vel.z)), rate = T.rollSteer * DEG * dt;
      // Steer with the stick; pulling back brakes.
      if (Math.abs(turn) > 2.2) sp -= 20 * dt;
      else this.vel.applyAxisAngle(UP, clamp(turn, -rate, rate));
    }
    sp -= T.rollDrag * (n.y > 0.985 ? 1 : 0.4) * dt;
    this.vel.setY(0).setLength(clamp(sp, 1e-4, T.rollMax));
    if (sp > 0.5) this.facing = this.turnTo(Math.atan2(this.vel.x, this.vel.z), 900 * DEG * dt);
    // Out of speed on level ground: back to a crouch. On a hill you just start rolling back down.
    if (sp < 3 && n.y > 0.966) this.set('crouch');
    this.ricochet(() => this.groundMove(dt));
  }

  /** Still curled up, having rolled off an edge or over a crest. */
  private ball(dt: number, inp: Intent, dir: Vector3, m: number): void {
    const T = this.T, stand = this.canStand();
    this.airTime += dt;
    if (stand && this.jumpBuf > 0 && this.coyote > 0) return this.jump(dt, inp, dir, m, 'Long jump');
    if (stand && !inp.crouchHeld) { this.set('air'); return this.air(dt, inp, dir, m); }
    if (this.diveBuf > 0 && !this.dived) return this.dive(dt, inp, dir, m);
    if (this.crouchBuf > 0) return this.startPound(dt, dir, m);
    if (!this.guideBounce(dt, dir, m)) {
      const c = this.control;
      this.control = 0.55 * c;
      this.airSteer(dt, dir, m);
      this.control = c;
    }
    const g = this.weight(inp);
    this.ricochet(() => this.fly(dt, g, T.maxFall));
  }

  /** Runs `move`; if a wall stopped us hard, come off it again instead. */
  private ricochet(move: () => void) {
    const x = this.vel.x + this.base.x, z = this.vel.z + this.base.z;
    move();
    if (this.state !== 'roll' && this.state !== 'ball') return;
    const lx = x - this.vel.x - this.base.x, lz = z - this.vel.z - this.base.z, lost = Math.hypot(lx, lz);
    if (lost < 3.5) return;
    const e = this.T.rollBounce;
    this.vel.x -= lx * e; this.vel.z -= lz * e;
    this.facing = Math.atan2(this.vel.x, this.vel.z);
    this.emit('bonk', clamp(lost / 20, 0.2, 1));
  }

  // ───────────────────────────── Bounce chain ─────────────────────────────

  /** Coming down on a drone throws us back up. Bouncing is worth more the longer it goes on. */
  private tryBounce(): boolean {
    if (this.vel.y > 1) return false;
    for (const d of this.drones) {
      if (d.down > 0) continue;
      const p = d.pos, y = this.pos.y - p.y;
      if (y > DRONE_R + 0.15 || y < -0.5 || Math.hypot(this.pos.x - p.x, this.pos.z - p.z) > DRONE_R + RADIUS + 0.12) continue;
      const T = this.T, ball = this.state === 'ball', slam = this.state === 'pound';
      this.combo++;
      d.down = 2.4; d.hit = 1;
      const h = (T.bounceHeight + T.bounceBonus * Math.min(5, this.combo - 1)) * (slam ? 1.5 : this.heldJump ? 1 : 0.6);
      this.pos.y = Math.max(this.pos.y, p.y + DRONE_R);
      this.jumpFrom.copy(this.pos); this.apexY = this.pos.y;
      this.begin('Bounce', h, 1, false);
      if (ball) this.set('ball');
      this.control = 1; this.chain = 0;
      this.lastWall.set(0, 0, 0); this.ranOn.set(0, 0, 0);
      this.emit('bounce', this.combo, 'Bounce');
      return true;
    }
    return false;
  }

  /** After a bounce, bends the arc onto the drone the stick is pointing at. */
  private guideBounce(dt: number, dir: Vector3, m: number): boolean {
    if (this.move !== 'Bounce' || m < 0.3 || !this.T.bounceAssist) return false;
    const to = new Vector3(), p = new Vector3();
    let best = Infinity, found = false;
    for (const d of this.drones) {
      if (d.down > 0) continue;
      p.copy(d.pos).sub(this.pos);
      const flat = Math.hypot(p.x, p.z), aim = (p.x * dir.x + p.z * dir.z) / (flat || 1);
      if (flat > 11 || Math.abs(p.y) > 6 || (aim < 0.7 && flat > 1)) continue;
      const score = flat * (2 - aim);
      if (score < best) { best = score; to.copy(p); found = true; }
    }
    if (!found) return false;
    const g = this.T.gravity, up = Math.max(0, this.vel.y), peak = (up * up) / (2 * g), drop = peak - to.y - DRONE_R;
    if (drop < 0) return false;
    const fg = g * this.T.fallGravity, v = Math.max(0, -this.vel.y);
    const time = Math.max(0.05, up / g + (Math.sqrt(v * v + 2 * fg * drop) - v) / fg);
    const cap = this.T.runSpeed * 1.35, wx = to.x / time, wz = to.z / time, k = Math.min(1, cap / (Math.hypot(wx, wz) || 1));
    this.steer(wx * k, wz * k, 60 * dt);
    this.facing = this.turnTo(Math.atan2(dir.x, dir.z), 480 * DEG * dt);
    return true;
  }

  // ───────────────────────────── Wall run ─────────────────────────────

  /** Brushing a wall at speed while pushing along it, rather than into it, turns into a run. */
  private tryWallRun(dir: Vector3, m: number): boolean {
    const T = this.T, slow = this.speed; let sp = Math.max(slow, this.rush.length());
    if (!this.gear.boots || T.wallRunTime <= 0 || m < 0.3 || sp < 5 || this.vel.y > 7 || this.vel.y < -14 || this.airTime < 0.08) return false;
    const from = this.rush.length() >= slow ? this.rush : this.vel;
    let fx = from.x / sp, fz = from.z / sp;
    for (const s of [1, -1]) for (const a of [0, 0.7]) {
      const c = Math.cos(a), k = Math.sin(a), d = new Vector3(-fz * s * c + fx * k, 0, fx * s * c + fz * k);
      const h = this.wallRay(d, 0.7, (RADIUS + 0.16) / Math.max(c, 0.5));
      if (!h || (h.body.motion && !h.body.grip)) continue;
      if (h.body.motion) {
        // Judge our speed against the wall's own.
        h.body.velocityAt(this.pos, 1 / 120, v1);
        const rx = this.vel.x - v1.x, rz = this.vel.z - v1.z;
        sp = Math.hypot(rx, rz);
        if (sp < 3 || sp > 18) return false;
        fx = rx / sp; fz = rz / sp;
      }
      const n = h.normal.clone().setY(0).normalize(), along = sp * Math.sqrt(Math.max(0, 1 - (fx * n.x + fz * n.z) ** 2));
      const push = dir.x * n.x + dir.z * n.z;
      // Which way along it we were going. Straight at it is a slide; anything with a slant to it is a run, however hard you lean in.
      const into = fx * n.x + fz * n.z, tx = fx - n.x * into, tz = fz - n.z * into, slant = Math.hypot(tx, tz);
      if (along < (h.body.motion ? 2.5 : 3.6) || slant < 0.34 || push > 0.3 || (dir.x * tx + dir.z * tz) / slant < (push < -0.94 ? -0.2 : 0) || this.ranOn.dot(n) > 0.9) continue;
      if (!this.wallRay(n.clone().negate(), 1.3, RADIUS + 0.4)) continue;
      v2.copy(this.pos).y += 0.2;
      if (this.world.raycast(v2, DOWN, 0.8)) return false;
      this.wallN.copy(n); this.ranOn.copy(n);
      this.attached = h.body.motion ? h.body : null;
      if (this.attached) { this.vel.x = fx * sp; this.vel.z = fz * sp; }
      else { this.vel.x = tx / slant * along; this.vel.z = tz / slant * along; }
      this.vel.addScaledVector(n, -(this.vel.x * n.x + this.vel.z * n.z));
      this.rush.set(0, 0, 0);
      this.vel.y = clamp(this.vel.y, T.wallRunLift, T.wallRunLift + 1.5);
      this.base.set(0, 0, 0);
      this.chain = 0; this.dived = 0;
      this.move = 'Wall run';
      this.set('wallrun');
      this.emit('wallrun', 1, 'Wall run');
      return true;
    }
    return false;
  }

  private wallRun(dt: number, inp: Intent, dir: Vector3, m: number): void {
    const T = this.T, n = this.wallN;
    this.airTime += dt;
    if (this.jumpBuf > 0) return this.wallKick(dt, inp, dir, m);
    const h = this.wallRay(n.clone().negate(), 0.7, RADIUS + 0.35), sp = this.speed;
    const push = m > 0.3 ? dir.dot(n) : 1;
    this.awayT = push > 0.75 || (m > 0.3 && sp > 0 && (dir.x * this.vel.x + dir.z * this.vel.z) / sp < -0.2) ? this.awayT + dt : 0;
    if (!h || sp < 4 || this.stateTime > T.wallRunTime || this.awayT > 0.16 || inp.crouch) {
      // Off the end with speed intact, and still time to kick.
      this.wallT = T.wallCoyote;
      this.letGo();
      this.move = 'Fall'; this.gScale = 1; this.cuttable = false; this.control = 1;
      this.set('air');
      return;
    }
    n.copy(h.normal).setY(0).normalize();
    this.ranOn.copy(n);
    this.pos.addScaledVector(n, RADIUS + 0.01 - h.t * Math.abs(h.normal.dot(n)));
    this.vel.addScaledVector(n, -(this.vel.x * n.x + this.vel.z * n.z));
    const flat = this.speed || 1, to = approach(flat, Math.max(T.wallRunSpeed, flat - 2 * dt), 24 * dt) / flat;
    this.vel.x *= to; this.vel.z *= to;
    this.facing = Math.atan2(this.vel.x, this.vel.z);
    this.fly(dt, T.wallRunGravity, T.maxFall);
  }

  /** Leaving a moving wall, its speed becomes ours. */
  private letGo() {
    if (this.attached?.motion) this.vel.add(this.attached.velocityAt(this.pos, 1 / 120, v1).setY(0));
    this.attached = null;
  }

  /** Off the wall and onward: running speed is kept, unlike a wall jump from a slide. */
  private wallKick(dt: number, inp: Intent, dir: Vector3, m: number) {
    const T = this.T, n = this.wallN.clone();
    this.letGo();
    this.jumpFrom.copy(this.pos); this.apexY = this.pos.y;
    this.lastWall.copy(n); this.sameWall = 0;
    this.begin('Wall kick', T.wallKickHeight, 1, true);
    this.vel.x += n.x * T.wallKickPush; this.vel.z += n.z * T.wallKickPush;
    this.facing = Math.atan2(this.vel.x, this.vel.z);
    this.lock = 0.42;
    this.control = 1; this.chain = 0;
    this.emit('jump', 1, 'Wall kick');
    this.air(dt, inp, dir, m);
  }

  /** Sent flying by something nasty. Steering comes back as you fall. */
  knock(x: number, z: number, up: number) {
    if (this.ground) this.leaveGround(0);
    this.attached = null;
    this.base.set(0, 0, 0);
    this.launch = null;
    this.begin('Hurt', 1, 1, false);
    this.vel.set(x, up, z);
    if (x || z) this.facing = Math.atan2(-x, -z);
    this.lock = 0.35; this.control = 0.7; this.chain = 0;
  }

  /** Thrown to an exact spot, out of whatever we were doing. */
  throwTo(to: Vector3, height: number, time: number) {
    if (this.ground) this.leaveGround(0);
    this.attached = null;
    this.launch = null;
    this.begin('Launch', 1, 1, false);
    this.combo = 0; this.chain = 0;
    this.flight = { l: { pos: this.pos.clone(), radius: 0, to, height, time }, a: this.pos.clone(), t: 0 };
    this.set('fling');
    this.emit('fling', 1, 'Launch');
  }

  /** Popped off the top of something. */
  hopOff(height: number) {
    if (this.ground) this.leaveGround(0);
    this.jumpFrom.copy(this.pos); this.apexY = this.pos.y;
    this.begin('Bounce', height, 1, false);
    this.control = 1;
  }

  private set(s: State) {
    if (s !== 'swing') this.hook = null;
    if (s !== 'grind') this.rail = null;
    if (this.state === s) return;
    this.state = s;
    this.stateTime = 0;
  }

  private emit(type: GameEvent['type'], power = 1, move?: Move) {
    this.events.push({ type, power, move, pos: this.pos.clone() });
  }

  // ───────────────────────────── Ground ─────────────────────────────

  private run(dt: number, inp: Intent, dir: Vector3, m: number): void {
    const T = this.T, sp = this.speed;

    if (this.jumpBuf > 0) return this.groundJump(dt, inp, dir, m);
    if (this.diveBuf > 0) return inp.crouchHeld ? this.startRoll(dt, inp, dir, m) : this.dive(dt, inp, dir, m);
    if (inp.crouchHeld) {
      if (sp > SLIDE_MIN) this.startSlide(); else this.set('crouch');
      return this.state === 'slide' ? this.slide(dt, inp, dir, m) : this.crouch(dt, inp, dir, m);
    }

    let vx = sp > 1e-4 ? this.vel.x / sp : Math.sin(this.facing);
    let vz = sp > 1e-4 ? this.vel.z / sp : Math.cos(this.facing);
    let speed = sp;
    const turn = m > 0 ? wrap(Math.atan2(dir.x, dir.z) - Math.atan2(vx, vz)) : 0;

    if (this.state === 'skid') {
      if (m < 0.1 || Math.abs(turn) < T.skidAngle * DEG * 0.7) this.set('run');
      else {
        speed -= T.skidDecel * dt;
        this.flipT = 0.12;
        if (speed < 1.5) {
          vx = dir.x; vz = dir.z; speed = 2.5;
          this.facing = Math.atan2(vx, vz);
          this.set('run');
        }
      }
    }
    if (this.state === 'run') {
      if (m > 0) {
        if (speed > T.runSpeed * 0.6 && Math.abs(turn) > T.skidAngle * DEG) {
          this.set('skid');
          this.emit('skid', speed / T.runSpeed);
        } else {
          const k = clamp(speed / T.runSpeed, 0, 1);
          const rate = (T.turnRateSlow + (T.turnRateFast - T.turnRateSlow) * k) * DEG * dt;
          const yaw = Math.atan2(vx, vz) + (speed < 2 ? turn : clamp(turn, -rate, rate));
          vx = Math.sin(yaw); vz = Math.cos(yaw);
          // Hills: a little slower up, a little faster down.
          const climb = this.grade(vx, vz);
          const target = T.runSpeed * m * (1 - T.slopeInfluence * clamp(climb, -0.7, 1));
          if (speed <= target) {
            const f = speed / target;
            speed = Math.min(target, speed + T.groundAccel * (1 - 0.65 * f * f) * dt);
          } else speed = Math.max(target, speed - (speed > T.runSpeed ? T.overspeedDecel : T.groundDecel) * dt);
        }
      } else speed = Math.max(0, speed - T.groundDecel * dt);
    }

    this.vel.set(vx * speed, 0, vz * speed);
    if (speed > 0.4) this.facing = Math.atan2(vx, vz);
    this.groundMove(dt);
    if (this.state === 'run' && this.ground) {
      this.strideDist += this.speed * dt;
      if (this.strideDist > 1.9) { this.strideDist = 0; this.emit('step', this.speed / T.runSpeed); }
    }
  }

  private crouch(dt: number, inp: Intent, dir: Vector3, m: number): void {
    if (this.jumpBuf > 0 && this.canStand()) return this.groundJump(dt, inp, dir, m);
    if (this.diveBuf > 0) return this.startRoll(dt, inp, dir, m);
    if (!inp.crouchHeld && this.canStand()) { this.set('run'); return this.run(dt, inp, dir, m); }
    if (this.normal.y < 0.966) { this.startSlide(); return this.slide(dt, inp, dir, m); }
    v1.copy(dir).multiplyScalar(2.8 * m);
    this.steer(v1.x, v1.z, (m > 0 ? 40 : this.T.groundDecel) * dt);
    if (m > 0) this.facing = this.turnTo(Math.atan2(dir.x, dir.z), 700 * DEG * dt);
    this.groundMove(dt);
  }

  private startSlide() {
    const sp = this.speed;
    if (sp > this.T.runSpeed * 0.75 && this.slideCool === 0) {
      this.vel.multiplyScalar((sp + this.T.slideBoost) / sp);
      this.slideCool = 0.9;
    }
    this.set('slide');
    this.emit('slide', sp / this.T.runSpeed);
  }

  private slide(dt: number, inp: Intent, dir: Vector3, m: number): void {
    const T = this.T, belly = this.state === 'belly';
    const stand = this.canStand();
    if (this.diveBuf > 0 && inp.crouchHeld) return this.startRoll(dt, inp, dir, m);
    if (stand) {
      if (this.jumpBuf > 0) {
        return belly ? this.jump(dt, inp, dir, m, 'Rollout') : this.groundJump(dt, inp, dir, m);
      }
      if (belly && this.diveBuf > 0 && this.stateTime > 0.08) { this.diveBuf = 0; return this.jump(dt, inp, dir, m, 'Rollout'); }
      if (!belly && !inp.crouchHeld) { this.set('run'); return this.run(dt, inp, dir, m); }
    }
    const n = this.normal;
    this.vel.x += T.slideGravity * n.x * n.y * dt;
    this.vel.z += T.slideGravity * n.z * n.y * dt;
    let sp = this.speed;
    if (sp > 1e-3) {
      if (m > 0) {
        const turn = wrap(Math.atan2(dir.x, dir.z) - Math.atan2(this.vel.x, this.vel.z));
        // Steer with the stick; pulling back brakes instead of spinning you round.
        const rate = T.slideSteer * DEG * dt;
        if (Math.abs(turn) < 2.2) this.vel.applyAxisAngle(UP, clamp(turn, -rate, rate));
        else sp -= 14 * dt;
      }
      const flat = n.y > 0.985;
      const next = clamp(sp - T.slideFriction * (belly ? 1.5 : 1) * (flat ? 1 : 0.4) * dt, 0, T.slideMax);
      this.vel.setY(0).setLength(Math.max(next, 1e-4));
      this.facing = this.turnTo(Math.atan2(this.vel.x, this.vel.z), 900 * DEG * dt);
      sp = next;
    }
    if (n.y > 0.966 && sp < (belly ? 3 : 1.6)) {
      this.set(stand && !inp.crouchHeld ? 'run' : 'crouch');
    }
    this.groundMove(dt);
  }

  private poundLand(dt: number, inp: Intent, dir: Vector3, m: number) {
    this.vel.set(0, 0, 0);
    if (this.jumpBuf > 0) return this.jump(dt, inp, dir, m, 'Pound jump');
    if (this.diveBuf > 0 && inp.crouchHeld) return this.startRoll(dt, inp, dir, m, true);
    if (this.stateTime > (m > 0 || this.diveBuf > 0 ? 0.12 : 0.24)) this.set('run');
    this.groundMove(dt);
  }

  /** Slope along a direction: positive uphill, as rise over run. */
  private grade(x: number, z: number) { return -(this.normal.x * x + this.normal.z * z) / this.normal.y; }

  private groundMove(dt: number) {
    const sp = this.speed;
    const g = sp > 1e-4 ? this.grade(this.vel.x / sp, this.vel.z / sp) : 0;
    // Travel along the surface at `sp`, so ramps don't add free speed.
    const k = 1 / Math.sqrt(1 + g * g);
    const prevVy = g * sp * k;
    const x0 = this.pos.x, y0 = this.pos.y, z0 = this.pos.z;
    this.sweep(this.vel.x * k * dt, 0, this.vel.z * k * dt);
    const travelled = Math.hypot(this.pos.x - x0, this.pos.z - z0);
    const expected = y0 + g * travelled;

    const snap = 0.3 + travelled * 1.3;
    const hit = this.probe(STEP + 0.02, snap);
    if (hit?.steep) {
      if (hit.y > y0 + 0.01) {
        // Too steep to walk up: treat the slope as a wall.
        v1.copy(hit.normal).setY(0).normalize();
        const into = Math.min(0, this.vel.dot(v1));
        this.vel.addScaledVector(v1, -into);
        this.pos.set(x0, y0, z0);
        this.groundVy = 0;
        return;
      }
      this.leaveGround(prevVy);
      this.onSteep(hit);
      return;
    }
    // Leave the surface at a crest or lip when climbing fast enough to fly.
    const newVy = hit ? -(hit.normal.x * this.vel.x + hit.normal.z * this.vel.z) / hit.normal.y : 0;
    if (!hit || (prevVy > 3 && newVy < prevVy - 4 && hit.y < expected - 0.005)) {
      if (!hit) this.coyote = this.T.coyoteTime;
      this.leaveGround(prevVy);
      if (this.state === 'slide' || this.state === 'run' || this.state === 'skid' || this.state === 'crouch' || this.state === 'poundLand') this.fall(true);
      else if (this.state === 'roll') { this.move = 'Roll'; this.cuttable = false; this.gScale = 1; this.control = 1; this.set('ball'); }
      else if (this.state === 'belly') this.set('dive');
      return;
    }
    if (hit.body !== this.ground) this.changeFrame(hit.body, dt);
    this.stepPop = Math.abs(hit.y - expected) > 0.03 ? hit.y - expected : 0;
    this.pos.y = hit.y;
    this.normal.copy(hit.normal);
    this.groundVy = newVy;
    this.checkSpring();
  }

  /** Keep world velocity continuous when stepping from one moving body to another. */
  private changeFrame(body: Body, dt: number) {
    if (this.ground?.motion) this.vel.add(this.ground.velocityAt(this.pos, dt, v1).setY(0));
    this.settleOn(body, dt);
    this.ground = body;
  }

  private leaveGround(vy: number, dt = 1 / 120) {
    if (this.ground) this.ground.velocityAt(this.pos, dt, this.base); else this.base.set(0, 0, 0);
    this.vel.y = vy + this.base.y * (this.base.y > 0 ? this.T.liftLaunch : 1);
    this.base.y = 0;
    this.launch = this.ground?.motion ? this.ground : null;
    this.ground = null;
    this.jumpFrom.copy(this.pos);
    this.apexY = this.pos.y;
    this.airTime = 0;
  }

  private canStand() {
    if (!this.low) return true;
    cap0.set(this.pos.x, this.pos.y + STEP + RADIUS, this.pos.z);
    cap1.set(this.pos.x, this.pos.y + HEIGHT - RADIUS, this.pos.z);
    return !this.world.deepest(cap0, cap1, RADIUS - 0.03);
  }

  /**
   * Above the platform we jumped from we move with it, so a standing jump comes down where it began even
   * if the platform slows or turns. Once clear, its speed becomes our own and ordinary air control applies.
   */
  private followLaunch(dt: number) {
    if (this.state !== 'air' && this.state !== 'dive' && this.state !== 'glide' && this.state !== 'poundStart' && this.state !== 'pound' && this.state !== 'ball') { this.launch = null; return; }
    if (this.launch && this.above(this.launch)) { this.launch.velocityAt(this.pos, dt, this.base).setY(0); return; }
    this.launch = null;
    this.vel.add(this.base);
    this.base.set(0, 0, 0);
  }

  private above(b: Body): boolean {
    for (let i = 0; i < 5; i++) {
      // The centre, then a little to each side so toes over the edge still count.
      v1.set(this.pos.x + (i === 1 ? 0.5 : i === 2 ? -0.5 : 0), this.pos.y + STEP, this.pos.z + (i === 3 ? 0.5 : i === 4 ? -0.5 : 0));
      if (this.world.raycast(v1, DOWN, 14, b)) return true;
    }
    return false;
  }

  /** Meeting an oncoming platform must not throw us along it faster than we were already going. */
  private settleOn(b: Body, dt: number) {
    if (!b.motion) return;
    const cap = Math.max(this.speed, this.T.runSpeed);
    this.vel.sub(b.velocityAt(this.pos, dt, v1).setY(0));
    if (this.speed > cap) { const k = cap / this.speed; this.vel.x *= k; this.vel.z *= k; }
  }

  private trackSafe(dt: number) {
    this.safeT += dt;
    if (this.safeT < 0.2 || this.ground?.motion || this.normal.y < 0.9) return;
    this.safeT = 0;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      v1.set(this.pos.x + Math.sin(a) * 0.9, this.pos.y + 0.6, this.pos.z + Math.cos(a) * 0.9);
      const h = this.world.raycast(v1, DOWN, 1.2);
      if (!h || h.normal.y < 0.9) return;
    }
    this.safe.copy(this.pos);
  }

  private checkSpring() {
    if (this.takeLauncher()) return true;
    for (const s of this.springs) {
      if (Math.abs(this.pos.y - s.pos.y) > 0.4 || Math.hypot(this.pos.x - s.pos.x, this.pos.z - s.pos.z) > s.radius) continue;
      const strong = this.state === 'pound' || this.state === 'poundLand';
      this.leaveGround(0);
      this.begin('Spring', s.height * (strong ? 1.35 : 1), 1, false);
      s.squash = 1;
      this.emit('spring', strong ? 1.4 : 1, 'Spring');
      return true;
    }
    return false;
  }

  // ───────────────────────────── Jumps ─────────────────────────────

  /** Picks which jump a grounded press means, from what the player is doing. */
  private groundJump(dt: number, inp: Intent, dir: Vector3, m: number) {
    const sp = this.speed;
    if (this.state === 'crouch' || this.state === 'slide') {
      return this.jump(dt, inp, dir, m, sp > SLIDE_MIN ? 'Long jump' : 'Backflip');
    }
    if (inp.crouchHeld && sp > SLIDE_MIN) return this.jump(dt, inp, dir, m, 'Long jump');
    if (this.flipT > 0 && m > 0.3) return this.jump(dt, inp, dir, m, 'Side flip');
    const chained = this.chainT > 0;
    if (chained && this.chain === 1) return this.jump(dt, inp, dir, m, 'Double jump');
    if (chained && this.chain === 2 && sp > this.T.runSpeed * 0.65) return this.jump(dt, inp, dir, m, 'Triple jump');
    return this.jump(dt, inp, dir, m, 'Jump');
  }

  private jump(dt: number, inp: Intent, dir: Vector3, m: number, move: Move) {
    const T = this.T;
    if (this.ground) this.leaveGround(Math.max(0, this.groundVy) * T.slopeLaunch, dt);
    else { this.vel.y = 0; this.jumpFrom.copy(this.pos); this.apexY = this.pos.y; }
    // Platforms and slopes add to a jump but never take away from it.
    const extra = Math.max(0, this.vel.y);
    const fx = Math.sin(this.facing), fz = Math.cos(this.facing);
    let height = T.jumpHeight, g = 1, cuttable = true;
    this.control = 1;
    let chain = 0;
    switch (move) {
      case 'Jump': chain = 1; break;
      case 'Double jump': height = T.jumpHeight2; chain = 2; break;
      case 'Triple jump': height = T.jumpHeight3; break;
      case 'Long jump': {
        height = T.longJumpHeight; g = T.longJumpGravity; cuttable = false; this.control = 0.45;
        const s = Math.max(T.longJumpSpeed, this.speed);
        this.vel.setY(0).setLength(s);
        this.facing = Math.atan2(this.vel.x, this.vel.z);
        break;
      }
      case 'Backflip':
        height = T.backflipHeight; this.control = 0.7;
        this.vel.set(-fx * 3.2, 0, -fz * 3.2);
        break;
      case 'Side flip':
        height = T.sideflipHeight; this.control = 0.8;
        this.vel.set(dir.x * 5.5, 0, dir.z * 5.5);
        this.facing = Math.atan2(dir.x, dir.z);
        break;
      case 'Rollout': height = T.rolloutHeight; cuttable = false; break;
      case 'Pound jump':
        height = T.poundJumpHeight;
        this.vel.set(dir.x * m * 4, 0, dir.z * m * 4);
        if (m > 0.3) this.facing = Math.atan2(dir.x, dir.z);
        break;
      case 'Ledge jump': this.vel.set(0, 0, 0); break;
    }
    this.begin(move, height, g, cuttable);
    this.vel.y += extra;
    this.chain = chain;
    this.emit('jump', height / T.jumpHeight, move);
    this.air(dt, inp, dir, m);
  }

  private begin(move: Move, height: number, gScale: number, cuttable: boolean) {
    this.move = move;
    this.gScale = gScale;
    this.cuttable = cuttable;
    this.cut = false;
    this.dived = 0;
    this.jumpBuf = this.coyote = this.wallT = this.flipT = this.chainT = this.crouchBuf = this.glideArm = 0;
    this.hopRail = null;
    this.airTime = 0;
    if (move === 'Spring') { this.control = 1; this.chain = 0; }
    this.vel.y = this.launchSpeed(height, gScale, cuttable);
    this.set('air');
    this.stateTime = 0;
  }

  /** Launch speed that peaks at exactly `h`, accounting for the reduced-gravity apex. */
  launchSpeed(h: number, gScale: number, hang: boolean) {
    const g = this.T.gravity * gScale, k = hang ? this.T.apexGravity : 1, va = hang ? this.T.apexSpeed : 0;
    const apex = (va * va) / (2 * g * k);
    return h > apex ? Math.sqrt(2 * g * (h - apex) + va * va) : Math.sqrt(2 * g * k * h);
  }

  private fall(keepChain = false) {
    this.move = 'Fall';
    this.gScale = 1; this.cuttable = false; this.cut = false; this.control = 1;
    this.airTime = 0;
    if (!keepChain) this.chain = 0;
    this.dived = 0;
    this.jumpFrom.copy(this.pos);
    this.apexY = this.pos.y;
    this.set('air');
  }

  private dive(dt: number, inp: Intent, dir: Vector3, m: number) {
    const T = this.T, fromGround = this.grounded;
    if (fromGround) this.leaveGround(0, dt);
    if (m > 0.2) this.facing = Math.atan2(dir.x, dir.z);
    const fx = Math.sin(this.facing), fz = Math.cos(this.facing);
    const s = Math.max(T.diveSpeed, this.vel.x * fx + this.vel.z * fz);
    this.vel.set(fx * s, fromGround ? T.diveLift * 0.8 : Math.max(this.vel.y * 0.4, T.diveLift), fz * s);
    this.move = 'Dive';
    this.gScale = 1; this.cuttable = false; this.control = 0.4;
    this.lock = 0; this.chain = 0;
    this.diveBuf = this.coyote = 0;
    this.set('dive');
    this.stateTime = 0;
    this.dived++;
    this.emit('dive', 1, 'Dive');
    this.air(dt, inp, dir, m);
  }

  // ───────────────────────────── Air ─────────────────────────────

  private air(dt: number, inp: Intent, dir: Vector3, m: number): void {
    const T = this.T;
    this.airTime += dt;

    if (this.jumpBuf > 0) {
      if (this.coyote > 0 && this.state === 'air') return this.groundJump(dt, inp, dir, m);
      if (this.airTime > 0.1 || this.wallT > 0) {
        const n = this.nearWall();
        if (n) return this.wallJump(dt, inp, dir, m, n);
      }
    }
    // A second press in the air arms the poncho. Merely holding the first jump never does, so full jumps keep their weight.
    if (inp.jump && this.gear.poncho && this.airTime > 0.05 && this.state === 'air') this.glideArm = dt;
    if (this.diveBuf > 0 && !this.dived) return this.dive(dt, inp, dir, m);
    if (this.crouchBuf > 0 && this.airTime <= 0.06 && this.speed > SLIDE_MIN && (this.move === 'Jump' || this.move === 'Double jump' || this.move === 'Triple jump')) {
      // Jump landed a hair before crouch: the player meant a long jump, not a ground pound.
      return this.jump(dt, inp, dir, m, 'Long jump');
    }
    if (this.crouchBuf > 0 && this.airTime > 0.06) {
      return this.startPound(dt, dir, m);
    }

    if (!this.guideHop(dt, dir, m) && !this.guideBounce(dt, dir, m)) this.airSteer(dt, dir, m);
    this.fly(dt, this.weight(inp), T.maxFall);
    if (this.grounded || this.state === 'steep' || this.state === 'fling') return;
    this.rushT += dt; if (this.rushT > 0.3 || this.airTime < 0.05 || this.speed >= this.rush.length()) { this.rush.set(this.vel.x, 0, this.vel.z); this.rushT = 0; }
    if (this.tryWallRun(dir, m)) return;
    if (this.tryRail()) return;
    // Over a vent simply holding jump is enough, at any height.
    if (inp.jumpHeld && this.state === 'air' && this.vel.y < (this.glideArm > 0.05 ? 6 : 0) && this.lift() > 0) return this.openPoncho();
    if (this.glideArm > 0.09 && this.vel.y < 0 && this.state === 'air') {
      // Too low to bother: leave the press buffered as a jump instead.
      v2.copy(this.pos).y += 0.2;
      if (!this.world.raycast(v2, DOWN, 1.4)) return this.openPoncho();
    }

    if (this.vel.y < 4 && this.airTime > 0.05 && this.ledgeCool === 0 && T.ledgeGrab > 0 && this.tryLedge(dir, m)) return;
    if (this.vel.y < 0.5 && this.airTime > 0.1) this.tryWall(dir, m);
  }

  /** Asymmetric gravity: normal rise, light apex, heavy fall, heavier still if jump is released early. */
  private weight(inp: Intent) {
    const T = this.T, g = T.gravity * this.gScale;
    if (this.cuttable && !inp.jumpHeld) this.cut = true;
    const hang = this.cuttable && !this.cut && Math.abs(this.vel.y) < T.apexSpeed;
    if (this.vel.y > 0) return g * (this.cut ? T.cutGravity : hang ? T.apexGravity : 1);
    return g * (hang ? T.apexGravity : T.fallGravity);
  }

  private startPound(dt: number, dir: Vector3, m: number) {
    this.crouchBuf = 0;
    this.set('poundStart');
    this.move = 'Ground pound';
    this.emit('pound', 1, 'Ground pound');
    this.pound(dt, dir, m);
  }

  // ───────────────────────────── Poncho glide ─────────────────────────────

  /** Speed of the rising air here, or 0. It fades over the last few metres, so you settle at the top instead of bouncing. */
  private lift() {
    let best = 0;
    if (!this.gear.poncho) return 0;
    for (const u of this.vents) {
      if (u.on === false) continue;
      const h = this.pos.y - u.pos.y;
      if (h < -0.5 || h > u.height || Math.hypot(this.pos.x - u.pos.x, this.pos.z - u.pos.z) > u.radius + 0.3) continue;
      best = Math.max(best, u.speed * Math.min(1, (u.height - h) / 3));
    }
    return best;
  }

  private openPoncho() {
    // The press stays buffered, so opening right above the floor still jumps on landing.
    this.glideArm = 0;
    this.move = 'Glide';
    this.gScale = 1; this.cuttable = false; this.control = 1;
    this.chain = 0;
    this.set('glide');
    this.emit('glide', 1, 'Glide');
  }

  private glide(dt: number, inp: Intent, dir: Vector3, m: number): void {
    const T = this.T, v = this.vel;
    if (!inp.jumpHeld) { this.set('air'); return this.air(dt, inp, dir, m); }
    this.airTime += dt;
    if (this.diveBuf > 0 && !this.dived) return this.dive(dt, inp, dir, m);
    if (this.crouchBuf > 0) return this.startPound(dt, dir, m);

    if (m > 0) {
      // Speed from a rail or slide carries into the glide and fades slowly, so entries at speed fly further.
      const along = v.x * dir.x + v.z * dir.z, t = Math.max(T.glideSpeed * m, Math.min(along, this.speed) - 2.5 * dt);
      this.steer(dir.x * t, dir.z * t, T.glideAccel * dt);
      this.facing = this.turnTo(Math.atan2(dir.x, dir.z), 320 * DEG * dt);
    } else this.steer(0, 0, 5 * dt);

    const want = this.lift() || -T.glideFall;
    v.y = approach(v.y, want, (v.y < (want > 0 ? 0 : -T.glideFall) ? 75 : 26) * dt);
    this.fly(dt, 0, T.maxFall);
    if (this.grounded || this.state !== 'glide') return;
    if (this.tryRail()) return;
    if (this.ledgeCool === 0 && T.ledgeGrab > 0 && this.tryLedge(dir, m)) return;
    if (v.y < 0.5) this.tryWall(dir, m);
  }

  // ───────────────────────────── Rails ─────────────────────────────

  private tryRail(): boolean {
    if (!this.gear.boots) return false;
    for (const r of this.rails) {
      if (r.hidden || (r === this.lastRail && this.railCool > 0)) continue;
      const s = r.nearest(this.pos, this.T.railReach, 0.3, 0.6);
      if (s < 0) continue;
      const p = new Vector3(), t = new Vector3();
      r.at(s, p, t);
      let along = (this.vel.x + this.base.x) * t.x + (this.vel.z + this.base.z) * t.z;
      if (Math.abs(along) < 1) along = Math.sin(this.facing) * t.x + Math.cos(this.facing) * t.z;
      const dir = along < 0 && !r.oneWay ? -1 : 1;
      // Catching the last step of a rail would only throw you off again.
      if (!r.closed && (dir > 0 ? r.length - s < 0.6 : s < 0.6)) continue;
      const sp = clamp(Math.max(Math.hypot(this.vel.x + this.base.x, this.vel.z + this.base.z), this.T.railSpeed * 0.75 * r.pace), 0, this.T.railMax * r.pace);
      // Coming down onto it, which on a climb can still mean going up.
      if (this.vel.y > 1.5 && this.vel.y > t.y * dir * sp - 0.5) continue;
      this.base.set(0, 0, 0);
      this.railOff.subVectors(this.pos, p);
      this.railS = s;
      this.railDir = dir;
      this.vel.copy(t).multiplyScalar(dir * sp);
      this.chain = 0;
      this.dived = 0;
      this.glideArm = 0;
      this.lastWall.set(0, 0, 0);
      this.ranOn.set(0, 0, 0);
      this.combo = 0;
      this.move = 'Rail grind';
      this.set('grind');
      this.rail = r;
      this.emit('grind', clamp(-this.vel.y / 20, 0, 1), 'Rail grind');
      return true;
    }
    return false;
  }

  private grind(dt: number, inp: Intent, dir: Vector3, m: number) {
    const T = this.T, r = this.rail!, p = new Vector3(), t = new Vector3();
    r.at(this.railS, p, t);
    t.multiplyScalar(this.railDir);
    let sp = this.vel.length();
    if (this.jumpBuf > 0) return this.railJump(dt, inp, dir, m, t, sp);
    if (this.diveBuf > 0) {
      // Up off the rail first, whatever the slope, and ready to catch it again on the way down.
      this.leaveRail();
      this.railCool = 0.12;
      this.vel.y = Math.max(0, this.vel.y);
      this.hopRail = m < 0.3 || (dir.x * t.x + dir.z * t.z) / (Math.hypot(t.x, t.z) || 1) > 0.5 ? r : null;
      if (this.hopRail) this.facing = Math.atan2(t.x, t.z);
      const rise = this.vel.y;
      this.dive(dt, inp, this.hopRail ? new Vector3(t.x, 0, t.z).normalize() : dir, m);
      if (this.state === 'dive') this.vel.y = Math.max(this.vel.y, rise + T.diveLift);
      return;
    }

    // Hills do the work; the stick leans you a little faster or slower, and you never stall.
    const lean = m > 0 ? (dir.x * t.x + dir.z * t.z) * m : 0;
    sp += -t.y * T.railGravity * dt;
    sp += (T.railSpeed * r.pace * (1 + lean * 0.25) - sp) * (1 - Math.exp(-0.7 * dt));
    sp = clamp(sp, T.railSpeed * 0.5 * r.pace, T.railMax * r.pace);
    this.railS += sp * this.railDir * dt;
    const done = !r.closed && (this.railS <= 0 || this.railS >= r.length);
    r.at(this.railS, p, t);
    t.multiplyScalar(this.railDir);
    this.railOff.multiplyScalar(Math.exp(-16 * dt));
    this.pos.copy(p).add(this.railOff);
    this.vel.copy(t).multiplyScalar(sp);
    this.facing = Math.atan2(t.x, t.z);
    if (!done) return;
    this.leaveRail();
    this.fall();
    this.coyote = T.coyoteTime;
  }

  /** Closest other rail on the given side, within hopping distance. */
  private railBeside(sx: number, sz: number): Rail | null {
    let best: Rail | null = null, bestD = 6.5;
    const p = new Vector3(), t = new Vector3();
    for (const r of this.rails) {
      if (r === this.lastRail || r.hidden) continue;
      const s = r.nearest(this.pos, 6.5, 4, 2.5);
      if (s < 0) continue;
      r.at(s, p, t);
      const d = (p.x - this.pos.x) * sx + (p.z - this.pos.z) * sz;
      if (d > 1 && d < bestD) { bestD = d; best = r; }
    }
    return best;
  }

  /** Bends a rail hop sideways so it meets the rail as it comes down. Forward speed is untouched. */
  private guideHop(dt: number, dir: Vector3, m: number): boolean {
    const r = this.hopRail;
    if (!r || (this.state !== 'air' && this.state !== 'dive')) return false;
    const s = r.nearest(this.pos, 7, 6, 1);
    const p = new Vector3(), t = new Vector3();
    if (s < 0 || (!r.closed && (s === 0 || s >= r.length - 0.01))) { this.hopRail = r.next; return false; }
    r.at(s, p, t);
    const flat = Math.hypot(t.x, t.z), sx = t.z / flat, sz = -t.x / flat;
    const off = (p.x - this.pos.x) * sx + (p.z - this.pos.z) * sz;
    // Steering firmly away from the rail always wins over the assist.
    if (m > 0.3 && Math.abs(off) < 2 && Math.abs(dir.x * sx + dir.z * sz) > 0.8 && (dir.x * sx + dir.z * sz) * off < -0.1) { this.hopRail = null; return false; }
    const g = this.T.gravity, up = Math.max(0, this.vel.y), peak = this.pos.y + (up * up) / (2 * g);
    const time = up / g + Math.sqrt((2 * Math.max(0.05, peak - p.y)) / (g * this.T.fallGravity));
    const now = this.vel.x * sx + this.vel.z * sz, want = clamp(off / Math.max(time, 0.05), -14, 14);
    const add = clamp(want - now, -160 * dt, 160 * dt);
    this.vel.x += sx * add; this.vel.z += sz * add;
    return true;
  }

  private leaveRail() { this.lastRail = this.rail; this.railCool = 0.3; }

  private railJump(dt: number, inp: Intent, dir: Vector3, m: number, t: Vector3, sp: number) {
    const T = this.T, flat = Math.hypot(t.x, t.z) || 1, fx = t.x / flat, fz = t.z / flat;
    this.leaveRail();
    // Forward speed is kept whole; pushing sideways adds a hop toward a neighbouring rail.
    const side = m > 0.3 ? dir.x * fz - dir.z * fx : 0;
    const hop = Math.abs(side) > 0.35 ? Math.sign(side) * T.railHop : 0;
    const rise = Math.max(0, this.vel.y);
    this.vel.set(fx * sp * flat + fz * hop, 0, fz * sp * flat - fx * hop);
    this.jumpFrom.copy(this.pos);
    this.apexY = this.pos.y;
    this.begin('Rail jump', T.railJumpHeight, 1, true);
    this.vel.y += rise * 0.6;
    // Straight jumps come back to this rail, even on a bend; sideways ones go to a neighbour if there is one.
    const lean = m > 0.3 ? dir.x * fx + dir.z * fz : 1;
    if (hop) this.hopRail = this.railBeside(fz * Math.sign(side), -fx * Math.sign(side));
    else if (lean > 0.3) this.hopRail = this.lastRail;
    this.lock = 0.2;
    this.emit('jump', 1, 'Rail jump');
    this.air(dt, inp, dir, m);
  }

  private airSteer(dt: number, dir: Vector3, m: number) {
    const T = this.T, v = this.vel, sp = this.speed;
    // Steering fades back in after a wall jump instead of snapping on.
    const lock = this.lock > 0 ? Math.max(0, 1 - this.lock / Math.max(T.wallJumpLock, 1e-3)) : 1;
    const c = this.control * lock * lock;
    if (m > 0) {
      const along = v.x * dir.x + v.z * dir.z;
      // Speed above the run cap is kept while you hold into it; it only decays gently.
      const target = Math.max(T.runSpeed * m, Math.min(along, sp) - T.airOverspeedDrag * dt);
      this.steer(dir.x * target, dir.z * target, T.airAccel * c * dt);
      if (this.state === 'air') {
        const rate = T.airTurnRate * DEG * c * dt * (this.move === 'Backflip' ? 0.3 : 1);
        this.facing = this.turnTo(Math.atan2(dir.x, dir.z), rate);
      }
    } else this.steer(0, 0, T.airDecel * c * dt);
  }

  /** Gravity plus motion for one airborne tick (exact for constant acceleration), then landing. */
  private fly(dt: number, g: number, terminal: number) {
    const vy = this.vel.y;
    const next = Math.max(-terminal, vy - g * dt);
    this.vel.y = next;
    const b = this.carried ? 0 : 1;
    this.sweep((this.vel.x + this.base.x * b) * dt, ((vy + next) / 2) * dt, (this.vel.z + this.base.z * b) * dt);
    // Judge by the speed we fell at, not what's left if the capsule already touched the floor.
    if (next > 0) return;
    if (this.tryBounce()) return;
    const hit = this.probe(Math.max(STEP, -next * dt + 0.06), 0);
    if (!hit) return;
    this.vel.y = Math.min(this.vel.y, next);
    if (hit.steep) this.onSteep(hit); else this.land(hit, dt);
  }

  private land(hit: Ground, dt: number) {
    const impact = -this.vel.y, was = this.state;
    this.last = {
      move: this.move,
      height: this.apexY - this.jumpFrom.y,
      distance: Math.hypot(this.pos.x - this.jumpFrom.x, this.pos.z - this.jumpFrom.z),
      time: this.airTime,
    };
    this.stepPop = hit.y - this.pos.y > 0.1 ? hit.y - this.pos.y : 0;
    this.pos.y = hit.y;
    this.vel.add(this.base);
    this.base.set(0, 0, 0);
    this.launch = null;
    this.settleOn(hit.body, dt);
    this.ground = hit.body;
    this.attached = null;
    this.lastWall.set(0, 0, 0);
    this.ranOn.set(0, 0, 0);
    this.combo = 0;
    this.normal.copy(hit.normal);
    this.groundVy = 0;
    const slope = hit.normal.y < 0.97;
    if (was === 'pound') {
      if (this.checkSpring()) return;
      this.emit('poundLand', 1);
      if (slope) {
        // Pounding a slope turns the drop into a slide.
        this.vel.set(hit.normal.x, 0, hit.normal.z).setLength(13);
        this.set('slide');
      } else { this.vel.set(0, 0, 0); this.set('poundLand'); }
      return;
    }
    if (was === 'dive' || was === 'ball' || this.crouchBuf > 0) {
      if (slope) this.vel.addScaledVector(hit.normal, -Math.min(0, this.vel.dot(hit.normal)));
    }
    this.vel.y = 0;
    if (this.checkSpring()) return;
    this.emit('land', clamp(impact / this.T.maxFall, 0, 1), this.move);
    if (this.chain > 0 && this.move !== 'Fall') this.chainT = this.T.chainWindow;
    this.set(was === 'dive' ? 'belly' : was === 'ball' ? 'roll' : 'run');
    // Keep holding crouch through a long jump and you land rolling.
    if (this.move === 'Long jump' && this.heldCrouch) this.enterRoll();
  }

  private pound(dt: number, dir: Vector3, m: number) {
    const T = this.T;
    this.airTime += dt;
    // Pressed a moment before impact with crouch held, dive is meant for the roll out of it.
    const early = this.heldCrouch && this.state === 'pound' && this.world.raycast(v2.copy(this.pos).setY(this.pos.y + 0.2), DOWN, 0.2 + T.poundSpeed * 0.08);
    if (this.diveBuf > 0 && !early && this.dived < 2) return this.dive(dt, IDLE, dir, m);
    this.vel.x = this.vel.z = this.base.x = this.base.z = 0;
    if (this.state === 'poundStart') {
      this.vel.y = 0;
      this.sweep(0, 1.6 * dt, 0);
      if (this.stateTime < T.poundDelay) return;
      this.set('pound');
    }
    this.vel.y = -T.poundSpeed;
    this.fly(dt, 0, T.poundSpeed);
  }

  // ───────────────────────────── Steep slopes ─────────────────────────────

  private onSteep(hit: Ground) {
    this.pos.y = hit.y;
    this.normal.copy(hit.normal);
    this.vel.add(this.base);
    this.base.set(0, 0, 0);
    this.vel.addScaledVector(hit.normal, -Math.min(0, this.vel.dot(hit.normal)));
    if (this.state !== 'steep') { this.chain = 0; this.set('steep'); this.emit('slide', 0.6); }
    this.facing = Math.atan2(hit.normal.x, hit.normal.z);
  }

  private steep(dt: number, inp: Intent, dir: Vector3, m: number) {
    this.airTime += dt;
    const n = this.normal;
    if (this.jumpBuf > 0) {
      v1.copy(n).setY(0).normalize();
      return this.wallJump(dt, inp, dir, m, v1.clone());
    }
    const along = this.T.gravity * 0.75;
    this.vel.x += n.x * n.y * along * dt + dir.x * m * 6 * dt;
    this.vel.z += n.z * n.y * along * dt + dir.z * m * 6 * dt;
    this.vel.y = -(n.x * this.vel.x + n.z * this.vel.z) / n.y;
    if (this.vel.length() > 18) this.vel.setLength(18);
    this.sweep(this.vel.x * dt, this.vel.y * dt, this.vel.z * dt);
    const hit = this.probe(STEP, 0.3);
    if (!hit) { this.fall(); return; }
    if (hit.steep) this.onSteep(hit); else this.land(hit, dt);
  }

  // ───────────────────────────── Walls ─────────────────────────────

  private wallRay(dir: Vector3, y: number, reach: number) {
    v2.set(this.pos.x, this.pos.y + y, this.pos.z);
    const h = this.world.raycast(v2, dir, reach);
    return h && Math.abs(h.normal.y) < 0.3 ? h : null;
  }

  /** Normal of a wall close enough to kick off, or null. */
  private nearWall(): Vector3 | null {
    if (this.wallT > 0) return this.wallN.clone();
    let best: Vector3 | null = null, bestT = Infinity;
    for (let i = 0; i < 12; i++) {
      const a = this.facing + (i / 12) * Math.PI * 2;
      const h = this.wallRay(v1.set(Math.sin(a), 0, Math.cos(a)), 0.7, RADIUS + this.T.wallReach);
      if (h && h.t < bestT) { bestT = h.t; best = h.normal.clone().setY(0).normalize(); this.attached = h.body; }
    }
    this.attached = null;
    return best;
  }

  private tryWall(dir: Vector3, m: number) {
    const into = m > 0.3 ? dir : null;
    if (!into) return;
    const h = this.wallRay(into, 0.6, (RADIUS + 0.08) / 0.5);
    if (!h || into.dot(h.normal) > -0.5) return;
    v1.copy(h.normal).setY(0).normalize();
    const flush = this.wallRay(v1.clone().negate(), 0.6, RADIUS + 0.08);
    if (!flush || !this.wallRay(v1.clone().negate(), 1.25, RADIUS + 0.12)) return;
    v2.copy(this.pos).y += 0.2;
    if (this.world.raycast(v2, DOWN, 0.8)) return;
    this.wallN.copy(v1);
    this.attached = h.body;
    this.awayT = 0;
    this.vel.add(this.base).setY(this.vel.y);
    this.base.set(0, 0, 0);
    this.chain = 0;
    this.set('wall');
    this.emit('wallTouch', 0.7);
  }

  private wall(dt: number, inp: Intent, dir: Vector3, m: number) {
    const T = this.T;
    this.airTime += dt;
    if (this.jumpBuf > 0) return this.wallJump(dt, inp, dir, m, this.wallN.clone());
    // Pulling away briefly doesn't drop you, so "away + jump" always reads as a wall jump.
    this.awayT = m > 0.3 && dir.dot(this.wallN) > 0.25 ? this.awayT + dt : 0;
    const back = v1.copy(this.wallN).negate().clone();
    const h = this.wallRay(back, 0.6, RADIUS + 0.2);
    if (!h || this.awayT > 0.11 || inp.crouch || !this.wallRay(back, 1.0, RADIUS + 0.25)) {
      this.wallT = T.wallCoyote;
      this.leaveWall();
      return;
    }
    this.wallN.copy(h.normal).setY(0).normalize();
    this.facing = Math.atan2(this.wallN.x, this.wallN.z);
    this.pos.addScaledVector(this.wallN, RADIUS + 0.005 - h.t);
    const slide = this.vel.dot(this.wallN);
    this.vel.addScaledVector(this.wallN, -slide);
    this.vel.x *= Math.exp(-10 * dt); this.vel.z *= Math.exp(-10 * dt);
    this.vel.y = this.vel.y < -T.wallSlideSpeed
      ? approach(this.vel.y, -T.wallSlideSpeed, 90 * dt)
      : Math.max(-T.wallSlideSpeed, this.vel.y - T.gravity * 0.45 * dt);
    this.fly(dt, 0, T.maxFall);
    if (this.ledgeCool === 0 && this.state === 'wall' && T.ledgeGrab > 0) this.tryLedge(back, 1);
  }

  private leaveWall() {
    if (this.attached?.motion) this.attached.velocityAt(this.pos, 1 / 120, this.base).setY(0);
    this.attached = null;
    this.move = 'Fall';
    this.gScale = 1; this.cuttable = false; this.control = 1;
    this.set('air');
  }

  private wallJump(dt: number, inp: Intent, dir: Vector3, m: number, n: Vector3) {
    const T = this.T;
    this.attached = null;
    this.base.set(0, 0, 0);
    // Mostly along the normal, bent by the stick so you can travel along a wall too.
    v1.copy(dir).multiplyScalar(m).addScaledVector(n, -dir.dot(n) * m).multiplyScalar(0.75).add(n).normalize();
    this.jumpFrom.copy(this.pos);
    this.apexY = this.pos.y;
    // Kicking off the same wall again gains less each time, so one wall is never a free ladder.
    this.sameWall = this.lastWall.dot(n) > 0.9 ? this.sameWall + 1 : 0;
    this.lastWall.copy(n);
    this.begin('Wall jump', T.wallJumpHeight * 0.45 ** this.sameWall, 1, true);
    this.vel.x = v1.x * T.wallJumpPush; this.vel.z = v1.z * T.wallJumpPush;
    this.facing = Math.atan2(v1.x, v1.z);
    this.lock = T.wallJumpLock;
    this.control = 1;
    this.chain = 0;
    this.emit('jump', T.wallJumpHeight / T.jumpHeight, 'Wall jump');
    this.air(dt, inp, dir, m);
  }

  // ───────────────────────────── Lasso ─────────────────────────────

  /** Best hook to throw at: near, roughly the way we're heading, above us, and in plain sight. */
  private findHook(dir: Vector3, m: number): Hook | null {
    const fx = m > 0.3 ? dir.x : Math.sin(this.facing), fz = m > 0.3 ? dir.z : Math.cos(this.facing);
    let best: Hook | null = null, bestScore = Infinity;
    for (const h of this.hooks) {
      if (h.off || (h === this.lastHook && this.hookCool > 0)) continue;
      const dx = h.pos.x - this.pos.x, dy = h.pos.y - this.pos.y - GRIP, dz = h.pos.z - this.pos.z;
      const d = Math.hypot(dx, dy, dz), flat = Math.hypot(dx, dz);
      // Right up close anything goes: level with it, a little past it, even a touch above.
      const near = d < 5;
      if (d > this.T.lassoRange || dy < (near ? -1.4 : 0.4)) continue;
      const ahead = flat > 1.5 ? (dx * fx + dz * fz) / flat : 0.5;
      if (ahead < (near ? -0.8 : -0.1)) continue;
      const score = d - ahead * 5;
      if (score >= bestScore) continue;
      v2.set(this.pos.x, this.pos.y + GRIP - 0.3, this.pos.z);
      v1.subVectors(h.pos, v2);
      const l = v1.length();
      if (l > 2 && this.world.raycast(v2, v1.divideScalar(l), l - 0.1)) continue;
      best = h; bestScore = score;
    }
    return best;
  }

  private tryLasso(dt: number, inp: Intent, dir: Vector3, m: number): boolean {
    const s = this.state;
    if (s === 'ledge' || s === 'mantle') return false;
    if (this.ground) {
      // From the ground, hop first; the held-over press catches the hook on the way up.
      if (!this.canStand()) return false;
      this.set('run');
      this.jump(dt, { ...inp, jumpHeld: true }, dir, m, 'Jump');
      this.lassoBuf = 0.25;
      return true;
    }
    if (this.airTime < 0.12 && this.move === 'Jump') return false;
    const h = this.target!, T = this.T;
    this.lassoBuf = 0;
    this.attached = null;
    this.vel.add(this.base);
    this.base.set(0, 0, 0);
    this.hookVelocity(h, dt, v1);
    this.vel.sub(v1);

    const r = new Vector3(this.pos.x, this.pos.y + GRIP, this.pos.z).sub(h.pos);
    this.rope = r.length();
    r.divideScalar(this.rope);
    // Caught at arm's length, it pays out until there's enough of it to swing on.
    this.ropeTo = Math.min(T.ropeLength, Math.max(this.rope, 3.4));
    // Shorten over ground, so the bottom of the swing clears it.
    const floor = this.world.raycast(h.pos, DOWN, 20);
    if (floor) this.ropeTo = Math.min(this.ropeTo, floor.t - GRIP - 0.7);
    this.ropeTo = Math.max(2, this.ropeTo);

    // Bend our momentum into the arc rather than cancelling what doesn't fit it, so a catch never feels like a stop.
    const sp = this.speed, want = new Vector3();
    if (m > 0.3) want.copy(dir);
    else if (sp > 2) want.set(this.vel.x / sp, 0, this.vel.z / sp);
    else want.set(Math.sin(this.facing), 0, Math.cos(this.facing));
    want.addScaledVector(r, -want.dot(r)).normalize();
    this.vel.copy(want).multiplyScalar(clamp(Math.hypot(sp, this.vel.y * 0.6), 6, 15));
    this.chain = 0;
    this.dived = 0;
    this.lastWall.set(0, 0, 0);
    this.set('swing');
    this.hook = h;
    this.emit('lasso');
    return true;
  }

  private hookVelocity(h: Hook, dt: number, out: Vector3) { return out.subVectors(h.pos, h.prev).divideScalar(dt); }

  private swing(dt: number, inp: Intent, dir: Vector3, m: number) {
    const T = this.T, h = this.hook!;
    this.airTime += dt;
    if (this.jumpBuf > 0) return this.swingRelease(dt, inp, dir, m, true);
    if (this.lassoBuf > 0 || inp.crouch) return this.swingRelease(dt, inp, dir, m, false);

    // Ride along with a moving hook; `vel` stays relative to it.
    this.sweep(h.pos.x - h.prev.x, h.pos.y - h.prev.y, h.pos.z - h.prev.z);
    this.rope = approach(this.rope, this.ropeTo, 11 * dt);

    const r = new Vector3(this.pos.x, this.pos.y + GRIP, this.pos.z).sub(h.pos).normalize();
    const v = this.vel, g = T.swingGravity;
    v.y -= g * dt;
    // Energy measured from the bottom of the arc decides whether pumping may still add speed.
    const energy = v.lengthSq() / 2 + g * this.rope * (1 + r.y);
    const limit = g * this.rope * (1 - Math.cos(T.swingAngle * DEG));
    if (m > 0) {
      const push = v1.copy(dir).addScaledVector(r, -dir.dot(r));
      if (energy < limit || push.dot(v) < 0) v.addScaledVector(push, T.swingPump * m * dt);
      // Bleed off sideways drift so the arc lines up with the stick.
      const side = v2.set(dir.z, 0, -dir.x);
      v.addScaledVector(side, -v.dot(side) * (1 - Math.exp(-3 * dt)));
      this.facing = this.turnTo(Math.atan2(dir.x, dir.z), 420 * DEG * dt);
    } else v.multiplyScalar(Math.exp(-0.35 * dt));
    if (energy > limit) v.multiplyScalar(Math.exp(-2.5 * dt));
    v.addScaledVector(r, -v.dot(r));
    this.sweep(v.x * dt, v.y * dt, v.z * dt);

    r.set(this.pos.x, this.pos.y + GRIP, this.pos.z).sub(h.pos);
    const d = r.length();
    if (Math.abs(d - this.rope) > 1e-4) {
      const k = Math.min(this.rope - d, 0.12) / d;
      this.sweep(r.x * k, r.y * k, r.z * k);
    }
    r.divideScalar(d);
    v.addScaledVector(r, -v.dot(r));

    if (v.y > 0) return;
    const hit = this.probe(STEP, 0);
    if (hit && !hit.steep) { this.move = 'Fall'; this.hookVelocity(h, dt, this.base).setY(0); this.land(hit, dt); }
  }

  private swingRelease(dt: number, inp: Intent, dir: Vector3, m: number, launch: boolean) {
    const T = this.T, h = this.hook!, vy = this.vel.y;
    this.lastHook = h;
    this.hookCool = 0.6;
    this.lassoBuf = this.crouchBuf = 0;
    this.hookVelocity(h, dt, this.base).setY(0);
    if (!launch) { this.fall(); return; }
    // Never leave slower than a run in the direction asked for.
    if (m > 0.3) {
      const along = this.vel.x * dir.x + this.vel.z * dir.z;
      if (along > -1 && along < T.runSpeed) { this.vel.x += dir.x * (T.runSpeed - along); this.vel.z += dir.z * (T.runSpeed - along); }
    }
    this.jumpFrom.copy(this.pos);
    this.apexY = this.pos.y;
    this.begin('Swing jump', T.swingJumpHeight, 1, true);
    this.vel.y += Math.max(0, vy) * 0.45;
    this.control = 0.9;
    this.emit('jump', 1.2, 'Swing jump');
    this.air(dt, inp, dir, m);
  }

  // ───────────────────────────── Ledges ─────────────────────────────

  private findLedge(dir: Vector3) {
    for (const y of [1.35, 1.05, 0.75, 0.45]) {
      const h = this.wallRay(dir, y, RADIUS + 0.28);
      if (!h || dir.dot(h.normal) > -0.5) continue;
      const n = h.normal.clone().setY(0).normalize();
      const o = h.point.clone().addScaledVector(n, -0.12);
      o.y = this.pos.y + 1.85;
      const top = this.world.raycast(o, DOWN, 1.85 - STEP);
      if (!top || top.normal.y < 0.85) return null;
      // Room to stand up there?
      const stand = h.point.clone().addScaledVector(n, -(RADIUS + 0.06));
      const under = this.world.raycast(v1.set(stand.x, top.point.y + 0.4, stand.z), DOWN, 0.8);
      stand.y = under && under.normal.y > WALKABLE ? under.point.y : top.point.y;
      cap0.set(stand.x, stand.y + STEP + RADIUS, stand.z);
      cap1.set(stand.x, stand.y + HEIGHT - RADIUS, stand.z);
      if (this.world.deepest(cap0, cap1, RADIUS - 0.04)) return null;
      // And open air on the way over? Tops buried inside another block are not ledges.
      const over = new Vector3(this.pos.x, stand.y + 0.5, this.pos.z), way = new Vector3(stand.x - over.x, 0, stand.z - over.z), far = way.length();
      if (far > 0.01 && this.world.raycast(over, way.divideScalar(far), far)) return null;
      return { n, edge: h.point, top: top.point.y, stand, body: top.body, t: h.t };
    }
    return null;
  }

  /** Is there an invisible wall between here and there? */
  private fenced(to: Vector3) {
    const y = to.y + 0.5, from = new Vector3(this.pos.x, y, this.pos.z), way = new Vector3(to.x - from.x, 0, to.z - from.z), l = way.length();
    if (l < 0.01) return false;
    way.divideScalar(l);
    return this.world.bodies.some((b) => b.kind === 'fence' && !b.off && this.world.raycast(from, way, l, b));
  }

  private tryLedge(dir: Vector3, m: number): boolean {
    if (this.state !== 'wall' && m < 0.3) return false;
    const d = m > 0.3 ? dir : v1.copy(this.wallN).negate().clone();
    const l = this.findLedge(d);
    if (!l || this.fenced(l.stand)) return false;
    const h = l.top - this.pos.y;
    const vault = h < 1.2;
    if (!vault && (this.vel.y > 1.5)) return false;
    this.wallN.copy(l.n);
    this.facing = Math.atan2(-l.n.x, -l.n.z);
    this.attached = l.body;
    this.base.set(0, 0, 0);
    this.chain = 0;
    if (vault) { this.startMantle(l.stand, 0.1 + h * 0.08); return true; }
    this.vel.set(0, 0, 0);
    const y = l.top - HANG;
    this.stepPop = y - this.pos.y;
    this.pos.copy(l.edge).addScaledVector(l.n, RADIUS + 0.02);
    this.pos.y = y;
    this.to.copy(l.stand);
    this.awayT = 0;
    this.dived = 0;
    this.lastWall.set(0, 0, 0);
    this.set('ledge');
    this.emit('ledge');
    return true;
  }

  private ledge(dt: number, inp: Intent, dir: Vector3, m: number) {
    const into = -dir.dot(this.wallN) * m;
    if (this.jumpBuf > 0) {
      this.ledgeCool = 0.15;
      if (into < -0.4) return this.wallJump(dt, inp, dir, m, this.wallN.clone());
      const body = this.attached;
      this.attached = null;
      this.jump(dt, inp, dir, m, 'Ledge jump');
      if (body?.motion) body.velocityAt(this.pos, dt, this.base).setY(0);
      return;
    }
    this.awayT = into < -0.5 ? this.awayT + dt : 0;
    if (inp.crouch || this.awayT > 0.12) {
      this.crouchBuf = 0;
      this.ledgeCool = 0.35;
      this.leaveWall();
      this.fall();
      return;
    }
    const back = v1.copy(this.wallN).negate().clone();
    const l = this.findLedge(back);
    if (!l) { this.ledgeCool = 0.2; this.leaveWall(); this.fall(); return; }
    this.to.copy(l.stand);
    if (into > 0.7 && this.stateTime > 0.09) { this.startMantle(l.stand, 0.24); return; }
    // Shimmy, only as far as there is still ledge to hold.
    const side = dir.x * this.wallN.z - dir.z * this.wallN.x;
    if (m > 0.3 && Math.abs(side) > 0.5 && this.stateTime > 0.1) {
      const old = this.pos.clone();
      const s = Math.sign(side) * 2.4 * m * dt;
      this.pos.x += this.wallN.z * s; this.pos.z -= this.wallN.x * s;
      const next = this.findLedge(back);
      if (next && Math.abs(next.top - HANG - this.pos.y) < 0.12) {
        this.pos.y = next.top - HANG;
        this.wallN.copy(next.n);
      } else this.pos.copy(old);
      this.vel.set(this.wallN.z * Math.sign(side) * 2.4, 0, -this.wallN.x * Math.sign(side) * 2.4);
    } else this.vel.set(0, 0, 0);
  }

  private startMantle(stand: Vector3, dur: number) {
    this.from.copy(this.pos);
    this.to.copy(stand);
    this.mantleDur = dur;
    this.set('mantle');
    this.stateTime = 0;
    this.emit('mantle');
  }

  private mantle(m: number, dir: Vector3) {
    const t = clamp(this.stateTime / this.mantleDur, 0, 1);
    const up = 1 - (1 - Math.min(1, t * 1.35)) ** 2;
    const f = clamp((t - 0.3) / 0.7, 0, 1), fwd = f * f * (3 - 2 * f);
    this.pos.set(
      this.from.x + (this.to.x - this.from.x) * fwd,
      this.from.y + (this.to.y - this.from.y) * up,
      this.from.z + (this.to.z - this.from.z) * fwd,
    );
    if (t < 1) return;
    this.ground = this.attached;
    this.attached = null;
    this.normal.set(0, 1, 0);
    this.groundVy = 0;
    this.vel.copy(dir).multiplyScalar(m * this.T.runSpeed * 0.7);
    this.set('run');
  }

  // ───────────────────────────── Shared ─────────────────────────────

  /** Move horizontal velocity toward a target by at most `by`. */
  private steer(x: number, z: number, by: number) {
    const dx = x - this.vel.x, dz = z - this.vel.z, d = Math.hypot(dx, dz);
    const k = d > by ? by / d : 1;
    this.vel.x += dx * k; this.vel.z += dz * k;
  }

  private turnTo(yaw: number, by: number) {
    return wrap(this.facing + clamp(wrap(yaw - this.facing), -by, by));
  }

  private capsule() {
    const h = this.height, top = h - RADIUS;
    cap0.set(this.pos.x, this.pos.y + Math.min(STEP + RADIUS, top), this.pos.z);
    cap1.set(this.pos.x, this.pos.y + top, this.pos.z);
  }

  private sweep(dx: number, dy: number, dz: number) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy, dz) / (RADIUS * 0.45)));
    for (let i = 0; i < n; i++) {
      this.pos.x += dx / n; this.pos.y += dy / n; this.pos.z += dz / n;
      this.resolve();
    }
  }

  private resolve() {
    for (let i = 0; i < 5; i++) {
      this.capsule();
      const c = this.world.deepest(cap0, cap1, RADIUS);
      if (!c || c.depth < 1e-5) return;
      const n = c.normal;
      const h = Math.hypot(n.x, n.z);
      const ceiling = n.y < (this.T.cornerCorrection > 0 ? -0.8 : -0.15) && !this.ground;
      if (ceiling || n.y > 0.75 || h < 0.05) {
        this.pos.addScaledVector(n, c.depth + 1e-4);
        if (n.y < 0) this.vel.y = Math.min(this.vel.y, 0);
        else this.vel.addScaledVector(n, -Math.min(0, this.vel.dot(n)));
        continue;
      }
      // Anything else is a wall: push out sideways only, so edges never lift or drag the player.
      n.set(n.x / h, 0, n.z / h);
      this.pos.addScaledVector(n, Math.min(c.depth / h, RADIUS) + 1e-4);
      if (!this.ground && (this.base.x || this.base.z)) {
        this.vel.x += this.base.x; this.vel.z += this.base.z;
        this.base.x = this.base.z = 0;
        this.launch = null;
      }
      let vn = this.vel.dot(n);
      if (c.body.motion && c.body !== this.ground) vn -= c.body.velocityAt(c.point, 1 / 120, v1).dot(n);
      if (vn < 0) this.vel.addScaledVector(n, -vn);
    }
  }

  /**
   * Finds the floor with thin rays: the centre first, then a ring that lets toes hang over edges.
   * Rays report true face normals, which a rounded capsule can't at an edge.
   */
  private probe(up: number, down: number): Ground | null {
    const o = v1.set(this.pos.x, this.pos.y + up, this.pos.z);
    const c = this.world.raycast(o, DOWN, up + down);
    if (c && c.normal.y >= WALKABLE) return { y: c.point.y, normal: c.normal, body: c.body, steep: false };
    let best: Ground | null = null;
    const r = this.T.footRadius;
    for (let i = 0; i < 8 && r > 0; i++) {
      const a = (i / 8) * Math.PI * 2;
      o.set(this.pos.x + Math.sin(a) * r, this.pos.y + up, this.pos.z + Math.cos(a) * r);
      const h = this.world.raycast(o, DOWN, up + down);
      if (h && h.normal.y >= WALKABLE && (!best || h.point.y > best.y)) {
        best = { y: h.point.y, normal: h.normal, body: h.body, steep: false };
      }
    }
    if (best) return best;
    return c && c.normal.y > 0.2 ? { y: c.point.y, normal: c.normal, body: c.body, steep: true } : null;
  }
}
