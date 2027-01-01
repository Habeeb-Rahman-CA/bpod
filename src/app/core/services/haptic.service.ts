import { Injectable, OnDestroy, signal } from '@angular/core';
import { isIOSDevice } from '../utils/format.util';

const MIN_TICK_INTERVAL_MS = 28;
export const IOS_HAPTIC_SWITCH_ID = 'bpod-ios-haptic-switch';

@Injectable({
  providedIn: 'root',
})
export class HapticService implements OnDestroy {
  private readonly isIOS = isIOSDevice();
  private readonly _enabled = signal<boolean>(true);
  private readonly _soundEnabled = signal<boolean>(true);

  readonly enabled = this._enabled.asReadonly();
  readonly soundEnabled = this._soundEnabled.asReadonly();

  private containerEl: HTMLDivElement | null = null;
  private labelEl: HTMLLabelElement | null = null;
  private audioCtx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private lastTickTime = 0;

  constructor() {
    if (this.isIOS && typeof document !== 'undefined') {
      this.mountIOSSwitchTrigger();
    }
  }

  ngOnDestroy(): void {
    this.containerEl?.remove();
    this.containerEl = null;
    this.labelEl = null;
    void this.audioCtx?.close();
    this.audioCtx = null;
  }

  setEnabled(enabled: boolean): void {
    this._enabled.set(enabled);
  }

  setSoundEnabled(enabled: boolean): void {
    this._soundEnabled.set(enabled);
  }

  /**
   * Must be called synchronously inside pointerdown/touchstart so iOS Safari
   * unlocks Web Audio before the first rotary notch ticks.
   */
  unlockAudio(): void {
    if (!this._soundEnabled()) return;
    const ctx = this.ensureAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
  }

  /**
   * Subtle classic iPod mechanical knob click + vibration (where supported).
   */
  tick(): void {
    const now = performance.now();
    if (now - this.lastTickTime < MIN_TICK_INTERVAL_MS) return;
    this.lastTickTime = now;

    if (this._soundEnabled()) {
      this.playMechanicalClick('tick');
    }
    if (this._enabled()) {
      this.triggerNativeHaptic(8);
    }
  }

  /**
   * Firmer tactile click for Center / Wheel button presses.
   * When triggered by a real native <label> tap on iOS, pass skipIOSLabel=true
   * so the native tap itself fires the switch without double-toggling.
   */
  click(skipIOSLabel = false): void {
    this.lastTickTime = performance.now();

    if (this._soundEnabled()) {
      this.playMechanicalClick('button');
    }
    if (this._enabled() && !(this.isIOS && skipIOSLabel)) {
      this.triggerNativeHaptic(14);
    }
  }

  private triggerNativeHaptic(androidDurationMs: number): void {
    if (this.isIOS) {
      try {
        this.labelEl?.click();
      } catch {
        // Ignore on unsupported WebKit builds
      }
      return;
    }

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(androidDurationMs);
      } catch {
        // Ignore
      }
    }
  }

  /**
   * Synthesizes a crisp, ultra-short (~5ms) classic iPod Click Wheel piezo click
   * using Web Audio API — zero audio files, zero latency, 100% offline.
   */
  private playMechanicalClick(kind: 'tick' | 'button'): void {
    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;

    // 1. Short high-passed micro-transient burst (gives the crisp physical "tik" attack)
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(kind === 'tick' ? 3400 : 2100, now);
      filter.Q.setValueAtTime(kind === 'tick' ? 2.4 : 1.8, now);

      const noiseGain = ctx.createGain();
      const peak = kind === 'tick' ? 0.14 : 0.2;
      const dur = kind === 'tick' ? 0.0045 : 0.008;
      noiseGain.gain.setValueAtTime(peak, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + dur + 0.002);
    }

    // 2. Subtle pitched piezo body resonance (gives authentic iPod rotary knob warmth)
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const startFreq = kind === 'tick' ? 1950 : 1250;
    const endFreq = kind === 'tick' ? 780 : 420;
    const bodyDur = kind === 'tick' ? 0.006 : 0.011;

    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + bodyDur);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(kind === 'tick' ? 0.09 : 0.14, now);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + bodyDur);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + bodyDur + 0.002);
  }

  private ensureAudioContext(): AudioContext | null {
    if (this.audioCtx) return this.audioCtx;
    if (typeof window === 'undefined') return null;

    const AudioCtx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      this.audioCtx = new AudioCtx({ latencyHint: 'interactive' });
      // Pre-generate a tiny 12ms white-noise buffer once for zero-allocation clicks
      const length = Math.max(1, Math.floor(this.audioCtx.sampleRate * 0.012));
      const buffer = this.audioCtx.createBuffer(1, length, this.audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.25));
      }
      this.noiseBuffer = buffer;
      return this.audioCtx;
    } catch {
      return null;
    }
  }

  /**
   * Mounts an in-viewport, visually transparent native HTML switch control
   * (keeping it inside viewport bounds improves iOS 18+ Taptic eligibility).
   */
  private mountIOSSwitchTrigger(): void {
    const wrapper = document.createElement('div');
    wrapper.setAttribute('aria-hidden', 'true');
    wrapper.style.cssText =
      'position:fixed;bottom:0;left:0;width:1px;height:1px;opacity:0.001;overflow:hidden;pointer-events:none;z-index:-1;';

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.id = IOS_HAPTIC_SWITCH_ID;
    input.tabIndex = -1;
    input.setAttribute('switch', '');

    const label = document.createElement('label');
    label.htmlFor = IOS_HAPTIC_SWITCH_ID;

    wrapper.appendChild(input);
    wrapper.appendChild(label);
    document.body.appendChild(wrapper);

    this.containerEl = wrapper;
    this.labelEl = label;
  }
}
