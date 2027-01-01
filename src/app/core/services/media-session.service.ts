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
    if (!this.isSupported || typeof MediaMetadata === 'undefined') return;

    if (!track) {
      navigator.mediaSession.metadata = null;
      return;
    }

    const artwork: MediaImage[] = track.artwork
      ? [{ src: track.artwork, sizes: '512x512', type: 'image/jpeg' }]
      : [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        ];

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
    const clampedPosition = Math.min(duration, Math.max(0, Number.isFinite(position) ? position : 0));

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
