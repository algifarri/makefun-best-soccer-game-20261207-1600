// Solstice Strikers — every sound is synthesized with WebAudio: no audio
// files, no network. A whistle, a kick thump, a rising crowd cheer, a click
// and a short goal jingle, all original.
export class SoundBank {
  constructor() {
    this.context = null;
    this.muted = false;
    this.cheerGain = null;
    this.cheerSource = null;
  }

  /** Create the audio context on the first user gesture. */
  ensure() {
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume();
      return;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    this.context = new Ctor();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.stopCheer();
    return this.muted;
  }

  tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!this.context || this.muted) return;
    const t0 = this.context.currentTime + when;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.context.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, vol, filterFreq, when = 0) {
    if (!this.context || this.muted) return;
    const t0 = this.context.currentTime + when;
    const len = Math.max(1, Math.floor(this.context.sampleRate * dur));
    const buffer = this.context.createBuffer(1, len, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.context.createBufferSource();
    src.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.7;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.context.destination);
    src.start(t0);
  }

  /** A boot thump when a foot meets the ball. */
  kick(power = 1) {
    this.tone(150, 0.09, 'sine', 0.5 * power, 0, 55);
    this.noise(0.06, 0.25 * power, 900);
  }

  /** A short pass tick. */
  pass() {
    this.tone(340, 0.07, 'triangle', 0.3, 0, 210);
  }

  /** The referee's whistle: one blast, or two for full time. */
  whistle(blasts = 1) {
    for (let i = 0; i < blasts; i += 1) {
      this.tone(2350, 0.28, 'square', 0.12, i * 0.36);
      this.tone(2480, 0.28, 'square', 0.08, i * 0.36);
    }
  }

  /** Countdown beep, higher on the last one. */
  beep(final = false) {
    this.tone(final ? 880 : 620, 0.12, 'sine', 0.3);
  }

  /** A click for menu buttons. */
  click() {
    this.tone(720, 0.05, 'triangle', 0.22);
  }

  /** A short rising jingle when a goal goes in. */
  goalJingle() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((freq, i) => this.tone(freq, 0.22, 'triangle', 0.28, i * 0.09));
  }

  /** A crowd roar that swells and fades over a few seconds. */
  cheer() {
    if (!this.context || this.muted) return;
    this.stopCheer();
    const dur = 3.2;
    const len = Math.floor(this.context.sampleRate * dur);
    const buffer = this.context.createBuffer(1, len, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      const env = Math.min(1, i / (len * 0.15)) * (1 - i / len);
      data[i] = (Math.random() * 2 - 1) * env * 0.8;
    }
    const src = this.context.createBufferSource();
    src.buffer = buffer;
    src.loop = false;
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 800;
    filter.Q.value = 0.4;
    const gain = this.context.createGain();
    gain.gain.value = 0.5;
    src.connect(filter).connect(gain).connect(this.context.destination);
    src.start();
    this.cheerSource = src;
    this.cheerGain = gain;
  }

  stopCheer() {
    if (this.cheerSource) {
      try {
        this.cheerSource.stop();
      } catch {
        // Already stopped.
      }
      this.cheerSource = null;
      this.cheerGain = null;
    }
  }
}
