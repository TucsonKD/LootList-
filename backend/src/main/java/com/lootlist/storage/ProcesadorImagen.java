package com.lootlist.storage;

import com.lootlist.config.AppProperties;
import com.lootlist.exception.DatosInvalidosException;
import org.springframework.stereotype.Component;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.ImageOutputStream;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.Iterator;

/**
 * Convierte lo que sube el usuario en un JPEG seguro y liviano. No confía en el nombre ni en el tipo declarado:
 * decodifica de verdad el contenido, y al volver a dibujarlo se descartan los metadatos (EXIF, ubicación GPS, etc.).
 */
@Component
public class ProcesadorImagen {

    static final int LADO_MAXIMO = 800;
    static final long PIXELES_MAXIMOS = 25_000_000L; // evita "bombas de descompresión" (PNG chico, enorme al abrirse)
    private static final float CALIDAD_JPEG = 0.85f;

    static {
        ImageIO.setUseCache(false); // trabajar en memoria, sin archivos temporales
    }

    private final long maxBytes;

    public ProcesadorImagen(AppProperties props) {
        this.maxBytes = props.fotos().maxBytes();
    }

    /** Devuelve un JPEG de, como máximo, {@value #LADO_MAXIMO}px de lado. Lanza DatosInvalidosException si no es una imagen válida. */
    public byte[] normalizar(byte[] original) {
        if (original == null || original.length == 0) {
            throw new DatosInvalidosException("La foto está vacía");
        }
        if (original.length > maxBytes) {
            throw new DatosInvalidosException("La foto supera el máximo de " + Math.max(1, maxBytes / (1024 * 1024)) + " MB");
        }
        return aJpeg(reducir(decodificar(original)));
    }

    private BufferedImage decodificar(byte[] bytes) {
        try (ImageInputStream entrada = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
            Iterator<ImageReader> lectores = ImageIO.getImageReaders(entrada);
            if (!lectores.hasNext()) throw noEsImagen();
            ImageReader lector = lectores.next();
            try {
                lector.setInput(entrada);
                long pixeles = (long) lector.getWidth(0) * lector.getHeight(0); // se lee del encabezado, sin decodificar
                if (pixeles <= 0 || pixeles > PIXELES_MAXIMOS) {
                    throw new DatosInvalidosException("Las dimensiones de la foto no son válidas");
                }
                BufferedImage imagen = lector.read(0);
                if (imagen == null) throw noEsImagen();
                return imagen;
            } finally {
                lector.dispose();
            }
        } catch (DatosInvalidosException e) {
            throw e;
        } catch (IOException | RuntimeException e) {
            throw noEsImagen();
        }
    }

    /** Siempre se redibuja sobre fondo blanco en RGB: quita transparencia y metadatos, y achica si hace falta. */
    private BufferedImage reducir(BufferedImage origen) {
        double escala = Math.min(1.0, (double) LADO_MAXIMO / Math.max(origen.getWidth(), origen.getHeight()));
        int ancho = Math.max(1, (int) Math.round(origen.getWidth() * escala));
        int alto = Math.max(1, (int) Math.round(origen.getHeight() * escala));

        BufferedImage salida = new BufferedImage(ancho, alto, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = salida.createGraphics();
        try {
            g.setColor(Color.WHITE);
            g.fillRect(0, 0, ancho, alto);
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            g.drawImage(origen, 0, 0, ancho, alto, null);
        } finally {
            g.dispose();
        }
        return salida;
    }

    private byte[] aJpeg(BufferedImage imagen) {
        ImageWriter escritor = ImageIO.getImageWritersByFormatName("jpeg").next();
        try (ByteArrayOutputStream salida = new ByteArrayOutputStream();
             ImageOutputStream destino = ImageIO.createImageOutputStream(salida)) {
            ImageWriteParam parametros = escritor.getDefaultWriteParam();
            parametros.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            parametros.setCompressionQuality(CALIDAD_JPEG);
            escritor.setOutput(destino);
            escritor.write(null, new IIOImage(imagen, null, null), parametros);
            destino.flush();
            return salida.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException("No se pudo codificar la foto", e);
        } finally {
            escritor.dispose();
        }
    }

    private DatosInvalidosException noEsImagen() {
        return new DatosInvalidosException("La foto no es una imagen válida");
    }
}
