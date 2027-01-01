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
import {
  ChevronRight,
  Disc3,
  Library,
  ListMusic,
  LucideAngularModule,
  LucideIconData,
  Plus,
  Settings,
} from 'lucide-angular';
import { AudioService } from '../../../core/services/audio.service';
import { LibraryService } from '../../../core/services/library.service';
import { PlaylistService } from '../../../core/services/playlist.service';
import { WheelNavigationService } from '../../../core/services/wheel-navigation.service';

interface MenuEntry {
  id: string;
  label: string;
  meta: string;
  icon: LucideIconData;
  action: () => void;
}

@Component({
  selector: 'app-menu',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="flex flex-col px-5 pt-2 pb-4">
      <header class="mb-5 px-2">
        <span
          class="bpod-wordmark font-display text-[26px] leading-none tracking-[-0.035em]"
          aria-label="bPod"
        ><span class="font-normal">b</span><span class="font-semibold">Pod</span></span>
      </header>

      <ul class="space-y-1" role="menu" aria-label="bPod main menu">
        @for (item of menuItems(); track item.id; let idx = $index) {
          <li
            #menuRow
            role="menuitem"
            class="flex w-full items-center justify-between rounded-[var(--radius-sm)] border border-transparent px-3.5 py-3.5 transition-colors duration-150"
            [class.glass-row-focused]="focusedIndex() === idx"
            [class.text-[var(--text-primary)]]="focusedIndex() === idx"
            [class.text-[var(--text-secondary)]]="focusedIndex() !== idx"
          >
            <div class="flex items-center gap-3.5">
              <lucide-icon
                [img]="item.icon"
                [size]="19"
                [strokeWidth]="1.9"
                [class.text-[var(--accent-primary)]]="focusedIndex() === idx"
                [class.text-[var(--text-muted)]]="focusedIndex() !== idx"
              />
              <span class="text-[17px] font-medium tracking-[-0.018em]">
                {{ item.label }}
              </span>
            </div>

            <div class="flex items-center gap-1.5 text-[13px] text-[var(--text-muted)]">
              @if (item.meta) {
                <span class="tabular-nums">{{ item.meta }}</span>
              }
              <lucide-icon [img]="chevronIcon" [size]="16" />
            </div>
          </li>
        }
      </ul>
    </section>
  `,
})
export class MenuComponent implements OnInit, OnDestroy {
  private readonly audio = inject(AudioService);
  private readonly library = inject(LibraryService);
  private readonly playlists = inject(PlaylistService);
  private readonly wheelNav = inject(WheelNavigationService);
  private readonly router = inject(Router);

  protected readonly chevronIcon = ChevronRight;
  protected readonly focusedIndex = signal(0);

  private readonly menuRows = viewChildren<ElementRef<HTMLElement>>('menuRow');
  private lastRotateSeq = 0;
  private lastMenuSeq = 0;

  protected readonly menuItems = computed<MenuEntry[]>(() => {
    const tracks = this.library.tracks().length;
    const playlists = this.playlists.playlists().length;

    return [
      {
        id: 'player',
        label: 'Now Playing',
        meta: this.audio.isPlaying() ? 'Playing' : '',
        icon: Disc3,
        action: () => void this.router.navigate(['/player']),
      },
      {
        id: 'library',
        label: 'Library',
        meta: tracks > 0 ? String(tracks) : '',
        icon: Library,
        action: () => void this.router.navigate(['/library']),
      },
      {
        id: 'playlists',
        label: 'Playlists',
        meta: playlists > 0 ? String(playlists) : '',
        icon: ListMusic,
        action: () => void this.router.navigate(['/playlists']),
      },
      {
        id: 'import',
        label: 'Import Music',
        meta: this.library.importProgress().active ? 'Importing…' : '',
        icon: Plus,
        action: () => this.wheelNav.openImportPicker(),
      },
      {
        id: 'settings',
        label: 'Settings',
        meta: '',
        icon: Settings,
        action: () => void this.router.navigate(['/settings']),
      },
    ];
  });

  constructor() {
    this.lastRotateSeq = this.wheelNav.rotateTick()?.seq ?? 0;
    this.lastMenuSeq = this.wheelNav.menuSeq();

    effect(() => {
      const tick = this.wheelNav.rotateTick();
      if (!tick || tick.seq === this.lastRotateSeq) return;
      this.lastRotateSeq = tick.seq;

      const len = untracked(() => this.menuItems().length);
      const delta = tick.direction === 'cw' ? 1 : -1;
      const nextIdx = Math.min(len - 1, Math.max(0, untracked(() => this.focusedIndex()) + delta));
      this.focusedIndex.set(nextIdx);
      this.menuRows()[nextIdx]?.nativeElement?.scrollIntoView({
        block: 'nearest',
        behavior: 'smooth',
      });
    });

    effect(() => {
      const seq = this.wheelNav.menuSeq();
      if (seq === this.lastMenuSeq) return;
      this.lastMenuSeq = seq;
      void this.router.navigate(['/player']);
    });
  }

  ngOnInit(): void {
    // Synchronous handler preserves iOS user activation for Import Music file picker
    this.wheelNav.registerSelectHandler(() => {
      const target = this.menuItems()[this.focusedIndex()];
      target?.action();
    });
  }

  ngOnDestroy(): void {
    this.wheelNav.registerSelectHandler(null);
  }
}
