import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-scroll-rail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (total() > visibleThreshold()) {
      <div
        class="pointer-events-none absolute top-2 right-1 bottom-2 w-[2.5px] rounded-full bg-[var(--glass-rail)]"
        aria-hidden="true"
      >
        <div
          class="w-full rounded-full bg-[var(--accent-primary)]/70 transition-all duration-150"
          [style.height.%]="thumbHeight()"
          [style.transform]="'translateY(' + thumbTranslate() + '%)'"
        ></div>
      </div>
    }
  `,
})
export class ScrollRailComponent {
  readonly index = input<number>(0);
  readonly total = input<number>(0);
  readonly visibleThreshold = input<number>(6);

  protected readonly thumbHeight = computed(() => {
    const t = this.total();
    if (t <= 0) return 100;
    return Math.max(16, Math.min(60, Math.round((this.visibleThreshold() / t) * 100)));
  });

  protected readonly thumbTranslate = computed(() => {
    const t = this.total();
    if (t <= 1) return 0;
    const progress = Math.min(1, Math.max(0, this.index() / (t - 1)));
    const h = this.thumbHeight();
    return progress * ((100 - h) / h) * 100;
  });
}
