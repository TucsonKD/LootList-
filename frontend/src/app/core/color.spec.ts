import { textoSobre } from './color';

describe('textoSobre', () => {
  it('usa texto oscuro sobre fondos claros', () => {
    expect(textoSobre('#ffffff')).toBe('#111');
    expect(textoSobre('#7dd3fc')).toBe('#111');
    expect(textoSobre('#ffe600')).toBe('#111');
  });

  it('usa texto blanco sobre fondos oscuros', () => {
    expect(textoSobre('#000000')).toBe('#fff');
    expect(textoSobre('#7c3aed')).toBe('#fff');
    expect(textoSobre('#1d1d24')).toBe('#fff');
  });
});
