import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Adventure, Boss, Hat, HubLevel, Patch, Prop, Stake } from '../adventure';
import { type Folk, PEARSON, type Stranger } from '../antlers';
import { HEFFER } from '../heffer';
import type { Dock } from './dropship';
import { Builder, clean } from '../builder';
import { Body, Collider } from '../collision';
import type { Laser } from '../laser';
import type { Mover } from '../level';
import { Rail } from '../rail';

const TICK = 1 / 120;

export const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
/** Facing angles: 0 looks toward +z, which is south on the maps. */
export const NORTH = Math.PI, SOUTH = 0, EAST = Math.PI / 2, WEST = -Math.PI / 2;
export type L3 = [f: number, s: number, u: number];

/** A spot and a heading. Challenges are written as (forward, right, up) from here. */
export class Frame {
  constructor(public k: HubKit, public o: Vector3, public h: number) {}
  P(f: number, s = 0, u = 0) {
    const F = Math.sin(this.h), G = Math.cos(this.h);
    return V(this.o.x + F * f - G * s, this.o.y + u, this.o.z + G * f + F * s);
  }
  /** The other way: how far along and how far to the side a point is. */
  at(p: Vector3): [f: number, s: number] { const F = Math.sin(this.h), G = Math.cos(this.h), x = p.x - this.o.x, z = p.z - this.o.z; return [F * x + G * z, F * z - G * x]; }
  /** Same heading, new origin. */
  to(f: number, s = 0, u = 0, turn = 0) { return new Frame(this.k, this.P(f, s, u), this.h + turn); }
  box(f0: number, f1: number, s0: number, s1: number, u0: number, u1: number) {
    const c = this.P((f0 + f1) / 2, (s0 + s1) / 2, (u0 + u1) / 2);
    return new BoxGeometry(s1 - s0, u1 - u0, f1 - f0).rotateY(this.h).translate(c.x, c.y, c.z);
  }
  block(f0: number, f1: number, s0: number, s1: number, u0: number, u1: number) { this.k.parts.push(clean(this.box(f0, f1, s0, s1, u0, u1))); }
  /** A platform centred on (f, s) with its top at u. */
  plat(f: number, s: number, u: number, len: number, wide: number, thick = 1.6) { this.block(f - len / 2, f + len / 2, s - wide / 2, s + wide / 2, u - thick, u); }
  round(f: number, s: number, u: number, r: number, thick = 1.6, sides = 28) { const p = this.P(f, s, u); this.k.pillar(p.x, p.y, p.z, r, thick, sides); }
  /** A solid that can come and go or slide. `move` gets the offset to write to, in (f, s, u). */
  slab(f0: number, f1: number, s0: number, s1: number, u0: number, u1: number, move: (t: number, out: L3, b: Body) => void, look?: Mover['look']) {
    const c = this.P((f0 + f1) / 2, (s0 + s1) / 2, (u0 + u1) / 2), d: L3 = [0, 0, 0];
    const g = new BoxGeometry(s1 - s0, u1 - u0, f1 - f0).rotateY(this.h);
    const F = Math.sin(this.h), G = Math.cos(this.h);
    return this.k.mover(g, (t, b) => { d[0] = d[1] = d[2] = 0; move(t, d, b); b.pos.set(c.x + F * d[0] - G * d[1], c.y + d[2], c.z + G * d[0] + F * d[1]); }, look);
  }
  /** Boot marks on a wall facing the middle line, from (f0, u0) to (f1, u1) at `s` across. */
  scuff(f0: number, f1: number, s: number, u0: number, u1: number) { this.k.scuff(this.P(f0, s, u0), this.P(f1, s, u1), this.P(0, -Math.sign(s)).sub(this.P(0))); }
  hook(f: number, s: number, u: number) { const p = this.P(f, s, u); return this.k.hook(p.x, p.y, p.z); }
  drone(f: number, s: number, u: number) { const p = this.P(f, s, u); return this.k.drone(p.x, p.y, p.z); }
  rail(...pts: L3[]) { const r = new Rail(pts.map((p) => this.P(...p))); this.k.rails.push(r); return r; }
  vent(f: number, s: number, u: number, r = 2.3, height = 13, speed = 13) { const p = this.P(f, s, u); return this.k.vent(p.x, p.y, p.z, r, height, speed); }
  beam(a: L3, b: L3, on?: Laser['on'], move?: Laser['move']) { return this.k.laser(this.P(...a), this.P(...b), on, move); }
  spring(f: number, s: number, u: number, height: number) { const p = this.P(f, s, u); this.k.spring(p.x, p.y, p.z, height); }
}

/** What a block is dressed as, once a hub has a look. Only the drawing cares. */
export const SKIN = { street: 0, felt: 1, chip: 2, deco: 3, wood: 4, steel: 5, card: 6, dice: 7, roulette: 8, carpet: 9, door: 10, brass: 11,
  rock: 20, road: 21, timber: 22, shack: 23, adobe: 24, hull: 25, crate: 26, tank: 27, arena: 28, fence: 29, poster: 30, mast: 31, gate: 32,
  deck: 40, flats: 41, cargo: 42, vat: 43, tower: 44, ad: 45, shutter: 46, pier: 47, hot: 48, car: 49, flyover: 50, lid: 51, turntable: 52, quay: 53,
  plate: 60, walk: 61, freight: 62, duct: 63, core: 64, girder: 65, chute: 66, vault: 67, hulk: 68, press: 69, bulk: 70, pipe: 71, rib: 72,
  /** Solid, but not drawn: something in the view stands here. */
  clear: 99 } as const;
export type Skin = keyof typeof SKIN;

/** Per corner: middle x, top, middle z, half width; then half depth, height, a number of its own, and skin. */
export function dress(g: BufferGeometry, parts: { g: BufferGeometry; skin: Skin; mid?: Vector3 }[]) {
  const n = g.getAttribute('position').count, box = new Float32Array(n * 4), ext = new Float32Array(n * 4);
  let at = 0;
  parts.forEach(({ g: p, skin, mid }, k) => {
    p.computeBoundingBox();
    if (mid) { const { min, max } = p.boundingBox!, r = Math.max(mid.x - min.x, max.x - mid.x, max.z - mid.z, mid.z - min.z); min.x = min.z = -r; max.x = max.z = r; min.x += mid.x; max.x += mid.x; min.z += mid.z; max.z += mid.z; }
    const { min, max } = p.boundingBox!, c = p.getAttribute('position').count;
    for (let i = at; i < at + c; i++) {
      box.set([(min.x + max.x) / 2, max.y, (min.z + max.z) / 2, (max.x - min.x) / 2], i * 4);
      ext.set([(max.z - min.z) / 2, max.y - min.y, k, SKIN[skin]], i * 4);
    }
    at += c;
  });
  g.setAttribute('box', new BufferAttribute(box, 4));
  g.setAttribute('ext', new BufferAttribute(ext, 4));
}

export class HubKit extends Builder {
  private coats: { from: number; skin: Skin; mid?: Vector3 }[] = [];
  /** Everything built from here on is dressed like this. Pieces of something round need to be told its middle. */
  paint(skin: Skin, mid?: Vector3) { this.coats.push({ from: this.parts.length, skin, mid }); }
  props: Prop[] = [];
  hats: Hat[] = [];
  stakes: Stake[] = [];
  scripts: ((a: Adventure) => void)[] = [];

  frame(x: number, y: number, z: number, h: number) { return new Frame(this, V(x, y, z), h); }
  prop(kind: string, pos: Vector3, size = 1, yaw = 0, on = true): Prop {
    const p: Prop = { kind, pos: pos.clone(), prev: pos.clone(), yaw, prevYaw: yaw, size, on, a: 0, b: 0, c: 0 };
    this.props.push(p);
    return p;
  }
  /** `at` is where the challenge starts. */
  hat(h: Pick<Hat, 'id' | 'name' | 'hint' | 'solve'> & Partial<Pick<Hat, 'secret' | 'needs' | 'shown'>>, pos: Vector3, at: Vector3) {
    const hat: Hat = { shown: true, ...h, pos, at, prop: this.prop('hat', pos, 1) };
    hat.prop.b = hat.secret ? 1 : 0;
    this.hats.push(hat);
    return hat;
  }
  /** Put a hat under glass, with `need` lights to fill before it lifts. */
  jar(h: Hat, need: number) { h.jar = this.prop('jar', h.pos, need); return h; }
  /** A crate standing on `pos`. A cracked one breaks under a ground pound, and has something in it. */
  crate(pos: Vector3, size = 2.4, hat?: Hat, yaw = 0) {
    const q = this.prop('crate', pos, size, yaw), g = new BoxGeometry(size, size, size).rotateY(yaw).translate(0, size / 2, 0);
    if (!hat) { const was = this.coats.at(-1); this.paint('clear'); this.parts.push(clean(g.translate(pos.x, pos.y, pos.z))); if (was) this.paint(was.skin, was.mid); return; }
    q.b = 1; hat.shown = false;
    const m = this.mover(g, (_, b) => { b.pos.copy(pos); }, 'none');
    this.stake(pos.clone().setY(pos.y + size), (a) => { a.say('smash', pos); a.reveal(hat); }, true, 'blank').reach = size / 2 + 0.25;
    this.scripts.push((a) => { if (a.has(hat)) hat.shown = true; m.off = hat.shown; q.a = hat.shown ? Math.min(1, q.a + TICK * 1.1) : 0; });
  }
  badge!: Patch;
  /** The one well-hidden extra in each hub. */
  patch(name: string, pos: Vector3, solve: string) { this.badge = { name, pos, solve, prop: this.prop('patch', pos) }; }
  shady!: Stranger;
  /** Where Antlers Pearson is lurking, and which way he has his back turned from. */
  stranger(pos: Vector3, yaw: number, clue: string) { this.shady = { ...this.folk(PEARSON, 'antlers', pos, yaw, 2.9), clue }; }
  cow!: Folk;
  /** Alex Heffer, who greets you. */
  guide(pos: Vector3, yaw: number) { this.cow = this.folk(HEFFER, 'heffer', pos, yaw, 2.5); }
  private folk(name: string, kind: string, pos: Vector3, yaw: number, near: number): Folk {
    // Solid enough to bump into.
    const was = this.coats.at(-1); this.paint('clear'); this.pillar(pos.x, pos.y + 1.9, pos.z, 0.5, 2.2, 9); if (was) this.paint(was.skin, was.mid); else this.paint('street');
    const prop = this.prop(kind, pos, 1, yaw); prop.pose = kind === 'heffer' ? 'chew' : 'jingle';
    return { name, pos, yaw, prop, near, met: false };
  }
  stake(pos: Vector3, hit?: Stake['hit'], on = true, kind = 'stake') {
    const s: Stake = { pos, down: false, prop: this.prop(kind, pos, 1, 0, on), hit };
    this.stakes.push(s);
    return s;
  }

  /** An invisible wall round an arena. */
  ring(c: Vector3, r: number, height = 14) {
    const parts = [], n = 40;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, w = (2 * Math.PI * r) / n + 0.4;
      parts.push(clean(new BoxGeometry(w, height, 1).translate(0, height / 2, r + 0.5).rotateY(a).translate(c.x, c.y, c.z)));
    }
    const b = new Body(new Collider(mergeGeometries(parts)!), 'fence');
    this.fences.push(b);
    return b;
  }
  fences: Body[] = [];
  /** Where the ride to the ship puts down. */
  dock?: Dock;

  /** A banked-free road along a curve, with curbs that bounce a roll back in. */
  road(points: Vector3[], half: number, thick = 2, curb = 0.9) {
    const r = new Rail(points), n = Math.ceil(r.length / 1.6), p = V(0, 0, 0), t = V(0, 0, 0), pos: number[] = [];
    const rows = Array.from({ length: n + 1 }, (_, i) => {
      r.at((r.length * i) / n, p, t);
      const l = Math.hypot(t.x, t.z), x = -t.z / l, z = t.x / l;
      const q = (s: number, u: number) => V(p.x + x * s, p.y + u, p.z + z * s);
      // Outline of the cross-section, clockwise seen from behind.
      const w = half + 0.5;
      return [q(-half, 0), q(half, 0), q(half, curb), q(w, curb), q(w, -thick), q(-w, -thick), q(-w, curb), q(-half, curb)];
    });
    const tri = (...v: Vector3[]) => { for (const a of v) pos.push(a.x, a.y, a.z); };
    for (let i = 0; i < n; i++) for (let k = 0; k < 8; k++) {
      const a = rows[i][k], b = rows[i][(k + 1) % 8], c = rows[i + 1][(k + 1) % 8], d = rows[i + 1][k];
      tri(a, b, c); tri(a, c, d);
    }
    for (const [row, flip] of [[rows[0], false], [rows[n], true]] as const) for (const [a, b, c, d] of [[5, 4, 1, 0], [4, 3, 2, 1], [6, 5, 0, 7]]) {
      const q = [row[a], row[b], row[c], row[d]];
      if (flip) q.reverse();
      tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.computeVertexNormals();
    this.parts.push(g);
    return r;
  }

  /** Landing here turns the view to the next thing, once, for as long as it takes to see it. */
  turn(at: Vector3, r: number, to: Vector3) {
    let t = 0;
    this.scripts.push((a) => {
      const p = a.p.pos, near = p.y > at.y - 3 && p.y < at.y + 14 && Math.hypot(p.x - at.x, p.z - at.z) < r;
      if (!near) { t = 0; if (a.gaze === to) a.gaze = null; return; }
      if (a.p.grounded) t += TICK;
      if (t < 1.8 && (t > 0 || a.p.state === 'glide') && (!a.gaze || a.gaze === to)) a.gaze = to; else if (a.gaze === to) a.gaze = null;
    });
  }

  finish(rest: Pick<HubLevel, 'index' | 'name' | 'spawn' | 'spawnFacing' | 'killY' | 'arena' | 'gate' | 'exit' | 'tour' | 'fence' | 'gear' | 'rematch'> & { boss: Boss }): HubLevel {
    const solid = mergeGeometries(this.parts)!;
    const coated = this.parts.map((g, i) => ({ g, ...this.coats.reduce((s, c) => (c.from <= i ? { skin: c.skin, mid: c.mid } : s), { skin: 'street' as Skin, mid: undefined as Vector3 | undefined }) })).filter((q) => q.skin !== 'clear');
    const groundGeometry = coated.length < this.parts.length ? mergeGeometries(coated.map((q) => q.g))! : solid;
    if (this.coats.length) dress(groundGeometry, coated);
    return {
      ground: new Body(new Collider(solid)), groundGeometry,
      movers: this.movers, springs: this.springs, hooks: this.hooks, vents: this.vents, rails: this.rails, lasers: this.lasers,
      drones: this.drones, launchers: this.launchers, signs: this.signs, scuffs: this.scuffs, courses: [], fences: this.fences,
      hats: this.hats, props: this.props, stakes: this.stakes, scripts: this.scripts, patch: this.badge, stranger: this.shady, guide: this.cow, dock: this.dock, ...rest,
    };
  }
}
/** A curved block: part of a ring between two radii, from angle a0 to a1. */
export function sector(r0: number, r1: number, a0: number, a1: number, y0: number, y1: number) {
  const n = Math.max(3, Math.ceil(((a1 - a0) * r1) / 1.2)), pos: number[] = [];
  const q = (r: number, a: number, y: number) => V(Math.sin(a) * r, y, Math.cos(a) * r);
  const quad = (a: Vector3, b: Vector3, c: Vector3, d: Vector3) => { for (const v of [a, b, c, a, c, d]) pos.push(v.x, v.y, v.z); };
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n;
    quad(q(r1, a, y0), q(r1, b, y0), q(r1, b, y1), q(r1, a, y1));
    quad(q(r0, b, y0), q(r0, a, y0), q(r0, a, y1), q(r0, b, y1));
    quad(q(r0, a, y1), q(r1, a, y1), q(r1, b, y1), q(r0, b, y1));
    quad(q(r0, b, y0), q(r1, b, y0), q(r1, a, y0), q(r0, a, y0));
  }
  quad(q(r0, a0, y0), q(r1, a0, y0), q(r1, a0, y1), q(r0, a0, y1));
  quad(q(r1, a1, y0), q(r0, a1, y0), q(r0, a1, y1), q(r1, a1, y1));
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.computeVertexNormals();
  return g;
}
export const tube = (r0: number, r1: number, h: number, sides = 24) => new CylinderGeometry(r0, r1, h, sides);
