import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { formatDuration } from '../../core/utils/format.util';

@Component({
  selector: 'app-progress-bar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block w-full' },
  template: `
    <div class="no-select w-full">
      <!-- Interactive scrub track (generous 32px hit area for iPhone touch) -->
      <div
        #trackEl
        role="slider"
        tabindex="0"
        aria-label="Playback progress"
        [attr.aria-valuemin]="0"
        [attr.aria-valuemax]="duration()"
        [attr.aria-valuenow]="displayTime()"
        [attr.aria-valuetext]="formattedCurrent() + ' of ' + formattedDuration()"
        (pointerdown)="onPointerDown($event)"
        (pointermove)="onPointerMove($event)"
        (pointerup)="onPointerUp($event)"
        (pointercancel)="onPointerCancel($event)"
        (keydown)="onKeyDown($event)"
        class="group relative flex h-8 w-full cursor-pointer items-center touch-none"
        [class.pointer-events-none]="disabled()"
        [class.opacity-45]="disabled()"
      >
        <!-- Ultra-thin track rail -->
        <div
          class="relative w-full overflow-hidden rounded-full bg-[var(--glass-rail)] transition-all duration-150"
          [class.h-[6px]]="isScrubbing()"
          [class.h-[4px]]="!isScrubbing()"
        >
          <div
            class="h-full rounded-full bg-[var(--accent-primary)]"
            [style.width.%]="progressPercent()"
          ></div>
        </div>

        <!-- Scrubber thumb (subtle, reveals on scrub) -->
        <div
          class="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--text-primary)] transition-all duration-150"
          [class.h-3]="isScrubbing()"
          [class.w-3]="isScrubbing()"
          [class.opacity-100]="isScrubbing()"
          [class.h-2]="!isScrubbing()"
          [class.w-2]="!isScrubbing()"
          [class.opacity-0]="!isScrubbing()"
          [class.group-hover:opacity-100]="true"
          [style.left.%]="progressPercent()"
        ></div>
      </div>

      <!-- Timestamps -->
      <div
        class="tabular-nums mt-1 flex items-center justify-between text-[12px] font-medium text-[var(--text-muted)]"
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
  readonly disabled = input<boolean>(false);

  readonly seek = output<number>();

  protected readonly isScrubbing = signal(false);
  private readonly scrubTime = signal(0);
  private readonly trackEl = viewChild<ElementRef<HTMLElement>>('trackEl');
  private activePointerId: number | null = null;

  protected readonly displayTime = computed(() =>
    this.isScrubbing() ? this.scrubTime() : this.currentTime()
  );

  protected readonly progressPercent = computed(() => {
    const dur = this.duration();
    if (!dur || dur <= 0) return 0;
    return Math.min(100, Math.max(0, (this.displayTime() / dur) * 100));
  });

  protected readonly formattedCurrent = computed(() => formatDuration(this.displayTime()));
  protected readonly formattedDuration = computed(() => formatDuration(this.duration()));

  protected onPointerDown(event: PointerEvent): void {
    if (this.disabled() || this.duration() <= 0) return;
    const el = this.trackEl()?.nativeElement;
    if (!el) return;

    this.activePointerId = event.pointerId;
    el.setPointerCapture(event.pointerId);
    this.isScrubbing.set(true);
    this.scrubTime.set(this.calculateTime(event.clientX, el));
  }

  protected onPointerMove(event: PointerEvent): void {
    if (this.activePointerId !== event.pointerId) return;
    const el = this.trackEl()?.nativeElement;
    if (!el) return;
    this.scrubTime.set(this.calculateTime(event.clientX, el));
  }

  protected onPointerUp(event: PointerEvent): void {
    if (this.activePointerId !== event.pointerId) return;
    const el = this.trackEl()?.nativeElement;
    const targetTime = el ? this.calculateTime(event.clientX, el) : this.scrubTime();
    this.release(event);
    this.seek.emit(targetTime);
  }

  protected onPointerCancel(event: PointerEvent): void {
    if (this.activePointerId !== event.pointerId) return;
    this.release(event);
  }

  protected onKeyDown(event: KeyboardEvent): void {
    if (this.disabled() || this.duration() <= 0) return;
    const step = 5;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.seek.emit(Math.min(this.duration(), this.currentTime() + step));
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.seek.emit(Math.max(0, this.currentTime() - step));
    }
  }

  private calculateTime(clientX: number, el: HTMLElement): number {
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    return ratio * this.duration();
  }

  private release(event: PointerEvent): void {
    const el = this.trackEl()?.nativeElement;
    if (el && el.hasPointerCapture(event.pointerId)) {
      el.releasePointerCapture(event.pointerId);
    }
    this.activePointerId = null;
    this.isScrubbing.set(false);
  }
}
