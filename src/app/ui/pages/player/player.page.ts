import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import gsap from 'gsap';
import { AlertCircle, LucideAngularModule, Repeat, Repeat1, Shuffle } from 'lucide-angular';
import { AudioService } from '../../../core/services/audio.service';
import { prefersReducedMotion } from '../../../core/utils/format.util';
import {
  AlbumArtworkComponent,
  AudioOutputPillComponent,
  ProgressBarComponent,
} from '../../index';

@Component({
  selector: 'app-player',
  standalone: true,
  imports: [
    LucideAngularModule,
    AlbumArtworkComponent,
    AudioOutputPillComponent,
    ProgressBarComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      #playerView
      class="flex min-h-full flex-col items-center justify-between px-6 pt-1 pb-2"
    >
      <!-- Minimal Non-Touch Top Bar -->
      <header class="flex w-full items-center justify-between">
        <div class="flex items-center gap-1.5">
          <svg
            viewBox="0 0 24 24"
            class="h-[15px] w-[15px] -translate-y-[1.5px] fill-current transition-colors duration-300"
            [class.text-[var(--accent-primary)]]="audio.isPlaying()"
            [class.text-[var(--text-primary)]]="!audio.isPlaying()"
            aria-hidden="true"
          >
            <path
              d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"
            />
          </svg>
          <span
            class="bpod-wordmark font-display text-[17px] leading-none tracking-[-0.035em]"
            aria-label="bPod"
          ><span class="font-normal">b</span><span class="font-semibold">Pod</span></span>
        </div>

        <app-audio-output-pill />
      </header>

      <!-- Audio Error Notice (if any) -->
      @if (audio.error(); as errorMsg) {
        <div
          role="alert"
          class="mt-2 flex w-full max-w-[320px] items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--danger-border)] bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]"
        >
          <lucide-icon [img]="alertIcon" [size]="14" class="shrink-0" />
          <span>{{ errorMsg }}</span>
        </div>
      }

      <!-- Current Track Display -->
      <div class="my-auto flex w-full flex-col items-center py-2 text-center">
        <app-album-artwork
          [src]="audio.currentTrack()?.artwork"
          [seed]="audio.currentTrack()?.title || 'bPod'"
          [alt]="audio.currentTrack()?.title || 'bPod artwork'"
          [animateKey]="audio.currentTrack()?.id || 'empty'"
          size="lg"
        />

        <div #trackMeta class="mt-4 w-full max-w-[300px] space-y-0.5">
          @if (audio.currentTrack(); as track) {
            <h1
              class="truncate font-display text-[21px] font-bold leading-snug tracking-[-0.024em] text-[var(--text-primary)]"
            >
              {{ track.title }}
            </h1>
            <p class="truncate text-[15px] font-normal text-[var(--text-secondary)]">
              {{ track.artist }}
            </p>
          } @else {
            <h1
              class="font-display text-[19px] font-medium leading-snug tracking-[-0.02em] text-[var(--text-secondary)]"
            >
              Not Playing
            </h1>
          }
        </div>
      </div>

      <!-- Progress Bar & Quiet Mode Indicators -->
      <div class="flex w-full max-w-[320px] flex-col items-center gap-2 pb-1">
        <app-progress-bar
          [currentTime]="audio.currentTime()"
          [duration]="audio.duration()"
          [disabled]="true"
        />

        @if (audio.shuffle() || audio.repeat() !== 'off') {
          <div class="flex items-center gap-4 text-[var(--accent-primary)]">
            @if (audio.shuffle()) {
              <lucide-icon [img]="shuffleIcon" [size]="14" [strokeWidth]="2" />
            }
            @if (audio.repeat() !== 'off') {
              <lucide-icon
                [img]="audio.repeat() === 'one' ? repeatOneIcon : repeatIcon"
                [size]="14"
                [strokeWidth]="2"
              />
            }
          </div>
        }
      </div>
    </section>
  `,
})
export class PlayerComponent implements AfterViewInit {
  protected readonly audio = inject(AudioService);
  protected readonly alertIcon = AlertCircle;
  protected readonly shuffleIcon = Shuffle;
  protected readonly repeatIcon = Repeat;
  protected readonly repeatOneIcon = Repeat1;

  private readonly playerView = viewChild<ElementRef<HTMLElement>>('playerView');
  private readonly trackMeta = viewChild<ElementRef<HTMLElement>>('trackMeta');
  private lastTrackId: string | null = null;

  constructor() {
    effect(() => {
      const id = this.audio.currentTrack()?.id ?? null;
      const metaEl = this.trackMeta()?.nativeElement;
      if (!metaEl || id === this.lastTrackId) {
        this.lastTrackId = id;
        return;
      }
      this.lastTrackId = id;
      if (!prefersReducedMotion()) {
        gsap.fromTo(
          metaEl,
          { opacity: 0, y: 6 },
          { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out', clearProps: 'transform,opacity' }
        );
      }
    });
  }

  ngAfterViewInit(): void {
    const el = this.playerView()?.nativeElement;
    if (el && !prefersReducedMotion()) {
      gsap.fromTo(
        el,
        { opacity: 0, y: 8 },
        { opacity: 1, y: 0, duration: 0.34, ease: 'power2.out', clearProps: 'transform,opacity' }
      );
    }
  }
}
