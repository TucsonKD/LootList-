import { Injectable } from '@angular/core';
import { leerEntorno } from './entorno';

/** Modo de ejecución. En modo local (app de escritorio) hay una sola persona: no existen cuentas ni login. */
@Injectable({ providedIn: 'root' })
export class ModoService {
  readonly local = leerEntorno().modo === 'local';
}
