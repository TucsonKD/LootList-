import { InjectionToken } from '@angular/core';
import { leerEntorno } from './entorno';

/**
 * URL base de la API. En la app de escritorio la define /config.js ('/api', el mismo servidor que sirve la página);
 * en modo web, por defecto, es el backend de desarrollo. También se puede reemplazar en app.config.ts.
 */
export const API_URL = new InjectionToken<string>('API_URL', {
  providedIn: 'root',
  factory: () => leerEntorno().api ?? 'http://localhost:8080/api',
});
