import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { RepeatMode } from '../../models/settings.model';
import { Track, TrackMetadata } from '../../models/track.model';
import { MediaSessionService } from './media-session.service';

export type BlobResolverFn = (trackId: string) => Promise<Blob | null>;
export type PlaybackEventHook = (trackId: string, position: number) => void;

@Injectable({
  providedIn: 'root',
})
export class AudioService implements OnDestroy {
  private readonly mediaSession = inject(MediaSessionService);

  // Single persistent HTMLAudioElement optimized for iPhone background playback
  private readonly audio: HTMLAudioElement;
  private currentObjectUrl: string | null = null;
  private preloadedNext: { trackId: string; url: string } | null = null;
  private preloadGeneration = 0;
  private loadGeneration = 0;
  private blobResolver: BlobResolverFn | null = null;
  private onTrackStartedHook: ((trackId: string) => void) | null = null;
  private onPositionPersistHook: PlaybackEventHook | null = null;
  private lastPersistedSecond = -1;

  // Core reactive state
  private readonly _queue = signal<Track[]>([]);
  private readonly _playOrder = signal<number[]>([]);
  private readonly _orderIndex = signal<number>(-1);
  private readonly _isPlaying = signal<boolean>(false);
  private readonly _isLoading = signal<boolean>(false);
  private readonly _currentTime = signal<number>(0);
  private readonly _duration = signal<number>(0);
  private readonly _volume = signal<number>(1);
  private readonly _shuffle = signal<boolean>(false);
  private readonly _repeat = signal<RepeatMode>('off');
  private readonly _error = signal<string | null>(null);

  // Public readonly signals
  readonly queue = this._queue.asReadonly();
  readonly isPlaying = this._isPlaying.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly currentTime = this._currentTime.asReadonly();
  readonly duration = this._duration.asReadonly();
  readonly volume = this._volume.asReadonly();
  readonly shuffle = this._shuffle.asReadonly();
  readonly repeat = this._repeat.asReadonly();
  readonly error = this._error.asReadonly();

  readonly currentTrack = computed<Track | null>(() => {
    const order = this._playOrder();
    const idx = this._orderIndex();
    const q = this._queue();
    if (idx < 0 || idx >= order.length) return null;
    return q[order[idx]] ?? null;
  });

  readonly hasTracks = computed(() => this._queue().length > 0);

  private readonly onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      this.syncFromAudioElement();
    }
  };

  constructor() {
    this.audio = new Audio();
    // Critical iPhone PWA audio attributes
    this.audio.preload = 'auto';
    this.audio.setAttribute('playsinline', '');
    this.audio.setAttribute('webkit-playsinline', '');

    this.bindAudioEvents();
    this.bindMediaSession();

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
  }

  ngOnDestroy(): void {
    this.audio.pause();
    this.revokeObjectUrl();
    this.revokePreloadedNext();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
  }

  setBlobResolver(resolver: BlobResolverFn): void {
    this.blobResolver = resolver;
  }

  setPlaybackHooks(hooks: {
    onTrackStarted?: (trackId: string) => void;
    onPositionUpdate?: PlaybackEventHook;
  }): void {
    this.onTrackStartedHook = hooks.onTrackStarted ?? null;
    this.onPositionPersistHook = hooks.onPositionUpdate ?? null;
  }

  applyPreferences(prefs: { volume?: number; shuffle?: boolean; repeat?: RepeatMode }): void {
    if (typeof prefs.volume === 'number') {
      this.setVolume(prefs.volume);
    }
    if (typeof prefs.shuffle === 'boolean') {
      this._shuffle.set(prefs.shuffle);
    }
    if (prefs.repeat) {
      this._repeat.set(prefs.repeat);
    }
  }

  async playQueue(tracks: Track[], startIndex = 0, autoPlay = true, startPosition = 0): Promise<void> {
    if (!tracks.length) {
      this.clearQueue();
      return;
    }

    const clampedStart = Math.min(Math.max(0, startIndex), tracks.length - 1);
    this._queue.set(tracks);
    this.buildPlayOrder(tracks.length, clampedStart);
    await this.loadCurrentTrack(autoPlay, startPosition);
  }

  async playTrack(track: Track, contextQueue?: Track[]): Promise<void> {
    const list = contextQueue && contextQueue.length > 0 ? contextQueue : this._queue();
    const index = list.findIndex((t) => t.id === track.id);
    if (index >= 0) {
      await this.playQueue(list, index, true, 0);
    } else {
      await this.playQueue([track], 0, true, 0);
    }
  }

  updateTrackMetadata(updated: TrackMetadata): void {
    this._queue.update((q) =>
      q.map((t) => (t.id === updated.id ? { ...t, ...updated } : t))
    );
    const active = this.currentTrack();
    if (active && active.id === updated.id) {
      this.mediaSession.updateMetadata(active);
    }
  }

  removeTrackFromQueue(trackId: string): void {
    const current = this.currentTrack();
    const remaining = this._queue().filter((t) => t.id !== trackId);
    if (remaining.length === 0) {
      this.clearQueue();
      return;
    }

    if (this.preloadedNext?.trackId === trackId) {
      this.revokePreloadedNext();
    }

    const wasCurrent = current?.id === trackId;
    if (wasCurrent) {
      const nextIdx = Math.min(Math.max(0, this._orderIndex()), remaining.length - 1);
      void this.playQueue(remaining, nextIdx, this._isPlaying(), 0);
    } else if (current) {
      const newCurrentIdx = remaining.findIndex((t) => t.id === current.id);
      this._queue.set(remaining);
      this.buildPlayOrder(remaining.length, Math.max(0, newCurrentIdx));
      void this.preloadNextTrack();
    }
  }

  clearQueue(): void {
    this.loadGeneration++;
    this.preloadGeneration++;
    this.audio.pause();
    this.audio.removeAttribute('src');
    this.audio.load();
    this.revokeObjectUrl();
    this.revokePreloadedNext();

    this._queue.set([]);
    this._playOrder.set([]);
    this._orderIndex.set(-1);
    this._isPlaying.set(false);
    this._isLoading.set(false);
    this._currentTime.set(0);
    this._duration.set(0);
    this._error.set(null);

    this.mediaSession.updateMetadata(null);
    this.mediaSession.updatePlaybackState('none');
  }

  async play(): Promise<void> {
    if (!this.currentTrack()) return;
    this._error.set(null);
    try {
      await this.audio.play();
    } catch (err) {
      const error = err as DOMException;
      if (error?.name === 'NotAllowedError') {
        this._error.set('Press play to start audio.');
      } else if (error?.name !== 'AbortError') {
        this._error.set('Unable to play this audio file.');
      }
      this._isPlaying.set(false);
      this.mediaSession.updatePlaybackState('paused');
    }
  }

  pause(): void {
    this.audio.pause();
    this._isPlaying.set(false);
    this.mediaSession.updatePlaybackState('paused');
  }

  async togglePlay(): Promise<void> {
    if (!this.currentTrack()) return;
    if (this._isPlaying()) {
      this.pause();
    } else {
      await this.play();
    }
  }

  async next(fromTrackEnd = false): Promise<void> {
    const order = this._playOrder();
    if (!order.length) return;

    const repeat = this._repeat();
    if (fromTrackEnd && repeat === 'one') {
      this.seek(0);
      await this.play();
      return;
    }

    const nextOrderIdx = this._orderIndex() + 1;
    if (nextOrderIdx < order.length) {
      this._orderIndex.set(nextOrderIdx);
      await this.loadCurrentTrack(true, 0);
    } else if (repeat === 'all' || !fromTrackEnd) {
      if (this._shuffle() && order.length > 1) {
        this.buildPlayOrder(this._queue().length, order[0], true);
        this._orderIndex.set(0);
      } else {
        this._orderIndex.set(0);
      }
      await this.loadCurrentTrack(repeat === 'all' || !fromTrackEnd, 0);
    } else {
      this.pause();
      this.seek(0);
    }
  }

  async previous(): Promise<void> {
    const order = this._playOrder();
    if (!order.length) return;

    if (this._currentTime() > 3) {
      this.seek(0);
      return;
    }

    const prevOrderIdx = this._orderIndex() - 1;
    if (prevOrderIdx >= 0) {
      this._orderIndex.set(prevOrderIdx);
    } else {
      this._orderIndex.set(order.length - 1);
    }
    await this.loadCurrentTrack(true, 0);
  }

  seek(seconds: number): void {
    const dur = this._duration();
    const target = Math.min(dur > 0 ? dur : seconds, Math.max(0, seconds));
    if (Number.isFinite(target)) {
      this.audio.currentTime = target;
      this._currentTime.set(target);
      this.mediaSession.updatePositionState(this._duration(), target, this.audio.playbackRate);
    }
  }

  setVolume(value: number): void {
    const clamped = Math.min(1, Math.max(0, value));
    this._volume.set(clamped);
    try {
      this.audio.volume = clamped;
    } catch {
      // iOS Safari treats audio.volume as read-only
    }
  }

  toggleShuffle(): void {
    const nextShuffle = !this._shuffle();
    this._shuffle.set(nextShuffle);

    const q = this._queue();
    if (q.length > 0) {
      const currentOriginalIdx = this._playOrder()[this._orderIndex()] ?? 0;
      this.buildPlayOrder(q.length, currentOriginalIdx);
      void this.preloadNextTrack();
    }
  }

  cycleRepeat(): void {
    this._repeat.update((mode) => (mode === 'off' ? 'all' : mode === 'all' ? 'one' : 'off'));
    void this.preloadNextTrack();
  }

  setRepeat(mode: RepeatMode): void {
    this._repeat.set(mode);
    void this.preloadNextTrack();
  }

  clearError(): void {
    this._error.set(null);
  }

  private syncFromAudioElement(): void {
    if (!this.currentTrack()) return;
    this._isPlaying.set(!this.audio.paused && !this.audio.ended);
    if (Number.isFinite(this.audio.currentTime)) {
      this._currentTime.set(this.audio.currentTime);
    }
    if (Number.isFinite(this.audio.duration) && this.audio.duration > 0) {
      this._duration.set(this.audio.duration);
      this.mediaSession.updatePositionState(
        this.audio.duration,
        this.audio.currentTime,
        this.audio.playbackRate
      );
    }
  }

  private buildPlayOrder(length: number, currentOriginalIndex: number, excludeFirst = false): void {
    const indices = Array.from({ length }, (_, i) => i);
    if (!this._shuffle()) {
      this._playOrder.set(indices);
      this._orderIndex.set(currentOriginalIndex);
      return;
    }

    const others = indices.filter((i) => i !== currentOriginalIndex);
    for (let i = others.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [others[i], others[j]] = [others[j], others[i]];
    }

    const shuffled = excludeFirst
      ? [...others, currentOriginalIndex]
      : [currentOriginalIndex, ...others];

    this._playOrder.set(shuffled);
    this._orderIndex.set(0);
  }

  private async loadCurrentTrack(autoPlay: boolean, startPosition = 0): Promise<void> {
    const track = this.currentTrack();
    if (!track) return;

    const generation = ++this.loadGeneration;
    this._error.set(null);
    this._currentTime.set(startPosition);
    this._duration.set(track.duration || 0);
    this.lastPersistedSecond = -1;

    // Fast synchronous swap when next track was preloaded — critical for iOS lock-screen auto-advance
    if (this.preloadedNext && this.preloadedNext.trackId === track.id) {
      const preloadedUrl = this.preloadedNext.url;
      this.preloadedNext = null;
      this.swapAudioSource(track, preloadedUrl, generation, autoPlay, startPosition);
      void this.preloadNextTrack();
      return;
    }

    this._isLoading.set(true);

    try {
      let blob: Blob | null = track.blob ?? null;
      if (!blob && this.blobResolver) {
        blob = await this.blobResolver(track.id);
      }

      if (generation !== this.loadGeneration) return;

      if (!blob) {
        this._isLoading.set(false);
        this._error.set('Audio file data is unavailable offline.');
        return;
      }

      const objectUrl = URL.createObjectURL(blob);
      this.swapAudioSource(track, objectUrl, generation, autoPlay, startPosition);
      void this.preloadNextTrack();
    } catch {
      if (generation === this.loadGeneration) {
        this._error.set('Failed to load audio track.');
      }
    } finally {
      if (generation === this.loadGeneration) {
        this._isLoading.set(false);
      }
    }
  }

  private swapAudioSource(
    track: Track,
    objectUrl: string,
    generation: number,
    autoPlay: boolean,
    startPosition: number
  ): void {
    this.revokeObjectUrl();
    this.currentObjectUrl = objectUrl;
    this.audio.src = objectUrl;
    this.audio.load();

    if (startPosition > 0) {
      const applyStart = () => {
        if (generation === this.loadGeneration && Number.isFinite(this.audio.duration)) {
          this.audio.currentTime = Math.min(startPosition, this.audio.duration);
        }
      };
      this.audio.addEventListener('loadedmetadata', applyStart, { once: true });
    }

    this.mediaSession.updateMetadata(track);

    if (autoPlay) {
      void this.play().then(() => {
        if (generation === this.loadGeneration) {
          this.onTrackStartedHook?.(track.id);
        }
      });
    } else {
      this._isPlaying.set(false);
      this.mediaSession.updatePlaybackState('paused');
    }
  }

  /** Preload next track Blob into memory so iPhone background track advance executes synchronously */
  private async preloadNextTrack(): Promise<void> {
    const order = this._playOrder();
    const q = this._queue();
    if (order.length <= 1 || !this.blobResolver) {
      this.revokePreloadedNext();
      return;
    }

    let nextOrderIdx = this._orderIndex() + 1;
    if (nextOrderIdx >= order.length) {
      if (this._repeat() === 'all') {
        nextOrderIdx = 0;
      } else {
        this.revokePreloadedNext();
        return;
      }
    }

    const nextTrack = q[order[nextOrderIdx]];
    if (!nextTrack || nextTrack.id === this.currentTrack()?.id) {
      this.revokePreloadedNext();
      return;
    }

    if (this.preloadedNext?.trackId === nextTrack.id) {
      return;
    }

    const gen = ++this.preloadGeneration;
    try {
      const blob = nextTrack.blob ?? (await this.blobResolver(nextTrack.id));
      if (!blob || gen !== this.preloadGeneration) return;

      this.revokePreloadedNext();
      this.preloadedNext = {
        trackId: nextTrack.id,
        url: URL.createObjectURL(blob),
      };
    } catch {
      // Non-fatal; will fall back to normal async load
    }
  }

  private bindAudioEvents(): void {
    this.audio.addEventListener('play', () => {
      this._isPlaying.set(true);
      this.mediaSession.updatePlaybackState('playing');
    });

    this.audio.addEventListener('pause', () => {
      this._isPlaying.set(false);
      this.mediaSession.updatePlaybackState('paused');
    });

    this.audio.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(this.audio.duration) && this.audio.duration > 0) {
        this._duration.set(this.audio.duration);
        this.mediaSession.updatePositionState(
          this.audio.duration,
          this.audio.currentTime,
          this.audio.playbackRate
        );
      }
    });

    this.audio.addEventListener('durationchange', () => {
      if (Number.isFinite(this.audio.duration) && this.audio.duration > 0) {
        this._duration.set(this.audio.duration);
      }
    });

    this.audio.addEventListener('timeupdate', () => {
      const time = this.audio.currentTime;
      this._currentTime.set(time);

      const wholeSecond = Math.floor(time);
      if (wholeSecond % 5 === 0 && wholeSecond !== this.lastPersistedSecond) {
        this.lastPersistedSecond = wholeSecond;
        const active = this.currentTrack();
        if (active) {
          this.onPositionPersistHook?.(active.id, time);
        }
      }
    });

    this.audio.addEventListener('ended', () => {
      void this.next(true);
    });

    this.audio.addEventListener('error', () => {
      const mediaErr = this.audio.error;
      this._isPlaying.set(false);
      this._isLoading.set(false);
      this.mediaSession.updatePlaybackState('paused');

      switch (mediaErr?.code) {
        case MediaError.MEDIA_ERR_DECODE:
          this._error.set('This audio file could not be decoded.');
          break;
        case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
          this._error.set('This audio format is not supported on iPhone.');
          break;
        case MediaError.MEDIA_ERR_ABORTED:
          break;
        default:
          this._error.set('Playback error occurred.');
          break;
      }
    });
  }

  private bindMediaSession(): void {
    this.mediaSession.registerHandlers({
      onPlay: () => void this.play(),
      onPause: () => this.pause(),
      onPrevious: () => void this.previous(),
      onNext: () => void this.next(false),
      onSeekTo: (time) => this.seek(time),
      onSeekBackward: (offset) => this.seek(this._currentTime() - offset),
      onSeekForward: (offset) => this.seek(this._currentTime() + offset),
      onStop: () => {
        this.pause();
        this.seek(0);
      },
    });
  }

  private revokeObjectUrl(): void {
    if (this.currentObjectUrl) {
      URL.revokeObjectURL(this.currentObjectUrl);
      this.currentObjectUrl = null;
    }
  }

  private revokePreloadedNext(): void {
    if (this.preloadedNext) {
      URL.revokeObjectURL(this.preloadedNext.url);
      this.preloadedNext = null;
    }
  }
}
