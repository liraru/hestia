import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth.guard';

const recipeForm = () =>
  import('./features/recipes/recipe-form.component').then((m) => m.RecipeFormComponent);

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
      {
        path: 'compra',
        title: 'Hestia · Compra',
        loadComponent: () =>
          import('./features/shopping/shopping-page.component').then(
            (m) => m.ShoppingPageComponent,
          ),
      },
      {
        path: 'recetas',
        title: 'Hestia · Recetas',
        loadComponent: () =>
          import('./features/recipes/recipe-list.component').then((m) => m.RecipeListComponent),
      },
      { path: 'recetas/nueva', title: 'Hestia · Nueva receta', loadComponent: recipeForm },
      {
        path: 'recetas/:id',
        title: 'Hestia · Receta',
        loadComponent: () =>
          import('./features/recipes/recipe-detail.component').then(
            (m) => m.RecipeDetailComponent,
          ),
      },
      { path: 'recetas/:id/editar', title: 'Hestia · Editar receta', loadComponent: recipeForm },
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
