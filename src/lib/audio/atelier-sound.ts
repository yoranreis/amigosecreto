"use client";

/**
 * Subtle, optional procedural Web Audio soundscape for Christmas Atelier.
 * - Never auto-plays before an explicit user gesture.
 * - Zero network downloads or external audio dependencies.
 * - Easily muted/unmuted at any moment.
 */
class AtelierSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  /** Delicate tactile confirmation when pressing the primary draw button */
  playTouchCue(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.09);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /** Soft filtered satin/paper rustle as the ribbon loosens */
  playPaperRustle(delaySeconds = 0.25): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delaySeconds;
    const duration = 0.62;

    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.04 * white) / 1.04;
      data[i] = lastOut * 2.4;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(2800, now + duration);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.032, now + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration + 0.02);
  }

  /** Warm resonant lid opening + gentle champagne shimmer */
  playBoxOpen(delaySeconds = 0.9): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const start = ctx.currentTime + delaySeconds;

    const notes = [293.66, 440.0, 587.33]; // D4, A4, D5
    notes.forEach((freq, idx) => {
      const t = start + idx * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.042 - idx * 0.006, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.35);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 1.4);
    });
  }

  /** Delicate celebratory sparkles as balloons descend */
  playCelebrationSparkle(delaySeconds = 2.1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const start = ctx.currentTime + delaySeconds;
    const notes = [880.0, 1174.66, 1318.51, 1479.98]; // A5, D6, E6, F#6

    notes.forEach((freq, idx) => {
      const t = start + idx * 0.16;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.022, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.9);
    });
  }

  /** Serene warm resolution chord as the keepsake card reveals the name */
  playRevealChord(delaySeconds = 3.55): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const start = ctx.currentTime + delaySeconds;
    const chord = [293.66, 369.99, 440.0, 659.25]; // D major 9

    chord.forEach((freq, idx) => {
      const t = start + idx * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.032, t + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 2.3);
    });
  }

  playFullRevealSequence(): void {
    if (this.muted) return;
    this.playTouchCue();
    this.playPaperRustle(0.06);
    this.playBoxOpen(0.42);
    this.playCelebrationSparkle(0.76);
    this.playRevealChord(1.82);
  }
}

export const atelierSound = new AtelierSoundEngine();
