import { inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { CanActivateChildFn, CanActivateFn, Router, UrlTree } from '@angular/router';
import { Observable, filter, map, take } from 'rxjs';
import { AuthService } from './auth.service';

/** Espera a saber si hay sesión antes de decidir. */
function whenReady(decide: (logged: boolean) => true | UrlTree): Observable<true | UrlTree> {
  const auth = inject(AuthService);
  return toObservable(auth.ready).pipe(
    filter(Boolean),
    take(1),
    map(() => decide(!!auth.user())),
  );
}

export const authGuard: CanActivateChildFn = (_route, state) => {
  const router = inject(Router);
  return whenReady(
    (logged) =>
      logged || router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } }),
  );
};

export const guestGuard: CanActivateFn = () => {
  const router = inject(Router);
  return whenReady((logged) => !logged || router.createUrlTree(['/']));
};
