package com.lootlist.dto;

import java.math.BigDecimal;

/** Carpeta con la suma de precios estimados y la cantidad de items, para el desplegable. */
public record CarpetaResponse(Long id, String nombre, String color, BigDecimal total, int items) {
}
