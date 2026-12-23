import { effect, inject, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Navega al iniciar o cerrar sesión. La carga inicial la resuelven los guards. */
export function redirectOnSessionChange(): void {
  const auth = inject(AuthService);
  const router = inject(Router);
  let wasLogged: boolean | null = null;

  effect(() => {
    if (!auth.ready()) return;
    const logged = !!auth.user();

    untracked(() => {
      const previous = wasLogged;
      wasLogged = logged;
      if (previous === null || previous === logged) return;

      if (logged) {
        const returnUrl = router.parseUrl(router.url).queryParams['returnUrl'];
        void router.navigateByUrl(returnUrl || '/');
      } else {
        void router.navigate(['/login']);
      }
    });
  });
}
