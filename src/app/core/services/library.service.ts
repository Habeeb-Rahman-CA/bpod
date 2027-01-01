import { Injectable, computed, inject, signal } from '@angular/core';
import { ImportProgress, TrackMetadata } from '../../models/track.model';
import { AudioService } from './audio.service';
import { DatabaseService, StorageQuotaError } from './database.service';
import { MetadataService } from './metadata.service';
import { PlaylistService } from './playlist.service';
import { SettingsService } from './settings.service';
import { StorageService } from './storage.service';

const IDLE_IMPORT: ImportProgress = {
  active: false,
  total: 0,
  processed: 0,
  imported: 0,
  skippedDuplicates: 0,
  failed: 0,
  currentFileName: '',
};

@Injectable({
  providedIn: 'root',
})
export class LibraryService {
  private readonly db = inject(DatabaseService);
  private readonly metadata = inject(MetadataService);
  private readonly storage = inject(StorageService);
  private readonly audio = inject(AudioService);
  private readonly settings = inject(SettingsService);
  private readonly playlists = inject(PlaylistService);

  private initialized = false;

  private readonly _tracks = signal<TrackMetadata[]>([]);
  private readonly _isLoaded = signal<boolean>(false);
  private readonly _importProgress = signal<ImportProgress>(IDLE_IMPORT);

  readonly tracks = this._tracks.asReadonly();
  readonly isLoaded = this._isLoaded.asReadonly();
  readonly importProgress = this._importProgress.asReadonly();

  readonly totalBytes = computed(() =>
    this._tracks().reduce((sum, t) => sum + (t.fileSize || 0), 0)
  );

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    // Wire IndexedDB blob loader and playback hooks into AudioService
    this.audio.setBlobResolver((id) => this.db.getTrackBlob(id));
    this.audio.setPlaybackHooks({
      onTrackStarted: (trackId) => void this.recordTrackPlayed(trackId),
      onPositionUpdate: (trackId, pos) =>
        void this.settings.update({ lastPlayedTrack: trackId, lastPlaybackPosition: pos }),
    });

    const [savedSettings, tracks] = await Promise.all([
      this.settings.initialize(),
      this.db.getAllTracks().catch(() => [] as TrackMetadata[]),
      this.playlists.initialize(),
      this.storage.refreshEstimate(),
    ]);

    tracks.sort((a, b) => b.dateAdded - a.dateAdded);
    this._tracks.set(tracks);
    this._isLoaded.set(true);

    // Restore last played track in paused state (ready to resume with one tap)
    if (tracks.length > 0 && savedSettings.lastPlayedTrack) {
      const idx = tracks.findIndex((t) => t.id === savedSettings.lastPlayedTrack);
      if (idx >= 0) {
        await this.audio.playQueue(tracks, idx, false, savedSettings.lastPlaybackPosition || 0);
      }
    }
  }

  async importFiles(fileList: FileList | File[]): Promise<ImportProgress> {
    const files = Array.from(fileList);
    if (!files.length) return IDLE_IMPORT;

    // Request persistent storage best-effort on import
    void this.storage.requestPersistence();

    const existingFingerprints = new Set(this._tracks().map((t) => t.fingerprint));
    const progress: ImportProgress = {
      active: true,
      total: files.length,
      processed: 0,
      imported: 0,
      skippedDuplicates: 0,
      failed: 0,
      currentFileName: '',
    };
    this._importProgress.set({ ...progress });

    const newlyAdded: TrackMetadata[] = [];

    for (const file of files) {
      progress.currentFileName = file.name;
      this._importProgress.set({ ...progress });

      if (!this.metadata.isSupportedAudioFile(file)) {
        progress.failed++;
        progress.processed++;
        this._importProgress.set({ ...progress });
        continue;
      }

      try {
        const extracted = await this.metadata.extract(file);

        if (existingFingerprints.has(extracted.fingerprint)) {
          progress.skippedDuplicates++;
          progress.processed++;
          this._importProgress.set({ ...progress });
          continue;
        }

        const track: TrackMetadata = {
          id: crypto.randomUUID(),
          title: extracted.title,
          artist: extracted.artist,
          album: extracted.album,
          duration: extracted.duration,
          fileName: file.name,
          fileType: file.type || this.inferMimeType(file.name),
          fileSize: file.size,
          dateAdded: Date.now(),
          playCount: 0,
          isFavorite: false,
          artwork: extracted.artwork,
          fingerprint: extracted.fingerprint,
        };

        await this.db.saveTrackWithBlob(track, file);
        existingFingerprints.add(track.fingerprint);
        newlyAdded.push(track);
        progress.imported++;
      } catch (err) {
        progress.failed++;
        if (err instanceof StorageQuotaError) {
          progress.error = err.message;
          progress.processed++;
          this._importProgress.set({ ...progress });
          break;
        }
      }

      progress.processed++;
      this._importProgress.set({ ...progress });
    }

    if (newlyAdded.length > 0) {
      const merged = [...newlyAdded.reverse(), ...this._tracks()];
      this._tracks.set(merged);

      // If nothing is loaded in the player yet, load the first imported track (paused)
      if (!this.audio.currentTrack()) {
        await this.audio.playQueue(merged, 0, false, 0);
      }
    }

    await this.storage.refreshEstimate();

    const finalState: ImportProgress = { ...progress, active: false, currentFileName: '' };
    this._importProgress.set(finalState);
    return finalState;
  }

  dismissImportStatus(): void {
    this._importProgress.set(IDLE_IMPORT);
  }

  async toggleFavorite(trackId: string): Promise<void> {
    const target = this._tracks().find((t) => t.id === trackId);
    if (!target) return;

    const updated: TrackMetadata = { ...target, isFavorite: !target.isFavorite };
    await this.db.updateTrackMetadata(updated);
    this._tracks.update((list) => list.map((t) => (t.id === trackId ? updated : t)));
    this.audio.updateTrackMetadata(updated);
  }

  async deleteTrack(trackId: string): Promise<void> {
    await this.db.deleteTrack(trackId);
    await this.playlists.removeTrackFromAllPlaylists(trackId);
    this._tracks.update((list) => list.filter((t) => t.id !== trackId));
    this.audio.removeTrackFromQueue(trackId);
    await this.storage.refreshEstimate();
  }

  async clearLibrary(): Promise<void> {
    this.audio.clearQueue();
    await this.db.clearTracksAndBlobs();
    await this.playlists.clearAllPlaylists();
    await this.settings.update({ lastPlayedTrack: null, lastPlaybackPosition: 0 });
    this._tracks.set([]);
    await this.storage.refreshEstimate();
  }

  private async recordTrackPlayed(trackId: string): Promise<void> {
    const target = this._tracks().find((t) => t.id === trackId);
    if (!target) return;

    const updated: TrackMetadata = {
      ...target,
      lastPlayed: Date.now(),
      playCount: (target.playCount || 0) + 1,
    };

    this._tracks.update((list) => list.map((t) => (t.id === trackId ? updated : t)));
    try {
      await this.db.updateTrackMetadata(updated);
      await this.settings.update({ lastPlayedTrack: trackId, lastPlaybackPosition: 0 });
    } catch {
      // Non-fatal
    }
  }

  private inferMimeType(fileName: string): string {
    const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
    switch (ext) {
      case 'mp3':
        return 'audio/mpeg';
      case 'm4a':
      case 'mp4':
        return 'audio/mp4';
      case 'aac':
        return 'audio/aac';
      case 'wav':
        return 'audio/wav';
      case 'flac':
        return 'audio/flac';
      case 'ogg':
        return 'audio/ogg';
      default:
        return 'audio/mpeg';
    }
  }
}
