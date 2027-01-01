import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { formatDuration } from '../../core/utils/format.util';
import { TrackMetadata } from '../../models/track.model';
import { AlbumArtworkComponent } from './album-artwork.component';

@Component({
  selector: 'app-track-row',
  standalone: true,
  imports: [AlbumArtworkComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="flex items-center gap-3 rounded-[var(--radius-sm)] border border-transparent px-3 py-2.5 transition-colors duration-150"
      [class.glass-row-focused]="focused()"
    >
      <button
        type="button"
        (click)="select.emit(track())"
        class="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
      >
        <app-album-artwork
          [src]="track().artwork"
          [seed]="track().title"
          [alt]="track().title"
          size="xs"
        />
        <div class="min-w-0 flex-1">
          <p
            class="truncate text-[17px] font-medium tracking-[-0.016em]"
            [class.text-[var(--accent-primary)]]="active()"
            [class.text-[var(--text-primary)]]="!active()"
          >
            {{ track().title }}
          </p>
          <p class="truncate text-[14px] text-[var(--text-secondary)]">
            {{ track().artist }}
          </p>
        </div>
        <span class="tabular-nums shrink-0 text-[13px] text-[var(--text-muted)]">
          {{ formatTime(track().duration) }}
        </span>
      </button>

      <div class="flex shrink-0 items-center">
        <ng-content />
      </div>
    </div>
  `,
})
export class TrackRowComponent {
  readonly track = input.required<TrackMetadata>();
  readonly active = input<boolean>(false);
  readonly focused = input<boolean>(false);

  readonly select = output<TrackMetadata>();

  protected formatTime(sec: number): string {
    return formatDuration(sec);
  }
}
