import { ApplicationRef, Injectable, OnDestroy, effect, inject } from '@angular/core';
import { SwUpdate, VersionEvent } from '@angular/service-worker';
import { Subscription, first } from 'rxjs';
import { AudioService } from './audio.service';

const CHECK_INTERVAL_MS = 30 * 60 * 1000; // 30 minutes

@Injectable({
  providedIn: 'root',
})
export class PwaUpdateService implements OnDestroy {
  private readonly swUpdate = inject(SwUpdate, { optional: true });
  private readonly appRef = inject(ApplicationRef);
  private readonly audio = inject(AudioService);

  private initialized = false;
  private pendingReload = false;
  private subs = new Subscription();
  private intervalId: ReturnType<typeof setInterval> | null = null;

  private readonly onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      void this.checkForUpdate();
    }
  };

  private readonly onOnline = () => {
    void this.checkForUpdate();
  };

  constructor() {
    // If an update finished downloading while audio was playing, apply it as soon as playback pauses
    effect(() => {
      const playing = this.audio.isPlaying();
      if (!playing && this.pendingReload) {
        this.applyPendingUpdate();
      }
    });
  }

  initialize(): void {
    if (this.initialized || !this.swUpdate?.isEnabled) return;
    this.initialized = true;

    this.subs.add(
      this.swUpdate.versionUpdates.subscribe((event: VersionEvent) => {
        if (event.type === 'VERSION_READY') {
          this.handleVersionReady();
        }
      })
    );

    this.subs.add(
      this.swUpdate.unrecoverable.subscribe(() => {
        this.reloadWindow();
      })
    );

    // Check for updates as soon as the app stabilizes
    this.subs.add(
      this.appRef.isStable.pipe(first((stable) => stable)).subscribe(() => {
        void this.checkForUpdate();
      })
    );

    // Re-check whenever the iPhone PWA returns to foreground or comes back online
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.onOnline);
    }

    this.intervalId = setInterval(() => {
      void this.checkForUpdate();
    }, CHECK_INTERVAL_MS);
  }

  async checkForUpdate(): Promise<boolean> {
    if (!this.swUpdate?.isEnabled) return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;

    try {
      return await this.swUpdate.checkForUpdate();
    } catch {
      return false;
    }
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    if (this.intervalId) clearInterval(this.intervalId);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.onOnline);
    }
  }

  private handleVersionReady(): void {
    if (this.audio.isPlaying()) {
      // Never interrupt active audio playback mid-track; apply once paused
      this.pendingReload = true;
      return;
    }
    this.applyPendingUpdate();
  }

  private applyPendingUpdate(): void {
    this.pendingReload = false;
    if (!this.swUpdate?.isEnabled) return;

    void this.swUpdate
      .activateUpdate()
      .catch(() => undefined)
      .finally(() => this.reloadWindow());
  }

  private reloadWindow(): void {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  }
}
