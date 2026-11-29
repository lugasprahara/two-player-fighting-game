// All sound is synthesized with WebAudio — short oscillator and noise envelopes, no audio files.
// A punch is a filtered noise burst over a low sine thump, a block is a bright metallic tick, the
// Gale Crescent hums as it flies and the Ember Rush roars with rising noise. The context is only
// created (and resumed) after a real user gesture, as browsers require; before that, or where
// WebAudio is missing, every method is a quiet no-op.

export class SoundBank {
  constructor() {
    this.context = null;
    this.master = null;
  }

  /** Create or resume the context. Call from any key or pointer handler. */
  unlock() {
    try {
      if (this.context === null) {
        const AudioCtor = window.AudioContext ?? window.webkitAudioContext;
        if (AudioCtor === undefined) return;
        this.context = new AudioCtor();
        this.master = this.context.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.context.destination);
      }
      if (this.context.state === 'suspended') void this.context.resume();
    } catch {
      this.context = null; // sound is decoration; never let it break the game
    }
  }

  tone({ frequency, endFrequency = null, type = 'sine', duration = 0.12, volume = 0.4, delay = 0 }) {
    if (this.context === null) return;
    const t0 = this.context.currentTime + delay;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, t0);
    if (endFrequency !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), t0 + duration);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  noise({ duration = 0.1, volume = 0.4, filterFrequency = 1200, endFrequency = null, type = 'bandpass', delay = 0 }) {
    if (this.context === null) return;
    const t0 = this.context.currentTime + delay;
    const length = Math.max(1, Math.floor(this.context.sampleRate * duration));
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(filterFrequency, t0);
    if (endFrequency !== null) filter.frequency.exponentialRampToValueAtTime(Math.max(30, endFrequency), t0 + duration);
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(t0);
  }

  swing() {
    this.noise({ duration: 0.09, volume: 0.16, filterFrequency: 900, endFrequency: 2400 });
  }

  swingHeavy() {
    this.noise({ duration: 0.16, volume: 0.22, filterFrequency: 500, endFrequency: 2200 });
  }

  hitLight() {
    this.tone({ frequency: 180, endFrequency: 55, duration: 0.09, volume: 0.5 });
    this.noise({ duration: 0.05, volume: 0.35, filterFrequency: 2600 });
  }

  hitHeavy() {
    this.tone({ frequency: 140, endFrequency: 38, duration: 0.18, volume: 0.7 });
    this.noise({ duration: 0.11, volume: 0.5, filterFrequency: 1500, endFrequency: 300 });
  }

  blocked() {
    this.tone({ frequency: 2400, endFrequency: 1500, type: 'square', duration: 0.05, volume: 0.12 });
    this.tone({ frequency: 320, endFrequency: 140, duration: 0.06, volume: 0.25 });
  }

  jump() {
    this.tone({ frequency: 300, endFrequency: 620, duration: 0.1, volume: 0.12 });
  }

  castSpecial() {
    this.tone({ frequency: 240, endFrequency: 980, type: 'sawtooth', duration: 0.22, volume: 0.2 });
    this.noise({ duration: 0.22, volume: 0.18, filterFrequency: 700, endFrequency: 3400 });
  }

  projectileHum() {
    this.tone({ frequency: 880, endFrequency: 660, type: 'triangle', duration: 0.16, volume: 0.1 });
  }

  bell() {
    this.tone({ frequency: 1560, duration: 0.5, volume: 0.3 });
    this.tone({ frequency: 2090, duration: 0.4, volume: 0.18, delay: 0.01 });
  }

  koBoom() {
    this.tone({ frequency: 120, endFrequency: 28, duration: 0.6, volume: 0.85 });
    this.noise({ duration: 0.45, volume: 0.5, filterFrequency: 900, endFrequency: 120, type: 'lowpass' });
    this.tone({ frequency: 1560, duration: 0.3, volume: 0.2, delay: 0.05 });
  }

  uiConfirm() {
    this.tone({ frequency: 660, duration: 0.07, volume: 0.2 });
    this.tone({ frequency: 990, duration: 0.1, volume: 0.2, delay: 0.06 });
  }
}
