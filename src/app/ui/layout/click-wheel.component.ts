import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import gsap from 'gsap';
import {
  LucideAngularModule,
  Pause,
  Play,
  SkipBack,
  SkipForward,
} from 'lucide-angular';
import { HapticService, IOS_HAPTIC_SWITCH_ID } from '../../core/services/haptic.service';
import { WheelMode, WheelStepResult } from '../../core/services/wheel-navigation.service';
import { prefersReducedMotion } from '../../core/utils/format.util';

const DETENT_DEGREES_PLAYER = 48;
const KNOB_NOTCH_DEGREES_PLAYER = 24;
const DETENT_DEGREES_LIST = 26;
const TAP_ANGLE_THRESHOLD = 8;
const MIN_RING_RADIUS = 38;
const REVERSE_NOISE_DEGREES = 3.5;
const MAX_FRAME_DELTA = 65;
const HOLD_SCRUB_DELAY_MS = 380;
const HOLD_SCRUB_INTERVAL_MS = 300;
const HOLD_SCRUB_SECONDS = 10;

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
            : 'Rotate wheel for next or previous track, press center to play or pause, hold left or right to scrub'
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
        <!-- Rotating subtle knurled rim & orbital indicator -->
        <svg
          #dialSvg
          viewBox="0 0 248 248"
          class="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <g>
            @for (dot of rimDots; track dot.angle) {
              <circle
                [attr.cx]="dot.x"
                [attr.cy]="dot.y"
                r="0.95"
                fill="rgba(255, 255, 255, 0.14)"
              />
            }
            <circle
              cx="124"
              cy="11"
              r="3.2"
              style="fill: var(--accent-primary)"
              [attr.opacity]="isDragging() ? 0.95 : 0.5"
            />
          </g>
        </svg>

        <!-- 9 o'clock: Previous (hold to rewind 10s) -->
        <span
          class="pointer-events-none absolute left-5 flex items-center justify-center transition-colors duration-150"
          [class.text-[var(--accent-primary)]]="activeZone() === 'prev'"
          [class.text-[var(--text-muted)]]="activeZone() !== 'prev'"
          aria-hidden="true"
        >
          <lucide-icon [img]="skipBackIcon" [size]="18" [strokeWidth]="1.8" class="icon-filled" />
        </span>

        <!-- 3 o'clock: Next (hold to fast-forward 10s) -->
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

        <!-- Center Glass Button (uses native switch <label> for real iOS Taptic click eligibility) -->
        <label
          #centerBtn
          [attr.for]="haptic.enabled() ? iosSwitchId : null"
          role="button"
          tabindex="0"
          [attr.aria-label]="
            mode() === 'list' ? 'Select highlighted item' : isPlaying() ? 'Pause' : 'Play'
          "
          (pointerdown)="onCenterPointerDown($event)"
          (click)="onCenterClick($event)"
          class="center-btn relative z-10 flex h-[108px] w-[108px] cursor-pointer items-center justify-center rounded-full text-[var(--text-primary)] transition-transform duration-100 active:scale-[0.93] sm:h-[116px] sm:w-[116px]"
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
        </label>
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
  protected readonly haptic = inject(HapticService);
  protected readonly iosSwitchId = IOS_HAPTIC_SWITCH_ID;

  readonly isPlaying = input<boolean>(false);
  readonly mode = input<WheelMode>('player');
  /** Optional synchronous rotation handler returning whether focus moved or hit an edge */
  readonly onRotateStep = input<((dir: 'cw' | 'ccw') => WheelStepResult) | null>(null);

  readonly rotate = output<'cw' | 'ccw'>();
  readonly centerPress = output<void>();
  readonly menuPress = output<void>();
  readonly togglePlay = output<void>();
  readonly nextTrack = output<void>();
  readonly previousTrack = output<void>();
  readonly scrubDelta = output<number>();

  protected readonly playIcon = Play;
  protected readonly pauseIcon = Pause;
  protected readonly skipBackIcon = SkipBack;
  protected readonly skipForwardIcon = SkipForward;

  protected readonly isDragging = signal(false);
  protected readonly activeZone = signal<'menu' | 'prev' | 'next' | 'play' | null>(null);

  protected readonly rimDots = Array.from({ length: 24 }, (_, i) => {
    const angle = i * 15;
    const rad = ((angle - 90) * Math.PI) / 180;
    const r = 113;
    return {
      angle,
      x: (124 + Math.cos(rad) * r).toFixed(2),
      y: (124 + Math.sin(rad) * r).toFixed(2),
    };
  });

  private readonly wheelEl = viewChild<ElementRef<HTMLElement>>('wheelEl');
  private readonly dialSvg = viewChild<ElementRef<SVGElement>>('dialSvg');
  private readonly centerBtn = viewChild<ElementRef<HTMLElement>>('centerBtn');

  private rotateDialTo: gsap.QuickToFunc | null = null;
  private activePointerId: number | null = null;
  private wheelCenterX = 0;
  private wheelCenterY = 0;
  private lastAngle: number | null = null;
  private cumulativeRotation = 0;
  private detentAccumulator = 0;
  private notchAccumulator = 0;
  private reverseBuffer = 0;
  private totalDragAngle = 0;
  private hasStepped = false;
  private hasHeldScrub = false;
  private lastBoundaryDir: 'cw' | 'ccw' | null = null;

  private zoneTimer: ReturnType<typeof setTimeout> | null = null;
  private holdDelayTimer: ReturnType<typeof setTimeout> | null = null;
  private holdRepeatTimer: ReturnType<typeof setInterval> | null = null;

  ngAfterViewInit(): void {
    const svg = this.dialSvg()?.nativeElement;
    if (svg) {
      gsap.set(svg, { transformOrigin: '50% 50%' });
      this.rotateDialTo = gsap.quickTo(svg, 'rotation', {
        duration: prefersReducedMotion() ? 0 : 0.08,
        ease: 'power2.out',
      });
    }
  }

  ngOnDestroy(): void {
    if (this.zoneTimer) clearTimeout(this.zoneTimer);
    this.clearHoldScrubTimers();
  }

  protected onCenterPointerDown(event: PointerEvent): void {
    event.stopPropagation();
    this.haptic.unlockAudio();
  }

  protected onCenterClick(event: MouseEvent): void {
    event.stopPropagation();
    // Native <label for="switch"> handles iOS switch toggle directly on tap
    this.haptic.click(true);
    this.pulseCenterButton();
    this.centerPress.emit();
  }

  protected onPointerDown(event: PointerEvent): void {
    if (this.activePointerId !== null) return;
    const wheel = this.wheelEl()?.nativeElement;
    if (!wheel) return;

    this.haptic.unlockAudio();

    const rect = wheel.getBoundingClientRect();
    this.wheelCenterX = rect.left + rect.width / 2;
    this.wheelCenterY = rect.top + rect.height / 2;

    this.activePointerId = event.pointerId;
    wheel.setPointerCapture(event.pointerId);
    this.isDragging.set(true);
    this.detentAccumulator = 0;
    this.notchAccumulator = 0;
    this.reverseBuffer = 0;
    this.totalDragAngle = 0;
    this.hasStepped = false;
    this.hasHeldScrub = false;
    this.lastBoundaryDir = null;

    const dx = event.clientX - this.wheelCenterX;
    const dy = event.clientY - this.wheelCenterY;
    const dist = Math.hypot(dx, dy);
    this.lastAngle = dist >= MIN_RING_RADIUS ? (Math.atan2(dy, dx) * 180) / Math.PI : null;

    // Classic iPod hold-to-scrub on Left (9 o'clock) or Right (3 o'clock)
    if (dist > 56 && Math.abs(dx) > Math.abs(dy)) {
      const scrubDir = dx > 0 ? 1 : -1;
      const zone = scrubDir > 0 ? 'next' : 'prev';
      this.holdDelayTimer = setTimeout(() => {
        if (this.activePointerId === null || this.totalDragAngle >= TAP_ANGLE_THRESHOLD) return;
        this.hasHeldScrub = true;
        this.activeZone.set(zone);
        this.haptic.tick();
        this.scrubDelta.emit(scrubDir * HOLD_SCRUB_SECONDS);
        this.holdRepeatTimer = setInterval(() => {
          this.haptic.tick();
          this.scrubDelta.emit(scrubDir * HOLD_SCRUB_SECONDS);
        }, HOLD_SCRUB_INTERVAL_MS);
      }, HOLD_SCRUB_DELAY_MS);
    }
  }

  protected onPointerMove(event: PointerEvent): void {
    if (this.activePointerId !== event.pointerId) return;

    const dx = event.clientX - this.wheelCenterX;
    const dy = event.clientY - this.wheelCenterY;
    const dist = Math.hypot(dx, dy);

    if (dist < MIN_RING_RADIUS) {
      this.lastAngle = null;
      return;
    }

    const currentAngle = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (this.lastAngle === null) {
      this.lastAngle = currentAngle;
      return;
    }

    let delta = currentAngle - this.lastAngle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    this.lastAngle = currentAngle;

    if (Math.abs(delta) > MAX_FRAME_DELTA || Math.abs(delta) < 0.05) {
      return;
    }

    // Cancel hold-to-scrub as soon as thumb starts rotating
    if (this.totalDragAngle + Math.abs(delta) >= TAP_ANGLE_THRESHOLD) {
      this.clearHoldScrubTimers();
    }

    // Symmetrical direction reversal reset
    if (
      this.detentAccumulator !== 0 &&
      Math.sign(delta) !== Math.sign(this.detentAccumulator)
    ) {
      this.reverseBuffer += Math.abs(delta);
      if (this.reverseBuffer >= REVERSE_NOISE_DEGREES) {
        this.detentAccumulator = 0;
        this.notchAccumulator = 0;
        this.reverseBuffer = 0;
        this.lastBoundaryDir = null;
      } else {
        return;
      }
    } else {
      this.reverseBuffer = 0;
    }

    this.cumulativeRotation += delta;
    this.detentAccumulator += delta;
    this.notchAccumulator += delta;
    this.totalDragAngle += Math.abs(delta);

    this.rotateDialTo?.(this.cumulativeRotation);

    const isList = this.mode() === 'list';
    const detent = isList ? DETENT_DEGREES_LIST : DETENT_DEGREES_PLAYER;

    if (!isList && Math.abs(this.notchAccumulator) >= KNOB_NOTCH_DEGREES_PLAYER) {
      this.notchAccumulator = this.notchAccumulator % KNOB_NOTCH_DEGREES_PLAYER;
      this.haptic.tick();
    }

    let stepsThisFrame = 0;
    const maxStepsPerFrame = 4;

    while (this.detentAccumulator >= detent && stepsThisFrame < maxStepsPerFrame) {
      this.detentAccumulator -= detent;
      this.hasStepped = true;
      stepsThisFrame++;
      this.dispatchStep('cw');
    }

    while (this.detentAccumulator <= -detent && stepsThisFrame < maxStepsPerFrame) {
      this.detentAccumulator += detent;
      this.hasStepped = true;
      stepsThisFrame++;
      this.dispatchStep('ccw');
    }
  }

  protected onPointerUp(event: PointerEvent): void {
    if (this.activePointerId !== event.pointerId) return;
    this.clearHoldScrubTimers();

    if (!this.hasStepped && !this.hasHeldScrub && this.totalDragAngle < TAP_ANGLE_THRESHOLD) {
      const dx = event.clientX - this.wheelCenterX;
      const dy = event.clientY - this.wheelCenterY;
      const dist = Math.hypot(dx, dy);

      if (dist > 56) {
        this.haptic.click();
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
    this.clearHoldScrubTimers();
    this.releasePointer(event);
  }

  protected onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      this.cumulativeRotation += 24;
      this.rotateDialTo?.(this.cumulativeRotation);
      this.dispatchStep('cw');
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.cumulativeRotation -= 24;
      this.rotateDialTo?.(this.cumulativeRotation);
      this.dispatchStep('ccw');
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.haptic.click();
      this.pulseCenterButton();
      this.centerPress.emit();
    } else if (event.key === 'Escape' || event.key === 'Backspace') {
      event.preventDefault();
      this.haptic.click();
      this.menuPress.emit();
    }
  }

  private dispatchStep(dir: 'cw' | 'ccw'): void {
    const syncFn = this.onRotateStep();
    if (syncFn) {
      const result = syncFn(dir);
      if (result === 'moved') {
        this.lastBoundaryDir = null;
        this.haptic.tick();
        this.pulseWheel();
      } else if (result === 'boundary' && this.lastBoundaryDir !== dir) {
        // Fire one subtle stop tick when hitting the top/bottom edge, then stay quiet
        this.lastBoundaryDir = dir;
        this.haptic.tick();
      }
      return;
    }

    this.haptic.tick();
    this.rotate.emit(dir);
    this.pulseWheel();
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
        { scale: 0.992 },
        { scale: 1, duration: 0.14, ease: 'power2.out', overwrite: 'auto', clearProps: 'transform' }
      );
    }
  }

  private pulseCenterButton(): void {
    const btn = this.centerBtn()?.nativeElement;
    if (btn && !prefersReducedMotion()) {
      gsap.fromTo(
        btn,
        { scale: 0.93 },
        { scale: 1, duration: 0.2, ease: 'back.out(2.2)', overwrite: 'auto', clearProps: 'transform' }
      );
    }
  }

  private clearHoldScrubTimers(): void {
    if (this.holdDelayTimer) {
      clearTimeout(this.holdDelayTimer);
      this.holdDelayTimer = null;
    }
    if (this.holdRepeatTimer) {
      clearInterval(this.holdRepeatTimer);
      this.holdRepeatTimer = null;
    }
    if (this.hasHeldScrub) {
      this.activeZone.set(null);
    }
  }

  private releasePointer(event: PointerEvent): void {
    const wheel = this.wheelEl()?.nativeElement;
    if (wheel && wheel.hasPointerCapture(event.pointerId)) {
      wheel.releasePointerCapture(event.pointerId);
    }
    this.activePointerId = null;
    this.lastAngle = null;
    this.isDragging.set(false);
    this.detentAccumulator = 0;
    this.notchAccumulator = 0;
    this.reverseBuffer = 0;
    this.lastBoundaryDir = null;
  }
}
