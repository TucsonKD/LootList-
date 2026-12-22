package com.lootlist.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegistroRequest(
        @NotBlank @Size(min = 3, max = 30)
        @Pattern(regexp = "^[a-zA-Z0-9_.-]+$", message = "Solo letras, números, punto, guion y guion bajo")
        String username,

        @NotBlank @Size(min = 6, max = 72) String password) {
}
