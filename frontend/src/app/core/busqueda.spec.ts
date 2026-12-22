import { coincide, normalizar } from './busqueda';
import { producto } from '../testing/helpers';

describe('normalizar', () => {
  it('pasa a minúsculas, quita tildes y espacios de los costados', () => {
    expect(normalizar('  Café Molido ÁÉÍÓÚ  ')).toBe('cafe molido aeiou');
  });
});

describe('coincide', () => {
  const teclado = producto(1, 'Teclado mecánico', {
    descripcion: 'Switches rojos, layout español',
    links: ['https://www.mercadolibre.com.ar/MLA-123', 'https://tienda.com/teclado'],
  });

  it('una consulta vacía o de solo espacios coincide con todo', () => {
    expect(coincide(teclado, '')).toBe(true);
    expect(coincide(teclado, '    ')).toBe(true);
  });

  it('ignora mayúsculas y tildes', () => {
    expect(coincide(teclado, 'MECANICO')).toBe(true);
    expect(coincide(teclado, 'español')).toBe(true);
    expect(coincide(teclado, 'espanol')).toBe(true);
  });

  it('busca en la descripción', () => {
    expect(coincide(teclado, 'switches')).toBe(true);
  });

  it('busca en el dominio de los links', () => {
    expect(coincide(teclado, 'mercadolibre')).toBe(true);
    expect(coincide(teclado, 'tienda.com')).toBe(true);
  });

  it('no busca dentro del camino del link, solo en el dominio', () => {
    expect(coincide(teclado, 'MLA-123')).toBe(false);
  });

  it('exige que aparezcan todas las palabras, en cualquier orden', () => {
    expect(coincide(teclado, 'rojos teclado')).toBe(true);
    expect(coincide(teclado, 'teclado azules')).toBe(false);
  });

  it('devuelve false si no hay coincidencia', () => {
    expect(coincide(teclado, 'guitarra')).toBe(false);
  });

  it('funciona con productos sin descripción ni links', () => {
    expect(coincide(producto(2, 'Mouse'), 'mouse')).toBe(true);
    expect(coincide(producto(2, 'Mouse'), 'teclado')).toBe(false);
  });
});
