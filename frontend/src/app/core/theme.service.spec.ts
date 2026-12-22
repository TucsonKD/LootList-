import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  beforeEach(() => localStorage.clear());

  it('arranca en tema claro por defecto', () => {
    expect(TestBed.inject(ThemeService).oscuro()).toBe(false);
  });

  it('recuerda el tema oscuro guardado', () => {
    localStorage.setItem('tema', 'oscuro');
    expect(TestBed.inject(ThemeService).oscuro()).toBe(true);
  });

  it('toggle alterna y persiste la elección', () => {
    const tema = TestBed.inject(ThemeService);

    tema.toggle();
    TestBed.tick();
    expect(tema.oscuro()).toBe(true);
    expect(localStorage.getItem('tema')).toBe('oscuro');

    tema.toggle();
    TestBed.tick();
    expect(tema.oscuro()).toBe(false);
    expect(localStorage.getItem('tema')).toBe('claro');
  });
});
