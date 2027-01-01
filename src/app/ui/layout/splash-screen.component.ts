import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';
import gsap from 'gsap';
import { prefersReducedMotion } from '../../core/utils/format.util';

@Component({
  selector: 'app-splash-screen',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      #overlay
      role="status"
      aria-label="Loading bPod"
      class="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--bg-primary)] select-none"
    >
      <div #content class="flex items-center justify-center">
        <span
          class="bpod-wordmark font-display text-[56px] leading-none tracking-[-0.045em] sm:text-[64px]"
          aria-label="bPod"
        ><span class="font-normal">b</span><span class="font-semibold">Pod</span></span>
      </div>

      <span
        class="absolute bottom-[calc(var(--safe-bottom)+28px)] text-[11px] font-medium tracking-[0.04em] text-[var(--text-muted)]"
      >
        built by <span class="font-bold text-[var(--text-secondary)]">BiletLabs</span>
      </span>
    </div>
  `,
})
export class SplashScreenComponent implements AfterViewInit, OnDestroy {
  readonly ready = input<boolean>(false);
  readonly finished = output<void>();

  private readonly overlay = viewChild<ElementRef<HTMLElement>>('overlay');
  private readonly content = viewChild<ElementRef<HTMLElement>>('content');

  private minDelayDone = false;
  private dismissed = false;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(() => {
      if (this.ready() && this.minDelayDone) {
        this.dismiss();
      }
    });
  }

  ngAfterViewInit(): void {
    const contentEl = this.content()?.nativeElement;
    if (contentEl && !prefersReducedMotion()) {
      gsap.fromTo(
        contentEl,
        { opacity: 0, scale: 0.94 },
        { opacity: 1, scale: 1, duration: 0.45, ease: 'power3.out' }
      );
    }

    const minMs = prefersReducedMotion() ? 220 : 800;
    this.timer = setTimeout(() => {
      this.minDelayDone = true;
      if (this.ready()) {
        this.dismiss();
      }
    }, minMs);
  }

  ngOnDestroy(): void {
    if (this.timer) clearTimeout(this.timer);
  }

  private dismiss(): void {
    if (this.dismissed) return;
    this.dismissed = true;

    const overlayEl = this.overlay()?.nativeElement;
    const contentEl = this.content()?.nativeElement;

    if (!overlayEl || prefersReducedMotion()) {
      this.finished.emit();
      return;
    }

    const tl = gsap.timeline({ onComplete: () => this.finished.emit() });
    if (contentEl) {
      tl.to(contentEl, { scale: 1.03, opacity: 0, duration: 0.26, ease: 'power2.in' }, 0);
    }
    tl.to(overlayEl, { opacity: 0, duration: 0.32, ease: 'power2.out' }, 0.06);
  }
}
