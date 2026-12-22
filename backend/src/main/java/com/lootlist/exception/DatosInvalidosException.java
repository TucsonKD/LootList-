package com.lootlist.exception;

import org.springframework.http.HttpStatus;

public class DatosInvalidosException extends ApiException {

    public DatosInvalidosException(String mensaje) {
        super(HttpStatus.BAD_REQUEST, mensaje);
    }
}
