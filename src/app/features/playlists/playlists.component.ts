import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ChevronRight, ListMusic, LucideAngularModule, Plus, X } from 'lucide-angular';
import { Playlist } from '../../models/playlist.model';
import { GlassButtonComponent } from '../../shared/components/glass-button/glass-button.component';

@Component({
  selector: 'app-playlists',
  standalone: true,
  imports: [LucideAngularModule, GlassButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="flex flex-col px-5 pt-2 pb-6">
      <!-- Header -->
      <header class="flex items-center justify-between gap-3">
        <div>
          <h1 class="font-display text-[24px] font-semibold leading-tight text-[var(--text-primary)]">
            Playlists
          </h1>
          <p class="mt-0.5 text-xs text-[var(--text-muted)]">
            {{ playlists().length }} {{ playlists().length === 1 ? 'playlist' : 'playlists' }}
          </p>
        </div>

        <app-glass-button variant="glass" size="sm" (click)="showCreateForm.set(!showCreateForm())">
          <lucide-icon [img]="showCreateForm() ? closeIcon : plusIcon" [size]="15" [strokeWidth]="2" />
          <span>{{ showCreateForm() ? 'Cancel' : 'New' }}</span>
        </app-glass-button>
      </header>

      <!-- Minimal inline playlist creator -->
      @if (showCreateForm()) {
        <form
          (submit)="onCreatePlaylist($event)"
          class="glass-elevated mt-4 flex flex-col gap-3 rounded-[20px] p-4"
        >
          <label for="playlist-name" class="text-xs font-medium text-[var(--text-secondary)]">
            Playlist name
          </label>
          <input
            id="playlist-name"
            type="text"
            [value]="newPlaylistName()"
            (input)="onNameInput($event)"
            placeholder="e.g. Morning Adhkar, Surah Al-Kahf"
            maxlength="60"
            class="h-11 rounded-[14px] border border-white/[0.1] bg-black/25 px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-border)] focus:outline-none"
          />
          <div class="flex justify-end">
            <app-glass-button
              type="submit"
              variant="accent"
              size="sm"
              [disabled]="!newPlaylistName().trim()"
            >
              Create Playlist
            </app-glass-button>
          </div>
        </form>
      }

      <!-- Playlist List or Empty State -->
      @if (playlists().length > 0) {
        <ul class="mt-5 space-y-2.5">
          @for (playlist of playlists(); track playlist.id) {
            <li>
              <button
                type="button"
                class="glass-surface glass-interactive flex w-full cursor-pointer items-center justify-between rounded-[18px] px-4 py-3.5 text-left"
              >
                <div class="flex min-w-0 items-center gap-3.5">
                  <div
                    class="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                  >
                    <lucide-icon [img]="listIcon" [size]="20" [strokeWidth]="1.75" />
                  </div>
                  <div class="min-w-0">
                    <p class="truncate text-[15px] font-medium text-[var(--text-primary)]">
                      {{ playlist.name }}
                    </p>
                    <p class="text-xs text-[var(--text-muted)]">
                      {{ playlist.trackIds.length }}
                      {{ playlist.trackIds.length === 1 ? 'track' : 'tracks' }}
                    </p>
                  </div>
                </div>
                <lucide-icon [img]="chevronIcon" [size]="18" class="text-[var(--text-muted)]" />
              </button>
            </li>
          }
        </ul>
      } @else {
        <div
          class="mt-10 flex flex-col items-center justify-center rounded-[24px] border border-white/[0.06] bg-white/[0.02] px-6 py-12 text-center"
        >
          <div
            class="glass-surface flex h-14 w-14 items-center justify-center rounded-full text-[var(--accent-primary)]"
          >
            <lucide-icon [img]="listIcon" [size]="24" [strokeWidth]="1.6" />
          </div>
          <h2 class="mt-4 font-display text-base font-semibold text-[var(--text-primary)]">
            No playlists yet
          </h2>
          <p class="mt-1.5 max-w-[240px] text-xs leading-relaxed text-[var(--text-secondary)]">
            Organize your recitations and nasheeds into distraction-free offline playlists.
          </p>
          <div class="mt-5">
            <app-glass-button variant="glass" size="md" (click)="showCreateForm.set(true)">
              <lucide-icon [img]="plusIcon" [size]="16" [strokeWidth]="2" />
              <span>Create Playlist</span>
            </app-glass-button>
          </div>
        </div>
      }
    </section>
  `,
})
export class PlaylistsComponent {
  protected readonly plusIcon = Plus;
  protected readonly closeIcon = X;
  protected readonly listIcon = ListMusic;
  protected readonly chevronIcon = ChevronRight;

  protected readonly playlists = signal<Playlist[]>([]);
  protected readonly showCreateForm = signal(false);
  protected readonly newPlaylistName = signal('');

  protected onNameInput(event: Event): void {
    this.newPlaylistName.set((event.target as HTMLInputElement).value);
  }

  protected onCreatePlaylist(event: Event): void {
    event.preventDefault();
    const name = this.newPlaylistName().trim();
    if (!name) return;

    // Temporary in-memory preview; persisted via PlaylistService + IndexedDB in Phase 4
    this.playlists.update((list) => [
      {
        id: crypto.randomUUID(),
        name,
        trackIds: [],
        dateCreated: Date.now(),
      },
      ...list,
    ]);
    this.newPlaylistName.set('');
    this.showCreateForm.set(false);
  }
}
