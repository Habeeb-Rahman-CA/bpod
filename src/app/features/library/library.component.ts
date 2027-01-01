import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  ArrowUpDown,
  Check,
  Heart,
  ListPlus,
  LucideAngularModule,
  Music2,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-angular';
import {
  LibraryTab,
  SortDirection,
  TrackMetadata,
  TrackSortField,
} from '../../models/track.model';
import { AudioService } from '../../core/services/audio.service';
import { LibraryService } from '../../core/services/library.service';
import { PlaylistService } from '../../core/services/playlist.service';
import { formatDuration } from '../../core/utils/format.util';
import { AlbumArtworkComponent } from '../../shared/components/album-artwork/album-artwork.component';
import { GlassButtonComponent } from '../../shared/components/glass-button/glass-button.component';

@Component({
  selector: 'app-library',
  standalone: true,
  imports: [LucideAngularModule, AlbumArtworkComponent, GlassButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="flex flex-col px-5 pt-2 pb-6">
      <!-- Header -->
      <header class="flex items-center justify-between gap-3">
        <div>
          <h1 class="font-display text-[24px] font-semibold leading-tight text-[var(--text-primary)]">
            Library
          </h1>
          <p class="mt-0.5 text-xs text-[var(--text-muted)]">
            {{ library.tracks().length }}
            {{ library.tracks().length === 1 ? 'track' : 'tracks' }} stored offline
          </p>
        </div>

        <app-glass-button
          variant="accent"
          size="sm"
          [disabled]="library.importProgress().active"
          (click)="fileInput.click()"
        >
          <lucide-icon [img]="plusIcon" [size]="15" [strokeWidth]="2.2" />
          <span>{{ library.importProgress().active ? 'Importing…' : 'Import' }}</span>
        </app-glass-button>

        <input
          #fileInput
          type="file"
          multiple
          accept="audio/*,.mp3,.m4a,.aac,.wav,.flac"
          class="hidden"
          (change)="onFilesSelected($event)"
        />
      </header>

      <!-- Live Import Progress / Summary Banner -->
      @if (library.importProgress().active || library.importProgress().total > 0) {
        <div
          class="glass-surface mt-3.5 rounded-[18px] px-4 py-3 text-xs"
          role="status"
          aria-live="polite"
        >
          @if (library.importProgress().active) {
            <div class="flex items-center justify-between gap-2 text-[var(--text-primary)]">
              <span class="truncate font-medium">
                Importing {{ library.importProgress().currentFileName }}
              </span>
              <span class="tabular-nums shrink-0 text-[var(--text-muted)]">
                {{ library.importProgress().processed }} / {{ library.importProgress().total }}
              </span>
            </div>
            <div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                class="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-200"
                [style.width.%]="
                  (library.importProgress().processed / Math.max(1, library.importProgress().total)) * 100
                "
              ></div>
            </div>
          } @else {
            <div class="flex items-start justify-between gap-3">
              <div class="space-y-0.5">
                @if (library.importProgress().error; as err) {
                  <p class="font-medium text-[var(--danger)]">{{ err }}</p>
                } @else {
                  <p class="font-medium text-[var(--text-primary)]">
                    Imported {{ library.importProgress().imported }}
                    {{ library.importProgress().imported === 1 ? 'track' : 'tracks' }}
                  </p>
                }
                @if (
                  library.importProgress().skippedDuplicates > 0 ||
                  library.importProgress().failed > 0
                ) {
                  <p class="text-[var(--text-muted)]">
                    @if (library.importProgress().skippedDuplicates > 0) {
                      <span>
                        {{ library.importProgress().skippedDuplicates }} duplicate{{
                          library.importProgress().skippedDuplicates === 1 ? '' : 's'
                        }}
                        skipped
                      </span>
                    }
                    @if (
                      library.importProgress().skippedDuplicates > 0 &&
                      library.importProgress().failed > 0
                    ) {
                      <span> · </span>
                    }
                    @if (library.importProgress().failed > 0) {
                      <span>{{ library.importProgress().failed }} unsupported</span>
                    }
                  </p>
                }
              </div>
              <button
                type="button"
                (click)="library.dismissImportStatus()"
                aria-label="Dismiss import summary"
                class="cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <lucide-icon [img]="closeIcon" [size]="15" />
              </button>
            </div>
          }
        </div>
      }

      <!-- Search & Sort Controls -->
      <div class="mt-4 flex items-center gap-2">
        <div class="glass-surface relative flex flex-1 items-center rounded-full px-3.5">
          <lucide-icon
            [img]="searchIcon"
            [size]="16"
            [strokeWidth]="1.75"
            class="shrink-0 text-[var(--text-muted)]"
          />
          <input
            type="search"
            [value]="searchQuery()"
            (input)="onSearchInput($event)"
            placeholder="Search tracks or reciters"
            aria-label="Search library"
            class="h-11 w-full bg-transparent px-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          @if (searchQuery()) {
            <button
              type="button"
              (click)="searchQuery.set('')"
              aria-label="Clear search"
              class="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <lucide-icon [img]="closeIcon" [size]="14" />
            </button>
          }
        </div>

        <button
          type="button"
          (click)="cycleSortField()"
          [attr.aria-label]="'Sort by ' + sortLabel()"
          class="glass-surface glass-interactive flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-medium text-[var(--text-secondary)]"
        >
          <lucide-icon [img]="sortIcon" [size]="14" [strokeWidth]="1.8" />
          <span>{{ sortLabel() }}</span>
        </button>
      </div>

      <!-- Segmented Filter Pills -->
      <div
        class="no-select mt-3.5 flex items-center gap-1.5 overflow-x-auto pb-1"
        role="tablist"
        aria-label="Library filters"
      >
        @for (tab of tabs; track tab.id) {
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="activeTab() === tab.id"
            (click)="activeTab.set(tab.id)"
            class="shrink-0 cursor-pointer rounded-full border px-3.5 py-2 text-xs font-medium transition-colors"
            [class.bg-[var(--accent-soft)]]="activeTab() === tab.id"
            [class.text-[var(--accent-primary)]]="activeTab() === tab.id"
            [class.border-[var(--accent-border)]]="activeTab() === tab.id"
            [class.border-transparent]="activeTab() !== tab.id"
            [class.text-[var(--text-muted)]]="activeTab() !== tab.id"
          >
            {{ tab.label }}
          </button>
        }
      </div>

      <!-- Track List or Empty State -->
      @if (filteredTracks().length > 0) {
        <ul class="mt-3 divide-y divide-white/[0.05]">
          @for (track of filteredTracks(); track track.id) {
            <li class="flex items-center gap-2 py-2.5">
              <button
                type="button"
                (click)="onSelectTrack(track)"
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
                  <p class="truncate text-xs text-[var(--text-secondary)]">
                    {{ track.artist }}
                  </p>
                </div>
                <span class="tabular-nums shrink-0 text-xs text-[var(--text-muted)]">
                  {{ formatTime(track.duration) }}
                </span>
              </button>

              @if (playlists.playlists().length > 0) {
                <button
                  type="button"
                  (click)="playlistPickerTrack.set(track)"
                  aria-label="Add to playlist"
                  class="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <lucide-icon [img]="listPlusIcon" [size]="16" [strokeWidth]="1.75" />
                </button>
              }

              <button
                type="button"
                (click)="library.toggleFavorite(track.id)"
                [attr.aria-label]="track.isFavorite ? 'Remove from favourites' : 'Add to favourites'"
                class="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full"
                [class.text-[var(--accent-primary)]]="track.isFavorite"
                [class.text-[var(--text-muted)]]="!track.isFavorite"
              >
                <lucide-icon
                  [img]="heartIcon"
                  [size]="16"
                  [strokeWidth]="1.75"
                  [attr.fill]="track.isFavorite ? 'currentColor' : 'none'"
                />
              </button>

              <button
                type="button"
                (click)="library.deleteTrack(track.id)"
                aria-label="Delete track"
                class="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--danger)]"
              >
                <lucide-icon [img]="trashIcon" [size]="15" [strokeWidth]="1.75" />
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
            <lucide-icon [img]="musicIcon" [size]="24" [strokeWidth]="1.6" />
          </div>
          <h2 class="mt-4 font-display text-base font-semibold text-[var(--text-primary)]">
            {{ searchQuery() ? 'No matching tracks' : 'Your library is empty' }}
          </h2>
          <p class="mt-1.5 max-w-[240px] text-xs leading-relaxed text-[var(--text-secondary)]">
            {{
              searchQuery()
                ? 'Try searching for another title or reciter name.'
                : 'Import MP3, M4A, AAC, WAV, or FLAC files directly from your device for offline playback.'
            }}
          </p>
          @if (!searchQuery()) {
            <div class="mt-5">
              <app-glass-button variant="glass" size="md" (click)="fileInput.click()">
                <lucide-icon [img]="plusIcon" [size]="16" [strokeWidth]="2" />
                <span>Import Music</span>
              </app-glass-button>
            </div>
          }
        </div>
      }

      <!-- Add to Playlist Glass Sheet -->
      @if (playlistPickerTrack(); as targetTrack) {
        <div
          class="fixed inset-0 z-40 flex items-end justify-center bg-black/60 px-4 pb-24 backdrop-blur-sm"
          (click)="playlistPickerTrack.set(null)"
        >
          <div
            class="glass-elevated w-full max-w-[380px] rounded-[24px] p-4"
            (click)="$event.stopPropagation()"
          >
            <div class="flex items-center justify-between pb-3">
              <div class="min-w-0">
                <p class="font-display text-sm font-semibold text-[var(--text-primary)]">
                  Add to Playlist
                </p>
                <p class="truncate text-xs text-[var(--text-muted)]">{{ targetTrack.title }}</p>
              </div>
              <button
                type="button"
                (click)="playlistPickerTrack.set(null)"
                aria-label="Close"
                class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <lucide-icon [img]="closeIcon" [size]="16" />
              </button>
            </div>

            <ul class="max-h-60 space-y-1.5 overflow-y-auto">
              @for (pl of playlists.playlists(); track pl.id) {
                @let alreadyAdded = pl.trackIds.includes(targetTrack.id);
                <li>
                  <button
                    type="button"
                    (click)="onAddTrackToPlaylist(pl.id, targetTrack.id)"
                    class="flex w-full cursor-pointer items-center justify-between rounded-[14px] px-3.5 py-3 text-left text-sm transition-colors hover:bg-white/[0.06]"
                  >
                    <span class="truncate text-[var(--text-primary)]">{{ pl.name }}</span>
                    @if (alreadyAdded) {
                      <lucide-icon [img]="checkIcon" [size]="16" class="text-[var(--accent-primary)]" />
                    }
                  </button>
                </li>
              }
            </ul>
          </div>
        </div>
      }
    </section>
  `,
})
export class LibraryComponent {
  protected readonly library = inject(LibraryService);
  protected readonly audio = inject(AudioService);
  protected readonly playlists = inject(PlaylistService);
  private readonly router = inject(Router);

  protected readonly Math = Math;
  protected readonly plusIcon = Plus;
  protected readonly searchIcon = Search;
  protected readonly sortIcon = ArrowUpDown;
  protected readonly musicIcon = Music2;
  protected readonly heartIcon = Heart;
  protected readonly trashIcon = Trash2;
  protected readonly closeIcon = X;
  protected readonly listPlusIcon = ListPlus;
  protected readonly checkIcon = Check;

  protected readonly tabs: { id: LibraryTab; label: string }[] = [
    { id: 'all', label: 'All Songs' },
    { id: 'recent', label: 'Recently Added' },
    { id: 'played', label: 'Recently Played' },
    { id: 'favorites', label: 'Favourites' },
  ];

  protected readonly activeTab = signal<LibraryTab>('all');
  protected readonly searchQuery = signal('');
  protected readonly sortField = signal<TrackSortField>('dateAdded');
  protected readonly sortDirection = signal<SortDirection>('desc');
  protected readonly playlistPickerTrack = signal<TrackMetadata | null>(null);

  protected readonly sortLabel = computed(() => {
    switch (this.sortField()) {
      case 'title':
        return 'Title';
      case 'artist':
        return 'Artist';
      case 'dateAdded':
        return 'Date';
    }
  });

  protected readonly filteredTracks = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const tab = this.activeTab();
    const field = this.sortField();
    const dir = this.sortDirection() === 'asc' ? 1 : -1;

    let list = [...this.library.tracks()];

    if (tab === 'favorites') {
      list = list.filter((t) => t.isFavorite);
    } else if (tab === 'played') {
      list = list
        .filter((t) => !!t.lastPlayed)
        .sort((a, b) => (b.lastPlayed ?? 0) - (a.lastPlayed ?? 0));
    } else if (tab === 'recent') {
      list = list.sort((a, b) => b.dateAdded - a.dateAdded);
    }

    if (query) {
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(query) ||
          t.artist.toLowerCase().includes(query) ||
          t.album.toLowerCase().includes(query)
      );
    }

    if (tab === 'all' || tab === 'favorites') {
      list.sort((a, b) => {
        if (field === 'dateAdded') return (a.dateAdded - b.dateAdded) * dir;
        return a[field].localeCompare(b[field]) * dir;
      });
    }

    return list;
  });

  protected formatTime(sec: number): string {
    return formatDuration(sec);
  }

  protected onSearchInput(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
  }

  protected cycleSortField(): void {
    const order: TrackSortField[] = ['dateAdded', 'title', 'artist'];
    const next = order[(order.indexOf(this.sortField()) + 1) % order.length];
    this.sortField.set(next);
    this.sortDirection.set(next === 'dateAdded' ? 'desc' : 'asc');
  }

  protected async onFilesSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      await this.library.importFiles(input.files);
      input.value = '';
    }
  }

  protected async onSelectTrack(track: TrackMetadata): Promise<void> {
    await this.audio.playTrack(track, this.filteredTracks());
    void this.router.navigate(['/player']);
  }

  protected async onAddTrackToPlaylist(playlistId: string, trackId: string): Promise<void> {
    await this.playlists.addTrackToPlaylist(playlistId, trackId);
    this.playlistPickerTrack.set(null);
  }
}
