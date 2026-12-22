import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { API, RUTAS_VACIAS, crearJwt, enUnaHora, haceUnaHora, vaciar } from '../testing/helpers';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let http: HttpTestingController;

  function crear(): AuthService {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(RUTAS_VACIAS)],
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(AuthService);
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => http.verify());

  it('arranca sin sesión cuando no hay nada guardado', () => {
    const auth = crear();
    expect(auth.token()).toBeNull();
    expect(auth.usuario()).toBeNull();
    expect(auth.estaAutenticado()).toBe(false);
  });

  it('recupera la sesión guardada si el token sigue vigente', () => {
    const token = crearJwt(enUnaHora());
    localStorage.setItem('token', token);
    localStorage.setItem('usuario', 'fede');

    const auth = crear();

    expect(auth.token()).toBe(token);
    expect(auth.usuario()).toBe('fede');
    expect(auth.estaAutenticado()).toBe(true);
  });

  it('ignora un token vencido guardado de antes', () => {
    localStorage.setItem('token', crearJwt(haceUnaHora()));

    const auth = crear();

    expect(auth.token()).toBeNull();
    expect(auth.estaAutenticado()).toBe(false);
  });

  it('ignora un token que no es un JWT', () => {
    localStorage.setItem('token', 'cualquier-cosa');
    expect(crear().estaAutenticado()).toBe(false);
  });

  it('login guarda el token y el usuario', () => {
    const auth = crear();
    const token = crearJwt(enUnaHora());

    auth.login('fede', 'secreto123').subscribe();
    const req = http.expectOne(`${API}/auth/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ username: 'fede', password: 'secreto123' });
    req.flush({ token, username: 'fede' });

    expect(auth.token()).toBe(token);
    expect(auth.usuario()).toBe('fede');
    expect(localStorage.getItem('token')).toBe(token);
    expect(localStorage.getItem('usuario')).toBe('fede');
    expect(auth.estaAutenticado()).toBe(true);
  });

  it('registrar usa el endpoint de registro y también inicia sesión', () => {
    const auth = crear();

    auth.registrar('nuevo', 'secreto123').subscribe();
    http.expectOne(`${API}/auth/registro`).flush({ token: crearJwt(enUnaHora(), 'nuevo'), username: 'nuevo' });

    expect(auth.usuario()).toBe('nuevo');
    expect(auth.estaAutenticado()).toBe(true);
  });

  it('un login exitoso borra el aviso anterior', () => {
    const auth = crear();
    auth.aviso.set('Tu sesión venció.');

    auth.login('fede', 'x').subscribe();
    http.expectOne(`${API}/auth/login`).flush({ token: crearJwt(enUnaHora()), username: 'fede' });

    expect(auth.aviso()).toBe('');
  });

  it('estaAutenticado limpia la sesión si el token venció mientras tanto', () => {
    const auth = crear();
    auth.login('fede', 'x').subscribe();
    http.expectOne(`${API}/auth/login`).flush({ token: crearJwt(haceUnaHora()), username: 'fede' });

    expect(auth.estaAutenticado()).toBe(false);
    expect(auth.token()).toBeNull();
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('logout limpia todo, deja el aviso y vuelve al login', async () => {
    localStorage.setItem('token', crearJwt(enUnaHora()));
    localStorage.setItem('usuario', 'fede');
    const auth = crear();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/');

    auth.logout('Tu sesión venció.');
    await vaciar();

    expect(auth.token()).toBeNull();
    expect(auth.usuario()).toBeNull();
    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('usuario')).toBeNull();
    expect(auth.aviso()).toBe('Tu sesión venció.');
    expect(router.url).toBe('/login');
  });
});
