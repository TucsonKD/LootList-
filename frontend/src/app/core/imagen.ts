import { InjectionToken } from '@angular/core';

/** Achica la imagen (lado mayor = max px) y la devuelve como un JPEG, para subir menos datos. El servidor igual la revalida. */
export function reducirImagen(archivo: File, max = 800): Promise<File> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * k);
      canvas.height = Math.round(img.height * k);
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#fff'; // un PNG con transparencia no debe quedar negro al pasar a JPEG
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => (blob ? resolve(new File([blob], 'foto.jpg', { type: 'image/jpeg' })) : reject(new Error('No se pudo codificar'))),
        'image/jpeg',
        0.85,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Imagen inválida'));
    };
    img.src = url;
  });
}

/** Se inyecta para poder reemplazarla en los tests (jsdom no tiene canvas). */
export const REDUCIR_IMAGEN = new InjectionToken<(archivo: File) => Promise<File>>('REDUCIR_IMAGEN', {
  providedIn: 'root',
  factory: () => reducirImagen,
});
