package com.lootlist.storage;

import com.lootlist.config.AppProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Guarda cada foto como un archivo dentro de un directorio. El nombre lo genera el servidor (UUID sin guiones
 * + ".jpg"), nunca el usuario, y toda clave se valida contra ese formato antes de tocar el disco: así es
 * imposible salir del directorio con rutas tipo "../".
 */
@Slf4j
@Component
public class AlmacenFotosEnDisco implements AlmacenFotos {

    private static final Pattern CLAVE_VALIDA = Pattern.compile("^[0-9a-f]{32}\\.jpg$");

    private final Path directorio;

    public AlmacenFotosEnDisco(AppProperties props) {
        this.directorio = Path.of(props.fotos().directorio()).toAbsolutePath().normalize();
        try {
            Files.createDirectories(directorio);
        } catch (IOException e) {
            throw new UncheckedIOException("No se pudo crear el directorio de fotos: " + directorio, e);
        }
        log.info("Fotos guardadas en {}", directorio);
    }

    @Override
    public String guardar(byte[] jpeg) {
        String clave = UUID.randomUUID().toString().replace("-", "") + ".jpg";
        try {
            Files.write(directorio.resolve(clave), jpeg, StandardOpenOption.CREATE_NEW);
        } catch (IOException e) {
            throw new UncheckedIOException("No se pudo guardar la foto", e);
        }
        return clave;
    }

    @Override
    public Optional<Resource> cargar(String clave) {
        return rutaDe(clave).filter(Files::isRegularFile).map(FileSystemResource::new);
    }

    @Override
    public void borrar(String clave) {
        rutaDe(clave).ifPresent(ruta -> {
            try {
                Files.deleteIfExists(ruta);
            } catch (IOException e) {
                // Un archivo huérfano es molesto pero no debe romper la operación del usuario.
                log.warn("No se pudo borrar la foto {}: {}", clave, e.getMessage());
            }
        });
    }

    private Optional<Path> rutaDe(String clave) {
        if (clave == null || !CLAVE_VALIDA.matcher(clave).matches()) return Optional.empty();
        return Optional.of(directorio.resolve(clave));
    }
}
