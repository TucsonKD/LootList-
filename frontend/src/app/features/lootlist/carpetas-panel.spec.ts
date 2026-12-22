import { registerLocaleData } from '@angular/common';
import localeEsAr from '@angular/common/locales/es-AR';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ErrorService } from '../../core/error.service';
import { API, RUTAS_VACIAS, carpeta, enviarForm, escribir, iniciarSesion, q, qa, texto, vaciar } from '../../testing/helpers';
import { CarpetasPanel } from './carpetas-panel';
import { CarpetasStore } from './carpetas.store';

registerLocaleData(localeEsAr);

describe('CarpetasPanel', () => {
  let http: HttpTestingController;
  let store: CarpetasStore;
  const confirmOriginal = window.confirm;

  beforeEach(() => {
    localStorage.clear();
    iniciarSesion('fede');
    TestBed.configureTestingModule({
      providers: [
        CarpetasStore, provideHttpClient(), provideHttpClientTesting(), provideRouter(RUTAS_VACIAS),
        { provide: LOCALE_ID, useValue: 'es-AR' },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    store = TestBed.inject(CarpetasStore);
    store.carpetas.set([
      carpeta(1, 'General', '#7dd3fc', 1500, 3),
      carpeta(2, 'Gaming', '#7c3aed', 0, 0),
    ]);
    store.seleccionar(1);
  });
  afterEach(() => {
    window.confirm = confirmOriginal;
    http.verify();
  });

  function crear(abierto = true): ComponentFixture<CarpetasPanel> {
    const f = TestBed.createComponent(CarpetasPanel);
    f.componentRef.setInput('abierto', abierto);
    f.detectChanges();
    return f;
  }

  it('lista cada carpeta con su nombre, total e items', () => {
    const f = crear();

    const filas = qa(f, '.carpeta');
    expect(filas.length).toBe(2);
    expect(filas[0].textContent).toContain('General');
    expect(filas[0].textContent).toContain('1.500');
    expect(filas[0].textContent).toContain('Items: 3');
    expect(filas[1].textContent).toContain('Gaming');
  });

  it('marca como actual la carpeta abierta', () => {
    const f = crear();
    const abrir = qa(f, '.abrir');
    expect(abrir[0].getAttribute('aria-current')).toBe('true');
    expect(abrir[1].getAttribute('aria-current')).toBeNull();
  });

  it('al elegir una carpeta la abre y pide cerrar el panel', () => {
    const f = crear();
    let cerrado = false;
    f.componentInstance.cerrar.subscribe(() => (cerrado = true));

    qa(f, '.abrir')[1].click();

    expect(store.carpetaId()).toBe(2);
    expect(cerrado).toBe(true);
  });

  describe('visibilidad', () => {
    it('cerrado queda inerte (no se puede tabular) y abierto no', () => {
      expect(q(crear(false), 'aside').hasAttribute('inert')).toBe(true);
      expect(q(crear(true), 'aside').hasAttribute('inert')).toBe(false);
    });

    it('abierto muestra el fondo oscuro; cerrado no', () => {
      expect(q(crear(true), '.scrim')).not.toBeNull();
      expect(q(crear(false), '.scrim')).toBeNull();
    });

    it('clic en el fondo oscuro o tecla Esc piden cerrar', () => {
      const f = crear();
      let cierres = 0;
      f.componentInstance.cerrar.subscribe(() => cierres++);

      q(f, '.scrim').click();
      q(f, 'aside').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

      expect(cierres).toBe(2);
    });
  });

  describe('borrar', () => {
    it('con confirmación borra la carpeta', async () => {
      window.confirm = () => true;
      const f = crear();

      qa(f, '.borrar')[1].click();
      http.expectOne({ method: 'DELETE', url: `${API}/carpetas/2` }).flush(null, { status: 204, statusText: 'No Content' });
      await vaciar();
      f.detectChanges();

      expect(store.carpetas().map((c) => c.id)).toEqual([1]);
      expect(qa(f, '.carpeta').length).toBe(1);
    });

    it('si el usuario cancela no manda ninguna request', () => {
      window.confirm = () => false;
      const f = crear();

      qa(f, '.borrar')[1].click();

      expect(store.carpetas().length).toBe(2);
    });

    it('el aviso de confirmación menciona cuántos items se pierden', () => {
      let mensaje = '';
      window.confirm = (m?: string) => {
        mensaje = m ?? '';
        return false;
      };
      const f = crear();

      qa(f, '.borrar')[0].click();

      expect(mensaje).toContain('General');
      expect(mensaje).toContain('3 items');
    });

    it('con una sola carpeta el botón de borrar queda deshabilitado', () => {
      store.carpetas.set([carpeta(1, 'General')]);
      const f = crear();
      expect(qa<HTMLButtonElement>(f, '.borrar')[0].disabled).toBe(true);
    });
  });

  describe('crear carpeta', () => {
    it('manda nombre (sin espacios sobrantes) y color, y limpia el campo', async () => {
      const f = crear();

      escribir(f, 'input[formControlName="nombre"]', '  Instrumentos  ');
      escribir(f, 'input[type=color]', '#ff00aa');
      enviarForm(f);
      const req = http.expectOne({ method: 'POST', url: `${API}/carpetas` });
      expect(req.request.body).toEqual({ nombre: 'Instrumentos', color: '#ff00aa' });
      req.flush(carpeta(3, 'Instrumentos', '#ff00aa'));
      await vaciar();
      f.detectChanges();

      expect(store.carpetas().length).toBe(3);
      expect(q<HTMLInputElement>(f, 'input[formControlName="nombre"]').value).toBe('');
    });

    it('un nombre vacío o en blanco no manda nada', () => {
      const f = crear();

      enviarForm(f);
      escribir(f, 'input[formControlName="nombre"]', '   ');
      enviarForm(f);

      expect(store.carpetas().length).toBe(2); // http.verify() comprueba que no hubo requests
    });

    it('si el backend rechaza el nombre (409) lo muestra y conserva lo escrito', async () => {
      const f = crear();

      escribir(f, 'input[formControlName="nombre"]', 'general');
      enviarForm(f);
      http.expectOne({ method: 'POST', url: `${API}/carpetas` })
        .flush({ mensaje: 'Ya tenés una carpeta llamada "general"' }, { status: 409, statusText: 'Conflict' });
      await vaciar();
      f.detectChanges();

      expect(texto(f)).toContain('Ya tenés una carpeta llamada "general"');
      expect(q<HTMLInputElement>(f, 'input[formControlName="nombre"]').value).toBe('general');
    });
  });

  it('muestra el error global dentro del panel y se descarta con un clic', () => {
    const f = crear();
    TestBed.inject(ErrorService).mensaje.set('Algo salió mal');
    f.detectChanges();

    expect(texto(f)).toContain('Algo salió mal');

    q(f, '.error-banner').click();
    f.detectChanges();

    expect(q(f, '.error-banner')).toBeNull();
  });
});
