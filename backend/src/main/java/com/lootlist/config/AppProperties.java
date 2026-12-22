package com.lootlist.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.util.List;

/**
 * Propiedades propias de la app (prefijo "app"). Se validan al arrancar: si falta el secreto JWT o es
 * demasiado corto, la aplicación no inicia (fail-fast) en lugar de quedar mal configurada.
 */
@Validated
@ConfigurationProperties(prefix = "app")
public record AppProperties(@Valid @NotNull Jwt jwt, @Valid @NotNull Cors cors, @Valid @NotNull Fotos fotos) {

    public record Jwt(
            @NotBlank @Size(min = 32, message = "app.jwt.secret debe tener al menos 32 caracteres") String secret,
            @Positive long expirationMs) {
    }

    public record Cors(@NotEmpty List<String> allowedOrigins) {
    }

    /** Dónde se guardan las fotos y cuánto puede pesar el archivo que sube el usuario. */
    public record Fotos(@NotBlank String directorio, @Positive long maxBytes) {
    }
}
