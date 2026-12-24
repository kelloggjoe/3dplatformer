import type { Device } from '../input';

const $ = (id: string) => document.getElementById(id)!;
/** The list down the left, and whatever it opens on the right. Works the same from mouse, keys, stick or finger. */
export class Menu {
  /** Called as a pane opens, so it can be filled in. */
  onOpen: (pane: string) => void = () => {};
  onMove: () => void = () => {};
  onShut: () => void = () => {};
  private list = $('list');
  private pane = $('pane');
  private from: HTMLElement | null = null;

  constructor() {
    for (const b of this.list.querySelectorAll('button')) {
      b.addEventListener('focus', () => this.mark(b)); b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !this.open) b.focus({ preventScroll: true }); });
      if (b.dataset.pane) b.addEventListener('click', () => this.show(b.dataset.pane!, b));
    }
    $('paneBack').onclick = () => this.back();
    addEventListener('keydown', (e) => {
      if ($('menu').hidden || (e.target as HTMLElement).matches('input') && /^Arrow(Left|Right)/.test(e.code)) return;
      const go = { ArrowUp: -1, KeyW: -1, ArrowDown: 1, KeyS: 1 }[e.code];
      if (go) { e.preventDefault(); this.move(go); }
      // A click on nothing takes the focus away, but not the white bar.
      else if ((e.code === 'Enter' || e.code === 'Space') && !this.here()) { e.preventDefault(); if (!e.repeat) this.confirm(); } else if (e.code === 'ArrowLeft' && this.open) this.back(); else if (e.code === 'ArrowRight' && !this.open) this.confirm();
    });
  }
  /** What has the focus, if it's anything of ours. */
  private here() { const b = document.activeElement as HTMLElement; return this.stops().includes(b) ? b : null; }
  private spot() { return this.here() ?? (this.open ? null : this.list.querySelector<HTMLElement>('.sel')); }
  get open() { return !this.pane.hidden; }
  private mark(b: Element) { if (b.classList.contains('sel')) return; for (const o of this.list.children) o.classList.toggle('sel', o === b); this.onMove(); }
  /** Whatever can be landed on right now, in order. */
  private stops() { return [...(this.open ? this.pane : this.list).querySelectorAll<HTMLElement>('button, input')].filter((b) => b.offsetParent && !(b as HTMLButtonElement).disabled); }
  move(d: number) {
    const all = this.stops(), at = this.spot(), i = at ? all.indexOf(at) : -1;
    if (this.open && all.length < 2) { this.pane.scrollBy({ top: d * 130, behavior: 'smooth' }); return; }
    const b = all[i < 0 ? 0 : (i + d + all.length) % all.length]; b?.focus({ preventScroll: true }); if (this.open) b?.scrollIntoView({ block: 'nearest' });
  }
  confirm() { const b = this.spot(); if (b) b.click(); else (this.open ? $('paneBack') : $('play')).focus({ preventScroll: true }); }
  /** Stick or pad to one side: slides a slider, or goes in and out of a pane. */
  side(d: number) {
    const b = this.here();
    if (b instanceof HTMLInputElement && b.type === 'range') { if (d > 0) b.stepUp(); else b.stepDown(); b.dispatchEvent(new Event('input')); } else if (d < 0) this.back(); else if (!this.open) this.confirm();
  }
  show(id: string, from: HTMLElement) {
    this.onShut(); this.from = from; this.mark(from); this.pane.hidden = false; $('menu').classList.add('paned'); for (const s of this.pane.querySelectorAll('section')) s.hidden = s.id !== id;
    this.pane.scrollTop = 0; this.onOpen(id); (this.stops()[1] ?? $('paneBack')).focus({ preventScroll: true });
  }
  /** Close whatever's open. False if there was nothing to close. */
  back() {
    if (!this.open) return false; this.onShut();
    // A pane opened from another goes back to it.
    const up = this.pane.querySelector<HTMLElement>('section:not([hidden])')?.dataset.up; if (up) { this.show(up, this.from!); $('controlsBtn').focus({ preventScroll: true }); return true; }
    this.pane.hidden = true; $('menu').classList.remove('paned'); this.from?.focus({ preventScroll: true }); return true; }
  reset() { this.onShut(); this.pane.hidden = true; $('menu').classList.remove('paned'); const b = $('play'); this.mark(b); b.focus({ preventScroll: true }); }
  hints(d: Device, played: boolean) {
    if (d === 'keyboard' && matchMedia('(pointer: coarse)').matches) d = 'touch';
    const [a, b, c] = d === 'gamepad' ? ['L', 'A', 'B'] : ['\u2191\u2193', 'Enter', 'Esc']; if ($('hintGo').textContent !== b) { $('hintMove').textContent = a; $('hintGo').textContent = b; $('hintBack').textContent = c; }
    $('hintOut').hidden = !this.open && !played; $('menu').classList.toggle('touch', d === 'touch');
  }
}
