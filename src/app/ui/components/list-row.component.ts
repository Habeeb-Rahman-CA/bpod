import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ChevronRight, LucideAngularModule, LucideIconData } from 'lucide-angular';

@Component({
  selector: 'app-list-row',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="flex w-full items-center justify-between rounded-[var(--radius-md)] border border-transparent px-4 py-3.5 transition-colors duration-150"
      [class.glass-row-focused]="focused()"
    >
      <div class="flex min-w-0 items-center gap-3.5">
        @if (icon(); as iconImg) {
          <lucide-icon
            [img]="iconImg"
            [size]="20"
            [strokeWidth]="1.9"
            class="shrink-0"
            [class.text-[var(--accent-primary)]]="accentIcon() || focused()"
            [class.text-[var(--text-muted)]]="!accentIcon() && !focused()"
          />
        }
        <span
          class="truncate text-[18px] font-medium tracking-[-0.017em]"
          [class.text-[var(--danger)]]="danger()"
          [class.text-[var(--text-primary)]]="!danger() && focused()"
          [class.text-[var(--text-secondary)]]="!danger() && !focused()"
        >
          {{ label() }}
        </span>
      </div>

      <div class="flex shrink-0 items-center gap-2 text-[14px]">
        @if (meta()) {
          <span
            class="tabular-nums"
            [class.capitalize]="capitalizeMeta()"
            [class.text-[var(--danger)]]="danger()"
            [class.text-[var(--accent-primary)]]="!danger() && highlightMeta() && focused()"
            [class.text-[var(--text-muted)]]="!danger() && !(highlightMeta() && focused())"
          >
            {{ meta() }}
          </span>
        }
        @if (chevron()) {
          <lucide-icon [img]="chevronIcon" [size]="18" class="text-[var(--text-muted)]" />
        }
      </div>
    </div>
  `,
})
export class ListRowComponent {
  readonly label = input.required<string>();
  readonly meta = input<string>('');
  readonly icon = input<LucideIconData | null>(null);
  readonly focused = input<boolean>(false);
  readonly chevron = input<boolean>(false);
  readonly danger = input<boolean>(false);
  readonly accentIcon = input<boolean>(false);
  readonly highlightMeta = input<boolean>(false);
  readonly capitalizeMeta = input<boolean>(false);

  protected readonly chevronIcon = ChevronRight;
}
