import { leerDatos } from '../testing/helpers';
import { construirFormData, urlFoto } from './foto';
import { ProductoDatos } from './models';

describe('foto', () => {
  const DATOS: ProductoDatos = {
    nombre: 'Teclado', precioEstimado: 100.5, descripcion: 'mecánico', urgencia: 'ROJO',
    links: ['https://a.com'], quitarFoto: false,
  };

  describe('urlFoto', () => {
    it('arma la URL pública a partir de la base de la API y la clave', () => {
      expect(urlFoto('http://localhost:8080/api', 'abc.jpg')).toBe('http://localhost:8080/api/fotos/abc.jpg');
    });
  });

  describe('construirFormData', () => {
    it('manda los datos como una parte JSON llamada "datos"', async () => {
      const cuerpo = construirFormData(DATOS, null);

      const parte = cuerpo.get('datos') as Blob;
      expect(parte.type).toBe('application/json'); // sin esto el backend responde 415
      expect(await leerDatos(cuerpo)).toEqual(DATOS);
    });

    it('sin foto no agrega la parte "foto"', () => {
      expect(construirFormData(DATOS, null).has('foto')).toBe(false);
    });

    it('con foto la agrega como archivo en la parte "foto"', () => {
      const archivo = new File([new Uint8Array([1, 2, 3, 4])], 'mi-foto.jpg', { type: 'image/jpeg' });

      const foto = construirFormData(DATOS, archivo).get('foto') as File;

      expect(foto instanceof File).toBe(true);
      expect(foto.name).toBe('mi-foto.jpg');
      expect(foto.size).toBe(4);
      expect(foto.type).toBe('image/jpeg');
    });

    it('conserva los acentos y los links en los datos', async () => {
      expect((await leerDatos(construirFormData(DATOS, null)))['descripcion']).toBe('mecánico');
    });
  });
});
