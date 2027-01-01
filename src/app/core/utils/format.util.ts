import gsap from 'gsap';

export function formatDuration(seconds: number | undefined | null): string {
  if (!seconds || !Number.isFinite(seconds) || seconds < 0) {
    return '0:00';
  }
  const totalSec = Math.floor(seconds);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const padSecs = secs.toString().padStart(2, '0');

  if (hours > 0) {
    return `${hours}:${mins.toString().padStart(2, '0')}:${padSecs}`;
  }
  return `${mins}:${padSecs}`;
}

export function formatBytes(bytes: number | undefined | null): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) {
    return '0 B';
  }
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex++;
  }
  return `${value >= 100 || unitIndex === 0 ? Math.round(value) : value.toFixed(1)} ${units[unitIndex]}`;
}

export function prefersReducedMotion(): boolean {
  if (typeof document !== 'undefined' && document.documentElement.classList.contains('reduce-motion')) {
    return true;
  }
  if (typeof window === 'undefined' || !window.matchMedia) {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const ua = navigator.userAgent;
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function isStandalonePWA(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    nav.standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches
  );
}

const scrollTargets = new WeakMap<HTMLElement, number>();

/**
 * Smoothly scrolls a focused list item inside its positioned scrollable container
 * without ever scrolling the window/document viewport.
 * Tracks intended target scrollTop across rapid ticks so fast CW/CCW reversals
 * never undershoot or leave the first/last item partially clipped.
 */
export function scrollItemIntoContainer(
  item: HTMLElement | undefined,
  index?: number,
  total?: number
): void {
  if (!item) return;
  const container = item.parentElement;
  if (!container) return;

  const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
  if (maxScroll <= 0) {
    gsap.killTweensOf(container, 'scrollTop');
    scrollTargets.set(container, 0);
    if (container.scrollTop !== 0) container.scrollTop = 0;
    return;
  }

  const edgeMargin = 14;
  const viewTop = scrollTargets.get(container) ?? container.scrollTop;
  const viewBottom = viewTop + container.clientHeight;
  let targetScroll: number | null = null;

  if (index === 0) {
    targetScroll = 0;
  } else if (typeof index === 'number' && typeof total === 'number' && index >= total - 1) {
    targetScroll = maxScroll;
  } else {
    const itemTop = item.offsetTop;
    const itemBottom = itemTop + item.offsetHeight;

    if (itemTop - edgeMargin < viewTop) {
      targetScroll = Math.max(0, itemTop - edgeMargin);
    } else if (itemBottom + edgeMargin > viewBottom) {
      targetScroll = Math.min(maxScroll, itemBottom + edgeMargin - container.clientHeight);
    }
  }

  if (targetScroll === null) return;

  scrollTargets.set(container, targetScroll);

  if (prefersReducedMotion()) {
    gsap.killTweensOf(container, 'scrollTop');
    container.scrollTop = targetScroll;
  } else {
    gsap.to(container, {
      scrollTop: targetScroll,
      duration: 0.2,
      ease: 'power2.out',
      overwrite: 'auto',
      onComplete: () => {
        if (scrollTargets.get(container) === targetScroll) {
          scrollTargets.delete(container);
        }
      },
    });
  }
}
