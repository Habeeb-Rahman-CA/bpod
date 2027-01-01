import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-page-header',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="flex items-center justify-between gap-3">
      <div class="min-w-0">
        <h1
          class="truncate font-display text-[28px] font-bold leading-tight tracking-[-0.028em] text-[var(--text-primary)]"
        >
          {{ title() }}
        </h1>
        @if (subtitle()) {
          <p class="mt-0.5 text-[13px] text-[var(--text-muted)]">
            {{ subtitle() }}
          </p>
        }
      </div>
      <div class="shrink-0">
        <ng-content />
      </div>
    </header>
  `,
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
}
