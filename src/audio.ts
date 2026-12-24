import begin from './sfx/begin.mp3?inline';
import boost from './sfx/boost.mp3?inline';
import bossHit from './sfx/boss-hit.mp3?inline';
import bossStun from './sfx/boss-stun.mp3?inline';
import charge from './sfx/charge.mp3?inline';
import horn from './sfx/horn.mp3?inline';
import hurt from './sfx/hurt.mp3?inline';
import lose from './sfx/lose.mp3?inline';
import screech from './sfx/screech.mp3?inline';
import wind from './sfx/wind.mp3?inline';
import windup from './sfx/windup.mp3?inline';

const TAPES: Record<string, string> = { begin, boost, bossHit, bossStun, charge, horn, hurt, lose, screech, wind, windup };

/** Small synthesised sounds, and a shelf of recorded ones for the bosses. Feedback only: every one confirms something the player just did. */
export class Sound {
  volume = 0.5;
  ctx: AudioContext | null = null;
  private out!: GainNode;
  private noiseBuf!: AudioBuffer;
  /** Unpacked once, and where in each the sound starts: compression leaves a little silence in front. */
  private tapes = new Map<string, { buf: AudioBuffer; from: number }>();

  unlock() {
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext({ latencyHint: 'interactive' });
        this.out = this.ctx.createGain();
        const comp = this.ctx.createDynamicsCompressor();
        this.out.connect(comp).connect(this.ctx.destination);
        this.noiseBuf = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        for (const n in TAPES) void this.load(n, this.ctx);
      }
      void this.ctx.resume();
    } catch { this.ctx = null; }
  }

  /** Nobody's looking, so nobody's listening. */
  rest(on: boolean) { if (this.ctx) void (on ? this.ctx.suspend() : this.ctx.resume()); }

  private async load(name: string, c: AudioContext) {
    const raw = atob(TAPES[name].split(',')[1]), data = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) data[i] = raw.charCodeAt(i);
    try { const buf = await c.decodeAudioData(data.buffer), d = buf.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < 0.004) i++; this.tapes.set(name, { buf, from: Math.min(0.08, i / buf.sampleRate) }); } catch { /* Then it's a quiet boss. */ }
  }
  private sample(name: string, gain = 0.62) {
    const c = this.ctx, tape = this.tapes.get(name); if (!c || !tape || this.volume === 0) return;
    this.out.gain.value = this.volume; const s = c.createBufferSource(), g = c.createGain(); s.buffer = tape.buf; g.gain.value = gain; s.connect(g).connect(this.out); s.start(0, tape.from);
  }

  private tone(f0: number, f1: number, dur: number, gain: number, type: OscillatorType = 'triangle', delay = 0) {
    const c = this.ctx;
    if (!c || this.volume === 0) return;
    this.out.gain.value = this.volume;
    const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out);
    o.start(t); o.stop(t + dur + 0.02);
  }

  private noise(f0: number, f1: number, dur: number, gain: number, q = 0.8, delay = 0) {
    const c = this.ctx;
    if (!c || this.volume === 0) return;
    this.out.gain.value = this.volume;
    const t = c.currentTime + delay, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf;
    b.type = 'bandpass'; b.Q.value = q;
    b.frequency.setValueAtTime(f0, t);
    b.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(b).connect(g).connect(this.out);
    s.start(t, Math.random() * 0.7, dur + 0.02);
  }

  play(type: string, move = '', power = 1) {
    switch (type) {
      case 'jump': {
        const f = { 'Double jump': 380, 'Triple jump': 470, 'Backflip': 420, 'Side flip': 420, 'Wall jump': 360, 'Pound jump': 300, 'Long jump': 280, 'Wall kick': 380 }[move] ?? 310;
        this.tone(f, f * 1.9, 0.17, 0.22);
        if (move === 'Triple jump') this.tone(f * 1.5, f * 2.6, 0.22, 0.13, 'triangle', 0.07);
        if (move === 'Wall jump') this.noise(1400, 500, 0.07, 0.35);
        if (move === 'Long jump') this.noise(500, 1800, 0.25, 0.16);
        break;
      }
      case 'lasso': this.noise(700, 3200, 0.13, 0.3, 1.5); this.tone(880, 1320, 0.12, 0.16, 'triangle', 0.06); break;
      case 'glide': this.noise(300, 1100, 0.2, 0.45, 0.6); break;
      case 'grind': this.noise(3200, 2200, 0.12, 0.35, 4); this.tone(980, 720, 0.1, 0.1, 'square'); break;
      case 'scrape': this.noise(2300 + power * 1500, 2000 + power * 1300, 0.12, 0.1 + power * 0.06, 5); break;
      case 'land': this.noise(420, 110, 0.09 + power * 0.07, 0.25 + power * 0.6); this.tone(130, 55, 0.1, 0.12 + power * 0.25, 'sine'); break;
      case 'menu': this.tone(620, 760, 0.045, 0.09, 'triangle'); this.noise(2400, 1600, 0.03, 0.06); break;
      case 'step': this.noise(520 + Math.random() * 180, 220, 0.035, 0.1); break;
      case 'skid': this.noise(2100, 900, 0.2, 0.2, 2); break;
      case 'slide': this.noise(700, 1500, 0.22, 0.14); break;
      case 'dive': this.noise(500, 2400, 0.26, 0.24); this.tone(440, 220, 0.16, 0.1); break;
      case 'pound': this.tone(260, 620, 0.17, 0.16); break;
      case 'poundLand': this.tone(150, 32, 0.32, 0.8, 'sine'); this.noise(600, 70, 0.26, 0.9); break;
      case 'wallTouch': this.noise(1200, 600, 0.06, 0.18); break;
      case 'ledge': this.tone(240, 300, 0.05, 0.2, 'square'); this.noise(900, 400, 0.05, 0.25); break;
      case 'mantle': this.noise(400, 900, 0.12, 0.12); break;
      case 'spring': this.tone(170, 760, 0.32, 0.32); this.tone(340, 1100, 0.26, 0.1, 'sine', 0.02); break;
      case 'wallrun': this.noise(900, 1700, 0.16, 0.3, 1.5); this.tone(260, 420, 0.12, 0.14); break;
      case 'roll': this.noise(260 * power, 700 * power, 0.18, 0.4, 0.9); if (power > 1) this.tone(180, 420, 0.1, 0.14); break;
      case 'rumble': this.noise(140 + power * 260, 110 + power * 200, 0.13, 0.12 + power * 0.2, 1.2); break;
      case 'bonk': this.tone(210, 70, 0.14, 0.25 + power * 0.3, 'sine'); this.noise(800, 250, 0.09, 0.4); break;
      case 'bounce': { const f = 330 * 2 ** (Math.min(9, power - 1) / 7); this.tone(f, f * 2.1, 0.16, 0.3); this.tone(f * 1.5, f * 3, 0.14, 0.12, 'triangle', 0.03); this.noise(1800, 600, 0.06, 0.25); break; }
      case 'fling': this.tone(150, 900, 0.5, 0.25, 'triangle'); this.noise(300, 3000, 0.5, 0.35, 0.7); break;
      case 'zap': this.tone(1400, 90, 0.28, 0.3, 'square'); this.noise(4200, 500, 0.24, 0.5, 2); break;
      case 'respawn': this.tone(520, 260, 0.2, 0.12); break;
      case 'start': this.tone(660, 660, 0.12, 0.2); this.tone(990, 990, 0.2, 0.2, 'triangle', 0.09); break;
      case 'gate': { const f = 520 * 2 ** (power * 0.9); this.tone(f, f, 0.12, 0.2); this.tone(f * 1.5, f * 1.5, 0.18, 0.14, 'triangle', 0.06); break; }
      case 'hat': {
        // A scoop up to it, a gallop, and home: brass on top, bass under, a shimmer to finish.
        this.tone(330, 660, 0.12, 0.18, 'triangle');
        const lead: [number, number, number][] = [[523, 0.16, 0.13], [523, 0.31, 0.09], [523, 0.41, 0.09], [698, 0.52, 0.2], [880, 0.74, 0.2], [784, 0.96, 0.12], [880, 1.08, 0.12], [1047, 1.2, 0.8]];
        for (const [f, at, len] of lead) { this.tone(f, f, len + 0.08, 0.2, 'triangle', at); this.tone(f * 1.003, f, len, 0.06, 'sawtooth', at); this.tone(f * 0.75, f * 0.75, len, 0.09, 'triangle', at); }
        for (const [f, at] of [[131, 0.16], [175, 0.52], [175, 0.74], [196, 0.96], [131, 1.2], [262, 1.2]]) this.tone(f, f * 0.99, 0.28, 0.24, 'triangle', at);
        for (const f of [523, 659, 784]) this.tone(f, f, 0.9, 0.07, 'triangle', 1.2);
        for (let i = 0; i < 6; i++) this.tone(2093 * [1, 1.26, 1.5, 2, 1.5, 2][i], 2093 * [1, 1.26, 1.5, 2, 1.5, 2][i], 0.3, 0.04, 'sine', 1.24 + i * 0.07);
        break;
      }
      case 'rush': this.noise(700 + power * 900, 420, 0.3, 0.16 + power * 0.22, 0.6); break;
      case 'patch': [440, 554, 659, 880, 1109, 1319].forEach((f, i) => this.tone(f, f, 0.4, 0.17, 'triangle', i * 0.09)); break;
      case 'gear': case 'win': [392, 523, 659, 784, 1047].forEach((f, i) => { this.tone(f, f, 0.5, 0.2, 'triangle', i * 0.11); this.tone(f / 2, f / 2, 0.5, 0.12, 'sine', i * 0.11); }); break;
      // A bolt the size of a horse, then half a hillside being dragged over gravel.
      case 'clunk': this.tone(95, 38, 0.3, 0.8, 'sine'); this.tone(420, 180, 0.07, 0.2, 'square'); this.noise(900, 120, 0.16, 0.8); this.noise(3200, 1500, 0.05, 0.3, 3); break;
      case 'grindOpen': this.tone(46, 62, 2.4, 0.5, 'sawtooth'); this.tone(69, 58, 2.4, 0.3, 'triangle'); this.noise(260, 420, 2.4, 0.7, 0.8); for (let i = 0; i < 12; i++) { this.noise(700 + (i % 3) * 260, 300, 0.09, 0.32, 1.6, i * 0.2); this.tone(120 + (i % 2) * 22, 70, 0.1, 0.24, 'triangle', i * 0.2); } break;
      case 'reveal': case 'open': [523, 784, 1047].forEach((f, i) => this.tone(f, f * 1.01, 0.4, 0.18, 'triangle', i * 0.12)); break;
      case 'star': { const f = 660 * 2 ** (power / 7); this.tone(f, f, 0.2, 0.2); this.tone(f * 2, f * 2, 0.24, 0.1, 'sine', 0.05); break; }
      case 'bell': this.tone(1175, 1165, 0.9, 0.24, 'sine'); this.tone(2790, 2760, 0.5, 0.08, 'sine'); this.noise(900, 200, 0.12, 0.5); break;
      case 'tick': this.tone(990, 990, 0.09, 0.2, 'square'); break;
      case 'clock': this.tone(power > 0.5 ? 880 : 1245, 860, 0.05, 0.1, 'square'); break;
      case 'warn': this.tone(300, 200, 0.3, 0.22, 'square'); break;
      case 'pop': this.tone(180, 420, 0.09, 0.2, 'square'); this.noise(1400, 500, 0.1, 0.3); break;
      case 'strain': this.noise(2600, 1500, 0.07, 0.28); this.tone(90, 120, 0.08, 0.2, 'sawtooth'); break;
      case 'splash': this.noise(900, 260, 0.45, 0.8 * power, 0.5); this.noise(3200, 1200, 0.3, 0.35 * power, 0.7); this.tone(190, 70, 0.2, 0.3 * power, 'sine'); break;
      // Four bells you could hum: each a clear note with a brassy partial over it.
      case 'note': { const f = [294, 370, 440, 587][power] ?? 294; this.tone(f, f, 0.9, 0.4, 'triangle'); this.tone(f * 2.76, f * 2.74, 0.35, 0.12, 'sine'); break; }
      case 'smash': this.tone(160, 50, 0.25, 0.4, 'square'); this.noise(1200, 160, 0.35, 0.8); break;
      case 'boom': this.tone(120, 24, 0.8, 1, 'sine'); this.noise(900, 50, 0.7, 1.4, 0.4); break;
      // Recorded: the bosses, and what they do to you.
      case 'begin': case 'windup': case 'horn': case 'boost': case 'charge': case 'hurt': case 'lose': case 'screech': case 'wind': case 'bossHit': case 'bossStun': case 'crumble': this.sample(type === 'crumble' ? 'bossStun' : type); break;
      // Forty dry peas in a tin, and a boiler letting go.
      case 'rattle': for (let i = 0; i < 16; i++) this.noise(5200 + (i % 2) * 1500, 4200, 0.035, 0.1 + 0.32 * Math.sin((i / 15) * Math.PI), 3, i * 0.052); break;
      case 'hiss': this.noise(6200, 2600, 0.55, 0.55, 0.9); this.noise(2400, 900, 0.4, 0.3, 0.7, 0.05); this.tone(70, 44, 0.5, 0.3, 'sawtooth'); break;
      case 'ship': this.noise(120, 460, 4.8, 0.9, 0.5); this.noise(300, 90, 2, 0.8, 0.5, 4.6); this.tone(38, 74, 5.6, 0.5, 'sawtooth'); this.tone(57, 111, 5.6, 0.25, 'triangle'); break;
      case 'board': this.tone(392, 392, 0.14, 0.16, 'triangle'); this.tone(523, 523, 0.14, 0.16, 'triangle', 0.13); this.tone(784, 784, 0.4, 0.18, 'triangle', 0.26); this.noise(500, 180, 0.9, 0.35, 0.8, 0.1); break;
      case 'poof': this.noise(1400, 200, 0.5, 0.7); break;
      case 'leave': this.tone(262, 784, 1.4, 0.25, 'triangle'); break;
      // ── People ──
      case 'jingle': for (let i = 0; i < 4; i++) { const f = 3100 + Math.random() * 1900; this.tone(f, f * 0.995, 0.13, 0.055 * power, 'sine', i * 0.045); this.tone(f * 1.47, f * 1.46, 0.08, 0.03 * power, 'sine', i * 0.045); } this.noise(7200, 6000, 0.12, 0.07 * power, 3); break;
      case 'mumble': { const f = (power > 1 ? 330 : 165) * (0.85 + Math.random() * 0.45); this.tone(f, f * (0.75 + Math.random() * 0.5), 0.075, 0.1, 'square'); break; }
      case 'moo': { const f = 98 * (0.9 + Math.random() * 0.25); this.tone(f, f * 0.86, 0.13, 0.2, 'sawtooth'); break; }
      case 'talk': this.tone(520, 780, 0.09, 0.16); break;
      case 'pinned': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, f, 0.34, 0.18, 'triangle', i * 0.08)); for (let i = 0; i < 8; i++) { const f = 3300 + Math.random() * 1700; this.tone(f, f, 0.14, 0.05, 'sine', i * 0.07); } break;
      // ── The band. Power is the pitch ──
      case 'bass': this.tone(power, power * 0.99, 0.2, 0.2, 'triangle'); break;
      case 'chord': this.tone(power, power, 0.09, 0.05, 'triangle'); break;
      case 'key': this.tone(power, power, 0.17, 0.1, 'triangle'); this.tone(power * 2.01, power * 2, 0.09, 0.035, 'square'); break;
      case 'reed': this.tone(power, power * 1.005, 0.2, 0.05, 'sawtooth'); this.tone(power * 1.008, power, 0.2, 0.04, 'square'); break;
      // ── Slapstick ──
      case 'clink': this.tone(2350, 2320, 0.22, 0.13, 'sine'); this.tone(3720, 3700, 0.15, 0.07, 'sine'); this.noise(2600, 1200, 0.03, 0.2); break;
      case 'glug': this.tone(190, 420, 0.11, 0.3, 'sine'); this.tone(150, 300, 0.09, 0.2, 'sine', 0.11); break;
      case 'hic': this.tone(420, 980, 0.07, 0.24, 'triangle'); break;
      case 'whip': this.noise(700, 3400, 0.16, 0.4, 1.4); break;
      case 'squeak': this.tone(900, 1500, 0.09, 0.09, 'sine'); this.tone(1500, 1050, 0.08, 0.08, 'sine', 0.1); break;
      case 'scratch': this.noise(700, 3600, 0.16, 0.9, 5); this.noise(3400, 500, 0.24, 0.9, 5, 0.15); break;
      case 'gasp': this.noise(600, 2100, 0.32, 0.5, 2.2); this.tone(330, 560, 0.26, 0.07, 'sawtooth'); break;
      case 'snort': this.noise(380, 130, 0.3, 0.9, 1.1); this.tone(105, 62, 0.28, 0.3, 'sawtooth'); break;
      case 'thunk': this.tone(180, 70, 0.12, 0.45, 'sine'); this.noise(600, 200, 0.07, 0.4); break;
      case 'boing': this.tone(140, 620, 0.12, 0.3); for (let i = 0; i < 4; i++) this.tone(520 - i * 60, 300 - i * 30, 0.1, 0.2 - i * 0.04, 'triangle', 0.12 + i * 0.09); break;
      case 'yell': this.tone(620, 880, 0.16, 0.18, 'sawtooth'); this.tone(880, 260, 0.75, 0.2, 'sawtooth', 0.15); this.tone(1320, 420, 0.7, 0.07, 'square', 0.16); break;
      case 'slurp': for (let i = 0; i < 6; i++) this.noise(500 + i * 260, 800 + i * 330, 0.12, 0.4, 4, i * 0.1); this.tone(200, 900, 0.62, 0.08, 'sine'); break;
      case 'splat': this.noise(500, 120, 0.2, 0.9 * power, 0.7); this.tone(260, 80, 0.14, 0.25 * power, 'sine'); break;
      case 'clack': this.noise(260, 120, 0.08, 0.5 * power, 1.4); this.tone(74, 60, 0.12, 0.22 * power, 'sine'); break;
      case 'flip': this.noise(3000, 1500, 0.05, 0.3, 1.6); break;
      case 'flutter': for (let i = 0; i < 9; i++) this.noise(2400 - i * 120, 1500, 0.04, 0.16, 2, i * 0.11); break;
      case 'laugh': for (let i = 0; i < 6; i++) this.tone(520 - i * 34, 330 - i * 26, 0.12, 0.24, 'sawtooth', i * 0.15); break;
      case 'finish': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.32, 0.22, 'triangle', i * 0.09)); break;
    }
  }
}
