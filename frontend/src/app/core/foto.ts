import { ProductoDatos } from './models';

/** URL pública de una foto a partir de su clave (el <img src> no puede mandar el token, por eso es pública). */
export function urlFoto(base: string, clave: string): string {
  return `${base}/fotos/${clave}`;
}

/** Cuerpo multipart que espera el backend: parte "datos" (JSON) y, si hay, parte "foto" (el archivo). */
export function construirFormData(datos: ProductoDatos, foto: File | null): FormData {
  const formulario = new FormData();
  formulario.append('datos', new Blob([JSON.stringify(datos)], { type: 'application/json' }));
  if (foto) formulario.append('foto', foto, foto.name || 'foto.jpg');
  return formulario;
}
