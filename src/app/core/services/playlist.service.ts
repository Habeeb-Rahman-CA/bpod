import { Injectable, inject, signal } from '@angular/core';
import { Playlist } from '../../models/playlist.model';
import { DatabaseService } from './database.service';

@Injectable({
  providedIn: 'root',
})
export class PlaylistService {
  private readonly db = inject(DatabaseService);

  private readonly _playlists = signal<Playlist[]>([]);
  readonly playlists = this._playlists.asReadonly();

  async initialize(): Promise<void> {
    try {
      const saved = await this.db.getAllPlaylists();
      saved.sort((a, b) => b.dateCreated - a.dateCreated);
      this._playlists.set(saved);
    } catch {
      this._playlists.set([]);
    }
  }

  async createPlaylist(name: string): Promise<Playlist> {
    const trimmed = name.trim();
    const playlist: Playlist = {
      id: crypto.randomUUID(),
      name: trimmed,
      trackIds: [],
      dateCreated: Date.now(),
      dateUpdated: Date.now(),
    };

    await this.db.savePlaylist(playlist);
    this._playlists.update((list) => [playlist, ...list]);
    return playlist;
  }

  async addTrackToPlaylist(playlistId: string, trackId: string): Promise<boolean> {
    const target = this._playlists().find((p) => p.id === playlistId);
    if (!target) return false;
    if (target.trackIds.includes(trackId)) return false;

    const updated: Playlist = {
      ...target,
      trackIds: [...target.trackIds, trackId],
      dateUpdated: Date.now(),
    };
    await this.db.savePlaylist(updated);
    this._playlists.update((list) => list.map((p) => (p.id === playlistId ? updated : p)));
    return true;
  }

  async clearAllPlaylists(): Promise<void> {
    await this.db.clearPlaylists();
    this._playlists.set([]);
  }
}
