import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { AudioService } from './core/services/audio.service';
import { LibraryService } from './core/services/library.service';
import { PwaUpdateService } from './core/services/pwa-update.service';
import { WheelNavigationService, WheelStepResult } from './core/services/wheel-navigation.service';
import { CircularPlayerComponent, SplashScreenComponent } from './ui';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, CircularPlayerComponent, SplashScreenComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit, OnDestroy {
  protected readonly audio = inject(AudioService);
  protected readonly wheelNav = inject(WheelNavigationService);
  protected readonly library = inject(LibraryService);
  protected readonly showSplash = signal(true);

  private readonly router = inject(Router);
  private readonly pwaUpdate = inject(PwaUpdateService);
  private readonly fileInput = viewChild<ElementRef<HTMLInputElement>>('globalFileInput');
  private routerSub: Subscription | null = null;

  /** Passed directly to ClickWheel for synchronous boundary-aware haptic feedback */
  protected readonly handleWheelRotate = (direction: 'cw' | 'ccw'): WheelStepResult => {
    if (this.wheelNav.mode() === 'player') {
      if (!this.audio.hasTracks()) return 'boundary';
      if (direction === 'cw') {
        void this.audio.next(false);
      } else {
        void this.audio.previous();
      }
      return 'moved';
    }
    return this.wheelNav.emitRotate(direction);
  };

  ngOnInit(): void {
    void this.library.initialize();
    this.pwaUpdate.initialize();
    this.wheelNav.registerImportPicker(() => this.openImportPicker());
    this.syncRouteToWheel(this.router.url);

    this.routerSub = this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => this.syncRouteToWheel(e.urlAfterRedirects));
  }

  ngOnDestroy(): void {
    this.routerSub?.unsubscribe();
  }

  openImportPicker(): void {
    this.fileInput()?.nativeElement.click();
  }

  protected async onFilesSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      await this.library.importFiles(input.files);
      input.value = '';
      if (this.library.tracks().length > 0) {
        void this.router.navigate(['/library']);
      }
    }
  }

  protected onWheelCenterPress(): void {
    if (this.wheelNav.mode() === 'player') {
      void this.audio.togglePlay();
    } else {
      this.wheelNav.emitSelect();
    }
  }

  protected onWheelMenuPress(): void {
    if (this.wheelNav.mode() === 'player') {
      void this.router.navigate(['/menu']);
    } else {
      this.wheelNav.emitMenu();
    }
  }

  protected onWheelScrub(deltaSeconds: number): void {
    if (!this.audio.currentTrack()) return;
    this.audio.seek(this.audio.currentTime() + deltaSeconds);
  }

  private syncRouteToWheel(url: string): void {
    const path = url.split('?')[0];
    this.wheelNav.registerHandlers(null);
    if (path.startsWith('/player') || path === '/') {
      this.wheelNav.setMode('player');
    } else {
      this.wheelNav.setMode('list');
    }
  }
}
