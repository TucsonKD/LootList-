package com.lootlist.exception;

import lombok.Getter;
import org.springframework.http.HttpStatus;

/** Base de las excepciones de negocio: cada una declara su status HTTP. */
@Getter
public abstract class ApiException extends RuntimeException {

    private final HttpStatus status;

    protected ApiException(HttpStatus status, String mensaje) {
        super(mensaje);
        this.status = status;
    }
}
