/** Small synthesised sounds. Feedback only: every one confirms something the player just did. */
export class Sound {
  volume = 0.5;
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private noiseBuf!: AudioBuffer;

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
      }
      void this.ctx.resume();
    } catch { this.ctx = null; }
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

  private noise(f0: number, f1: number, dur: number, gain: number, q = 0.8) {
    const c = this.ctx;
    if (!c || this.volume === 0) return;
    this.out.gain.value = this.volume;
    const t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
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
        const f = { 'Double jump': 380, 'Triple jump': 470, 'Backflip': 420, 'Side flip': 420, 'Wall jump': 360, 'Pound jump': 300, 'Long jump': 280, 'Wall kick': 380, 'Roll jump': 260 }[move] ?? 310;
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
      case 'roll': this.noise(260, 700, 0.18, 0.4, 0.9); break;
      case 'rumble': this.noise(140 + power * 260, 110 + power * 200, 0.13, 0.12 + power * 0.2, 1.2); break;
      case 'bonk': this.tone(210, 70, 0.14, 0.25 + power * 0.3, 'sine'); this.noise(800, 250, 0.09, 0.4); break;
      case 'bounce': { const f = 330 * 2 ** (Math.min(9, power - 1) / 7); this.tone(f, f * 2.1, 0.16, 0.3); this.tone(f * 1.5, f * 3, 0.14, 0.12, 'triangle', 0.03); this.noise(1800, 600, 0.06, 0.25); break; }
      case 'fling': this.tone(150, 900, 0.5, 0.25, 'triangle'); this.noise(300, 3000, 0.5, 0.35, 0.7); break;
      case 'gravity': this.tone(power ? 180 : 320, power ? 320 : 180, 0.35, 0.16, 'sine'); break;
      case 'zap': this.tone(1400, 90, 0.28, 0.3, 'square'); this.noise(4200, 500, 0.24, 0.5, 2); break;
      case 'respawn': this.tone(520, 260, 0.2, 0.12); break;
      case 'start': this.tone(660, 660, 0.12, 0.2); this.tone(990, 990, 0.2, 0.2, 'triangle', 0.09); break;
      case 'gate': { const f = 520 * 2 ** (power * 0.9); this.tone(f, f, 0.12, 0.2); this.tone(f * 1.5, f * 1.5, 0.18, 0.14, 'triangle', 0.06); break; }
      case 'finish': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.32, 0.22, 'triangle', i * 0.09)); break;
    }
  }
}
