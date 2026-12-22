import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { API, RUTAS_VACIAS, iniciarSesion, vaciar } from '../testing/helpers';
import { AuthService } from './auth.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;

  function montar() {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter(RUTAS_VACIAS),
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => controller.verify());

  it('agrega el token a las requests dirigidas a la API', () => {
    iniciarSesion();
    montar();
    const token = TestBed.inject(AuthService).token();

    http.get(`${API}/carpetas`).subscribe();

    const req = controller.expectOne(`${API}/carpetas`);
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${token}`);
    req.flush([]);
  });

  it('NO manda el token a otros dominios', () => {
    iniciarSesion();
    montar();

    http.get('https://otro-sitio.com/datos').subscribe();

    const req = controller.expectOne('https://otro-sitio.com/datos');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });

  it('no agrega encabezado si no hay sesión', () => {
    montar();

    http.get(`${API}/carpetas`).subscribe({ error: () => undefined });

    const req = controller.expectOne(`${API}/carpetas`);
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush([]);
  });

  it('ante un 401 cierra la sesión, avisa y vuelve al login', async () => {
    iniciarSesion();
    montar();
    const auth = TestBed.inject(AuthService);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/');
    let fallo = false;

    http.get(`${API}/carpetas`).subscribe({ error: () => (fallo = true) });
    controller.expectOne(`${API}/carpetas`).flush({ mensaje: 'Necesitás iniciar sesión' }, { status: 401, statusText: 'Unauthorized' });
    await vaciar();

    expect(fallo).toBe(true); // el error igual le llega a quien hizo la request
    expect(auth.token()).toBeNull();
    expect(auth.aviso()).toContain('sesión venció');
    expect(router.url).toBe('/login');
  });

  it('un 401 del propio login (clave incorrecta) NO cierra la sesión ni redirige', async () => {
    iniciarSesion();
    montar();
    const auth = TestBed.inject(AuthService);

    http.post(`${API}/auth/login`, {}).subscribe({ error: () => undefined });
    controller.expectOne(`${API}/auth/login`).flush({}, { status: 401, statusText: 'Unauthorized' });
    await vaciar();

    expect(auth.token()).not.toBeNull();
    expect(auth.aviso()).toBe('');
  });

  it('otros errores (500) no cierran la sesión', async () => {
    iniciarSesion();
    montar();
    const auth = TestBed.inject(AuthService);

    http.get(`${API}/carpetas`).subscribe({ error: () => undefined });
    controller.expectOne(`${API}/carpetas`).flush({}, { status: 500, statusText: 'Server Error' });
    await vaciar();

    expect(auth.token()).not.toBeNull();
  });
});
