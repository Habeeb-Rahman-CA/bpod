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
  ProgressBarComponent,
  TopBarComponent,
} from '../../index';

@Component({
  selector: 'app-player',
  standalone: true,
  imports: [
    LucideAngularModule,
    TopBarComponent,
    AlbumArtworkComponent,
    ProgressBarComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 min-h-0 flex-col' },
  template: `
    <section
      #playerView
      class="flex min-h-0 flex-1 flex-col items-center justify-between px-6 pb-2"
    >
      <app-top-bar class="w-full shrink-0" />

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

        <div #trackMeta class="mt-5 w-full max-w-[340px] space-y-1">
          @if (audio.currentTrack(); as track) {
            <h1
              class="truncate font-display text-[24px] font-bold leading-snug tracking-[-0.026em] text-[var(--text-primary)]"
            >
              {{ track.title }}
            </h1>
            <p class="truncate text-[16px] font-normal text-[var(--text-secondary)]">
              {{ track.artist }}
            </p>
          } @else {
            <h1
              class="font-display text-[22px] font-medium leading-snug tracking-[-0.022em] text-[var(--text-secondary)]"
            >
              Not Playing
            </h1>
          }
        </div>
      </div>

      <!-- Progress Bar & Quiet Mode Indicators -->
      <div class="flex w-full max-w-[360px] flex-col items-center gap-2 pb-1">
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
