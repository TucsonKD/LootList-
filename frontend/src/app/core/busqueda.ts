import { Producto } from './models';
import { hostDe } from './url';

/** Minúsculas y sin tildes, para que "cafe" encuentre "Café". */
export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/**
 * Un producto coincide si TODAS las palabras de la consulta aparecen en su nombre, su descripción
 * o el dominio de alguno de sus links (así se puede buscar "mercadolibre"). Consulta vacía = coincide.
 */
export function coincide(p: Producto, consulta: string): boolean {
  const palabras = normalizar(consulta).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return true;
  const texto = normalizar([p.nombre, p.descripcion, ...p.links.map(hostDe)].join(' '));
  return palabras.every((palabra) => texto.includes(palabra));
}
