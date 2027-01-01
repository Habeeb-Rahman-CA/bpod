import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-glass-switch',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      role="switch"
      [attr.aria-checked]="checked()"
      [attr.aria-label]="ariaLabel() || null"
      (click)="toggled.emit(!checked())"
      class="relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border border-[var(--glass-border)] transition-colors"
      [class.bg-[var(--accent-secondary)]]="checked()"
      [class.bg-[var(--glass-rail)]]="!checked()"
    >
      <span
        class="inline-block h-5 w-5 rounded-full bg-[var(--text-primary)] shadow transition-transform"
        [class.translate-x-6]="checked()"
        [class.translate-x-1]="!checked()"
      ></span>
    </button>
  `,
})
export class GlassSwitchComponent {
  readonly checked = input<boolean>(false);
  readonly ariaLabel = input<string>('');
  readonly toggled = output<boolean>();
}
