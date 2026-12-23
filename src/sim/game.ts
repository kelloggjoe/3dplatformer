import { Vector3 } from 'three';
import { CollisionWorld } from './collision';
import { LASER_RADIUS, segmentDistance } from './laser';
import type { Level } from './level';
import { Player, RADIUS, type GameEvent, type Intent } from './player';
import type { Tuning } from './tuning';

export const TICK = 1 / 120;
export const GHOST_EVERY = 6;
const NONE: Gate[] = [];

/** The whole simulation. No rendering, no DOM, no wall clock: same intents in, same game out. */
export class Game {
  world = new CollisionWorld();
  player: Player;
  time = 0;
  events: GameEvent[] = [];

  /** Time trial. `gate` is the next gate to pass; 0 means waiting at the start. */
  gate = 0;
  course = 0;
  falls = 0;
  trialTime = 0;
  running = false;
  splits: number[] = [];
  track: number[] = [];
  finished: { time: number; track: number[]; splits: number[]; falls: number; course: number } | null = null;
  respawns = 0;
  private ticks = 0;
  protected shield = 0;
  private lo = new Vector3();
  private hi = new Vector3();

  constructor(public level: Level, tuning: Tuning) {
    this.world.bodies = [level.ground, ...level.movers.map((m) => m.body), ...(level.fences ?? [])];
    for (const m of level.movers) m.body.place(0);
    this.player = new Player(this.world, tuning);
    this.player.springs = level.springs;
    this.player.hooks = level.hooks;
    this.player.vents = level.vents;
    this.player.rails = level.rails;
    this.player.drones = level.drones;
    this.player.launchers = level.launchers;
    this.moveHooks();
    this.moveHooks();
    this.player.events = this.events;
    this.player.spawn(level.spawn, level.spawnFacing);
  }

  step(intent: Intent) {
    this.time += TICK;
    this.before();
    for (const m of this.level.movers) m.body.advance(this.time);
    this.moveHooks();
    for (const d of this.level.drones) {
      d.prev.copy(d.pos);
      d.motion?.(this.time, d);
      d.down = Math.max(0, d.down - TICK); d.hit = Math.max(0, d.hit - TICK * 3);
    }
    const p = this.player, was = p.pos.clone();
    p.step(TICK, intent);
    if (p.state !== 'fling' && p.pos.y < this.killY()) this.respawn();
    else this.burn();
    this.after();
    this.trial(was, p.pos);
  }

  /** Room for the story to act either side of the player's move. */
  protected before() {}
  protected after() {}
  /** Touched a beam. */
  protected burned() { this.respawn(); }

  private moveHooks() {
    for (const h of this.level.hooks) {
      h.prev.copy(h.pos);
      if (h.body) h.pos.copy(h.local!).applyQuaternion(h.body.quat).add(h.body.pos);
    }
  }

  get gates() { return this.level.courses[this.course]?.gates ?? NONE; }

  /** Courses climb and drop a long way, so falling is judged against the rings either side of you. */
  protected killY() {
    if (this.course === 0) return this.level.killY;
    const g = this.gates;
    if (!this.running) return Math.min(...g.map((q) => q.pos.y)) - 15;
    return Math.min(g[this.gate - 1].pos.y, g[this.gate].pos.y) - 15;
  }

  private burn() {
    this.shield = Math.max(0, this.shield - TICK);
    const p = this.player;
    this.lo.copy(p.pos).y += RADIUS;
    this.hi.copy(p.pos).y += Math.max(RADIUS, p.height - RADIUS);
    for (const l of this.level.lasers) {
      l.move?.(this.time, l);
      if (this.shield > 0 || Math.abs(l.a.x - p.pos.x) + Math.abs(l.a.z - p.pos.z) > 40 || (l.on && !l.on(this.time))) continue;
      // Slightly kinder than it looks: only a real overlap counts.
      if (segmentDistance(this.lo, this.hi, l.a, l.b) > RADIUS * 0.75 + LASER_RADIUS) continue;
      this.events.push({ type: 'zap', pos: p.pos.clone(), power: 1 });
      return this.burned();
    }
  }

  respawn() {
    const p = this.player;
    // Face the next ring, ready to go again.
    const n = this.running ? this.gates[this.gate].pos : null, at = p.safe.clone();
    // Courses put you back at the last ring; the gym, wherever you last stood.
    if (this.course > 0) {
      if (n) at.copy(this.gates[this.gate - 1].pos).y -= 1.9;
      else return this.toStart();
    }
    p.spawn(at, n ? Math.atan2(n.x - at.x, n.z - at.z) : undefined);
    this.shield = 0.8;
    this.respawns++;
    this.falls++;
    this.events.push({ type: 'respawn', pos: p.pos.clone(), power: 1 });
  }

  toStart(course = this.course) {
    this.course = course;
    const s = this.level.courses[course].start;
    this.player.spawn(s.pos, s.facing);
    this.running = false;
    this.gate = 0;
    this.trialTime = 0;
    this.events.push({ type: 'respawn', pos: s.pos.clone(), power: 1 });
  }

  private trial(from: Vector3, to: Vector3) {
    const gates = this.gates;
    if (!gates.length) return;
    if (this.running) {
      this.trialTime += TICK;
      if (this.ticks++ % GHOST_EVERY === 0) this.track.push(to.x, to.y, to.z, this.player.facing);
    }
    // Crossing the start line always begins a fresh run.
    if (crosses(gates[0], from, to)) {
      this.running = true;
      this.gate = 1;
      this.trialTime = 0;
      this.falls = 0;
      this.ticks = 0;
      this.splits = [];
      this.track = [];
      this.events.push({ type: 'start', pos: to.clone(), power: 1 });
      return;
    }
    if (!this.running || !crosses(gates[this.gate], from, to)) return;
    this.splits.push(this.trialTime);
    this.gate++;
    if (this.gate === gates.length) {
      this.running = false;
      this.gate = 0;
      this.finished = { time: this.trialTime, track: this.track, splits: this.splits, falls: this.falls, course: this.course };
      this.events.push({ type: 'finish', pos: to.clone(), power: 1 });
    } else this.events.push({ type: 'gate', pos: to.clone(), power: this.gate / gates.length });
  }
}

/** `tall` rings also count when you sail over the top. */
export interface Gate { pos: Vector3; yaw: number; radius: number; tall?: boolean }

function crosses(g: Gate, a: Vector3, b: Vector3): boolean {
  const nx = Math.sin(g.yaw), nz = Math.cos(g.yaw);
  const da = (a.x - g.pos.x) * nx + (a.z - g.pos.z) * nz;
  const db = (b.x - g.pos.x) * nx + (b.z - g.pos.z) * nz;
  if (da > 0 || db <= 0 || db - da > 2) return false;
  const t = da / (da - db);
  const x = a.x + (b.x - a.x) * t - g.pos.x, y = a.y + (b.y - a.y) * t + 0.8 - g.pos.y, z = a.z + (b.z - a.z) * t - g.pos.z;
  if (g.tall) return Math.hypot(x, z) < g.radius + 1.5 && y > -g.radius && y < 14;
  return Math.hypot(x, y, z) < g.radius;
}
