import { type BufferGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Adventure, Boss, Prop } from '../adventure';
import { clean } from '../builder';
import type { Body } from '../collision';
import { TICK } from '../game';
import type { Launcher, Vent } from '../player';
import type { Rail } from '../rail';
import { EAST, type HubKit, sector, V, WEST } from './kit';

const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
const ease = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const INTRO = 4.4;
/** What is left of the floor at the end, and how far it reaches at the start. */
export const CORE = 8, FLOOR = 18;
/** Height of its back while the beak is stuck. */
const BACK = 6.6;
/** His chair, beyond the far side of the table. */
export const THRONE = V(0, 3.6, -27);
/** Seconds he sits there being pleased with himself before he gets up. */
const SIT = 2.3;
/** Seconds between a blow picking its spot and starting to fall; and how long the sweep winds up. */
const LOCK = 0.42, LINE = 1.35;
/** How long he teeters before the last drop. */
const FALL = 1.7;

type State = 'rest' | 'enter' | 'circle' | 'brace' | 'gust' | 'line' | 'sweep' | 'aim' | 'dive' | 'lift' | 'stuck' | 'daze' | 'down';
type Attack = 'gust' | 'sweep' | 'fake' | 'dive';
const PLAN: Attack[][] = [['gust', 'dive'], ['gust', 'sweep', 'dive'], ['sweep', 'gust', 'fake', 'dive']];
/** A sweep: half the width of its path, and how long it takes to cross. */
export const SWATHE = 3.6, CROSS = 1;

/**
 * The man who owns the city. He circles, fans the money at you, drags a croupier's rake across the table,
 * then drops on you beak first. Miss, and the last dive of the set jams his beak in the felt and cracks a
 * vent open. Every hit costs more of the table, so the vent gets further away.
 */
export class Vulture implements Boss {
  name = 'The Vulture';
  readonly max = 3;
  hp = 3;
  tip = 'Dodge until his beak sticks in the table, ride the vent that opens, glide over the seat of his trousers and ground pound';
  start: Vector3; facing = Math.PI;
  tall = true;
  focus = new Vector3();
  st: State = 'rest';
  /** Where the next dive lands. */
  mark = new Vector3();
  vents: Vent[];
  rail: Rail;
  private t = 0;
  private step = 0;
  private yaw = 0;
  private pitch = 0;
  private from = new Vector3();
  private him: Prop;
  private lane: Prop;
  private to = new Vector3();
  private ring: Prop;
  private wind: Prop;
  private floor: { body: Body; fall: number; loose: boolean }[] = [];
  private walls: Body;
  private rise = 0;
  private pads: Launcher[];
  private gone = false;

  constructor(k: HubKit, private c: Vector3) {
    this.start = c.clone().add(V(0, 0, 5));
    k.paint('felt');
    k.pillar(c.x, c.y, c.z, CORE, 4, 48);
    k.paint('chip');
    for (let i = 0; i < 6; i++) {
      const g = sector(CORE + 0.02, FLOOR, (i - 0.5) * (Math.PI / 3), (i + 0.5) * (Math.PI / 3), -2.4, 0), q = { body: null as unknown as Body, fall: 0, loose: false };
      q.body = k.mover(g, (t, b) => { b.pos.set(c.x + (q.loose && !q.fall ? Math.sin(t * 60 + i) * 0.05 : 0), c.y - q.fall, c.z); }, 'felt');
      this.floor.push(q);
    }
    // First vent in the floor itself, the second along a rail, the third past a wall. None of them far: the glide back is the part that matters.
    const e = k.frame(c.x, c.y, c.z, EAST), w = k.frame(c.x, c.y, c.z, WEST).to(CORE + 4.6);
    e.round(29, 0, 0, 5, 3); w.round(23.4, 0, 0, 5, 3);
    this.vents = [k.vent(c.x, c.y, c.z - 11, 2.4, 20, 13), e.vent(30, 0, 0, 2.5, 24, 13), w.vent(24.4, 0, 0, 2.5, 24, 13)];
    this.rail = e.rail([CORE + 1.4, 0, 0.9], [17, -3.4, 1.6], [24.6, 0, 1]);
    const both = [0].map((i) => {
      const at = 3 + i * 10.5, side = i % 2 ? -1 : 1;
      return w.box(at, at + 12, side > 0 ? 2.1 : -3.3, side > 0 ? 3.3 : -2.1, -5 + i * 2, 7 + i * 3.4);
    });
    // A plank to get up speed on.
    both.push(w.box(-5.2, 0, -2.6, 2.6, -1.2, 0));
    this.walls = k.mover(join(both), (_, b) => { b.pos.set(0, -34 * (1 - ease(this.rise)), 0); }, 'card');
    this.walls.grip = true;
    k.scuff(w.P(3.6, 2.1, 2.4), w.P(14, 2.1, 3.1), w.P(0, -1).sub(w.P(0)), this.walls);
    this.pads = [k.launcher(e.P(26.6, 3), this.start.clone(), 9, 1.7), k.launcher(w.P(21.2, -3), this.start.clone(), 8, 1.7)];
    this.him = k.prop('vulture', c);
    this.ring = k.prop('mark', c, 2.7, 0, false);
    this.lane = k.prop('lane', c, 56, 0, false); this.lane.c = (SWATHE * 2) / 3; this.lane.b = 1;
    this.wind = k.prop('gust', c, 22, 0, false);
    k.scripts.push((a) => { if (a.mode !== 'fight') this.idle(); });
  }

  get phase() { return Math.min(2, this.max - this.hp); }
  get vent() { return this.vents[this.phase]; }
  /** Seconds the beak stays put. */
  get hold() { return [11, 17, 21][this.phase]; }
  get left() { return this.st === 'stuck' ? this.hold - this.t : 0; }
  safe() { return this.start.clone().sub(this.c).multiplyScalar(this.focus.distanceTo(this.start) < 5 ? -1 : 1).add(this.c); }
  /** True once the next blow has picked its spot. */
  get locked() { return this.st === 'dive' || this.st === 'sweep' || (this.st === 'aim' && this.t >= [1.5, 1.25, 1.1][this.phase] - LOCK) || (this.st === 'line' && this.t >= LINE - LOCK); }
  private go(s: State) { this.st = s; this.t = 0; this.from.copy(this.focus); }

  intro() {
    const at = (x: number, y: number, z: number) => V(this.c.x + x, this.c.y + y, this.c.z + z);
    return [
      { from: at(4.5, 2.6, -14.5), to: at(2.2, 3.4, -17), look: at(0, 5, -27), hold: SIT },
      { from: at(-6, 7, 3), to: at(-2.6, 5.4, 1), look: at(0, 5.2, -7), hold: INTRO - SIT },
    ];
  }

  rest(a: Adventure) {
    this.st = 'rest';
    this.gone = a.beaten && a.mode !== 'fight';
    this.him.on = !this.gone;
    this.him.c = 0;
    this.whole();
    for (const v of this.vents) v.on = false;
    this.ring.on = this.wind.on = this.lane.on = false;
    this.idle();
  }
  reset(a: Adventure) {
    a.stage = null;
    this.whole();
    for (const v of this.vents) v.on = false;
    this.ring.on = this.wind.on = this.lane.on = false;
    this.him.on = true; this.him.c = 0;
    this.gone = false;
    this.step = 0;
    this.focus.copy(this.c).add(THRONE);
    this.go('enter');
    if (a.quick) { this.focus.set(this.c.x, this.c.y + 9, this.c.z - 22); this.go('circle'); }
    this.pitch = 0; this.yaw = 0;
    this.draw();
  }
  /** Floor back together, ways across put away. */
  private whole() {
    for (const q of this.floor) { q.fall = 0; q.loose = false; q.body.off = false; }
    this.rise = 0; this.walls.off = true; this.vents[0].bare = false;
    this.rail.hidden = true;
    for (const l of this.pads) l.off = true;
  }

  /** Nobody fighting: he never gets up if he doesn't have to. */
  private idle() {
    this.him.on = !this.gone;
    if (this.gone) return;
    this.focus.copy(this.c).add(THRONE);
    this.yaw = 0;
    this.pitch = 0;
    this.draw();
  }

  update(a: Adventure) {
    const p = a.p, me = this.focus, { c, phase: ph } = this;
    this.t += TICK;
    const face = (x: number, z: number, rate = 4) => { const d = wrap(Math.atan2(x - me.x, z - me.z) - this.yaw); this.yaw = wrap(this.yaw + Math.max(-rate * TICK, Math.min(rate * TICK, d))); };
    const tip = (to: number, k = 0.06) => { this.pitch += (to - this.pitch) * k; };
    switch (this.st) {
      case 'enter': {
        // A chuckle from the chair, then up and over the table, coat straining.
        const t = ease((this.t - SIT) / 1.3);
        me.copy(c).add(THRONE).lerp(tmp.set(c.x, c.y + 5, c.z - 7), t); me.y += Math.sin(t * Math.PI) * 3;
        this.yaw = 0; tip(this.t < SIT ? 0 : t < 1 ? 0.3 : -0.25);
        if (this.t >= SIT + 1.3 && this.t - TICK < SIT + 1.3) { a.say('bossStun', me); a.say('screech', me); }
        if (this.t > INTRO) this.go('circle');
        break;
      }
      case 'circle': {
        // Swing out wide and come round.
        const r = Math.hypot(me.x - c.x, me.z - c.z), at = Math.atan2(me.x - c.x, me.z - c.z) + 1.1 * TICK, R = r + (21 - r) * 0.03;
        me.x = c.x + Math.sin(at) * R; me.z = c.z + Math.cos(at) * R; me.y += (c.y + 6 - me.y) * 0.03;
        this.yaw = wrap(this.yaw + wrap(at + Math.PI / 2 - this.yaw) * 0.08); tip(0.05);
        if (this.t > [1.9, 1.5, 1.2][ph]) this.next(a);
        break;
      }
      case 'brace':
        face(c.x, c.z, 7); tip(-0.55); me.y += (c.y + 4.6 - me.y) * 0.05;
        this.wind.on = true; this.wind.yaw = this.wind.prevYaw = this.yaw; this.wind.a = Math.min(0.4, this.t);
        if (this.t > 1.2) { this.go('gust'); a.say('wind', me); }
        break;
      case 'gust': {
        tip(-0.35);
        this.wind.a = 1;
        // Strong enough to carry you off if you stand still. Run into it, or crouch and hang on.
        const k = Math.min(1, this.t * 4) * (p.state === 'crouch' || p.state === 'swing' ? 0.2 : 1) * 7.2 * TICK;
        if (!a.safe && p.state !== 'grind') { p.pos.x += Math.sin(this.yaw) * k; p.pos.z += Math.cos(this.yaw) * k; }
        if (this.t > 1.9) { this.wind.on = false; this.next(a); }
        break;
      }
      case 'line': {
        // Down at floor level, off the edge, with its path marked out. Jump it, or get out of the way.
        const d = Math.hypot(me.x - c.x, me.z - c.z) || 1, x = c.x + ((me.x - c.x) / d) * 25, z = c.z + ((me.z - c.z) / d) * 25;
        me.x += (x - me.x) * 0.05; me.z += (z - me.z) * 0.05; me.y += (c.y + 1.1 - me.y) * 0.05;
        if (this.t < LINE - LOCK) { this.mark.set(p.pos.x, c.y, p.pos.z); face(p.pos.x, p.pos.z, 9); }
        tip(-0.15);
        this.lane.on = this.t > 0.35;
        this.lane.pos.copy(me).setY(c.y); this.lane.prev.copy(this.lane.pos); this.lane.yaw = this.lane.prevYaw = this.yaw; this.lane.a = Math.min(1, this.t / LINE);
        if (this.t >= LINE - LOCK && this.t - TICK < LINE - LOCK) a.say('screech', me);
        if (this.t > LINE) { this.go('sweep'); this.to.set(me.x + Math.sin(this.yaw) * 54, c.y + 1.1, me.z + Math.cos(this.yaw) * 54); a.say('wind', me); }
        break;
      }
      case 'sweep': {
        me.lerpVectors(this.from, this.to, Math.min(1, this.t / CROSS));
        tip(0);
        const x = p.pos.x - me.x, z = p.pos.z - me.z, s = Math.sin(this.yaw), k = Math.cos(this.yaw);
        if (Math.abs(x * k - z * s) < SWATHE && Math.abs(x * s + z * k) < 2 && p.pos.y - c.y < 1.4 && p.pos.y > c.y - 1) a.hurt(tmp.set(p.pos.x * 2 - c.x + s * 0.01, 0, p.pos.z * 2 - c.z), 7, 9); // Knocks you back toward the middle, not off the edge.
        if (this.st !== 'sweep') break;
        this.lane.a = 1;
        if (this.t > CROSS) { this.lane.on = false; this.mark.copy(c); this.next(a); }
        break;
      }
      case 'aim': {
        // High overhead. The ring follows you, then stops: that's when to move.
        const T = [1.5, 1.25, 1.1][ph], lock = LOCK;
        // Aimed at where you're heading: keep going and it finds you, stop or turn and it doesn't.
        if (this.t < T - lock) a.ahead(p.grounded ? LOCK + 0.3 : 0.3, this.mark);
        const r = Math.hypot(this.mark.x - c.x, this.mark.z - c.z), max = r > 22 ? 60 : ph ? FLOOR - 3 : FLOOR - 2;
        if (r > max) { this.mark.x = c.x + ((this.mark.x - c.x) * max) / r; this.mark.z = c.z + ((this.mark.z - c.z) * max) / r; }
        this.mark.y = c.y;
        // Off to the side he came from, low enough to look you in the eye while he lines it up.
        const dx = me.x - this.mark.x, dz = me.z - this.mark.z, d = Math.hypot(dx, dz) || 1;
        me.lerp(tmp.set(this.mark.x + (dx / d) * 9, c.y + 8.5, this.mark.z + (dz / d) * 9), 0.05);
        face(p.pos.x, p.pos.z, 5); tip(this.t < T - lock ? 0.35 : -0.5, 0.1);
        this.ring.on = true; this.ring.pos.copy(this.mark); this.ring.prev.copy(this.mark); this.ring.a = Math.min(1, this.t / T); this.ring.b = this.t >= T - lock ? 1 : 0;
        if (this.t >= T - lock && this.t - TICK < T - lock) a.say('screech', me);
        if (this.t > T) this.go('dive');
        break;
      }
      case 'dive': {
        const t = this.t / 0.3;
        tip(1.15, 0.3);
        me.lerpVectors(this.from, tmp.copy(this.mark).setY(this.mark.y + 4.2), Math.min(1, t * t));
        if (t < 1) break;
        this.ring.on = false;
        a.say('boom', this.mark);
        const near = Math.hypot(p.pos.x - this.mark.x, p.pos.z - this.mark.z) < 2.8 && p.pos.y - this.mark.y < 3.2 && p.pos.y > this.mark.y - 1;
        const hit = near && a.hurt(this.mark, 12, 9);
        // That was the last heart: already starting over.
        if (this.st !== 'dive') break;
        const far = Math.hypot(this.mark.x - c.x, this.mark.z - c.z) > 22;
        if (hit || a.safe || far || PLAN[ph][this.step] !== 'dive') { if (hit || a.safe) this.step = Math.max(0, this.step - 1); this.go('lift'); break; }
        this.go('stuck');
        this.vent.on = true;
        for (const l of this.pads) l.off = true;
        a.say('crumble', this.vent.pos);
        a.say('poof', this.vent.pos);
        break;
      }
      case 'lift':
        // A yank, and up.
        tip(this.t < 0.45 ? 1.15 : 0.1, 0.08);
        if (this.t > 0.45) me.y += (this.mark.y + 11 - me.y) * 0.05;
        if (this.t > 1) this.next(a);
        break;
      case 'stuck':
        tip(1.15, 0.2);
        this.touch(a);
        if (this.st === 'stuck' && this.t > this.hold) { this.vent.on = false; a.say('screech', me); this.step = 0; this.go('lift'); }
        break;
      case 'daze':
        tip(0.1);
        me.y += (c.y + 6.5 - me.y) * 0.03; me.z += (c.z - 20 - me.z) * 0.03; me.x += (c.x - me.x) * 0.02;
        face(c.x, c.z);
        // The floor gives warning before it goes.
        if (this.t > 0.5) for (const [i, q] of this.floor.entries()) if (!q.body.off && (ph > 1 || i % 2 === 1)) {
          if (!q.loose) { q.loose = true; a.say('crumble', sectorAt(c, i)); }
          if (this.t > 2) { if (i === 3) this.vents[0].bare = true; q.fall += 9 * (this.t - 2) * TICK * 2; if (q.fall > 40) q.body.off = true; }
        }
        if (this.t > 1) { if (ph === 1) this.rail.hidden = false; else { this.rail.hidden = true; this.walls.off = false; this.rise = Math.min(1, (this.t - 1) / 1.6); } }
        if (this.t > 3.8) { this.step = 0; this.next(a, true); }
        break;
      case 'down':
        // Reels back off the edge of his own table, hangs there a moment, and goes.
        a.stage = { yaw: Math.PI, pitch: 0.16, dist: 11 };
        if (this.t < FALL) { me.lerp(tmp.set(c.x, c.y + 5.5, c.z - 15), 0.045); face(c.x, c.z, 9); } else { me.y -= (this.t - FALL) * 26 * TICK; this.yaw += 4 * TICK; }
        if (this.t > 0.6 && Math.floor(this.t * 5) !== Math.floor((this.t - TICK) * 5)) a.say('poof', me);
        if (this.t > FALL + 1.7 && a.mode === 'fight') { a.stage = null; this.gone = true; this.him.on = false; this.whole(); a.win(); }
        break;
    }
    // A way back for anyone left out on a rock once the vent has shut.
    for (const [i, l] of this.pads.entries()) l.off = this.st === 'stuck' || this.st === 'down' || ph !== i + 1;
    this.draw();
  }

  private next(a: Adventure, first = false) {
    if (!first) this.step = (this.step + (this.st === 'circle' ? 0 : 1)) % PLAN[this.phase].length;
    const what = PLAN[this.phase][this.step];
    if (what === 'gust' && this.st !== 'circle') { this.go('circle'); return; }
    this.go(what === 'gust' ? 'brace' : what === 'sweep' ? 'line' : 'aim');
    a.say('windup', this.focus, this.phase);
  }

  /** While it's stuck: solid from the side, springy from above, sore if you pound it. */
  private touch(a: Adventure) {
    const p = a.p, x = p.pos.x - this.mark.x, z = p.pos.z - this.mark.z, d = Math.hypot(x, z), up = p.pos.y - this.mark.y;
    if (d > 3.2 || up > BACK + 1.4) return;
    if (up > BACK - 0.9) {
      if (p.state === 'pound') return this.hurt(a);
      if (p.vel.y < 0 && p.state !== 'poundStart' && up < BACK) { p.hopOff(3.2); a.say('bounce', p.pos, 1); }
      return;
    }
    const r = 1.7; if (d > r) return;
    const k = Math.min(1, 14 * TICK) * (r - d) / (d || 1); p.pos.x += x * k; p.pos.z += z * k;
  }

  private hurt(a: Adventure) {
    this.vent.on = false;
    this.hp--;
    a.p.hopOff(4.5);
    a.say('boom', a.p.pos);
    a.say('bossHit', this.focus, this.hp);
    a.say('screech', this.focus);
    this.go(this.hp ? 'daze' : 'down');
  }

  private draw() {
    const b = this.him;
    b.pos.copy(this.focus);
    b.yaw = this.yaw;
    if (Math.abs(b.yaw - b.prevYaw) > Math.PI) b.prevYaw = b.yaw;
    b.pose = this.st === 'rest' || (this.st === 'enter' && this.t < SIT) ? 'sit' : this.st === 'down' && this.t < FALL ? 'reel' : this.st;
    // a: nose down, b: how hard it's flapping, c: 1 stuck, 2 beaten.
    b.a = this.pitch;
    b.b = this.st === 'gust' ? 3 : this.st === 'brace' || this.st === 'enter' || this.st === 'lift' || this.st === 'daze' ? 1.6 : this.st === 'dive' ? 0 : this.st === 'sweep' ? 0.35 : this.st === 'circle' || this.st === 'rest' ? 0.35 : 1;
    b.c = this.st === 'stuck' ? (this.left < 2 ? 1.5 : 1) : this.st === 'down' ? 2 : 0;
  }
}
const tmp = new Vector3();
const sectorAt = (c: Vector3, i: number) => V(c.x + Math.sin((i * Math.PI) / 3) * 13, c.y, c.z + Math.cos((i * Math.PI) / 3) * 13);
const join = (g: BufferGeometry[]) => mergeGeometries(g.map(clean))!;
