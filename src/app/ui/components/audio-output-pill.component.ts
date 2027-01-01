import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import gsap from 'gsap';
import { Headphones, LucideAngularModule, Smartphone, Volume2 } from 'lucide-angular';
import { AudioOutputService } from '../../core/services/audio-output.service';
import { isIOSDevice, prefersReducedMotion } from '../../core/utils/format.util';

@Component({
  selector: 'app-audio-output-pill',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      #pillEl
      type="button"
      (click)="audioOutput.detectOutput(false)"
      [attr.aria-label]="'Audio output: ' + audioOutput.output().label"
      class="no-select glass-interactive inline-flex h-8 max-w-[200px] cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium tracking-[-0.01em]"
      [class.border-[var(--accent-border)]]="audioOutput.isHeadphonesConnected()"
      [class.bg-[var(--accent-soft)]]="audioOutput.isHeadphonesConnected()"
      [class.text-[var(--accent-primary)]]="audioOutput.isHeadphonesConnected()"
      [class.border-[var(--glass-border)]]="!audioOutput.isHeadphonesConnected()"
      [class.bg-[var(--glass-bg)]]="!audioOutput.isHeadphonesConnected()"
      [class.text-[var(--text-muted)]]="!audioOutput.isHeadphonesConnected()"
    >
      <lucide-icon
        [img]="audioOutput.isHeadphonesConnected() ? headphonesIcon : (isIOS ? iphoneIcon : speakerIcon)"
        [size]="15"
        [strokeWidth]="2"
        class="shrink-0"
      />
      <span class="truncate">{{ audioOutput.output().label }}</span>
    </button>
  `,
})
export class AudioOutputPillComponent {
  protected readonly audioOutput = inject(AudioOutputService);
  protected readonly isIOS = isIOSDevice();

  protected readonly headphonesIcon = Headphones;
  protected readonly iphoneIcon = Smartphone;
  protected readonly speakerIcon = Volume2;

  private readonly pillEl = viewChild<ElementRef<HTMLElement>>('pillEl');
  private lastConnected = false;

  constructor() {
    effect(() => {
      const connected = this.audioOutput.isHeadphonesConnected();
      const el = this.pillEl()?.nativeElement;
      if (el && connected !== this.lastConnected && !prefersReducedMotion()) {
        gsap.fromTo(
          el,
          { scale: 0.9 },
          { scale: 1, duration: 0.3, ease: 'back.out(2.2)', clearProps: 'transform' }
        );
      }
      this.lastConnected = connected;
    });
  }
}
