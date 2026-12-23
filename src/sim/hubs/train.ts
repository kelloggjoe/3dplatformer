import { BoxGeometry, Vector3 } from 'three';
import type { Adventure, Boss, Prop } from '../adventure';
import { TICK } from '../game';
import type { Hook } from '../player';
import { type HubKit, NORTH } from './kit';
import { along, Endless, facing, heading, LANE, PACE, whereabouts } from './line';

const UP = new Vector3(0, 1, 0);
/** From the middle of one cart to the middle of the next, and where the rings hang. */
export const PITCH = 12.4, TAIL = 5.8;
const RING = 5.7;
/** Metres along the line: where you start, and where the back of the train is. */
const FROM = 30, HEAD = 98;
/** Seconds of warning before a barrel lands on a rail. */
export const AIM = 1.25;
const INTRO = 4.6, DEPART = 2.4;
type State = 'rest' | 'depart' | 'enter' | 'run' | 'tear' | 'daze' | 'down';

/** Something in the way: a barrier over some of the rails, a bar low over all of them, or arrows worth riding over. */
export interface Block { kind: 'gate' | 'bar' | 'boost'; u: number; lanes: number[]; up: number; prop: Prop; live: boolean; done: boolean }
interface Shot { lane: number; t: number }

/**
 * A race that never runs out of track. The rails, the obstacles and the scenery are all worked out from how far
 * along you are, so there is no lap and no seam. Stay on, get close, rope the ring, and pull the train apart from the back.
 */
export class Train implements Boss {
  name = 'The Outlaw Train';
  readonly max = 3;
  hp = 3;
  tip = 'Hop between the rails to dodge, ride the arrows to catch up, then lasso the ring on the last cart';
  start: Vector3; facing = facing(FROM);
  focus = new Vector3();
  st: State = 'rest';
  rails: Endless[];
  hook: Hook;
  /** How far along the back of the last cart is, and how fast it's going. */
  tail = HEAD;
  speed = 0;
  blocks: Block[] = [];
  shots: Shot[] = [];
  /** 0 is the engine, then its three carts. */
  readonly cars: Prop[];
  private loose: { q: Prop; v: Vector3 } | null = null;
  private t = 0;
  private next = 0;
  private open = 0;
  private n = 0;
  private seed = 1;
  private aim = 0;
  private flee = 0;
  /** Out on the line, rather than standing in the station. */
  private out = false;
  private gone = false;
  private roll = 0;
  /** On a rail, and how fast. */
  private on = false;
  private pace = 0;

  constructor(k: HubKit, private c: Vector3) {
    k.paint('pier', c);
    k.pillar(c.x, c.y - 2.2, c.z, 29.6, 5, 56);
    k.paint('turntable', c);
    k.pillar(c.x, c.y, c.z, 14.5, 3, 48);
    k.paint('flyover');
    // The way out of town.
    k.box(c.x - 5, c.y - 5, c.z - 92, c.x + 5, c.y - 2.2, c.z - 28);
    this.start = along(FROM, 0, 0.1);
    this.rails = [-1, 0, 1].map((l) => new Endless(l * LANE));
    k.rails.push(...this.rails);
    this.cars = [0, 1, 2, 3].map((i) => { const q = k.prop('car', c); q.a = i; return q; });
    const line = k.prop('line', new Vector3(), 1, 0, false);
    k.scripts.push(() => { line.on = this.out; line.a = this.here; });
    for (let i = 0; i < 14; i++) this.blocks.push({ kind: 'gate', u: -99, lanes: [], up: 0, prop: k.prop('block', c, 1, 0, false), live: false, done: true });
    for (let i = 0; i < 3; i++) this.shots.push({ lane: i - 1, t: -1 });
    // Too small to touch: it's here so the ring has something moving to hang from.
    const arm = k.mover(new BoxGeometry(0.1, 0.1, 0.1), (_, b) => {
      const u = this.tail - 1.6;
      along(u, Math.sin(this.roll * 1.6) * [0, 1.6, 2.6][this.phase], RING, b.pos);
      b.quat.setFromAxisAngle(UP, -heading(u));
    }, 'none');
    this.hook = k.hook(c.x, c.y - 40, c.z);
    this.hook.body = arm; this.hook.local = new Vector3(0, 0, 0); this.hook.off = true;
  }

  get phase() { return Math.min(2, this.max - this.hp); }
  /** Metres between you and the back of it. */
  gap = 99;
  /** How far along the player is. */
  here = FROM;
  safe() { return along(this.here, 0, 0.3, new Vector3()); }
  depth() { return along(this.here, 0, -7, tmp).y; }

  intro() {
    const c = this.c, front = FROM + 118;
    return [
      { from: new Vector3(c.x + 13, c.y + 3, c.z - 8), to: new Vector3(c.x + 11, c.y + 5, c.z - 16), look: new Vector3(c.x, c.y + 2, c.z - 44), hold: DEPART },
      { from: along(front, 11, 1.6), to: along(front + 8, 9, 2.4), look: along(front - 26, -1, 3.4), hold: INTRO - DEPART },
    ];
  }

  /** Stand by the line and watch the engine go. */
  outro() {
    const u = this.tail + TAIL;
    return [{ from: along(u + 34, 15, 2.5), to: along(u + 40, 17, 5), look: this.cars[0].pos, hold: 3.3 }];
  }

  rest(a: Adventure) {
    this.st = 'rest';
    this.out = false;
    this.gone = a.beaten && a.mode !== 'fight';
    a.stage = null;
    this.clear();
    this.loose = null;
    this.speed = 0; this.depart = 0;
    this.focus.set(this.c.x, this.c.y + 3, this.c.z - 24);
    this.draw();
  }
  private depart = 0;
  private clear() {
    for (const b of this.blocks) { b.done = true; b.live = false; b.prop.on = false; }
    for (const s of this.shots) s.t = -1;
    for (const r of this.rails) r.hidden = !this.out;
    this.hook.off = true;
  }
  reset(a: Adventure) {
    this.rest(a);
    this.gone = false;
    this.t = 0; this.aim = 0; this.flee = 0;
    this.seed = 11 + a.losses * 7;
    if (a.quick) this.board(a); else this.st = 'depart';
  }

  /** Out of the station and onto the line, already moving. */
  private board(a: Adventure) {
    this.st = a.quick ? 'run' : 'enter';
    this.t = 0;
    this.out = true;
    this.clear();
    this.here = FROM; this.tail = HEAD; this.speed = 27;
    this.next = FROM + 112; this.open = 0; this.n = 0;
    this.mount(a, this.start);
    this.draw(true);
  }
  /** Set the player down on a rail with speed. */
  private mount(a: Adventure, at: Vector3) {
    const p = a.p, u = whereabouts(at).u;
    p.spawn(at, facing(u));
    p.vel.copy(along(u + 1, 0, 0, new Vector3()).sub(along(u, 0, 0, tmp))).normalize().multiplyScalar(27);
    p.vel.y = Math.min(0, p.vel.y);
  }
  private dice() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  update(a: Adventure) {
    const p = a.p;
    this.t += TICK;
    if (this.st === 'depart') {
      this.speed = Math.min(9, this.speed + 4.5 * TICK); this.depart += this.speed * TICK;
      if (this.t > 0.2 && this.t - TICK <= 0.2) a.say('horn', this.focus);
      if (this.t > DEPART) { this.board(a); a.say('cut', p.pos); }
      this.draw();
      return;
    }
    const w = whereabouts(p.pos);
    // Fallen and put back: standing still in mid-air is no way to start.
    if (p.state !== 'grind' && Math.hypot(p.vel.x, p.vel.z) < 3 && a.safe && this.st !== 'tear') this.mount(a, along(this.here, 0, 0.3, new Vector3()));
    this.here = Math.max(this.here, w.u);
    this.guide(a, w);
    this.drive(a);
    a.stage = { yaw: facing(this.here + 9), pitch: 0.19, dist: 9.4, fov: 76 };
    this.lay();
    this.meet(a, w);
    if (this.st === 'run' || this.st === 'tear') this.strike(a, w);
    switch (this.st) {
      case 'enter':
        if (this.t > INTRO - DEPART - 0.9 && this.t - TICK <= INTRO - DEPART - 0.9) a.say('horn', this.focus);
        if (this.t > INTRO - DEPART) { this.st = 'run'; this.t = 0; }
        break;
      case 'run': {
        const near = this.gap < 12.5;
        if (near && this.hook.off) a.say('open', this.hook.pos, 0);
        this.hook.off = !near && (this.hook.off || this.gap > 16);
        if (p.hook === this.hook) { this.st = 'tear'; this.t = 0; a.say('warn', this.hook.pos); }
        break;
      }
      case 'tear':
        if (p.hook !== this.hook && this.t < 0.35) { this.st = 'run'; break; }
        // Reeled in as it strains, so the boots clear the sleepers.
        if (p.hook === this.hook) p.rope = Math.min(p.rope, Math.max(4.4, 9 - this.t * 12));
        if (Math.floor(this.t * 12) !== Math.floor((this.t - TICK) * 12)) a.say('strain', along(this.tail + 0.2, this.hp % 2 ? 1.2 : -1.2, 0.8, new Vector3()));
        if (this.t > 0.6) this.rip(a);
        break;
      case 'daze':
        if (this.t > 1.6) { this.st = 'run'; this.t = 0; }
        break;
      case 'down':
        if (this.t > 0.5 && this.t < 2.6 && Math.floor(this.t * 4) !== Math.floor((this.t - TICK) * 4)) a.say('poof', this.cars[0].pos);
        if (this.t > 3.4) this.home(a);
        break;
    }
    this.fly(a);
    this.draw();
  }

  /** The engine's gone and the race is run: back to the platform it left from. */
  private home(a: Adventure) {
    this.out = false; this.gone = true;
    this.clear();
    a.stage = null;
    this.st = 'rest';
    a.p.spawn(this.c.clone().add(new Vector3(0, 0, 9)), NORTH);
    this.focus.copy(this.c);
    a.say('cut', a.p.pos);
    a.win();
  }

  /** Nobody should fall off a race: drifting off the side only ever leads to the nearest rail. */
  private guide(a: Adventure, w: { u: number; side: number; up: number }) {
    const p = a.p;
    if (p.rail) {
      // Hopping about is for dodging. It shouldn't be the fastest way to travel.
      // Changing rails keeps every bit of speed you had.
      if (!this.on) p.vel.setLength(this.st === 'daze' || this.st === 'down' ? 31 : this.pace);
      this.on = true; this.pace = p.vel.length();
      return;
    }
    this.on = false;
    if (p.state !== 'air' && p.state !== 'dive') return;
    const off = Math.max(-1, Math.min(1, Math.round(w.side / LANE))) * LANE - w.side, h = heading(w.u);
    const pull = Math.abs(w.side) > LANE + 0.4 ? 14 : p.vel.y < 0 ? 5 : 0, by = Math.sign(off) * Math.min(Math.abs(off), pull * TICK);
    p.pos.x += Math.cos(h) * by; p.pos.z += Math.sin(h) * by;
    // Jumping costs no ground either, whichever way you're leaning.
    if (p.move === 'Hurt') { this.pace = 17; return; }
    const v = p.vel.x * Math.sin(h) - p.vel.z * Math.cos(h), more = Math.max(0, Math.max(this.pace, 24) - v);
    if (p.state === 'air') { p.vel.x += Math.sin(h) * more; p.vel.z -= Math.cos(h) * more; }
  }

  /** It runs a touch slower than you can. Lose ground and it eases off; get close and it won't let you touch it. */
  private drive(a: Adventure) {
    this.roll += TICK;
    this.flee = Math.max(0, this.flee - TICK);
    const v = a.p.hook ? this.speed : Math.hypot(a.p.vel.x, a.p.vel.z);
    this.gap = this.tail - this.here;
    let want = [27.4, 27.7, 28][this.phase] + (this.flee > 0 ? 16 : 0);
    if (this.gap > 64 && this.flee <= 0) want -= Math.min(14, (this.gap - 64) * 0.35);
    if (this.gap < 9) want = Math.max(want, v + (8 - this.gap) * 1.5);
    if (this.st === 'tear') want = 25;
    if (this.st === 'down') want = 39;
    this.speed += (want - this.speed) * (this.gap < 9 ? 0.09 : 0.025);
    if (this.st === 'down' && this.t < 0.1) this.speed = 36;
    this.tail += this.speed * TICK;
    if (this.st !== 'tear' && this.tail < this.here + 5.5) this.tail = this.here + 5.5;
  }

  /** Lay out what's coming, always further off than anyone can see it. */
  private lay() {
    while (this.next < this.here + 150) {
      const u = this.next, ph = this.phase, r = this.dice(), i = this.n++;
      this.next += [52, 45, 40][ph] + this.dice() * 6;
      if (i % 3 === 2) { this.put('bar', u, [-1, 0, 1]); if (r < 0.5) this.put('boost', u + 20, [Math.floor(this.dice() * 3) - 1]); continue; }
      // The way through is never more than one hop from the last one.
      const was = this.open, to = was === 0 ? (r < 0.5 ? -1 : 1) : r < 0.7 ? 0 : was;
      this.open = to;
      const shut = [-1, 0, 1].filter((l) => l !== to), two = ph > 0 || i > 3;
      this.put('gate', u, two ? shut : [was === to ? shut[0] : was]);
      if (this.dice() < 0.45) this.put('boost', u + 14, [to]);
    }
  }
  private put(kind: Block['kind'], u: number, lanes: number[]) {
    const b = this.blocks.find((q) => q.done);
    if (!b) return;
    Object.assign(b, { kind, u, lanes, up: 0, live: false, done: false });
    const q = b.prop;
    along(u, 0, 0, q.pos); q.prev.copy(q.pos); q.yaw = q.prevYaw = facing(u);
    q.a = 0; q.b = kind === 'gate' ? 0 : kind === 'bar' ? 1 : 2;
    q.c = lanes.reduce((s, l) => s | (1 << (l + 1)), 0);
    q.on = false;
  }

  /** Barriers spring up behind the train as it passes. Whatever can't be seen in time stays down. */
  private meet(a: Adventure, w: { u: number; side: number; up: number }) {
    const p = a.p;
    for (const b of this.blocks) {
      if (b.done) continue;
      const far = b.u - w.u;
      // Arrows never ask you onto a rail that's about to be hit.
      const hot = b.kind === 'boost' && far < 50 && this.shots.some((s) => s.t >= 0 && b.lanes.includes(s.lane));
      b.prop.on = (b.live || b.kind === 'boost') && !hot && b.u < this.tail - 2;
      if (far < -14) { b.done = true; b.prop.on = false; continue; }
      if (b.kind !== 'boost' && !b.live && b.u < this.tail - 3 && far < 72) {
        if (far < 42 || this.st !== 'run') { b.done = true; continue; }
        b.live = true; b.prop.on = true;
        a.say('pop', b.prop.pos);
      }
      // Up when it springs, flat again once it's behind you and in the way of the view.
      if (b.live) b.up = far < -1.5 ? Math.max(0, b.up - TICK / 0.14) : Math.min(1, b.up + TICK / 0.22);
      if (far < -1.5 && b.up <= 0) b.prop.on = false;
      b.prop.a = b.up;
      if (Math.abs(far) > 0.55) continue;
      const on = b.lanes.some((l) => Math.abs(l * LANE - w.side) < 1.25);
      if (!on) continue;
      if (b.kind === 'boost') {
        if (w.up > 1.2 || !p.rail || hot) continue;
        p.vel.setLength(p.T.railMax * PACE); b.done = true; b.prop.on = false;
        a.say('boost', p.pos);
      } else if (b.live && w.up < (b.kind === 'bar' ? 0.75 : 4) && this.st === 'run') {
        b.done = true; b.prop.on = false;
        a.say('smash', p.pos);
        this.knock(a);
      }
    }
  }

  /** Knocked back down the line, but still over the rails. */
  private knock(a: Adventure) {
    const u = this.here, back = along(u, 0, 0, new Vector3()).sub(along(u + 1, 0, 0, tmp));
    if (a.hurt(a.p.pos.clone().add(back), 13, 7)) this.flee = Math.max(this.flee, this.gap > 62 ? 0 : 0.8);
  }

  /** Barrels lobbed off the back. The rail lights up first and stays lit until they land. */
  private strike(a: Adventure, w: { u: number; side: number; up: number }) {
    const every = [3.4, 2.6, 2.1][this.phase], busy = this.shots.some((s) => s.t >= 0);
    // Never on top of a barrier: one thing to think about at a time.
    const clear = !this.blocks.some((b) => b.live && !b.done && b.u - w.u > -2 && b.u - w.u < 58);
    if (this.st === 'run' && !busy) this.aim += TICK;
    if (this.st === 'run' && !busy && this.aim > (this.gap < 40 ? every * 0.6 : every) && clear && this.gap < 64) {
      this.aim = 0;
      const lane = Math.max(-1, Math.min(1, Math.round(w.side / LANE))), n = this.phase === 0 ? 1 : 2;
      const also = lane === 0 ? (this.dice() < 0.5 ? -1 : 1) : -lane;
      for (const l of n === 1 ? [lane] : [lane, also]) { const s = this.shots[l + 1]; s.t = 0; }
      a.say('windup', this.cars[this.hp].pos, 2);
    }
    for (const s of this.shots) {
      if (s.t < 0) continue;
      s.t += TICK;
      if (s.t < AIM) continue;
      s.t = -1;
      along(w.u, s.lane * LANE, 0, tmp);
      a.say('poof', tmp); a.say('bossStun', tmp);
      if (Math.abs(w.side - s.lane * LANE) < 1.3 && w.up < 1.2 && this.st === 'run') this.knock(a);
    }
  }

  /** Off comes the last cart. */
  private rip(a: Adventure) {
    const p = a.p, q = this.cars[this.hp], h = heading(this.tail), side = this.hp % 2 ? 1 : -1;
    this.hp--;
    a.say('boom', q.pos); a.say('bossHit', q.pos, this.hp);
    this.loose = { q, v: new Vector3(Math.sin(h) * 5 + Math.cos(h) * side * 21, 12, -Math.cos(h) * 5 + Math.sin(h) * side * 21) };
    this.hook.off = true;
    this.tail += PITCH; this.gap = this.tail - this.here;
    a.hearts = Math.min(3, a.hearts + 1);
    for (const s of this.shots) s.t = -1;
    // Swung forward onto the middle rail, faster than before.
    const u = whereabouts(p.pos).u + 23;
    p.throwTo(along(u, 0, 0.35, new Vector3()), 1.2, 0.72);
    this.t = 0; this.flee = 2.3; this.aim = -1;
    if (this.hp === 0) { this.st = 'down'; return; }
    this.st = 'daze';
  }

  private fly(a: Adventure) {
    const l = this.loose;
    if (!l) return;
    l.v.y -= 24 * TICK;
    l.q.pos.addScaledVector(l.v, TICK); l.q.yaw += 2.4 * TICK; l.q.b += 3.2 * TICK;
    if (l.q.pos.y < -36) { a.say('poof', l.q.pos); l.q.on = false; this.loose = null; }
  }

  private draw(cut = false) {
    this.cars.forEach((q, i) => {
      if (this.loose?.q === q) return;
      q.on = !this.gone && (i <= this.hp || this.st === 'rest');
      q.c = this.st === 'daze' || this.st === 'down' ? 1 : 0;
      if (!this.out) {
        q.pos.set(this.c.x, this.c.y - 2.2, this.c.z - 30 - TAIL - (3 - i) * PITCH - this.depart);
        q.yaw = NORTH; q.b = 0;
      } else if (i === 0 && this.st === 'down') {
        // Too fast, too light, and there's a bend coming.
        const u = this.tail + TAIL, k = Math.max(0, this.t - 0.9);
        along(u, -k * k * 9, k * 7 - k * k * 13, q.pos);
        q.yaw = facing(u) + k * 0.9; q.b = k * -0.7;
        if (q.pos.y < -40) q.on = false;
      } else {
        const u = this.tail + TAIL + (this.hp - i) * PITCH;
        along(u, 0, 0, q.pos); q.yaw = facing(u); q.b = 0;
        if (this.st === 'tear' && i === this.hp) {
          // Fighting the rope: the back lifts, and it bucks harder until it goes.
          const k = Math.min(1, this.t / 0.6); q.pos.y += k * 0.5; q.b = k * 0.13; q.yaw += Math.sin(this.t * 55) * 0.05 * k;
        }
      }
      if (cut) { q.prev.copy(q.pos); q.prevYaw = q.yaw; }
    });
    if (this.out) along(this.tail + 2, 0, 3, this.focus);
  }
}
const tmp = new Vector3();
