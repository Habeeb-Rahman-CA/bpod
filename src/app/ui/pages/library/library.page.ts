import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  effect,
  inject,
  signal,
  untracked,
  viewChildren,
} from '@angular/core';
import { Router } from '@angular/router';
import { Music2 } from 'lucide-angular';
import { AudioService } from '../../../core/services/audio.service';
import { LibraryService } from '../../../core/services/library.service';
import { WheelNavigationService } from '../../../core/services/wheel-navigation.service';
import { scrollItemIntoContainer } from '../../../core/utils/format.util';
import { EmptyStateComponent, PageHeaderComponent, TrackRowComponent } from '../../index';

@Component({
  selector: 'app-library',
  standalone: true,
  imports: [PageHeaderComponent, TrackRowComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 min-h-0 flex-col' },
  template: `
    <section class="flex min-h-0 flex-1 flex-col px-6 pb-2">
      <app-page-header class="shrink-0" title="Library" />

      <!-- Live Import Progress -->
      @if (library.importProgress().active) {
        <div class="glass-surface mt-3 rounded-[var(--radius-md)] px-4 py-3 text-xs" role="status">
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
        <ul class="mt-4 min-h-0 flex-1 space-y-1 overflow-y-auto">
          @for (track of library.tracks(); track track.id; let idx = $index) {
            <li #trackRow>
              <app-track-row
                [track]="track"
                [active]="audio.currentTrack()?.id === track.id"
                [focused]="focusedIndex() === idx"
              />
            </li>
          }
        </ul>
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
  protected readonly focusedIndex = signal(0);

  private readonly trackRows = viewChildren<ElementRef<HTMLElement>>('trackRow');
  private lastRotateSeq = 0;
  private lastMenuSeq = 0;

  constructor() {
    this.lastRotateSeq = this.wheelNav.rotateTick()?.seq ?? 0;
    this.lastMenuSeq = this.wheelNav.menuSeq();

    effect(() => {
      const len = this.library.tracks().length;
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

      const len = untracked(() => this.library.tracks().length);
      if (!len) return;

      const delta = tick.direction === 'cw' ? 1 : -1;
      const nextIdx = Math.min(len - 1, Math.max(0, untracked(() => this.focusedIndex()) + delta));
      this.focusedIndex.set(nextIdx);
      scrollItemIntoContainer(this.trackRows()[nextIdx]?.nativeElement);
    });

    effect(() => {
      const seq = this.wheelNav.menuSeq();
      if (seq === this.lastMenuSeq) return;
      this.lastMenuSeq = seq;
      void this.router.navigate(['/menu']);
    });
  }

  ngOnInit(): void {
    this.wheelNav.registerSelectHandler(() => {
      const list = this.library.tracks();
      if (!list.length) {
        this.wheelNav.openImportPicker();
        return;
      }
      const target = list[this.focusedIndex()];
      if (target) {
        void this.audio.playTrack(target, list).then(() => this.router.navigate(['/player']));
      }
    });
  }

  ngOnDestroy(): void {
    this.wheelNav.registerSelectHandler(null);
  }
}
