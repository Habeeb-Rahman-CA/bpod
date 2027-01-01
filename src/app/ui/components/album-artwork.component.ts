import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  input,
  viewChild,
} from '@angular/core';
import gsap from 'gsap';
import { Disc3, LucideAngularModule } from 'lucide-angular';
import { prefersReducedMotion } from '../../core/utils/format.util';

@Component({
  selector: 'app-album-artwork',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      #artContainer
      class="artwork-frame relative overflow-hidden glass-surface"
      [class]="sizeClasses()"
    >
      @if (src()) {
        <img
          [src]="src()"
          [alt]="alt() || 'Album artwork'"
          class="h-full w-full object-cover"
          loading="lazy"
          decoding="async"
        />
      } @else {
        <!-- Minimalist generated Liquid Glass placeholder -->
        <div
          class="relative flex h-full w-full items-center justify-center overflow-hidden"
          [style.background]="placeholderGradient()"
        >
          <div class="placeholder-ring placeholder-ring-outer" aria-hidden="true"></div>
          <div class="placeholder-ring placeholder-ring-inner" aria-hidden="true"></div>
          <lucide-icon
            [img]="discIcon"
            [size]="iconSize()"
            [strokeWidth]="1.4"
            class="relative z-10 text-[var(--accent-primary)]/75"
          />
        </div>
      }
      <!-- Specular top glass sheen -->
      <div
        class="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/[0.12]"
        aria-hidden="true"
      ></div>
    </div>
  `,
  styles: `
    .artwork-frame {
      box-shadow:
        0 18px 44px rgba(0, 0, 0, 0.5),
        inset 0 1px 0 rgba(255, 255, 255, 0.14);
    }

    .placeholder-ring {
      position: absolute;
      border-radius: 9999px;
      border: 1px solid rgba(255, 255, 255, 0.08);
    }

    .placeholder-ring-outer {
      width: 78%;
      height: 78%;
    }

    .placeholder-ring-inner {
      width: 48%;
      height: 48%;
      border-color: rgba(185, 167, 255, 0.16);
    }
  `,
})
export class AlbumArtworkComponent {
  readonly src = input<string | undefined>(undefined);
  readonly seed = input<string>('bPod');
  readonly alt = input<string>('');
  readonly size = input<'xs' | 'sm' | 'md' | 'lg'>('lg');
  readonly animateKey = input<string>('');

  protected readonly discIcon = Disc3;
  private readonly artContainer = viewChild<ElementRef<HTMLElement>>('artContainer');
  private lastKey = '';

  protected readonly sizeClasses = computed(() => {
    switch (this.size()) {
      case 'xs':
        return 'h-12 w-12 rounded-[14px]';
      case 'sm':
        return 'h-16 w-16 rounded-[16px]';
      case 'md':
        return 'h-28 w-28 rounded-[22px]';
      case 'lg':
      default:
        return 'h-[212px] w-[212px] sm:h-[232px] sm:w-[232px] rounded-[30px]';
    }
  });

  protected readonly iconSize = computed(() => {
    switch (this.size()) {
      case 'xs':
        return 20;
      case 'sm':
        return 24;
      case 'md':
        return 34;
      case 'lg':
      default:
        return 56;
    }
  });

  /** Subtle deterministic dark gradient derived from track seed */
  protected readonly placeholderGradient = computed(() => {
    const str = this.seed() || 'bPod';
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash * 31 + str.charCodeAt(i)) | 0;
    }
    const hueOffset = Math.abs(hash) % 36; // Subtle violet-indigo-slate spectrum
    const hue = 242 + hueOffset;
    return `radial-gradient(circle at 28% 24%, hsla(${hue}, 52%, 62%, 0.24), transparent 62%), linear-gradient(155deg, #1a1d28 0%, #101219 100%)`;
  });

  constructor() {
    effect(() => {
      const key = this.animateKey();
      const el = this.artContainer()?.nativeElement;
      if (!el || !key || key === this.lastKey) {
        this.lastKey = key;
        return;
      }
      this.lastKey = key;

      if (prefersReducedMotion()) {
        return;
      }

      gsap.fromTo(
        el,
        { opacity: 0.65, scale: 0.94 },
        { opacity: 1, scale: 1, duration: 0.36, ease: 'power2.out', clearProps: 'transform,opacity' }
      );
    });
  }
}
