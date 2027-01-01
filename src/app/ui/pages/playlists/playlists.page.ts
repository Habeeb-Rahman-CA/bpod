import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChildren,
} from '@angular/core';
import { Router } from '@angular/router';
import { ChevronRight, ListMusic, LucideAngularModule, Plus } from 'lucide-angular';
import { AudioService } from '../../../core/services/audio.service';
import { LibraryService } from '../../../core/services/library.service';
import { PlaylistService } from '../../../core/services/playlist.service';
import { WheelNavigationService } from '../../../core/services/wheel-navigation.service';
import { scrollItemIntoContainer } from '../../../core/utils/format.util';
import { TrackMetadata } from '../../../models/track.model';
import { EmptyStateComponent, PageHeaderComponent, TrackRowComponent } from '../../index';

@Component({
  selector: 'app-playlists',
  standalone: true,
  imports: [LucideAngularModule, PageHeaderComponent, TrackRowComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 min-h-0 flex-col' },
  template: `
    <section class="flex min-h-0 flex-1 flex-col px-6 pb-2">
      @if (selectedPlaylist(); as activePl) {
        <app-page-header class="shrink-0" [title]="activePl.name" />

        <ul class="mt-4 min-h-0 flex-1 space-y-1 overflow-y-auto">
          @if (audio.currentTrack(); as current) {
            <li
              #listRow
              class="flex items-center justify-between rounded-[var(--radius-sm)] border border-transparent px-3.5 py-3 transition-colors duration-150"
              [class.glass-row-focused]="focusedIndex() === 0"
            >
              <div class="flex min-w-0 items-center gap-3">
                <lucide-icon [img]="plusIcon" [size]="17" [strokeWidth]="2" class="text-[var(--accent-primary)]" />
                <span class="truncate text-[15px] font-medium text-[var(--text-primary)]">
                  Add "{{ current.title }}"
                </span>
              </div>
            </li>
          }

          @for (track of activePlaylistTracks(); track track.id; let idx = $index) {
            @let rowIndex = audio.currentTrack() ? idx + 1 : idx;
            <li #listRow>
              <app-track-row
                [track]="track"
                [active]="audio.currentTrack()?.id === track.id"
                [focused]="focusedIndex() === rowIndex"
              />
            </li>
          }
        </ul>

        @if (activePlaylistTracks().length === 0 && !audio.currentTrack()) {
          <app-empty-state title="Empty playlist" />
        }
      } @else {
        <app-page-header class="shrink-0" title="Playlists" />

        <ul class="mt-4 min-h-0 flex-1 space-y-1.5 overflow-y-auto">
          <!-- Auto-named playlist creator (zero keyboard) -->
          <li
            #listRow
            class="flex items-center justify-between rounded-[var(--radius-md)] border border-transparent px-4 py-4 transition-colors duration-150"
            [class.glass-row-focused]="focusedIndex() === 0"
          >
            <div class="flex items-center gap-3.5">
              <lucide-icon [img]="plusIcon" [size]="20" [strokeWidth]="2" class="text-[var(--accent-primary)]" />
              <span class="text-[18px] font-medium tracking-[-0.016em] text-[var(--text-primary)]">
                New Playlist
              </span>
            </div>
          </li>

          @for (playlist of playlistService.playlists(); track playlist.id; let idx = $index) {
            @let rowIndex = idx + 1;
            <li
              #listRow
              class="flex w-full items-center justify-between rounded-[var(--radius-md)] border border-transparent px-4 py-4 transition-colors duration-150"
              [class.glass-row-focused]="focusedIndex() === rowIndex"
            >
              <div class="flex min-w-0 items-center gap-3.5">
                <lucide-icon
                  [img]="listIcon"
                  [size]="20"
                  [strokeWidth]="1.9"
                  [class.text-[var(--accent-primary)]]="focusedIndex() === rowIndex"
                  [class.text-[var(--text-muted)]]="focusedIndex() !== rowIndex"
                />
                <span class="truncate text-[18px] font-medium tracking-[-0.016em] text-[var(--text-primary)]">
                  {{ playlist.name }}
                </span>
              </div>
              <div class="flex shrink-0 items-center gap-2 text-[14px] text-[var(--text-muted)]">
                <span class="tabular-nums">{{ playlist.trackIds.length }}</span>
                <lucide-icon [img]="chevronIcon" [size]="18" />
              </div>
            </li>
          }
        </ul>
      }
    </section>
  `,
})
export class PlaylistsComponent implements OnInit, OnDestroy {
  protected readonly playlistService = inject(PlaylistService);
  protected readonly library = inject(LibraryService);
  protected readonly audio = inject(AudioService);
  private readonly wheelNav = inject(WheelNavigationService);
  private readonly router = inject(Router);

  protected readonly plusIcon = Plus;
  protected readonly listIcon = ListMusic;
  protected readonly chevronIcon = ChevronRight;

  protected readonly selectedPlaylistId = signal<string | null>(null);
  protected readonly focusedIndex = signal(0);

  private readonly listRows = viewChildren<ElementRef<HTMLElement>>('listRow');
  private lastRotateSeq = 0;
  private lastMenuSeq = 0;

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

  private readonly totalRows = computed(() => {
    if (this.selectedPlaylist()) {
      return this.activePlaylistTracks().length + (this.audio.currentTrack() ? 1 : 0);
    }
    return this.playlistService.playlists().length + 1;
  });

  constructor() {
    this.lastRotateSeq = this.wheelNav.rotateTick()?.seq ?? 0;
    this.lastMenuSeq = this.wheelNav.menuSeq();

    effect(() => {
      const len = this.totalRows();
      const idx = untracked(() => this.focusedIndex());
      if (len === 0) {
        this.focusedIndex.set(0);
      } else if (idx >= len) {
        this.focusedIndex.set(len - 1);
      }
    });

    effect(() => {
      const tick = this.wheelNav.rotateTick();
      if (!tick || tick.seq === this.lastRotateSeq) return;
      this.lastRotateSeq = tick.seq;

      const len = untracked(() => this.totalRows());
      if (!len) return;

      const delta = tick.direction === 'cw' ? 1 : -1;
      const nextIdx = Math.min(len - 1, Math.max(0, untracked(() => this.focusedIndex()) + delta));
      this.focusedIndex.set(nextIdx);
      scrollItemIntoContainer(this.listRows()[nextIdx]?.nativeElement);
    });

    effect(() => {
      const seq = this.wheelNav.menuSeq();
      if (seq === this.lastMenuSeq) return;
      this.lastMenuSeq = seq;

      if (untracked(() => this.selectedPlaylistId())) {
        this.selectedPlaylistId.set(null);
        this.focusedIndex.set(0);
      } else {
        void this.router.navigate(['/menu']);
      }
    });
  }

  ngOnInit(): void {
    this.wheelNav.registerSelectHandler(() => {
      const idx = this.focusedIndex();
      const activePl = this.selectedPlaylist();

      if (activePl) {
        const hasCurrent = !!this.audio.currentTrack();
        if (hasCurrent && idx === 0) {
          const current = this.audio.currentTrack();
          if (current) {
            void this.playlistService.addTrackToPlaylist(activePl.id, current.id);
          }
          return;
        }
        const trackIdx = hasCurrent ? idx - 1 : idx;
        const tracks = this.activePlaylistTracks();
        if (tracks[trackIdx]) {
          void this.audio
            .playQueue(tracks, trackIdx, true, 0)
            .then(() => this.router.navigate(['/player']));
        }
      } else {
        if (idx === 0) {
          const nextNum = this.playlistService.playlists().length + 1;
          void this.playlistService.createPlaylist(`Playlist ${nextNum}`);
        } else {
          const pl = this.playlistService.playlists()[idx - 1];
          if (pl) {
            this.selectedPlaylistId.set(pl.id);
            this.focusedIndex.set(0);
          }
        }
      }
    });
  }

  ngOnDestroy(): void {
    this.wheelNav.registerSelectHandler(null);
  }
}
