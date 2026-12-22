package com.lootlist.controller;

import com.lootlist.dto.ProductoRequest;
import com.lootlist.dto.ProductoResponse;
import com.lootlist.service.ProductoService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

/**
 * Crear y editar usan multipart/form-data con dos partes: "datos" (JSON del producto) y "foto" (opcional, el
 * archivo). Así guardar un producto con su foto es una sola operación, sin estados a medias.
 */
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class ProductoController {

    private final ProductoService service;

    @GetMapping("/carpetas/{carpetaId}/productos")
    public List<ProductoResponse> listar(@PathVariable Long carpetaId, Authentication auth) {
        return service.listar(auth.getName(), carpetaId);
    }

    @PostMapping(path = "/carpetas/{carpetaId}/productos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ProductoResponse crear(@PathVariable Long carpetaId,
                                  @Valid @RequestPart("datos") ProductoRequest datos,
                                  @RequestPart(value = "foto", required = false) MultipartFile foto,
                                  Authentication auth) {
        return service.crear(auth.getName(), carpetaId, datos, foto);
    }

    @PutMapping(path = "/productos/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ProductoResponse actualizar(@PathVariable Long id,
                                       @Valid @RequestPart("datos") ProductoRequest datos,
                                       @RequestPart(value = "foto", required = false) MultipartFile foto,
                                       Authentication auth) {
        return service.actualizar(auth.getName(), id, datos, foto);
    }

    @DeleteMapping("/productos/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void borrar(@PathVariable Long id, Authentication auth) {
        service.borrar(auth.getName(), id);
    }
}
