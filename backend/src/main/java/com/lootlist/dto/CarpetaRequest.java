package com.lootlist.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CarpetaRequest(
        @NotBlank(message = "El nombre de la carpeta es obligatorio")
        @Size(max = 60, message = "El nombre de la carpeta admite hasta 60 caracteres")
        String nombre,

        @NotBlank(message = "El color es obligatorio")
        @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "El color debe ser hexadecimal, por ejemplo #7dd3fc")
        String color) {
}
