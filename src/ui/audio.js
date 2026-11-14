/** Efeitos sonoros sintetizados (sem arquivos externos). */
export class AudioFX {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  ensure() {
    if (!this.enabled) return null;
    try {
      if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    } catch {
      this.enabled = false;
      return null;
    }
  }

  tone(freq, duration = 0.08, type = 'sine', gain = 0.035, delay = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, ctx.currentTime + delay);
    g.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + delay + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + duration);
    osc.connect(g).connect(ctx.destination);
    osc.start(ctx.currentTime + delay);
    osc.stop(ctx.currentTime + delay + duration + 0.02);
  }

  click() { this.tone(520, 0.05, 'triangle', 0.02); }
  ok() { this.tone(660, 0.09, 'sine', 0.03); this.tone(880, 0.12, 'sine', 0.025, 0.07); }
  error() { this.tone(160, 0.16, 'sawtooth', 0.03); this.tone(120, 0.2, 'sawtooth', 0.02, 0.08); }
  step() { this.tone(440, 0.1, 'sine', 0.025); this.tone(660, 0.14, 'sine', 0.02, 0.09); }
  finish() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, 'sine', 0.03, i * 0.11));
  }
}
