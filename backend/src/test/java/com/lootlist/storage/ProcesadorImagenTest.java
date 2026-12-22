package com.lootlist.storage;

import com.lootlist.config.AppProperties;
import com.lootlist.exception.DatosInvalidosException;
import org.junit.jupiter.api.Test;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageTypeSpecifier;
import javax.imageio.ImageWriter;
import javax.imageio.metadata.IIOMetadata;
import javax.imageio.metadata.IIOMetadataNode;
import javax.imageio.stream.ImageOutputStream;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ProcesadorImagenTest {

    private static AppProperties props(long maxBytes) {
        return new AppProperties(
                new AppProperties.Jwt("x".repeat(40), 1000),
                new AppProperties.Cors(List.of("http://localhost")),
                new AppProperties.Fotos("/tmp/fotos", maxBytes));
    }

    private final ProcesadorImagen procesador = new ProcesadorImagen(props(5_000_000));

    private byte[] imagen(int ancho, int alto, int tipo, String formato, Color color) throws IOException {
        BufferedImage img = new BufferedImage(ancho, alto, tipo);
        var g = img.createGraphics();
        g.setColor(color);
        g.fillRect(0, 0, ancho, alto);
        g.dispose();
        ByteArrayOutputStream salida = new ByteArrayOutputStream();
        ImageIO.write(img, formato, salida);
        return salida.toByteArray();
    }

    private BufferedImage leer(byte[] jpeg) throws IOException {
        return ImageIO.read(new ByteArrayInputStream(jpeg));
    }

    private boolean esJpeg(byte[] bytes) {
        return bytes.length > 3 && (bytes[0] & 0xFF) == 0xFF && (bytes[1] & 0xFF) == 0xD8;
    }

    @Test
    void conviertePngEnJpegYConservaElColor() throws IOException {
        byte[] salida = procesador.normalizar(imagen(100, 50, BufferedImage.TYPE_INT_RGB, "png", Color.RED));

        assertThat(esJpeg(salida)).isTrue();
        BufferedImage img = leer(salida);
        assertThat(img.getWidth()).isEqualTo(100); // no agranda
        assertThat(img.getHeight()).isEqualTo(50);
        Color pixel = new Color(img.getRGB(50, 25));
        assertThat(pixel.getRed()).isGreaterThan(200);
        assertThat(pixel.getGreen()).isLessThan(60);
        assertThat(pixel.getBlue()).isLessThan(60);
    }

    @Test
    void reduceLasImagenesGrandesRespetandoLaProporcion() throws IOException {
        BufferedImage ancha = leer(procesador.normalizar(imagen(2000, 1000, BufferedImage.TYPE_INT_RGB, "png", Color.BLUE)));
        assertThat(ancha.getWidth()).isEqualTo(800);
        assertThat(ancha.getHeight()).isEqualTo(400);

        BufferedImage alta = leer(procesador.normalizar(imagen(1000, 2000, BufferedImage.TYPE_INT_RGB, "png", Color.BLUE)));
        assertThat(alta.getWidth()).isEqualTo(400);
        assertThat(alta.getHeight()).isEqualTo(800);
    }

    @Test
    void laTransparenciaSeConvierteEnFondoBlanco() throws IOException {
        BufferedImage img = leer(procesador.normalizar(
                imagen(40, 40, BufferedImage.TYPE_INT_ARGB, "png", new Color(0, 0, 0, 0))));

        Color esquina = new Color(img.getRGB(0, 0));
        assertThat(esquina.getRed()).isGreaterThan(240);
        assertThat(esquina.getGreen()).isGreaterThan(240);
        assertThat(esquina.getBlue()).isGreaterThan(240);
    }

    @Test
    void aceptaJpegGifYUnaImagenDeUnPixel() throws IOException {
        assertThat(esJpeg(procesador.normalizar(imagen(60, 60, BufferedImage.TYPE_INT_RGB, "jpg", Color.GREEN)))).isTrue();
        assertThat(esJpeg(procesador.normalizar(imagen(60, 60, BufferedImage.TYPE_INT_RGB, "gif", Color.GREEN)))).isTrue();
        assertThat(leer(procesador.normalizar(imagen(1, 1, BufferedImage.TYPE_INT_RGB, "png", Color.BLACK))).getWidth()).isEqualTo(1);
    }

    @Test
    void descartaLosMetadatosDelArchivoOriginal() throws IOException {
        byte[] conComentario = jpegConComentario("UBICACION-GPS-SECRETA");
        assertThat(contiene(conComentario, "UBICACION-GPS-SECRETA")).isTrue(); // control: el original sí lo tiene

        assertThat(contiene(procesador.normalizar(conComentario), "UBICACION-GPS-SECRETA")).isFalse();
    }

    @Test
    void rechazaLoQueNoEsUnaImagen() {
        assertThatThrownBy(() -> procesador.normalizar("esto no es una imagen".getBytes(StandardCharsets.UTF_8)))
                .isInstanceOf(DatosInvalidosException.class)
                .hasMessage("La foto no es una imagen válida");
    }

    @Test
    void rechazaUnArchivoVacioONulo() {
        assertThatThrownBy(() -> procesador.normalizar(new byte[0]))
                .isInstanceOf(DatosInvalidosException.class).hasMessage("La foto está vacía");
        assertThatThrownBy(() -> procesador.normalizar(null))
                .isInstanceOf(DatosInvalidosException.class).hasMessage("La foto está vacía");
    }

    @Test
    void rechazaUnArchivoMasPesadoQueElMaximo() throws IOException {
        byte[] png = imagen(300, 300, BufferedImage.TYPE_INT_RGB, "png", Color.ORANGE);

        assertThatThrownBy(() -> new ProcesadorImagen(props(10)).normalizar(png))
                .isInstanceOf(DatosInvalidosException.class)
                .hasMessageContaining("La foto supera el máximo");
    }

    @Test
    void unaImagenTruncadaSeRechazaComoInvalidaSinOtraExcepcion() throws IOException {
        byte[] png = imagen(300, 300, BufferedImage.TYPE_INT_RGB, "png", Color.ORANGE);
        byte[] truncada = Arrays.copyOf(png, png.length / 2);

        assertThatThrownBy(() -> procesador.normalizar(truncada))
                .isInstanceOf(DatosInvalidosException.class);
    }

    @Test
    void rechazaImagenesConDemasiadosPixelesAunqueElArchivoPeseUnPuñado() throws IOException {
        // "Bomba de descompresión": un PNG de pocos KB que ocuparía cientos de MB al abrirse.
        byte[] bomba = imagen(5001, 5001, BufferedImage.TYPE_BYTE_BINARY, "png", Color.WHITE);

        assertThat(bomba.length).isLessThan(1_000_000);
        assertThatThrownBy(() -> procesador.normalizar(bomba))
                .isInstanceOf(DatosInvalidosException.class)
                .hasMessage("Las dimensiones de la foto no son válidas");
    }

    // ------------------------------------------------------------------ helpers
    private boolean contiene(byte[] bytes, String texto) {
        return new String(bytes, StandardCharsets.ISO_8859_1).contains(texto);
    }

    /** Un JPEG con un segmento de comentario (el mismo lugar donde viajan metadatos como EXIF o GPS). */
    private byte[] jpegConComentario(String comentario) throws IOException {
        ImageWriter escritor = ImageIO.getImageWritersByFormatName("jpeg").next();
        BufferedImage base = new BufferedImage(80, 80, BufferedImage.TYPE_INT_RGB);
        IIOMetadata metadatos = escritor.getDefaultImageMetadata(ImageTypeSpecifier.createFromRenderedImage(base), null);
        String formato = "javax_imageio_jpeg_image_1.0";
        IIOMetadataNode raiz = (IIOMetadataNode) metadatos.getAsTree(formato);
        IIOMetadataNode secuencia = (IIOMetadataNode) raiz.getElementsByTagName("markerSequence").item(0);
        IIOMetadataNode com = new IIOMetadataNode("com");
        com.setUserObject(comentario.getBytes(StandardCharsets.ISO_8859_1));
        secuencia.appendChild(com);
        metadatos.setFromTree(formato, raiz);

        ByteArrayOutputStream salida = new ByteArrayOutputStream();
        try (ImageOutputStream destino = ImageIO.createImageOutputStream(salida)) {
            escritor.setOutput(destino);
            escritor.write(null, new IIOImage(base, null, metadatos), null);
        } finally {
            escritor.dispose();
        }
        return salida.toByteArray();
    }
}
