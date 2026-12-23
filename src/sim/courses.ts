import { BoxGeometry, CylinderGeometry, type BufferGeometry, Vector3 } from 'three';
import type { Bot } from './bot';
import type { Body } from './collision';
import type { Gate } from './game';
import type { Laser } from './laser';
import type { Sign } from './level';
import type { Drone, Hook, Launcher, Spring, Vent } from './player';
import { Rail } from './rail';

export interface Course {
  id: string; name: string; blurb: string;
  gates: Gate[];
  start: { pos: Vector3; facing: number };
  /** Gold, silver and bronze times. */
  medals?: [number, number, number];
  /** A complete scripted run. */
  route?: (b: Bot) => void;
}

/** What the level builder lends us to place things in the world. */
export interface Kit {
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void;
  profile(pts: [number, number][], floor: number, s0: number, s1: number, at: (d: number, y: number, s: number) => Vector3): void;
  mover(g: BufferGeometry, motion: (t: number, b: Body) => void): Body;
  signs: Sign[]; springs: Spring[]; hooks: Hook[]; vents: Vent[]; rails: Rail[]; lasers: Laser[];
  drones: Drone[]; launchers: Launcher[];
  planet(pos: Vector3, radius: number, field: number): void;
}

type L3 = [f: number, s: number, u: number];
const ease = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
/** 0→1→0 with a pause at each end. */
const shuttle = (t: number, rate: number) => ease(0.5 - 0.56 * Math.cos(t * rate));

/**
 * Lays a course section by section, like toy track. The origin is always the front edge of the last
 * platform; sections are written as (forward, side, up) from there, and each brings its own route.
 */
class Track {
  o: Vector3;
  h = Math.PI;
  w = 3.5;
  gates: Gate[] = [];
  steps: ((b: Bot) => void)[] = [];
  start: { pos: Vector3; facing: number };

  constructor(private k: Kit, x: number, z: number) {
    this.o = new Vector3(x, 0, z);
    this.plat(-18, 18, { w: 5 });
    this.start = { pos: this.P(-15, 0, 0), facing: this.h };
    this.gate(-9, 0);
    this.steps.push((b) => b.wait(0.1));
  }

  // ── Placement ──
  P(f: number, s = 0, u = 0) {
    const F = Math.sin(this.h), G = Math.cos(this.h);
    return new Vector3(this.o.x + F * f - G * s, this.o.y + u, this.o.z + G * f + F * s);
  }
  private block(f0: number, f1: number, s0: number, s1: number, u0: number, u1: number) {
    const a = this.P(f0, s0, u0), b = this.P(f1, s1, u1);
    this.k.box(Math.min(a.x, b.x), a.y, Math.min(a.z, b.z), Math.max(a.x, b.x), b.y, Math.max(a.z, b.z));
  }
  private plat(f: number, len: number, { s = 0, u = 0, w = this.w, th = 1.6 } = {}) { this.block(f, f + len, s - w, s + w, u - th, u); }
  private gate(f: number, u: number, s = 0, radius = 3.8) { this.gates.push({ pos: this.P(f, s, u + 1.9), yaw: this.h, radius, tall: true }); }
  private sign(text: string, sub?: string, f = -3.4) { this.k.signs.push({ text, sub, pos: this.P(f, 0, 0.02), yaw: this.h, size: 0.62, flat: true }); }
  private beam(a: L3, b: L3, on?: Laser['on']) { const l: Laser = { a: this.P(...a), b: this.P(...b), on }; this.k.lasers.push(l); return l; }
  private hook(f: number, s: number, u: number) { const p = this.P(f, s, u); this.k.hooks.push({ pos: p, prev: p.clone() }); return p; }
  private rail(...pts: L3[]) { const r = new Rail(pts.map((p) => this.P(...p))); this.k.rails.push(r); return r; }
  private dir(f: number, s: number) { return this.P(f, s).sub(this.o); }
  private step(f: (b: Bot) => void) { this.steps.push(f); }
  /** Landing platform with a checkpoint ring, whose far edge becomes the new origin. */
  private end(f: number, len: number, u = 0, s = 0) {
    // Raised platforms reach down to the floor below, so they are walls and not lids.
    this.plat(f, len, { u, s, th: Math.max(0, u) + 1.6 });
    this.gate(f + len - 5.5, u, s);
    this.o = this.P(f + len, s, u);
  }
  /** Leave by the side of the platform we're standing on: 1 right, -1 left. */
  turn(d: 1 | -1) {
    this.o = this.P(-this.w, d * this.w);
    this.h -= (d * Math.PI) / 2;
    // Room to pick up speed again after the corner.
    this.plat(0, 8);
    this.o = this.P(8);
    const a = this.P(-7);
    this.step((b) => b.runTo(a));
    return this;
  }
  /** A beam across rail `r` that has to be jumped. */
  private railBeam(r: Rail, s: number) {
    const p = new Vector3(), t = new Vector3();
    r.at(s, p, t);
    const n = Math.hypot(t.x, t.z), x = t.z / n, z = -t.x / n;
    this.k.lasers.push({ a: new Vector3(p.x - x * 1.6, p.y + 0.5, p.z - z * 1.6), b: new Vector3(p.x + x * 1.6, p.y + 0.5, p.z + z * 1.6) });
  }
  /** Ride `r`, jumping each beam, then stay on until `until`. */
  private rideBeams(b: Bot, r: Rail, beams: number[]) {
    for (const s of beams) {
      this.lead(b, r, s);
      const t = b.p.vel.clone().setY(0).normalize();
      b.hop(t, r);
    }
  }
  private lead(b: Bot, r: Rail, s: number) { b.waitFor(() => b.p.rail !== r || b.p.railS >= s - b.p.speed * 0.3); }

  // ── Ground sections ──
  hop(gap: number, len = 9, du = 0) {
    const a = this.P(-0.4), b = this.P(gap + 2.5, 0, du);
    this.sign(du >= 3 ? 'Grab the ledge' : 'Jump');
    this.step((r) => { r.runTo(a); r.jumpTo(b); });
    this.end(gap, len, du);
    return this;
  }
  long(gap = 10, len = 11) {
    const a = this.P(-0.9), b = this.P(gap + 3);
    this.sign('Long jump');
    this.step((r) => { r.runTo(a); r.longTo(b); });
    this.end(gap, len);
    return this;
  }
  /** Too far for a jump alone. The belly slide after it wants a rollout. */
  dive(gap = 10.6, len = 14) {
    const a = this.P(-0.3), b = this.P(gap + 2), c = this.P(gap + len - 3);
    this.sign('Jump, then dive');
    this.step((r) => { r.runTo(a); r.diveTo(b); r.jumpTo(c); });
    this.end(gap, len);
    return this;
  }
  triple(h = 4.6) {
    const a = this.P(4), b = this.P(40);
    this.plat(0, 27);
    this.sign('Triple jump', 'Up the wall', 2);
    this.step((r) => { r.runTo(a); r.jumpTo(b); r.jumpTo(b); r.jumpTo(b); });
    this.end(27, 9, h);
    return this;
  }
  /** One high wall, three ways up it. */
  wall(kind: 'pound' | 'backflip' | 'sideflip') {
    const h = { pound: 5.3, backflip: 4.6, sideflip: 4 }[kind], near = this.P(10.6), top = this.P(16), back = this.P(-4), from = this.P(8.2);
    this.plat(0, 12);
    this.sign({ pound: 'Pound jump', backflip: 'Backflip', sideflip: 'Side flip' }[kind], undefined, 4);
    const away = this.dir(-1, 0), into = this.dir(1, 0);
    this.step((r) => {
      const p = r.p;
      if (kind === 'sideflip') {
        r.runTo(near);
        r.runTo(from);
        r.go(back.x, back.z, () => p.speed > 6.5);
        for (let i = 0; i < 3; i++) r.tick({ x: into.x, z: into.z });
      } else {
        r.runTo(near); r.waitFor(() => p.speed < 0.1);
        if (kind === 'pound') {
          r.tick({ jump: true, jumpHeld: true });
          for (let i = 0; i < 26; i++) r.tick({ jumpHeld: true });
          r.tick({ crouch: true, crouchHeld: true });
          r.waitFor(() => p.state === 'poundLand');
        } else {
          for (let i = 0; i < 3; i++) r.tick({ x: away.x * 0.4, z: away.z * 0.4 });
          r.tick({ crouch: true, crouchHeld: true });
          for (let i = 0; i < 6; i++) r.tick({ crouchHeld: true });
          r.tick({ crouchHeld: true, jump: true, jumpHeld: true });
          r.go(top.x, top.z, () => p.grounded, { jumpHeld: true });
          return;
        }
      }
      r.jumpTo(top);
    });
    this.end(12, 9, h);
    return this;
  }
  shaft(h = 8) {
    const mid = this.P(2.6), climb = 3.3;
    this.plat(0, 6);
    for (const s of [-1, 1]) this.block(0.5, 6, s > 0 ? 2.2 : -3.2, s > 0 ? 3.2 : -2.2, -1.6, h + 2.4);
    this.sign('Wall jump');
    const sides = [this.P(climb, -5), this.P(climb, 5)], at = this.dir(0, 1), o = this.P(0), top = this.P(11, 0, h);
    this.step((r) => {
      const p = r.p, side = () => (p.pos.x - o.x) * at.x + (p.pos.z - o.z) * at.z;
      let k = 1;
      r.runTo(mid);
      r.jump(sides[k].x, sides[k].z);
      while (p.pos.y < o.y + h - 1.5) {
        const sg = k ? 1 : -1, q = sides[k];
        r.go(q.x, q.z, () => side() * sg > 1.5 && p.vel.y < 2);
        k = 1 - k;
        r.jump(sides[k].x, sides[k].z);
      }
      r.land(top.x, top.z);
    });
    this.end(6, 10, h);
    return this;
  }
  spring(h = 7) {
    const pad = this.P(4.5), top = this.P(14, 0, h);
    this.plat(0, 8);
    this.k.springs.push({ pos: pad, radius: 1.25, height: h + 2.2, squash: 0 });
    this.step((r) => { r.go(pad.x, pad.z, () => r.p.move === 'Spring' && !r.p.grounded); r.go(top.x, top.z, () => r.p.grounded); });
    this.end(10.5, 9, h);
    return this;
  }
  /** Downhill under low beams, then a kicker over a gap. */
  slide(beams = 3) {
    const y = (x: number) => (x < 2 ? 0 : x < 26 ? -10 * ease((x - 2) / 24) : x < 30 ? -10 : -10 + 2.2 * ((x - 30) / 7) ** 1.7);
    const pts: [number, number][] = Array.from({ length: 57 }, (_, i) => { const d = (i / 56) * 37; return [d, y(d)]; });
    const base = this.o.y;
    this.k.profile(pts.map(([d, u]) => [d, base + u]), base - 13, -this.w, this.w, (d, u, s) => this.P(d, s, u - base));
    for (let i = 0; i < beams; i++) { const f = 5.5 + i * 7; for (const u of [1.3, 2.3]) this.beam([f, -this.w, y(f) + u], [f, this.w, y(f) + u]); }
    this.sign('Slide under', 'Hold crouch');
    const a = this.P(0.5), lip = this.P(36.2), to = this.P(56);
    this.step((r) => {
      r.runTo(a);
      r.tick({ ...r.toward(lip.x, lip.z), crouch: true, crouchHeld: true });
      r.runTo(lip, { crouchHeld: true });
      r.tick({ ...r.toward(to.x, to.z), crouchHeld: true, jump: true, jumpHeld: true });
      r.land(to.x, to.z);
    });
    this.end(47, 22, -10);
    return this;
  }
  /** Beam doors that open in a wave you can run with. */
  doors(n = 4) {
    const gap = 4.2, len = n * gap + 9, period = 2, offset = this.gates.length * 0.37;
    const open = (i: number) => (t: number) => { const u = (((t - offset - (i * gap) / 9) % period) + period) % period; return u > 1.05; };
    for (let i = 0; i < n; i++) for (const u of [0.45, 1.25, 2.1]) this.beam([4 + i * gap, -this.w, u], [4 + i * gap, this.w, u], open(i));
    this.sign('Run with the beams');
    const line = this.P(2.6), out = this.P(len - 3), first = open(0);
    this.step((r) => {
      r.runTo(this.near(line));
      r.waitFor(() => { const t = r.g.time; return first(t - 0.03) && !first(t); });
      r.runTo(out);
    });
    this.end(0, len);
    return this;
  }
  private near(p: Vector3) { return p; }
  /** A beam sweeping round at knee height. */
  sweeper(rate = 2.4) {
    const c = this.P(7, 0, 0.5), l = this.beam([7, 0, 0.5], [7, 3.2, 0.5]);
    l.move = (t, q) => { const a = t * rate; q.a.set(c.x + Math.sin(a) * 3.2, c.y, c.z + Math.cos(a) * 3.2); q.b.set(c.x - Math.sin(a) * 3.2, c.y, c.z - Math.cos(a) * 3.2); };
    this.sign('Jump the beam');
    const line = this.P(-0.6), a = this.P(3.2), b = this.P(13), h = this.h;
    this.step((r) => {
      r.runTo(line);
      r.waitFor(() => r.p.speed < 0.1);
      // Go when the beam will lie across the path at the top of the jump.
      r.waitFor(() => Math.abs(Math.cos((r.g.time + 0.95) * rate - h)) < 0.06);
      r.runTo(a); r.jumpTo(b);
    });
    this.end(0, 19);
    return this;
  }
  shuttle() {
    const c0 = this.P(3.6, 0, -0.35), c1 = this.P(14.4, 0, -0.35), phase = this.gates.length;
    const body = this.k.mover(new BoxGeometry(4.6, 0.7, 4.6), (t, b) => { b.pos.lerpVectors(c0, c1, shuttle(t + phase, 1.25)); });
    this.sign('Ride it');
    const a = this.P(-0.8), to = this.P(21);
    this.step((r) => {
      const p = r.p, d = this.fwd(c0, c1), f = (v: Vector3) => (v.x - c0.x) * d.x + (v.z - c0.z) * d.z;
      r.runTo(this.near(this.back(a, d, 2)));
      r.waitFor(() => f(body.pos) < 1.2 && f(body.pos) <= f(body.prevPos));
      r.go(c0.x, c0.z, () => (a.x - p.pos.x) * d.x + (a.z - p.pos.z) * d.z < 0.3);
      r.jumpTo(body.pos);
      r.waitFor(() => f(body.pos) > 7);
      r.go(to.x, to.z, () => f(p.pos) > f(body.pos) + 1.8);
      r.jumpTo(to);
    });
    this.end(18.5, 9);
    return this;
  }
  private fwd(a: Vector3, b: Vector3) { return b.clone().sub(a).setY(0).normalize(); }
  private back(p: Vector3, d: Vector3, by: number) { return p.clone().addScaledVector(d, -by); }
  turntable() {
    const c = this.P(7, 0, -0.4), rate = 1.1;
    this.k.mover(new CylinderGeometry(4.2, 4.2, 0.8, 40).toNonIndexed(), (t, b) => { b.pos.copy(c); b.quat.setFromAxisAngle(new Vector3(0, 1, 0), t * rate); });
    const a = this.P(-0.4), off = this.P(10.6), to = this.P(17);
    this.sign('Keep moving');
    this.step((r) => { r.runTo(a); r.jumpTo(this.near(c)); r.runTo(off); r.jumpTo(to); });
    this.end(14, 9);
    return this;
  }

  // ── Lasso ──
  /** `sway` swings the line of hooks left and right. */
  lasso(n: number, sway = 0) {
    const hooks = Array.from({ length: n }, (_, i) => this.hook(8 + i * 12, i ? (i % 2 ? sway : -sway) : 0, 7.2 + i * 0.5));
    const u = (n - 1) * 0.5, s = n > 1 ? ((n - 1) % 2 ? sway : -sway) : 0, f = 8 + (n - 1) * 12 + 8.6;
    this.sign(`Lasso × ${n}`);
    const a = this.P(-0.4), to = this.P(f + 4, s, u);
    this.step((r) => { r.runTo(a); r.jump(hooks[0].x, hooks[0].z); r.swing(hooks, to); r.land(to.x, to.z); });
    this.end(f, 10, u, s);
    return this;
  }

  // ── Rails ──
  /** One winding rail with beams to jump. `drop` is how far it falls in total. */
  rail1(len: number, drop: number, beams: number, bend = 6) {
    const r = this.rail([2.6, 0, 0.9], [12, 0, 1.2], [len * 0.35, bend, 1.5 - drop * 0.3], [len * 0.65, -bend, 2.6 - drop * 0.75], [len - 8, 0, 1 - drop], [len, 0, 1 - drop]);
    const at = Array.from({ length: beams }, (_, i) => r.length * (0.24 + (0.6 * i) / Math.max(1, beams - 1)));
    at.forEach((s) => this.railBeam(r, s));
    this.sign('Rail', beams ? 'Jump the beams' : undefined);
    const a = this.P(-0.5), to = this.P(len + 8);
    this.step((b) => { b.runTo(a); b.jump(r.pts[8].x, r.pts[8].z); b.board(r); this.rideBeams(b, r, at); b.rideOff(r); b.land(to.x, to.z); });
    this.end(len + 1, 14, -drop);
    return this;
  }
  /** Parallel rails that keep running out, so you hop from side to side. */
  weave(n: number, fall = 0.8) {
    const pitch = 22, len = 38, rails: Rail[] = [];
    for (let i = 0; i < n; i++) {
      const f = 2.6 + i * pitch, s = i % 2 ? 1.8 : -1.8, u = 0.9 - i * fall;
      rails.push(this.rail([f, s, u], [f + len / 3, s, u + 0.5 - fall * 0.5], [f + (len * 2) / 3, s, u + 0.2 - fall], [f + len, s, u - fall * 1.4]));
      // A beam where the rail you should have left runs on alone.
      if (i + 1 < n) this.beam([f + len - 1.5, s - 1.2, u + 0.4 - fall], [f + len - 1.5, s + 1.2, u + 0.4 - fall]);
    }
    const e = 2.6 + (n - 1) * pitch + len, du = -(n - 1) * fall - fall * 1.4;
    this.sign('Rail hop', 'Side + jump');
    const a = this.P(-0.5), dirs = [this.dir(0.25, 1).normalize(), this.dir(0.25, -1).normalize()], to = this.P(e + 9);
    this.step((b) => {
      b.runTo(a); b.jump(rails[0].pts[8].x, rails[0].pts[8].z); b.board(rails[0]);
      for (let i = 0; i + 1 < n; i++) { b.ride(rails[i], i ? 24 : 24); b.hop(dirs[i % 2], rails[i + 1]); }
      b.rideOff(rails[n - 1]); b.land(to.x, to.z);
    });
    this.end(e + 1, 14, du, 0);
    return this;
  }

  // ── Glide ──
  /** A long flight down, slaloming between fences of beams. */
  glide(dist: number, fences: number) {
    const drop = dist * 0.23, way: Vector3[] = [];
    for (let i = 0; i < fences; i++) {
      const f = 10 + ((dist - 14) * i) / Math.max(1, fences - 1) * (fences > 1 ? 1 : 0), side = i % 2 ? 1 : -1, mid = 2 - f * 0.23;
      for (let k = 0; k < 6; k++) this.beam([f, side * (-0.4 + k * 1.3), mid - 7], [f, side * (-0.4 + k * 1.3), mid + 7]);
      way.push(this.P(f, -side * 2.4));
    }
    this.sign('Glide', 'Jump, jump and hold');
    const a = this.P(-0.3), to = this.P(dist + 3);
    way.push(to);
    this.step((r) => { r.runTo(a); r.jump(way[0].x, way[0].z); r.glide(way); r.drop(this.P2(to, a, 3)); });
    this.end(dist, 14, -drop);
    return this;
  }
  /** Further along the line from `from` through `to`. */
  private P2(to: Vector3, from: Vector3, by: number) { return to.clone().addScaledVector(this.fwd(from, to), by); }
  /** Vent to vent, each lifting you for the next crossing. */
  vents(n: number, pitch = 24) {
    const at = Array.from({ length: n }, (_, i) => ({ f: 8 + i * pitch, s: i % 2 ? 4 : 0 }));
    const pads = at.map(({ f, s }) => {
      const p = this.P(f, s, -2);
      this.block(f - 2.6, f + 2.6, s - 2.6, s + 2.6, -4, -2);
      this.k.vents.push({ pos: p, radius: 2.3, height: 13, speed: 13 });
      return p;
    });
    for (let i = 0; i + 1 < n; i++) {
      // A bar across the direct line: leave the vent low and you meet it.
      const f = (at[i].f + at[i + 1].f) / 2;
      for (const u of [0, 1.4, 2.8]) this.beam([f, -4, u], [f, 8, u]);
    }
    const last = at[n - 1], e = last.f + 20;
    this.sign('Vents', 'Hold jump to rise');
    const a = this.P(-0.3), to = this.P(e + 3, last.s, 3), top = this.o.y + 8;
    this.step((r) => {
      const p = r.p;
      r.runTo(a); r.jump(pads[0].x, pads[0].z);
      for (const v of pads) {
        r.go(v.x, v.z, () => Math.hypot(p.pos.x - v.x, p.pos.z - v.z) < 0.7, { jumpHeld: true });
        for (let i = 0; p.pos.y < top; i++) {
          if (i > 500 || r.g.respawns) r.fail('no lift');
          r.tick({ ...(Math.hypot(p.pos.x - v.x, p.pos.z - v.z) > 0.5 ? r.toward(v.x, v.z) : {}), jumpHeld: true });
        }
      }
      r.runTo(to, { jumpHeld: true }); r.drop(this.P2(to, pads[n - 1], 3));
    });
    this.end(e, 13, 3, last.s);
    return this;
  }

  // ── Combinations ──
  /** Rail, off the end into hooks, onto another rail: repeated `n` times, ending in a glide if asked. */
  combo(n: number, glide: boolean) {
    this.sign(glide ? 'Rail, lasso, glide' : 'Rail to lasso', 'Do not stop');
    const a = this.P(-0.5), rails: Rail[] = [], hooks: Vector3[] = [], beams: number[] = [];
    let f = 2.6, u = 0.9;
    for (let i = 0; i <= n; i++) {
      const len = i ? 42 : 34, bend = i % 2 ? 3.5 : -3.5;
      const r = this.rail([f, 0, u], [f + 14, 0, u - 0.3], [f + len * 0.6, bend, u + 1], [f + len - 6, 0, u + 0.4], [f + len, 0, u + 1]);
      rails.push(r);
      beams.push(i ? r.length * 0.62 : -1);
      if (i) this.railBeam(r, beams[i]);
      f += len; u += 1;
      if (i < n) { hooks.push(this.hook(f + 9, 0, u + 6)); f += 9 + 4.5; u += 6 - 6.2; }
    }
    const last = glide ? 34 : 1, du = glide ? u - 8.5 : u - 1, to = this.P(f + last + (glide ? 4 : 9), 0, du), fence = this.P(f + 16, 2.4);
    if (glide) for (let k = 0; k < 6; k++) this.beam([f + 16, 0.4 - k * 1.3, u - 9], [f + 16, 0.4 - k * 1.3, u + 5]);
    this.step((b) => {
      b.runTo(a); b.jump(rails[0].pts[8].x, rails[0].pts[8].z);
      rails.forEach((r, i) => {
        b.board(r);
        if (i) this.rideBeams(b, r, [beams[i]]);
        b.rideOff(r);
        if (hooks[i]) { b.jump(hooks[i].x, hooks[i].z); b.swing([hooks[i]], rails[i + 1].pts[12]); }
      });
      if (glide) { b.jump(fence.x, fence.z); b.glide([fence, to]); b.drop(this.P2(to, fence, 3)); } else b.land(to.x, to.z);
    });
    this.end(f + last, 14, du);
    return this;
  }

  // ── Frontier ──
  /** Walls either side of a long drop: run along one, kick across to the next. */
  wallrun(n: number) {
    const len = 10.5, face = 2.1, high = 7;
    for (let i = 0; i < n; i++) {
      const f = 3 + i * len, s = i % 2 ? -1 : 1;
      this.block(f, f + len + 1.5, s * face, s * (face + 1), -5 + i * 2, high + i * 3.4);
    }
    this.sign('Wall run', 'Kick to the other side');
    const a = this.P(-0.4), e = 3 + n * len + 5, u = (n - 1) * 2, to = this.P(e + 5, 0, u), o = this.P(0), fwd = this.dir(1, 0);
    const side = (i: number) => this.dir(1, (i % 2 ? -1 : 1) * 0.35).normalize(), dirs = Array.from({ length: n + 1 }, (_, i) => side(i));
    this.step((b) => {
      const p = b.p, f = () => (p.pos.x - o.x) * fwd.x + (p.pos.z - o.z) * fwd.z;
      const lean = (i: number, done: () => boolean) => { for (let k = 0; !done(); k++) { if (k > 300 || b.g.respawns) b.fail(`wall ${i}`); b.tick({ x: dirs[i].x, z: dirs[i].z, jumpHeld: true }); } };
      b.runTo(a); b.tick({ x: dirs[0].x, z: dirs[0].z, jump: true, jumpHeld: true });
      for (let i = 0; i < n; i++) {
        lean(i, () => p.state === 'wallrun');
        lean(i, () => f() > 3 + (i + 1) * len - 2 || p.state !== 'wallrun');
        const d = i + 1 < n ? dirs[i + 1] : fwd;
        b.tick({ x: d.x, z: d.z, jump: true, jumpHeld: true });
      }
      b.land(to.x, to.z);
    });
    this.end(e, 14, u);
    return this;
  }
  /** Nothing but drones between here and there. `bob` makes them move. */
  bounce(n: number, bob = 0) {
    const pitch = 6.4, list: Drone[] = [];
    for (let i = 0; i < n; i++) {
      const home = this.P(5 + i * pitch, i % 2 ? 1.6 : -1.6, 0.3 + i * 0.3), across = this.dir(0, 1);
      const d: Drone = { pos: home.clone(), prev: home.clone(), home, down: 0, hit: 0 };
      if (bob) d.motion = (t, q) => { q.pos.copy(home).addScaledVector(across, Math.sin(t * 1.5 + i * 1.9) * bob); };
      this.k.drones.push(d); list.push(d);
    }
    this.sign('Bounce', 'Drone to drone');
    const u = n * 0.3, e = 5 + n * pitch, a = this.P(-0.4), to = this.P(e + 4, 0, u);
    this.step((b) => {
      b.runTo(a); b.jump(list[0].pos.x, list[0].pos.z);
      list.forEach((d, i) => { for (let k = 0; b.p.combo <= i; k++) { if (k > 300 || b.g.respawns) b.fail(`drone ${i}`); b.tick({ ...b.toward(d.pos.x, d.pos.z), jumpHeld: true }); } });
      b.land(to.x, to.z);
    });
    this.end(e, 12, u);
    return this;
  }
  /** Curl up and go: a plunge under low beams, `hills` rises to fly off, and a jump at the bottom that running can't make. */
  roll(hills = 1) {
    const drop = 12, down = 30, wave = 20, L = down + hills * wave + 9;
    const y = (x: number) => {
      if (x < 2) return 0;
      if (x < down) return -drop * ease((x - 2) / (down - 2));
      if (x < down + hills * wave) return -drop + 1.1 * (1 - Math.cos(((x - down) / wave) * Math.PI * 2));
      return -drop + 2.6 * ((x - down - hills * wave) / 9) ** 1.7;
    };
    const n = Math.round(L * 1.4), base = this.o.y;
    this.k.profile(Array.from({ length: n + 1 }, (_, i): [number, number] => [(i / n) * L, base + y((i / n) * L)]), base - drop - 3, -this.w, this.w, (d, u, s) => this.P(d, s, u - base));
    for (let i = 0; i < 3; i++) { const f = 7 + i * 6; for (const u of [1.3, 2.3]) this.beam([f, -this.w, y(f) + u], [f, this.w, y(f) + u]); }
    this.sign('Roll', 'Hold it all the way');
    const a = this.P(-2), lip = this.P(L - 0.7), gap = 19, to = this.P(L + gap + 9);
    this.step((b) => {
      b.runTo(a); b.runTo(lip, { roll: true });
      b.tick({ ...b.toward(to.x, to.z), roll: true, jump: true, jumpHeld: true });
      b.go(to.x, to.z, () => b.p.grounded, { roll: true, jumpHeld: true });
      b.tick({});
    });
    this.end(L + gap, 24, -drop + 1);
    return this;
  }
  /** Island-hop between little worlds, then find the pad on the last one. `beams` sweep round each. */
  planets(n: number, beams = false) {
    const list: { c: Vector3; r: number }[] = [];
    let f = 0, u = 0, s = 0;
    for (let i = 0; i < n; i++) {
      const r = [6, 5, 6.5, 5.5][i % 4];
      if (!i) { f = r + 4.6; u = -r - 1.8; } else {
        const reach = list[i - 1].r + r + 3.1, up = i % 2 ? 0.55 : -0.35, side = i % 2 ? 0.3 : -0.4, l = Math.hypot(1, up, side);
        f += reach / l; u += (reach * up) / l; s += (reach * side) / l;
      }
      const c = this.P(f, s, u);
      this.k.planet(c, r, 6);
      list.push({ c, r });
    }
    const last = list[n - 1], up = this.dir(0.8, 0); up.y = 0.6; up.normalize();
    if (beams) list.forEach(({ c, r }, i) => {
      if (i === n - 1) return; // The pad isn't opposite where you land, so the last one stays calm.
      // Circles the waist between where you arrive and where you leave, so both ends are always safe.
      const from = i ? list[i - 1].c.clone().sub(c).normalize() : this.dir(-0.7, 0).setY(0.7);
      const axis = list[i + 1].c.clone().sub(c).normalize().sub(from).normalize();
      const e1 = new Vector3(0, 1, 0).cross(axis).normalize(), e2 = axis.clone().cross(e1);
      const l = this.beam([0, 0, 0], [0, 0, 1]);
      l.move = (t, q) => {
        const a = t * 0.9 + i * 2, d = e1.clone().multiplyScalar(Math.cos(a)).addScaledVector(e2, Math.sin(a)).multiplyScalar(r + 0.45).add(c);
        q.a.copy(d).addScaledVector(axis, -2.4); q.b.copy(d).addScaledVector(axis, 2.4);
      };
    });
    const pad = last.c.clone().addScaledVector(up, last.r), e = f + last.r + 13;
    const to = this.P(e + 5, s, u + 3);
    this.k.launchers.push({ pos: pad, up, radius: 1.3, to: to.clone().setY(to.y + 0.4), height: 4, time: 1.25 });
    this.sign('Planets', 'Jump across at the closest point');
    const a = this.P(-0.4), ahead = this.P(8);
    this.step((b) => {
      const p = b.p;
      b.runTo(a); b.jump(ahead.x, ahead.z);
      b.go(ahead.x, ahead.z, () => p.planet !== null && p.grounded, { jumpHeld: false });
      for (let i = 0; i + 1 < n; i++) {
        const d = list[i + 1].c.clone().sub(list[i].c).normalize().multiplyScalar(list[i].r).add(list[i].c);
        b.roam(d, () => p.at.distanceTo(d) < 0.7 && p.grounded);
        b.roam(d, () => p.at.distanceTo(d) < 1.2 && p.speed < 0.3 && p.grounded, true);
        b.tick({ jump: true, jumpHeld: true });
        for (let k = 0; !(p.grounded && p.planet && p.planet.pos === list[i + 1].c); k++) { if (k > 400 || b.g.respawns) b.fail(`missed planet ${i + 1}`); b.tick({ jumpHeld: true }); }
      }
      b.roam(pad, () => p.state === 'fling');
      b.waitFor(() => p.state !== 'fling' && p.grounded);
    });
    this.end(e, 16, u + 3, s);
    return this;
  }

  finish(id: string, name: string, blurb: string, medals: [number, number, number]): Course {
    const steps = this.steps, out = this.P(6);
    this.plat(0, 14, { w: 6 });
    this.gate(4, 0, 0, 4.4);
    return {
      id, name, blurb, medals, gates: this.gates, start: this.start,
      route: (b) => { for (const s of steps) s(b); b.go(out.x, out.z, () => b.g.finished !== null); },
    };
  }
}

export function buildCourses(k: Kit): Course[] {
  // Far enough apart that no course can be seen from another.
  const t = (i: number) => new Track(k, [0, 600, 2400, 3200, 5000][i], 0);
  return [
    t(1).hop(5).slide(2).rail1(56, 6, 1).lasso(2).shaft(8).glide(36, 1).long()
      .turn(1).weave(3).lasso(1).vents(2).dive().spring(6).glide(34, 2).combo(1, true).lasso(3).glide(40, 2)
      .finish('dust', 'Dust Runner', 'Learn the flow. Every mechanic, with room to breathe.', [86, 112, 160]),
    t(2).triple().weave(4).lasso(3, 2.5).doors(3).glide(44, 3).wall('pound').rail1(72, 9, 3)
      .turn(-1).shuttle().lasso(2, 2).vents(3).sweeper().combo(2, true).hop(3.2, 9, 3.7).glide(36, 2).turn(1).slide(3).weave(3).glide(40, 3).lasso(4, 2)
      .finish('comet', 'Comet Canyon', 'Longer chains, moving parts and beams in the way.', [122, 160, 220]),
    t(3).lasso(3, 3).combo(1, true).wall('sideflip').weave(5, 1).doors(5).shaft(11).glide(52, 4)
      .turn(1).turntable().combo(3, true).wall('backflip').vents(4, 25).rail1(90, 12, 5, 9).dive().lasso(5, 3).sweeper(3).long(10)
      .turn(-1).weave(4, 1).glide(44, 3).triple().combo(2, true)
      .finish('noon', 'High Noon', 'The gauntlet. Rail, rope and poncho with hardly any ground between.', [166, 215, 300]),
    t(4).wallrun(2).bounce(4).roll(1).planets(2).long()
      .turn(1).bounce(5, 0.8).wallrun(4).lasso(2, 2).roll(2).planets(3, true).weave(3)
      .turn(-1).wallrun(3).bounce(7, 1.4).combo(1, true).roll(3).wallrun(5).planets(4, true)
      .finish('wild', 'Wild Frontier', 'Wall runs, tumbleweed rolls, drones to stomp and planets with their own gravity.', [130, 170, 250]),
  ];
}
