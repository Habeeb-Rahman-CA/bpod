import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import {
  ArrowUpDown,
  Heart,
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
            {{ tracks().length }} {{ tracks().length === 1 ? 'track' : 'tracks' }} stored offline
          </p>
        </div>

        <app-glass-button variant="accent" size="sm" (click)="fileInput.click()">
          <lucide-icon [img]="plusIcon" [size]="15" [strokeWidth]="2.2" />
          <span>Import</span>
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

      <!-- Phase notice when files picked before Phase 4 IndexedDB is wired -->
      @if (notice()) {
        <div
          class="glass-surface mt-3 flex items-center justify-between gap-3 rounded-[16px] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]"
        >
          <span>{{ notice() }}</span>
          <button
            type="button"
            (click)="notice.set(null)"
            aria-label="Dismiss notice"
            class="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <lucide-icon [img]="closeIcon" [size]="14" />
          </button>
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
              class="flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)]"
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
            class="shrink-0 cursor-pointer rounded-full px-3.5 py-2 text-xs font-medium transition-colors"
            [class.bg-[var(--accent-soft)]]="activeTab() === tab.id"
            [class.text-[var(--accent-primary)]]="activeTab() === tab.id"
            [class.border]="true"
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
            <li class="flex items-center gap-3 py-2.5">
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
                  <p class="truncate text-[14px] font-medium text-[var(--text-primary)]">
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

              <button
                type="button"
                (click)="onToggleFavorite(track)"
                [attr.aria-label]="track.isFavorite ? 'Remove from favourites' : 'Add to favourites'"
                class="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full"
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
                (click)="onDeleteTrack(track)"
                aria-label="Delete track"
                class="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--danger)]"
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
    </section>
  `,
})
export class LibraryComponent {
  protected readonly plusIcon = Plus;
  protected readonly searchIcon = Search;
  protected readonly sortIcon = ArrowUpDown;
  protected readonly musicIcon = Music2;
  protected readonly heartIcon = Heart;
  protected readonly trashIcon = Trash2;
  protected readonly closeIcon = X;

  protected readonly tabs: { id: LibraryTab; label: string }[] = [
    { id: 'all', label: 'All Songs' },
    { id: 'recent', label: 'Recently Added' },
    { id: 'played', label: 'Recently Played' },
    { id: 'favorites', label: 'Favourites' },
  ];

  protected readonly tracks = signal<TrackMetadata[]>([]);
  protected readonly activeTab = signal<LibraryTab>('all');
  protected readonly searchQuery = signal('');
  protected readonly sortField = signal<TrackSortField>('dateAdded');
  protected readonly sortDirection = signal<SortDirection>('desc');
  protected readonly notice = signal<string | null>(null);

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

    let list = [...this.tracks()];

    if (tab === 'favorites') {
      list = list.filter((t) => t.isFavorite);
    } else if (tab === 'played') {
      list = list.filter((t) => !!t.lastPlayed).sort((a, b) => (b.lastPlayed ?? 0) - (a.lastPlayed ?? 0));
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

  protected onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const count = input.files?.length ?? 0;
    if (count > 0) {
      this.notice.set(
        `Selected ${count} file${count === 1 ? '' : 's'}. IndexedDB storage and metadata extraction will be wired in Phase 4.`
      );
      input.value = '';
    }
  }

  protected onSelectTrack(_track: TrackMetadata): void {
    // Wired to AudioService in Phase 3
  }

  protected onToggleFavorite(_track: TrackMetadata): void {
    // Wired to LibraryService in Phase 4
  }

  protected onDeleteTrack(_track: TrackMetadata): void {
    // Wired to LibraryService in Phase 4
  }
}
