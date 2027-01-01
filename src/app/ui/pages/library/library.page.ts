import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  computed,
  inject,
  viewChildren,
} from '@angular/core';
import { Router } from '@angular/router';
import { Music2 } from 'lucide-angular';
import { AudioService } from '../../../core/services/audio.service';
import { LibraryService } from '../../../core/services/library.service';
import { WheelNavigationService } from '../../../core/services/wheel-navigation.service';
import { WheelListController } from '../../../core/utils/wheel-list.util';
import {
  EmptyStateComponent,
  PageHeaderComponent,
  ScrollRailComponent,
  TrackRowComponent,
} from '../../index';

@Component({
  selector: 'app-library',
  standalone: true,
  imports: [PageHeaderComponent, TrackRowComponent, EmptyStateComponent, ScrollRailComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 min-h-0 flex-col' },
  template: `
    <section class="flex min-h-0 flex-1 flex-col px-6 pb-2">
      <app-page-header class="shrink-0" title="Library" />

      <!-- Live Import Progress -->
      @if (library.importProgress().active) {
        <div
          class="glass-surface mt-3 shrink-0 rounded-[var(--radius-md)] px-4 py-3 text-xs"
          role="status"
        >
          <div class="flex items-center justify-between gap-2 text-[var(--text-primary)]">
            <span class="truncate font-medium">
              Importing {{ library.importProgress().currentFileName }}
            </span>
            <span class="tabular-nums shrink-0 text-[var(--text-muted)]">
              {{ library.importProgress().processed }} / {{ library.importProgress().total }}
            </span>
          </div>
          <div class="mt-2 h-1 w-full overflow-hidden rounded-full bg-[var(--glass-rail)]">
            <div
              class="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-200"
              [style.width.%]="
                (library.importProgress().processed / Math.max(1, library.importProgress().total)) * 100
              "
            ></div>
          </div>
        </div>
      }

      <!-- Pure Wheel-Navigable Track List -->
      @if (library.tracks().length > 0) {
        <div class="relative mt-3 flex min-h-0 flex-1 flex-col">
          <ul class="relative min-h-0 flex-1 space-y-1 overflow-y-auto py-1.5 pr-2">
            @for (track of library.tracks(); track track.id; let idx = $index) {
              <li #trackRow>
                <app-track-row
                  [track]="track"
                  [active]="audio.currentTrack()?.id === track.id"
                  [focused]="wheelList.focusedIndex() === idx"
                />
              </li>
            }
          </ul>

          <app-scroll-rail
            [index]="wheelList.focusedIndex()"
            [total]="library.tracks().length"
            [visibleThreshold]="5"
          />
        </div>
      } @else {
        <app-empty-state
          [icon]="musicIcon"
          title="No tracks yet"
          description="Press Center to import audio files"
        />
      }
    </section>
  `,
})
export class LibraryComponent implements OnInit, OnDestroy {
  protected readonly library = inject(LibraryService);
  protected readonly audio = inject(AudioService);
  private readonly wheelNav = inject(WheelNavigationService);
  private readonly router = inject(Router);

  protected readonly Math = Math;
  protected readonly musicIcon = Music2;
  private readonly trackRows = viewChildren<ElementRef<HTMLElement>>('trackRow');

  protected readonly wheelList = new WheelListController(this.wheelNav, {
    storageKey: () => 'library',
    itemCount: computed(() => this.library.tracks().length),
    rows: this.trackRows,
    onSelect: (idx) => {
      const list = this.library.tracks();
      if (!list.length) {
        this.wheelNav.openImportPicker();
        return;
      }
      const target = list[idx];
      if (target) {
        void this.audio.playTrack(target, list).then(() => this.router.navigate(['/player']));
      }
    },
    onMenu: () => void this.router.navigate(['/menu']),
  });

  ngOnInit(): void {
    // If a track is currently playing, jump focus right to it on entry
    const activeId = this.audio.currentTrack()?.id;
    if (activeId) {
      const activeIdx = this.library.tracks().findIndex((t) => t.id === activeId);
      if (activeIdx >= 0) {
        this.wheelList.restoreSavedIndex(activeIdx);
      }
    }
    this.wheelList.attach();
  }

  ngOnDestroy(): void {
    this.wheelList.detach();
  }
}
