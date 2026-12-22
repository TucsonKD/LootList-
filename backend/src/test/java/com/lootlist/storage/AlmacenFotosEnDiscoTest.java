package com.lootlist.storage;

import com.lootlist.config.AppProperties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.Resource;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

class AlmacenFotosEnDiscoTest {

    @TempDir Path raiz;
    private Path directorio;
    private AlmacenFotosEnDisco almacen;

    private static AppProperties props(Path directorio) {
        return new AppProperties(
                new AppProperties.Jwt("x".repeat(40), 1000),
                new AppProperties.Cors(List.of("http://localhost")),
                new AppProperties.Fotos(directorio.toString(), 1_000_000));
    }

    @BeforeEach
    void preparar() {
        directorio = raiz.resolve("fotos");
        almacen = new AlmacenFotosEnDisco(props(directorio));
    }

    @Test
    void creaElDirectorioSiNoExiste() {
        Path anidado = raiz.resolve("a/b/c");
        new AlmacenFotosEnDisco(props(anidado));
        assertThat(anidado).isDirectory();
    }

    @Test
    void guardarGeneraUnaClaveUuidYEscribeElArchivo() throws IOException {
        byte[] contenido = {1, 2, 3, 4};

        String clave = almacen.guardar(contenido);

        assertThat(clave).matches("^[0-9a-f]{32}\\.jpg$");
        assertThat(Files.readAllBytes(directorio.resolve(clave))).isEqualTo(contenido);
    }

    @Test
    void cadaGuardadoTieneUnaClaveDistinta() {
        assertThat(almacen.guardar(new byte[]{1})).isNotEqualTo(almacen.guardar(new byte[]{1}));
    }

    @Test
    void cargarDevuelveElMismoContenido() throws IOException {
        byte[] contenido = {5, 6, 7};
        String clave = almacen.guardar(contenido);

        Optional<Resource> recurso = almacen.cargar(clave);

        assertThat(recurso).isPresent();
        assertThat(recurso.get().getInputStream().readAllBytes()).isEqualTo(contenido);
    }

    @Test
    void cargarUnaClaveValidaPeroInexistenteDevuelveVacio() {
        assertThat(almacen.cargar("0".repeat(32) + ".jpg")).isEmpty();
    }

    @Test
    void cargarRechazaCualquierClaveConFormatoInvalido() {
        String valida = almacen.guardar(new byte[]{1});
        for (String mala : List.of("../secreto.jpg", "..%2Fx.jpg", "a.jpg", valida.toUpperCase(),
                valida + "x", "/etc/passwd", "", " ")) {
            assertThat(almacen.cargar(mala)).as("clave '%s'", mala).isEmpty();
        }
        assertThat(almacen.cargar(null)).isEmpty();
    }

    @Test
    void borrarEliminaElArchivoYEsIdempotente() {
        String clave = almacen.guardar(new byte[]{1});

        almacen.borrar(clave);
        almacen.borrar(clave);

        assertThat(almacen.cargar(clave)).isEmpty();
        assertThat(directorio.resolve(clave)).doesNotExist();
    }

    @Test
    void borrarToleraClavesInvalidasONulas() {
        almacen.borrar(null);
        almacen.borrar("basura");
        almacen.borrar("");
    }

    @Test
    void borrarConRutasRelativasNoTocaArchivosDeAfuera() throws IOException {
        Path fuera = Files.createFile(raiz.resolve("fuera.jpg"));

        almacen.borrar("../fuera.jpg");
        almacen.borrar("../../" + fuera.getFileName());

        assertThat(fuera).exists();
    }
}
