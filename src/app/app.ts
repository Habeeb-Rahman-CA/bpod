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
import { WheelNavigationService } from './core/services/wheel-navigation.service';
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

  /** Triggered synchronously by wheel Center press on Import Music */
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

  protected onWheelRotate(direction: 'cw' | 'ccw'): void {
    if (this.wheelNav.mode() === 'player') {
      if (direction === 'cw') {
        void this.audio.next(false);
      } else {
        void this.audio.previous();
      }
    } else {
      this.wheelNav.emitRotate(direction);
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

  private syncRouteToWheel(url: string): void {
    const path = url.split('?')[0];
    this.wheelNav.registerSelectHandler(null);
    if (path.startsWith('/player') || path === '/') {
      this.wheelNav.setMode('player');
    } else {
      this.wheelNav.setMode('list');
    }
  }
}
