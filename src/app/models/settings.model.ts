export type RepeatMode = 'off' | 'all' | 'one';

export interface AppSettings {
  theme: 'dark-glass';
  volume: number; // 0 to 1
  shuffle: boolean;
  repeat: RepeatMode;
  lastPlayedTrack: string | null;
  lastPlaybackPosition: number; // seconds
  reducedMotionOverride: boolean;
  haptics: boolean;
  wheelSound: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark-glass',
  volume: 1,
  shuffle: false,
  repeat: 'off',
  lastPlayedTrack: null,
  lastPlaybackPosition: 0,
  reducedMotionOverride: false,
  haptics: true,
  wheelSound: true,
};

export interface StorageEstimateInfo {
  supported: boolean;
  usageBytes: number;
  quotaBytes: number;
  percentUsed: number;
  persisted: boolean | null;
}

export const APP_VERSION = '1.0.5';
