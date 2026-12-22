package com.lootlist.dto;

import com.lootlist.model.Urgencia;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.util.List;

/**
 * Datos del producto. La foto NO viaja acá: se envía como otra parte del multipart ("foto").
 * Si no se envía foto, la actual se conserva, salvo que quitarFoto sea true.
 */
public record ProductoRequest(
        @NotBlank(message = "El nombre es obligatorio")
        @Size(max = 120, message = "El nombre admite hasta 120 caracteres")
        String nombre,

        @NotNull(message = "El precio estimado es obligatorio")
        @DecimalMin(value = "0", message = "El precio no puede ser negativo")
        @Digits(integer = 12, fraction = 2, message = "El precio admite hasta 2 decimales")
        BigDecimal precioEstimado,

        @Size(max = 2000, message = "La descripción admite hasta 2000 caracteres")
        String descripcion,

        @NotNull(message = "La urgencia es obligatoria")
        Urgencia urgencia,

        @Size(max = 20, message = "Se admiten hasta 20 links por producto")
        List<@Pattern(regexp = "^https?://\\S+$", message = "Cada link debe empezar con http:// o https://")
             @Size(max = 1000, message = "Cada link admite hasta 1000 caracteres") String> links,

        boolean quitarFoto) {
}
