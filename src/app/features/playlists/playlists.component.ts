import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  ChevronLeft,
  ChevronRight,
  ListMusic,
  LucideAngularModule,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-angular';
import { AudioService } from '../../core/services/audio.service';
import { LibraryService } from '../../core/services/library.service';
import { PlaylistService } from '../../core/services/playlist.service';
import { formatDuration } from '../../core/utils/format.util';
import { TrackMetadata } from '../../models/track.model';
import { AlbumArtworkComponent } from '../../shared/components/album-artwork/album-artwork.component';
import { GlassButtonComponent } from '../../shared/components/glass-button/glass-button.component';

@Component({
  selector: 'app-playlists',
  standalone: true,
  imports: [LucideAngularModule, GlassButtonComponent, AlbumArtworkComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="flex flex-col px-5 pt-2 pb-6">
      @if (selectedPlaylist(); as activePl) {
        <!-- Playlist Detail View -->
        <header class="flex items-center justify-between gap-2">
          <button
            type="button"
            (click)="selectedPlaylistId.set(null)"
            class="flex h-10 cursor-pointer items-center gap-1 rounded-full pr-3 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <lucide-icon [img]="backIcon" [size]="18" />
            <span>Playlists</span>
          </button>

          <button
            type="button"
            (click)="onDeletePlaylist(activePl.id)"
            aria-label="Delete playlist"
            class="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--danger)]"
          >
            <lucide-icon [img]="trashIcon" [size]="17" />
          </button>
        </header>

        <div class="mt-3 flex items-end justify-between gap-3">
          <div class="min-w-0">
            <h1 class="truncate font-display text-[24px] font-semibold text-[var(--text-primary)]">
              {{ activePl.name }}
            </h1>
            <p class="mt-0.5 text-xs text-[var(--text-muted)]">
              {{ activePlaylistTracks().length }}
              {{ activePlaylistTracks().length === 1 ? 'track' : 'tracks' }}
            </p>
          </div>

          @if (activePlaylistTracks().length > 0) {
            <app-glass-button variant="accent" size="sm" (click)="onPlayPlaylist(0)">
              <lucide-icon [img]="playIcon" [size]="14" [strokeWidth]="2.2" />
              <span>Play</span>
            </app-glass-button>
          }
        </div>

        @if (activePlaylistTracks().length > 0) {
          <ul class="mt-5 divide-y divide-white/[0.05]">
            @for (track of activePlaylistTracks(); track track.id; let idx = $index) {
              <li class="flex items-center gap-2 py-2.5">
                <button
                  type="button"
                  (click)="onPlayPlaylist(idx)"
                  class="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                >
                  <app-album-artwork
                    [src]="track.artwork"
                    [seed]="track.title"
                    [alt]="track.title"
                    size="xs"
                  />
                  <div class="min-w-0 flex-1">
                    <p
                      class="truncate text-[14px] font-medium"
                      [class.text-[var(--accent-primary)]]="audio.currentTrack()?.id === track.id"
                      [class.text-[var(--text-primary)]]="audio.currentTrack()?.id !== track.id"
                    >
                      {{ track.title }}
                    </p>
                    <p class="truncate text-xs text-[var(--text-secondary)]">{{ track.artist }}</p>
                  </div>
                  <span class="tabular-nums shrink-0 text-xs text-[var(--text-muted)]">
                    {{ formatTime(track.duration) }}
                  </span>
                </button>
                <button
                  type="button"
                  (click)="playlistService.removeTrackFromPlaylist(activePl.id, track.id)"
                  aria-label="Remove from playlist"
                  class="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--danger)]"
                >
                  <lucide-icon [img]="closeIcon" [size]="15" />
                </button>
              </li>
            }
          </ul>
        } @else {
          <div
            class="mt-8 rounded-[20px] border border-white/[0.06] bg-white/[0.02] px-6 py-10 text-center"
          >
            <p class="text-sm font-medium text-[var(--text-primary)]">No tracks in this playlist</p>
            <p class="mt-1 text-xs text-[var(--text-secondary)]">
              Add tracks from your Library using the playlist icon on any song.
            </p>
          </div>
        }
      } @else {
        <!-- Playlists Overview -->
        <header class="flex items-center justify-between gap-3">
          <div>
            <h1 class="font-display text-[24px] font-semibold leading-tight text-[var(--text-primary)]">
              Playlists
            </h1>
            <p class="mt-0.5 text-xs text-[var(--text-muted)]">
              {{ playlistService.playlists().length }}
              {{ playlistService.playlists().length === 1 ? 'playlist' : 'playlists' }}
            </p>
          </div>

          <app-glass-button variant="glass" size="sm" (click)="showCreateForm.set(!showCreateForm())">
            <lucide-icon [img]="showCreateForm() ? closeIcon : plusIcon" [size]="15" [strokeWidth]="2" />
            <span>{{ showCreateForm() ? 'Cancel' : 'New' }}</span>
          </app-glass-button>
        </header>

        <!-- Inline Playlist Creator -->
        @if (showCreateForm()) {
          <form
            (submit)="onCreatePlaylist($event)"
            class="glass-elevated mt-4 flex flex-col gap-3 rounded-[20px] p-4"
          >
            <label for="playlist-name" class="text-xs font-medium text-[var(--text-secondary)]">
              Playlist name
            </label>
            <input
              id="playlist-name"
              type="text"
              [value]="newPlaylistName()"
              (input)="onNameInput($event)"
              placeholder="e.g. Morning Adhkar, Surah Al-Kahf"
              maxlength="60"
              class="h-11 rounded-[14px] border border-white/[0.1] bg-black/25 px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-border)] focus:outline-none"
            />
            <div class="flex justify-end">
              <app-glass-button
                type="submit"
                variant="accent"
                size="sm"
                [disabled]="!newPlaylistName().trim()"
              >
                Create Playlist
              </app-glass-button>
            </div>
          </form>
        }

        @if (playlistService.playlists().length > 0) {
          <ul class="mt-5 space-y-2.5">
            @for (playlist of playlistService.playlists(); track playlist.id) {
              <li>
                <button
                  type="button"
                  (click)="selectedPlaylistId.set(playlist.id)"
                  class="glass-surface glass-interactive flex w-full cursor-pointer items-center justify-between rounded-[18px] px-4 py-3.5 text-left"
                >
                  <div class="flex min-w-0 items-center gap-3.5">
                    <div
                      class="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                    >
                      <lucide-icon [img]="listIcon" [size]="20" [strokeWidth]="1.75" />
                    </div>
                    <div class="min-w-0">
                      <p class="truncate text-[15px] font-medium text-[var(--text-primary)]">
                        {{ playlist.name }}
                      </p>
                      <p class="text-xs text-[var(--text-muted)]">
                        {{ playlist.trackIds.length }}
                        {{ playlist.trackIds.length === 1 ? 'track' : 'tracks' }}
                      </p>
                    </div>
                  </div>
                  <lucide-icon [img]="chevronIcon" [size]="18" class="text-[var(--text-muted)]" />
                </button>
              </li>
            }
          </ul>
        } @else {
          <div
            class="mt-10 flex flex-col items-center justify-center rounded-[24px] border border-white/[0.06] bg-white/[0.02] px-6 py-12 text-center"
          >
            <div
              class="glass-surface flex h-14 w-14 items-center justify-center rounded-full text-[var(--accent-primary)]"
            >
              <lucide-icon [img]="listIcon" [size]="24" [strokeWidth]="1.6" />
            </div>
            <h2 class="mt-4 font-display text-base font-semibold text-[var(--text-primary)]">
              No playlists yet
            </h2>
            <p class="mt-1.5 max-w-[240px] text-xs leading-relaxed text-[var(--text-secondary)]">
              Organize your recitations and nasheeds into distraction-free offline playlists.
            </p>
            <div class="mt-5">
              <app-glass-button variant="glass" size="md" (click)="showCreateForm.set(true)">
                <lucide-icon [img]="plusIcon" [size]="16" [strokeWidth]="2" />
                <span>Create Playlist</span>
              </app-glass-button>
            </div>
          </div>
        }
      }
    </section>
  `,
})
export class PlaylistsComponent {
  protected readonly playlistService = inject(PlaylistService);
  protected readonly library = inject(LibraryService);
  protected readonly audio = inject(AudioService);
  private readonly router = inject(Router);

  protected readonly plusIcon = Plus;
  protected readonly closeIcon = X;
  protected readonly listIcon = ListMusic;
  protected readonly chevronIcon = ChevronRight;
  protected readonly backIcon = ChevronLeft;
  protected readonly playIcon = Play;
  protected readonly trashIcon = Trash2;

  protected readonly showCreateForm = signal(false);
  protected readonly newPlaylistName = signal('');
  protected readonly selectedPlaylistId = signal<string | null>(null);

  protected readonly selectedPlaylist = computed(() => {
    const id = this.selectedPlaylistId();
    if (!id) return null;
    return this.playlistService.playlists().find((p) => p.id === id) ?? null;
  });

  protected readonly activePlaylistTracks = computed<TrackMetadata[]>(() => {
    const pl = this.selectedPlaylist();
    if (!pl) return [];
    const trackMap = new Map(this.library.tracks().map((t) => [t.id, t]));
    return pl.trackIds
      .map((id) => trackMap.get(id))
      .filter((t): t is TrackMetadata => !!t);
  });

  protected formatTime(sec: number): string {
    return formatDuration(sec);
  }

  protected onNameInput(event: Event): void {
    this.newPlaylistName.set((event.target as HTMLInputElement).value);
  }

  protected async onCreatePlaylist(event: Event): Promise<void> {
    event.preventDefault();
    const name = this.newPlaylistName().trim();
    if (!name) return;

    await this.playlistService.createPlaylist(name);
    this.newPlaylistName.set('');
    this.showCreateForm.set(false);
  }

  protected async onPlayPlaylist(startIndex: number): Promise<void> {
    const tracks = this.activePlaylistTracks();
    if (!tracks.length) return;
    await this.audio.playQueue(tracks, startIndex, true, 0);
    void this.router.navigate(['/player']);
  }

  protected async onDeletePlaylist(id: string): Promise<void> {
    await this.playlistService.deletePlaylist(id);
    this.selectedPlaylistId.set(null);
  }
}
