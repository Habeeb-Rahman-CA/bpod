import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-player',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="flex h-full flex-col items-center justify-center px-6 text-center">
      <p class="font-display text-xs font-semibold uppercase tracking-[0.22em] text-[var(--accent-primary)]">
        bPod
      </p>
      <h1 class="mt-2 font-display text-2xl font-semibold text-[var(--text-primary)]">
        Player
      </h1>
      <p class="mt-2 max-w-[260px] text-sm text-[var(--text-secondary)]">
        Floating circular wheel and playback view will be built in Phase 2.
      </p>
    </section>
  `,
})
export class PlayerComponent {}
