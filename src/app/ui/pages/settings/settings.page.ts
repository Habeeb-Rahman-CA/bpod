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
import { APP_VERSION } from '../../../models/settings.model';
import { AudioService } from '../../../core/services/audio.service';
import { LibraryService } from '../../../core/services/library.service';
import { SettingsService } from '../../../core/services/settings.service';
import { StorageService } from '../../../core/services/storage.service';
import { WheelNavigationService } from '../../../core/services/wheel-navigation.service';
import { formatBytes, scrollItemIntoContainer } from '../../../core/utils/format.util';
import { PageHeaderComponent } from '../../index';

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
  imports: [PageHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 min-h-0 flex-col' },
  template: `
    <section class="flex min-h-0 flex-1 flex-col px-6 pb-2">
      <app-page-header class="shrink-0" title="Settings" />

      <ul class="mt-4 min-h-0 flex-1 space-y-1.5 overflow-y-auto">
        @for (row of rows(); track row.id; let idx = $index) {
          <li
            #settingRow
            class="flex items-center justify-between rounded-[var(--radius-md)] border border-transparent px-4 py-4 transition-colors duration-150"
            [class.glass-row-focused]="focusedIndex() === idx"
          >
            <span
              class="text-[18px] font-medium tracking-[-0.016em]"
              [class.text-[var(--danger)]]="row.danger"
              [class.text-[var(--text-primary)]]="!row.danger && focusedIndex() === idx"
              [class.text-[var(--text-secondary)]]="!row.danger && focusedIndex() !== idx"
            >
              {{ row.label }}
            </span>
            <span
              class="tabular-nums text-[15px] capitalize"
              [class.text-[var(--danger)]]="row.danger"
              [class.text-[var(--accent-primary)]]="!row.danger && focusedIndex() === idx"
              [class.text-[var(--text-muted)]]="!row.danger && focusedIndex() !== idx"
            >
              {{ row.value }}
            </span>
          </li>
        }
      </ul>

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
  protected readonly focusedIndex = signal(0);
  protected readonly confirmingClear = signal(false);

  private readonly settingRows = viewChildren<ElementRef<HTMLElement>>('settingRow');
  private lastRotateSeq = 0;
  private lastMenuSeq = 0;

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

  constructor() {
    this.lastRotateSeq = this.wheelNav.rotateTick()?.seq ?? 0;
    this.lastMenuSeq = this.wheelNav.menuSeq();

    effect(() => {
      const tick = this.wheelNav.rotateTick();
      if (!tick || tick.seq === this.lastRotateSeq) return;
      this.lastRotateSeq = tick.seq;

      this.confirmingClear.set(false);
      const len = untracked(() => this.rows().length);
      const delta = tick.direction === 'cw' ? 1 : -1;
      const nextIdx = Math.min(len - 1, Math.max(0, untracked(() => this.focusedIndex()) + delta));
      this.focusedIndex.set(nextIdx);
      scrollItemIntoContainer(this.settingRows()[nextIdx]?.nativeElement);
    });

    effect(() => {
      const seq = this.wheelNav.menuSeq();
      if (seq === this.lastMenuSeq) return;
      this.lastMenuSeq = seq;

      if (untracked(() => this.confirmingClear())) {
        this.confirmingClear.set(false);
      } else {
        void this.router.navigate(['/menu']);
      }
    });
  }

  ngOnInit(): void {
    void this.storage.refreshEstimate();
    this.wheelNav.registerSelectHandler(() => {
      this.rows()[this.focusedIndex()]?.action();
    });
  }

  ngOnDestroy(): void {
    this.wheelNav.registerSelectHandler(null);
  }

  protected formatSize(bytes: number): string {
    return formatBytes(bytes);
  }
}
