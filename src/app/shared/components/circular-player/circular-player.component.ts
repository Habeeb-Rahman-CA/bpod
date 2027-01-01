import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import gsap from 'gsap';
import { LucideAngularModule, Pause, Play, SkipBack, SkipForward } from 'lucide-angular';
import { prefersReducedMotion } from '../../../core/utils/format.util';

const DETENT_DEGREES = 52;
const TAP_ANGLE_THRESHOLD = 8;

@Component({
  selector: 'app-circular-player',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="no-select relative flex items-center justify-center"
      role="group"
      aria-label="Circular playback controller"
    >
      <!-- Ambient playing halo -->
      <div
        class="pointer-events-none absolute h-[248px] w-[248px] rounded-full transition-opacity duration-500 sm:h-[264px] sm:w-[264px]"
        [class.opacity-100]="isPlaying()"
        [class.opacity-0]="!isPlaying()"
        style="background: radial-gradient(circle, rgba(185,167,255,0.14) 0%, rgba(141,124,232,0.03) 56%, transparent 72%);"
        aria-hidden="true"
      ></div>

      <!-- Outer Rotating Liquid Glass Ring -->
      <div
        #wheelEl
        tabindex="0"
        role="slider"
        aria-label="Rotate clockwise for next track, anticlockwise for previous track"
        [attr.aria-valuetext]="isPlaying() ? 'Playing' : 'Paused'"
        (pointerdown)="onPointerDown($event)"
        (pointermove)="onPointerMove($event)"
        (pointerup)="onPointerUp($event)"
        (pointercancel)="onPointerCancel($event)"
        (keydown)="onKeyDown($event)"
        class="wheel-ring relative flex h-[232px] w-[232px] cursor-grab items-center justify-center rounded-full active:cursor-grabbing sm:h-[248px] sm:w-[248px]"
        [class.wheel-ring-dragging]="isDragging()"
        [class.wheel-ring-disabled]="disabled()"
      >
        <!-- Rotating precision dial (ticks + orbital indicator) -->
        <svg
          #dialSvg
          viewBox="0 0 248 248"
          class="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <g>
            @for (tick of ticks; track tick.angle) {
              <line
                [attr.x1]="tick.x1"
                [attr.y1]="tick.y1"
                [attr.x2]="tick.x2"
                [attr.y2]="tick.y2"
                [attr.stroke]="tick.major ? 'rgba(185, 167, 255, 0.36)' : 'rgba(255, 255, 255, 0.11)'"
                [attr.stroke-width]="tick.major ? 1.5 : 1"
                stroke-linecap="round"
              />
            }
            <!-- Subtle orbital glass pip -->
            <circle
              cx="124"
              cy="19"
              r="3"
              fill="#B9A7FF"
              [attr.opacity]="isDragging() ? 0.95 : 0.65"
            />
          </g>
        </svg>

        <!-- Static directional touch cues on the glass ring -->
        <span
          class="pointer-events-none absolute left-4 flex items-center justify-center transition-colors duration-200"
          [class.text-[var(--accent-primary)]]="lastDirection() === 'prev'"
          [class.text-[var(--text-muted)]]="lastDirection() !== 'prev'"
          aria-hidden="true"
        >
          <lucide-icon [img]="skipBackIcon" [size]="15" [strokeWidth]="1.75" />
        </span>

        <span
          class="pointer-events-none absolute right-4 flex items-center justify-center transition-colors duration-200"
          [class.text-[var(--accent-primary)]]="lastDirection() === 'next'"
          [class.text-[var(--text-muted)]]="lastDirection() !== 'next'"
          aria-hidden="true"
        >
          <lucide-icon [img]="skipForwardIcon" [size]="15" [strokeWidth]="1.75" />
        </span>

        <!-- Inner concave groove -->
        <div
          class="pointer-events-none absolute h-[132px] w-[132px] rounded-full border border-white/[0.06] bg-[#08090D]/55 shadow-[inset_0_4px_14px_rgba(0,0,0,0.65)] sm:h-[140px] sm:w-[140px]"
          aria-hidden="true"
        ></div>

        <!-- Center Play / Pause Liquid Glass Button -->
        <button
          type="button"
          [disabled]="disabled()"
          [attr.aria-label]="isPlaying() ? 'Pause' : 'Play'"
          (pointerdown)="$event.stopPropagation()"
          (click)="onCenterClick($event)"
          class="center-btn glass-elevated relative z-10 flex h-[106px] w-[106px] cursor-pointer items-center justify-center rounded-full text-[var(--text-primary)] transition-transform duration-150 active:scale-95 disabled:opacity-45 sm:h-[114px] sm:w-[114px]"
          [class.center-btn-playing]="isPlaying()"
        >
          <lucide-icon
            [img]="isPlaying() ? pauseIcon : playIcon"
            [size]="32"
            [strokeWidth]="1.8"
            [class.translate-x-[2px]]="!isPlaying()"
          />
        </button>
      </div>
    </div>
  `,
  styles: `
    .wheel-ring {
      touch-action: none;
      background:
        radial-gradient(
          circle at 30% 22%,
          rgba(255, 255, 255, 0.12) 0%,
          rgba(255, 255, 255, 0.04) 48%,
          rgba(255, 255, 255, 0.02) 100%
        );
      border: 1px solid rgba(255, 255, 255, 0.13);
      backdrop-filter: blur(28px) saturate(175%);
      -webkit-backdrop-filter: blur(28px) saturate(175%);
      box-shadow:
        0 24px 56px rgba(0, 0, 0, 0.62),
        0 2px 10px rgba(0, 0, 0, 0.4),
        inset 0 1px 1px rgba(255, 255, 255, 0.2),
        inset 0 -10px 24px rgba(0, 0, 0, 0.35);
      transition:
        border-color 200ms ease,
        box-shadow 200ms ease;
    }

    .wheel-ring-dragging {
      border-color: rgba(185, 167, 255, 0.34);
      box-shadow:
        0 24px 60px rgba(0, 0, 0, 0.68),
        0 0 28px rgba(185, 167, 255, 0.12),
        inset 0 1px 1px rgba(255, 255, 255, 0.26);
    }

    .wheel-ring-disabled {
      opacity: 0.65;
    }

    .center-btn {
      box-shadow:
        0 10px 28px rgba(0, 0, 0, 0.55),
        inset 0 1px 1px rgba(255, 255, 255, 0.22);
    }

    .center-btn-playing {
      border-color: rgba(185, 167, 255, 0.35);
      color: var(--accent-primary);
    }
  `,
})
export class CircularPlayerComponent implements AfterViewInit, OnDestroy {
  readonly isPlaying = input<boolean>(false);
  readonly disabled = input<boolean>(false);

  readonly togglePlay = output<void>();
  readonly nextTrack = output<void>();
  readonly previousTrack = output<void>();

  protected readonly playIcon = Play;
  protected readonly pauseIcon = Pause;
  protected readonly skipBackIcon = SkipBack;
  protected readonly skipForwardIcon = SkipForward;

  protected readonly isDragging = signal(false);
  protected readonly lastDirection = signal<'next' | 'prev' | null>(null);

  protected readonly ticks = Array.from({ length: 48 }, (_, i) => {
    const angle = i * 7.5;
    const rad = ((angle - 90) * Math.PI) / 180;
    const major = i % 12 === 0;
    const outerR = 114;
    const innerR = major ? 104 : 108;
    const cx = 124;
    const cy = 124;
    return {
      angle,
      major,
      x1: (cx + Math.cos(rad) * innerR).toFixed(2),
      y1: (cy + Math.sin(rad) * innerR).toFixed(2),
      x2: (cx + Math.cos(rad) * outerR).toFixed(2),
      y2: (cy + Math.sin(rad) * outerR).toFixed(2),
    };
  });

  private readonly wheelEl = viewChild<ElementRef<HTMLElement>>('wheelEl');
  private readonly dialSvg = viewChild<ElementRef<SVGElement>>('dialSvg');

  private rotateDialTo: gsap.QuickToFunc | null = null;
  private activePointerId: number | null = null;
  private lastAngle = 0;
  private cumulativeRotation = 0;
  private detentAccumulator = 0;
  private totalDragAngle = 0;
  private directionTimer: ReturnType<typeof setTimeout> | null = null;

  ngAfterViewInit(): void {
    const svg = this.dialSvg()?.nativeElement;
    if (svg) {
      gsap.set(svg, { transformOrigin: '50% 50%' });
      this.rotateDialTo = gsap.quickTo(svg, 'rotation', {
        duration: prefersReducedMotion() ? 0 : 0.16,
        ease: 'power2.out',
      });
    }
  }

  ngOnDestroy(): void {
    if (this.directionTimer) {
      clearTimeout(this.directionTimer);
    }
  }

  protected onCenterClick(event: MouseEvent): void {
    event.stopPropagation();
    if (this.disabled()) return;
    this.togglePlay.emit();
  }

  protected onPointerDown(event: PointerEvent): void {
    if (this.disabled()) return;
    const wheel = this.wheelEl()?.nativeElement;
    if (!wheel) return;

    this.activePointerId = event.pointerId;
    wheel.setPointerCapture(event.pointerId);
    this.isDragging.set(true);
    this.detentAccumulator = 0;
    this.totalDragAngle = 0;
    this.lastAngle = this.getPointerAngle(event, wheel);
  }

  protected onPointerMove(event: PointerEvent): void {
    if (this.activePointerId !== event.pointerId) return;
    const wheel = this.wheelEl()?.nativeElement;
    if (!wheel) return;

    const currentAngle = this.getPointerAngle(event, wheel);
    let delta = currentAngle - this.lastAngle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;

    this.lastAngle = currentAngle;
    this.cumulativeRotation += delta;
    this.detentAccumulator += delta;
    this.totalDragAngle += Math.abs(delta);

    this.rotateDialTo?.(this.cumulativeRotation);

    if (this.detentAccumulator >= DETENT_DEGREES) {
      this.detentAccumulator -= DETENT_DEGREES;
      this.triggerStep('next');
    } else if (this.detentAccumulator <= -DETENT_DEGREES) {
      this.detentAccumulator += DETENT_DEGREES;
      this.triggerStep('prev');
    }
  }

  protected onPointerUp(event: PointerEvent): void {
    if (this.activePointerId !== event.pointerId) return;
    const wheel = this.wheelEl()?.nativeElement;

    // Allow subtle left/right tap on the outer glass ring for one-handed skipping
    if (wheel && this.totalDragAngle < TAP_ANGLE_THRESHOLD) {
      const rect = wheel.getBoundingClientRect();
      const dx = event.clientX - (rect.left + rect.width / 2);
      if (dx > 42) {
        this.cumulativeRotation += 24;
        this.rotateDialTo?.(this.cumulativeRotation);
        this.triggerStep('next');
      } else if (dx < -42) {
        this.cumulativeRotation -= 24;
        this.rotateDialTo?.(this.cumulativeRotation);
        this.triggerStep('prev');
      }
    }

    this.releasePointer(event);
  }

  protected onPointerCancel(event: PointerEvent): void {
    if (this.activePointerId !== event.pointerId) return;
    this.releasePointer(event);
  }

  protected onKeyDown(event: KeyboardEvent): void {
    if (this.disabled()) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.cumulativeRotation += 30;
      this.rotateDialTo?.(this.cumulativeRotation);
      this.triggerStep('next');
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.cumulativeRotation -= 30;
      this.rotateDialTo?.(this.cumulativeRotation);
      this.triggerStep('prev');
    } else if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      this.togglePlay.emit();
    }
  }

  private triggerStep(direction: 'next' | 'prev'): void {
    this.lastDirection.set(direction);
    if (this.directionTimer) {
      clearTimeout(this.directionTimer);
    }
    this.directionTimer = setTimeout(() => this.lastDirection.set(null), 420);

    if (direction === 'next') {
      this.nextTrack.emit();
    } else {
      this.previousTrack.emit();
    }

    // Subtle visual detent pulse (replaces unavailable iOS haptic API)
    const wheel = this.wheelEl()?.nativeElement;
    if (wheel && !prefersReducedMotion()) {
      gsap.fromTo(
        wheel,
        { scale: 0.985 },
        { scale: 1, duration: 0.24, ease: 'back.out(2.2)', clearProps: 'transform' }
      );
    }
  }

  private releasePointer(event: PointerEvent): void {
    const wheel = this.wheelEl()?.nativeElement;
    if (wheel && wheel.hasPointerCapture(event.pointerId)) {
      wheel.releasePointerCapture(event.pointerId);
    }
    this.activePointerId = null;
    this.isDragging.set(false);
    this.detentAccumulator = 0;
  }

  private getPointerAngle(event: PointerEvent, el: HTMLElement): number {
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(event.clientY - cy, event.clientX - cx) * 180) / Math.PI;
  }
}
