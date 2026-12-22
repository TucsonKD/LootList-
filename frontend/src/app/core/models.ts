export type Urgencia = 'VERDE' | 'AMARILLO' | 'ROJO';

export const URGENCIAS: readonly Urgencia[] = ['VERDE', 'AMARILLO', 'ROJO'];

export const ETIQUETAS_URGENCIA: Record<Urgencia, string> = {
  VERDE: 'Puede esperar',
  AMARILLO: 'Pronto',
  ROJO: 'Urgente',
};

export interface Carpeta {
  id: number;
  nombre: string;
  color: string;
  total: number;
  items: number;
}

/** Producto tal como lo devuelve el backend. La foto no viaja en el JSON: se pide aparte con su clave. */
export interface Producto {
  id?: number;
  nombre: string;
  precioEstimado: number;
  fotoClave: string | null;
  descripcion: string;
  urgencia: Urgencia;
  links: string[];
}

/** Lo que se envía al guardar (sin la foto, que va como archivo aparte). */
export interface ProductoDatos {
  nombre: string;
  precioEstimado: number;
  descripcion: string;
  urgencia: Urgencia;
  links: string[];
  /** true = quitar la foto actual (si se envía una foto nueva, esta la reemplaza igual). */
  quitarFoto: boolean;
}

/** Lo que emite el formulario: los datos, el id si se está editando y el archivo nuevo si se eligió uno. */
export interface ProductoGuardado {
  id?: number;
  datos: ProductoDatos;
  foto: File | null;
}

export interface AuthResponse {
  token: string;
  username: string;
}

/** Formato de error que devuelve el backend en toda la API. */
export interface ErrorApi {
  fecha: string;
  status: number;
  error: string;
  mensaje: string;
  ruta?: string;
  detalles?: Record<string, string>;
}
