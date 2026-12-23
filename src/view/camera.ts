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
  /** 0..1: look straight down, for long drops. */
  peer = 0;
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
  private time = 0;

  snap(p: Vector3, yaw?: number) {
    this.focus.copy(p);
    if (yaw !== undefined) this.yaw = yaw;
    this.look.set(0, 0, 0);
    this.arm = this.distance;
    this.fallTilt = this.lift = 0;
  }
  shake(x: number) { this.trauma = Math.min(1, this.trauma + x); }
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
    } else if (this.watch) {
      // Drift round until the boss is ahead, slower when they are close and swinging past.
      const dx = this.watch.x - pos.x, dz = this.watch.z - pos.z, far = Math.hypot(dx, dz);
      const d = wrap(Math.atan2(dx, dz) - this.yaw);
      this.yaw = wrap(this.yaw + clamp(d * 2.2, -2.4, 2.4) * smooth(3, 10, far) * smooth(0.6, 1.8, this.idle) * dt);
    } else if (speed > 1 && p.state !== 'wall' && p.state !== 'ledge' && p.state !== 'swing' && p.move !== 'Wall jump' && p.move !== 'Wall kick') {
      const d = wrap(Math.atan2(vx, vz) - this.yaw);
      // sin() is zero running toward the camera, so it never whips round on a retreat.
      const pull = Math.sin(d) * Math.min(1.4, speed / p.T.runSpeed) * this.follow * (p.state === 'wallrun' ? 5 : p.state === 'grind' || p.state === 'roll' ? 3.6 : 2.1);
      this.yaw = wrap(this.yaw + pull * smooth(0.5, 1.8, this.idle) * dt);
    }

    // ── Focus: tight sideways, lazy vertically ──
    this.focus.x = damp(this.focus.x, pos.x, 22, dt);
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
    const level = clamp(this.pitch + this.fallTilt + this.wide * 0.2, -0.45, 1.35), pitch = level + (1.42 - level) * this.down;
    const back = new Vector3(-Math.sin(this.yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(this.yaw) * Math.cos(pitch));

    // ── Collision ──
    const fast = smooth(p.T.runSpeed * 1.1, p.T.slideMax, speed);
    const want = (this.distance + this.wide * Math.max(0, this.zoom - this.distance)) * (1 + fast * 0.14 + (p.hook ? 0.32 : 0)) * (pitch < 0 ? 1 + pitch * 0.8 : 1);
    // Start from the head, which is always in open space, and sweep out to the pivot first.
    const head = new Vector3(pos.x, pos.y + 1.2, pos.z);
    const toPivot = pivot.clone().sub(head), pl = toPivot.length();
    if (pl > 0.01) {
      const h = world.raycast(head, toPivot.divideScalar(pl), pl + 0.25);
      if (h) pivot.copy(head).addScaledVector(toPivot, Math.max(0, h.t - 0.25));
    }
    let free = want;
    const side = new Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), up = new Vector3().crossVectors(back, side);
    for (const [a, b] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.22], [0, -0.22]]) {
      const o = pivot.clone().addScaledVector(side, a).addScaledVector(up, b);
      const h = world.raycast(o, back, want + 0.3);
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
    // In fast so walls never clip, out slowly so posts don't make it pump.
    this.arm = free < this.arm ? damp(this.arm, free, 40, dt) : damp(this.arm, free, 3.5, dt);
    if (this.arm > free + 0.4) this.arm = free + 0.4;

    this.cam.position.copy(pivot).addScaledVector(back, this.arm);
    this.cam.lookAt(pivot);
    // Lean away from the wall being run on.
    this.bank = damp(this.bank, p.state === 'wallrun' ? 0.13 * (p.wallN.x * side.x + p.wallN.z * side.z) : 0, 7, dt);
    this.cam.rotateZ(this.bank);
    this.trauma = Math.max(0, this.trauma - dt * 2.2);
    const s = this.trauma ** 2 * this.shakeScale, t = this.time * 38;
    this.cam.rotateZ(Math.sin(t * 1.1) * 0.02 * s);
    this.cam.rotateX(Math.sin(t * 1.7 + 1) * 0.018 * s);
    const fov = 58 + fast * 13;
    if (Math.abs(fov - this.cam.fov) > 0.01) this.cam.fov = damp(this.cam.fov, fov, 5, dt);
    this.cam.updateProjectionMatrix();
  }
}
