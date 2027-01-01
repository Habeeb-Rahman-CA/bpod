import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import gsap from 'gsap';
import { AlertCircle, Heart, LucideAngularModule, Plus, Volume2, X } from 'lucide-angular';
import { AudioService } from '../../core/services/audio.service';
import { LibraryService } from '../../core/services/library.service';
import { SettingsService } from '../../core/services/settings.service';
import { isIOSDevice, prefersReducedMotion } from '../../core/utils/format.util';
import { AlbumArtworkComponent } from '../../shared/components/album-artwork/album-artwork.component';
import { CircularPlayerComponent } from '../../shared/components/circular-player/circular-player.component';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { PlaybackControlsComponent } from '../../shared/components/playback-controls/playback-controls.component';
import { GlassButtonComponent } from '../../shared/components/glass-button/glass-button.component';

@Component({
  selector: 'app-player',
  standalone: true,
  imports: [
    RouterLink,
    LucideAngularModule,
    AlbumArtworkComponent,
    CircularPlayerComponent,
    ProgressBarComponent,
    PlaybackControlsComponent,
    GlassButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      #playerView
      class="flex min-h-full flex-col items-center justify-between px-6 pt-1 pb-2"
    >
      <!-- Minimal Top Bar -->
      <header class="flex w-full items-center justify-between">
        <div class="flex items-center gap-2">
          <span
            class="h-2 w-2 rounded-full transition-colors duration-300"
            [class.bg-[var(--accent-primary)]]="audio.isPlaying()"
            [class.bg-white/20]="!audio.isPlaying()"
          ></span>
          <span
            class="font-display text-sm font-semibold tracking-[0.06em] text-[var(--text-primary)]"
          >
            bPod
          </span>
        </div>

        <div class="flex items-center gap-1">
          @if (!isIOS) {
            <button
              type="button"
              (click)="showVolume.set(!showVolume())"
              [attr.aria-pressed]="showVolume()"
              aria-label="Toggle volume slider"
              class="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
              [class.text-[var(--accent-primary)]]="showVolume()"
            >
              <lucide-icon [img]="volumeIcon" [size]="18" [strokeWidth]="1.75" />
            </button>
          }

          @if (audio.currentTrack(); as track) {
            <button
              type="button"
              (click)="onToggleFavorite()"
              [attr.aria-pressed]="track.isFavorite"
              aria-label="Toggle favourite"
              class="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-colors"
              [class.text-[var(--accent-primary)]]="track.isFavorite"
              [class.text-[var(--text-muted)]]="!track.isFavorite"
            >
              <lucide-icon
                [img]="heartIcon"
                [size]="18"
                [strokeWidth]="1.8"
                [attr.fill]="track.isFavorite ? 'currentColor' : 'none'"
              />
            </button>
          }
        </div>
      </header>

      <!-- Audio Error Notice (if any) -->
      @if (audio.error(); as errorMsg) {
        <div
          role="alert"
          class="mt-2 flex w-full max-w-[320px] items-center justify-between gap-2 rounded-[14px] border border-[rgba(255,107,122,0.3)] bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]"
        >
          <div class="flex items-center gap-2">
            <lucide-icon [img]="alertIcon" [size]="14" class="shrink-0" />
            <span>{{ errorMsg }}</span>
          </div>
          <button
            type="button"
            (click)="audio.clearError()"
            aria-label="Dismiss error"
            class="shrink-0 cursor-pointer opacity-80 hover:opacity-100"
          >
            <lucide-icon [img]="closeIcon" [size]="14" />
          </button>
        </div>
      }

      <!-- Current Track Display -->
      <div class="mt-2 flex w-full flex-col items-center text-center">
        <app-album-artwork
          [src]="audio.currentTrack()?.artwork"
          [seed]="audio.currentTrack()?.title || 'bPod'"
          [alt]="audio.currentTrack()?.title || 'bPod artwork'"
          [animateKey]="audio.currentTrack()?.id || 'empty'"
          size="lg"
        />

        <div class="mt-4 w-full max-w-[300px] space-y-1">
          @if (audio.currentTrack(); as track) {
            <h1
              class="truncate font-display text-[20px] font-semibold leading-snug text-[var(--text-primary)]"
            >
              {{ track.title }}
            </h1>
            <p class="truncate text-[13px] text-[var(--text-secondary)]">
              {{ track.artist }}
            </p>
          } @else {
            <h1
              class="font-display text-[19px] font-semibold leading-snug text-[var(--text-primary)]"
            >
              Ready to listen
            </h1>
            <p class="text-[13px] text-[var(--text-secondary)]">
              Import local audio in Library to begin
            </p>
          }
        </div>
      </div>

      <!-- Progress Bar -->
      <div class="mt-3 w-full max-w-[320px]">
        <app-progress-bar
          [currentTime]="audio.currentTime()"
          [duration]="audio.duration()"
          [disabled]="!audio.currentTrack()"
          (seek)="audio.seek($event)"
        />
      </div>

      <!-- Floating Rotating Circular Controller (Centerpiece) -->
      <div class="my-3 flex flex-col items-center">
        <app-circular-player
          [isPlaying]="audio.isPlaying()"
          [disabled]="!audio.currentTrack() || audio.isLoading()"
          (togglePlay)="audio.togglePlay()"
          (nextTrack)="audio.next(false)"
          (previousTrack)="audio.previous()"
        />
      </div>

      <!-- Secondary Minimal Playback Controls or Quick Import CTA -->
      <div class="w-full pb-1">
        @if (audio.currentTrack()) {
          <app-playback-controls
            [isPlaying]="audio.isPlaying()"
            [shuffle]="audio.shuffle()"
            [repeat]="audio.repeat()"
            [volume]="audio.volume()"
            [showVolume]="showVolume()"
            [disabled]="!audio.currentTrack() || audio.isLoading()"
            (togglePlay)="audio.togglePlay()"
            (previous)="audio.previous()"
            (next)="audio.next(false)"
            (toggleShuffle)="settings.toggleShuffle()"
            (cycleRepeat)="settings.cycleRepeat()"
            (volumeChange)="settings.setVolume($event)"
          />
        } @else {
          <div class="flex justify-center">
            <a routerLink="/library" class="inline-block">
              <app-glass-button variant="glass" size="md">
                <lucide-icon [img]="plusIcon" [size]="16" [strokeWidth]="2" />
                <span>Import Music</span>
              </app-glass-button>
            </a>
          </div>
        }
      </div>
    </section>
  `,
})
export class PlayerComponent implements AfterViewInit {
  protected readonly audio = inject(AudioService);
  protected readonly library = inject(LibraryService);
  protected readonly settings = inject(SettingsService);
  protected readonly isIOS = isIOSDevice();

  protected readonly heartIcon = Heart;
  protected readonly volumeIcon = Volume2;
  protected readonly plusIcon = Plus;
  protected readonly alertIcon = AlertCircle;
  protected readonly closeIcon = X;

  protected readonly showVolume = signal(false);

  private readonly playerView = viewChild<ElementRef<HTMLElement>>('playerView');

  ngAfterViewInit(): void {
    const el = this.playerView()?.nativeElement;
    if (el && !prefersReducedMotion()) {
      gsap.fromTo(
        el,
        { opacity: 0, y: 8 },
        { opacity: 1, y: 0, duration: 0.38, ease: 'power2.out', clearProps: 'transform,opacity' }
      );
    }
  }

  protected onToggleFavorite(): void {
    const track = this.audio.currentTrack();
    if (!track) return;
    void this.library.toggleFavorite(track.id);
  }
}
