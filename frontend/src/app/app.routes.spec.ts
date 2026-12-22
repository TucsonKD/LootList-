import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { API, crearJwt, haceUnaHora, iniciarSesion, vaciar } from './testing/helpers';

describe('rutas de la app', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  const urlActual = () => TestBed.inject(Router).url;

  describe('sin sesión', () => {
    it('entrar a la app redirige al login', async () => {
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/');
      expect(urlActual()).toBe('/login');
      expect(TestBed.inject(Title).getTitle()).toBe('Ingresar · LOOTLIST!');
    });

    it('una ruta desconocida termina en el login', async () => {
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/no/existe');
      expect(urlActual()).toBe('/login');
    });

    it('un token vencido cuenta como sin sesión', async () => {
      localStorage.setItem('token', crearJwt(haceUnaHora()));
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/');
      expect(urlActual()).toBe('/login');
    });
  });

  describe('con sesión', () => {
    beforeEach(() => iniciarSesion());

    it('entrar a la app muestra la pantalla principal', async () => {
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/');
      http.expectOne(`${API}/carpetas`).flush([]);
      await vaciar();

      expect(urlActual()).toBe('/');
      expect(harness.routeNativeElement?.tagName.toLowerCase()).toBe('app-lootlist-page');
      expect(TestBed.inject(Title).getTitle()).toBe('LOOTLIST!');
    });

    it('el login redirige a la app', async () => {
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/login');
      http.expectOne(`${API}/carpetas`).flush([]);
      await vaciar();

      expect(urlActual()).toBe('/');
    });

    it('una ruta desconocida termina en la app', async () => {
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/no/existe');
      http.expectOne(`${API}/carpetas`).flush([]);
      await vaciar();

      expect(urlActual()).toBe('/');
    });
  });
  describe('modo local (app de escritorio)', () => {
    const global = globalThis as { LOOTLIST?: { modo?: string; api?: string } };
    beforeEach(() => (global.LOOTLIST = { modo: 'local', api: '/api' }));
    afterEach(() => delete global.LOOTLIST);

    it('se entra directo a la pantalla principal, sin sesión', async () => {
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/');
      http.expectOne('/api/carpetas').flush([]);
      await vaciar();

      expect(urlActual()).toBe('/');
      expect(harness.routeNativeElement?.tagName.toLowerCase()).toBe('app-lootlist-page');
    });

    it('la pantalla de login no existe: redirige a la app', async () => {
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/login');
      http.expectOne('/api/carpetas').flush([]);
      await vaciar();

      expect(urlActual()).toBe('/');
    });
  });
});
