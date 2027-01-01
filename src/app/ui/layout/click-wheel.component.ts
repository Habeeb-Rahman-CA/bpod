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
import { WheelMode } from '../../core/services/wheel-navigation.service';
import { prefersReducedMotion } from '../../core/utils/format.util';

const DETENT_DEGREES_PLAYER = 50;
const DETENT_DEGREES_LIST = 30;
const TAP_ANGLE_THRESHOLD = 9;

@Component({
  selector: 'app-circular-player',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="no-select relative flex items-center justify-center"
      role="group"
      aria-label="iPod circular click wheel"
    >
      <!-- Outer Rotating Liquid Glass Click Wheel -->
      <div
        #wheelEl
        tabindex="0"
        role="slider"
        [attr.aria-label]="
          mode() === 'list'
            ? 'Rotate wheel to scroll items, press center to select, top for Menu'
            : 'Rotate wheel for next or previous track, press center to play or pause'
        "
        [attr.aria-valuetext]="isPlaying() ? 'Playing' : 'Paused'"
        (pointerdown)="onPointerDown($event)"
        (pointermove)="onPointerMove($event)"
        (pointerup)="onPointerUp($event)"
        (pointercancel)="onPointerCancel($event)"
        (keydown)="onKeyDown($event)"
        class="wheel-ring relative flex h-[268px] w-[268px] cursor-grab items-center justify-center rounded-full active:cursor-grabbing sm:h-[288px] sm:w-[288px]"
        [class.wheel-ring-dragging]="isDragging()"
      >
        <!-- Minimal single orbital pip (rotates smoothly with finger) -->
        <svg
          #dialSvg
          viewBox="0 0 248 248"
          class="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <circle
            cx="124"
            cy="11"
            r="3.2"
            style="fill: var(--accent-primary)"
            [attr.opacity]="isDragging() ? 0.95 : 0.5"
          />
        </svg>

        <!-- 12 o'clock: MENU -->
        <span
          class="pointer-events-none absolute top-5 text-[12px] font-semibold tracking-[0.14em] transition-colors duration-150"
          [class.text-[var(--accent-primary)]]="activeZone() === 'menu'"
          [class.text-[var(--text-muted)]]="activeZone() !== 'menu'"
          aria-hidden="true"
        >
          MENU
        </span>

        <!-- 9 o'clock: Previous -->
        <span
          class="pointer-events-none absolute left-5 flex items-center justify-center transition-colors duration-150"
          [class.text-[var(--accent-primary)]]="activeZone() === 'prev'"
          [class.text-[var(--text-muted)]]="activeZone() !== 'prev'"
          aria-hidden="true"
        >
          <lucide-icon [img]="skipBackIcon" [size]="18" [strokeWidth]="1.8" class="icon-filled" />
        </span>

        <!-- 3 o'clock: Next -->
        <span
          class="pointer-events-none absolute right-5 flex items-center justify-center transition-colors duration-150"
          [class.text-[var(--accent-primary)]]="activeZone() === 'next'"
          [class.text-[var(--text-muted)]]="activeZone() !== 'next'"
          aria-hidden="true"
        >
          <lucide-icon [img]="skipForwardIcon" [size]="18" [strokeWidth]="1.8" class="icon-filled" />
        </span>

        <!-- 6 o'clock: Play / Pause (only in list mode) -->
        @if (mode() === 'list') {
          <span
            class="pointer-events-none absolute bottom-5 flex items-center justify-center transition-colors duration-150"
            [class.text-[var(--accent-primary)]]="activeZone() === 'play'"
            [class.text-[var(--text-muted)]]="activeZone() !== 'play'"
            aria-hidden="true"
          >
            <lucide-icon
              [img]="isPlaying() ? pauseIcon : playIcon"
              [size]="16"
              [strokeWidth]="1.8"
              class="icon-filled"
            />
          </span>
        }

        <!-- Center Glass Button (pure minimalist concave disc) -->
        <button
          type="button"
          [attr.aria-label]="
            mode() === 'list' ? 'Select highlighted item' : isPlaying() ? 'Pause' : 'Play'
          "
          (pointerdown)="$event.stopPropagation()"
          (click)="onCenterClick($event)"
          class="center-btn relative z-10 flex h-[108px] w-[108px] cursor-pointer items-center justify-center rounded-full text-[var(--text-primary)] transition-transform duration-150 active:scale-95 sm:h-[116px] sm:w-[116px]"
          [class.center-btn-playing]="mode() === 'player' && isPlaying()"
        >
          @if (mode() === 'list') {
            <span class="h-2.5 w-2.5 rounded-full bg-[var(--accent-primary)]/80" aria-hidden="true"></span>
          } @else {
            <lucide-icon
              [img]="isPlaying() ? pauseIcon : playIcon"
              [size]="34"
              [strokeWidth]="1.6"
              class="icon-filled"
              [class.translate-x-[2px]]="!isPlaying()"
            />
          }
        </button>
      </div>
    </div>
  `,
  styles: `
    .wheel-ring {
      touch-action: none;
      background: radial-gradient(
        circle at 30% 20%,
        rgba(255, 255, 255, 0.09) 0%,
        rgba(255, 255, 255, 0.025) 100%
      );
      border: 1px solid var(--glass-border);
      backdrop-filter: blur(var(--glass-blur)) saturate(160%);
      -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(160%);
      box-shadow: var(--glass-shadow);
      transition:
        border-color var(--duration-fast) var(--ease-ios),
        box-shadow var(--duration-fast) var(--ease-ios);
    }

    .wheel-ring-dragging {
      border-color: var(--accent-border);
    }

    .center-btn {
      background: color-mix(in srgb, var(--bg-secondary) 82%, transparent);
      border: 1px solid var(--glass-border);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
    }

    .center-btn-playing {
      border-color: var(--accent-border);
      color: var(--accent-primary);
    }
  `,
})
export class CircularPlayerComponent implements AfterViewInit, OnDestroy {
  readonly isPlaying = input<boolean>(false);
  readonly mode = input<WheelMode>('player');

  readonly rotate = output<'cw' | 'ccw'>();
  readonly centerPress = output<void>();
  readonly menuPress = output<void>();
  readonly togglePlay = output<void>();
  readonly nextTrack = output<void>();
  readonly previousTrack = output<void>();

  protected readonly playIcon = Play;
  protected readonly pauseIcon = Pause;
  protected readonly skipBackIcon = SkipBack;
  protected readonly skipForwardIcon = SkipForward;

  protected readonly isDragging = signal(false);
  protected readonly activeZone = signal<'menu' | 'prev' | 'next' | 'play' | null>(null);

  private readonly wheelEl = viewChild<ElementRef<HTMLElement>>('wheelEl');
  private readonly dialSvg = viewChild<ElementRef<SVGElement>>('dialSvg');

  private rotateDialTo: gsap.QuickToFunc | null = null;
  private activePointerId: number | null = null;
  private lastAngle = 0;
  private cumulativeRotation = 0;
  private detentAccumulator = 0;
  private totalDragAngle = 0;
  private zoneTimer: ReturnType<typeof setTimeout> | null = null;

  ngAfterViewInit(): void {
    const svg = this.dialSvg()?.nativeElement;
    if (svg) {
      gsap.set(svg, { transformOrigin: '50% 50%' });
      this.rotateDialTo = gsap.quickTo(svg, 'rotation', {
        duration: prefersReducedMotion() ? 0 : 0.14,
        ease: 'power2.out',
      });
    }
  }

  ngOnDestroy(): void {
    if (this.zoneTimer) clearTimeout(this.zoneTimer);
  }

  protected onCenterClick(event: MouseEvent): void {
    event.stopPropagation();
    this.centerPress.emit();
  }

  protected onPointerDown(event: PointerEvent): void {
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

    const detent = this.mode() === 'list' ? DETENT_DEGREES_LIST : DETENT_DEGREES_PLAYER;

    if (this.detentAccumulator >= detent) {
      this.detentAccumulator -= detent;
      this.rotate.emit('cw');
      this.pulseWheel();
    } else if (this.detentAccumulator <= -detent) {
      this.detentAccumulator += detent;
      this.rotate.emit('ccw');
      this.pulseWheel();
    }
  }

  protected onPointerUp(event: PointerEvent): void {
    if (this.activePointerId !== event.pointerId) return;
    const wheel = this.wheelEl()?.nativeElement;

    if (wheel && this.totalDragAngle < TAP_ANGLE_THRESHOLD) {
      const rect = wheel.getBoundingClientRect();
      const dx = event.clientX - (rect.left + rect.width / 2);
      const dy = event.clientY - (rect.top + rect.height / 2);
      const dist = Math.hypot(dx, dy);

      if (dist > 56) {
        if (Math.abs(dy) > Math.abs(dx)) {
          if (dy < 0) {
            this.flashZone('menu');
            this.menuPress.emit();
          } else {
            this.flashZone('play');
            this.togglePlay.emit();
          }
        } else {
          if (dx > 0) {
            this.flashZone('next');
            this.nextTrack.emit();
          } else {
            this.flashZone('prev');
            this.previousTrack.emit();
          }
        }
        this.pulseWheel();
      }
    }

    this.releasePointer(event);
  }

  protected onPointerCancel(event: PointerEvent): void {
    if (this.activePointerId !== event.pointerId) return;
    this.releasePointer(event);
  }

  protected onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      this.cumulativeRotation += 24;
      this.rotateDialTo?.(this.cumulativeRotation);
      this.rotate.emit('cw');
      this.pulseWheel();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.cumulativeRotation -= 24;
      this.rotateDialTo?.(this.cumulativeRotation);
      this.rotate.emit('ccw');
      this.pulseWheel();
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.centerPress.emit();
    } else if (event.key === 'Escape' || event.key === 'Backspace') {
      event.preventDefault();
      this.menuPress.emit();
    }
  }

  private flashZone(zone: 'menu' | 'prev' | 'next' | 'play'): void {
    this.activeZone.set(zone);
    if (this.zoneTimer) clearTimeout(this.zoneTimer);
    this.zoneTimer = setTimeout(() => this.activeZone.set(null), 300);
  }

  private pulseWheel(): void {
    const wheel = this.wheelEl()?.nativeElement;
    if (wheel && !prefersReducedMotion()) {
      gsap.fromTo(
        wheel,
        { scale: 0.988 },
        { scale: 1, duration: 0.18, ease: 'back.out(2)', clearProps: 'transform' }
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
