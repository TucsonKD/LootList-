import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { ModoService } from './modo.service';

/** Solo deja pasar a usuarios con sesión vigente; el resto va al login. En modo local no hay login: siempre pasa. */
export const authGuard: CanActivateFn = () => {
  if (inject(ModoService).local) return true;
  const auth = inject(AuthService);
  return auth.estaAutenticado() ? true : inject(Router).createUrlTree(['/login']);
};

/** El login es solo para quienes no tienen sesión; si ya la tienen (o en modo local), van a la app. */
export const guestGuard: CanActivateFn = () => {
  if (inject(ModoService).local) return inject(Router).createUrlTree(['/']);
  const auth = inject(AuthService);
  return auth.estaAutenticado() ? inject(Router).createUrlTree(['/']) : true;
};
