import { loadMutedPreference, saveMutedPreference } from './storage';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = loadMutedPreference();
  private lastShotTime = 0;
  private lastHitTime = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    saveMutedPreference(mute);
  }

  public toggleMuted(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private getContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      this.unlock();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playShoot(): void {
    const now = performance.now();
    if (now - this.lastShotTime < 55) return;
    this.lastShotTime = now;
    this.playTone(540, 260, 0.075, 'triangle', 0.08);
  }

  public playHit(heavy = false): void {
    const now = performance.now();
    if (now - this.lastHitTime < 40) return;
    this.lastHitTime = now;
    if (heavy) {
      this.playTone(210, 95, 0.09, 'sawtooth', 0.09);
    } else {
      this.playTone(320, 150, 0.06, 'square', 0.05);
    }
  }

  public playPlayerHurt(): void {
    this.playTone(170, 75, 0.16, 'sawtooth', 0.13);
    this.playTone(120, 58, 0.18, 'square', 0.09, 0.04);
  }

  public playDash(): void {
    this.playTone(280, 760, 0.14, 'triangle', 0.11);
    this.playTone(420, 980, 0.1, 'sine', 0.07, 0.03);
  }

  public playToxinSpray(): void {
    this.playTone(340, 110, 0.28, 'sawtooth', 0.12);
    this.playTone(520, 180, 0.24, 'triangle', 0.1, 0.04);
    this.playTone(220, 85, 0.3, 'sine', 0.1, 0.06);
  }

  public playPickup(): void {
    this.playTone(680, 1020, 0.08, 'sine', 0.07);
  }

  public playTowerDestroy(): void {
    this.playTone(220, 52, 0.38, 'sawtooth', 0.16);
    this.playTone(140, 42, 0.45, 'square', 0.13, 0.05);
    this.playTone(440, 880, 0.18, 'triangle', 0.09, 0.18);
  }

  public playBossWarning(): void {
    this.playTone(420, 310, 0.22, 'sawtooth', 0.12, 0);
    this.playTone(420, 310, 0.22, 'sawtooth', 0.12, 0.28);
    this.playTone(520, 260, 0.34, 'sawtooth', 0.14, 0.56);
  }

  public playBossAttack(): void {
    this.playTone(260, 95, 0.2, 'sawtooth', 0.11);
  }

  public playStageClear(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      this.playTone(freq, freq, 0.18, 'triangle', 0.11, i * 0.09);
    });
  }

  public playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, i) => {
      this.playTone(freq, freq * 1.01, 0.26, 'triangle', 0.12, i * 0.11);
    });
  }

  public playGameOver(): void {
    const notes = [330, 277, 220, 165];
    notes.forEach((freq, i) => {
      this.playTone(freq, freq * 0.96, 0.22, 'sawtooth', 0.1, i * 0.13);
    });
  }

  public playUpgrade(): void {
    this.playTone(480, 720, 0.1, 'triangle', 0.1, 0);
    this.playTone(720, 1080, 0.15, 'triangle', 0.11, 0.08);
  }
}

export const soundEngine = new SoundEngine();
