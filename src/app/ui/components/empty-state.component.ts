import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LucideAngularModule, LucideIconData } from 'lucide-angular';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="mt-6 flex flex-col items-center justify-center rounded-[var(--radius-lg)] border border-[var(--glass-border-subtle)] bg-[var(--glass-bg-subtle)] px-6 py-9 text-center"
    >
      @if (icon(); as iconImg) {
        <div
          class="glass-surface mb-3 flex h-12 w-12 items-center justify-center rounded-full text-[var(--accent-primary)]"
        >
          <lucide-icon [img]="iconImg" [size]="22" [strokeWidth]="1.8" />
        </div>
      }
      <h2 class="font-display text-[16px] font-semibold text-[var(--text-primary)]">
        {{ title() }}
      </h2>
      @if (description()) {
        <p class="mt-1 max-w-[240px] text-[13px] leading-relaxed text-[var(--text-secondary)]">
          {{ description() }}
        </p>
      }
      <ng-content />
    </div>
  `,
})
export class EmptyStateComponent {
  readonly title = input.required<string>();
  readonly description = input<string>('');
  readonly icon = input<LucideIconData | null>(null);
}
