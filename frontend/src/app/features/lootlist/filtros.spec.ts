import { registerLocaleData } from '@angular/common';
import localeEsAr from '@angular/common/locales/es-AR';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Producto } from '../../core/models';
import { RUTAS_VACIAS, botonCon, escribir, iniciarSesion, producto, q, qa } from '../../testing/helpers';
import { CarpetasStore } from './carpetas.store';
import { Filtros } from './filtros';
import { ProductosStore } from './productos.store';

registerLocaleData(localeEsAr);

describe('Filtros', () => {
  let http: HttpTestingController;
  let store: ProductosStore;

  const LISTA: Producto[] = [
    producto(1, 'Café', { urgencia: 'VERDE', precioEstimado: 1000 }),
    producto(2, 'Teclado', { urgencia: 'ROJO', precioEstimado: 100 }),
    producto(3, 'Mouse', { urgencia: 'ROJO', precioEstimado: 50 }),
    producto(4, 'Monitor', { urgencia: 'AMARILLO', precioEstimado: 300 }),
  ];

  beforeEach(() => {
    localStorage.clear();
    iniciarSesion();
    TestBed.configureTestingModule({
      providers: [
        CarpetasStore, ProductosStore, provideHttpClient(), provideHttpClientTesting(), provideRouter(RUTAS_VACIAS),
        { provide: LOCALE_ID, useValue: 'es-AR' },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    store = TestBed.inject(ProductosStore);
    TestBed.tick(); // primera pasada del effect del store (todavía sin carpeta)
    store.productos.set(LISTA);
  });
  afterEach(() => http.verify());

  function crear(): ComponentFixture<Filtros> {
    const f = TestBed.createComponent(Filtros);
    f.detectChanges();
    return f;
  }
  const chips = (f: ComponentFixture<Filtros>) => qa(f, '.chip').map((c) => c.textContent!.replace(/\s+/g, ' ').trim());
  const resumen = (f: ComponentFixture<Filtros>) => q(f, '.resumen').textContent!.replace(/\s+/g, ' ').trim();

  it('muestra un filtro por urgencia con su cantidad', () => {
    expect(chips(crear())).toEqual(['Puede esperar 1', 'Pronto 1', 'Urgente 2']);
  });

  it('sin filtros resume la cantidad de items', () => {
    expect(resumen(crear())).toBe('4 items');
  });

  it('con un solo item dice "item" en singular', () => {
    store.productos.set([LISTA[0]]);
    expect(resumen(crear())).toBe('1 item');
  });

  it('tocar una urgencia la activa, filtra y resume lo que se ve con su total', () => {
    const f = crear();

    qa(f, '.chip')[2].click(); // Urgente
    f.detectChanges();

    expect(store.urgenciasElegidas()).toEqual(['ROJO']);
    const chip = qa(f, '.chip')[2];
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    expect(chip.classList.contains('activo')).toBe(true);
    expect(qa(f, '.chip')[0].getAttribute('aria-pressed')).toBe('false');
    expect(resumen(f)).toContain('Mostrando 2 de 4 items');
    expect(resumen(f)).toContain('150');
  });

  it('tocar de nuevo una urgencia activa la desactiva', () => {
    const f = crear();

    qa(f, '.chip')[2].click();
    f.detectChanges();
    qa(f, '.chip')[2].click();
    f.detectChanges();

    expect(store.urgenciasElegidas()).toEqual([]);
    expect(resumen(f)).toBe('4 items');
  });

  it('escribir en el buscador filtra y actualiza los conteos', () => {
    const f = crear();

    escribir(f, '#buscar', 'mouse');

    expect(store.busqueda()).toBe('mouse');
    expect(resumen(f)).toContain('Mostrando 1 de 4 items');
    expect(chips(f)).toEqual(['Puede esperar 0', 'Pronto 0', 'Urgente 1']);
  });

  it('el buscador refleja el valor del store', () => {
    const f = crear();
    store.busqueda.set('café');
    f.detectChanges();
    expect(q<HTMLInputElement>(f, '#buscar').value).toBe('café');
  });

  describe('borrar la búsqueda', () => {
    it('la ✕ solo aparece si hay texto y lo borra', () => {
      const f = crear();
      expect(q(f, 'button[aria-label="Borrar búsqueda"]')).toBeNull();

      escribir(f, '#buscar', 'mouse');
      q(f, 'button[aria-label="Borrar búsqueda"]').click();
      f.detectChanges();

      expect(store.busqueda()).toBe('');
      expect(q(f, 'button[aria-label="Borrar búsqueda"]')).toBeNull();
    });

    it('la tecla Esc dentro del buscador lo vacía', () => {
      const f = crear();
      escribir(f, '#buscar', 'mouse');

      q(f, '#buscar').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      f.detectChanges();

      expect(store.busqueda()).toBe('');
    });
  });

  it('"Limpiar filtros" quita texto y urgencias a la vez', () => {
    const f = crear();
    escribir(f, '#buscar', 'te');
    qa(f, '.chip')[2].click();
    f.detectChanges();

    botonCon(f, 'Limpiar filtros').click();
    f.detectChanges();

    expect(store.hayFiltros()).toBe(false);
    expect(q<HTMLInputElement>(f, '#buscar').value).toBe('');
    expect(resumen(f)).toBe('4 items');
    expect(qa(f, '.chip')[2].getAttribute('aria-pressed')).toBe('false');
  });
});
