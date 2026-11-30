// All sound is synthesised with WebAudio — no audio files, no network.
// Every call is safe before the first user gesture (the context is created
// lazily and calls are skipped while it is suspended, as in a screenshot).
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  /** Create the context. Call from a user gesture; harmless otherwise. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  get ready() {
    return !!this.ctx && this.ctx.state === 'running' && !this.muted;
  }

  /** A short oscillator blip that slides from `from` Hz to `to` Hz. */
  tone(from, to, seconds, type, volume, delay = 0) {
    if (!this.ready) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, from), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  /** Filtered noise burst (whooshes, impacts). */
  noise(seconds, volume, filterHz, delay = 0) {
    if (!this.ready) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterHz;
    filter.Q.value = 0.9;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  swing() { this.noise(0.12, 0.25, 1800); }
  punch() { this.tone(180, 55, 0.14, 'sine', 0.7); this.noise(0.08, 0.5, 900); }
  kick() { this.tone(140, 40, 0.2, 'sine', 0.8); this.noise(0.14, 0.45, 500); }
  block() { this.tone(880, 620, 0.09, 'square', 0.16); this.noise(0.05, 0.2, 3200); }
  cast() { this.tone(320, 980, 0.28, 'sawtooth', 0.16); this.noise(0.2, 0.2, 2400); }
  clash() { this.tone(1200, 300, 0.18, 'square', 0.22); this.noise(0.16, 0.5, 2600); }
  jump() { this.tone(240, 420, 0.12, 'sine', 0.14); }
  land() { this.noise(0.07, 0.3, 300); }
  ko() {
    this.tone(90, 28, 0.7, 'sine', 0.9);
    this.noise(0.5, 0.6, 220);
    this.tone(520, 780, 0.22, 'triangle', 0.2, 0.05);
  }
  bell() { this.tone(1240, 1180, 0.5, 'sine', 0.35); this.tone(1860, 1800, 0.4, 'sine', 0.18, 0.02); }
  win() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, f, 0.28, 'triangle', 0.25, i * 0.13));
  }

  /** A quiet pentatonic pluck loop for the title screen; stops on fight start. */
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const scale = [220, 261.63, 293.66, 329.63, 392, 440];
    this.musicTimer = window.setInterval(() => {
      if (!this.ready) return;
      this.musicStep += 1;
      if (this.musicStep % 2 === 0) {
        const f = scale[(this.musicStep / 2) % scale.length | 0];
        this.tone(f, f * 0.995, 0.9, 'triangle', 0.07);
      }
      if (this.musicStep % 8 === 0) this.tone(110, 110, 1.6, 'sine', 0.09);
    }, 420);
  }

  stopMusic() {
    if (this.musicTimer) { window.clearInterval(this.musicTimer); this.musicTimer = null; }
  }
}
