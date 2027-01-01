import { Injectable } from '@angular/core';
import { TrackMetadata } from '../../models/track.model';

export interface MediaSessionHandlers {
  onPlay: () => void;
  onPause: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onSeekTo: (time: number) => void;
  onSeekBackward: (offset: number) => void;
  onSeekForward: (offset: number) => void;
  onStop: () => void;
}

@Injectable({
  providedIn: 'root',
})
export class MediaSessionService {
  readonly isSupported =
    typeof navigator !== 'undefined' && 'mediaSession' in navigator;

  private fallbackIconDataUrl: string | null = null;
  private lastTrack: TrackMetadata | null = null;

  constructor() {
    void this.preloadFallbackIcon();
  }

  registerHandlers(handlers: MediaSessionHandlers): void {
    if (!this.isSupported) return;

    const ms = navigator.mediaSession;
    this.safeSetHandler(ms, 'play', () => handlers.onPlay());
    this.safeSetHandler(ms, 'pause', () => handlers.onPause());
    this.safeSetHandler(ms, 'previoustrack', () => handlers.onPrevious());
    this.safeSetHandler(ms, 'nexttrack', () => handlers.onNext());
    this.safeSetHandler(ms, 'stop', () => handlers.onStop());
    this.safeSetHandler(ms, 'seekto', (details) => {
      if (typeof details.seekTime === 'number' && Number.isFinite(details.seekTime)) {
        handlers.onSeekTo(details.seekTime);
      }
    });
    this.safeSetHandler(ms, 'seekbackward', (details) => {
      handlers.onSeekBackward(details.seekOffset ?? 10);
    });
    this.safeSetHandler(ms, 'seekforward', (details) => {
      handlers.onSeekForward(details.seekOffset ?? 10);
    });
  }

  updateMetadata(track: TrackMetadata | null): void {
    this.lastTrack = track;
    if (!this.isSupported || typeof MediaMetadata === 'undefined') return;

    if (!track) {
      navigator.mediaSession.metadata = null;
      return;
    }

    const artwork: MediaImage[] = track.artwork
      ? [{ src: track.artwork, sizes: '512x512', type: 'image/jpeg' }]
      : this.getDefaultArtwork();

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title || 'Unknown Track',
        artist: track.artist || 'Unknown Artist',
        album: track.album || 'bPod',
        artwork,
      });
    } catch {
      // Ignore browser metadata errors on unsupported artwork formats
    }
  }

  updatePlaybackState(state: 'none' | 'paused' | 'playing'): void {
    if (!this.isSupported) return;
    try {
      navigator.mediaSession.playbackState = state;
    } catch {
      // Ignore if unsupported
    }
  }

  updatePositionState(duration: number, position: number, playbackRate = 1): void {
    if (
      !this.isSupported ||
      typeof navigator.mediaSession.setPositionState !== 'function'
    ) {
      return;
    }

    if (!Number.isFinite(duration) || duration <= 0) return;
    const clampedPosition = Math.min(
      duration,
      Math.max(0, Number.isFinite(position) ? position : 0)
    );

    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: playbackRate > 0 ? playbackRate : 1,
        position: clampedPosition,
      });
    } catch {
      // Safari can throw if position state is updated during track transition
    }
  }

  private getDefaultArtwork(): MediaImage[] {
    if (this.fallbackIconDataUrl) {
      return [{ src: this.fallbackIconDataUrl, sizes: '512x512', type: 'image/png' }];
    }

    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return [
      { src: `${origin}/icons/icon-192.png`, sizes: '192x192', type: 'image/png' },
      { src: `${origin}/icons/icon-512.png`, sizes: '512x512', type: 'image/png' },
    ];
  }

  /**
   * Cache bPod's app icon as a Data URL so iOS Dynamic Island & Lock Screen
   * reliably render it even when completely offline or on nested routes.
   */
  private async preloadFallbackIcon(): Promise<void> {
    if (typeof fetch === 'undefined' || typeof FileReader === 'undefined') return;
    try {
      const res = await fetch('/icons/icon-512.png');
      if (!res.ok) return;
      const blob = await res.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
      this.fallbackIconDataUrl = dataUrl;
      if (this.lastTrack && !this.lastTrack.artwork) {
        this.updateMetadata(this.lastTrack);
      }
    } catch {
      // Fall back to absolute URLs
    }
  }

  private safeSetHandler(
    ms: MediaSession,
    action: MediaSessionAction,
    handler: MediaSessionActionHandler
  ): void {
    try {
      ms.setActionHandler(action, handler);
    } catch {
      // Action not supported by this browser version
    }
  }
}
