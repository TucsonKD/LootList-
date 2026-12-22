import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, signal } from '@angular/core';
import { ErrorApi } from './models';

/** Mensaje de error global que se muestra en un banner; traduce las respuestas del backend a texto. */
@Injectable({ providedIn: 'root' })
export class ErrorService {
  readonly mensaje = signal('');

  mostrar(e: unknown) {
    this.mensaje.set(this.texto(e));
  }

  limpiar() {
    this.mensaje.set('');
  }

  texto(e: unknown): string {
    if (!(e instanceof HttpErrorResponse) || e.status === 0) {
      return 'No se pudo conectar con el servidor. Revisá que el backend esté corriendo.';
    }
    const cuerpo = e.error as Partial<ErrorApi> | null;
    const detalles = cuerpo?.detalles ? ' ' + Object.values(cuerpo.detalles).join('. ') : '';
    return (cuerpo?.mensaje ?? 'Ocurrió un error inesperado.') + detalles;
  }
}
