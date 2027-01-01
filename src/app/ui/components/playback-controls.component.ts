import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import {
  LucideAngularModule,
  Repeat,
  Repeat1,
  Shuffle,
  Volume2,
  VolumeX,
} from 'lucide-angular';
import { RepeatMode } from '../../models/settings.model';
import { isIOSDevice } from '../../core/utils/format.util';

@Component({
  selector: 'app-playback-controls',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="no-select flex w-full flex-col items-center gap-2.5">
      <!-- Minimal secondary toggles only (Play/Pause/Prev/Next live on the iPod Click Wheel) -->
      <div class="flex w-full items-center justify-between px-1">
        <button
          type="button"
          (click)="toggleShuffle.emit()"
          [attr.aria-pressed]="shuffle()"
          aria-label="Toggle shuffle"
          class="control-btn flex h-10 w-10 items-center justify-center rounded-full"
          [class.text-[var(--accent-primary)]]="shuffle()"
          [class.bg-[var(--accent-soft)]]="shuffle()"
          [class.text-[var(--text-muted)]]="!shuffle()"
        >
          <lucide-icon [img]="shuffleIcon" [size]="18" [strokeWidth]="2" />
        </button>

        @if (!isIOS && showVolume()) {
          <div class="mx-3 flex flex-1 items-center gap-2">
            <button
              type="button"
              (click)="volumeChange.emit(volume() > 0 ? 0 : 1)"
              aria-label="Toggle mute"
              class="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
            >
              <lucide-icon
                [img]="volume() === 0 ? volumeMutedIcon : volumeIcon"
                [size]="15"
                [strokeWidth]="1.9"
              />
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.02"
              [value]="volume()"
              (input)="onVolumeInput($event)"
              aria-label="Volume"
              class="volume-slider h-1 flex-1 cursor-pointer appearance-none rounded-full bg-[var(--glass-rail)] accent-[var(--accent-primary)]"
            />
          </div>
        } @else {
          <ng-content />
        }

        <button
          type="button"
          (click)="cycleRepeat.emit()"
          [attr.aria-label]="'Repeat mode: ' + repeat()"
          class="control-btn flex h-10 w-10 items-center justify-center rounded-full"
          [class.text-[var(--accent-primary)]]="repeat() !== 'off'"
          [class.bg-[var(--accent-soft)]]="repeat() !== 'off'"
          [class.text-[var(--text-muted)]]="repeat() === 'off'"
        >
          <lucide-icon
            [img]="repeat() === 'one' ? repeatOneIcon : repeatIcon"
            [size]="18"
            [strokeWidth]="2"
          />
        </button>
      </div>
    </div>
  `,
  styles: `
    .control-btn {
      cursor: pointer;
      transition:
        color 150ms ease,
        background-color 150ms ease,
        transform 150ms ease;
    }

    .control-btn:active {
      transform: scale(0.9);
    }

    .volume-slider::-webkit-slider-thumb {
      -webkit-appearance: none;
      height: 12px;
      width: 12px;
      border-radius: 9999px;
      background: var(--text-primary);
    }
  `,
})
export class PlaybackControlsComponent {
  readonly shuffle = input<boolean>(false);
  readonly repeat = input<RepeatMode>('off');
  readonly volume = input<number>(1);
  readonly showVolume = input<boolean>(false);

  readonly toggleShuffle = output<void>();
  readonly cycleRepeat = output<void>();
  readonly volumeChange = output<number>();

  protected readonly isIOS = isIOSDevice();
  protected readonly shuffleIcon = Shuffle;
  protected readonly repeatIcon = Repeat;
  protected readonly repeatOneIcon = Repeat1;
  protected readonly volumeIcon = Volume2;
  protected readonly volumeMutedIcon = VolumeX;

  protected onVolumeInput(event: Event): void {
    const val = parseFloat((event.target as HTMLInputElement).value);
    if (Number.isFinite(val)) {
      this.volumeChange.emit(Math.min(1, Math.max(0, val)));
    }
  }
}
