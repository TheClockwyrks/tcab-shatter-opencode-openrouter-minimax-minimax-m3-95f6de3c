// Web Audio synthesizer. No audio files; all sounds are generated on the fly.
// Browser autoplay policies mean audio context starts suspended and resumes
// on the first user gesture.

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private muted = false;
  private started = false;

  ensure(): void {
    if (this.ctx) return;
    try {
      const Ctx = (window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext);
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  // Must be called from a user gesture. Idempotent.
  start(): void {
    this.ensure();
    if (!this.ctx) return;
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    this.started = true;
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.35;
  }

  isMuted(): boolean {
    return this.muted;
  }

  // Short attack-decay blip. type: "square" | "sawtooth" | "triangle" | "sine"
  private blip(freq: number, dur: number, type: OscillatorType = "square", vol = 0.6, sweep = 0): void {
    if (!this.ctx || !this.master || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (sweep !== 0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq + sweep), t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private noiseBurst(dur: number, vol = 0.4, hp = 400, lp = 4000): void {
    if (!this.ctx || !this.master || this.muted) return;
    const t0 = this.ctx.currentTime;
    const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const hpFilter = this.ctx.createBiquadFilter();
    hpFilter.type = "highpass";
    hpFilter.frequency.value = hp;
    const lpFilter = this.ctx.createBiquadFilter();
    lpFilter.type = "lowpass";
    lpFilter.frequency.value = lp;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(hpFilter);
    hpFilter.connect(lpFilter);
    lpFilter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  fire(): void {
    this.blip(880, 0.08, "square", 0.35, -300);
  }

  saucerFire(): void {
    this.blip(520, 0.1, "sawtooth", 0.25, -200);
  }

  thrustTick(): void {
    this.blip(160, 0.05, "sawtooth", 0.18, -40);
  }

  rockBreak(): void {
    this.noiseBurst(0.18, 0.45, 800, 5000);
    this.blip(220, 0.12, "triangle", 0.3, -120);
  }

  saucerDie(): void {
    this.noiseBurst(0.25, 0.5, 600, 6000);
    this.blip(660, 0.2, "square", 0.4, -500);
  }

  shipDie(): void {
    this.noiseBurst(0.45, 0.6, 200, 3500);
    this.blip(180, 0.4, "sawtooth", 0.4, -120);
  }

  extraLife(): void {
    this.blip(660, 0.08, "square", 0.4, 400);
    setTimeout(() => this.blip(880, 0.1, "square", 0.4, 400), 80);
  }

  uiMove(): void {
    this.blip(440, 0.04, "square", 0.2);
  }

  uiSelect(): void {
    this.blip(720, 0.06, "square", 0.35, 200);
  }

  uiBack(): void {
    this.blip(330, 0.06, "square", 0.3, -200);
  }

  wave(): void {
    this.blip(440, 0.1, "triangle", 0.35);
    setTimeout(() => this.blip(660, 0.12, "triangle", 0.35), 90);
  }
}

export const audio = new AudioEngine();
