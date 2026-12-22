import { ComponentFixture, TestBed } from '@angular/core/testing';
import { REDUCIR_IMAGEN } from '../../core/imagen';
import { Producto, ProductoGuardado } from '../../core/models';
import { API, botonCon, enviarForm, escribir, producto, q, qa, texto, vaciar } from '../../testing/helpers';
import { ProductoForm } from './producto-form';

const NUEVO: Producto = { nombre: '', precioEstimado: 0, fotoClave: null, descripcion: '', urgencia: 'VERDE', links: [] };

describe('ProductoForm', () => {
  let reducciones: File[];
  let urlsCreadas: string[];
  let urlsRevocadas: string[];

  // jsdom no implementa <dialog>.showModal() ni las URL de objetos: se simulan.
  beforeAll(() => {
    const dialogo = HTMLDialogElement.prototype as unknown as { showModal?: () => void };
    dialogo.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
  });

  beforeEach(() => {
    reducciones = [];
    urlsCreadas = [];
    urlsRevocadas = [];
    URL.createObjectURL = () => {
      const url = `blob:foto-${urlsCreadas.length + 1}`;
      urlsCreadas.push(url);
      return url;
    };
    URL.revokeObjectURL = (url: string) => {
      urlsRevocadas.push(url);
    };
    // La "reducción" real usa canvas (no existe en jsdom): se reemplaza por una que devuelve un JPEG fijo.
    TestBed.configureTestingModule({
      providers: [{
        provide: REDUCIR_IMAGEN,
        useValue: async (original: File) => {
          const reducida = new File([new Uint8Array([1, 2, 3])], 'foto.jpg', { type: 'image/jpeg' });
          reducciones.push(original);
          return reducida;
        },
      }],
    });
  });

  function crear(p: Producto = NUEVO, guardando = false): ComponentFixture<ProductoForm> {
    const f = TestBed.createComponent(ProductoForm);
    f.componentRef.setInput('producto', p);
    f.componentRef.setInput('guardando', guardando);
    f.detectChanges();
    return f;
  }

  /** Simula elegir un archivo en el <input type="file">. */
  async function elegir(f: ComponentFixture<ProductoForm>, nombre = 'original.png', tipo = 'image/png') {
    const input = q<HTMLInputElement>(f, 'input[type=file]');
    Object.defineProperty(input, 'files', { value: [new File(['x'], nombre, { type: tipo })], configurable: true });
    input.dispatchEvent(new Event('change'));
    await vaciar();
    f.detectChanges();
  }

  /** Captura lo que emite el formulario al guardar. */
  function capturar(f: ComponentFixture<ProductoForm>): () => ProductoGuardado | undefined {
    let emitido: ProductoGuardado | undefined;
    f.componentInstance.guardar.subscribe((e) => (emitido = e));
    return () => emitido;
  }

  const NOMBRE = 'input[formControlName="nombre"]';
  const PRECIO = 'input[formControlName="precioEstimado"]';
  const LINKS = 'input[placeholder="https://…"]';

  describe('apertura', () => {
    it('se abre como diálogo modal', async () => {
      const f = crear();
      await f.whenStable();
      expect(q(f, 'dialog').hasAttribute('open')).toBe(true);
    });

    it('un producto nuevo dice "Agregar item" y arranca con un link vacío', () => {
      const f = crear();
      expect(q(f, '#titulo-form').textContent).toContain('Agregar item');
      expect(qa(f, LINKS).length).toBe(1);
      expect((qa<HTMLInputElement>(f, LINKS)[0]).value).toBe('');
    });

    it('al editar dice "Editar item" y precarga todos los datos', () => {
      const f = crear(producto(5, 'Teclado', {
        precioEstimado: 99.9, descripcion: 'mecánico', urgencia: 'AMARILLO',
        links: ['https://a.com', 'https://b.com'],
      }));

      expect(q(f, '#titulo-form').textContent).toContain('Editar item');
      expect(q<HTMLInputElement>(f, NOMBRE).value).toBe('Teclado');
      expect(q<HTMLInputElement>(f, PRECIO).value).toBe('99.9');
      expect(q<HTMLTextAreaElement>(f, 'textarea').value).toBe('mecánico');
      expect(qa<HTMLInputElement>(f, LINKS).map((i) => i.value)).toEqual(['https://a.com', 'https://b.com']);
      expect(qa<HTMLInputElement>(f, 'input[type=radio]').map((r) => r.checked)).toEqual([false, true, false]);
    });

    it('si el producto ya tiene foto muestra su vista previa desde la URL del servidor', () => {
      const f = crear(producto(5, 'X', { fotoClave: 'abc.jpg' }));
      expect(q<HTMLImageElement>(f, '.previa').getAttribute('src')).toBe(`${API}/fotos/abc.jpg`);
    });

    it('sin foto no hay vista previa ni botón para quitarla', () => {
      const f = crear();
      expect(q(f, '.previa')).toBeNull();
      expect(qa<HTMLButtonElement>(f, 'button').some((b) => b.textContent?.includes('Quitar foto'))).toBe(false);
    });
  });

  describe('guardar', () => {
    it('emite los datos limpios y normalizados', () => {
      const f = crear();
      const emitido = capturar(f);

      escribir(f, NOMBRE, '  Teclado  ');
      escribir(f, PRECIO, '100.5');
      escribir(f, 'textarea', '  mecánico  ');
      qa<HTMLInputElement>(f, 'input[type=radio]')[2].click(); // ROJO
      f.detectChanges();
      escribir(f, LINKS, 'tienda.com/a'); // sin protocolo
      botonCon(f, 'Agregar otro link').click();
      f.detectChanges();
      escribir(f, LINKS, 'http://otra.com/b', 1);
      botonCon(f, 'Agregar otro link').click(); // un tercero queda vacío y se descarta
      f.detectChanges();
      enviarForm(f);

      expect(emitido()).toBeDefined();
      const { datos, foto, id } = emitido()!;
      expect(id).toBeUndefined();
      expect(foto).toBeNull();
      expect(datos.nombre).toBe('Teclado');
      expect(datos.precioEstimado).toBe(100.5);
      expect(datos.descripcion).toBe('mecánico');
      expect(datos.urgencia).toBe('ROJO');
      expect(datos.links).toEqual(['https://tienda.com/a', 'http://otra.com/b']);
      expect(datos.quitarFoto).toBe(false);
    });

    it('al editar conserva el id del producto', () => {
      const f = crear(producto(42, 'Mouse'));
      const emitido = capturar(f);

      enviarForm(f);

      expect(emitido()?.id).toBe(42);
      expect(emitido()?.datos.nombre).toBe('Mouse');
    });

    it('al editar sin tocar la foto no pide quitarla ni manda archivo', () => {
      const f = crear(producto(42, 'Mouse', { fotoClave: 'abc.jpg' }));
      const emitido = capturar(f);

      enviarForm(f);

      expect(emitido()?.foto).toBeNull();
      expect(emitido()?.datos.quitarFoto).toBe(false);
    });

    it('no emite si falta el nombre y muestra el error', () => {
      const f = crear();
      const emitido = capturar(f);

      enviarForm(f);

      expect(emitido()).toBeUndefined();
      expect(texto(f)).toContain('El nombre es obligatorio.');
    });

    it('un nombre de solo espacios cuenta como vacío', () => {
      const f = crear();
      const emitido = capturar(f);

      escribir(f, NOMBRE, '     ');
      enviarForm(f);

      expect(emitido()).toBeUndefined();
      expect(texto(f)).toContain('El nombre es obligatorio.');
    });

    it('rechaza un precio negativo', () => {
      const f = crear();
      const emitido = capturar(f);

      escribir(f, NOMBRE, 'Algo');
      escribir(f, PRECIO, '-5');
      enviarForm(f);

      expect(emitido()).toBeUndefined();
      expect(texto(f)).toContain('El precio no puede ser negativo.');
    });

    it('rechaza un precio con más de 2 decimales', () => {
      const f = crear();
      const emitido = capturar(f);

      escribir(f, NOMBRE, 'Algo');
      escribir(f, PRECIO, '1.234');
      enviarForm(f);

      expect(emitido()).toBeUndefined();
      expect(texto(f)).toContain('Hasta 2 decimales.');
    });

    it('acepta un precio de 0', () => {
      const f = crear();
      const emitido = capturar(f);

      escribir(f, NOMBRE, 'Gratis');
      enviarForm(f);

      expect(emitido()?.datos.precioEstimado).toBe(0);
    });

    it('rechaza un link con espacios', () => {
      const f = crear();
      const emitido = capturar(f);

      escribir(f, NOMBRE, 'Algo');
      escribir(f, LINKS, 'tienda.com/mal link');
      enviarForm(f);

      expect(emitido()).toBeUndefined();
      expect(texto(f)).toContain('El link no puede tener espacios.');
    });
  });

  describe('links', () => {
    it('"Agregar otro link" suma un campo', () => {
      const f = crear();
      botonCon(f, 'Agregar otro link').click();
      f.detectChanges();
      expect(qa(f, LINKS).length).toBe(2);
    });

    it('la ✕ quita el link correspondiente', () => {
      const f = crear(producto(1, 'X', { links: ['https://a.com', 'https://b.com'] }));

      q(f, 'button[aria-label="Quitar link 1"]').click();
      f.detectChanges();

      expect(qa<HTMLInputElement>(f, LINKS).map((i) => i.value)).toEqual(['https://b.com']);
    });

    it('al quitar el último link queda un campo vacío', () => {
      const f = crear(producto(1, 'X', { links: ['https://a.com'] }));

      q(f, 'button[aria-label="Quitar link 1"]').click();
      f.detectChanges();

      const campos = qa<HTMLInputElement>(f, LINKS);
      expect(campos.length).toBe(1);
      expect(campos[0].value).toBe('');
    });
  });

  describe('foto', () => {
    it('al elegir una imagen la reduce, muestra la vista previa y la emite como archivo', async () => {
      const f = crear();
      const emitido = capturar(f);

      await elegir(f);
      escribir(f, NOMBRE, 'Auriculares');
      enviarForm(f);

      expect(reducciones.length).toBe(1);
      expect(reducciones[0].name).toBe('original.png'); // se le pasó el archivo original a la reducción
      expect(q<HTMLImageElement>(f, '.previa').getAttribute('src')).toBe('blob:foto-1');
      expect(emitido()?.foto?.name).toBe('foto.jpg');
      expect(emitido()?.foto?.type).toBe('image/jpeg');
      expect(emitido()?.datos.quitarFoto).toBe(false);
    });

    it('elegir otra foto reemplaza la vista previa y libera la URL de la anterior', async () => {
      const f = crear();

      await elegir(f);
      await elegir(f, 'otra.png');

      expect(q<HTMLImageElement>(f, '.previa').getAttribute('src')).toBe('blob:foto-2');
      expect(urlsRevocadas).toEqual(['blob:foto-1']);
    });

    it('al cerrarse el formulario libera la URL de la vista previa', async () => {
      const f = crear();
      await elegir(f);

      f.destroy();

      expect(urlsRevocadas).toEqual(['blob:foto-1']);
    });

    it('reemplazar la foto de un producto que ya tenía una manda el archivo nuevo', async () => {
      const f = crear(producto(7, 'Teclado', { fotoClave: 'vieja.jpg' }));
      const emitido = capturar(f);

      await elegir(f);
      enviarForm(f);

      expect(q<HTMLImageElement>(f, '.previa').getAttribute('src')).toBe('blob:foto-1');
      expect(emitido()?.foto).not.toBeNull();
      expect(emitido()?.datos.quitarFoto).toBe(false); // el servidor reemplaza solo
    });

    it('"Quitar foto" en un producto con foto pide quitarla y no manda archivo', () => {
      const f = crear(producto(7, 'Teclado', { fotoClave: 'vieja.jpg' }));
      const emitido = capturar(f);

      botonCon(f, 'Quitar foto').click();
      f.detectChanges();
      enviarForm(f);

      expect(q(f, '.previa')).toBeNull();
      expect(emitido()?.foto).toBeNull();
      expect(emitido()?.datos.quitarFoto).toBe(true);
    });

    it('"Quitar foto" después de elegir una nueva deja el producto sin foto', async () => {
      const f = crear(producto(7, 'Teclado', { fotoClave: 'vieja.jpg' }));
      const emitido = capturar(f);
      await elegir(f);

      botonCon(f, 'Quitar foto').click();
      f.detectChanges();
      enviarForm(f);

      expect(q(f, '.previa')).toBeNull();
      expect(emitido()?.foto).toBeNull();
      expect(emitido()?.datos.quitarFoto).toBe(true);
      expect(urlsRevocadas).toEqual(['blob:foto-1']);
    });

    it('en un producto nuevo, elegir y quitar la foto no pide nada al servidor', async () => {
      const f = crear();
      const emitido = capturar(f);
      await elegir(f);

      botonCon(f, 'Quitar foto').click();
      f.detectChanges();
      escribir(f, NOMBRE, 'Algo');
      enviarForm(f);

      expect(emitido()?.foto).toBeNull();
      expect(emitido()?.datos.quitarFoto).toBe(false); // no había nada guardado que quitar
    });

    it('rechaza un archivo que no es imagen sin intentar procesarlo', async () => {
      const f = crear();

      await elegir(f, 'nota.txt', 'text/plain');

      expect(texto(f)).toContain('El archivo tiene que ser una imagen.');
      expect(q(f, '.previa')).toBeNull();
      expect(reducciones.length).toBe(0);
    });
  });

  describe('foto que no se puede leer', () => {
    it('si la reducción falla avisa y no cambia la foto', async () => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [{ provide: REDUCIR_IMAGEN, useValue: async () => { throw new Error('imagen corrupta'); } }],
      });
      const f = crear();
      const emitido = capturar(f);

      await elegir(f);
      escribir(f, NOMBRE, 'Algo');
      enviarForm(f);

      expect(texto(f)).toContain('No se pudo leer la imagen.');
      expect(q(f, '.previa')).toBeNull();
      expect(emitido()?.foto).toBeNull();
    });
  });

  describe('cancelar', () => {
    it('el botón Cancelar emite cancelar', () => {
      const f = crear();
      let cancelado = false;
      f.componentInstance.cancelar.subscribe(() => (cancelado = true));

      botonCon(f, 'Cancelar').click();

      expect(cancelado).toBe(true);
    });

    it('la tecla Esc cancela por nuestro flujo y evita el cierre nativo', () => {
      const f = crear();
      let cancelado = false;
      f.componentInstance.cancelar.subscribe(() => (cancelado = true));

      const esc = new Event('cancel', { cancelable: true });
      q(f, 'dialog').dispatchEvent(esc);

      expect(cancelado).toBe(true);
      expect(esc.defaultPrevented).toBe(true);
    });

    it('un clic sobre el fondo cancela, pero uno dentro del formulario no', () => {
      const f = crear();
      let cancelaciones = 0;
      f.componentInstance.cancelar.subscribe(() => cancelaciones++);

      q(f, 'form').click();
      expect(cancelaciones).toBe(0);

      q(f, 'dialog').click();
      expect(cancelaciones).toBe(1);
    });
  });

  it('mientras se guarda el botón queda deshabilitado y lo indica', () => {
    const f = crear(NUEVO, true);
    const boton = q<HTMLButtonElement>(f, 'button[type=submit]');
    expect(boton.disabled).toBe(true);
    expect(boton.textContent).toContain('Guardando…');
  });
});
