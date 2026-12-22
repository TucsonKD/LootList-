package com.lootlist.controller;

import com.lootlist.exception.RecursoNoEncontradoException;
import com.lootlist.storage.AlmacenFotos;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Sirve las imágenes. Es público a propósito (un &lt;img&gt; no puede mandar el token): la clave es un UUID de 128 bits
 * imposible de adivinar. El contenido de una clave nunca cambia (si se cambia la foto, la clave es otra), por eso
 * el navegador puede cachearla "para siempre".
 */
@RestController
@RequestMapping("/api/fotos")
@RequiredArgsConstructor
public class FotoController {

    private final AlmacenFotos almacen;

    @GetMapping("/{clave}")
    public ResponseEntity<Resource> ver(@PathVariable String clave) {
        Resource foto = almacen.cargar(clave)
                .orElseThrow(() -> new RecursoNoEncontradoException("Foto inexistente"));
        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_JPEG)
                .header(HttpHeaders.CACHE_CONTROL, "public, max-age=31536000, immutable")
                .body(foto);
    }
}
