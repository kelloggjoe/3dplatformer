import carrionCall from './music/carrion-call.mp3?inline';
import diamondback from './music/diamondback.mp3?inline';
import houseEdge from './music/house-edge.mp3?inline';
import longhornLaw from './music/longhorn-law.mp3?inline';
import platformSeven from './music/platform-seven.mp3?inline';
import ringsAtNoon from './music/rings-at-noon.mp3?inline';
import rushHourRiot from './music/rush-hour-riot.mp3?inline';
import starboardBlue from './music/starboard-blue.mp3?inline';

/** For each hub, its own theme and its boss's. */
const SONGS = [[ringsAtNoon, longhornLaw], [platformSeven, rushHourRiot], [houseEdge, carrionCall], [starboardBlue, diamondback]];
/** Every file is one minute that loops, with a little of its own end before it and its own start after, so a decoder's padding never lands on the join. */
const LEAD = 0.5, FROM = 0.6, MINUTE = 60;

interface Track { out: GainNode; src: AudioBufferSourceNode | null; buf: AudioBuffer | null; level: number }
export interface Mood { hub: number; boss: boolean; /** 0..1, how loud. */ level: number; /** Heard through a wall, as when the game is paused. */ far: boolean }

/** The soundtrack. The hub's theme plays until its boss wants the floor. */
export class Music {
  volume = 0.5;
  private hub = -1;
  private bus!: GainNode;
  private wall!: BiquadFilterNode;
  private tracks: Track[] = [];
  /** What's on, for tests: 0 the hub's theme, 1 the boss's, and how loud each is. */
  get playing() { return this.tracks.map((t) => (t.src ? t.level : 0)); }
  get song() { return this.hub; }

  update(dt: number, ctx: AudioContext | null, m: Mood) {
    if (!ctx || ctx.state !== 'running') return;
    if (!this.bus) { this.bus = ctx.createGain(); this.bus.gain.value = 0; this.wall = ctx.createBiquadFilter(); this.wall.type = 'lowpass'; this.wall.frequency.value = 18000; this.bus.connect(this.wall).connect(ctx.destination); }
    if (m.hub !== this.hub) this.load(ctx, m.hub);
    const now = ctx.currentTime;
    // About as loud as the effects at the middle of the slider, and never past full.
    this.bus.gain.setTargetAtTime(this.volume ** 1.4 * m.level, now, m.level < 0.5 ? 0.12 : 0.45);
    this.wall.frequency.setTargetAtTime(m.far ? 650 : 18000, now, 0.12);
    this.tracks.forEach((t, i) => {
      const want = m.boss === (i === 1) ? 1 : 0;
      // A boss gets its theme from the top. The hub's picks up where it left off.
      if (want && t.buf && !t.src) this.start(ctx, t);
      t.level += Math.max(-dt / 0.9, Math.min(dt / (i ? 0.12 : 1.4), want - t.level));
      t.out.gain.setTargetAtTime(t.level, now, 0.03);
      if (i && !want && t.level <= 0 && t.src) { t.src.stop(); t.src = null; }
    });
  }

  private start(ctx: AudioContext, t: Track) {
    const s = (t.src = ctx.createBufferSource()); s.buffer = t.buf; s.loop = true; s.loopStart = FROM; s.loopEnd = FROM + MINUTE;
    s.connect(t.out); s.start(0, LEAD + 0.03);
  }

  private load(ctx: AudioContext, hub: number) {
    for (const t of this.tracks) { const { src, out } = t, now = ctx.currentTime; out.gain.setTargetAtTime(0, now, 0.2); src?.stop(now + 1.2); setTimeout(() => out.disconnect(), 1500); }
    this.hub = hub;
    this.tracks = SONGS[hub].map((uri) => {
      const t: Track = { out: ctx.createGain(), src: null, buf: null, level: 0 }; t.out.gain.value = 0; t.out.connect(this.bus);
      const text = atob(uri.slice(uri.indexOf(',') + 1)), bytes = new Uint8Array(text.length); for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
      ctx.decodeAudioData(bytes.buffer).then((b) => { t.buf = b; }).catch(() => {});
      return t;
    });
  }
}
