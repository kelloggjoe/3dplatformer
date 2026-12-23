import { PerspectiveCamera, Vector3 } from 'three';
import type { CollisionWorld } from '../sim/collision';
import type { Player } from '../sim/player';

const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/**
 * Third-person orbit camera. The player owns yaw and pitch; everything else helps quietly:
 * jumps don't bob the view, yaw drifts behind you only when you leave it alone, and walls pull it in.
 */
export class OrbitCamera {
  cam = new PerspectiveCamera(58, 1, 0.1, 400);
  yaw = Math.PI;
  pitch = 0.32;
  distance = 8.2;
  /** 0..1, how strongly the camera drifts behind the player. */
  follow = 0.6;
  shakeScale = 1;

  /** In a boss fight: keep this in view, and stand further back. */
  watch: Vector3 | null = null;
  zoom = 0;
  /** What we're watching is about to strike / never stops moving. */
  alert = false;
  roams = false;
  private sweep = false;
  private bearing = 0;
  private over = 0;
  /** 0..1: look straight down, for long drops. */
  peer = 0;
  /** Something worth turning toward, without changing the framing. */
  gaze: Vector3 | null = null;
  /** A fixed angle, seen straight through whatever is in the way. */
  /** `x` keeps the frame on the middle of a room instead of on the player. */
  stage: { yaw: number; pitch: number; dist: number; x?: number; fov?: number } | null = null;
  private fixed = 0;
  private down = 0;
  private wide = 0;

  private focus = new Vector3();
  private look = new Vector3();
  /** Current distance from pivot to lens, after collision. */
  arm = 8.2;
  private idle = 10;
  private recentre = false;
  private fallTilt = 0;
  private lift = 0;
  private trauma = 0;
  private bank = 0;
  private low = 0;
  private time = 0;

  snap(p: Vector3, yaw?: number) {
    this.focus.copy(p);
    if (yaw !== undefined) this.yaw = yaw;
    this.look.set(0, 0, 0);
    this.arm = this.distance;
    this.fallTilt = this.lift = this.low = this.tip = 0;
  }
  shake(x: number) { this.trauma = Math.min(1, this.trauma + x); }
  private arena(p: Player) { return Math.max(this.distance, this.zoom) * (p.hook ? 1.32 : 1); }
  tall = false;
  private tip = 0;
  recenter() { this.recentre = true; }

  rotate(dx: number, dy: number) {
    if (dx || dy) { this.idle = 0; this.recentre = false; }
    this.yaw = wrap(this.yaw - dx);
    this.pitch = clamp(this.pitch + dy, -0.45, 1.3);
  }

  update(dt: number, p: Player, pos: Vector3, world: CollisionWorld) {
    this.time += dt;
    this.idle += dt;
    const vx = p.vel.x + p.base.x, vz = p.vel.z + p.base.z, speed = Math.hypot(vx, vz);

    // ── Assisted rotation ──
    if (this.recentre) {
      const d = wrap(p.facing - this.yaw);
      this.yaw = wrap(this.yaw + d * (1 - Math.exp(-14 * dt)));
      this.pitch = damp(this.pitch, 0.32, 10, dt);
      if (Math.abs(d) < 0.02) this.recentre = false;
    } else if (p.state === 'fling' && p.flight?.l.yaw !== undefined) {
      this.yaw = wrap(this.yaw + wrap(p.flight.l.yaw - this.yaw) * (1 - Math.exp(-2.6 * dt)) * smooth(0.4, 1.2, this.idle));
    } else if (this.stage) {
      this.yaw = wrap(this.yaw + wrap(this.stage.yaw - this.yaw) * (1 - Math.exp(-4 * dt)));
    } else if (this.gaze) {
      const d = wrap(Math.atan2(this.gaze.x - pos.x, this.gaze.z - pos.z) - this.yaw);
      this.yaw = wrap(this.yaw + clamp(d * 2.6, -2.8, 2.8) * smooth(0.6, 1.8, this.idle) * dt);
    } else if (this.watch) {
      // Drift round until the boss is ahead, slower when they are close and swinging past.
      const dx = this.watch.x - pos.x, dz = this.watch.z - pos.z, far = Math.hypot(dx, dz);
      const way = Math.atan2(dx, dz), d = wrap(way - this.yaw), going = Math.sign(wrap(way - this.bearing)) || 1;
      this.bearing = way;
      if (this.roams && p.grounded) {
        // Hold still until it's nearly out of the picture, then swing round ahead of it and hold still again.
        const lead = wrap(way + going * 0.5 - this.yaw);
        if (Math.abs(d) > 0.72) this.sweep = true; else if (Math.abs(lead) < 0.08) this.sweep = false;
        if (this.sweep) this.yaw = wrap(this.yaw + clamp(lead * 2.6, -2.2, 2.2) * smooth(0.6, 1.8, this.idle) * dt);
      } else this.yaw = wrap(this.yaw + clamp(d * (this.alert ? 4 : 2.2), -(this.alert ? 5 : 2.4), this.alert ? 5 : 2.4) * (this.alert ? smooth(1.5, 3, far) : smooth(3, 10, far)) * smooth(0.6, 1.8, this.idle) * dt);
    } else if (speed > 1 && p.state !== 'wall' && p.state !== 'ledge' && p.state !== 'swing' && p.move !== 'Wall jump' && p.move !== 'Wall kick') {
      const d = wrap(Math.atan2(vx, vz) - this.yaw);
      // sin() is zero running toward the camera, so it never whips round on a retreat.
      const pull = Math.sin(d) * Math.min(1.4, speed / p.T.runSpeed) * this.follow * (p.state === 'wallrun' ? 5 : p.state === 'grind' || p.state === 'roll' ? 3.6 : 2.1);
      this.yaw = wrap(this.yaw + pull * smooth(0.5, 1.8, this.idle) * dt);
    }

    // ── Focus: tight sideways, lazy vertically ──
    const mid = this.stage?.x; this.focus.x = damp(this.focus.x, mid === undefined ? pos.x : pos.x + (mid + (pos.x - mid) * 0.2 - pos.x) * this.fixed, 22, dt);
    this.focus.z = damp(this.focus.z, pos.z, 22, dt);
    const settled = p.grounded || p.state === 'wall' || p.state === 'ledge' || p.state === 'mantle' || p.state === 'steep' || p.state === 'glide' || p.state === 'grind' || p.state === 'wallrun' || p.state === 'fling';
    const rise = pos.y - this.focus.y;
    // How far a jump may rise before the view follows; less when the camera is close.
    const slack = Math.min(2.7, this.arm * 0.33);
    // Hold the height of the arc's bottom while swinging, so the view stays level as you go up and down.
    if (p.hook) this.focus.y = damp(this.focus.y, p.hook.pos.y - p.rope - 0.6, 5, dt);
    else if (settled) this.focus.y = damp(this.focus.y, pos.y, 9, dt);
    else if (rise > slack) this.focus.y = damp(this.focus.y, pos.y - slack, 10, dt);
    else if (rise < 0) this.focus.y = damp(this.focus.y, pos.y, 14, dt);
    this.focus.y = clamp(this.focus.y, pos.y - slack - 2.3, pos.y + 2.2);

    // Lead the player slightly, and tip down on long falls to show the landing.
    this.look.x = damp(this.look.x, vx * 0.085, 2.6, dt);
    this.look.z = damp(this.look.z, vz * 0.085, 2.6, dt);
    const falling = !p.grounded && p.vel.y < -11 ? clamp((-p.vel.y - 11) / 14, 0, 1) : 0;
    this.fallTilt = damp(this.fallTilt, falling * 0.3, falling ? 4 : 3, dt);

    // Aim higher when there's a hook to look at.
    this.lift = damp(this.lift, p.hook ? 1.7 : p.target && !p.grounded ? 1.3 : 0, 4, dt);
    const pivot = new Vector3(this.focus.x + this.look.x, this.focus.y + 1.35 + this.lift, this.focus.z + this.look.z);
    this.wide = damp(this.wide, this.watch ? 1 : 0, 2, dt);
    this.down = damp(this.down, this.peer, 3.5, dt);
    this.tip = damp(this.tip, this.tall && this.watch && this.watch.y > pos.y + 2 ? 0.36 * smooth(7, 16, Math.hypot(this.watch.x - pos.x, this.watch.z - pos.z)) : 0, 2.4, dt);
    this.fixed = damp(this.fixed, this.stage ? 1 : 0, 3, dt);
    const free0 = clamp(this.pitch + this.fallTilt + this.wide * 0.2 - this.tip, -0.45, 1.35);
    // Under a low roof, or just out from one, get down and look along the tunnel instead of at the top of a hat.
    let low = false;
    if (p.grounded && !this.stage && free0 > 0.12) for (const t of speed > 2 ? [0, 0.3] : [0]) {
      const o = new Vector3(pos.x, pos.y + 0.75, pos.z);
      if (t) {
        const way = new Vector3(vx, 0, vz).divideScalar(speed);
        if (world.raycast(o, way, speed * t + 0.4)) break;
        o.addScaledVector(way, speed * t);
      }
      const ray = (tilt: number) => world.raycast(o, new Vector3(-Math.sin(this.yaw) * Math.cos(tilt), Math.sin(tilt), -Math.cos(this.yaw) * Math.cos(tilt)), 5)?.t ?? 5;
      const high = ray(free0);
      if ((low = high < 3 && ray(0.04) > high + 1.5)) break;
    }
    this.low = damp(this.low, low ? 1 : 0, low ? 20 : 4, dt);
    pivot.y -= this.low * 0.6;
    const own = free0 + (0.04 - free0) * this.low, level = this.stage ? own + (this.stage.pitch - own) * this.fixed : own, pitch0 = level + (1.42 - level) * this.down;
    const from = (t: number) => new Vector3(-Math.sin(this.yaw) * Math.cos(t), Math.sin(t), -Math.cos(this.yaw) * Math.cos(t));
    // Backed against the wall of an arena: look over it rather than squeeze in.
    let up = 0;
    if (this.watch && !this.stage) while (up < 0.75 && world.raycast(pivot, from(Math.min(1.25, pitch0 + up)), this.arena(p) + 0.3)) up += 0.15;
    this.over = damp(this.over, up >= 0.75 ? 0 : up, up > this.over ? 7 : 2, dt);
    const pitch = Math.min(1.42, pitch0 + this.over), back = from(pitch);

    // ── Collision ──
    const fast = smooth(p.T.runSpeed * 1.1, p.T.slideMax, speed);
    const want = this.stage ? this.distance + (this.stage.dist - this.distance) * this.fixed : (this.distance + this.wide * Math.max(0, this.zoom - this.distance)) * (1 + fast * 0.14 + (p.hook ? 0.32 : 0)) * (pitch < 0 ? 1 + pitch * 0.8 : 1);
    // Start from the head, which is always in open space, and sweep out to the pivot first.
    const roof = world.raycast(new Vector3(pos.x, pos.y + 0.6, pos.z), new Vector3(0, 1, 0), 0.8);
    const head = new Vector3(pos.x, pos.y + (roof ? Math.min(1.2, 0.35 + roof.t) : 1.2), pos.z);
    const toPivot = pivot.clone().sub(head), pl = toPivot.length();
    if (pl > 0.01) {
      const h = world.raycast(head, toPivot.divideScalar(pl), pl + 0.25);
      if (h) pivot.copy(head).addScaledVector(toPivot, Math.max(0, h.t - 0.25));
    }
    let free = want;
    const side = new Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), upward = new Vector3().crossVectors(back, side);
    for (const [a, b] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.22], [0, -0.22]]) {
      const o = pivot.clone().addScaledVector(side, a).addScaledVector(upward, b);
      const h = this.stage ? null : world.raycast(o, back, want + 0.3);
      if (h) free = Math.min(free, h.t - 0.3);
    }
    free = Math.max(0.7, free);
    // Boxed in: swing toward the nearest open side, unless the player is steering the view.
    if (free < 3.2 && this.idle > 0.4) {
      const flat = Math.cos(pitch);
      for (const a of [0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.75, -1.75]) {
        const y = this.yaw + a;
        const h = world.raycast(pivot, new Vector3(-Math.sin(y) * flat, Math.sin(pitch), -Math.cos(y) * flat), 5);
        if (h) continue;
        this.yaw = wrap(this.yaw + Math.sign(a) * 3.4 * dt);
        break;
      }
    }
    // In quickly, but as a move you can follow rather than a cut; out slowly so posts don't make it pump.
    this.arm = free < this.arm ? damp(this.arm, free, 22, dt) : damp(this.arm, free, low ? 12 : 3.5, dt);

    this.cam.position.copy(pivot).addScaledVector(back, this.arm);
    this.cam.lookAt(pivot);
    // Lean away from the wall being run on.
    this.bank = damp(this.bank, p.state === 'wallrun' ? 0.13 * (p.wallN.x * side.x + p.wallN.z * side.z) : 0, 7, dt);
    this.cam.rotateZ(this.bank);
    this.trauma = Math.max(0, this.trauma - dt * 2.2);
    const s = this.trauma ** 2 * this.shakeScale, t = this.time * 38;
    this.cam.rotateZ(Math.sin(t * 1.1) * 0.02 * s);
    this.cam.rotateX(Math.sin(t * 1.7 + 1) * 0.018 * s);
    const fov = this.stage?.fov ? this.stage.fov + clamp((speed - 26) / 14, -0.5, 1) * 12 : 58 + fast * 13;
    if (Math.abs(fov - this.cam.fov) > 0.01) this.cam.fov = damp(this.cam.fov, fov, 5, dt);
    this.cam.updateProjectionMatrix();
  }
}
