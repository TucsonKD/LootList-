package com.lootlist.migration;

import com.lootlist.storage.AlmacenFotos;
import com.lootlist.storage.ProcesadorImagen;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;
import org.springframework.stereotype.Component;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.Base64;

/**
 * Migración V2 (en Java porque tiene que escribir archivos): agrega producto.foto_clave y pasa cada foto que estaba
 * en la columna "foto" (data URL en base64) a un archivo. La columna vieja se elimina recién en V3, cuando ya
 * está todo migrado. Es idempotente: si se interrumpe, se puede volver a correr.
 * Spring la registra como bean y Flyway la toma de ahí (el nombre de la clase define versión y descripción).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class V2__fotos_a_archivos extends BaseJavaMigration {

    private final AlmacenFotos almacen;
    private final ProcesadorImagen procesador;

    @Override
    public void migrate(Context context) throws Exception {
        Connection conexion = context.getConnection();

        boolean hayFotosViejas = existeColumna(conexion, "foto");
        if (!existeColumna(conexion, "foto_clave")) {
            try (Statement sentencia = conexion.createStatement()) {
                sentencia.execute("ALTER TABLE producto ADD COLUMN foto_clave VARCHAR(64) NULL");
            }
        }
        if (!hayFotosViejas) {
            log.info("No existe la columna foto: no hay fotos para migrar");
            return;
        }

        int migradas = 0;
        int fallidas = 0;
        try (PreparedStatement leer = conexion.prepareStatement(
                     "SELECT id, foto FROM producto WHERE foto IS NOT NULL AND foto_clave IS NULL");
             PreparedStatement actualizar = conexion.prepareStatement(
                     "UPDATE producto SET foto_clave = ? WHERE id = ?");
             ResultSet filas = leer.executeQuery()) {
            while (filas.next()) {
                long id = filas.getLong("id");
                try {
                    byte[] jpeg = procesador.normalizar(decodificar(filas.getString("foto")));
                    actualizar.setString(1, almacen.guardar(jpeg));
                    actualizar.setLong(2, id);
                    actualizar.executeUpdate();
                    migradas++;
                } catch (RuntimeException e) {
                    // Una foto corrupta no tiene que impedir migrar el resto.
                    fallidas++;
                    log.warn("No se pudo migrar la foto del producto {}: {}", id, e.getMessage());
                }
            }
        }
        log.info("Fotos migradas a archivos: {} (con error: {})", migradas, fallidas);
    }

    /** MySQL guarda los nombres como se escribieron; H2 los pasa a mayúsculas: se prueban las dos formas. */
    private boolean existeColumna(Connection conexion, String columna) throws Exception {
        return buscarColumna(conexion, "producto", columna) || buscarColumna(conexion, "PRODUCTO", columna.toUpperCase());
    }

    private boolean buscarColumna(Connection conexion, String tabla, String columna) throws Exception {
        try (ResultSet columnas = conexion.getMetaData().getColumns(conexion.getCatalog(), null, tabla, columna)) {
            return columnas.next();
        }
    }

    /** "data:image/jpeg;base64,AAAA..." -> bytes. */
    private byte[] decodificar(String dataUrl) {
        int coma = dataUrl.indexOf(',');
        return Base64.getDecoder().decode(coma >= 0 ? dataUrl.substring(coma + 1) : dataUrl);
    }
}
