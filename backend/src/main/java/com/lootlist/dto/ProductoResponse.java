package com.lootlist.dto;

import com.lootlist.model.Urgencia;

import java.math.BigDecimal;
import java.util.List;

/** fotoClave es null si el producto no tiene foto; la imagen se pide aparte en GET /api/fotos/{clave}. */
public record ProductoResponse(
        Long id,
        String nombre,
        BigDecimal precioEstimado,
        String fotoClave,
        String descripcion,
        Urgencia urgencia,
        List<String> links) {
}
