import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
  viewChildren,
} from '@angular/core';
import { Router } from '@angular/router';
import { ListMusic, Plus } from 'lucide-angular';
import { AudioService } from '../../../core/services/audio.service';
import { LibraryService } from '../../../core/services/library.service';
import { PlaylistService } from '../../../core/services/playlist.service';
import { WheelNavigationService } from '../../../core/services/wheel-navigation.service';
import { WheelListController } from '../../../core/utils/wheel-list.util';
import { TrackMetadata } from '../../../models/track.model';
import {
  EmptyStateComponent,
  ListRowComponent,
  PageHeaderComponent,
  ScrollRailComponent,
  TrackRowComponent,
} from '../../index';

@Component({
  selector: 'app-playlists',
  standalone: true,
  imports: [
    PageHeaderComponent,
    ListRowComponent,
    TrackRowComponent,
    EmptyStateComponent,
    ScrollRailComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 min-h-0 flex-col' },
  template: `
    <section class="flex min-h-0 flex-1 flex-col px-6 pb-2">
      @if (selectedPlaylist(); as activePl) {
        <app-page-header class="shrink-0" [title]="activePl.name" />

        <div class="relative mt-3 flex min-h-0 flex-1 flex-col">
          <ul class="relative min-h-0 flex-1 space-y-1 overflow-y-auto py-1.5 pr-2">
            @if (audio.currentTrack(); as current) {
              <li #listRow>
                <app-list-row
                  [label]="'Add \u201C' + current.title + '\u201D'"
                  [icon]="plusIcon"
                  [accentIcon]="true"
                  [focused]="wheelList.focusedIndex() === 0"
                />
              </li>
            }

            @for (track of activePlaylistTracks(); track track.id; let idx = $index) {
              @let rowIndex = audio.currentTrack() ? idx + 1 : idx;
              <li #listRow>
                <app-track-row
                  [track]="track"
                  [active]="audio.currentTrack()?.id === track.id"
                  [focused]="wheelList.focusedIndex() === rowIndex"
                />
              </li>
            }
          </ul>

          <app-scroll-rail
            [index]="wheelList.focusedIndex()"
            [total]="totalRows()"
            [visibleThreshold]="5"
          />
        </div>

        @if (activePlaylistTracks().length === 0 && !audio.currentTrack()) {
          <app-empty-state title="Empty playlist" />
        }
      } @else {
        <app-page-header class="shrink-0" title="Playlists" />

        <div class="relative mt-3 flex min-h-0 flex-1 flex-col">
          <ul class="relative min-h-0 flex-1 space-y-1.5 overflow-y-auto py-1.5 pr-2">
            <li #listRow>
              <app-list-row
                label="New Playlist"
                [icon]="plusIcon"
                [accentIcon]="true"
                [focused]="wheelList.focusedIndex() === 0"
              />
            </li>

            @for (playlist of playlistService.playlists(); track playlist.id; let idx = $index) {
              @let rowIndex = idx + 1;
              <li #listRow>
                <app-list-row
                  [label]="playlist.name"
                  [meta]="String(playlist.trackIds.length)"
                  [icon]="listIcon"
                  [focused]="wheelList.focusedIndex() === rowIndex"
                  [chevron]="true"
                />
              </li>
            }
          </ul>

          <app-scroll-rail
            [index]="wheelList.focusedIndex()"
            [total]="totalRows()"
            [visibleThreshold]="5"
          />
        </div>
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

  protected readonly String = String;
  protected readonly plusIcon = Plus;
  protected readonly listIcon = ListMusic;

  protected readonly selectedPlaylistId = signal<string | null>(null);
  private readonly listRows = viewChildren<ElementRef<HTMLElement>>('listRow');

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

  protected readonly totalRows = computed(() => {
    if (this.selectedPlaylist()) {
      return this.activePlaylistTracks().length + (this.audio.currentTrack() ? 1 : 0);
    }
    return this.playlistService.playlists().length + 1;
  });

  protected readonly wheelList = new WheelListController(this.wheelNav, {
    storageKey: () =>
      this.selectedPlaylistId() ? `playlist:${this.selectedPlaylistId()}` : 'playlists',
    itemCount: this.totalRows,
    rows: this.listRows,
    onSelect: (idx) => this.handleSelect(idx),
    onMenu: () => this.handleMenu(),
  });

  ngOnInit(): void {
    this.wheelList.attach();
  }

  ngOnDestroy(): void {
    this.wheelList.detach();
  }

  private handleSelect(idx: number): void {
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
          this.wheelList.restoreSavedIndex(0);
        }
      }
    }
  }

  private handleMenu(): void {
    if (this.selectedPlaylistId()) {
      this.selectedPlaylistId.set(null);
      this.wheelList.restoreSavedIndex();
    } else {
      void this.router.navigate(['/menu']);
    }
  }
}
