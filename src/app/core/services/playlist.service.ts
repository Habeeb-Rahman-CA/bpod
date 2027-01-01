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

  async renamePlaylist(id: string, name: string): Promise<void> {
    const target = this._playlists().find((p) => p.id === id);
    if (!target || !name.trim()) return;

    const updated: Playlist = {
      ...target,
      name: name.trim(),
      dateUpdated: Date.now(),
    };
    await this.db.savePlaylist(updated);
    this._playlists.update((list) => list.map((p) => (p.id === id ? updated : p)));
  }

  async deletePlaylist(id: string): Promise<void> {
    await this.db.deletePlaylist(id);
    this._playlists.update((list) => list.filter((p) => p.id !== id));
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

  async removeTrackFromPlaylist(playlistId: string, trackId: string): Promise<void> {
    const target = this._playlists().find((p) => p.id === playlistId);
    if (!target) return;

    const updated: Playlist = {
      ...target,
      trackIds: target.trackIds.filter((id) => id !== trackId),
      dateUpdated: Date.now(),
    };
    await this.db.savePlaylist(updated);
    this._playlists.update((list) => list.map((p) => (p.id === playlistId ? updated : p)));
  }

  async removeTrackFromAllPlaylists(trackId: string): Promise<void> {
    const affected = this._playlists().filter((p) => p.trackIds.includes(trackId));
    for (const playlist of affected) {
      await this.removeTrackFromPlaylist(playlist.id, trackId);
    }
  }

  async clearAllPlaylists(): Promise<void> {
    await this.db.clearPlaylists();
    this._playlists.set([]);
  }
}
