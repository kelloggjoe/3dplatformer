import { Vector3 } from 'three';
import type { Adventure, Boss, Prop } from '../adventure';
import type { Body } from '../collision';
import { TICK } from '../game';
import type { HubKit } from './kit';

const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
/** Length of his entrance. */
const INTRO = 3.6;
const SECTOR = Math.PI / 6;

type State = 'rest' | 'enter' | 'stalk' | 'windup' | 'charge' | 'stun' | 'daze' | 'down';

/**
 * He follows you round, paws the ground, then charges in a dead straight line. The trick is to be
 * standing with dynamite behind you when he makes up his mind, and somewhere else when he arrives.
 */
export class Bull implements Boss {
  name = 'The Bull';
  readonly max = 3;
  hp = 3;
  tip = 'Stand with dynamite behind you, then get out of the way';
  start: Vector3; facing = Math.PI;
  focus = new Vector3();
  st: State = 'rest';
  yaw = 0;
  private t = 0;
  /** Charges left before he has to catch his breath. */
  private chain = 0;
  /** Furious charges still to come. The dynamite is covered until he has worn himself out. */
  private rage = 0;
  private speed = 0;
  private shock = -1;
  /** This charge already hit you, so it doesn't cost him too. */
  private spent = false;
  private body: Prop;
  private lane: Prop;
  private wave: Prop;
  bombs: { angle: number; pos: Vector3; body: Body; prop: Prop; live: boolean }[];

  constructor(k: HubKit, private c: Vector3, private R: number, bombs: Bull['bombs']) {
    this.bombs = bombs;
    this.start = new Vector3(c.x, c.y, c.z + R * 0.62);
    this.body = k.prop('bull', c);
    this.lane = k.prop('lane', c, 1, 0, false);
    this.wave = k.prop('shock', c, 1, 0, false);
  }

  /** 0 at first, 1 after the first hit, 2 after the second. */
  intro() {
    const { x, y, z } = this.c, at = (a: number, b: number, c: number) => new Vector3(x + a, y + b, z + c), look = at(0, 1.7, 0);
    return [
      { from: at(7, 1.6, 5), to: at(3.4, 1.2, 6.2), look, hold: 1.6 },
      { from: at(-3, 0.7, 7), to: at(-2, 0.9, 5.4), look: at(0, 1, 0), hold: 2 },
    ];
  }
  /** Keep him in the picture: he's about to do something. */
  get alert() { return this.st === 'windup' || this.st === 'charge'; }
  get phase() { return Math.min(2, this.max - this.hp); }
  safe() { return this.start; }

  private go(s: State) { this.st = s; this.t = 0; }

  rest() {
    this.st = 'rest';
    this.focus.copy(this.c); 
    this.yaw = Math.PI;
    this.shock = -1; this.rage = 0; this.chain = 0;
    for (const b of this.bombs) this.arm(b, true);
    this.draw();
    this.body.on = true;
  }
  reset(a: Adventure) {
    this.rest();
    // The first time he makes an entrance. After a loss, straight back to it.
    this.go('enter');
    this.focus.y = this.c.y;
    if (a.quick) { this.t = INTRO - 0.9; this.yaw = 0; }
  }
  private arm(b: Bull['bombs'][0], live: boolean) { b.live = live; b.body.off = !live; b.prop.on = live; }

  /** The bomb he'd hit going along `yaw` from here, if any. */
  target(yaw = this.yaw) {
    const x = this.focus.x - this.c.x, z = this.focus.z - this.c.z, dx = Math.sin(yaw), dz = Math.cos(yaw);
    const b = x * dx + z * dz, r = this.R - 2, d = Math.max(0, -b + Math.sqrt(Math.max(0, b * b - (x * x + z * z - r * r))));
    const at = Math.atan2(x + dx * d, z + dz * d);
    // A little wider than it looks, so near enough is good enough.
    return { d, bomb: this.rage ? undefined : this.bombs.find((q) => q.live && Math.abs(wrap(q.angle - at)) < SECTOR * 0.62) };
  }

  update(a: Adventure) {
    const p = a.p.pos, me = this.focus, dx = p.x - me.x, dz = p.z - me.z, dist = Math.hypot(dx, dz), to = Math.atan2(dx, dz), ph = this.phase;
    this.t += TICK;
    const turn = (rate: number) => { const d = wrap(to - this.yaw); this.yaw = wrap(this.yaw + Math.max(-rate * TICK, Math.min(rate * TICK, d))); };
    switch (this.st) {
      case 'enter':
        // He hears you, wheels round, rears up, slams down and paws the dirt.
        if (this.t > 0.7) turn(5);
        me.y = this.c.y + 1.7 * Math.sin(Math.PI * Math.max(0, Math.min(1, (this.t - 1.6) / 0.6)));
        if (this.t >= 2.2 && this.t - TICK < 2.2) { a.say('bossStun', me); a.say('windup', me); }
        if (this.t > INTRO) { this.go('stalk'); this.chain = 0; }
        break;
      case 'stalk':
        turn(3);
        if (dist < 8) this.backUp(7);
        else if (dist > 9) { me.x += Math.sin(this.yaw) * 4.5 * TICK; me.z += Math.cos(this.yaw) * 4.5 * TICK; }
        if (this.t > [1.1, 0.8, 0.6][ph] && Math.abs(wrap(to - this.yaw)) < 0.25) { this.chain = this.rage ? this.rage - 1 : ph; this.windup(a); }
        break;
      case 'windup': {
        const T = this.pawing;
        // He stops following you a moment before he goes: that is your cue.
        if (this.t < T - 0.3) { turn(this.t < 0.2 ? 6 : 3.6); if (dist < 9) this.backUp(8); }
        if (this.t > T) { this.go('charge'); this.spent = false; this.speed = [15, 18, 21][ph]; a.say('charge', me, ph); }
        break;
      }
      case 'charge': {
        this.speed = Math.min([20, 24, 28][ph], this.speed + 22 * TICK);
        me.x += Math.sin(this.yaw) * this.speed * TICK; me.z += Math.cos(this.yaw) * this.speed * TICK;
        const x = me.x - this.c.x, z = me.z - this.c.z, r = Math.hypot(x, z);
        if (r > this.R - 2.4 && x * Math.sin(this.yaw) + z * Math.cos(this.yaw) > 0) { me.x = this.c.x + (x / r) * (this.R - 2.4); me.z = this.c.z + (z / r) * (this.R - 2.4); this.touch(a); this.crash(a); }
        break;
      }
      case 'stun':
        if (this.t > (this.chain > 0 ? 0.35 : 1.7)) { if (this.chain-- > 0) this.windup(a); else this.go('stalk'); }
        break;
      case 'daze':
        if (this.t > 2.3) { this.rage = this.phase + 1; a.say('warn', me); this.go('stalk'); }
        break;
      case 'down':
        if (this.t > 1.4 && a.mode === 'fight') { this.body.on = false; a.say('poof', me); a.win(); }
        break;
    }
    if (this.st !== 'down' && this.st !== 'enter') this.touch(a);
    this.ripple(a);
    this.draw();
  }

  /** Makes room for a run-up, so there's no safe spot under his nose. */
  private backUp(speed: number) {
    const me = this.focus, x = me.x - Math.sin(this.yaw) * speed * TICK, z = me.z - Math.cos(this.yaw) * speed * TICK;
    if (Math.hypot(x - this.c.x, z - this.c.z) < this.R - 2.6) { me.x = x; me.z = z; return; }
    // Back against the wall: sidle to the middle instead.
    const dx = this.c.x - me.x, dz = this.c.z - me.z, d = Math.hypot(dx, dz) || 1;
    me.x += (dx / d) * speed * TICK; me.z += (dz / d) * speed * TICK;
  }

  private get pawing() { return this.chain < this.phase ? 0.8 : [1.25, 1.05, 0.95][this.phase]; }
  private windup(a: Adventure) { this.go('windup'); a.say('windup', this.focus, this.phase); }

  private crash(a: Adventure) {
    const { bomb } = this.target(), me = this.focus;
    if (!bomb || this.spent) {
      a.say('bossStun', me);
      if (this.rage && --this.rage === 0) a.say('tick', me, 2);
      if (this.phase === 2) { this.shock = 0; this.wave.pos.copy(me).setY(this.c.y); this.wave.prev.copy(this.wave.pos); }
      return this.go('stun');
    }
    this.arm(bomb, false);
    a.say('boom', bomb.pos);
    const tries = a.losses;
    if (bomb.pos.distanceTo(a.p.pos) < 5) a.hurt(bomb.pos, 12, 10);
    // That was the last heart: he starts afresh too.
    if (a.losses !== tries) return;
    this.hp--;
    a.say('bossHit', me, this.hp);
    this.shock = -1;
    this.go(this.hp ? 'daze' : 'down');
    // Thrown back off the wall.
    me.x -= Math.sin(this.yaw) * 2; me.z -= Math.cos(this.yaw) * 2;
  }

  /** Contact with his body: about 2.4 m wide and 4 m long. */
  private touch(a: Adventure) {
    const p = a.p, me = this.focus, x = p.pos.x - me.x, z = p.pos.z - me.z, s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    const f = x * s + z * c, side = x * c - z * s, up = p.pos.y - this.c.y;
    if (Math.abs(side) > 1.5 || f < -2.3 || f > (this.st === 'charge' ? 3 : 2.3) || up > 2.7) return;
    if (up > 1.7 && p.vel.y < 0) { p.hopOff(3); a.say('bounce', p.pos, 1); return; }
    if (this.st === 'charge') { if (a.hurt(me, 13, 11)) this.spent = true; return; }
    if (a.safe) return;
    // Otherwise just a wall of muscle.
    const push = (1.5 - Math.abs(side)) * Math.sign(side || 1), k = Math.min(1, 14 * TICK);
    p.pos.x += c * push * k; p.pos.z -= s * push * k;
  }

  private ripple(a: Adventure) {
    this.wave.on = this.shock >= 0;
    if (this.shock < 0) return;
    this.shock += 13 * TICK;
    const d = Math.hypot(a.p.pos.x - this.wave.pos.x, a.p.pos.z - this.wave.pos.z);
    if (Math.abs(d - this.shock) < 0.45 && a.p.pos.y - this.c.y < 0.45) a.hurt(this.wave.pos, 6, 9);
    this.wave.size = Math.max(0.1, this.shock);
    if (this.shock > this.R * 2) this.shock = -1;
  }

  private draw() {
    const b = this.body, me = this.focus;
    b.pos.copy(me);
    if (this.st === 'charge') b.pos.y += Math.abs(Math.sin(this.t * 24)) * 0.18;
    b.yaw = this.yaw;
    if (Math.abs(b.yaw - b.prevYaw) > Math.PI) b.prevYaw = b.yaw;
    // a: head down, b: pawing, c: seeing stars.
    b.a += ((this.st === 'windup' || this.st === 'charge' || (this.st === 'enter' && this.t > 2.2) ? 1 : 0) - b.a) * 0.08;
    b.b = this.st === 'windup' ? this.t : this.st === 'enter' && this.t > 2.3 ? this.t - 2.3 : 0;
    b.c = this.st === 'daze' || this.st === 'stun' ? 1 : this.st === 'down' ? 2 : 0;
    const l = this.lane;
    l.on = this.st === 'windup' || this.st === 'charge';
    if (l.on) {
      const { d, bomb } = this.target();
      l.pos.copy(me).setY(this.c.y); l.prev.copy(l.pos);
      l.yaw = l.prevYaw = this.yaw; l.size = d + 1.5;
      l.a = this.st === 'charge' ? 1 : Math.min(1, this.t / this.pawing);
      l.b = bomb ? 1 : 0;
    }
    for (const q of this.bombs) q.prop.b += ((this.rage || this.st === 'daze' ? 1 : 0) - q.prop.b) * 0.06;
    for (const q of this.bombs) q.prop.a = l.on && this.target().bomb === q ? 1 : 0;
  }
}
