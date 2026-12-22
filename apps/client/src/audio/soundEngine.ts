import type { EmoteId } from "@backgammon/shared";
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean;

  constructor() {
    if (typeof window !== "undefined") {
      this.muted = window.localStorage.getItem("bg_royale_muted") === "true";
    } else {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(value: boolean): void {
    this.muted = value;
    if (typeof window !== "undefined") {
      window.localStorage.setItem("bg_royale_muted", String(value));
    }
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === "undefined") return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }

    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  private woodClick(time: number, freq: number, gainPeak: number, decay = 0.055): void {
    const ctx = this.getContext();
    if (!ctx) return;

    // Resonant wood body
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.42, time + decay);

    oscGain.gain.setValueAtTime(0.0001, time);
    oscGain.gain.linearRampToValueAtTime(gainPeak, time + 0.003);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, time + decay);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(time);
    osc.stop(time + decay + 0.01);

    // Crisp percussive transient
    const bufferSize = Math.floor(ctx.sampleRate * 0.025);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(freq * 2.2, time);
    filter.Q.setValueAtTime(2.4, time);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(gainPeak * 0.75, time);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.024);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(time);
  }

  public playCheckerMove(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.woodClick(now, 310 + Math.random() * 35, 0.22, 0.052);
  }

  public playCheckerHit(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.woodClick(now, 460, 0.26, 0.05);
    this.woodClick(now + 0.048, 225, 0.22, 0.075);
  }

  public playBearOff(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.woodClick(now, 380, 0.16, 0.045);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, now + 0.02);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);

    gain.gain.setValueAtTime(0.0001, now + 0.02);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + 0.02);
    osc.stop(now + 0.24);
  }

  public playDiceRoll(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const offsets = [0, 0.055, 0.115, 0.19, 0.255];
    offsets.forEach((offset, idx) => {
      const pitch = 520 + Math.random() * 240 - idx * 35;
      const volume = 0.14 - idx * 0.015;
      this.woodClick(now + offset, pitch, Math.max(0.06, volume), 0.032);
    });
  }

  public playTurnPass(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.woodClick(now, 190, 0.15, 0.07);
    this.woodClick(now + 0.09, 155, 0.12, 0.08);
  }

  public playUndo(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.woodClick(now, 240, 0.13, 0.04);
  }

  public playVictory(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 - E5 - G5 - C6

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.58);
    });
  }
  private tone(
    start: number,
    freqStart: number,
    freqEnd: number,
    duration: number,
    peakGain: number,
    type: OscillatorType = "triangle"
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + duration);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peakGain, start + Math.min(0.02, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  public playEmote(emoteId: EmoteId): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    switch (emoteId) {
      case "crown_tip":
        // Royal brass 3-note fanfare
        this.tone(now, 523.25, 523.25, 0.12, 0.09, "triangle");
        this.tone(now + 0.09, 659.25, 659.25, 0.12, 0.09, "triangle");
        this.tone(now + 0.18, 783.99, 783.99, 0.28, 0.11, "triangle");
        break;
      case "laugh":
        // Playful bouncy chuckle staccato
        this.tone(now, 580, 690, 0.08, 0.09, "sine");
        this.tone(now + 0.09, 640, 760, 0.08, 0.09, "sine");
        this.tone(now + 0.18, 700, 860, 0.11, 0.1, "sine");
        break;
      case "sweat":
        // Nervous descending slide + droplet plink
        this.tone(now, 540, 290, 0.22, 0.08, "sine");
        this.tone(now + 0.22, 880, 1180, 0.07, 0.06, "sine");
        break;
      case "shock":
        // Dramatic gasp upward leap
        this.tone(now, 240, 740, 0.24, 0.1, "triangle");
        this.tone(now + 0.12, 480, 960, 0.16, 0.07, "sine");
        break;
      case "shades":
        // Smooth velvet bass drop + crystalline glint
        this.tone(now, 220, 110, 0.18, 0.13, "triangle");
        this.tone(now + 0.17, 1046.5, 1318.5, 0.16, 0.08, "sine");
        break;
      case "applause":
        // Crisp triple clap + bright sparkle
        this.woodClick(now, 680, 0.15, 0.03);
        this.woodClick(now + 0.09, 740, 0.16, 0.03);
        this.woodClick(now + 0.18, 710, 0.17, 0.035);
        this.tone(now + 0.2, 880, 1174.6, 0.22, 0.06, "sine");
        break;
      case "steam":
        // Low grumble + steam hiss
        this.tone(now, 145, 92, 0.28, 0.12, "sawtooth");
        this.woodClick(now + 0.08, 1800, 0.09, 0.08);
        this.woodClick(now + 0.16, 2100, 0.08, 0.09);
        break;
      case "cheers":
        // Clinking crystal chalices
        this.tone(now, 1318.5, 1318.5, 0.26, 0.09, "sine");
        this.tone(now + 0.02, 1760, 1760, 0.32, 0.08, "sine");
        this.tone(now + 0.05, 2093, 2093, 0.22, 0.05, "sine");
        break;
    }
  }
}

export const soundEngine = new SoundEngine();