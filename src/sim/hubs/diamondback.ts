import { type BufferGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Adventure, Boss, Prop } from '../adventure';
import { clean } from '../builder';
import type { Body } from '../collision';
import { TICK } from '../game';
import type { Hook, Vent } from '../player';
import { Rail } from '../rail';
import { type HubKit, V, WEST } from './kit';

const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
const ease = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** How far the deck reaches. */
export const DECK = 16;
/** The snake: joints along its body, metres between them, and how thick it is. */
/** How far a joint may sit off the line between its neighbours: a bend about four metres across. */
const BEND = 0.055;
export const JOINTS = 116, LINK = 0.62, GIRTH = 1.35;
/** How far the hatch on its head can be hit from. */
export const HATCH = 2.7;
/** Seconds: lining up a lunge, how much of that is after it has picked its line, and the floor charging. */
const REAR = [1.45, 1.25, 1.1], LOCK = 0.5, CHARGE = [1.35, 1.2, 1.1], LIVE = 0.45;
const INTRO = 4.6;

type State = 'rest' | 'enter' | 'prowl' | 'rear' | 'lunge' | 'sweep' | 'shock' | 'lay' | 'lie' | 'slip' | 'daze' | 'down';
type Attack = 'strike' | 'sweep' | 'shock';
const PLAN: Attack[][] = [['strike', 'sweep', 'strike'], ['shock', 'strike', 'sweep', 'strike'], ['sweep', 'strike', 'shock', 'strike', 'strike']];

/**
 * What lives in the pipes: forty tonnes of old pipework that decided it was a rattlesnake. It lunges across the deck, sweeps it with
 * its tail and puts a current through the plates. That is hot work. When it overheats it has to lie still, and then its
 * back is just another rail, with a hatch at the end of it. Every time you hit that, it lies somewhere harder to reach.
 */
export class Diamondback implements Boss {
  name = 'Diamondback';
  readonly max = 3;
  hp = 3;
  tip = 'Dodge until it overheats and lies still, get onto its back, ride to its head and ground pound the hatch';
  start: Vector3; facing = Math.PI;
  tall = true;
  /** Up and about, the camera keeps ahead of it. Lying down, look straight at the way up, and be quick. */
  get roams() { return this.st !== 'lie'; }
  get alert() { return this.st === 'lie' && this.t < 2.2; }
  focus = new Vector3();
  st: State = 'rest';
  /** Where its head is. */
  head = new Vector3();
  /** The line of the next lunge: a point on it, and which way it goes. */
  mark = new Vector3(); way = 0;
  /** The hatch, and the rails along its back: one place to lie for each phase. */
  hatch: Vector3[]; backs: Rail[];
  /** Turning tail: angle, speed, and how many arms. */
  arm = 0; spin = 0;
  /** Which half of the floor is charging, and how far along that is. */
  half = 0; charge = 0;
  hook: Hook; far: Hook; vent: Vent;
  private t = 0;
  private step = 0;
  private swept = 0;
  private yaw = 0;
  private pitch = 0;
  private bearing = 0;
  private course: Rail | null = null;
  private s = 0;
  private trail: Vector3[] = [];
  private body: Vector3[] = [];
  private snake: Prop; private lane: Prop; private tail: Prop; private floor: Prop; private beckon: Prop; private halo: Prop; private sheds: Prop[]; private blast: Prop;
  private loose: Vector3[] = [];
  private ribs: Body; private rise = 0;
  private gone = false;

  constructor(k: HubKit, private c: Vector3) {
    this.start = c.clone().add(V(0, 0, 9));
    k.paint('plate', c); k.pillar(c.x, c.y, c.z, DECK, 2.4, 48);
    k.paint('girder', c); k.pillar(c.x, c.y - 2.4, c.z, 5, 34, 20);
    const at = (x: number, y: number, z: number) => V(c.x + x, c.y + y, c.z + z), rail = (...p: [number, number, number][]) => { const r = new Rail(p.map((q) => at(...q))); r.oneWay = true; k.rails.push(r); return r; };
    // First round: one swing out over the drop. Second: up on its own hot breath. Third: along its ribs, a swing, and the long way round.
    this.hatch = [at(0, 3.4, -13), at(13, 3.4, 0), at(0, 3.4, -13)];
    this.hook = k.hook(c.x + 24.4, c.y + 7.4, c.z + 1);
    this.vent = k.vent(c.x - 9.5, c.y, c.z + 9.5, 2.3, 21, 13);
    this.backs = [
      rail([32.4, 2.4, -1], [37, 4.4, -12], [32, 6.6, -26], [18, 7.4, -34], [6, 7, -31], [0.2, 7, -19.6]),
      rail([-25, 13.6, 9], [-31, 12.4, -4], [-27, 11, -20], [-12, 9.6, -32], [8, 8.4, -32], [24, 7.4, -22], [27, 6.8, -8], [19.6, 7, -0.4]),
      rail([-46.4, 5, 0], [-52.8, 4.6, 2.4], [-55.4, 4.8, 10], [-50, 5.8, 24], [-34, 7.4, 34], [-16, 8.6, 38], [4, 9, 38], [26, 8.4, 31], [38, 8, 14], [38, 7.6, -6], [28, 7.2, -24], [12, 7, -33], [2.4, 6.8, -28], [0, 7, -19.6]),
    ];
    const w = k.frame(c.x, c.y, c.z, WEST).to(DECK), wall = (i: number) => { const f = 2.6 + i * 10.5, side = i % 2 ? -1 : 1; return w.box(f, f + 12, side > 0 ? 2.1 : -3.3, side > 0 ? 3.3 : -2.1, -5 + i * 2, 7 + i * 3.4); };
    this.ribs = k.mover(join([wall(0)]), (_, b) => { b.pos.set(0, -46 * (1 - ease(this.rise)), 0); }, 'hot');
    this.ribs.grip = true;
    k.scuff(w.P(3.2, 2.1, 2.3), w.P(13.4, 2.1, 3.1), w.P(0, -1).sub(w.P(0)), this.ribs);
    { const h = w.P(23, 0, 10.4); this.far = k.hook(h.x, h.y, h.z); }
    // Sparks across its back, the last time. It has learned.
    const q = V(0, 0, 0), t = V(0, 0, 0);
    for (const u of [0.34, 0.6, 0.82]) { const r = this.backs[2]; r.at(r.length * u, q, t); const d = Math.hypot(t.x, t.z), x = -t.z / d, z = t.x / d; k.laser(V(q.x - x * 2.4, q.y + 0.7, q.z - z * 2.4), V(q.x + x * 2.4, q.y + 0.7, q.z + z * 2.4), () => this.st === 'lie' && this.phase === 2); }
    this.snake = k.prop('diamondback', c); this.body = Array.from({ length: JOINTS }, () => c.clone()); this.snake.path = this.body;
    this.lane = k.prop('lane', c, DECK * 2 + 8, 0, false); this.lane.c = 1.35;
    this.tail = k.prop('tail', c, DECK, 0, false);
    this.floor = k.prop('charge', c, DECK, 0, false);
    this.beckon = k.prop('beckon', c, 1, 0, false); this.halo = k.prop('halo', c, 1, 0, false); this.blast = k.prop('blast', c, 1, 0, false);
    // It is long, but not that long: the start of each ride goes over what it left behind last time.
    this.sheds = this.backs.map((r) => { const cut = r.length - JOINTS * LINK + 7, s = k.prop('shed', c, 1, 0, false), n = Math.max(2, Math.ceil(cut / 2)); s.path = Array.from({ length: n + 1 }, (_, i) => { r.at((Math.max(6, cut) * i) / n, tmp, tan); return tmp.clone(); }); return s; });
    this.coil();
    k.scripts.push((a) => { if (a.mode !== 'fight') this.idle(); });
  }

  get phase() { return Math.min(2, this.max - this.hp); }
  get back() { return this.backs[this.phase]; }
  /** Seconds it lies there. */
  get hold() { return [17, 19, 24][this.phase]; }
  get left() { return this.st === 'lie' ? this.hold - this.t : 0; }
  get locked() { return this.st === 'lunge' || (this.st === 'rear' && this.t > REAR[this.phase] - LOCK); }
  safe() { return this.start.clone(); }
  depth() { return this.c.y - 11; }
  private go(s: State) { this.st = s; this.t = 0; }
  private P(a: number, r: number, y: number) { return V(this.c.x + Math.sin(a) * r, this.c.y + y, this.c.z + Math.cos(a) * r); }

  intro() {
    const at = (x: number, y: number, z: number) => V(this.c.x + x, this.c.y + y, this.c.z + z);
    return [
      { from: at(-9, 1.4, 13), to: at(-6, 1.6, 12), look: at(6, 1, -14), hold: 1.7 },
      { from: at(6.5, 2.6, 4), to: at(4.2, 3.4, 2), look: at(0, 6.4, -18), hold: INTRO - 1.7 },
    ];
  }
  outro() {
    const at = (x: number, y: number, z: number) => V(this.c.x + x, this.c.y + y, this.c.z + z);
    return [{ from: at(11, 5, 9), to: at(9, 7, 11), look: at(0, 3, -17), hold: 3 }];
  }

  /** Sleeping in a ring round the pit, out of the light. */
  private coil() {
    this.trail.length = 0;
    for (let i = 0; i <= JOINTS + 2; i++) this.trail.push(this.P(Math.PI - (i * LINK) / 25, 25, -7));
    this.head.copy(this.trail[0]); this.bearing = Math.PI; this.yaw = Math.PI * 1.5; this.pitch = 0; this.course = null;
    this.spread();
  }
  /** Its body goes exactly where its head has been. */
  private spread() {
    const t = this.trail, lead = this.head.distanceTo(t[0]);
    this.body[0].copy(this.head);
    for (let i = 1; i < JOINTS; i++) {
      const d = Math.max(0, i * LINK - lead) / LINK, k = Math.min(t.length - 2, Math.floor(d));
      this.body[i].lerpVectors(t[k], t[k + 1], Math.min(1, d - k));
    }
  }
  private slither(to: Vector3) {
    const d = to.distanceTo(this.head);
    if (d > 1e-4) {
      const x = to.x - this.head.x, y = to.y - this.head.y, z = to.z - this.head.z, f = Math.hypot(x, z);
      if (f > 0.02) this.yaw = Math.atan2(x, z);
      this.pitch += (Math.atan2(y, f) - this.pitch) * 0.2;
    }
    this.head.copy(to);
    for (let n = 0; n < 6; n++) { const l = this.head.distanceTo(this.trail[0]); if (l < LINK) break; this.trail.unshift(this.trail[0].clone().lerp(this.head, LINK / l)); this.trail.length = Math.min(this.trail.length, JOINTS + 3); }
    // Nothing that thick folds flat: any bend that is too tight eases out behind the head.
    const T = this.trail; for (let i = 1; i < Math.min(T.length - 1, 34); i++) { const a = T[i - 1], b = T[i], d = T[i + 1], x = (a.x + d.x) / 2 - b.x, y = (a.y + d.y) / 2 - b.y, z = (a.z + d.z) / 2 - b.z, l = Math.hypot(x, y, z); if (l > BEND) { const k = ((l - BEND) / l) * 0.35; b.x += x * k; b.y += y * k; b.z += z * k; } }
    this.spread();
  }
  /** Set off along a line of points from wherever it is. */
  private along(pts: Vector3[]) { this.course = new Rail([this.head.clone(), ...pts]); this.s = 0; }
  /** Carry on down that line; true once it gets there. */
  private follow(speed: number) {
    const r = this.course!; this.s = Math.min(r.length, this.s + speed * TICK); r.at(this.s, tmp, tan); this.slither(tmp);
    return this.s >= r.length - 1e-3;
  }
  private prowl(speed = 27) {
    this.bearing = Math.atan2(this.head.x - this.c.x, this.head.z - this.c.z) + (speed * TICK) / 25;
    const r = Math.hypot(this.head.x - this.c.x, this.head.z - this.c.z), y = this.head.y - this.c.y;
    this.slither(this.P(this.bearing, r + clamp(25 - r, -8 * TICK, 8 * TICK), y + clamp(-4.6 + Math.sin(this.bearing * 3) * 1.2 - y, -12 * TICK, 12 * TICK)));
  }

  rest(a: Adventure) {
    this.st = 'rest'; this.gone = a.beaten && a.mode !== 'fight';
    this.clear(); this.coil(); this.idle();
  }
  private clear() {
    for (const r of this.backs) r.hidden = true;
    this.hook.off = this.far.off = true; this.vent.on = false; this.rise = 0; this.ribs.off = true;
    this.lane.on = this.tail.on = this.floor.on = this.beckon.on = this.halo.on = this.blast.on = false; for (const s of this.sheds) s.on = false; this.charge = 0; this.snake.c = 0;
  }
  reset(a: Adventure) {
    a.stage = null; this.gone = false; this.clear(); this.coil(); this.step = 0;
    this.go(a.quick ? 'prowl' : 'enter');
    if (!a.quick) this.along([this.P(Math.PI * 1.06, 27, -3), this.P(Math.PI * 1.04, 25, 4), this.P(Math.PI, 20.5, 7.4), this.P(Math.PI, 17.6, 6.6)]);
    this.draw();
  }
  /** Nobody fighting: round and round in the dark. */
  private idle() {
    this.snake.on = !this.gone;
    if (this.gone) return;
    this.prowl(7); this.focus.copy(this.c).y += 3; this.draw();
  }

  update(a: Adventure) {
    const p = a.p, { c, phase: ph } = this;
    this.t += TICK;
    const now = (t: number) => this.t >= t && this.t - TICK < t;
    this.focus.copy(this.head).y += 1;
    switch (this.st) {
      case 'enter':
        if (this.t > 0.5) this.follow(this.t < 2 ? 11 : 9);
        if (now(0.1) || now(1.1)) a.say('rattle', this.head);
        if (this.t > 1.9) { this.yaw = wrap(this.yaw + wrap(0 - this.yaw) * 0.08); this.pitch += (-0.25 - this.pitch) * 0.05; }
        if (now(2.7)) { a.say('hiss', this.head); a.say('bossStun', this.head); }
        if (this.t > INTRO) { this.along([this.P(Math.PI * 0.94, 24, 4), this.P(Math.PI * 1.1, 26, -4)]); this.go('slip'); }
        break;
      case 'slip':
        if (this.follow(26)) this.go('prowl');
        break;
      case 'prowl':
        this.prowl();
        if (this.t > [1.3, 1, 0.8][ph]) this.next(a);
        break;
      case 'rear': {
        // Up it comes on the far side of you, and its shadow falls across the deck.
        const T = REAR[ph];
        if (this.course) { if (this.follow(26)) this.course = null; }
        if (this.t < T - LOCK) a.ahead(p.grounded ? 0.45 : 0.25, this.mark);
        const x = this.mark.x - this.head.x, z = this.mark.z - this.head.z;
        if (this.t < T - LOCK) this.way = Math.atan2(x, z);
        if (!this.course) { this.yaw = wrap(this.yaw + wrap(this.way - this.yaw) * 0.12); this.pitch += (-0.3 - this.pitch) * 0.1; }
        const l = this.lane; l.on = this.t > 0.3; l.yaw = l.prevYaw = this.way; l.a = Math.min(1, this.t / T);
        const s = -((this.head.x - c.x) * Math.sin(this.way) + (this.head.z - c.z) * Math.cos(this.way)) - DECK - 4;
        l.pos.set(this.head.x + Math.sin(this.way) * s, c.y, this.head.z + Math.cos(this.way) * s); l.prev.copy(l.pos);
        if (now(T - LOCK)) a.say('hiss', this.head);
        if (this.t > T) {
          const S = Math.sin(this.way), C = Math.cos(this.way), Q = (d: number, y: number) => V(l.pos.x + S * d, c.y + y, l.pos.z + C * d), a0 = Math.atan2(Q(44, 0).x - c.x, Q(44, 0).z - c.z);
          this.along([Q(3.4, 2.6), Q(9, GIRTH), Q(DECK + 4, GIRTH), Q(31, GIRTH), Q(37, 0), Q(42, -5), this.P(a0 + 0.5, 25, -6)]);
          a.say('charge', this.head); this.go('lunge');
        }
        break;
      }
      case 'lunge': {
        this.lane.a = 1; this.lane.on = this.t < 0.5;
        if (this.course) { if (this.follow(this.s < 30 ? 44 : 38)) this.course = null; } else this.prowl(38);
        this.bite(a);
        if (this.st !== 'lunge') break;
        // It isn't over until all of it has gone past.
        if (this.t > 1 && !this.course && !this.body.some((q) => q.y > c.y - 1.5)) this.next(a, true);
        break;
      }
      case 'sweep': {
        // Its tail comes up through the drain and goes round like the hand of a clock.
        this.prowl(9);
        const up = ease((this.t - 0.2) / 0.7), speed = [1.75, 2.05, 2.3][ph], turns = [1.15, 1.3, 1.4][ph] * Math.PI * 2, go = this.t > 1.35;
        if (now(TICK)) { this.swept = 0; this.arm = Math.atan2(p.pos.x - c.x, p.pos.z - c.z) + Math.PI * 0.9; this.spin = this.step % 2 ? -1 : 1; a.say('rattle', c); }
        if (now(0.9)) a.say('clunk', c);
        const v = go ? speed * Math.min(1, (this.t - 1.35) * 2.5) : 0; this.arm += this.spin * v * TICK; this.swept += v * TICK;
        const out = this.swept > turns ? ease((this.swept - turns) / 0.5) : 0;
        const q = this.tail; q.on = true; q.prevYaw = q.yaw; q.yaw = this.arm; q.a = up * (1 - out); q.b = go ? 1 : 0;
        if (q.a > 0.9) {
          const x = p.pos.x - c.x, z = p.pos.z - c.z, d = Math.hypot(x, z), off = Math.abs(wrap(Math.atan2(x, z) - this.arm)) * d, y = p.pos.y - c.y;
          if ((off < 0.62 && d < DECK && y < 0.95 && y > -1) || (d < 1.5 && y < 1.5 && y > -1)) a.hurt(tmp.set(p.pos.x + Math.cos(this.arm) * this.spin * -2, 0, p.pos.z - Math.sin(this.arm) * this.spin * -2).lerp(c, d > 11 ? -1 : 0), 6, 8);
          if (this.st !== 'sweep') break;
        }
        if (this.swept > turns + 0.5) { q.on = false; this.next(a, true); }
        break;
      }
      case 'shock': {
        // Half the plates, then the other half.
        this.prowl(9);
        const T = CHARGE[ph], n = ph > 1 ? 3 : 2, i = Math.floor(this.t / (T + LIVE)), u = this.t - i * (T + LIVE);
        if (i >= n) { this.floor.on = false; this.charge = 0; this.next(a, true); break; }
        this.half = i % 2; this.charge = u < T ? u / T : 1; const live = u >= T;
        const f = this.floor; f.on = true; f.a = this.charge; f.b = this.half; f.c = live ? 1 : 0;
        if (u < TICK) a.say('rattle', c);
        if (live && u - TICK < T) a.say('zap', c);
        if (live && p.grounded && plate(p.pos.x - c.x, p.pos.z - c.z) === this.half && Math.hypot(p.pos.x - c.x, p.pos.z - c.z) < DECK + 0.4) a.hurt(tmp.copy(p.pos).lerp(c, -0.4), 5, 8);
        break;
      }
      case 'lay':
        if (this.follow(40)) {
          this.go('lie'); this.back.hidden = false; this.sheds[ph].on = this.back.length > JOINTS * LINK + 8; a.say('strain', this.head); a.say('poof', this.head);
          if (ph === 0) this.hook.off = false; else if (ph === 1) this.vent.on = true; else { this.far.off = false; this.ribs.off = false; }
        }
        break;
      case 'lie': {
        if (ph === 2) this.rise = Math.min(1, this.rise + TICK / 1.1);
        this.pitch += (-0.12 - this.pitch) * 0.1;
        const home = Math.hypot(p.pos.x - c.x, p.pos.z - c.z) < DECK + 1 && p.pos.y < c.y + 3;
        // Look for the way up first, then where it leads.
        if (home) this.focus.copy(ph === 0 ? this.hook.pos : ph === 1 ? this.vent.pos : V(c.x - DECK - 8, c.y + 5, c.z)); else this.focus.copy(this.hatch[ph]);
        { const h = this.halo; h.on = ph !== 1 && p.state !== 'grind' && !p.hook; if (h.on) { h.pos.copy((ph ? this.far : this.hook).pos); h.prev.copy(h.pos); } const b = this.beckon, v = ph === 0 ? this.hook.pos : ph === 1 ? this.vent.pos : tmp.set(c.x - 30, c.y, c.z); b.on = home; b.yaw = b.prevYaw = Math.atan2(v.x - c.x, v.z - c.z); b.a = ph === 1 ? 1.7 : 2.9; }
        if (Math.floor(this.t * 1.6) !== Math.floor((this.t - TICK) * 1.6)) a.say('strain', this.head);
        this.touch(a);
        // Nobody gets thrown off halfway along.
        if (this.st === 'lie' && this.t > this.hold && p.state !== 'grind') { this.quiet(); a.say('hiss', this.head); this.step = 0; this.leave(); }
        break;
      }
      case 'daze':
        this.rise = Math.max(0, this.rise - TICK * 1.4); if (!this.rise) this.ribs.off = true;
        if (this.follow(this.t < 0.5 ? 6 : 24)) { this.step = 0; this.go('prowl'); }
        break;
      case 'down': {
        // Every joint lets go at once.
        if (this.t < 1) { this.yaw += Math.sin(this.t * 40) * 0.03; this.pitch = Math.sin(this.t * 23) * 0.3; }
        // From the tail up: each goes its own way.
        if (now(TICK)) this.loose = this.body.map((_, i) => V(Math.sin(i * 2.4) * (2 + (i % 5)), 4 + ((i * 7) % 6), Math.cos(i * 1.7) * (2 + (i % 4))));
        for (const [i, q] of this.body.entries()) { const t = this.t - 0.5 - (1 - i / JOINTS) * 1; if (t < 0) continue; const v = this.loose[i], k = i < 6 ? 0.15 : 1; q.x += v.x * k * TICK; q.z += v.z * k * TICK; q.y += (v.y * k - t * 24) * TICK; }
        this.head.copy(this.body[0]);
        this.rise = Math.max(0, this.rise - TICK); if (!this.rise) this.ribs.off = true;
        if (this.t < 2.4 && Math.floor(this.t * 5) !== Math.floor((this.t - TICK) * 5)) { const q = this.body[Math.floor(this.t * 37) % JOINTS]; a.say('poof', q); if (this.t < 1) a.say('strain', q); }
        if (now(1.5)) { a.say('boom', this.hatch[2]); const b = this.blast; b.pos.copy(this.head).y += 1; b.prev.copy(b.pos); b.on = true; } if (this.blast.on) { this.blast.a = this.t - 1.5; if (this.blast.a > 1.4) this.blast.on = false; }
        if (this.t > 3 && a.mode === 'fight') { this.clear(); this.gone = true; this.snake.on = false; a.win(); }
        break;
      }
    }
    this.draw();
  }

  /** Off the deck and back into the pit. */
  private leave() { const a = Math.atan2(this.head.x - this.c.x, this.head.z - this.c.z); this.along([this.P(a + 0.35, 20, 5), this.P(a + 0.7, 25, 0), this.P(a + 1.1, 25.5, -5)]); this.go('slip'); }
  private quiet() { this.back.hidden = true; this.beckon.on = this.halo.on = false; for (const s of this.sheds) s.on = false; this.hook.off = this.far.off = true; this.vent.on = false; if (this.phase === 2) { this.rise = 0; this.ribs.off = true; } }

  private next(a: Adventure, done = false) {
    if (done) { this.step++; if (this.st !== 'lunge' || this.step >= PLAN[this.phase].length) { this.go('prowl'); return; } }
    this.lane.on = false;
    const what = PLAN[this.phase][this.step];
    if (!what) {
      // Too hot to go on.
      const b = this.back.pts, s = b[0], o = Math.atan2(s.x - this.c.x, s.z - this.c.z), from = Math.atan2(this.head.x - this.c.x, this.head.z - this.c.z), turn = wrap(o - from), low = (y: number) => y - this.c.y - GIRTH;
      const way: Vector3[] = []; for (let i = 1; i <= 3; i++) way.push(this.P(from + (turn * i) / 3.4, 26 + i * 3, -7)); way.push(this.P(o, Math.hypot(s.x - this.c.x, s.z - this.c.z) - 1, low(s.y) - 5));
      const n = Math.ceil(this.back.length / 5); for (let i = 0; i <= n; i++) way.push(b[Math.round((i / n) * (b.length - 1))].clone().setY(b[Math.round((i / n) * (b.length - 1))].y - GIRTH));
      way.push(this.hatch[this.phase].clone().setY(this.hatch[this.phase].y - 1.2));
      this.along(way); this.go('lay'); a.say('strain', this.head); return;
    }
    if (what === 'strike') {
      const f = Math.atan2(this.head.x - this.c.x, this.head.z - this.c.z); this.along([this.P(f + 0.25, 25.6, 0.5), this.P(f + 0.42, 24, 4.6), this.P(f + 0.44, 21.4, 5.8)]);
      this.mark.copy(a.p.pos); this.go('rear');
    } else { this.course = null; this.go(what); }
    a.say('windup', this.focus, this.phase);
  }

  /** Anything of it that is over the deck. */
  private bite(a: Adventure) {
    const p = a.p.pos, y = p.y + 0.8;
    for (let i = 0; i < JOINTS; i += 2) {
      const q = this.body[i]; if (Math.abs(q.y - y) > GIRTH + 0.7) continue;
      const x = p.x - q.x, z = p.z - q.z, r = i < 6 ? 1.95 : GIRTH + 0.3;
      if (x * x + z * z > r * r) continue;
      // Out to the side, never along with it, and never over the edge.
      const s = Math.sign(x * Math.cos(this.way) - z * Math.sin(this.way)) || 1, nx = Math.cos(this.way) * s, nz = -Math.sin(this.way) * s, out = (p.x - this.c.x) * nx + (p.z - this.c.z) * nz > 7 ? 3 : 9;
      a.hurt(tmp.set(p.x - nx, 0, p.z - nz), out, 9); return;
    }
  }

  /** The hatch: sore if you pound it, springy if you don't. */
  private touch(a: Adventure) {
    const p = a.p, h = this.hatch[this.phase], x = p.pos.x - h.x, z = p.pos.z - h.z, d = Math.hypot(x, z), up = p.pos.y - h.y;
    if (d > HATCH || up > 0.5 || up < -1.6) { if (d < 2 && up <= -1.6 && up > -4) { const k = Math.min(1, 14 * TICK) * (2 - d) / (d || 1); p.pos.x += x * k; p.pos.z += z * k; } return; }
    if (p.state === 'pound') {
      this.quiet(); this.hp--; p.hopOff(4.5); if (Math.hypot(p.pos.x - this.c.x, p.pos.z - this.c.z) > DECK - 3) { const k = -7 / DECK; p.vel.x = (p.pos.x - this.c.x) * k * 0.7; p.vel.z = (p.pos.z - this.c.z) * k * 0.7; }
      a.say('boom', p.pos); a.say('bossHit', this.head, this.hp); a.say('hiss', this.head);
      if (this.hp) { this.leave(); this.go('daze'); } else this.go('down');
    } else if (p.vel.y < 0 && p.state !== 'poundStart' && p.state !== 'grind') { p.hopOff(3.4); a.say('bounce', p.pos, 1); }
  }

  private draw() {
    const b = this.snake;
    b.on = !this.gone; b.pos.copy(this.head); b.yaw = this.yaw; if (Math.abs(b.yaw - b.prevYaw) > Math.PI) b.prevYaw = b.yaw;
    b.pose = this.st;
    // a: nose up, b: how wide its mouth is, c: how hot it is (over 1, about to wake).
    b.a = this.pitch;
    b.b = this.st === 'rear' ? 0.25 + 0.75 * (this.locked ? 1 : 0) : this.st === 'lunge' ? (this.t < 0.9 ? 1 : 0.1) : this.st === 'enter' ? (this.t > 2.6 && this.t < 3.9 ? 1 : 0.1) : this.st === 'lie' ? 0.35 : this.st === 'daze' || this.st === 'down' ? 0.8 : 0.08;
    const heat = this.st === 'lie' ? (this.left < 3 ? 1.5 : 1) : this.st === 'lay' ? 0.6 : (this.step / PLAN[this.phase].length) * 0.4;
    b.c += (heat - b.c) * 0.05;
  }
}
/** Which half of the floor a spot is on: eight plates, turn about. */
export const plate = (x: number, z: number) => Math.floor(((Math.atan2(x, z) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 2;
const tmp = new Vector3(), tan = new Vector3();
const join = (g: BufferGeometry[]) => mergeGeometries(g.map(clean))!;
