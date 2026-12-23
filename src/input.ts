import type { Intent } from './sim/player';

export type Device = 'keyboard' | 'gamepad' | 'touch';
type Button = 'jump' | 'crouch' | 'dive' | 'lasso';

const KEYS: Record<string, Button> = {
  Space: 'jump', KeyJ: 'jump',
  ShiftLeft: 'crouch', ShiftRight: 'crouch', KeyC: 'crouch', KeyK: 'crouch',
  KeyE: 'dive', KeyL: 'dive',
  KeyF: 'lasso', KeyI: 'lasso',
};
const PAD: Record<number, Button> = { 0: 'jump', 1: 'dive', 2: 'dive', 3: 'lasso', 4: 'crouch', 5: 'crouch', 6: 'crouch', 7: 'crouch' };

/** Merges keyboard, mouse, gamepad and touch into one intent plus a camera look delta. */
export class Input {
  device: Device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard';
  enabled = false;
  locked = false;
  sensitivity = 1;
  invertY = false;
  /** Raw stick in camera space: x right, y forward. */
  stick = { x: 0, y: 0 };
  held: Record<Button, boolean> = { jump: false, crouch: false, dive: false, lasso: false };
  /** One-shot commands for the app: 'pause', 'tune', 'restart', 'trial', 'recenter', and in a menu 'up', 'down', 'left', 'right', 'confirm', 'back'. */
  onCommand: (c: string) => void = () => {};

  private keys = new Set<string>();
  private mouse = new Set<Button>();
  private touchHeld = new Set<Button>();
  private touchRoll = false;
  private pressed: Record<Button, boolean> = { jump: false, crouch: false, dive: false, lasso: false };
  private padWas: boolean[] = [];
  private padHeld = new Set<Button>();
  private leant = 0;
  private repeat = 0;
  private sided = 0;
  private sideRepeat = 0;
  private lookX = 0;
  private lookY = 0;
  private drag: number | null = null;
  private dragAt = { x: 0, y: 0 };
  private moveTouch: { id: number; x: number; y: number } | null = null;
  private touchStick = { x: 0, y: 0 };

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      const typing = (e.target as HTMLElement).matches?.('input[type=text],textarea,select');
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      this.device = 'keyboard';
      // In a menu Tab does what Tab does.
      if (e.code === 'Tab' && !this.enabled) return;
      if (e.code === 'Tab' || e.code === 'Backquote') { e.preventDefault(); if (!e.repeat) this.onCommand('tune'); return; }
      if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) this.onCommand('pause'); return; }
      if (!this.enabled) return;
      if (/^(Space|Arrow)/.test(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.device = 'keyboard';
      this.keys.add(e.code);
      const b = KEYS[e.code];
      if (b) this.pressed[b] = true;
      if (e.code === 'KeyR') this.onCommand('restart');
      if (e.code === 'KeyT') this.onCommand('trial');
      if (e.code === 'KeyQ') this.onCommand('recenter');
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.clear());
    surface.addEventListener('contextmenu', (e) => e.preventDefault());

    surface.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      if (e.pointerType === 'touch') {
        this.device = 'touch';
        if (e.clientX < innerWidth * 0.45 && !this.moveTouch) this.moveTouch = { id: e.pointerId, x: e.clientX, y: e.clientY };
        else if (this.drag === null) { this.drag = e.pointerId; this.dragAt = { x: e.clientX, y: e.clientY }; }
        surface.setPointerCapture(e.pointerId);
        return;
      }
      if (!this.locked) { this.drag = e.pointerId; this.dragAt = { x: e.clientX, y: e.clientY }; surface.setPointerCapture(e.pointerId); }
    });
    // Mouse events, because pointer events don't report a second button pressed while one is held.
    const mouseButton = (e: MouseEvent): Button => (e.button === 2 ? 'crouch' : e.button === 1 ? 'lasso' : 'dive');
    surface.addEventListener('mousedown', (e) => {
      if (!this.enabled || !this.locked) return;
      e.preventDefault();
      this.mouse.add(mouseButton(e));
      this.pressed[mouseButton(e)] = true;
    });
    addEventListener('mouseup', (e) => this.mouse.delete(mouseButton(e)));
    // Coalesced lock movement arrives on the document, not the surface.
    addEventListener('pointermove', (e) => {
      if (!this.enabled) return;
      if (this.moveTouch?.id === e.pointerId) {
        const r = 52, t = this.moveTouch;
        let x = (e.clientX - t.x) / r, y = (t.y - e.clientY) / r;
        const l = Math.hypot(x, y);
        if (l > 1) { x /= l; y /= l; t.x = e.clientX - x * r; t.y = e.clientY + y * r; }
        this.touchStick = { x, y };
      } else if (this.locked || this.drag === e.pointerId) {
        const k = e.pointerType === 'touch' ? 0.006 : 0.0023;
        let dx = e.movementX, dy = e.movementY;
        if (!this.locked) {
          dx = e.clientX - this.dragAt.x; dy = e.clientY - this.dragAt.y;
          this.dragAt = { x: e.clientX, y: e.clientY };
        }
        // Some browsers report a huge jump just after locking.
        if (Math.abs(dx) > 400 || Math.abs(dy) > 400) return;
        this.lookX += dx * k;
        this.lookY += dy * k;
      }
    });
    const up = (e: PointerEvent) => {
      if (this.moveTouch?.id === e.pointerId) { this.moveTouch = null; this.touchStick = { x: 0, y: 0 }; }
      if (this.drag === e.pointerId) this.drag = null;
    };
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  }

  bindTouchButton(el: HTMLElement, b: Button) {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); this.device = 'touch'; this.pressed[b] = true; this.touchHeld.add(b); el.setPointerCapture(e.pointerId); });
    for (const t of ['pointerup', 'pointercancel'] as const) el.addEventListener(t, () => this.touchHeld.delete(b));
  }

  /** Touch thumbs can't hold crouch and tap dive, so this does both. Letting go lingers, so tapping again boosts. */
  bindTouchRoll(el: HTMLElement) {
    let t = 0;
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); clearTimeout(t); this.device = 'touch'; this.pressed.dive = this.touchRoll = true; el.setPointerCapture(e.pointerId); });
    for (const k of ['pointerup', 'pointercancel'] as const) el.addEventListener(k, () => { clearTimeout(t); t = window.setTimeout(() => { this.touchRoll = false; }, 240); });
  }

  /** Forget button presses nobody has acted on. */
  drain() { this.pressed = { jump: false, crouch: false, dive: false, lasso: false }; }
  /** Jump or dive, used to hurry a camera move along. */
  skip() { const go = this.pressed.jump || this.pressed.dive; if (go) this.drain(); return go; }

  clear() {
    this.touchRoll = false;
    this.keys.clear(); this.mouse.clear(); this.touchHeld.clear(); this.padHeld.clear();
    this.pressed = { jump: false, crouch: false, dive: false, lasso: false };
    this.lookX = this.lookY = 0;
    this.moveTouch = null; this.drag = null;
    this.touchStick = { x: 0, y: 0 };
  }

  private pad(): Gamepad | null {
    try { return [...navigator.getGamepads()].find((p) => p?.connected && p.axes.length >= 2) ?? null; } catch { return null; }
  }

  /** Reads devices once per frame. Returns the camera look delta in radians. */
  poll(dt: number): { x: number; y: number } {
    const k = this.keys, on = (...c: string[]) => (c.some((x) => k.has(x)) ? 1 : 0);
    let x = on('KeyD') - on('KeyA'), y = on('KeyW') - on('KeyS');
    let lx = this.lookX, ly = this.lookY;
    this.lookX = this.lookY = 0;
    lx += (on('ArrowRight') - on('ArrowLeft')) * 2.6 * dt;
    ly += (on('ArrowDown') - on('ArrowUp')) * 1.5 * dt;

    const pad = this.pad();
    if (pad) {
      const s = deadzone(pad.axes[0], -pad.axes[1], 0.16);
      const c = deadzone(pad.axes[2] ?? 0, pad.axes[3] ?? 0, 0.12);
      const d = (i: number) => (pad.buttons[i]?.pressed ? 1 : 0);
      s.x += d(15) - d(14); s.y += d(12) - d(13);
      // A gentle curve gives precise aim near the centre and full speed at the rim.
      const cl = Math.hypot(c.x, c.y);
      lx += c.x * cl * 3.6 * dt; ly += c.y * cl * 2.3 * dt;
      if (s.x || s.y) { x = s.x; y = s.y; }
      let used = !!(s.x || s.y || cl);
      this.padHeld.clear();
      pad.buttons.forEach((b, i) => {
        const now = b.pressed || b.value > 0.4, was = this.padWas[i] ?? false;
        if (PAD[i] && now) this.padHeld.add(PAD[i]);
        if (now && !was) {
          used = true;
          if (PAD[i] && this.enabled) this.pressed[PAD[i]] = true;
          if (i === 9) this.onCommand('pause');
          if (i === 8) this.onCommand('trial');
          if (i === 11) this.onCommand('recenter');
          if (i === 0 && !this.enabled) this.onCommand('confirm');
          if (i === 1 && !this.enabled) this.onCommand('back');
        }
        this.padWas[i] = now;
      });
      // In a menu the stick steps through the list, and keeps stepping if you hold it.
      const lean = s.y > 0.5 ? -1 : s.y < -0.5 ? 1 : 0; this.repeat -= dt;
      if (!this.enabled && lean && (lean !== this.leant || this.repeat <= 0)) { this.repeat = lean !== this.leant ? 0.38 : 0.13; this.onCommand(lean < 0 ? 'up' : 'down'); }
      this.leant = lean;
      const side = s.x > 0.5 ? 1 : s.x < -0.5 ? -1 : 0; this.sideRepeat -= dt;
      if (!this.enabled && side && !lean && (side !== this.sided || this.sideRepeat <= 0)) { this.sideRepeat = side !== this.sided ? 0.38 : 0.09; this.onCommand(side < 0 ? 'left' : 'right'); }
      this.sided = side;
      if (used) this.device = 'gamepad';
    } else this.padHeld.clear();

    if (this.touchStick.x || this.touchStick.y) {
      const s = deadzone(this.touchStick.x, this.touchStick.y, 0.15);
      x = s.x; y = s.y;
    }
    const l = Math.hypot(x, y);
    this.stick = l > 1 ? { x: x / l, y: y / l } : { x, y };
    for (const b of ['jump', 'crouch', 'dive', 'lasso'] as Button[]) {
      this.held[b] = this.mouse.has(b) || this.touchHeld.has(b) || this.padHeld.has(b) || [...k].some((c) => KEYS[c] === b);
    }
    this.held.crouch ||= this.touchRoll;
    const sens = this.sensitivity;
    return { x: lx * sens, y: ly * sens * (this.invertY ? -1 : 1) };
  }

  /** Builds the intent for one tick. Presses are latched until a tick consumes them, so none are lost. */
  intent(yaw: number): Intent {
    const { x, y } = this.stick, p = this.pressed;
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    const out: Intent = {
      x: sin * y - cos * x, z: cos * y + sin * x,
      jump: p.jump, jumpHeld: this.held.jump || p.jump,
      crouch: p.crouch, crouchHeld: this.held.crouch || p.crouch,
      dive: p.dive, lasso: p.lasso,
    };
    this.pressed = { jump: false, crouch: false, dive: false, lasso: false };
    return out;
  }

  rumble(strong: number, weak: number, ms: number) {
    if (this.device !== 'gamepad') return;
    this.pad()?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {});
  }
}

/** Radial deadzone, rescaled so motion starts from zero at the edge of the zone. */
function deadzone(x: number, y: number, inner: number) {
  const l = Math.hypot(x, y);
  if (l < inner) return { x: 0, y: 0 };
  const k = Math.min(1, (l - inner) / (0.95 - inner)) / l;
  return { x: x * k, y: y * k };
}
