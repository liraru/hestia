import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth.guard';

const pending = () =>
  import('./features/pending/pending.component').then((m) => m.PendingComponent);

export const routes: Routes = [
  {
    path: 'login',
    title: 'Hestia · Entrar',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/login-form.component').then((m) => m.LoginFormComponent),
  },
  {
    path: '',
    canActivateChild: [authGuard],
    children: [
      {
        path: '',
        title: 'Hestia',
        loadComponent: () =>
          import('./features/home/home.component').then((m) => m.HomeComponent),
      },
      {
        path: 'peso',
        title: 'Hestia · Peso',
        loadComponent: () =>
          import('./features/weight/weight-page.component').then((m) => m.WeightPageComponent),
      },
      { path: 'compra', title: 'Hestia · Compra', loadComponent: pending },
      { path: 'recetas', title: 'Hestia · Recetas', loadComponent: pending },
      {
        path: 'maestros',
        title: 'Hestia · Maestros',
        loadComponent: () =>
          import('./features/masters/masters-page.component').then((m) => m.MastersPageComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
