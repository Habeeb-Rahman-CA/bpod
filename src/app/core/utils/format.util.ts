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

/**
 * Scroll an item inside its immediate scrollable list without ever scrolling
 * the window/document viewport (prevents iOS PWA notch shift & bottom gap).
 */
export function scrollItemIntoContainer(item: HTMLElement | undefined): void {
  if (!item) return;
  const container = item.parentElement;
  if (!container) return;

  const itemRect = item.getBoundingClientRect();
  const containerRect = container.getBoundingClientRect();
  const itemTop = itemRect.top - containerRect.top + container.scrollTop;
  const itemBottom = itemTop + itemRect.height;
  const viewTop = container.scrollTop;
  const viewBottom = viewTop + container.clientHeight;

  if (itemTop < viewTop) {
    container.scrollTo({ top: itemTop, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  } else if (itemBottom > viewBottom) {
    container.scrollTo({
      top: itemBottom - container.clientHeight,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }
}
