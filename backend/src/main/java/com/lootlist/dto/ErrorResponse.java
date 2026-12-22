package com.lootlist.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;
import java.util.Map;

/** Formato único de error para toda la API. "detalles" solo aparece en errores de validación. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ErrorResponse(
        Instant fecha,
        int status,
        String error,
        String mensaje,
        String ruta,
        Map<String, String> detalles) {
}
