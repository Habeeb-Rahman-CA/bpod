import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import {
  HardDrive,
  Info,
  LucideAngularModule,
  Palette,
  Smartphone,
  Trash2,
  Volume2,
} from 'lucide-angular';
import { APP_VERSION } from '../../models/settings.model';
import { AudioService } from '../../core/services/audio.service';
import { LibraryService } from '../../core/services/library.service';
import { SettingsService } from '../../core/services/settings.service';
import { StorageService } from '../../core/services/storage.service';
import { formatBytes, isIOSDevice, isStandalonePWA } from '../../core/utils/format.util';
import { GlassButtonComponent } from '../../shared/components/glass-button/glass-button.component';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [LucideAngularModule, GlassButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="flex flex-col gap-5 px-5 pt-2 pb-8">
      <header>
        <h1 class="font-display text-[24px] font-semibold leading-tight text-[var(--text-primary)]">
          Settings
        </h1>
        <p class="mt-0.5 text-xs text-[var(--text-muted)]">
          Preferences, offline storage, and app info
        </p>
      </header>

      <!-- Appearance -->
      <div class="space-y-2">
        <h2
          class="flex items-center gap-2 px-1 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]"
        >
          <lucide-icon [img]="paletteIcon" [size]="14" />
          <span>Appearance</span>
        </h2>
        <div class="glass-surface divide-y divide-white/[0.06] rounded-[20px]">
          <div class="flex items-center justify-between px-4 py-3.5">
            <div>
              <p class="text-sm font-medium text-[var(--text-primary)]">Theme</p>
              <p class="text-xs text-[var(--text-muted)]">Dark Liquid Glass</p>
            </div>
            <span
              class="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-primary)]"
            >
              Active
            </span>
          </div>

          <div class="flex items-center justify-between px-4 py-3.5">
            <div>
              <p class="text-sm font-medium text-[var(--text-primary)]">Reduce Motion</p>
              <p class="text-xs text-[var(--text-muted)]">Minimize wheel & transition animations</p>
            </div>
            <button
              type="button"
              role="switch"
              [attr.aria-checked]="settingsService.settings().reducedMotionOverride"
              (click)="onToggleReducedMotion()"
              class="relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border border-white/[0.1] transition-colors"
              [class.bg-[var(--accent-secondary)]]="settingsService.settings().reducedMotionOverride"
              [class.bg-white/10]="!settingsService.settings().reducedMotionOverride"
            >
              <span
                class="inline-block h-5 w-5 rounded-full bg-[var(--text-primary)] shadow transition-transform"
                [class.translate-x-6]="settingsService.settings().reducedMotionOverride"
                [class.translate-x-1]="!settingsService.settings().reducedMotionOverride"
              ></span>
            </button>
          </div>
        </div>
      </div>

      <!-- Audio Preferences -->
      <div class="space-y-2">
        <h2
          class="flex items-center gap-2 px-1 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]"
        >
          <lucide-icon [img]="volumeIcon" [size]="14" />
          <span>Audio</span>
        </h2>
        <div class="glass-surface divide-y divide-white/[0.06] rounded-[20px]">
          <div class="flex items-center justify-between px-4 py-3.5">
            <div>
              <p class="text-sm font-medium text-[var(--text-primary)]">Repeat Mode</p>
              <p class="text-xs text-[var(--text-muted)]">Behavior when playback ends</p>
            </div>
            <button
              type="button"
              (click)="settingsService.cycleRepeat()"
              class="cursor-pointer rounded-full border border-white/[0.1] bg-white/[0.06] px-3 py-1.5 text-xs font-medium capitalize text-[var(--text-primary)]"
            >
              {{ audio.repeat() }}
            </button>
          </div>

          <div class="flex items-center justify-between px-4 py-3.5">
            <div>
              <p class="text-sm font-medium text-[var(--text-primary)]">Shuffle</p>
              <p class="text-xs text-[var(--text-muted)]">Randomize playback order</p>
            </div>
            <button
              type="button"
              role="switch"
              [attr.aria-checked]="audio.shuffle()"
              (click)="settingsService.toggleShuffle()"
              class="relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border border-white/[0.1] transition-colors"
              [class.bg-[var(--accent-secondary)]]="audio.shuffle()"
              [class.bg-white/10]="!audio.shuffle()"
            >
              <span
                class="inline-block h-5 w-5 rounded-full bg-[var(--text-primary)] shadow transition-transform"
                [class.translate-x-6]="audio.shuffle()"
                [class.translate-x-1]="!audio.shuffle()"
              ></span>
            </button>
          </div>

          @if (isIOS) {
            <div class="px-4 py-3 text-xs leading-relaxed text-[var(--text-muted)]">
              On iPhone, output volume is controlled directly by your device's hardware volume buttons.
            </div>
          }
        </div>
      </div>

      <!-- Storage & Library Management -->
      <div class="space-y-2">
        <h2
          class="flex items-center gap-2 px-1 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]"
        >
          <lucide-icon [img]="storageIcon" [size]="14" />
          <span>Storage & Library</span>
        </h2>
        <div class="glass-surface space-y-3.5 rounded-[20px] p-4">
          <div class="flex items-center justify-between text-xs">
            <span class="text-[var(--text-secondary)]">
              {{ library.tracks().length }}
              {{ library.tracks().length === 1 ? 'track' : 'tracks' }} ({{
                formatSize(library.totalBytes())
              }})
            </span>
            @if (storage.estimate().quotaBytes > 0) {
              <span class="tabular-nums text-[var(--text-muted)]">
                {{ formatSize(storage.estimate().usageBytes) }} /
                {{ formatSize(storage.estimate().quotaBytes) }}
              </span>
            } @else {
              <span class="text-[var(--text-muted)]">Quota unavailable</span>
            }
          </div>

          <div class="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              class="h-full rounded-full bg-gradient-to-r from-[var(--accent-secondary)] to-[var(--accent-primary)] transition-all duration-300"
              [style.width.%]="storage.estimate().percentUsed"
            ></div>
          </div>

          <div class="flex items-center justify-between text-xs">
            <span class="text-[var(--text-secondary)]">Persistent Storage</span>
            @if (storage.estimate().persisted === true) {
              <span class="rounded-full bg-[rgba(122,229,182,0.14)] px-2.5 py-0.5 text-[11px] text-[var(--success)]">
                Granted
              </span>
            } @else {
              <button
                type="button"
                (click)="storage.requestPersistence()"
                class="cursor-pointer rounded-full border border-white/[0.1] bg-white/[0.05] px-2.5 py-1 text-[11px] text-[var(--text-primary)] hover:bg-white/[0.09]"
              >
                Request
              </button>
            }
          </div>

          <p class="text-[11px] leading-relaxed text-[var(--text-muted)]">
            Audio files are stored locally in IndexedDB as binary Blobs. Browser storage is managed by your operating system and is not permanently guaranteed under extreme low-disk conditions.
          </p>

          <div class="pt-1">
            @if (!confirmingClear()) {
              <app-glass-button
                variant="danger"
                size="sm"
                [fullWidth]="true"
                [disabled]="library.tracks().length === 0"
                (click)="confirmingClear.set(true)"
              >
                <lucide-icon [img]="trashIcon" [size]="14" />
                <span>Clear Local Library</span>
              </app-glass-button>
            } @else {
              <div class="flex items-center gap-2">
                <app-glass-button
                  variant="glass"
                  size="sm"
                  [fullWidth]="true"
                  (click)="confirmingClear.set(false)"
                >
                  Cancel
                </app-glass-button>
                <app-glass-button
                  variant="danger"
                  size="sm"
                  [fullWidth]="true"
                  (click)="onConfirmClearLibrary()"
                >
                  Confirm Clear
                </app-glass-button>
              </div>
            }
          </div>
        </div>
      </div>

      <!-- iOS Install Hint -->
      @if (!isStandalone) {
        <div class="glass-surface flex items-start gap-3 rounded-[20px] p-4">
          <lucide-icon
            [img]="phoneIcon"
            [size]="18"
            class="mt-0.5 shrink-0 text-[var(--accent-primary)]"
          />
          <div class="text-xs leading-relaxed text-[var(--text-secondary)]">
            <p class="font-medium text-[var(--text-primary)]">Install bPod on iPhone</p>
            <p class="mt-1 text-[var(--text-muted)]">
              In Safari, tap Share and choose "Add to Home Screen" for full-screen offline playback and better storage persistence.
            </p>
          </div>
        </div>
      }

      <!-- About bPod -->
      <div class="space-y-2">
        <h2
          class="flex items-center gap-2 px-1 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]"
        >
          <lucide-icon [img]="infoIcon" [size]="14" />
          <span>About bPod</span>
        </h2>
        <div class="glass-surface divide-y divide-white/[0.06] rounded-[20px]">
          <div class="flex items-center justify-between px-4 py-3.5 text-sm">
            <span class="text-[var(--text-secondary)]">Application</span>
            <span class="font-display font-semibold text-[var(--text-primary)]">bPod</span>
          </div>
          <div class="flex items-center justify-between px-4 py-3.5 text-sm">
            <span class="text-[var(--text-secondary)]">Version</span>
            <span class="tabular-nums text-[var(--text-muted)]">{{ version }}</span>
          </div>
          <div class="px-4 py-3 text-xs leading-relaxed text-[var(--text-muted)]">
            Offline-first minimalist audio player built for distraction-free listening to locally owned audio, Quranic recitations, and nasheeds. No accounts, no tracking, no streaming.
          </div>
        </div>
      </div>
    </section>
  `,
})
export class SettingsComponent implements OnInit {
  protected readonly audio = inject(AudioService);
  protected readonly library = inject(LibraryService);
  protected readonly settingsService = inject(SettingsService);
  protected readonly storage = inject(StorageService);

  protected readonly version = APP_VERSION;
  protected readonly isIOS = isIOSDevice();
  protected readonly isStandalone = isStandalonePWA();

  protected readonly paletteIcon = Palette;
  protected readonly volumeIcon = Volume2;
  protected readonly storageIcon = HardDrive;
  protected readonly trashIcon = Trash2;
  protected readonly infoIcon = Info;
  protected readonly phoneIcon = Smartphone;

  protected readonly confirmingClear = signal(false);

  ngOnInit(): void {
    void this.storage.refreshEstimate();
  }

  protected formatSize(bytes: number): string {
    return formatBytes(bytes);
  }

  protected onToggleReducedMotion(): void {
    const current = this.settingsService.settings().reducedMotionOverride;
    void this.settingsService.setReducedMotion(!current);
  }

  protected async onConfirmClearLibrary(): Promise<void> {
    await this.library.clearLibrary();
    this.confirmingClear.set(false);
  }
}
