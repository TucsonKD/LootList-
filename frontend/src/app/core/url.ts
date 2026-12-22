/** Agrega https:// si el usuario escribió el link sin protocolo. */
export function normalizarUrl(url: string): string {
  return /^https?:\/\//i.test(url) ? url : 'https://' + url;
}

/** Dominio legible para mostrar un link (sin "www."). */
export function hostDe(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
