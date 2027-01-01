import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LucideAngularModule, LucideIconData } from 'lucide-angular';

@Component({
  selector: 'app-glass-section',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-2">
      @if (heading()) {
        <h2
          class="flex items-center gap-2 px-1 text-[12px] font-medium uppercase tracking-[0.05em] text-[var(--text-muted)]"
        >
          @if (icon(); as iconImg) {
            <lucide-icon [img]="iconImg" [size]="14" [strokeWidth]="1.9" />
          }
          <span>{{ heading() }}</span>
        </h2>
      }
      <div
        class="glass-surface rounded-[20px]"
        [class.divide-y]="divided()"
        [class.divide-white/[0.06]]="divided()"
        [class.p-4]="padded()"
      >
        <ng-content />
      </div>
    </div>
  `,
})
export class GlassSectionComponent {
  readonly heading = input<string>('');
  readonly icon = input<LucideIconData | null>(null);
  readonly divided = input<boolean>(true);
  readonly padded = input<boolean>(false);
}
