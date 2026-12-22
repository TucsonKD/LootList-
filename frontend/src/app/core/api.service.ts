import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_URL } from './api-config';
import { construirFormData, urlFoto } from './foto';
import { Carpeta, Producto, ProductoDatos } from './models';

/** Acceso HTTP a la API. No guarda estado: de eso se encargan los stores. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private base = inject(API_URL);

  carpetas() {
    return this.http.get<Carpeta[]>(`${this.base}/carpetas`);
  }
  crearCarpeta(c: { nombre: string; color: string }) {
    return this.http.post<Carpeta>(`${this.base}/carpetas`, c);
  }
  borrarCarpeta(id: number) {
    return this.http.delete<void>(`${this.base}/carpetas/${id}`);
  }

  productos(carpetaId: number) {
    return this.http.get<Producto[]>(`${this.base}/carpetas/${carpetaId}/productos`);
  }
  /** Crear y editar viajan como multipart: los datos en JSON y, si hay, el archivo de la foto. */
  crearProducto(carpetaId: number, datos: ProductoDatos, foto: File | null) {
    return this.http.post<Producto>(`${this.base}/carpetas/${carpetaId}/productos`, construirFormData(datos, foto));
  }
  actualizarProducto(id: number, datos: ProductoDatos, foto: File | null) {
    return this.http.put<Producto>(`${this.base}/productos/${id}`, construirFormData(datos, foto));
  }
  borrarProducto(id: number) {
    return this.http.delete<void>(`${this.base}/productos/${id}`);
  }
}
