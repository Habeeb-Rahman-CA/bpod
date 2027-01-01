import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatDuration } from '../../core/utils/format.util';

@Component({
  selector: 'app-progress-bar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block w-full' },
  template: `
    <div
      class="no-select w-full"
      role="progressbar"
      aria-label="Playback progress"
      [attr.aria-valuemin]="0"
      [attr.aria-valuemax]="duration()"
      [attr.aria-valuenow]="currentTime()"
    >
      <div class="relative h-[4px] w-full overflow-hidden rounded-full bg-[var(--glass-rail)]">
        <div
          class="h-full rounded-full bg-[var(--accent-primary)] transition-[width] duration-150"
          [style.width.%]="progressPercent()"
        ></div>
      </div>

      <div
        class="tabular-nums mt-2 flex items-center justify-between text-[12px] font-medium text-[var(--text-muted)]"
      >
        <span>{{ formattedCurrent() }}</span>
        <span>{{ formattedDuration() }}</span>
      </div>
    </div>
  `,
})
export class ProgressBarComponent {
  readonly currentTime = input<number>(0);
  readonly duration = input<number>(0);

  protected readonly progressPercent = computed(() => {
    const dur = this.duration();
    if (!dur || dur <= 0) return 0;
    return Math.min(100, Math.max(0, (this.currentTime() / dur) * 100));
  });

  protected readonly formattedCurrent = computed(() => formatDuration(this.currentTime()));
  protected readonly formattedDuration = computed(() => formatDuration(this.duration()));
}
