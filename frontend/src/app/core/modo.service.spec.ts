import { TestBed } from '@angular/core/testing';
import { API_URL } from './api-config';
import { ModoService } from './modo.service';

const global = globalThis as { LOOTLIST?: { modo?: string; api?: string } };

describe('modo de ejecución (config.js)', () => {
  afterEach(() => delete global.LOOTLIST);

  describe('ModoService', () => {
    it('sin config.js es modo web (con login)', () => {
      expect(TestBed.inject(ModoService).local).toBe(false);
    });

    it('con modo "local" es la app de escritorio (sin login)', () => {
      global.LOOTLIST = { modo: 'local', api: '/api' };
      expect(TestBed.inject(ModoService).local).toBe(true);
    });

    it('un modo desconocido se trata como web', () => {
      global.LOOTLIST = { modo: 'otro' };
      expect(TestBed.inject(ModoService).local).toBe(false);
    });
  });

  describe('API_URL', () => {
    it('por defecto apunta al backend de desarrollo', () => {
      expect(TestBed.inject(API_URL)).toBe('http://localhost:8080/api');
    });

    it('usa la dirección que define config.js (el mismo servidor que sirve la página)', () => {
      global.LOOTLIST = { modo: 'local', api: '/api' };
      expect(TestBed.inject(API_URL)).toBe('/api');
    });

    it('si config.js solo define el modo, mantiene la API por defecto', () => {
      global.LOOTLIST = { modo: 'local' };
      expect(TestBed.inject(API_URL)).toBe('http://localhost:8080/api');
    });
  });
});
