import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-playlists',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="px-5 pt-4 pb-6">
      <h1 class="font-display text-2xl font-semibold text-[var(--text-primary)]">Playlists</h1>
      <p class="mt-2 text-sm text-[var(--text-secondary)]">
        Offline playlist creation and management will be built in Phases 2 and 4.
      </p>
    </section>
  `,
})
export class PlaylistsComponent {}
