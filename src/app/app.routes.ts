import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'player',
  },
  {
    path: 'menu',
    title: 'bPod — Menu',
    loadComponent: () =>
      import('./ui/pages/menu/menu.page').then((m) => m.MenuComponent),
  },
  {
    path: 'player',
    title: 'bPod — Player',
    loadComponent: () =>
      import('./ui/pages/player/player.page').then((m) => m.PlayerComponent),
  },
  {
    path: 'library',
    title: 'bPod — Library',
    loadComponent: () =>
      import('./ui/pages/library/library.page').then((m) => m.LibraryComponent),
  },
  {
    path: 'playlists',
    title: 'bPod — Playlists',
    loadComponent: () =>
      import('./ui/pages/playlists/playlists.page').then((m) => m.PlaylistsComponent),
  },
  {
    path: 'settings',
    title: 'bPod — Settings',
    loadComponent: () =>
      import('./ui/pages/settings/settings.page').then((m) => m.SettingsComponent),
  },
  {
    path: '**',
    redirectTo: 'player',
  },
];
