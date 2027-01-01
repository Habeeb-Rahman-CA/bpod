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
import { APP_VERSION } from '../../../models/settings.model';
import { AudioService } from '../../../core/services/audio.service';
import { LibraryService } from '../../../core/services/library.service';
import { SettingsService } from '../../../core/services/settings.service';
import { StorageService } from '../../../core/services/storage.service';
import { WheelNavigationService } from '../../../core/services/wheel-navigation.service';
import { formatBytes } from '../../../core/utils/format.util';
import { WheelListController } from '../../../core/utils/wheel-list.util';
import { PageHeaderComponent, ScrollRailComponent } from '../../index';

interface SettingRow {
  id: string;
  label: string;
  value: string;
  danger?: boolean;
  action: () => void;
}

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [PageHeaderComponent, ScrollRailComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 min-h-0 flex-col' },
  template: `
    <section class="flex min-h-0 flex-1 flex-col px-6 pb-2">
      <app-page-header class="shrink-0" title="Settings" />

      <div class="relative mt-3 flex min-h-0 flex-1 flex-col">
        <ul class="relative min-h-0 flex-1 space-y-1.5 overflow-y-auto py-1.5 pr-2">
          @for (row of rows(); track row.id; let idx = $index) {
            <li
              #settingRow
              class="flex items-center justify-between rounded-[var(--radius-md)] border border-transparent px-4 py-4 transition-colors duration-150"
              [class.glass-row-focused]="wheelList.focusedIndex() === idx"
            >
              <span
                class="text-[18px] font-medium tracking-[-0.016em]"
                [class.text-[var(--danger)]]="row.danger"
                [class.text-[var(--text-primary)]]="!row.danger && wheelList.focusedIndex() === idx"
                [class.text-[var(--text-secondary)]]="!row.danger && wheelList.focusedIndex() !== idx"
              >
                {{ row.label }}
              </span>
              <span
                class="tabular-nums text-[15px] capitalize"
                [class.text-[var(--danger)]]="row.danger"
                [class.text-[var(--accent-primary)]]="!row.danger && wheelList.focusedIndex() === idx"
                [class.text-[var(--text-muted)]]="!row.danger && wheelList.focusedIndex() !== idx"
              >
                {{ row.value }}
              </span>
            </li>
          }
        </ul>

        <app-scroll-rail
          [index]="wheelList.focusedIndex()"
          [total]="rows().length"
          [visibleThreshold]="5"
        />
      </div>

      <footer class="mt-3 flex shrink-0 flex-col gap-2 px-3.5 text-[12px] text-[var(--text-muted)]">
        <div class="flex items-center justify-between">
          <span class="tabular-nums">
            {{ library.tracks().length }} {{ library.tracks().length === 1 ? 'track' : 'tracks' }} ·
            {{ formatSize(library.totalBytes()) }}
          </span>
          <span class="tabular-nums">v{{ version }}</span>
        </div>
        <p class="text-center text-[11px] tracking-[0.04em] text-[var(--text-muted)]">
          built by <span class="font-bold text-[var(--text-secondary)]">BiletLabs</span>
        </p>
      </footer>
    </section>
  `,
})
export class SettingsComponent implements OnInit, OnDestroy {
  protected readonly audio = inject(AudioService);
  protected readonly library = inject(LibraryService);
  protected readonly settingsService = inject(SettingsService);
  protected readonly storage = inject(StorageService);
  private readonly wheelNav = inject(WheelNavigationService);
  private readonly router = inject(Router);

  protected readonly version = APP_VERSION;
  protected readonly confirmingClear = signal(false);
  private readonly settingRows = viewChildren<ElementRef<HTMLElement>>('settingRow');

  protected readonly rows = computed<SettingRow[]>(() => [
    {
      id: 'shuffle',
      label: 'Shuffle',
      value: this.audio.shuffle() ? 'On' : 'Off',
      action: () => void this.settingsService.toggleShuffle(),
    },
    {
      id: 'repeat',
      label: 'Repeat',
      value: this.audio.repeat(),
      action: () => void this.settingsService.cycleRepeat(),
    },
    {
      id: 'wheelSound',
      label: 'Wheel Clicker',
      value: this.settingsService.settings().wheelSound ? 'On' : 'Off',
      action: () =>
        void this.settingsService.setWheelSound(!this.settingsService.settings().wheelSound),
    },
    {
      id: 'haptics',
      label: 'Haptics',
      value: this.settingsService.settings().haptics ? 'On' : 'Off',
      action: () =>
        void this.settingsService.setHaptics(!this.settingsService.settings().haptics),
    },
    {
      id: 'motion',
      label: 'Reduce Motion',
      value: this.settingsService.settings().reducedMotionOverride ? 'On' : 'Off',
      action: () =>
        void this.settingsService.setReducedMotion(
          !this.settingsService.settings().reducedMotionOverride
        ),
    },
    {
      id: 'persist',
      label: 'Persistent Storage',
      value: this.storage.estimate().persisted === true ? 'Active' : 'Request',
      action: () => void this.storage.requestPersistence(),
    },
    {
      id: 'clear',
      label: this.confirmingClear() ? 'Confirm Clear Library' : 'Clear Library',
      value: this.confirmingClear() ? 'Press Center' : '',
      danger: true,
      action: () => {
        if (!this.library.tracks().length) return;
        if (!this.confirmingClear()) {
          this.confirmingClear.set(true);
        } else {
          this.confirmingClear.set(false);
          void this.library.clearLibrary();
        }
      },
    },
  ]);

  protected readonly wheelList = new WheelListController(this.wheelNav, {
    storageKey: () => 'settings',
    itemCount: computed(() => this.rows().length),
    rows: this.settingRows,
    onMove: () => this.confirmingClear.set(false),
    onSelect: (idx) => this.rows()[idx]?.action(),
    onMenu: () => {
      if (this.confirmingClear()) {
        this.confirmingClear.set(false);
      } else {
        void this.router.navigate(['/menu']);
      }
    },
  });

  ngOnInit(): void {
    void this.storage.refreshEstimate();
    this.wheelList.attach();
  }

  ngOnDestroy(): void {
    this.wheelList.detach();
  }

  protected formatSize(bytes: number): string {
    return formatBytes(bytes);
  }
}
