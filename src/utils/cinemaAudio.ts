// Procedural Web Audio API Cinema Hall Acoustic Ambience & Seat Feedback
// Layers subtle auditorium sub-bass room presence alongside the live YouTube trailer audio.

class CinemaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private panner: StereoPannerNode | null = null;
  private rumbleOsc: OscillatorNode | null = null;
  private active = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public startAmbience(volume = 0.28) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.active && this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
      this.masterGain.gain.linearRampToValueAtTime(volume * 0.25, ctx.currentTime + 0.35);
      return;
    }

    // Create 3-second looped brown-ish theater hall room tone buffer
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 3;
    const buffer = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.018 * white) / 1.018;
        data[i] = last * 1.8;
      }
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    // Low-pass filter to emulate plush acoustic cinema walls & distant HVAC
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 135;
    lowpass.Q.value = 0.8;

    // Subtle sub-bass room warmth (48Hz)
    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.value = 48;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.08;

    const panner = ctx.createStereoPanner();
    panner.pan.value = 0;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.gain.linearRampToValueAtTime(volume * 0.25, ctx.currentTime + 0.6);

    noise.connect(lowpass);
    lowpass.connect(panner);
    subOsc.connect(subGain);
    subGain.connect(panner);
    panner.connect(masterGain);
    masterGain.connect(ctx.destination);

    noise.start();
    subOsc.start();

    this.masterGain = masterGain;
    this.panner = panner;
    this.rumbleOsc = subOsc;
    this.active = true;
  }

  public stopAmbience() {
    if (!this.ctx || !this.masterGain) return;
    this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.masterGain.gain.linearRampToValueAtTime(0.0001, this.ctx.currentTime + 0.25);
  }

  public setSpatialPan(lateralOffsetM: number, maxHalfWidthM: number) {
    if (!this.ctx || !this.panner) return;
    // If sitting right of center, screen sound feels slightly left (-pan)
    const normalized = Math.max(-0.55, Math.min(0.55, -lateralOffsetM / Math.max(4, maxHalfWidthM)));
    this.panner.pan.setTargetAtTime(normalized, this.ctx.currentTime, 0.12);
  }

  public playSeatSwitchCue() {
    const ctx = this.ensureContext();
    if (!ctx || !this.active) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.09);

    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public dispose() {
    try {
      this.rumbleOsc?.stop();
      this.ctx?.close();
    } catch {
      // ignore cleanup errors
    }
    this.ctx = null;
    this.masterGain = null;
    this.panner = null;
    this.rumbleOsc = null;
    this.active = false;
  }
}

export const cinemaAudio = new CinemaAudioEngine();
