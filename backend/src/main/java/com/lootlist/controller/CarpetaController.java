package com.lootlist.controller;

import com.lootlist.dto.CarpetaRequest;
import com.lootlist.dto.CarpetaResponse;
import com.lootlist.service.CarpetaService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/carpetas")
@RequiredArgsConstructor
public class CarpetaController {

    private final CarpetaService service;

    @GetMapping
    public List<CarpetaResponse> listar(Authentication auth) {
        return service.listar(auth.getName());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CarpetaResponse crear(@Valid @RequestBody CarpetaRequest body, Authentication auth) {
        return service.crear(auth.getName(), body);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void borrar(@PathVariable Long id, Authentication auth) {
        service.borrar(auth.getName(), id);
    }
}
