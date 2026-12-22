/** Devuelve texto negro o blanco según el brillo del color de fondo (#rrggbb). */
export function textoSobre(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const brillo = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return brillo > 150 ? '#111' : '#fff';
}
