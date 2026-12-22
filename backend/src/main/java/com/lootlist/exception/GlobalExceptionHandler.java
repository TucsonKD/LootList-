package com.lootlist.exception;

import com.lootlist.dto.ErrorResponse;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.ServletWebRequest;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Traduce toda excepción a un {@link ErrorResponse}. Extiende ResponseEntityExceptionHandler para que
 * los errores propios de Spring MVC (ruta inexistente, método no permitido, etc.) también salgan con
 * el mismo formato y con su status correcto, en lugar de caer en el 500 genérico.
 */
@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

    // ---------- Errores de negocio ----------
    @ExceptionHandler(ApiException.class)
    public ResponseEntity<Object> negocio(ApiException ex, HttpServletRequest req) {
        return responder(ex.getStatus().value(), ex.getMessage(), req.getRequestURI(), null, null);
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Object> integridad(DataIntegrityViolationException ex, HttpServletRequest req) {
        log.warn("Violación de integridad en {}: {}", req.getRequestURI(), ex.getMostSpecificCause().getMessage());
        return responder(409, "La operación entra en conflicto con datos existentes", req.getRequestURI(), null, null);
    }

    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<Object> noAutenticado(AuthenticationException ex, HttpServletRequest req) {
        return responder(401, "Necesitás iniciar sesión", req.getRequestURI(), null, null);
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<Object> prohibido(AccessDeniedException ex, HttpServletRequest req) {
        return responder(403, "No tenés permiso para realizar esta acción", req.getRequestURI(), null, null);
    }

    // ---------- Último recurso: nunca filtrar detalles internos al cliente ----------
    @ExceptionHandler(Exception.class)
    public ResponseEntity<Object> inesperado(Exception ex, HttpServletRequest req) {
        if (ex instanceof MaxUploadSizeExceededException) {
            return responder(413, "El archivo es demasiado pesado", req.getRequestURI(), null, null);
        }
        log.error("Error no controlado en {}", req.getRequestURI(), ex);
        return responder(500, "Error interno del servidor", req.getRequestURI(), null, null);
    }

    // ---------- Errores de Spring MVC ----------
    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException ex,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        Map<String, String> detalles = new LinkedHashMap<>();
        ex.getBindingResult().getFieldErrors()
                .forEach(fe -> detalles.putIfAbsent(fe.getField(), fe.getDefaultMessage()));
        return responder(400, "Hay datos inválidos en la solicitud", ruta(request), detalles, headers);
    }

    @Override
    protected ResponseEntity<Object> handleHttpMessageNotReadable(HttpMessageNotReadableException ex,
            HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        return responder(400, "El cuerpo de la solicitud es inválido o está mal formado", ruta(request), null, headers);
    }

    @Override
    protected ResponseEntity<Object> handleExceptionInternal(Exception ex, Object body, HttpHeaders headers,
            HttpStatusCode statusCode, WebRequest request) {
        String mensaje = switch (statusCode.value()) {
            case 400 -> "Solicitud inválida";
            case 404 -> "El recurso solicitado no existe";
            case 413 -> "El archivo es demasiado pesado";
            case 405 -> "Método HTTP no permitido para esta ruta";
            case 415 -> "Tipo de contenido no soportado";
            default -> "No se pudo procesar la solicitud";
        };
        return responder(statusCode.value(), mensaje, ruta(request), null, headers);
    }

    // ---------- Utilidades ----------
    private ResponseEntity<Object> responder(int status, String mensaje, String ruta,
            Map<String, String> detalles, HttpHeaders headers) {
        HttpStatus http = HttpStatus.resolve(status);
        ErrorResponse cuerpo = new ErrorResponse(Instant.now(), status,
                http != null ? http.getReasonPhrase() : "Error", mensaje, ruta, detalles);
        ResponseEntity.BodyBuilder b = ResponseEntity.status(status);
        if (headers != null) b.headers(headers);
        return b.body(cuerpo);
    }

    private String ruta(WebRequest request) {
        return request instanceof ServletWebRequest swr ? swr.getRequest().getRequestURI() : null;
    }
}
