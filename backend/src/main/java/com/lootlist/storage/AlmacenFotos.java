package com.lootlist.storage;

import org.springframework.core.io.Resource;

import java.util.Optional;

/**
 * Dónde viven los archivos de las fotos. Hoy hay una implementación en disco; para pasar a S3, R2 o MinIO
 * alcanza con escribir otra clase que implemente esta interfaz: nada más del sistema cambia.
 */
public interface AlmacenFotos {

    /** Guarda el contenido (un JPEG ya procesado) y devuelve la clave con la que se lo vuelve a pedir. */
    String guardar(byte[] jpeg);

    /** Devuelve el archivo, o vacío si la clave no existe o no tiene un formato válido. */
    Optional<Resource> cargar(String clave);

    /** Borra el archivo. No falla si no existe ni si la clave es inválida. */
    void borrar(String clave);
}
