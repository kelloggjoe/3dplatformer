import type { Device } from '../input';

const $ = (id: string) => document.getElementById(id)!;
/** The list down the left, and whatever it opens on the right. Works the same from mouse, keys, stick or finger. */
export class Menu {
  /** Called as a pane opens, so it can be filled in. */
  onOpen: (pane: string) => void = () => {};
  onMove: () => void = () => {};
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
      if (go) { e.preventDefault(); this.move(go); } else if (e.code === 'ArrowLeft' && this.open) this.back(); else if (e.code === 'ArrowRight' && !this.open) this.confirm();
    });
  }
  get open() { return !this.pane.hidden; }
  private mark(b: Element) { if (b.classList.contains('sel')) return; for (const o of this.list.children) o.classList.toggle('sel', o === b); this.onMove(); }
  /** Whatever can be landed on right now, in order. */
  private stops() { return [...(this.open ? this.pane : this.list).querySelectorAll<HTMLElement>('button, input')].filter((b) => b.offsetParent && !(b as HTMLButtonElement).disabled); }
  move(d: number) {
    const all = this.stops(), i = all.indexOf(document.activeElement as HTMLElement);
    if (this.open && all.length < 2) { this.pane.scrollBy({ top: d * 130, behavior: 'smooth' }); return; }
    const b = all[i < 0 ? 0 : (i + d + all.length) % all.length]; b?.focus({ preventScroll: true }); if (this.open) b?.scrollIntoView({ block: 'nearest' });
  }
  confirm() { const b = document.activeElement as HTMLElement; if (b && this.stops().includes(b)) b.click(); else this.reset(); }
  show(id: string, from: HTMLElement) {
    this.from = from; this.mark(from); this.pane.hidden = false; for (const s of this.pane.querySelectorAll('section')) s.hidden = s.id !== id;
    this.pane.scrollTop = 0; this.onOpen(id); (this.stops()[1] ?? $('paneBack')).focus({ preventScroll: true });
  }
  /** Close whatever's open. False if there was nothing to close. */
  back() { if (!this.open) return false; this.pane.hidden = true; this.from?.focus({ preventScroll: true }); return true; }
  reset() { this.pane.hidden = true; const b = $('play'); this.mark(b); b.focus({ preventScroll: true }); }
  hints(d: Device) { const [a, b] = d === 'gamepad' ? ['L', 'A'] : ['\u2191\u2193', 'Enter']; if ($('hintGo').textContent !== b) { $('hintMove').textContent = a; $('hintGo').textContent = b; } }
}
