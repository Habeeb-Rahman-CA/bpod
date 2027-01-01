import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Disc3, Library, ListMusic, LucideAngularModule, Settings } from 'lucide-angular';

interface NavItem {
  label: string;
  route: string;
  icon: typeof Disc3;
}

@Component({
  selector: 'app-bottom-nav',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav
      aria-label="Primary navigation"
      class="pointer-events-auto mx-auto w-full max-w-[380px] px-4"
    >
      <div
        class="glass-pill no-select flex h-[64px] items-center justify-around rounded-full px-2"
      >
        @for (item of navItems; track item.route) {
          <a
            [routerLink]="item.route"
            routerLinkActive="nav-item-active"
            #rla="routerLinkActive"
            [attr.aria-current]="rla.isActive ? 'page' : null"
            class="nav-item group flex min-h-[46px] min-w-[68px] flex-col items-center justify-center gap-1 rounded-full px-3 py-1.5 text-[var(--text-muted)] transition-colors duration-200"
          >
            <lucide-icon
              [img]="item.icon"
              [size]="20"
              [strokeWidth]="1.75"
              class="transition-transform duration-200 group-active:scale-90"
            />
            <span class="text-[11px] font-medium leading-none tracking-[0.01em]">
              {{ item.label }}
            </span>
          </a>
        }
      </div>
    </nav>
  `,
  styles: `
    .nav-item:hover {
      color: var(--text-secondary);
    }

    .nav-item-active {
      color: var(--accent-primary) !important;
      background: rgba(185, 167, 255, 0.11);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);
    }
  `,
})
export class BottomNavComponent {
  protected readonly navItems: NavItem[] = [
    { label: 'Player', route: '/player', icon: Disc3 },
    { label: 'Library', route: '/library', icon: Library },
    { label: 'Playlists', route: '/playlists', icon: ListMusic },
    { label: 'Settings', route: '/settings', icon: Settings },
  ];
}
