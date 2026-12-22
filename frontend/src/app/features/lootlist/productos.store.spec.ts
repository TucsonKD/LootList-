import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ErrorService } from '../../core/error.service';
import { Producto, ProductoDatos } from '../../core/models';
import { API, RUTAS_VACIAS, carpeta, iniciarSesion, leerDatos, producto, vaciar } from '../../testing/helpers';
import { CarpetasStore } from './carpetas.store';
import { ProductosStore } from './productos.store';

describe('ProductosStore', () => {
  let http: HttpTestingController;
  let carpetas: CarpetasStore;
  let productos: ProductosStore;
  let errores: ErrorService;

  const nuevo: Producto = { nombre: 'Teclado', precioEstimado: 100, fotoClave: null, descripcion: '', urgencia: 'ROJO', links: [] };
  const DATOS: ProductoDatos = { nombre: 'Teclado', precioEstimado: 100, descripcion: '', urgencia: 'ROJO', links: [], quitarFoto: false };

  beforeEach(() => {
    localStorage.clear();
    iniciarSesion('fede');
    TestBed.configureTestingModule({
      providers: [CarpetasStore, ProductosStore, provideHttpClient(), provideHttpClientTesting(), provideRouter(RUTAS_VACIAS)],
    });
    http = TestBed.inject(HttpTestingController);
    carpetas = TestBed.inject(CarpetasStore);
    productos = TestBed.inject(ProductosStore);
    errores = TestBed.inject(ErrorService);
    TestBed.tick(); // primera pasada del effect: todavía no hay carpeta abierta
  });
  afterEach(() => http.verify());

  /** Abre una carpeta y responde la carga inicial de sus productos. */
  async function abrir(id: number, lista: Producto[] = []) {
    carpetas.seleccionar(id);
    TestBed.tick();
    http.expectOne(`${API}/carpetas/${id}/productos`).flush(lista);
    await vaciar();
  }

  it('sin carpeta abierta no hay productos ni pide nada al servidor', () => {
    expect(productos.productos().length).toBe(0);
    expect(productos.cargando()).toBe(false);
  });

  it('al abrir una carpeta carga sus productos', async () => {
    await abrir(1, [producto(10, 'Teclado'), producto(11, 'Mouse')]);

    expect(productos.productos().map((p) => p.nombre)).toEqual(['Teclado', 'Mouse']);
    expect(productos.cargando()).toBe(false);
  });

  it('muestra "cargando" mientras espera la respuesta', () => {
    carpetas.seleccionar(1);
    TestBed.tick();

    expect(productos.cargando()).toBe(true);

    http.expectOne(`${API}/carpetas/1/productos`).flush([]);
  });

  it('al cambiar de carpeta recarga los productos', async () => {
    await abrir(1, [producto(10, 'Teclado')]);
    await abrir(2, [producto(20, 'Guitarra')]);

    expect(productos.productos().map((p) => p.nombre)).toEqual(['Guitarra']);
  });

  it('descarta la respuesta vieja si el usuario ya abrió otra carpeta', async () => {
    carpetas.seleccionar(1);
    TestBed.tick();
    const lenta = http.expectOne(`${API}/carpetas/1/productos`);
    carpetas.seleccionar(2);
    TestBed.tick();
    const rapida = http.expectOne(`${API}/carpetas/2/productos`);

    rapida.flush([producto(20, 'De la carpeta 2')]);
    await vaciar();
    lenta.flush([producto(10, 'De la carpeta 1')]); // llega tarde
    await vaciar();

    expect(productos.productos().map((p) => p.nombre)).toEqual(['De la carpeta 2']);
    expect(productos.cargando()).toBe(false);
  });

  it('si falla la carga muestra el error', async () => {
    carpetas.seleccionar(1);
    TestBed.tick();
    http.expectOne(`${API}/carpetas/1/productos`).flush({ mensaje: 'Carpeta inexistente' }, { status: 404, statusText: 'Not Found' });
    await vaciar();

    expect(errores.mensaje()).toBe('Carpeta inexistente');
    expect(productos.cargando()).toBe(false);
  });

  describe('guardar', () => {
    it('sin id se crea con POST multipart y luego se recargan productos y carpetas', async () => {
      await abrir(3);

      const promesa = productos.guardar({ datos: DATOS, foto: null });
      const post = http.expectOne({ method: 'POST', url: `${API}/carpetas/3/productos` });
      expect(post.request.body instanceof FormData).toBe(true);
      expect(await leerDatos(post.request.body)).toEqual(DATOS);
      expect((post.request.body as FormData).has('foto')).toBe(false);
      post.flush({ ...nuevo, id: 7 });
      await vaciar();
      http.expectOne({ method: 'GET', url: `${API}/carpetas/3/productos` }).flush([{ ...nuevo, id: 7 }]);
      http.expectOne({ method: 'GET', url: `${API}/carpetas` }).flush([carpeta(3, 'Gaming', '#7dd3fc', 100, 1)]);

      expect(await promesa).toBe(true);
      expect(productos.productos().map((p) => p.id)).toEqual([7]);
      expect(carpetas.carpetas()[0].items).toBe(1);
    });

    it('si se eligió una foto, viaja como archivo en la parte "foto"', async () => {
      await abrir(3);
      const archivo = new File([new Uint8Array([1, 2, 3])], 'foto.jpg', { type: 'image/jpeg' });

      const promesa = productos.guardar({ datos: DATOS, foto: archivo });
      const post = http.expectOne({ method: 'POST', url: `${API}/carpetas/3/productos` });
      const parte = (post.request.body as FormData).get('foto') as File;
      expect(parte instanceof File).toBe(true);
      expect(parte.name).toBe('foto.jpg');
      expect(parte.size).toBe(3);
      post.flush({ ...nuevo, id: 7, fotoClave: 'k.jpg' });
      await vaciar();
      http.expectOne({ method: 'GET', url: `${API}/carpetas/3/productos` }).flush([{ ...nuevo, id: 7, fotoClave: 'k.jpg' }]);
      http.expectOne({ method: 'GET', url: `${API}/carpetas` }).flush([]);

      expect(await promesa).toBe(true);
      expect(productos.productos()[0].fotoClave).toBe('k.jpg');
    });

    it('con id se actualiza con PUT multipart', async () => {
      await abrir(3, [producto(7, 'Viejo')]);

      const promesa = productos.guardar({ id: 7, datos: { ...DATOS, nombre: 'Editado' }, foto: null });
      const put = http.expectOne({ method: 'PUT', url: `${API}/productos/7` });
      expect((await leerDatos(put.request.body))['nombre']).toBe('Editado');
      put.flush({ ...nuevo, id: 7, nombre: 'Editado' });
      await vaciar();
      http.expectOne({ method: 'GET', url: `${API}/carpetas/3/productos` }).flush([{ ...nuevo, id: 7, nombre: 'Editado' }]);
      http.expectOne({ method: 'GET', url: `${API}/carpetas` }).flush([]);

      expect(await promesa).toBe(true);
      expect(productos.productos()[0].nombre).toBe('Editado');
    });

    it('para quitar la foto manda quitarFoto=true y ningún archivo', async () => {
      await abrir(3, [producto(7, 'Con foto', { fotoClave: 'k.jpg' })]);

      const promesa = productos.guardar({ id: 7, datos: { ...DATOS, quitarFoto: true }, foto: null });
      const put = http.expectOne({ method: 'PUT', url: `${API}/productos/7` });
      expect((await leerDatos(put.request.body))['quitarFoto']).toBe(true);
      expect((put.request.body as FormData).has('foto')).toBe(false);
      put.flush({ ...nuevo, id: 7, fotoClave: null });
      await vaciar();
      http.expectOne({ method: 'GET', url: `${API}/carpetas/3/productos` }).flush([{ ...nuevo, id: 7 }]);
      http.expectOne({ method: 'GET', url: `${API}/carpetas` }).flush([]);

      expect(await promesa).toBe(true);
    });

    it('si el backend rechaza el producto devuelve false, muestra el error y no recarga', async () => {
      await abrir(3);

      const promesa = productos.guardar({ datos: DATOS, foto: null });
      http.expectOne({ method: 'POST', url: `${API}/carpetas/3/productos` }).flush(
        { mensaje: 'La foto no es una imagen válida' },
        { status: 400, statusText: 'Bad Request' },
      );

      expect(await promesa).toBe(false);
      expect(errores.mensaje()).toContain('La foto no es una imagen válida');
    });

    it('sin carpeta abierta no hace nada y devuelve false', async () => {
      expect(await productos.guardar({ datos: DATOS, foto: null })).toBe(false);
    });
  });

  describe('eliminar', () => {
    it('borra con DELETE y recarga productos y carpetas', async () => {
      await abrir(3, [producto(7, 'Teclado')]);

      const promesa = productos.eliminar(producto(7, 'Teclado'));
      http.expectOne({ method: 'DELETE', url: `${API}/productos/7` }).flush(null, { status: 204, statusText: 'No Content' });
      await vaciar();
      http.expectOne({ method: 'GET', url: `${API}/carpetas/3/productos` }).flush([]);
      http.expectOne({ method: 'GET', url: `${API}/carpetas` }).flush([carpeta(3, 'Gaming')]);

      expect(await promesa).toBe(true);
      expect(productos.productos().length).toBe(0);
    });

    it('un producto sin id no genera ninguna request', async () => {
      expect(await productos.eliminar(nuevo)).toBe(false);
    });
  });
  describe('búsqueda y filtro por urgencia', () => {
    const LISTA: Producto[] = [
      producto(1, 'Café molido', { descripcion: 'Colombiano', urgencia: 'VERDE', precioEstimado: 1200.5, links: ['https://www.tienda.com/cafe'] }),
      producto(2, 'Teclado mecánico', { descripcion: 'Switches rojos', urgencia: 'ROJO', precioEstimado: 100, links: ['https://mercadolibre.com.ar/x'] }),
      producto(3, 'Mouse inalámbrico', { descripcion: 'Para el teclado', urgencia: 'ROJO', precioEstimado: 50 }),
      producto(4, 'Monitor', { urgencia: 'AMARILLO', precioEstimado: 300 }),
    ];
    const nombres = () => productos.visibles().map((p) => p.nombre);

    beforeEach(async () => abrir(1, LISTA));

    it('sin filtros se ve todo', () => {
      expect(productos.visibles().length).toBe(4);
      expect(productos.hayFiltros()).toBe(false);
    });

    it('busca ignorando mayúsculas y tildes', () => {
      productos.busqueda.set('CAFE');
      expect(nombres()).toEqual(['Café molido']);
      expect(productos.hayFiltros()).toBe(true);
    });

    it('busca en la descripción y en el dominio de los links', () => {
      productos.busqueda.set('switches');
      expect(nombres()).toEqual(['Teclado mecánico']);

      productos.busqueda.set('mercadolibre');
      expect(nombres()).toEqual(['Teclado mecánico']);

      productos.busqueda.set('tienda');
      expect(nombres()).toEqual(['Café molido']);
    });

    it('con varias palabras deben coincidir todas', () => {
      productos.busqueda.set('teclado');
      expect(nombres()).toEqual(['Teclado mecánico', 'Mouse inalámbrico']); // el mouse lo nombra en su descripción

      productos.busqueda.set('teclado rojos');
      expect(nombres()).toEqual(['Teclado mecánico']);
    });

    it('filtra por una urgencia y se pueden combinar varias', () => {
      productos.alternarUrgencia('ROJO');
      expect(nombres()).toEqual(['Teclado mecánico', 'Mouse inalámbrico']);

      productos.alternarUrgencia('AMARILLO');
      expect(nombres()).toEqual(['Teclado mecánico', 'Mouse inalámbrico', 'Monitor']);

      productos.alternarUrgencia('ROJO'); // volver a tocarla la quita
      expect(nombres()).toEqual(['Monitor']);
    });

    it('combina el texto con la urgencia', () => {
      productos.busqueda.set('teclado');
      productos.alternarUrgencia('ROJO');
      expect(productos.visibles().length).toBe(2);

      productos.alternarUrgencia('ROJO');
      productos.alternarUrgencia('VERDE');
      expect(productos.visibles().length).toBe(0);
    });

    it('los conteos por urgencia siguen la búsqueda pero no el filtro de urgencia', () => {
      expect(productos.conteos()).toEqual({ VERDE: 1, AMARILLO: 1, ROJO: 2 });

      productos.alternarUrgencia('ROJO');
      expect(productos.conteos()).toEqual({ VERDE: 1, AMARILLO: 1, ROJO: 2 });

      productos.busqueda.set('teclado');
      expect(productos.conteos()).toEqual({ VERDE: 0, AMARILLO: 0, ROJO: 2 });
    });

    it('suma el precio de lo que se está viendo', () => {
      expect(productos.totalVisible()).toBe(1650.5);

      productos.alternarUrgencia('ROJO');
      expect(productos.totalVisible()).toBe(150);
    });

    it('la suma no arrastra errores de decimales', () => {
      productos.productos.set([producto(1, 'A', { precioEstimado: 0.1 }), producto(2, 'B', { precioEstimado: 0.2 })]);
      expect(productos.totalVisible()).toBe(0.3);
    });

    it('limpiarFiltros deja todo como al principio', () => {
      productos.busqueda.set('mouse');
      productos.alternarUrgencia('ROJO');

      productos.limpiarFiltros();

      expect(productos.busqueda()).toBe('');
      expect(productos.urgenciasElegidas()).toEqual([]);
      expect(productos.visibles().length).toBe(4);
    });

    it('al abrir otra carpeta se limpian los filtros', async () => {
      productos.busqueda.set('mouse');
      productos.alternarUrgencia('ROJO');

      await abrir(2, []);

      expect(productos.busqueda()).toBe('');
      expect(productos.urgenciasElegidas()).toEqual([]);
    });

    it('los filtros se mantienen cuando la lista se recarga tras borrar un producto', async () => {
      productos.busqueda.set('teclado');

      const promesa = productos.eliminar(LISTA[2]);
      http.expectOne({ method: 'DELETE', url: `${API}/productos/3` }).flush(null, { status: 204, statusText: 'No Content' });
      await vaciar();
      http.expectOne({ method: 'GET', url: `${API}/carpetas/1/productos` }).flush([LISTA[0], LISTA[1], LISTA[3]]);
      http.expectOne({ method: 'GET', url: `${API}/carpetas` }).flush([]);
      await promesa;

      expect(productos.busqueda()).toBe('teclado');
      expect(nombres()).toEqual(['Teclado mecánico']);
    });
  });
});
