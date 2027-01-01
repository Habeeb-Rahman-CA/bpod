import { Injectable, OnDestroy, signal } from '@angular/core';
import { isIOSDevice } from '../utils/format.util';

const MIN_TICK_INTERVAL_MS = 28;

@Injectable({
  providedIn: 'root',
})
export class HapticService implements OnDestroy {
  private readonly isIOS = isIOSDevice();
  private readonly _enabled = signal<boolean>(true);
  readonly enabled = this._enabled.asReadonly();

  private containerEl: HTMLDivElement | null = null;
  private labelEl: HTMLLabelElement | null = null;
  private lastTickTime = 0;

  constructor() {
    if (this.isIOS && typeof document !== 'undefined') {
      this.mountIOSSwitchTrigger();
    }
  }

  ngOnDestroy(): void {
    this.containerEl?.remove();
    this.containerEl = null;
    this.labelEl = null;
  }

  setEnabled(enabled: boolean): void {
    this._enabled.set(enabled);
  }

  /**
   * Subtle mechanical notch tick while rotating the wheel like a physical knob.
   * Must be called synchronously inside a pointer/touch handler for iOS activation.
   */
  tick(): void {
    if (!this._enabled()) return;

    const now = performance.now();
    if (now - this.lastTickTime < MIN_TICK_INTERVAL_MS) return;
    this.lastTickTime = now;

    this.triggerNative(8);
  }

  /**
   * Crisp tactile button click for Center, MENU, Prev, Next, and Play/Pause presses.
   */
  click(): void {
    if (!this._enabled()) return;
    this.lastTickTime = performance.now();
    this.triggerNative(14);
  }

  private triggerNative(androidDurationMs: number): void {
    if (this.isIOS) {
      // iOS 18+ Safari triggers native Taptic Engine feedback via <label> -> <input type="checkbox" switch>
      try {
        this.labelEl?.click();
      } catch {
        // Ignore on unsupported WebKit builds
      }
      return;
    }

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(androidDurationMs);
      } catch {
        // Ignore if blocked before first user gesture
      }
    }
  }

  /**
   * Mounts an off-screen native HTML switch control (not display:none, which can suppress
   * WebKit's native Taptic Engine trigger on iOS 18+).
   */
  private mountIOSSwitchTrigger(): void {
    const id = 'bpod-ios-haptic-switch';
    const wrapper = document.createElement('div');
    wrapper.setAttribute('aria-hidden', 'true');
    wrapper.style.cssText =
      'position:fixed;top:-200px;left:-200px;width:1px;height:1px;opacity:0.001;overflow:hidden;pointer-events:none;';

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.id = id;
    input.tabIndex = -1;
    input.setAttribute('switch', '');

    const label = document.createElement('label');
    label.htmlFor = id;

    wrapper.appendChild(input);
    wrapper.appendChild(label);
    document.body.appendChild(wrapper);

    this.containerEl = wrapper;
    this.labelEl = label;
  }
}
