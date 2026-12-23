import { Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Adventure, Boss, Prop } from '../adventure';
import type { Body } from '../collision';
import { TICK } from '../game';

import type { Hook } from '../player';
import { Rail } from '../rail';
import { type HubKit, NORTH, sector } from './kit';

const UP = new Vector3(0, 1, 0), wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
/** Radii: the island, the loop rail, and the near and far sides of the train. */
const ISLAND = 14.5, LOOP = 19, NEAR = 22.4, FAR = 27.4;
/** Cars sit this far apart, in radians, and are this long. */
const PITCH = 0.7, CAR = 0.6;
const INTRO = 4.2, HOLD = 1.35;
type State = 'rest' | 'enter' | 'run' | 'tear' | 'daze' | 'down';

interface Lock { car: number; at: number; prop: Prop; lit: boolean }
interface Gun { car: number; at: number; phase: number; prop: Prop }

/**
 * It never stops circling. Ride the loop to catch it, run along its side to spring the locks between
 * bursts from the guns, then rope the hook that swings out and tear a piece of it off.
 */
export class Train implements Boss {
  name = 'The Outlaw Train';
  readonly max = 3;
  hp = 3;
  tip = 'Ride the loop, run along the lit side of the train, then lasso the ring that swings out';
  start: Vector3; facing = NORTH;
  focus = new Vector3();
  st: State = 'rest';
  /** How far round it has gone. */
  turn = 2;
  loop: Rail;
  arcs: Rail[];
  hook: Hook;
  locks: Lock[] = [];
  guns: Gun[] = [];
  body: Body;
  readonly roams = true;
  private look: Prop;
  private parts: { car: number; prop: Prop; v: Vector3; loose: boolean }[];
  private shells: { prop: Prop; t: number }[];
  private bar: { car: number; on: boolean } = { car: 0, on: false };
  private t = 0;
  private aim = 0;
  /** Seconds spent loitering on the roof. */
  private perch = 0;
  private sink = 0;
  private gone = false;

  constructor(private k: HubKit, private c: Vector3) {
    this.start = c.clone().add(new Vector3(0, 0, 9));
    k.paint('pier', c);
    k.pillar(c.x, c.y - 2.2, c.z, 29.6, 5, 56);
    k.paint('turntable', c);
    k.pillar(c.x, c.y, c.z, ISLAND, 3, 48);
    k.paint('pier', c);
    // Track bed under the cars.
    k.parts.push(sector(NEAR + 0.6, FAR - 0.6, 0, Math.PI * 2, -2.3, -1.95).translate(c.x, c.y, c.z));
    // Hot, so nobody takes it for a floor.
    k.mover(sector(NEAR - 0.6, FAR + 0.4, 0, Math.PI * 2, -2.15, -1.9), (_, b) => { b.pos.copy(c); }, 'hot');
    this.loop = this.ring(0, Math.PI * 2, true);
    this.arcs = [0, 1, 2].map((i) => this.ring((i * Math.PI * 2) / 3 + 0.2, ((i + 1) * Math.PI * 2) / 3 - 0.2, false));
    this.arcs.forEach((r, i) => { r.hidden = true; r.next = this.arcs[(i + 1) % 3]; });

    const cars = [0, 1, 2, 3, 4].map((i) => sector(NEAR, FAR, i * PITCH - CAR / 2, i * PITCH + CAR / 2, -1.7, i === 4 ? 6 : 7.5));
    for (let i = 0; i < 4; i++) cars.push(sector(NEAR, FAR - 0.35, i * PITCH + CAR / 2, (i + 1) * PITCH - CAR / 2, -1.5, i === 3 ? 5.7 : 7.2));
    this.body = k.mover(mergeGeometries(cars)!, (_, b) => { b.pos.set(c.x, c.y - this.sink, c.z); b.quat.setFromAxisAngle(UP, this.turn); }, 'train');
    this.body.grip = true;
    this.look = k.prop('train', c);
    this.hook = k.hook(c.x, c.y, c.z);
    this.hook.off = true;
    const place = (car: number) => {
      // The first car has a single lock, right in the middle: one jump, one run, one ring.
      for (const at of car === 2 ? [0] : [-0.17, 0, 0.17]) this.locks.push({ car, at, prop: k.prop('lamp', c, 1, 0, false), lit: false });
    };
    for (const car of [2, 1, 3, 4]) place(car);
    const gun = (car: number, at: number, phase: number) => {
      const g: Gun = { car, at, phase, prop: k.prop('gun', c, 1, 0, false) };
      this.guns.push(g);
      for (const y of [0.6, 1.8, 3, 4.2, 5.4]) k.laser(new Vector3(), new Vector3(), () => this.firing(g), (_, l) => { const up = this.st === 'run' && this.targets.includes(car) ? y : -900; this.spot(car, at, NEAR, up, l.a); this.spot(car, at, NEAR - 2.1, up, l.b); });
    };
    gun(2, 0.085, 0); // Pairs fire one after the other, so you can follow the burst along.
    gun(1, -0.085, 0); gun(1, 0.085, 2.25); gun(3, 0, 0); gun(4, -0.085, 0.6); gun(4, 0.085, 0.45);
    // An arm across the loop, trailing the car you want.
    k.laser(new Vector3(), new Vector3(), () => this.bar.on && this.st === 'run', (_, l) => { const up = this.bar.on && this.st === 'run' ? 1.3 : -900; this.spot(this.bar.car, -0.62, LOOP - 1.5, up, l.a); this.spot(this.bar.car, -0.62, NEAR, up, l.b); });
    this.parts = [2, 1, 4].map((car) => ({ car, prop: k.prop('part', c), v: new Vector3(), loose: false }));
    this.parts.forEach((q, i) => { q.prop.a = i; });
    this.shells = [0, 1].map(() => ({ prop: k.prop('mark', c, 2.3, 0, false), t: -1 }));
    k.scripts.push((a) => this.roll(a));
  }

  private ring(a0: number, a1: number, closed: boolean) {
    const n = 24, pts = Array.from({ length: closed ? n : n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return new Vector3(this.c.x + Math.sin(a) * LOOP, this.c.y + 0.6, this.c.z + Math.cos(a) * LOOP); });
    const r = new Rail(pts, closed);
    r.oneWay = true;
    this.k.rails.push(r);
    return r;
  }
  /** A point on the train: which car, how far along it, how far out, how high. */
  spot(car: number, at: number, r: number, y: number, out = new Vector3()) {
    const a = this.turn + car * PITCH + at;
    return out.set(this.c.x + Math.sin(a) * r, this.c.y + y - this.sink, this.c.z + Math.cos(a) * r);
  }
  get phase() { return Math.min(2, this.max - this.hp); }
  /** Cars whose locks matter this round. */
  get targets() { return [[2], [1], [4]][this.phase]; }
  /** The one to go for next. */
  get target() { return this.targets.find((q) => this.locks.some((l) => l.car === q && !l.lit)) ?? this.targets[this.targets.length - 1]; }
  /** 0..1 as a gun heats up, above 1 while it fires. */
  heat(g: Gun, t = this.t) {
    if (this.st !== 'run' || this.phase === 0 || !this.targets.includes(g.car)) return 0;
    const u = (t + g.phase) % 2.6;
    return u < 1.2 ? 0 : u < 1.8 ? (u - 1.2) / 0.6 : 2;
  }
  firing(g: Gun) { return this.heat(g) > 1; }
  safe() { return this.start; }

  intro() {
    const at = (a: number, r: number, y: number) => { const q = this.turn + 4 * PITCH + a; return new Vector3(this.c.x + Math.sin(q) * r, this.c.y + y, this.c.z + Math.cos(q) * r); };
    return [
      { from: at(1.5, 28.6, 1.4), to: at(1.62, 27, 1.8), look: at(0.95, 25, 3.4), hold: 2.2 },
      { from: at(1.5, 2, 9), to: at(1.9, 5, 6.5), look: at(1.4, 24, 3), hold: 2 },
    ];
  }

  rest(a: Adventure) {
    this.st = 'rest';
    this.gone = a.beaten && a.mode !== 'fight';
    this.sink = 0;
    this.body.off = this.gone;
    this.whole(true);
    this.unlock();
    for (const q of this.parts) { q.loose = false; q.prop.on = !this.gone; }
    for (const s of this.shells) { s.t = -1; s.prop.on = false; }
    this.focus.copy(this.c).y += 4;
    this.draw();
  }
  reset(a: Adventure) {
    this.rest(a);
    this.gone = this.body.off = false;
    for (const q of this.parts) q.prop.on = true;
    this.st = 'enter'; this.t = a.quick ? INTRO - 0.8 : 0;
    this.aim = 0;
  }
  private whole(on: boolean) { this.loop.hidden = !on; for (const r of this.arcs) r.hidden = on; }
  private unlock() { this.hook.off = true; for (const l of this.locks) l.lit = false; this.bar.on = this.phase === 1; this.bar.car = this.target; }

  /** Runs whether or not anybody is fighting it. */
  private roll(_a: Adventure) {
    if (this.gone) return;
    const want = this.st === 'down' ? 0.1 : this.st === 'daze' || this.st === 'tear' ? 0.3 : [0.4, 0.43, 0.43][this.phase];
    this.speed += (want - this.speed) * 0.02;
    this.turn = wrap(this.turn + this.speed * TICK);
    if (this.st !== 'enter' && this.st !== 'rest') return;
    this.draw();
  }
  private speed = 0.4;

  update(a: Adventure) {
    const p = a.p;
    this.t += TICK;
    switch (this.st) {
      case 'enter':
        if (this.t >= 1 && this.t - TICK < 1) a.say('charge', this.spot(4, 0, 24, 2), 1);
        if (this.t >= 2.6 && this.t - TICK < 2.6) a.say('windup', this.focus);
        if (this.t > INTRO) { this.st = 'run'; this.t = 0; }
        break;
      case 'run':
        this.spring(a);
        this.shell(a);
        this.crush(a);
        this.steam(a);
        if (p.hook === this.hook) { this.st = 'tear'; this.t = 0; a.say('warn', this.hook.pos); }
        break;
      case 'tear':
        // A tug, then it comes away in your hands.
        if (p.hook !== this.hook && this.t < 0.45) { this.st = 'run'; break; }
        if (this.t > 0.55) this.rip(a);
        break;
      case 'daze':
        if (this.t > 1.8) { this.st = 'run'; this.t = 0; this.aim = 0; this.unlock(); }
        break;
      case 'down':
        this.sink += (this.t > 0.6 ? 5 * (this.t - 0.6) : 0) * TICK;
        if (Math.floor(this.t * 5) !== Math.floor((this.t - TICK) * 5) && this.t < 2) a.say('poof', this.spot(Math.floor(this.t * 5) % 5, 0, 24, 5));
        if (this.t > 2.3 && a.mode === 'fight') { this.gone = this.body.off = true; for (const q of this.parts) q.prop.on = false; a.win(); }
        break;
    }
    this.fly();
    this.draw();
  }

  /** Locks open as you run past them. */
  private spring(a: Adventure) {
    const p = a.p, on = this.targets;
    if (p.state === 'wallrun' && p.attached === this.body) for (const l of this.locks) {
      if (l.lit || !on.includes(l.car) || l.prop.pos.clone().setY(p.pos.y).distanceTo(p.pos) > HOLD) continue;
      l.lit = true;
      a.say('bell', l.prop.pos);
    }
    if (this.hook.off && this.locks.every((l) => l.lit || !on.includes(l.car))) { this.hook.off = false; a.say('open', this.hook.pos, 0); }
  }

  private rip(a: Adventure) {
    const q = this.parts[this.phase], p = a.p;
    this.hp--;
    a.say('boom', q.prop.pos); a.say('bossHit', q.prop.pos, this.hp);
    q.loose = true;
    q.v.copy(q.prop.pos).sub(this.c).setY(0).normalize().multiplyScalar(-7).setY(13);
    this.hook.off = true;
    // Swung back to solid ground, facing the way they were going.
    const to = this.c.clone().add(p.pos.clone().sub(this.c).setY(0).setLength(6));
    p.throwTo(to, 5, 1.1);
    this.t = 0;
    for (const s of this.shells) { s.t = -1; s.prop.on = false; }
    if (this.hp === 0) { this.st = 'down'; return; }
    this.st = 'daze';
    if (this.hp === 1) { this.whole(false); a.say('crumble', p.pos); }
  }

  /** Lobs shells at anyone standing about. */
  private shell(a: Adventure) {
    const p = a.p;
    this.aim = p.grounded ? this.aim + TICK : Math.max(0, this.aim - TICK * 2);
    const free = this.shells.find((s) => s.t < 0);
    if (this.aim > [2.6, 2.2, 1.8][this.phase] && free) {
      this.aim = 0; free.t = 0; free.prop.on = true;
      // Where you'll be in a moment, if you keep going.
      a.ahead(1.25, free.prop.pos);
      const x = free.prop.pos.x - this.c.x, z = free.prop.pos.z - this.c.z, r = Math.hypot(x, z);
      if (r > ISLAND - 1.5) { free.prop.pos.x = this.c.x + (x / r) * (ISLAND - 1.5); free.prop.pos.z = this.c.z + (z / r) * (ISLAND - 1.5); }
      free.prop.prev.copy(free.prop.pos);
      a.say('windup', this.spot(this.parts[this.phase].car, 0, 24, 8), 2);
    }
    for (const s of this.shells) {
      if (s.t < 0) continue;
      s.t += TICK; s.prop.a = s.t / 1.25;
      if (s.t < 1.25) continue;
      s.t = -1; s.prop.on = false;
      a.say('poof', s.prop.pos); a.say('bossStun', s.prop.pos);
      if (Math.hypot(p.pos.x - s.prop.pos.x, p.pos.z - s.prop.pos.z) < 2.5 && Math.abs(p.pos.y - s.prop.pos.y) < 1.8) a.hurt(s.prop.pos, 7, 9);
    }
  }

  /** Standing on the track is a bad idea. */
  private crush(a: Adventure) {
    const p = a.p, x = p.pos.x - this.c.x, z = p.pos.z - this.c.z, r = Math.hypot(x, z);
    if (r < NEAR - 0.6 || p.pos.y > this.c.y - 0.6 || p.state === 'wallrun') return;
    const at = wrap(Math.atan2(x, z) - this.turn), end = 4 * PITCH + CAR / 2;
    const d = ((at + CAR / 2 + Math.PI * 2) % (Math.PI * 2)) - CAR / 2;
    if (d < end + 0.06) a.hurt(new Vector3(this.c.x + x * 2, 0, this.c.z + z * 2), 12, 9);
  }

  /** The roof is a way across, not a place to wait. */
  private steam(a: Adventure) {
    const p = a.p, up = p.grounded && p.ground === this.body && p.pos.y > this.c.y + 4;
    this.perch = up ? this.perch + TICK : Math.max(0, this.perch - TICK);
    if (this.perch > 0.8 && Math.floor(this.perch * 6) !== Math.floor((this.perch - TICK) * 6)) a.say('poof', p.pos);
    if (this.perch > 2) { this.perch = 0; a.say('wind', p.pos); a.hurt(p.pos.clone().sub(this.c).setY(0).multiplyScalar(2).add(this.c), 12, 10); }
  }

  private fly() {
    for (const q of this.parts) if (q.loose && q.prop.on) {
      q.v.y -= 26 * TICK;
      q.prop.pos.addScaledVector(q.v, TICK); q.prop.yaw += 7 * TICK;
      if (q.prop.pos.y < this.c.y - 30) q.prop.on = false;
    }
  }

  private draw() {
    this.look.on = !this.gone;
    this.look.pos.copy(this.c).y -= this.sink; this.look.yaw = this.turn;
    this.look.a = this.st === 'daze' || this.st === 'down' ? 1 : 0; this.look.b = this.phase;
    const busy = this.st === 'run' || this.st === 'tear', on = this.targets;
    for (const l of this.locks) {
      l.prop.on = busy && on.includes(l.car);
      this.spot(l.car, l.at, NEAR - 0.04, 2.4, l.prop.pos);
      l.prop.yaw = this.turn + l.car * PITCH + l.at + Math.PI; l.prop.a = l.lit ? 1 : 0;
    }
    for (const g of this.guns) {
      g.prop.on = !this.gone && this.phase > 0 && this.st === 'run' && on.includes(g.car);
      this.spot(g.car, g.at, NEAR, 0, g.prop.pos);
      g.prop.yaw = this.turn + g.car * PITCH + g.at + Math.PI; g.prop.a = this.heat(g);
    }
    for (const q of this.parts) if (!q.loose) { this.spot(q.car, 0, 24.9, q.car === 4 ? 6 : 7.5, q.prop.pos); q.prop.yaw = this.turn + q.car * PITCH; }
    const car = on[on.length - 1];
    this.hook.body = this.body;
    const a = car * PITCH + 0.43;
    this.hook.local = new Vector3(Math.sin(a) * 19.8, 6.9, Math.cos(a) * 19.8);
    if (this.st === 'run' || this.st === 'tear') this.spot(this.target, 0, 24, 3, this.focus);
  }
}
