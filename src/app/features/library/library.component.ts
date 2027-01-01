import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-library',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="px-5 pt-4 pb-6">
      <h1 class="font-display text-2xl font-semibold text-[var(--text-primary)]">Library</h1>
      <p class="mt-2 text-sm text-[var(--text-secondary)]">
        Local audio library and multi-file importer will be built in Phases 2 and 4.
      </p>
    </section>
  `,
})
export class LibraryComponent {}
