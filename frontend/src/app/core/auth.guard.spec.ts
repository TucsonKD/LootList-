import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { RUTAS_VACIAS, crearJwt, haceUnaHora, iniciarSesion } from '../testing/helpers';
import { authGuard, guestGuard } from './auth.guard';

describe('guards de autenticación', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(RUTAS_VACIAS)],
    });
  });

  const ejecutar = (guard: typeof authGuard) =>
    TestBed.runInInjectionContext(() => guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot));

  const destino = (resultado: unknown) => TestBed.inject(Router).serializeUrl(resultado as UrlTree);

  describe('authGuard', () => {
    it('deja pasar a quien tiene sesión vigente', () => {
      iniciarSesion();
      expect(ejecutar(authGuard)).toBe(true);
    });

    it('manda al login a quien no tiene sesión', () => {
      expect(destino(ejecutar(authGuard))).toBe('/login');
    });

    it('manda al login si el token está vencido', () => {
      localStorage.setItem('token', crearJwt(haceUnaHora()));
      expect(destino(ejecutar(authGuard))).toBe('/login');
    });
  });

  describe('guestGuard', () => {
    it('deja ver el login a quien no tiene sesión', () => {
      expect(ejecutar(guestGuard)).toBe(true);
    });

    it('manda a la app a quien ya tiene sesión', () => {
      iniciarSesion();
      expect(destino(ejecutar(guestGuard))).toBe('/');
    });

    it('deja ver el login si el token está vencido', () => {
      localStorage.setItem('token', crearJwt(haceUnaHora()));
      expect(ejecutar(guestGuard)).toBe(true);
    });
  });
  describe('modo local (app de escritorio)', () => {
    const global = globalThis as { LOOTLIST?: { modo?: string; api?: string } };
    beforeEach(() => (global.LOOTLIST = { modo: 'local', api: '/api' }));
    afterEach(() => delete global.LOOTLIST);

    it('authGuard deja pasar aunque no haya sesión: no existe el login', () => {
      expect(ejecutar(authGuard)).toBe(true);
    });

    it('guestGuard nunca muestra el login: manda directo a la app', () => {
      expect(destino(ejecutar(guestGuard))).toBe('/');
    });
  });
});
