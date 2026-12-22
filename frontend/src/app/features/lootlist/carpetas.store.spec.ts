import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { ErrorService } from '../../core/error.service';
import { API, RUTAS_VACIAS, carpeta, iniciarSesion } from '../../testing/helpers';
import { CarpetasStore } from './carpetas.store';

describe('CarpetasStore', () => {
  let http: HttpTestingController;
  let store: CarpetasStore;
  let errores: ErrorService;

  beforeEach(() => {
    localStorage.clear();
    iniciarSesion('fede');
    TestBed.configureTestingModule({
      providers: [CarpetasStore, provideHttpClient(), provideHttpClientTesting(), provideRouter(RUTAS_VACIAS)],
    });
    http = TestBed.inject(HttpTestingController);
    store = TestBed.inject(CarpetasStore);
    errores = TestBed.inject(ErrorService);
  });
  afterEach(() => http.verify());

  async function cargarCon(carpetas = [carpeta(1, 'General'), carpeta(2, 'Gaming')]) {
    const promesa = store.cargar();
    http.expectOne(`${API}/carpetas`).flush(carpetas);
    await promesa;
  }

  describe('cargar', () => {
    it('trae las carpetas y abre la primera', async () => {
      await cargarCon();

      expect(store.carpetas().map((c) => c.nombre)).toEqual(['General', 'Gaming']);
      expect(store.carpetaId()).toBe(1);
      expect(store.actual()?.nombre).toBe('General');
    });

    it('reabre la última carpeta que usó ese usuario', async () => {
      localStorage.setItem('carpetaId:fede', '2');

      await cargarCon();

      expect(store.carpetaId()).toBe(2);
    });

    it('ignora la carpeta recordada de otro usuario', async () => {
      localStorage.setItem('carpetaId:otro', '2');

      await cargarCon();

      expect(store.carpetaId()).toBe(1);
    });

    it('si la carpeta recordada ya no existe abre la primera', async () => {
      localStorage.setItem('carpetaId:fede', '99');

      await cargarCon();

      expect(store.carpetaId()).toBe(1);
    });

    it('si falla muestra el error y no rompe', async () => {
      const promesa = store.cargar();
      http.expectOne(`${API}/carpetas`).error(new ProgressEvent('error'));
      await promesa;

      expect(errores.mensaje()).toContain('No se pudo conectar');
      expect(store.carpetas().length).toBe(0);
      expect(store.actual()).toBeNull();
    });
  });

  describe('seleccionar', () => {
    it('cambia la carpeta abierta y la recuerda por usuario', async () => {
      await cargarCon();

      store.seleccionar(2);

      expect(store.carpetaId()).toBe(2);
      expect(store.actual()?.nombre).toBe('Gaming');
      expect(localStorage.getItem('carpetaId:fede')).toBe('2');
    });
  });

  describe('sin usuario (modo local)', () => {
    it('recuerda la carpeta abierta con la clave "local"', async () => {
      TestBed.inject(AuthService).usuario.set(null);
      localStorage.setItem('carpetaId:local', '2');

      await cargarCon();

      expect(store.carpetaId()).toBe(2);
      store.seleccionar(1);
      expect(localStorage.getItem('carpetaId:local')).toBe('1');
    });
  });

  describe('crear', () => {
    it('agrega la carpeta nueva y la abre', async () => {
      await cargarCon();

      const promesa = store.crear('Instrumentos', '#ff00aa');
      const req = http.expectOne({ method: 'POST', url: `${API}/carpetas` });
      expect(req.request.body).toEqual({ nombre: 'Instrumentos', color: '#ff00aa' });
      req.flush(carpeta(3, 'Instrumentos', '#ff00aa'));

      expect(await promesa).toBe(true);
      expect(store.carpetas().length).toBe(3);
      expect(store.carpetaId()).toBe(3);
    });

    it('si el backend responde 409 devuelve false y muestra su mensaje', async () => {
      await cargarCon();

      const promesa = store.crear('General', '#ffffff');
      http.expectOne({ method: 'POST', url: `${API}/carpetas` })
        .flush({ mensaje: 'Ya tenés una carpeta llamada "General"' }, { status: 409, statusText: 'Conflict' });

      expect(await promesa).toBe(false);
      expect(errores.mensaje()).toContain('Ya tenés una carpeta');
      expect(store.carpetas().length).toBe(2);
      expect(store.carpetaId()).toBe(1);
    });
  });

  describe('borrar', () => {
    it('al borrar la carpeta abierta pasa a la primera que queda', async () => {
      await cargarCon();
      store.seleccionar(2);

      const promesa = store.borrar(carpeta(2, 'Gaming'));
      http.expectOne({ method: 'DELETE', url: `${API}/carpetas/2` }).flush(null, { status: 204, statusText: 'No Content' });

      expect(await promesa).toBe(true);
      expect(store.carpetas().map((c) => c.id)).toEqual([1]);
      expect(store.carpetaId()).toBe(1);
    });

    it('al borrar otra carpeta mantiene la abierta', async () => {
      await cargarCon();

      const promesa = store.borrar(carpeta(2, 'Gaming'));
      http.expectOne({ method: 'DELETE', url: `${API}/carpetas/2` }).flush(null, { status: 204, statusText: 'No Content' });
      await promesa;

      expect(store.carpetaId()).toBe(1);
    });

    it('si el backend lo rechaza (última carpeta) devuelve false y no la quita', async () => {
      await cargarCon([carpeta(1, 'General')]);

      const promesa = store.borrar(carpeta(1, 'General'));
      http.expectOne({ method: 'DELETE', url: `${API}/carpetas/1` })
        .flush({ mensaje: 'Tiene que quedar al menos una carpeta' }, { status: 409, statusText: 'Conflict' });

      expect(await promesa).toBe(false);
      expect(store.carpetas().length).toBe(1);
      expect(errores.mensaje()).toBe('Tiene que quedar al menos una carpeta');
    });
  });

  describe('refrescar', () => {
    it('actualiza totales e items sin cambiar la carpeta abierta', async () => {
      await cargarCon();
      store.seleccionar(2);

      const promesa = store.refrescar();
      http.expectOne(`${API}/carpetas`).flush([carpeta(1, 'General', '#7dd3fc', 50, 1), carpeta(2, 'Gaming', '#7dd3fc', 300, 2)]);
      await promesa;

      expect(store.carpetas()[1].total).toBe(300);
      expect(store.actual()?.items).toBe(2);
      expect(store.carpetaId()).toBe(2);
    });
  });
});
