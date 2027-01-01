import { ElementRef, Signal, effect, signal, untracked } from '@angular/core';
import gsap from 'gsap';
import {
  WheelNavigationService,
  WheelStepResult,
} from '../services/wheel-navigation.service';
import { prefersReducedMotion, scrollItemIntoContainer } from './format.util';

export interface WheelListOptions {
  /** Key used to remember cursor position when returning via MENU */
  storageKey: () => string;
  /** Reactive count of rows in the active list */
  itemCount: Signal<number>;
  /** ViewChildren signal of the <li> elements */
  rows: Signal<readonly ElementRef<HTMLElement>[]>;
  /** Optional hook called whenever focused index moves */
  onMove?: (index: number) => void;
  /** Called synchronously when Center button is pressed */
  onSelect: (index: number) => void;
  /** Called synchronously when MENU is pressed */
  onMenu: () => void;
}

/**
 * Unified iPod Click Wheel list controller shared across Menu, Library, Playlists, and Settings.
 * Guarantees consistent CW/CCW stepping, remembered focus positions, edge-safe GSAP scrolling,
 * and subtle elastic boundary feedback at top and bottom of every list.
 */
export class WheelListController {
  readonly focusedIndex = signal(0);
  private lastBoundaryBounceTime = 0;

  constructor(
    private readonly wheelNav: WheelNavigationService,
    private readonly options: WheelListOptions
  ) {
    // Restore saved index on creation
    this.restoreSavedIndex();

    // Clamp index whenever list length changes
    effect(() => {
      const len = this.options.itemCount();
      const current = untracked(() => this.focusedIndex());
      if (len === 0) {
        if (current !== 0) this.focusedIndex.set(0);
      } else if (current >= len) {
        const clamped = len - 1;
        this.focusedIndex.set(clamped);
        this.wheelNav.saveIndex(this.options.storageKey(), clamped);
        this.scrollToCurrent(true);
      }
    });
  }

  attach(): void {
    this.wheelNav.registerHandlers({
      onRotate: (dir) => this.step(dir),
      onSelect: () => this.options.onSelect(this.focusedIndex()),
      onMenu: () => this.options.onMenu(),
    });
    // Ensure remembered item is fully visible right after view renders
    requestAnimationFrame(() => this.scrollToCurrent(true));
  }

  detach(): void {
    this.wheelNav.registerHandlers(null);
  }

  restoreSavedIndex(overrideIndex?: number): void {
    const len = untracked(() => this.options.itemCount());
    const desired =
      typeof overrideIndex === 'number'
        ? overrideIndex
        : this.wheelNav.getSavedIndex(this.options.storageKey(), 0);
    const clamped = len > 0 ? Math.min(len - 1, Math.max(0, desired)) : 0;
    this.focusedIndex.set(clamped);
    this.wheelNav.saveIndex(this.options.storageKey(), clamped);
    requestAnimationFrame(() => this.scrollToCurrent(true));
  }

  step(direction: 'cw' | 'ccw'): WheelStepResult {
    const len = untracked(() => this.options.itemCount());
    if (len <= 0) return 'none';

    const current = untracked(() => this.focusedIndex());
    const delta = direction === 'cw' ? 1 : -1;
    const next = current + delta;

    if (next < 0 || next >= len) {
      this.bounceAtBoundary(next < 0 ? 'top' : 'bottom');
      return 'boundary';
    }

    this.focusedIndex.set(next);
    this.wheelNav.saveIndex(this.options.storageKey(), next);
    this.options.onMove?.(next);
    this.scrollToCurrent(false);
    return 'moved';
  }

  scrollToCurrent(instant = false): void {
    const len = untracked(() => this.options.itemCount());
    const idx = untracked(() => this.focusedIndex());
    const el = untracked(() => this.options.rows())[idx]?.nativeElement;
    if (!el) return;

    if (instant) {
      const container = el.parentElement;
      if (!container) return;
      const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
      if (maxScroll <= 0) {
        container.scrollTop = 0;
        return;
      }
      if (idx === 0) {
        container.scrollTop = 0;
      } else if (idx >= len - 1) {
        container.scrollTop = maxScroll;
      } else {
        const centered = el.offsetTop - (container.clientHeight - el.offsetHeight) / 2;
        container.scrollTop = Math.min(maxScroll, Math.max(0, centered));
      }
      return;
    }

    scrollItemIntoContainer(el, idx, len);
  }

  private bounceAtBoundary(edge: 'top' | 'bottom'): void {
    if (prefersReducedMotion()) return;
    const now = performance.now();
    if (now - this.lastBoundaryBounceTime < 220) return;
    this.lastBoundaryBounceTime = now;

    const firstRow = untracked(() => this.options.rows())[0]?.nativeElement;
    const container = firstRow?.parentElement;
    if (!container) return;

    const offset = edge === 'top' ? 6 : -6;
    gsap.fromTo(
      container,
      { y: offset },
      { y: 0, duration: 0.24, ease: 'power3.out', overwrite: 'auto', clearProps: 'transform' }
    );
  }
}
