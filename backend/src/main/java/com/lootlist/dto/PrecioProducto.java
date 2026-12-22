package com.lootlist.dto;

import java.math.BigDecimal;

/** Proyección liviana: trae solo el precio (sin fotos ni links) para calcular totales de carpeta. */
public interface PrecioProducto {
    BigDecimal getPrecioEstimado();
}
