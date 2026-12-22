import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Ingresar · LOOTLIST!',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login-page').then((m) => m.LoginPage),
  },
  {
    path: '',
    pathMatch: 'full',
    title: 'LOOTLIST!',
    canActivate: [authGuard],
    loadComponent: () => import('./features/lootlist/lootlist-page').then((m) => m.LootlistPage),
  },
  { path: '**', redirectTo: '' },
];
