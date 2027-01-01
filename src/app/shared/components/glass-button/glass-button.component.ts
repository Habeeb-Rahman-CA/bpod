import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type GlassButtonVariant = 'glass' | 'ghost' | 'accent' | 'danger';
export type GlassButtonSize = 'sm' | 'md' | 'lg' | 'icon';

@Component({
  selector: 'app-glass-button',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      [type]="type()"
      [disabled]="disabled()"
      [attr.aria-label]="ariaLabel() || null"
      [attr.aria-pressed]="pressed()"
      [class]="buttonClasses()"
    >
      <ng-content />
    </button>
  `,
})
export class GlassButtonComponent {
  readonly variant = input<GlassButtonVariant>('glass');
  readonly size = input<GlassButtonSize>('md');
  readonly active = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  readonly type = input<'button' | 'submit'>('button');
  readonly ariaLabel = input<string>('');
  readonly pressed = input<boolean | null>(null);
  readonly fullWidth = input<boolean>(false);

  protected readonly buttonClasses = computed(() => {
    const base =
      'no-select glass-interactive inline-flex items-center justify-center gap-2 rounded-full font-medium cursor-pointer disabled:opacity-40 disabled:pointer-events-none';

    const sizeMap: Record<GlassButtonSize, string> = {
      sm: 'min-h-[38px] px-3.5 text-xs',
      md: 'min-h-[44px] px-5 text-sm',
      lg: 'min-h-[50px] px-6 text-[15px]',
      icon: 'h-[44px] w-[44px] p-0',
    };

    const variant = this.variant();
    const isActive = this.active();

    let variantClasses = '';
    if (variant === 'glass') {
      variantClasses = isActive
        ? 'glass-surface !border-[var(--accent-border)] !bg-[var(--accent-soft)] text-[var(--accent-primary)]'
        : 'glass-surface text-[var(--text-primary)]';
    } else if (variant === 'ghost') {
      variantClasses = isActive
        ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
        : 'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/[0.05]';
    } else if (variant === 'accent') {
      variantClasses =
        'bg-[var(--accent-primary)] text-[#08090D] font-semibold shadow-[0_8px_24px_rgba(185,167,255,0.25)] hover:bg-[#c8b9ff]';
    } else if (variant === 'danger') {
      variantClasses =
        'bg-[var(--danger-soft)] border border-[rgba(255,107,122,0.28)] text-[var(--danger)] hover:bg-[rgba(255,107,122,0.22)]';
    }

    const width = this.fullWidth() ? 'w-full' : '';
    return `${base} ${sizeMap[this.size()]} ${variantClasses} ${width}`.trim();
  });
}
