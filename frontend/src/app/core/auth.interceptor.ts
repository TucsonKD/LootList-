import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { API_URL } from './api-config';
import { AuthService } from './auth.service';

/**
 * Agrega el JWT solo a requests dirigidas a nuestra API (nunca a otros dominios) y,
 * si el servidor responde 401 fuera del login, cierra la sesión y vuelve al login.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const api = inject(API_URL);
  const token = auth.token();

  const peticion =
    token && req.url.startsWith(api) ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(peticion).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401 && !req.url.startsWith(`${api}/auth/`)) {
        auth.logout('Tu sesión venció. Ingresá de nuevo.');
      }
      return throwError(() => err);
    }),
  );
};
