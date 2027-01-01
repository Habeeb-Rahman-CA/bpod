import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-settings',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="px-5 pt-4 pb-6">
      <h1 class="font-display text-2xl font-semibold text-[var(--text-primary)]">Settings</h1>
      <p class="mt-2 text-sm text-[var(--text-secondary)]">
        Audio preferences, storage monitor, and app info will be built in Phases 2–4.
      </p>
    </section>
  `,
})
export class SettingsComponent {}
