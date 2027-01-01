import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'player',
  },
  {
    path: 'player',
    title: 'bPod — Player',
    loadComponent: () =>
      import('./features/player/player.component').then((m) => m.PlayerComponent),
  },
  {
    path: 'library',
    title: 'bPod — Library',
    loadComponent: () =>
      import('./features/library/library.component').then((m) => m.LibraryComponent),
  },
  {
    path: 'playlists',
    title: 'bPod — Playlists',
    loadComponent: () =>
      import('./features/playlists/playlists.component').then((m) => m.PlaylistsComponent),
  },
  {
    path: 'settings',
    title: 'bPod — Settings',
    loadComponent: () =>
      import('./features/settings/settings.component').then((m) => m.SettingsComponent),
  },
  {
    path: '**',
    redirectTo: 'player',
  },
];
