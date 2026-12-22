import { hostDe, normalizarUrl } from './url';

describe('normalizarUrl', () => {
  it('agrega https:// cuando falta el protocolo', () => {
    expect(normalizarUrl('tienda.com/producto')).toBe('https://tienda.com/producto');
  });

  it('respeta http:// y https:// (sin importar mayúsculas)', () => {
    expect(normalizarUrl('http://tienda.com')).toBe('http://tienda.com');
    expect(normalizarUrl('https://tienda.com')).toBe('https://tienda.com');
    expect(normalizarUrl('HTTPS://tienda.com')).toBe('HTTPS://tienda.com');
  });
});

describe('hostDe', () => {
  it('devuelve el dominio sin www', () => {
    expect(hostDe('https://www.mercadolibre.com.ar/MLA-123')).toBe('mercadolibre.com.ar');
  });

  it('si no es una URL válida devuelve el texto tal cual', () => {
    expect(hostDe('esto no es un link')).toBe('esto no es un link');
  });
});
