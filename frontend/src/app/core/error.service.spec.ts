import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ErrorService } from './error.service';

describe('ErrorService', () => {
  const servicio = () => TestBed.inject(ErrorService);
  const CONEXION = 'No se pudo conectar con el servidor. Revisá que el backend esté corriendo.';

  it('usa el mensaje que manda el backend', () => {
    const e = new HttpErrorResponse({ status: 409, error: { mensaje: 'Ese usuario ya existe' } });
    expect(servicio().texto(e)).toBe('Ese usuario ya existe');
  });

  it('agrega los detalles de validación al mensaje', () => {
    const e = new HttpErrorResponse({
      status: 400,
      error: {
        mensaje: 'Hay datos inválidos en la solicitud',
        detalles: { nombre: 'El nombre es obligatorio', precioEstimado: 'El precio no puede ser negativo' },
      },
    });
    const texto = servicio().texto(e);
    expect(texto).toContain('Hay datos inválidos en la solicitud');
    expect(texto).toContain('El nombre es obligatorio');
    expect(texto).toContain('El precio no puede ser negativo');
  });

  it('si el servidor no respondió (status 0) habla de conexión', () => {
    expect(servicio().texto(new HttpErrorResponse({ status: 0 }))).toBe(CONEXION);
  });

  it('un error que no es HTTP también se trata como problema de conexión', () => {
    expect(servicio().texto(new Error('boom'))).toBe(CONEXION);
  });

  it('si la respuesta no trae cuerpo usa un mensaje genérico', () => {
    expect(servicio().texto(new HttpErrorResponse({ status: 500 }))).toBe('Ocurrió un error inesperado.');
  });

  it('mostrar y limpiar actualizan el mensaje', () => {
    const errores = servicio();
    errores.mostrar(new HttpErrorResponse({ status: 404, error: { mensaje: 'Carpeta inexistente' } }));
    expect(errores.mensaje()).toBe('Carpeta inexistente');
    errores.limpiar();
    expect(errores.mensaje()).toBe('');
  });
});
