import { registerLocaleData } from '@angular/common';
import localeEsAr from '@angular/common/locales/es-AR';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { REDUCIR_IMAGEN } from '../../core/imagen';
import { Carpeta, Producto } from '../../core/models';
import {
  API, RUTAS_VACIAS, botonCon, carpeta, enviarForm, escribir, iniciarSesion, leerDatos, producto, q, qa, texto, vaciar,
} from '../../testing/helpers';
import { LootlistPage } from './lootlist-page';

registerLocaleData(localeEsAr);

/** Prueba la pantalla completa (barra + panel + lista + formulario) contra un servidor simulado. */
describe('LootlistPage', () => {
  let http: HttpTestingController;
  const confirmOriginal = window.confirm;

  const CARPETAS = [carpeta(1, 'General', '#7dd3fc', 150, 2), carpeta(2, 'Gaming', '#7c3aed')];
  const PRODUCTOS = [
    producto(10, 'Teclado', { precioEstimado: 100.5, links: ['https://www.tienda.com/a'] }),
    producto(11, 'Mouse', { urgencia: 'ROJO' }),
  ];

  beforeAll(() => {
    const dialogo = HTMLDialogElement.prototype as unknown as { showModal?: () => void };
    dialogo.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    // jsdom tampoco implementa las URL de objetos (vista previa de una foto recién elegida).
    URL.createObjectURL ??= () => 'blob:vista-previa';
    URL.revokeObjectURL ??= () => undefined;
  });

  beforeEach(() => {
    localStorage.clear();
    iniciarSesion('fede');
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter(RUTAS_VACIAS),
        { provide: LOCALE_ID, useValue: 'es-AR' },
        // jsdom no tiene canvas: la "reducción" de la imagen se reemplaza por una versión que devuelve un JPEG fijo.
        { provide: REDUCIR_IMAGEN, useValue: async () => new File([new Uint8Array([1, 2, 3])], 'foto.jpg', { type: 'image/jpeg' }) },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    window.confirm = confirmOriginal;
    http.verify();
  });

  /** Crea la página y responde las dos cargas iniciales (carpetas y productos de la primera). */
  async function abrirPagina(carpetas: Carpeta[] = CARPETAS, productos: Producto[] = PRODUCTOS) {
    const f = TestBed.createComponent(LootlistPage);
    http.expectOne(`${API}/carpetas`).flush(carpetas);
    await vaciar();
    f.detectChanges();
    http.expectOne(`${API}/carpetas/${carpetas[0].id}/productos`).flush(productos);
    await vaciar();
    f.detectChanges();
    return f;
  }

  const filas = (f: ComponentFixture<LootlistPage>) => qa(f, 'app-producto-fila');

  describe('carga inicial', () => {
    it('muestra los productos de la primera carpeta y su nombre en la barra', async () => {
      const f = await abrirPagina();

      expect(filas(f).length).toBe(2);
      expect(filas(f)[0].textContent).toContain('Teclado');
      expect(filas(f)[1].textContent).toContain('Mouse');
      expect(q(f, '.carpeta-actual').textContent).toContain('General');
    });

    it('mientras llegan los productos muestra "Cargando…"', async () => {
      const f = TestBed.createComponent(LootlistPage);
      http.expectOne(`${API}/carpetas`).flush(CARPETAS);
      await vaciar();
      f.detectChanges();

      expect(texto(f)).toContain('Cargando…');

      http.expectOne(`${API}/carpetas/1/productos`).flush([]);
    });

    it('una carpeta sin productos muestra el estado vacío', async () => {
      const f = await abrirPagina(CARPETAS, []);

      expect(filas(f).length).toBe(0);
      expect(texto(f)).toContain('Esta carpeta está vacía.');
    });

    it('si el servidor no responde muestra un banner que se descarta con un clic', async () => {
      const f = TestBed.createComponent(LootlistPage);
      http.expectOne(`${API}/carpetas`).error(new ProgressEvent('error'));
      await vaciar();
      f.detectChanges();

      expect(q(f, '.error-banner').textContent).toContain('No se pudo conectar con el servidor');

      q(f, '.error-banner').click();
      f.detectChanges();
      expect(q(f, '.error-banner')).toBeNull();
    });
  });

  describe('carpetas', () => {
    it('el fondo toma el color de la carpeta abierta', async () => {
      const f = await abrirPagina();
      expect(q(f, '.app').style.getPropertyValue('--carpeta')).toBe('#7dd3fc');
    });

    it('☰ abre el panel y elegir una carpeta lo cierra, cambia el fondo y carga sus productos', async () => {
      const f = await abrirPagina();

      q(f, 'button[aria-label="Abrir carpetas"]').click();
      f.detectChanges();
      expect(q(f, 'aside').hasAttribute('inert')).toBe(false);

      qa(f, '.abrir')[1].click(); // Gaming
      f.detectChanges();
      http.expectOne(`${API}/carpetas/2/productos`).flush([]);
      await vaciar();
      f.detectChanges();

      expect(q(f, 'aside').hasAttribute('inert')).toBe(true);
      expect(q(f, '.app').style.getPropertyValue('--carpeta')).toBe('#7c3aed');
      expect(q(f, '.carpeta-actual').textContent).toContain('Gaming');
      expect(texto(f)).toContain('Esta carpeta está vacía.');
    });
  });

  describe('agregar y editar', () => {
    it('"Agregar item" abre el formulario vacío y Cancelar lo cierra', async () => {
      const f = await abrirPagina();

      botonCon(f, 'Agregar item').click();
      f.detectChanges();
      expect(q(f, 'app-producto-form')).not.toBeNull();
      expect(q(f, '#titulo-form').textContent).toContain('Agregar item');

      botonCon(f, 'Cancelar').click();
      f.detectChanges();
      expect(q(f, 'app-producto-form')).toBeNull();
    });

    it('✏️ abre el formulario con los datos del producto', async () => {
      const f = await abrirPagina();

      q(f, 'button[aria-label="Editar"]').click();
      f.detectChanges();

      expect(q(f, '#titulo-form').textContent).toContain('Editar item');
      expect(q<HTMLInputElement>(f, 'app-producto-form input[formControlName="nombre"]').value).toBe('Teclado');
    });

    it('crear un producto lo manda al backend, refresca la lista y los totales y cierra el formulario', async () => {
      const f = await abrirPagina();

      botonCon(f, 'Agregar item').click();
      f.detectChanges();
      escribir(f, 'app-producto-form input[formControlName="nombre"]', 'Auriculares');
      escribir(f, 'app-producto-form input[formControlName="precioEstimado"]', '250');
      enviarForm(f, 'app-producto-form form');

      const post = http.expectOne({ method: 'POST', url: `${API}/carpetas/1/productos` });
      const datos = await leerDatos(post.request.body);
      expect(datos['nombre']).toBe('Auriculares');
      expect(datos['precioEstimado']).toBe(250);
      expect((post.request.body as FormData).has('foto')).toBe(false);
      post.flush({ ...producto(12, 'Auriculares'), precioEstimado: 250 });
      await vaciar();
      http.expectOne({ method: 'GET', url: `${API}/carpetas/1/productos` })
        .flush([...PRODUCTOS, producto(12, 'Auriculares', { precioEstimado: 250 })]);
      http.expectOne({ method: 'GET', url: `${API}/carpetas` }).flush([carpeta(1, 'General', '#7dd3fc', 400, 3), CARPETAS[1]]);
      await vaciar();
      f.detectChanges();

      expect(q(f, 'app-producto-form')).toBeNull();
      expect(filas(f).length).toBe(3);
    });

    it('crear con una foto: la vista previa aparece y el POST lleva el archivo', async () => {
      const f = await abrirPagina();

      botonCon(f, 'Agregar item').click();
      f.detectChanges();
      escribir(f, 'app-producto-form input[formControlName="nombre"]', 'Auriculares');
      const archivo = q<HTMLInputElement>(f, 'app-producto-form input[type=file]');
      Object.defineProperty(archivo, 'files', {
        value: [new File(['x'], 'original.png', { type: 'image/png' })],
        configurable: true,
      });
      archivo.dispatchEvent(new Event('change'));
      await vaciar();
      f.detectChanges();
      expect(q(f, 'app-producto-form .previa')).not.toBeNull();
      enviarForm(f, 'app-producto-form form');

      const post = http.expectOne({ method: 'POST', url: `${API}/carpetas/1/productos` });
      expect(((post.request.body as FormData).get('foto') as File).name).toBe('foto.jpg');
      expect((await leerDatos(post.request.body))['quitarFoto']).toBe(false);
      post.flush({ ...producto(12, 'Auriculares'), fotoClave: 'k.jpg' });
      await vaciar();
      http.expectOne({ method: 'GET', url: `${API}/carpetas/1/productos` }).flush(PRODUCTOS);
      http.expectOne({ method: 'GET', url: `${API}/carpetas` }).flush(CARPETAS);
      await vaciar();
      f.detectChanges();
      expect(q(f, 'app-producto-form')).toBeNull();
    });

    it('editar un producto con foto la muestra y se puede quitar', async () => {
      const f = await abrirPagina(CARPETAS, [producto(10, 'Teclado', { fotoClave: 'abc.jpg' }), PRODUCTOS[1]]);
      expect(q<HTMLImageElement>(f, 'app-producto-fila .foto img').getAttribute('src')).toBe(`${API}/fotos/abc.jpg`);

      q(f, 'button[aria-label="Editar"]').click();
      f.detectChanges();
      expect(q<HTMLImageElement>(f, 'app-producto-form .previa').getAttribute('src')).toBe(`${API}/fotos/abc.jpg`);

      botonCon(f, 'Quitar foto').click();
      f.detectChanges();
      expect(q(f, 'app-producto-form .previa')).toBeNull();
      enviarForm(f, 'app-producto-form form');

      const put = http.expectOne({ method: 'PUT', url: `${API}/productos/10` });
      expect((await leerDatos(put.request.body))['quitarFoto']).toBe(true);
      expect((put.request.body as FormData).has('foto')).toBe(false);
      put.flush({ ...PRODUCTOS[0], fotoClave: null });
      await vaciar();
      http.expectOne({ method: 'GET', url: `${API}/carpetas/1/productos` }).flush(PRODUCTOS);
      http.expectOne({ method: 'GET', url: `${API}/carpetas` }).flush(CARPETAS);
      await vaciar();
    });

    it('si el backend rechaza el producto, el formulario sigue abierto y se explica el motivo', async () => {
      const f = await abrirPagina();

      botonCon(f, 'Agregar item').click();
      f.detectChanges();
      escribir(f, 'app-producto-form input[formControlName="nombre"]', 'Algo');
      enviarForm(f, 'app-producto-form form');
      http.expectOne({ method: 'POST', url: `${API}/carpetas/1/productos` }).flush(
        { mensaje: 'Hay datos inválidos en la solicitud', detalles: { precioEstimado: 'El precio no puede ser negativo' } },
        { status: 400, statusText: 'Bad Request' },
      );
      await vaciar();
      f.detectChanges();

      expect(q(f, 'app-producto-form')).not.toBeNull();
      expect(q(f, '.error-banner').textContent).toContain('El precio no puede ser negativo');
      expect(botonCon(f, 'Guardar item').disabled).toBe(false); // se puede corregir y reintentar
    });
  });

  describe('eliminar', () => {
    it('con confirmación borra el producto y actualiza la lista', async () => {
      window.confirm = () => true;
      const f = await abrirPagina();

      q(f, 'button[aria-label="Eliminar"]').click();
      http.expectOne({ method: 'DELETE', url: `${API}/productos/10` }).flush(null, { status: 204, statusText: 'No Content' });
      await vaciar();
      http.expectOne({ method: 'GET', url: `${API}/carpetas/1/productos` }).flush([PRODUCTOS[1]]);
      http.expectOne({ method: 'GET', url: `${API}/carpetas` }).flush([carpeta(1, 'General', '#7dd3fc', 50, 1), CARPETAS[1]]);
      await vaciar();
      f.detectChanges();

      expect(filas(f).length).toBe(1);
      expect(filas(f)[0].textContent).toContain('Mouse');
    });

    it('si el usuario cancela no pasa nada', async () => {
      window.confirm = () => false;
      const f = await abrirPagina();

      q(f, 'button[aria-label="Eliminar"]').click();
      await vaciar();

      expect(filas(f).length).toBe(2); // http.verify() comprueba que no hubo requests
    });
  });

  describe('búsqueda y filtro por urgencia', () => {
    it('muestra los filtros cuando la carpeta tiene productos', async () => {
      const f = await abrirPagina();
      expect(q(f, 'app-filtros')).not.toBeNull();
    });

    it('en una carpeta vacía no hay filtros', async () => {
      const f = await abrirPagina(CARPETAS, []);
      expect(q(f, 'app-filtros')).toBeNull();
    });

    it('buscar por texto deja solo los items que coinciden', async () => {
      const f = await abrirPagina();

      escribir(f, '#buscar', 'mouse');

      expect(filas(f).length).toBe(1);
      expect(filas(f)[0].textContent).toContain('Mouse');
      expect(texto(f)).toContain('Mostrando 1 de 2 items');
    });

    it('filtrar por urgencia deja solo los de esa urgencia', async () => {
      const f = await abrirPagina();

      qa(f, '.chip')[2].click(); // Urgente: solo el Mouse
      f.detectChanges();

      expect(filas(f).length).toBe(1);
      expect(filas(f)[0].textContent).toContain('Mouse');
    });

    it('sin coincidencias lo explica y "Limpiar filtros" devuelve la lista completa', async () => {
      const f = await abrirPagina();

      escribir(f, '#buscar', 'zzz');
      expect(filas(f).length).toBe(0);
      expect(texto(f)).toContain('Ningún item coincide con tu búsqueda.');
      expect(texto(f)).not.toContain('Esta carpeta está vacía');

      q(f, '.sin-coincidencias').click();
      f.detectChanges();

      expect(filas(f).length).toBe(2);
      expect(q<HTMLInputElement>(f, '#buscar').value).toBe('');
    });

    it('al pasar a otra carpeta se limpian la búsqueda y el filtro', async () => {
      const f = await abrirPagina();
      escribir(f, '#buscar', 'mouse');

      q(f, 'button[aria-label="Abrir carpetas"]').click();
      f.detectChanges();
      qa(f, '.abrir')[1].click(); // Gaming
      f.detectChanges();
      http.expectOne(`${API}/carpetas/2/productos`).flush([producto(20, 'Guitarra'), producto(21, 'Pedal')]);
      await vaciar();
      f.detectChanges();

      expect(q<HTMLInputElement>(f, '#buscar').value).toBe('');
      expect(filas(f).length).toBe(2);
    });
  });

  describe('modo local (app de escritorio)', () => {
    const global = globalThis as { LOOTLIST?: { modo?: string; api?: string } };
    afterEach(() => delete global.LOOTLIST);

    it('no hay botón "Salir" porque no hay sesión que cerrar', async () => {
      global.LOOTLIST = { modo: 'local', api: '/api' }; // en la app de escritorio la API es del mismo servidor
      const f = TestBed.createComponent(LootlistPage);
      http.expectOne('/api/carpetas').flush([carpeta(1, 'General')]);
      await vaciar();
      f.detectChanges();
      http.expectOne('/api/carpetas/1/productos').flush([]);
      await vaciar();
      f.detectChanges();

      expect(q(f, 'button.salir')).toBeNull();
      expect(q(f, 'button[aria-label="Cambiar a tema oscuro"]')).not.toBeNull(); // el resto de la barra sigue
    });

    it('en modo web el botón "Salir" sí está', async () => {
      const f = await abrirPagina();
      expect(q(f, 'button.salir')).not.toBeNull();
    });
  });

  describe('barra', () => {
    it('el botón de tema alterna claro/oscuro y lo recuerda', async () => {
      const f = await abrirPagina();
      expect(q(f, '.app').classList.contains('oscuro')).toBe(false);

      q(f, 'button[aria-label="Cambiar a tema oscuro"]').click();
      f.detectChanges();
      TestBed.tick();
      expect(q(f, '.app').classList.contains('oscuro')).toBe(true);
      expect(localStorage.getItem('tema')).toBe('oscuro');

      q(f, 'button[aria-label="Cambiar a tema claro"]').click();
      f.detectChanges();
      expect(q(f, '.app').classList.contains('oscuro')).toBe(false);
    });

    it('"Salir" cierra la sesión y vuelve al login', async () => {
      const f = await abrirPagina();
      const router = TestBed.inject(Router);
      await router.navigateByUrl('/');

      q(f, 'button.salir').click();
      await vaciar();

      expect(TestBed.inject(AuthService).token()).toBeNull();
      expect(router.url).toBe('/login');
    });
  });
});
