/** How much gets drawn, and how to settle on it. No DOM or renderer in here, so it can be tested. */
export interface Quality { /** Most pixels drawn; the picture is stretched to fit. */ pixels: number; /** Shadow map size. */ shadow: number; /** Shadows redrawn once every so many frames. */ every: number; /** How far off small scenery is still drawn. */ far: number; /** Film grain over the top, which makes the browser blend the whole page again. */ grain: boolean }
export const LEVELS: Quality[] = [
  { pixels: Infinity, shadow: 2048, every: 1, far: 1, grain: true },
  { pixels: 2.1e6, shadow: 2048, every: 2, far: 1, grain: true },
  { pixels: 1.2e6, shadow: 1024, every: 2, far: 0.8, grain: false },
  { pixels: 0.7e6, shadow: 1024, every: 3, far: 0.6, grain: false },
  { pixels: 0.42e6, shadow: 1024, every: 4, far: 0.45, grain: false },
  // Only Automatic comes down this far: a browser drawing without a graphics card.
  { pixels: 0.2e6, shadow: 512, every: 6, far: 0.35, grain: false },
];
export const CHOICES = [['auto', 'Automatic'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']] as const;
export type Choice = (typeof CHOICES)[number][0];
export const FIXED: Record<Exclude<Choice, 'auto'>, number> = { high: 0, medium: 2, low: 4 };
const START = 1, LAST = LEVELS.length - 1;

export const sharpness = (q: Quality, w: number, h: number, dpr: number) => Math.min(dpr, 2, Math.sqrt(q.pixels / Math.max(1, w * h)));

/** Times the frames, and steps down when they run late. If nothing it does helps, drawing wasn't the trouble, and it puts the picture back. */
export class Pace {
  level: number;
  private times: number[] = []; private sum = 0; private wait = 1.5; private first = 0; private done = false;
  /** Starts a step better than where it ended up last time, in case that was just a bad day. */
  constructor(last = START) { this.level = Math.min(LAST, Math.max(START, Math.round(last) - 1 || START)); }
  /** A new place is still loading, so its first frames say nothing. */
  hold(s = 1.5) { this.wait = Math.max(this.wait, s); this.times = []; this.sum = 0; }
  /** Seconds since the last frame. True when the level has changed. */
  feed(s: number) {
    if (this.done || s <= 0 || s > 1.5) return false;
    if (this.wait > 0) { this.wait -= s; return false; }
    this.times.push(s); this.sum += s; if (this.times.length < 45 && (this.sum < 1.2 || this.times.length < 6)) return false;
    // The odd hitch doesn't count.
    const t = this.times.sort((a, b) => a - b), n = Math.ceil(t.length * 0.9), mean = t.slice(0, n).reduce((a, b) => a + b, 0) / n; this.times = []; this.sum = 0;
    if (mean <= 1 / 50) return false;
    if (this.level === LAST) { this.done = true; if (!this.first || mean < this.first * 0.9) return false; this.level = START; return true; }
    this.first ||= mean; this.level = Math.min(LAST, this.level + (mean > 1 / 12 ? 3 : mean > 1 / 28 ? 2 : 1)); this.hold(0.6); return true;
  }
}
