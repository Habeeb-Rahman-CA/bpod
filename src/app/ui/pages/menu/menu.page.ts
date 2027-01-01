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
import { WheelListController } from '../../../core/utils/wheel-list.util';
import { ScrollRailComponent, TopBarComponent } from '../../index';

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
  imports: [LucideAngularModule, TopBarComponent, ScrollRailComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 min-h-0 flex-col' },
  template: `
    <section class="flex min-h-0 flex-1 flex-col px-6 pb-2">
      <app-top-bar class="mb-4 w-full shrink-0" />

      <div class="relative flex min-h-0 flex-1 flex-col">
        <ul
          class="relative min-h-0 flex-1 space-y-1.5 overflow-y-auto py-1.5 pr-1"
          role="menu"
          aria-label="bPod main menu"
        >
          @for (item of menuItems(); track item.id; let idx = $index) {
            <li
              #menuRow
              role="menuitem"
              class="flex w-full items-center justify-between rounded-[var(--radius-md)] border border-transparent px-4 py-3.5 transition-colors duration-150"
              [class.glass-row-focused]="wheelList.focusedIndex() === idx"
              [class.text-[var(--text-primary)]]="wheelList.focusedIndex() === idx"
              [class.text-[var(--text-secondary)]]="wheelList.focusedIndex() !== idx"
            >
              <div class="flex items-center gap-4">
                <lucide-icon
                  [img]="item.icon"
                  [size]="22"
                  [strokeWidth]="1.9"
                  [class.text-[var(--accent-primary)]]="wheelList.focusedIndex() === idx"
                  [class.text-[var(--text-muted)]]="wheelList.focusedIndex() !== idx"
                />
                <span class="text-[19px] font-medium tracking-[-0.018em]">
                  {{ item.label }}
                </span>
              </div>

              <div class="flex items-center gap-2 text-[14px] text-[var(--text-muted)]">
                @if (item.meta) {
                  <span class="tabular-nums">{{ item.meta }}</span>
                }
                <lucide-icon [img]="chevronIcon" [size]="18" />
              </div>
            </li>
          }
        </ul>

        <app-scroll-rail
          [index]="wheelList.focusedIndex()"
          [total]="menuItems().length"
          [visibleThreshold]="5"
        />
      </div>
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
  private readonly menuRows = viewChildren<ElementRef<HTMLElement>>('menuRow');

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

  protected readonly wheelList = new WheelListController(this.wheelNav, {
    storageKey: () => 'menu',
    itemCount: computed(() => this.menuItems().length),
    rows: this.menuRows,
    onSelect: (idx) => this.menuItems()[idx]?.action(),
    onMenu: () => void this.router.navigate(['/player']),
  });

  ngOnInit(): void {
    this.wheelList.attach();
  }

  ngOnDestroy(): void {
    this.wheelList.detach();
  }
}
