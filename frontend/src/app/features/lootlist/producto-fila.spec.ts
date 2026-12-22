import { registerLocaleData } from '@angular/common';
import localeEsAr from '@angular/common/locales/es-AR';
import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Producto } from '../../core/models';
import { API, producto, q, qa, texto } from '../../testing/helpers';
import { ProductoFila } from './producto-fila';

registerLocaleData(localeEsAr);

describe('ProductoFila', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'es-AR' }] }));

  function crear(p: Producto): ComponentFixture<ProductoFila> {
    const f = TestBed.createComponent(ProductoFila);
    f.componentRef.setInput('producto', p);
    f.detectChanges();
    return f;
  }

  it('muestra nombre, descripción y precio en pesos', () => {
    const f = crear(producto(1, 'Teclado mecánico', { descripcion: 'Switches rojos', precioEstimado: 1234.5 }));

    expect(q(f, 'h2').textContent).toBe('Teclado mecánico');
    expect(q(f, '.desc').textContent).toBe('Switches rojos');
    expect(q(f, '.precio').textContent).toContain('1.234,5');
  });

  it('cada link se muestra por su dominio y abre en una pestaña segura', () => {
    const f = crear(producto(1, 'X', { links: ['https://www.tienda.com/a', 'https://otra.com.ar/b'] }));

    const links = qa<HTMLAnchorElement>(f, '.links a');
    expect(links.map((a) => a.textContent)).toEqual(['tienda.com', 'otra.com.ar']);
    expect(links[0].getAttribute('href')).toBe('https://www.tienda.com/a');
    expect(links[0].getAttribute('target')).toBe('_blank');
    expect(links[0].getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('sin foto dice "Sin foto"; con foto muestra la imagen', () => {
    expect(texto(crear(producto(1, 'X')))).toContain('Sin foto');

    const conFoto = crear(producto(1, 'Mouse', { fotoClave: 'abc123.jpg' }));
    const img = q<HTMLImageElement>(conFoto, '.foto img');
    expect(img.getAttribute('src')).toBe(`${API}/fotos/abc123.jpg`); // se pide aparte, no viaja en el JSON
    expect(img.getAttribute('alt')).toBe('Mouse');
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(texto(conFoto)).not.toContain('Sin foto');
  });

  it('el semáforo tiene el color y la descripción de la urgencia', () => {
    const f = crear(producto(1, 'X', { urgencia: 'ROJO' }));
    const semaforo = q(f, '.semaforo');

    expect(semaforo.classList.contains('ROJO')).toBe(true);
    expect(semaforo.getAttribute('aria-label')).toBe('Urgencia: Urgente');
  });

  it('los botones avisan con el producto (editar / eliminar)', () => {
    const p = producto(7, 'Teclado');
    const f = crear(p);
    let editado: Producto | undefined;
    let eliminado: Producto | undefined;
    f.componentInstance.editar.subscribe((x) => (editado = x));
    f.componentInstance.eliminar.subscribe((x) => (eliminado = x));

    q(f, 'button[aria-label="Editar"]').click();
    q(f, 'button[aria-label="Eliminar"]').click();

    expect(editado).toBe(p);
    expect(eliminado).toBe(p);
  });
});
