import { Injectable, inject, signal } from '@angular/core';
import { AppSettings, DEFAULT_SETTINGS, RepeatMode } from '../../models/settings.model';
import { AudioService } from './audio.service';
import { DatabaseService } from './database.service';
import { HapticService } from './haptic.service';

@Injectable({
  providedIn: 'root',
})
export class SettingsService {
  private readonly db = inject(DatabaseService);
  private readonly audio = inject(AudioService);
  private readonly haptic = inject(HapticService);

  private readonly _settings = signal<AppSettings>(DEFAULT_SETTINGS);
  readonly settings = this._settings.asReadonly();

  async initialize(): Promise<AppSettings> {
    try {
      const saved = await this.db.getSettings();
      this._settings.set(saved);
      this.audio.applyPreferences({
        volume: saved.volume,
        shuffle: saved.shuffle,
        repeat: saved.repeat,
      });
      this.applyReducedMotionClass(saved.reducedMotionOverride);
      this.haptic.setEnabled(saved.haptics ?? true);
      this.haptic.setSoundEnabled(saved.wheelSound ?? true);
      return saved;
    } catch {
      return DEFAULT_SETTINGS;
    }
  }

  async update(partial: Partial<AppSettings>): Promise<void> {
    const next: AppSettings = { ...this._settings(), ...partial };
    this._settings.set(next);

    if (partial.reducedMotionOverride !== undefined) {
      this.applyReducedMotionClass(partial.reducedMotionOverride);
    }
    if (partial.haptics !== undefined) {
      this.haptic.setEnabled(partial.haptics);
    }
    if (partial.wheelSound !== undefined) {
      this.haptic.setSoundEnabled(partial.wheelSound);
    }

    try {
      await this.db.saveSettings(next);
    } catch {
      // Non-fatal if storage is full
    }
  }

  async setVolume(volume: number): Promise<void> {
    this.audio.setVolume(volume);
    await this.update({ volume });
  }

  async toggleShuffle(): Promise<void> {
    this.audio.toggleShuffle();
    await this.update({ shuffle: this.audio.shuffle() });
  }

  async cycleRepeat(): Promise<void> {
    this.audio.cycleRepeat();
    await this.update({ repeat: this.audio.repeat() });
  }

  async setRepeat(repeat: RepeatMode): Promise<void> {
    this.audio.setRepeat(repeat);
    await this.update({ repeat });
  }

  async setReducedMotion(enabled: boolean): Promise<void> {
    await this.update({ reducedMotionOverride: enabled });
  }

  async setHaptics(enabled: boolean): Promise<void> {
    await this.update({ haptics: enabled });
  }

  async setWheelSound(enabled: boolean): Promise<void> {
    await this.update({ wheelSound: enabled });
  }

  private applyReducedMotionClass(enabled: boolean): void {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('reduce-motion', enabled);
    }
  }
}
