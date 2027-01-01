import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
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
import { isIOSDevice, isStandalonePWA } from '../../core/utils/format.util';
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
        <h2 class="flex items-center gap-2 px-1 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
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
              [attr.aria-checked]="reducedMotion()"
              (click)="reducedMotion.set(!reducedMotion())"
              class="relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border border-white/[0.1] transition-colors"
              [class.bg-[var(--accent-secondary)]]="reducedMotion()"
              [class.bg-white/10]="!reducedMotion()"
            >
              <span
                class="inline-block h-5 w-5 rounded-full bg-[var(--text-primary)] shadow transition-transform"
                [class.translate-x-6]="reducedMotion()"
                [class.translate-x-1]="!reducedMotion()"
              ></span>
            </button>
          </div>
        </div>
      </div>

      <!-- Audio Preferences -->
      <div class="space-y-2">
        <h2 class="flex items-center gap-2 px-1 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
          <lucide-icon [img]="volumeIcon" [size]="14" />
          <span>Audio</span>
        </h2>
        <div class="glass-surface divide-y divide-white/[0.06] rounded-[20px]">
          <div class="flex items-center justify-between px-4 py-3.5">
            <div>
              <p class="text-sm font-medium text-[var(--text-primary)]">Default Repeat</p>
              <p class="text-xs text-[var(--text-muted)]">Behavior when playback ends</p>
            </div>
            <button
              type="button"
              (click)="audio.cycleRepeat()"
              class="cursor-pointer rounded-full border border-white/[0.1] bg-white/[0.06] px-3 py-1.5 text-xs font-medium capitalize text-[var(--text-primary)]"
            >
              {{ audio.repeat() }}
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
        <h2 class="flex items-center gap-2 px-1 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
          <lucide-icon [img]="storageIcon" [size]="14" />
          <span>Storage & Library</span>
        </h2>
        <div class="glass-surface space-y-4 rounded-[20px] p-4">
          <div class="flex items-center justify-between text-xs">
            <span class="text-[var(--text-secondary)]">Offline Storage</span>
            <span class="tabular-nums text-[var(--text-primary)]">Ready (Phase 4)</span>
          </div>
          <div class="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div class="h-full w-0 rounded-full bg-[var(--accent-primary)]"></div>
          </div>
          <p class="text-[11px] leading-relaxed text-[var(--text-muted)]">
            Audio files are stored locally in your browser's IndexedDB. Browser storage is managed by the OS and is not permanently guaranteed under extreme device storage pressure.
          </p>

          <div class="pt-1">
            @if (!confirmingClear()) {
              <app-glass-button
                variant="danger"
                size="sm"
                [fullWidth]="true"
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
                  (click)="confirmingClear.set(false)"
                >
                  Confirm Clear
                </app-glass-button>
              </div>
            }
          </div>
        </div>
      </div>

      <!-- iOS Install Hint (shown only when not in standalone PWA mode) -->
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
        <h2 class="flex items-center gap-2 px-1 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)]">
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
export class SettingsComponent {
  protected readonly audio = inject(AudioService);
  protected readonly version = APP_VERSION;
  protected readonly isIOS = isIOSDevice();
  protected readonly isStandalone = isStandalonePWA();

  protected readonly paletteIcon = Palette;
  protected readonly volumeIcon = Volume2;
  protected readonly storageIcon = HardDrive;
  protected readonly trashIcon = Trash2;
  protected readonly infoIcon = Info;
  protected readonly phoneIcon = Smartphone;

  protected readonly reducedMotion = signal(false);
  protected readonly confirmingClear = signal(false);
}
