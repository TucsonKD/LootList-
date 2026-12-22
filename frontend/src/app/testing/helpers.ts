// Utilidades compartidas por los tests (no se incluyen en el bundle de la app).
import { Component } from '@angular/core';
import { ComponentFixture } from '@angular/core/testing';
import { Carpeta, Producto } from '../core/models';

/** Valor por defecto del token API_URL. */
export const API = 'http://localhost:8080/api';

/** JWT de mentira (sin firma real): alcanza porque el frontend solo lee el "exp". */
export function crearJwt(expEnSegundos: number, sub = 'fede'): string {
  const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${b64({ alg: 'HS256' })}.${b64({ sub, exp: expEnSegundos })}.firma`;
}
export const enUnaHora = () => Math.floor(Date.now() / 1000) + 3600;
export const haceUnaHora = () => Math.floor(Date.now() / 1000) - 3600;

/** Simula una sesión ya iniciada (como si el usuario hubiera entrado antes y recargado la página). */
export function iniciarSesion(usuario = 'fede') {
  localStorage.setItem('token', crearJwt(enUnaHora(), usuario));
  localStorage.setItem('usuario', usuario);
}

/** Cede el control para que terminen las promesas pendientes (HTTP simulado, navegación, etc.). */
export const vaciar = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

@Component({ selector: 'app-vacio', template: '' })
export class Vacio {}
export const RUTAS_VACIAS = [
  { path: 'login', component: Vacio },
  { path: '', component: Vacio },
];

export const carpeta = (id: number, nombre: string, color = '#7dd3fc', total = 0, items = 0): Carpeta => ({
  id, nombre, color, total, items,
});

export const producto = (id: number, nombre: string, extra: Partial<Producto> = {}): Producto => ({
  id, nombre, precioEstimado: 100, fotoClave: null, descripcion: '', urgencia: 'VERDE', links: [], ...extra,
});

// ---- Helpers de DOM ----
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Fixture = ComponentFixture<any>;

export function q<T extends Element = HTMLElement>(f: Fixture, selector: string): T {
  return (f.nativeElement as HTMLElement).querySelector(selector) as T;
}
export function qa<T extends Element = HTMLElement>(f: Fixture, selector: string): T[] {
  return Array.from((f.nativeElement as HTMLElement).querySelectorAll<T>(selector));
}
export function texto(f: Fixture): string {
  return (f.nativeElement as HTMLElement).textContent ?? '';
}
export function escribir(f: Fixture, selector: string, valor: string, indice = 0) {
  const el = qa<HTMLInputElement | HTMLTextAreaElement>(f, selector)[indice];
  el.value = valor;
  el.dispatchEvent(new Event('input'));
  f.detectChanges();
}
export function botonCon(f: Fixture, contenido: string): HTMLButtonElement {
  const boton = qa<HTMLButtonElement>(f, 'button').find((b) => b.textContent?.includes(contenido));
  if (!boton) throw new Error(`No hay un botón con el texto "${contenido}"`);
  return boton;
}
export function enviarForm(f: Fixture, selector = 'form') {
  q(f, selector).dispatchEvent(new Event('submit'));
  f.detectChanges();
}

/** Lee la parte "datos" (JSON) de un cuerpo multipart como el que arma construirFormData. */
export async function leerDatos(cuerpo: unknown): Promise<Record<string, unknown>> {
  const parte = (cuerpo as FormData).get('datos') as Blob;
  const texto = await new Promise<string>((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve(lector.result as string);
    lector.onerror = () => reject(lector.error);
    lector.readAsText(parte);
  });
  return JSON.parse(texto);
}
